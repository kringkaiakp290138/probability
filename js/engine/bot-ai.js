import { computeLiveProbability } from "./prob-engine.js";

export const BOT_LEVELS = {
  rookie: {
    id: "rookie",
    label: "มือใหม่",
    avatarKey: "rookie",
    codename: "Rookie-7",
    calcAccuracy: 0.48,
    bluffRate: 0.18,
    snapRate: 0.18,
    exposeRate: 0.18
  },
  analyst: {
    id: "analyst",
    label: "นักวิเคราะห์",
    avatarKey: "analyst",
    codename: "Cipher-9",
    calcAccuracy: 0.86,
    bluffRate: 0.28,
    snapRate: 0.42,
    exposeRate: 0.46
  },
  bluffer: {
    id: "bluffer",
    label: "จอมบลัฟ",
    avatarKey: "bluffer",
    codename: "Mirage-X",
    calcAccuracy: 0.76,
    bluffRate: 0.65,
    snapRate: 0.62,
    exposeRate: 0.55
  }
};

const BANTER = {
  bluffPlay: [
    "หึ... วางการ์ดลับไว้แล้ว กล้าจับไหมล่ะ?",
    "รอบนี้สแกนเจอของดีแน่ๆ ลองเสี่ยงดูสิ!",
    "หน้าไพ่เข้าทางสุดๆ ระวังหมดหน้าตักนะ",
    "วางหมากไว้เรียบร้อย ใครจะกล้าสู้?"
  ],
  shiftPlay: [
    "ขอตัดไพ่ทิ้ง 1 ใบนะ n(S) เปลี่ยนแล้ว คำนวณใหม่ดีๆ!",
    "แทรกแซงกองกลาง! โอกาสของนายเพิ่งเปลี่ยนไป",
    "ตัดตัวกวนออกไปแล้ว รอบนี้เข้าทางฉัน"
  ],
  scanPlay: [
    "สแกนเรียบร้อย... ข้อมูลชัดแจ๋ว",
    "แอบส่องแล้ว ตัวเลขน่าสนใจดีนี่"
  ],
  botSnap: [
    "⚡ SNAP x2! มั่นใจเกินร้อย กล้าตามไหม?",
    "⚡ เกทับสองเท่า! ถ้าไม่ชัวร์ก็หมอบไปซะ",
    "⚡ ขอเบิ้ลเดิมพัน! โอกาสมันฟ้องอยู่ทนโท่"
  ],
  reactToHumanSnapCall: [
    "กล้าเกทับเหรอ? ฉันคำนวณแล้ว ขอตามสู้!",
    "คิดว่าขู่ได้เหรอ... จัดมาเลย!",
    "น่าสงสัยว่าบลัฟนะเนี่ย แต่ฉันไม่ถอย!"
  ],
  reactToHumanSnapFold: [
    "อืม... ดูมั่นใจเกินไป ขอหมอบเก็บชิปดีกว่า",
    "ความเสี่ยงไม่คุ้มเดิมพันสองเท่า ถอยก่อนนะ!"
  ],
  caughtBluffing: [
    "โอ๊ย! อ่านออกได้ไงเนี่ย โดนจับบลัฟเต็มๆ!",
    "พลาดจนได้... ตาหน้าไม่พลาดแน่"
  ],
  winRoll: [
    "เป๊ะตามที่คำนวณไว้ ชิปนี้ขอรับไปนะ!",
    "คณิตศาสตร์ไม่เคยโกหกใคร!"
  ],
  loseRoll: [
    "โห... โอกาสตั้งเยอะแต่เปิดพลาดได้ไง!",
    "ดวงแตกเฉย! แต่รอบหน้าเอาคืนแน่"
  ]
};

export function pickBanter(category) {
  const list = BANTER[category] || ["..."];
  return list[Math.floor(Math.random() * list.length)];
}

export function createBotPlayer(index, botLevel = "analyst", teamId = null, role = "solo", isAlly = false) {
  const cfg = BOT_LEVELS[botLevel] || BOT_LEVELS.analyst;
  const fallbackNames = ["Cipher-9", "Mirage-X", "Viper-4", "Nova-8"];
  const name = isAlly
    ? "Echo-2 (คู่หูสแกน)"
    : `${index === 1 ? cfg.codename : fallbackNames[index % fallbackNames.length]} (${cfg.label})`;

  return {
    uid: `bot_${index}`,
    studentCode: `BOT0${index}`,
    displayName: name,
    avatarKey: isAlly ? "ally" : cfg.avatarKey,
    teamId,
    role,
    isBot: true,
    isAlly,
    botLevel: cfg.id,
    chips: 12,
    hand: ["scan", "shift", "decoy"],
    connected: true,
    hasFaceDownCard: false,
    isBluffing: false,
    folded: false,
    snapped: false,
    speech: isAlly ? "พร้อมสแกนช่วยทีม Alpha แล้ว!" : "พร้อมประลองความน่าจะเป็น!"
  };
}

