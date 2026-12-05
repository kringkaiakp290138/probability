import { isFirebaseConfigured } from "../config/firebase-init.js";
import { signInTeacherEmail, signInTeacherGoogle, signOutCurrentUser, observeAuthState } from "../services/auth-service.js";
import { createOnlineRoom, subscribeRoom, updateRoomControl, generateRoomCode } from "../services/rtdb-sync.js";
import { loadMissions, seedMissionsToFirestore, loadTeacherAnalytics } from "../services/firestore-repo.js";

let currentTeacher = null;
let demoMode = false;
let activeRoomCode = null;
let unsubscribeRoom = null;
let allMissions = [];
let latestRoomData = null;

// Demo analytics data so teachers can preview Tab 2 & Tab 3 before pasting Firebase keys
const DEMO_STUDENTS = [
  { studentCode: "69001", displayName: "ต้นกล้า", score: 16, attempts: 5, correct: 5, status: "ส่งคำตอบแล้ว" },
  { studentCode: "69002", displayName: "น้ำใส", score: 14, attempts: 5, correct: 4, status: "ส่งคำตอบแล้ว" },
  { studentCode: "69003", displayName: "ภูผา", score: 10, attempts: 5, correct: 3, status: "กำลังคิด" },
  { studentCode: "69004", displayName: "พลอยชมพู", score: 8, attempts: 5, correct: 2, status: "ส่งคำตอบแล้ว" },
  { studentCode: "69005", displayName: "ธีร์", score: 12, attempts: 5, correct: 4, status: "ส่งคำตอบแล้ว" }
];

const DEMO_TOPIC_STATS = [
  { topic: "ปริภูมิตัวอย่างและการทดลองสุ่ม", accuracy: 88 },
  { topic: "การสุ่มหยิบ 1 ชิ้นและจำนวนเฉพาะ", accuracy: 80 },
  { topic: "เหตุการณ์ส่วนเติมเต็ม", accuracy: 76 },
  { topic: "การทดลองสุ่มลูกเต๋า 2 ลูก", accuracy: 68 },
  { topic: "การหยิบแบบไม่ใส่คืน", accuracy: 62 },
  { topic: "เหตุการณ์ซ้อน (และ / หรือ)", accuracy: 58 }
];

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.add("hidden"), 3500);
}

function switchTab(tabId) {
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabId);
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("hidden", p.id !== `tab-${tabId}`);
  });
}

