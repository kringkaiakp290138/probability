import { computeLiveProbability } from "../engine/prob-engine.js";
import { GADGET_CATALOG, PHASES } from "../engine/game-loop.js";

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderTopHud(session) {
  const roundEl = document.getElementById("hud-round");
  const phaseEl = document.getElementById("hud-phase");
  const scoreEl = document.getElementById("hud-score");
  const timerTextEl = document.getElementById("hud-timer-text");
  const timerFillEl = document.getElementById("hud-timer-fill");
  const nextPhaseBtn = document.getElementById("btn-advance-phase");

  const human = session.getHuman();
  const phaseInfo = PHASES[session.phase] || { label: session.phase, durationSec: 0 };
  const maxSec = session.phase === "odds_lock" ? session.oddsLockSec : phaseInfo.durationSec;

  if (roundEl) roundEl.textContent = `รอบ ${session.currentRound} / ${session.roundTotal}`;
  if (phaseEl) phaseEl.textContent = phaseInfo.label;
  if (scoreEl) scoreEl.textContent = `${human ? human.score : 0} แต้ม`;

  if (timerTextEl && timerFillEl) {
    if (maxSec > 0) {
      timerTextEl.textContent = `${session.timeLeft} วิ`;
      const pct = Math.max(0, Math.min(100, (session.timeLeft / maxSec) * 100));
      timerFillEl.style.width = `${pct}%`;
      timerFillEl.className = "timer-fill" + (pct < 25 ? " danger" : pct < 50 ? " warn" : "");
    } else {
      timerTextEl.textContent = "—";
      timerFillEl.style.width = "100%";
      timerFillEl.className = "timer-fill";
    }
  }

  if (nextPhaseBtn) {
    if (session.phase === "reveal") {
      nextPhaseBtn.textContent = "เข้าสู่เฟสปฏิบัติการลับ →";
      nextPhaseBtn.classList.remove("hidden");
    } else if (session.phase === "tactical") {
      nextPhaseBtn.textContent = "เข้าสู่เฟสล็อกเรดาร์ P(E) →";
      nextPhaseBtn.classList.remove("hidden");
    } else if (session.phase === "odds_lock") {
      nextPhaseBtn.textContent = "เปิดแผงป้อนค่า P(E)";
      nextPhaseBtn.classList.remove("hidden");
    } else {
      nextPhaseBtn.classList.add("hidden");
    }
  }
}

export function renderMissionsAndSampleSpace(session, { activeMobileTab = 0, activeGadget = null, onChipClick = () => {}, onReTargetMission = () => {} }) {
  const container = document.getElementById("missions-grid");
  if (!container || !session.roundState) return;

  const { missionIds, removedByMission, reTargetedByMission, scannedHintsByMission } = session.roundState;
  const isShiftMode = session.phase === "tactical" && activeGadget === "shift" && !session.roundState.humanTacticalUsed;
  const isReTargetMode = session.phase === "tactical" && activeGadget === "re_target" && !session.roundState.humanTacticalUsed;
  const isScanMode = session.phase === "tactical" && activeGadget === "scan" && !session.roundState.humanTacticalUsed;

  container.innerHTML = missionIds
    .map((mid, index) => {
      const m = session.missionsMap.get(mid);
      if (!m) return "";
      const removed = new Set(removedByMission[mid] || []);
      const useRT = Boolean(reTargetedByMission[mid]);
      const scanned = new Set(scannedHintsByMission[mid] || []);
      const stats = computeLiveProbability(m, Array.from(removed), useRT);
      const stars = "★".repeat(m.tier);
      const isDice2 = m.sampleSpace.length === 36;
      const mobileHidden = index !== activeMobileTab ? "mobile-hidden" : "";
      const labelCode = index === 0 ? "ภารกิจ A" : "ภารกิจ B";

      const chipsHtml = m.sampleSpace
        .map((item) => {
          const isRemoved = removed.has(item.id);
          const isScanned = scanned.has(item.id);
          const canShift = isShiftMode && m.shiftable && !isRemoved;
          const classes = [
            "ss-chip",
            `group-${item.group}`,
            isRemoved ? "removed" : "",
            isScanned ? "scanned-event" : "",
            canShift ? "clickable" : ""
          ]
            .filter(Boolean)
            .join(" ");
          return `<div class="${classes}" data-mission-id="${mid}" data-item-id="${item.id}" title="${canShift ? "คลิกเพื่อตัดออกจากกอง" : escapeHtml(item.label)}">${escapeHtml(item.label)}</div>`;
        })
        .join("");

      const actionBanner = isReTargetMode
        ? `<button class="btn btn-amber btn-retarget-apply" data-mission-id="${mid}">ปรับเงื่อนไข E ของ${labelCode}นี้</button>`
        : isScanMode
        ? `<button class="btn btn-primary btn-scan-apply" data-mission-id="${mid}">สแกนข้อมูล${labelCode}นี้</button>`
        : "";

      return `
        <article class="mission-card ${mobileHidden}">
          <div class="mission-header">
            <div>
              <span class="badge ${m.tier === 3 ? "crimson" : m.tier === 2 ? "amber" : ""}">${labelCode} • ${stars} (+${m.basePoints} แต้ม)</span>
              <h3 class="mission-title" style="margin-top:6px;">${escapeHtml(m.title)}</h3>
            </div>
            <span class="badge emerald">n(S) = ${stats.nS}</span>
          </div>
          <p class="mission-prompt">${escapeHtml(m.prompt)}</p>
          <div class="event-box ${useRT ? "retargeted" : ""}">
            <strong>เงื่อนไขเหตุการณ์ ${useRT ? "E' (ปรับเป้าหมายแล้ว)" : "E"}:</strong>
            ${escapeHtml(useRT ? m.reTargetLabel : m.eventConditionLabel)}
          </div>
          ${actionBanner}
          <div class="sample-space-meta">
            <span>ปริภูมิตัวอย่าง S (${m.shiftable ? "แทรกแซงตัดออกได้" : "อุปกรณ์สุ่มคงที่"})</span>
            ${removed.size > 0 ? `<span style="color:var(--accent-amber);">ถูกตัดออกแล้ว ${removed.size} ชิ้น</span>` : ""}
          </div>
          <div class="sample-space-grid ${isDice2 ? "dice-grid" : ""}">
            ${chipsHtml}
          </div>
        </article>
      `;
    })
    .join("");

  container.querySelectorAll(".ss-chip.clickable").forEach((el) => {
    el.addEventListener("click", () => {
      onChipClick(el.dataset.missionId, el.dataset.itemId);
    });
  });

  container.querySelectorAll(".btn-retarget-apply").forEach((btn) => {
    btn.addEventListener("click", () => onReTargetMission("re_target", btn.dataset.missionId));
  });

  container.querySelectorAll(".btn-scan-apply").forEach((btn) => {
    btn.addEventListener("click", () => onReTargetMission("scan", btn.dataset.missionId));
  });
}

