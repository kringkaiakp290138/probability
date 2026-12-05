import { computeLiveProbability } from "./prob-engine.js";

export const BOT_LEVELS = {
  rookie: {
    id: "rookie",
    label: "มือใหม่",
    calcAccuracy: 0.45,
    bluffRate: 0.15,
    exposeRate: 0.2
  },
  analyst: {
    id: "analyst",
    label: "นักวิเคราะห์",
    calcAccuracy: 0.85,
    bluffRate: 0.25,
    exposeRate: 0.45
  },
  bluffer: {
    id: "bluffer",
    label: "จอมบลัฟ",
    calcAccuracy: 0.78,
    bluffRate: 0.6,
    exposeRate: 0.6
  }
};

export function createBotPlayer(index, botLevel = "analyst", teamId = null, role = "solo") {
  const cfg = BOT_LEVELS[botLevel] || BOT_LEVELS.analyst;
  const codeNames = ["Agent-AI", "Cipher-Bot", "Viper-AI", "Nova-Bot"];
  return {
    uid: `bot_${index}`,
    studentCode: `BOT0${index}`,
    displayName: `${codeNames[(index - 1) % codeNames.length]} (${cfg.label})`,
    teamId,
    role,
    isBot: true,
    botLevel: cfg.id,
    score: 0,
    hand: ["scan", "shift", "decoy"],
    connected: true,
    submitted: false
  };
}

export function decideBotTactical(bot, roundState, missionsMap) {
  const cfg = BOT_LEVELS[bot.botLevel] || BOT_LEVELS.analyst;
  const hand = bot.hand || [];
  if (!hand.length) {
    return { gadget: null, isBluff: false, bluffClaim: null, targetMissionId: null, targetItemId: null };
  }

  // Decide whether to bluff with Decoy
  if (hand.includes("decoy") && Math.random() < cfg.bluffRate) {
    const claims = ["สแกนเจอรหัสเป้าหมายแล้ว!", "คำนวณแล้วรอบนี้ P(E) สูงมาก", "วางกับดักป้องกันระบบไว้แล้ว"];
    return {
      gadget: "decoy",
      isBluff: true,
      bluffClaim: claims[Math.floor(Math.random() * claims.length)],
      targetMissionId: null,
      targetItemId: null
    };
  }

  // Analyst / Bluffer tries Shift on a shiftable mission
  if (hand.includes("shift") && Math.random() < 0.55) {
    const shiftableId = roundState.missionIds.find((id) => {
      const m = missionsMap.get(id);
      const removed = roundState.removedByMission[id] || [];
      return m && m.shiftable && m.sampleSpace.length - removed.length > 3;
    });
    if (shiftableId) {
      const m = missionsMap.get(shiftableId);
      const removed = new Set(roundState.removedByMission[shiftableId] || []);
      const candidates = m.sampleSpace.filter((x) => !removed.has(x.id) && !x.isEvent);
      const pick = candidates.length
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : m.sampleSpace.find((x) => !removed.has(x.id));
      if (pick) {
        return {
          gadget: "shift",
          isBluff: false,
          bluffClaim: "ใช้การ์ดแทรกแซงตัดรหัสออกจากกองกลาง",
          targetMissionId: shiftableId,
          targetItemId: pick.id
        };
      }
    }
  }

  // Otherwise maybe Scan
  if (hand.includes("scan") && Math.random() < 0.5) {
    return {
      gadget: "scan",
      isBluff: false,
      bluffClaim: "ใช้การ์ดสแกนตรวจสอบข้อมูลลับ",
      targetMissionId: roundState.missionIds[0],
      targetItemId: null
    };
  }

  return { gadget: null, isBluff: false, bluffClaim: null, targetMissionId: null, targetItemId: null };
}

export function decideBotOddsLock(bot, roundState, missionsMap, allPlayers, publicActions) {
  const cfg = BOT_LEVELS[bot.botLevel] || BOT_LEVELS.analyst;

  // Evaluate expected value of both missions
  const evaluated = roundState.missionIds.map((id) => {
    const m = missionsMap.get(id);
    const removed = roundState.removedByMission[id] || [];
    const useRT = Boolean(roundState.reTargetedByMission[id]);
    const stats = computeLiveProbability(m, removed, useRT);
    const ev = stats.decimal * m.basePoints;
    return { id, mission: m, stats, ev };
  });

  evaluated.sort((a, b) => b.ev - a.ev);
  const best = cfg.id === "rookie"
    ? evaluated[Math.floor(Math.random() * evaluated.length)]
    : evaluated[0];

  // Check if someone placed a face-down card to expose
  const suspects = allPlayers.filter(
    (p) => p.uid !== bot.uid && p.teamId !== bot.teamId && publicActions[p.uid]?.hasFaceDownCard
  );

  let decision = "raid";
  let exposeTargetUid = null;

  if (suspects.length > 0 && Math.random() < cfg.exposeRate) {
    decision = "expose";
    exposeTargetUid = suspects[Math.floor(Math.random() * suspects.length)].uid;
  } else if (best.stats.decimal < 0.25 && bot.hand.length < 3 && Math.random() < 0.45) {
    decision = "retreat";
  }

  const isProbCorrect = Math.random() < cfg.calcAccuracy;
  let probInput = best.stats.fraction;
  if (!isProbCorrect) {
    const fakeDen = Math.max(2, best.stats.nS);
    const fakeNum = (best.stats.nE + 1) % fakeDen;
    probInput = `${fakeNum}/${fakeDen}`;
  }

  return {
    chosenMissionId: best.id,
    decision,
    exposeTargetUid,
    probInput,
    isProbCorrect,
    useCalcShield: bot.hand.includes("calc_shield") && decision === "raid" && best.stats.decimal < 0.5
  };
}
