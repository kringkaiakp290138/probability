import { getFirebaseServices, isFirebaseConfigured } from "../config/firebase-init.js";

export async function loadMissionsLocalFallback() {
  const res = await fetch("./data/missions-seed.json");
  if (!res.ok) {
    throw new Error("ไม่สามารถโหลดไฟล์ data/missions-seed.json ได้ (หากเปิดจากไฟล์ตรง กรุณารันผ่าน Live Server หรือ GitHub Pages)");
  }
  const data = await res.json();
  return data.missions || [];
}

export async function loadMissions({ preferFirestore = false } = {}) {
  if (preferFirestore && isFirebaseConfigured()) {
    try {
      const { db, fsMod } = await getFirebaseServices();
      const snap = await fsMod.getDocs(fsMod.collection(db, "missions"));
      if (!snap.empty) {
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
    } catch (err) {
      console.warn("Firestore missions unavailable, falling back to local JSON:", err);
    }
  }
  return loadMissionsLocalFallback();
}

export async function seedMissionsToFirestore(missions) {
  const services = await getFirebaseServices();
  if (!services) {
    throw new Error("ยังไม่ได้ตั้งค่า Firebase Config ใน js/config/firebase-init.js");
  }
  const { db, fsMod } = services;
  const batch = fsMod.writeBatch(db);
  for (const m of missions) {
    const docRef = fsMod.doc(db, "missions", m.id);
    batch.set(docRef, m);
  }
  await batch.commit();
  return missions.length;
}

export async function getOrCreateUserProfile(uid, baseInfo = {}) {
  if (!isFirebaseConfigured()) return null;
  const { db, fsMod } = await getFirebaseServices();
  const ref = fsMod.doc(db, "users", uid);
  const snap = await fsMod.getDoc(ref);
  if (snap.exists()) {
    return snap.data();
  }
  const initial = {
    studentCode: baseInfo.studentCode || "",
    displayName: baseInfo.displayName || "สายลับ",
    classId: baseInfo.classId || "m3_default",
    xpTotal: 0,
    accuracyXp: 0,
    rankTitle: "Rookie Agent",
    badges: [],
    stats: { games: 0, probAttempts: 0, probCorrect: 0, bluffCaught: 0, byTopic: {} },
    updatedAt: Date.now()
  };
  await fsMod.setDoc(ref, initial);
  return initial;
}

export async function saveMatchAndProfile({ uid, roomCode = "BOT_SOLO", classId = "m3_default", mode = "bot", matchSummary, updatedProfile }) {
  if (!isFirebaseConfigured() || !uid) return false;
  const { db, fsMod } = await getFirebaseServices();

  const userRef = fsMod.doc(db, "users", uid);
  await fsMod.setDoc(userRef, { ...updatedProfile, classId, updatedAt: Date.now() }, { merge: true });

  const logRef = fsMod.doc(fsMod.collection(db, "gameLogs"));
  await fsMod.setDoc(logRef, {
    roomCode,
    classId,
    mode,
    participantUids: [uid],
    playedAt: Date.now(),
    ...matchSummary
  });
  return true;
}

export async function loadTeacherAnalytics(classId = "m3_default") {
  if (!isFirebaseConfigured()) return null;
  const { db, fsMod } = await getFirebaseServices();
  const q = fsMod.query(
    fsMod.collection(db, "gameLogs"),
    fsMod.where("classId", "==", classId)
  );
  const snap = await fsMod.getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