export function renderOpponentsAndSignals(session, onSignalClick) {
  const listEl = document.getElementById("players-list");
  const signalPanel = document.getElementById("team-signal-panel");
  const signalLogEl = document.getElementById("team-signal-log");

  if (listEl && session.roundState) {
    const sorted = session.getStandings();
    listEl.innerHTML = sorted
      .map((p) => {
        const act = session.roundState.publicActions[p.uid];
        const roleTag = p.teamId ? ` • ${p.teamId === "team_alpha" ? "ทีม Alpha" : "ทีม Beta"} (${p.role})` : "";
        return `
          <div class="player-row ${p.uid === session.humanUid ? "is-me" : ""}">
            <div class="player-meta">
              <div class="player-name">${escapeHtml(p.displayName)} ${p.uid === session.humanUid ? "(คุณ)" : ""}</div>
              <div class="player-sub">การ์ดในมือ ${p.hand.length} ใบ${roleTag}</div>
              ${act ? `<div class="player-sub" style="color:var(--accent-amber);">${act.hasFaceDownCard ? "🃏 " : "⚡ "}${escapeHtml(act.actionLabel)}</div>` : ""}
            </div>
            <span class="badge">${p.score} แต้ม</span>
          </div>
        `;
      })
      .join("");
  }

  if (signalPanel) {
    if (session.mode === "team") {
      signalPanel.classList.remove("hidden");
      if (signalLogEl) {
        signalLogEl.innerHTML = session.teamSignalLog.length
          ? session.teamSignalLog.map((s) => `<div>[${s.ts}] <strong>${escapeHtml(s.sender)}:</strong> ${escapeHtml(s.text)}</div>`).join("")
          : "<div>ยังไม่มีสัญญาณทีมในรอบนี้</div>";
      }
      signalPanel.querySelectorAll("[data-signal]").forEach((btn) => {
        btn.onclick = () => onSignalClick(btn.dataset.signal);
      });
    } else {
      signalPanel.classList.add("hidden");
    }
  }
}

