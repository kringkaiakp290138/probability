import { getFirebaseServices } from "../config/firebase-init.js";

export function generateRoomCode(prefix = "AKP") {
  const digits = Math.floor(100 + Math.random() * 900);
  return `${prefix}${digits}`;
}

export async function createOnlineRoom({
  teacherUid,
  classId = "m3_default",
  mode = "solo",
  missionPack = "mixed_all",
  oddsLockSec = 40,
  missionIds = []
}) {
  const services = await getFirebaseServices();
  if (!services) {
    throw new Error("Firebase ยังไม่ถูกตั้งค่า");
  }
  const { rtdb, rtdbMod } = services;
  const roomCode = generateRoomCode();
  const roomRef = rtdbMod.ref(rtdb, `rooms/${roomCode}`);

  const initialRoom = {
    meta: {
      teacherUid,
      classId,
      mode,
      status: "lobby",
      missionPack,
      oddsLockSec,
      roundTotal: 5,
      currentRound: 0,
      createdAt: Date.now()
    },
    phase: {
      state: "lobby",
      endsAt: 0
    },
    board: {
      missions: missionIds.slice(0, 2),
      removedByMission: {},
      reTargetedByMission: {}
    },
    players: {},
    publicActions: {},
    teamSignals: {}
  };

  await rtdbMod.set(roomRef, initialRoom);
  return { roomCode, room: initialRoom };
}

export async function joinOnlineRoom({ roomCode, uid, studentCode, displayName, teamId = null, role = "solo" }) {
  const services = await getFirebaseServices();
  if (!services) {
    throw new Error("Firebase ยังไม่ถูกตั้งค่า");
  }
  const { rtdb, rtdbMod } = services;
  const code = String(roomCode).trim().toUpperCase();
  const metaSnap = await rtdbMod.get(rtdbMod.ref(rtdb, `rooms/${code}/meta`));
  if (!metaSnap.exists()) {
    throw new Error(`ไม่พบห้องรหัส ${code}`);
  }

  const playerRef = rtdbMod.ref(rtdb, `rooms/${code}/players/${uid}`);
  await rtdbMod.set(playerRef, {
    studentCode: studentCode || "",
    displayName: displayName || "สายลับ",
    teamId,
    role,
    isBot: false,
    botLevel: null,
    score: 0,
    handCount: 3,
    connected: true,
    submitted: false
  });

  // Auto-mark disconnected if network drops
  rtdbMod.onDisconnect(rtdbMod.ref(rtdb, `rooms/${code}/players/${uid}/connected`)).set(false);

  // Initialize private secret hand under roomSecrets/{roomCode}/{uid}
  const secretRef = rtdbMod.ref(rtdb, `roomSecrets/${code}/${uid}`);
  await rtdbMod.update(secretRef, {
    hand: ["scan", "shift", "decoy"]
  });

  return metaSnap.val();
}

export async function subscribeRoom(roomCode, onRoomUpdate) {
  const services = await getFirebaseServices();
  if (!services) return () => {};
  const { rtdb, rtdbMod } = services;
  const code = String(roomCode).trim().toUpperCase();
  const roomRef = rtdbMod.ref(rtdb, `rooms/${code}`);
  return rtdbMod.onValue(roomRef, (snap) => {
    onRoomUpdate(snap.exists() ? snap.val() : null);
  });
}

export async function subscribePlayerSecrets(roomCode, uid, onSecretsUpdate) {
  const services = await getFirebaseServices();
  if (!services) return () => {};
  const { rtdb, rtdbMod } = services;
  const code = String(roomCode).trim().toUpperCase();
  const secretRef = rtdbMod.ref(rtdb, `roomSecrets/${code}/${uid}`);
  return rtdbMod.onValue(secretRef, (snap) => {
    onSecretsUpdate(snap.exists() ? snap.val() : null);
  });
}

export async function submitTacticalAction({
  roomCode,
  roundNum,
  uid,
  publicAction,
  secretAction,
  removedMissionId = null,
  removedItemId = null,
  reTargetMissionId = null
}) {
  const services = await getFirebaseServices();
  if (!services) return;
  const { rtdb, rtdbMod } = services;
  const code = String(roomCode).trim().toUpperCase();
  const updates = {};

  updates[`rooms/${code}/publicActions/round_${roundNum}/${uid}`] = publicAction;
  updates[`roomSecrets/${code}/${uid}/round_${roundNum}_tactical`] = secretAction;

  if (removedMissionId && removedItemId) {
    updates[`rooms/${code}/board/removedByMission/${removedMissionId}/${removedItemId}`] = {
      removedBy: uid,
      ts: Date.now()
    };
  }
  if (reTargetMissionId) {
    updates[`rooms/${code}/board/reTargetedByMission/${reTargetMissionId}`] = true;
  }
  await rtdbMod.update(rtdbMod.ref(rtdb), updates);
}

export async function submitOddsLockAction({ roomCode, roundNum, uid, submission }) {
  const services = await getFirebaseServices();
  if (!services) return;
  const { rtdb, rtdbMod } = services;
  const code = String(roomCode).trim().toUpperCase();
  const updates = {};
  updates[`roomSecrets/${code}/${uid}/round_${roundNum}_submission`] = submission;
  updates[`rooms/${code}/players/${uid}/submitted`] = true;
  await rtdbMod.update(rtdbMod.ref(rtdb), updates);
}

export async function sendTeamSignal({ roomCode, teamId, senderUid, signalCode }) {
  const services = await getFirebaseServices();
  if (!services || !teamId) return;
  const { rtdb, rtdbMod } = services;
  const code = String(roomCode).trim().toUpperCase();
  await rtdbMod.set(rtdbMod.ref(rtdb, `rooms/${code}/teamSignals/${teamId}`), {
    senderUid,
    signalCode,
    updatedAt: Date.now()
  });
}

export async function updateRoomControl({ roomCode, status, currentRound, phaseState, endsAt, missions }) {
  const services = await getFirebaseServices();
  if (!services) return;
  const { rtdb, rtdbMod } = services;
  const code = String(roomCode).trim().toUpperCase();
  const updates = {};
  if (status !== undefined) updates[`rooms/${code}/meta/status`] = status;
  if (currentRound !== undefined) updates[`rooms/${code}/meta/currentRound`] = currentRound;
  if (phaseState !== undefined) updates[`rooms/${code}/phase/state`] = phaseState;
  if (endsAt !== undefined) updates[`rooms/${code}/phase/endsAt`] = endsAt;
  if (missions !== undefined) updates[`rooms/${code}/board/missions`] = missions;
  await rtdbMod.update(rtdbMod.ref(rtdb), updates);
}