/**
 * บอทตัดสินใจเล่นการ์ด 1 ใบ และตัดสินใจว่าจะกด SNAP x2 หรือไม่
 */
export function decideBotTableAction(bot, roundState, mission) {
  const cfg = BOT_LEVELS[bot.botLevel] || BOT_LEVELS.analyst;
  const stats = computeLiveProbability(mission, roundState.removedIds, roundState.useReTarget);
  const hand = bot.hand || [];

  let action = {
    gadget: null,
    isBluff: false,
    removedItemId: null,
    wantsSnap: false,
    speech: null
  };

  // Ally bot in Team mode focuses on helping with Scan
  if (bot.isAlly) {
    action.gadget = "scan";
    action.speech = `สแกนแล้ว! P(E) ตอนนี้อยู่ราวๆ ${stats.percent}% ลองเช็กดูนะ`;
    return action;
  }

  // 1. Choose gadget play
  if (hand.includes("decoy") && Math.random() < cfg.bluffRate) {
    action.gadget = "decoy";
    action.isBluff = true;
    action.speech = pickBanter("bluffPlay");
  } else if (hand.includes("shift") && mission.shiftable && stats.nS > 4 && Math.random() < 0.45) {
    const removedSet = new Set(roundState.removedIds);
    const nonEvents = mission.sampleSpace.filter((x) => !removedSet.has(x.id) && !(roundState.useReTarget ? x.isReTargetEvent : x.isEvent));
    const pick = nonEvents.length ? nonEvents[Math.floor(Math.random() * nonEvents.length)] : null;
    if (pick) {
      action.gadget = "shift";
      action.removedItemId = pick.id;
      action.speech = pickBanter("shiftPlay");
    }
  } else if (hand.includes("scan") && Math.random() < 0.4) {
    action.gadget = "scan";
    action.speech = pickBanter("scanPlay");
  }

  // 2. Decide whether Bot slams SNAP x2!
  const strongOdds = stats.decimal >= 0.48;
  if ((strongOdds && Math.random() < cfg.snapRate) || (action.isBluff && cfg.id === "bluffer" && Math.random() < 0.55)) {
    action.wantsSnap = true;
    action.speech = pickBanter("botSnap");
  }

  return action;
}

/**
 * บอทตอบสนองเมื่อผู้เล่นกด SNAP x2
 */
export function reactBotToHumanSnap(bot, stats) {
  const cfg = BOT_LEVELS[bot.botLevel] || BOT_LEVELS.analyst;
  if (bot.isAlly) {
    return { fold: false, speech: "เกทับสวยมาก! ลุยไปด้วยกันเลย!" };
  }
  const foldChance = stats.decimal < 0.35 && !bot.isBluffing ? (cfg.id === "analyst" ? 0.55 : 0.35) : 0.12;
  if (Math.random() < foldChance) {
    return { fold: true, speech: pickBanter("reactToHumanSnapFold") };
  }
  return { fold: false, speech: pickBanter("reactToHumanSnapCall") };
}

/**
 * บอทตัดสินใจขั้นสุดท้ายก่อนเปิดผล 3D Showdown
 */
export function decideBotFinalMove(bot, stats, humanHasFaceDown) {
  const cfg = BOT_LEVELS[bot.botLevel] || BOT_LEVELS.analyst;
  if (bot.folded) {
    return { decision: "fold", isProbCorrect: false };
  }
  if (!bot.isAlly && humanHasFaceDown && Math.random() < cfg.exposeRate * 0.65) {
    return { decision: "call_bluff_human", isProbCorrect: Math.random() < cfg.calcAccuracy };
  }
  if (!bot.isAlly && stats.decimal < 0.22 && !bot.isBluffing && Math.random() < 0.35) {
    return { decision: "fold", isProbCorrect: false };
  }
  return {
    decision: "raid",
    isProbCorrect: Math.random() < cfg.calcAccuracy
  };
}