export function renderPlayerHand(session, selectedGadget, onGadgetSelect) {
  const container = document.getElementById("hand-cards");
  const hintEl = document.getElementById("hand-hint");
  if (!container) return;

  const human = session.getHuman();
  const canUseTactical = session.phase === "tactical" && !session.roundState?.humanTacticalUsed;

  if (hintEl) {
    if (session.phase === "tactical") {
      hintEl.textContent = session.roundState?.humanTacticalUsed
        ? "ใช้การ์ดอุปกรณ์ในรอบนี้แล้ว — กด 'เข้าสู่เฟสล็อกเรดาร์ P(E)' ได้เลย"
        : "เลือกใช้การ์ดอุปกรณ์ 1 ใบ (สแกน / แทรกแซง / วางกับดัก / ปรับเป้าหมาย) หรือข้ามไปล็อกเรดาร์";
    } else if (session.phase === "odds_lock") {
      hintEl.textContent = "เฟสล็อกเรดาร์: กดปุ่มเปิดแผงป้อนค่า P(E) เพื่อตัดสินใจบุก จับโกหก หรือถอยตั้งหลัก";
    } else {
      hintEl.textContent = "ตรวจสอบปริภูมิตัวอย่าง S และเงื่อนไขเหตุการณ์ E ของภารกิจทั้งสองใบ";
    }
  }

  if (!human || !human.hand.length) {
    container.innerHTML = `<div style="color:var(--text-muted);font-size:0.9rem;">ไม่มีการ์ดอุปกรณ์ในมือ (เลือก "ถอยตั้งหลัก" เพื่อจั่วการ์ดเพิ่ม 1 ใบ)</div>`;
    return;
  }

  container.innerHTML = human.hand
    .map((gid, idx) => {
      const g = GADGET_CATALOG[gid];
      if (!g) return "";
      const isSelected = selectedGadget === gid;
      const playableNow = g.phase === "tactical" && canUseTactical;
      return `
        <div class="gadget-card ${isSelected ? "active" : ""}" data-gadget="${gid}" data-idx="${idx}" style="opacity:${playableNow || g.phase === "odds_lock" ? 1 : 0.6};">
          <div class="gadget-name">${escapeHtml(g.name)}</div>
          <div class="gadget-desc">${escapeHtml(g.desc)}</div>
          <span class="badge ${g.phase === "tactical" ? "" : "amber"}" style="align-self:flex-start;margin-top:4px;font-size:0.72rem;">
            ${g.phase === "tactical" ? "เฟสปฏิบัติการลับ" : "เฟส Odds Lock"}
          </span>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll(".gadget-card").forEach((el) => {
    el.addEventListener("click", () => onGadgetSelect(el.dataset.gadget));
  });
}

export function renderResolutionOverlay(roundRecord, isLastRound, onNextRound) {
  const modal = document.getElementById("resolution-modal");
  const body = document.getElementById("resolution-body");
  if (!modal || !body) return;

  const hr = roundRecord.humanResult;
  const drawnLabel = hr.drawnItem ? hr.drawnItem.label : "-";
  const summaryRows = roundRecord.summaries
    .map((s) => `
      <div class="player-row ${s.uid === hr.uid ? "is-me" : ""}">
        <div>
          <div class="player-name">${escapeHtml(s.displayName)} — ${s.decision === "raid" ? "บุก" : s.decision === "expose" ? "จับโกหก" : "ถอย"}</div>
          <div class="player-sub">${s.notes.map(escapeHtml).join(" • ")}</div>
        </div>
        <span class="badge ${s.delta > 0 ? "emerald" : s.delta < 0 ? "crimson" : ""}">${s.delta >= 0 ? "+" : ""}${s.delta}</span>
      </div>
    `)
    .join("");

  body.innerHTML = `
    <h2 style="margin-top:0;color:var(--accent-cyan);">ผลปฏิบัติการรอบที่ ${roundRecord.roundNum}</h2>
    <div class="panel" style="margin-bottom:14px;background:var(--bg-card);">
      <div><strong>ภารกิจที่คุณเลือก:</strong> ${escapeHtml(hr.mission.title)}</div>
      <div style="margin-top:6px;">
        <strong>ผลสุ่มที่เปิดได้:</strong>
        <span class="badge ${hr.missionSuccess ? "emerald" : "amber"}">${escapeHtml(drawnLabel)}</span>
      </div>
      <div style="margin-top:8px;">
        <strong>การตรวจค่า P(E):</strong>
        คุณป้อน <code>${escapeHtml(hr.probInput)}</code> |
        ค่าที่ถูกต้องคือ <strong>${hr.expectedStats.nE}/${hr.expectedStats.nS} = ${hr.expectedStats.fraction}</strong> (${hr.expectedStats.decimal})
        ${hr.probChecked
          ? hr.isProbCorrect
            ? '<span class="badge emerald">คำนวณถูกต้อง! (+2 แต้ม, +20 XP)</span>'
            : '<span class="badge crimson">คำนวณคลาดเคลื่อน</span>'
          : '<span class="badge">ไม่ได้ระบุค่า P(E)</span>'
        }
      </div>
    </div>
    <h4 style="margin:8px 0;">สรุปคะแนนผู้เล่นทุกคน</h4>
    ${summaryRows}
    <div style="margin-top:16px;text-align:right;">
      <button id="btn-resolution-next" class="btn btn-primary">
        ${isLastRound ? "ดูสรุปวิเคราะห์ความน่าจะเป็นย้อนหลัง →" : "เข้าสู่รอบถัดไป →"}
      </button>
    </div>
  `;

  modal.classList.remove("hidden");
  document.getElementById("btn-resolution-next").onclick = () => {
    modal.classList.add("hidden");
    onNextRound();
  };
}