function renderQrAndBanner(roomCode, mode, missionPack) {
  const banner = document.getElementById("room-banner");
  const codeEl = document.getElementById("active-room-code");
  const metaEl = document.getElementById("active-room-meta");
  const qrImg = document.getElementById("room-qr-img");
  const joinUrlEl = document.getElementById("room-join-url");

  const joinUrl = `${window.location.origin}${window.location.pathname.replace("teacher.html", "index.html")}?room=${roomCode}`;
  if (codeEl) codeEl.textContent = roomCode;
  if (metaEl) metaEl.textContent = `โหมด: ${mode} | ชุดภารกิจ: ${missionPack} | ${demoMode ? "โหมดทดลอง (Local Demo)" : "ออนไลน์ผ่าน Firebase RTDB"}`;
  if (joinUrlEl) joinUrlEl.textContent = joinUrl;
  if (qrImg) {
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(joinUrl)}`;
  }
  banner.classList.remove("hidden");
}

function renderMonitorTable(playersList) {
  const tbody = document.getElementById("monitor-tbody");
  const accFill = document.getElementById("live-acc-fill");
  const accText = document.getElementById("live-acc-text");
  if (!tbody) return;

  tbody.innerHTML = playersList
    .map((p) => `
      <tr>
        <td>${p.studentCode || "-"}</td>
        <td><strong>${p.displayName}</strong></td>
        <td>${p.score ?? 0} แต้ม</td>
        <td><span class="badge ${p.submitted ? "emerald" : "amber"}">${p.submitted ? "ส่งคำตอบแล้ว" : p.status || "รอส่ง"}</span></td>
      </tr>
    `)
    .join("");

  const totalAttempts = playersList.reduce((sum, p) => sum + (p.attempts || 1), 0);
  const totalCorrect = playersList.reduce((sum, p) => sum + (p.correct ?? (p.submitted ? 1 : 0)), 0);
  const pct = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  if (accFill) accFill.style.width = `${pct}%`;
  if (accText) accText.textContent = `${pct}%`;
}

function renderAnalytics(topicStats, studentsList) {
  const chartEl = document.getElementById("analytics-bars");
  const supportEl = document.getElementById("support-students");
  if (chartEl) {
    chartEl.innerHTML = topicStats
      .map((t) => `
        <div class="bar-row">
          <div>${t.topic}</div>
          <div class="bar-track"><div class="bar-value" style="width:${t.accuracy}%;background:${t.accuracy < 65 ? "var(--accent-crimson)" : t.accuracy < 80 ? "var(--accent-amber)" : "var(--accent-emerald)"};"></div></div>
          <div style="text-align:right;font-weight:600;">${t.accuracy}%</div>
        </div>
      `)
      .join("");
  }
  if (supportEl) {
    const needHelp = studentsList.filter((s) => (s.correct / Math.max(1, s.attempts)) < 0.65);
    supportEl.innerHTML = needHelp.length
      ? needHelp.map((s) => `<div class="player-row"><div><strong>${s.studentCode} ${s.displayName}</strong></div><span class="badge crimson">แม่นยำ ${Math.round((s.correct / s.attempts) * 100)}%</span></div>`).join("")
      : `<div style="color:var(--accent-emerald);">นักเรียนทุกคนมีความแม่นยำเกินเกณฑ์ 65%</div>`;
  }
}

function exportCsvReport(studentsList) {
  // UTF-8 BOM for proper Thai rendering in Microsoft Excel
  const header = ["รหัสนักเรียน", "ชื่อเล่น", "คะแนนรวม", "จำนวนข้อที่ทำ", "ตอบ P(E) ถูกต้อง", "ความแม่นยำ (%)"];
  const rows = studentsList.map((s) => {
    const att = s.attempts || 5;
    const cor = s.correct ?? 0;
    const pct = Math.round((cor / Math.max(1, att)) * 100);
    return [s.studentCode || "", s.displayName || "", s.score ?? 0, att, cor, pct];
  });
  const csvContent = "\uFEFF" + [header, ...rows].map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `agent01-report-${activeRoomCode || "demo"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("ส่งออกรายงาน CSV สำเร็จ");
}

function unlockDashboard(label) {
  document.getElementById("teacher-auth-card").classList.add("hidden");
  document.getElementById("teacher-workspace").classList.remove("hidden");
  document.getElementById("teacher-user-badge").textContent = label;
  renderMonitorTable(DEMO_STUDENTS);
  renderAnalytics(DEMO_TOPIC_STATS, DEMO_STUDENTS);
}

async function init() {
  allMissions = await loadMissions({ preferFirestore: false });
  const statusEl = document.getElementById("firebase-status");
  if (statusEl) {
    statusEl.textContent = isFirebaseConfigured()
      ? "เชื่อมต่อ Firebase พร้อมใช้งานออนไลน์"
      : "โหมดออฟไลน์ (ยังไม่ใส่ Firebase API Key — ใช้งานโหมดทดลองได้ทันที)";
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("btn-demo-teacher").onclick = () => {
    demoMode = true;
    unlockDashboard("ครูผู้สอน (โหมดทดลอง)");
    showToast("เข้าสู่ Teacher Dashboard ในโหมดทดลองแล้ว");
  };

  document.getElementById("form-teacher-login").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const email = document.getElementById("teacher-email").value.trim();
      const pass = document.getElementById("teacher-password").value;
      const user = await signInTeacherEmail(email, pass);
      currentTeacher = user;
      demoMode = false;
      unlockDashboard(user.email);
      showToast("เข้าสู่ระบบครูสำเร็จ");
    } catch (err) {
      showToast(err.message);
    }
  };

  document.getElementById("btn-google-login").onclick = async () => {
    try {
      const user = await signInTeacherGoogle();
      currentTeacher = user;
      demoMode = false;
      unlockDashboard(user.email || user.displayName);
      showToast("เข้าสู่ระบบด้วย Google สำเร็จ");
    } catch (err) {
      showToast(err.message);
    }
  };

  document.getElementById("btn-teacher-logout").onclick = async () => {
    await signOutCurrentUser();
    currentTeacher = null;
    demoMode = false;
    document.getElementById("teacher-workspace").classList.add("hidden");
    document.getElementById("teacher-auth-card").classList.remove("hidden");
  };

  document.getElementById("btn-create-room").onclick = async () => {
    const mode = document.getElementById("room-mode").value;
    const pack = document.getElementById("room-pack").value;
    const oddsLockSec = Number(document.getElementById("room-timer").value) || 40;
    const classId = document.getElementById("room-class-id").value.trim() || "m3_1_2569";

    const filtered = allMissions.filter((m) => {
      if (pack === "mixed_all") return true;
      if (pack === "tier1") return m.tier === 1;
      if (pack === "tier2") return m.tier === 2;
      if (pack === "tier3") return m.tier === 3;
      return m.topicTag === pack;
    });
    const missionIds = (filtered.length >= 2 ? filtered : allMissions).slice(0, 2).map((m) => m.id);

    if (demoMode || !isFirebaseConfigured()) {
      activeRoomCode = generateRoomCode("AKP");
      renderQrAndBanner(activeRoomCode, mode, pack);
      showToast(`สร้างห้องทดลองรหัส ${activeRoomCode} สำเร็จ`);
      return;
    }

    try {
      const { roomCode } = await createOnlineRoom({
        teacherUid: currentTeacher.uid,
        classId,
        mode,
        missionPack: pack,
        oddsLockSec,
        missionIds
      });
      activeRoomCode = roomCode;
      renderQrAndBanner(roomCode, mode, pack);
      if (unsubscribeRoom) unsubscribeRoom();
      unsubscribeRoom = await subscribeRoom(roomCode, (roomData) => {
        latestRoomData = roomData;
        if (!roomData || !roomData.players) return;
        const list = Object.entries(roomData.players).map(([uid, p]) => ({ uid, ...p }));
        renderMonitorTable(list);
      });
      showToast(`เปิดห้องออนไลน์รหัส ${roomCode} สำเร็จ`);
    } catch (err) {
      showToast(`ไม่สามารถสร้างห้องได้: ${err.message}`);
    }
  };

  document.getElementById("btn-seed-firestore").onclick = async () => {
    try {
      const count = await seedMissionsToFirestore(allMissions);
      showToast(`อัปโหลดภารกิจครบทั้ง ${count} ภารกิจขึ้น Cloud Firestore เรียบร้อยแล้ว`);
    } catch (err) {
      showToast(err.message);
    }
  };

  document.getElementById("btn-ctrl-start").onclick = async () => {
    if (!activeRoomCode) return showToast("กรุณาสร้างห้องก่อนเริ่มเกม");
    if (!demoMode && isFirebaseConfigured()) {
      await updateRoomControl({
        roomCode: activeRoomCode,
        status: "playing",
        currentRound: 1,
        phaseState: "reveal",
        endsAt: Date.now() + 15000
      });
    }
    showToast(`สั่งเริ่มเกมห้อง ${activeRoomCode} รอบที่ 1 แล้ว`);
  };

  document.getElementById("btn-ctrl-pause").onclick = async () => {
    if (!activeRoomCode) return showToast("กรุณาสร้างห้องก่อน");
    if (!demoMode && isFirebaseConfigured()) {
      await updateRoomControl({ roomCode: activeRoomCode, status: "paused" });
    }
    showToast("พักเกมชั่วคราวเพื่อให้ครูอธิบายกลางห้องเรียน");
  };

  document.getElementById("btn-ctrl-next").onclick = async () => {
    if (!activeRoomCode) return showToast("กรุณาสร้างห้องก่อน");
    if (!demoMode && isFirebaseConfigured()) {
      await updateRoomControl({
        roomCode: activeRoomCode,
        phaseState: "odds_lock",
        endsAt: Date.now() + 40000
      });
    }
    showToast("สั่งข้ามไปยังเฟสถัดไปแล้ว");
  };

  document.getElementById("btn-export-csv").onclick = () => {
    const list = latestRoomData && latestRoomData.players
      ? Object.values(latestRoomData.players)
      : DEMO_STUDENTS;
    exportCsvReport(list);
  };

  document.getElementById("btn-refresh-analytics").onclick = async () => {
    if (demoMode || !isFirebaseConfigured()) {
      renderAnalytics(DEMO_TOPIC_STATS, DEMO_STUDENTS);
      showToast("อัปเดตข้อมูลวิเคราะห์ (โหมดทดลอง) แล้ว");
      return;
    }
    const classId = document.getElementById("room-class-id").value.trim() || "m3_1_2569";
    const logs = await loadTeacherAnalytics(classId);
    showToast(`ดึงบันทึกเกมจาก Firestore สำเร็จ (${logs ? logs.length : 0} รายการ)`);
  };

  await observeAuthState((user) => {
    if (user && user.email) {
      currentTeacher = user;
      unlockDashboard(user.email);
    }
  });
}

init();
