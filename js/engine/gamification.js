const PROFILE_STORAGE_KEY = "agent01_player_profile_v1";

export const RANKS = [
  { id: "rookie", title: "Rookie Agent", thaiTitle: "สายลับฝึกหัด", minXp: 0 },
  { id: "field", title: "Field Agent", thaiTitle: "สายลับภาคสนาม", minXp: 150 },
  { id: "tactician", title: "Tactician", thaiTitle: "นักวางกลยุทธ์", minXp: 400 },
  { id: "mastermind", title: "Mastermind", thaiTitle: "จอมบงการความน่าจะเป็น", minXp: 800 }
];

export const BADGES = [
  {
    id: "first_mission",
    name: "First Operation",
    thaiName: "ปฏิบัติการแรกสำเร็จ",
    desc: "เล่นจบเกมครบ 5 รอบเป็นครั้งแรก"
  },
  {
    id: "prob_sniper",
    name: "Probability Sniper",
    thaiName: "มือแม่นความน่าจะเป็น",
    desc: "กดล็อกค่า P(E) ถูกต้องทุกครั้งที่บุก (อย่างน้อย 3 รอบ)"
  },
  {
    id: "bluff_hunter",
    name: "Bluff Hunter",
    thaiName: "นักล่าคำลวง",
    desc: "จับโกหก (Call Bluff) คู่แข่งสำเร็จสะสม 2 ครั้ง"
  },
  {
    id: "snap_master",
    name: "High Roller SNAP",
    thaiName: "เจ้าพ่อเกทับ x2",
    desc: "ชนะรอบที่มีการเกทับ (SNAP x2) สำเร็จ"
  },
  {
    id: "calculated_risk",
    name: "Calculated Risk",
    thaiName: "กล้าเสี่ยงอย่างมีหลักการ",
    desc: "ทำภารกิจที่มีค่า P(E) น้อยกว่า 0.35 สำเร็จพร้อมคำนวณถูกต้อง"
  },
  {
    id: "sample_master",
    name: "Sample Space Master",
    thaiName: "ปรมาจารย์ปริภูมิตัวอย่าง",
    desc: "คำนวณค่า P(E) ถูกต้องสะสมครบ 15 ครั้ง"
  }
];

export function getRankForXp(xpTotal = 0) {
  let current = RANKS[0];
  let next = RANKS[1] || null;
  for (let i = 0; i < RANKS.length; i++) {
    if (xpTotal >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const progressPct = next
    ? Math.min(100, Math.round(((xpTotal - current.minXp) / (next.minXp - current.minXp)) * 100))
    : 100;
  return { current, next, progressPct };
}

export function createDefaultProfile(displayName = "Agent", studentCode = "") {
  return {
    displayName,
    studentCode,
    xpTotal: 0,
    accuracyXp: 0,
    rankTitle: RANKS[0].title,
    badges: [],
    stats: {
      games: 0,
      probAttempts: 0,
      probCorrect: 0,
      bluffCaught: 0,
      snapWins: 0,
      byTopic: {}
    }
  };
}

export function loadLocalProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw);
    return {
      ...createDefaultProfile(),
      ...parsed,
      stats: { ...createDefaultProfile().stats, ...(parsed.stats || {}) }
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveLocalProfile(profile) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function evaluateMatchGamification(humanPlayer, roundHistory, standings, existingProfile) {
  const prev = existingProfile
    ? JSON.parse(JSON.stringify(existingProfile))
    : createDefaultProfile(humanPlayer.displayName, humanPlayer.studentCode);
  const oldRank = getRankForXp(prev.xpTotal).current;

  const probAttempts = roundHistory.filter((r) => r.humanResult && r.humanResult.probChecked).length;
  const probCorrect = roundHistory.filter((r) => r.humanResult && r.humanResult.isProbCorrect).length;
  const bluffCaughtThisMatch = roundHistory.filter((r) => r.humanResult && r.humanResult.exposeSuccess).length;
  const snapWinThisMatch = roundHistory.some(
    (r) => r.stakeMultiplier >= 2 && r.humanResult && r.humanResult.delta > 0
  );
  const riskyWin = roundHistory.some(
    (r) =>
      r.humanResult &&
      r.humanResult.decision === "raid" &&
      r.humanResult.missionSuccess &&
      r.humanResult.isProbCorrect &&
      r.humanResult.expectedStats.decimal < 0.35
  );

  const placement = standings.findIndex((p) => p.uid === humanPlayer.uid) + 1;
  const chipsVal = humanPlayer.chips ?? humanPlayer.score ?? 0;
  const compXp = Math.max(20, 60 - (placement - 1) * 12) + Math.max(0, chipsVal);
  const accuracyXp = probCorrect * 25;
  const totalEarnedXp = compXp + accuracyXp;

  prev.displayName = humanPlayer.displayName || prev.displayName;
  prev.studentCode = humanPlayer.studentCode || prev.studentCode;
  prev.xpTotal += totalEarnedXp;
  prev.accuracyXp += accuracyXp;
  prev.stats.games += 1;
  prev.stats.probAttempts += probAttempts;
  prev.stats.probCorrect += probCorrect;
  prev.stats.bluffCaught += bluffCaughtThisMatch;
  if (snapWinThisMatch) prev.stats.snapWins = (prev.stats.snapWins || 0) + 1;

  for (const r of roundHistory) {
    const hr = r.humanResult;
    if (!hr || !hr.probChecked || !hr.mission) continue;
    const tag = hr.mission.topicTag || "general";
    if (!prev.stats.byTopic[tag]) {
      prev.stats.byTopic[tag] = { label: hr.mission.topicLabel || tag, attempts: 0, correct: 0 };
    }
    prev.stats.byTopic[tag].attempts += 1;
    if (hr.isProbCorrect) prev.stats.byTopic[tag].correct += 1;
  }

  const unlockedNow = [];
  const grant = (badgeId) => {
    if (!prev.badges.includes(badgeId)) {
      prev.badges.push(badgeId);
      const def = BADGES.find((b) => b.id === badgeId);
      if (def) unlockedNow.push(def);
    }
  };

  grant("first_mission");
  if (probAttempts >= 3 && probCorrect === probAttempts) grant("prob_sniper");
  if (prev.stats.bluffCaught >= 2) grant("bluff_hunter");
  if (snapWinThisMatch) grant("snap_master");
  if (riskyWin) grant("calculated_risk");
  if (prev.stats.probCorrect >= 15) grant("sample_master");

  const newRankInfo = getRankForXp(prev.xpTotal);
  prev.rankTitle = newRankInfo.current.title;
  const rankUp = newRankInfo.current.id !== oldRank.id;

  saveLocalProfile(prev);

  return {
    compXp,
    accuracyXp,
    totalEarnedXp,
    placement,
    matchAccuracyPct: probAttempts > 0 ? Math.round((probCorrect / probAttempts) * 100) : 0,
    rankInfo: newRankInfo,
    rankUp,
    newlyUnlockedBadges: unlockedNow,
    newProfile: prev
  };
}
