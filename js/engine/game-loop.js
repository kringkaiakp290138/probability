import { computeLiveProbability, evaluateProbabilityAnswer, drawRandomOutcome } from "./prob-engine.js";
import { createBotPlayer, decideBotTableAction, reactBotToHumanSnap, decideBotFinalMove, pickBanter } from "./bot-ai.js";

export const GADGET_CATALOG = {
  scan: {
    id: "scan",
    name: "สแกนเรดาร์",
    enName: "SCAN",
    rarity: "cyan",
    tag: "ส่องข้อมูล",
    desc: "ไฮไลต์เป้าหมาย E 2 ชิ้น + ตรวจจับว่าคู่แข่งบลัฟจริงหรือไม่!"
  },
  shift: {
    id: "shift",
    name: "ตัดไพ่กองกลาง",
    enName: "SHIFT",
    rarity: "amber",
    tag: "เปลี่ยน n(S)",
    desc: "เผาการ์ดออกจากปริภูมิตัวอย่าง 1 ใบ ทำให้ค่า P(E) เปลี่ยนทันที"
  },
  decoy: {
    id: "decoy",
    name: "การ์ดลวงบลัฟ",
    enName: "DECOY",
    rarity: "crimson",
    tag: "บลัฟ +3 ชิป",
    desc: "วางไพ่คว่ำหลอกคู่แข่ง! ถ้าไม่โดนจับรับโบนัส +3 ชิป (โดนจับ -3)"
  },
  re_target: {
    id: "re_target",
    name: "พลิกเป้าหมาย",
    enName: "RE-TARGET",
    rarity: "indigo",
    tag: "เปลี่ยน E'",
    desc: "เปลี่ยนเงื่อนไขเหตุการณ์ E ของโต๊ะเป็น E' หักหลังคู่แข่งที่เพิ่งเกทับ!"
  },
  calc_shield: {
    id: "calc_shield",
    name: "เกราะคำนวณ",
    enName: "SHIELD",
    rarity: "emerald",
    tag: "กันเสียชิป",
    desc: "ถ้าล็อก P(E) ถูกแต่เปิดผลสุ่มพลาด ไม่เสียเดิมพันแถมได้ +1 ชิป"
  },
  overclock: {
    id: "overclock",
    name: "โอเวอร์คล็อก",
    enName: "OVERCLOCK",
    rarity: "gold",
    tag: "โบนัส +2 ชิป",
    desc: "เพิ่มโบนัสท่าไม้ตายล็อกค่า P(E) รอบนี้เป็น +4 ชิป (จากปกติ +2)"
  }
};

const DECK_POOL = [
  "scan", "scan", "scan",
  "shift", "shift", "shift",
  "decoy", "decoy", "decoy",
  "re_target", "re_target",
  "calc_shield", "calc_shield",
  "overclock", "overclock"
];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class GameSession {
  constructor({ mode = "bot", botLevel = "analyst", humanName = "สายลับ 01", studentCode = "", missions = [], onStateChange = () => {}, onEvent = () => {} }) {
    this.mode = mode;
    this.botLevel = botLevel;
    this.roundTotal = 5;
    this.currentRound = 0;
    this.stage = "table"; // 'table' | 'showdown' | 'finished'
    this.onStateChange = onStateChange;
    this.onEvent = onEvent;

    this.missions = missions;
    this.missionsMap = new Map(missions.map((m) => [m.id, m]));
    this.usedMissionIds = new Set();
    this.deck = shuffle(DECK_POOL);

    this.humanUid = "human_player";
    this.players = this._initPlayers(humanName, studentCode);
    this.roundState = null;
    this.roundHistory = [];
    this.teamSignalLog = [];
    this._timeouts = [];
  }

  _clearTimeouts() {
    this._timeouts.forEach((t) => clearTimeout(t));
    this._timeouts = [];
  }

  _drawCard() {
    if (this.deck.length === 0) this.deck = shuffle(DECK_POOL);
    return this.deck.pop();
  }

  _initPlayers(humanName, studentCode) {
    const human = {
      uid: this.humanUid,
      studentCode,
      displayName: humanName || "สายลับ 01",
      avatarKey: "human",
      teamId: this.mode === "team" ? "team_alpha" : null,
      role: this.mode === "team" ? "analyst" : "solo",
      isBot: false,
      isAlly: false,
      chips: 12,
      hand: ["scan", "shift", "decoy", "re_target"],
      hasFaceDownCard: false,
      isBluffing: false,
      folded: false,
      snapped: false,
      speech: ""
    };

    if (this.mode === "duel") {
      return [human, createBotPlayer(1, this.botLevel, null, "solo", false)];
    }
    if (this.mode === "team") {
      return [
        human,
        createBotPlayer(1, "analyst", "team_alpha", "scanner", true),
        createBotPlayer(2, this.botLevel, "team_beta", "analyst", false),
        createBotPlayer(3, "bluffer", "team_beta", "scanner", false)
      ];
    }
    return [
      human,
      createBotPlayer(1, this.botLevel, null, "solo", false),
      createBotPlayer(2, this.botLevel === "bluffer" ? "analyst" : "bluffer", null, "solo", false)
    ];
  }

  getHuman() {
    return this.players.find((p) => p.uid === this.humanUid);
  }

  _pickMission() {
    const avail = this.missions.filter((m) => !this.usedMissionIds.has(m.id));
    const pool = avail.length ? avail : this.missions;
    // Scale excitement across 5 rounds: R1-R2 Tier 1-2, R3-R4 Tier 2-3, R5 Tier 3
    let preferred = pool;
    if (this.currentRound <= 2) preferred = pool.filter((m) => m.tier <= 2);
    else if (this.currentRound === 5) preferred = pool.filter((m) => m.tier === 3);
    else preferred = pool.filter((m) => m.tier >= 2);

    const list = preferred.length ? preferred : pool;
    const picked = list[Math.floor(Math.random() * list.length)];
    this.usedMissionIds.add(picked.id);
    return picked;
  }

  startNextRound() {
    this._clearTimeouts();
    if (this.currentRound >= this.roundTotal) {
      this.stage = "finished";
      this.onStateChange(this);
      return;
    }

    this.currentRound += 1;
    const mission = this._pickMission();
    const baseStake = mission.tier === 1 ? 2 : mission.tier === 2 ? 3 : 4;

    this.players.forEach((p) => {
      p.hasFaceDownCard = false;
      p.isBluffing = false;
      p.folded = false;
      p.snapped = false;
      if (!p.isBot && p.hand.length < 4) {
        p.hand.push(this._drawCard());
      }
      if (p.isBot && p.hand.length < 3) {
        p.hand.push(this._drawCard());
      }
    });

    this.roundState = {
      roundNum: this.currentRound,
      mission,
      baseStake,
      stakeMultiplier: 1, // 1, 2 (SNAP), 4 (DOUBLE SNAP)
      snappedByHuman: false,
      snappedByBot: false,
      removedIds: [],
      useReTarget: false,
      scannedItemIds: [],
      scannedBluffInfo: null, // { uid, isBluff }
      humanCardPlayed: false,
      shieldActive: false,
      overclockActive: false,
      tableFeed: [`เปิดตู้เซฟรอบที่ ${this.currentRound}: ${mission.title} (เดิมพันเริ่มต้น ${baseStake} ชิป)`]
    };

    this.stage = "table";
    this.onStateChange(this);
    this._scheduleBotTableActions();
  }

  getCurrentStake() {
    if (!this.roundState) return 2;
    return this.roundState.baseStake * this.roundState.stakeMultiplier;
  }

  _pushFeed(text) {
    if (!this.roundState) return;
    this.roundState.tableFeed.unshift(text);
    this.roundState.tableFeed = this.roundState.tableFeed.slice(0, 5);
  }

  _scheduleBotTableActions() {
    const bots = this.players.filter((p) => p.isBot);
    bots.forEach((bot, idx) => {
      const handle = setTimeout(() => {
        if (this.stage !== "table" || !this.roundState) return;
        const act = decideBotTableAction(bot, this.roundState, this.roundState.mission);

        if (act.gadget && bot.hand.includes(act.gadget)) {
          bot.hand.splice(bot.hand.indexOf(act.gadget), 1);
        }

        if (act.gadget === "decoy") {
          bot.hasFaceDownCard = true;
          bot.isBluffing = true;
          this._pushFeed(`🃏 ${bot.displayName} วางการ์ดคว่ำบนโต๊ะ!`);
          this.onEvent("bot_card", { bot, gadget: "decoy" });
        } else if (act.gadget === "shift" && act.removedItemId) {
          if (!this.roundState.removedIds.includes(act.removedItemId)) {
            this.roundState.removedIds.push(act.removedItemId);
            this._pushFeed(`🔥 ${bot.displayName} ใช้ Shift ตัดไพ่ออกจากกอง 1 ใบ!`);
            this.onEvent("bot_shift", { bot });
          }
        } else if (act.gadget === "scan") {
          bot.hasFaceDownCard = !bot.isAlly;
          if (bot.isAlly) {
            this._applyScanHints(1);
            this.sendTeamSignal(bot.displayName, act.speech);
          } else {
            this._pushFeed(`📡 ${bot.displayName} วางการ์ดคว่ำ (อ้างว่าสแกนข้อมูล)`);
          }
          this.onEvent("bot_card", { bot, gadget: "scan" });
        }

        if (act.wantsSnap && !this.roundState.snappedByBot && !bot.isAlly) {
          this.roundState.snappedByBot = true;
          bot.snapped = true;
          this.roundState.stakeMultiplier = Math.min(4, this.roundState.stakeMultiplier * 2);
          this._pushFeed(`⚡ ${bot.displayName} กดเกทับ SNAP x2! เดิมพันพุ่งเป็น ${this.getCurrentStake()} ชิป!`);
          this.onEvent("bot_snap", { bot, stake: this.getCurrentStake() });
        }

        if (act.speech) {
          bot.speech = act.speech;
        }
        this.onStateChange(this);
      }, 650 + idx * 750);
      this._timeouts.push(handle);
    });
  }

  _applyScanHints(count = 2) {
    const stats = computeLiveProbability(
      this.roundState.mission,
      this.roundState.removedIds,
      this.roundState.useReTarget
    );
    const set = new Set(this.roundState.scannedItemIds);
    for (const item of stats.eventItems) {
      if (set.size >= count + this.roundState.scannedItemIds.length) break;
      if (!set.has(item.id)) set.add(item.id);
    }
    this.roundState.scannedItemIds = Array.from(set);
  }

  playHumanCard(gadgetId, { itemId = null } = {}) {
    if (this.stage !== "table" || !this.roundState) {
      return { ok: false, message: "ไม่สามารถใช้การ์ดได้ในขณะนี้" };
    }
    if (this.roundState.humanCardPlayed) {
      return { ok: false, message: "รอบนี้เล่นการ์ดไปแล้ว 1 ใบ (กดเกทับ SNAP หรือตัดสินใจสู้ได้เลย!)" };
    }
    const human = this.getHuman();
    const idx = human.hand.indexOf(gadgetId);
    if (idx < 0) return { ok: false, message: "ไม่มีการ์ดใบนี้ในมือ" };

    const m = this.roundState.mission;

    if (gadgetId === "shift") {
      if (!m.shiftable) {
        return { ok: false, message: "ภารกิจลูกเต๋า/เหรียญเป็นอุปกรณ์คงที่ ตัดไพ่ไม่ได้ (เก็บ Shift ไว้ใช้รอบกองการ์ด/ชิปนะ!)" };
      }
      if (!itemId) {
        return { ok: false, needsShiftPick: true, message: "แตะเลือกการ์ด 1 ใบในปริภูมิตัวอย่างเพื่อเผาทิ้ง!" };
      }
      if (!this.roundState.removedIds.includes(itemId)) {
        this.roundState.removedIds.push(itemId);
      }
      this._pushFeed(`🔥 คุณใช้ Shift เผาการ์ดทิ้ง 1 ใบ! n(S) ลดลงแล้ว`);
    } else if (gadgetId === "scan") {
      this._applyScanHints(2);
      // Also reveal if any suspect rival is bluffing!
      const suspect = this.players.find((p) => p.isBot && !p.isAlly && p.hasFaceDownCard);
      if (suspect) {
        this.roundState.scannedBluffInfo = {
          uid: suspect.uid,
          name: suspect.displayName,
          isBluff: suspect.isBluffing
        };
      }
      this._pushFeed(
        suspect
          ? `📡 สแกนสำเร็จ! พบข้อมูล ${suspect.displayName}: ${suspect.isBluffing ? "🚨 กำลังบลัฟอยู่!" : "✅ ไม่ใช่การ์ดลวง"}`
          : "📡 สแกนสำเร็จ! ไฮไลต์สมาชิกเหตุการณ์ E บนกระดานแล้ว"
      );
    } else if (gadgetId === "decoy") {
      human.hasFaceDownCard = true;
      human.isBluffing = true;
      human.speech = "วางการ์ดลับไว้แล้ว... กล้าจับโกหกไหมล่ะ?";
      this._pushFeed("🃏 คุณวางการ์ดลวง (Decoy) คว่ำไว้บนโต๊ะ!");
    } else if (gadgetId === "re_target") {
      this.roundState.useReTarget = !this.roundState.useReTarget;
      this._pushFeed(`🎯 คุณใช้ Re-Target พลิกเงื่อนไขเป็น: ${this.roundState.mission.reTargetLabel}`);
    } else if (gadgetId === "calc_shield") {
      this.roundState.shieldActive = true;
      this._pushFeed("🛡️ เปิดใช้งานเกราะคำนวณ! กันเสียชิปหากล็อก P(E) ถูก");
    } else if (gadgetId === "overclock") {
      this.roundState.overclockActive = true;
      this._pushFeed("⚡ โอเวอร์คล็อกทำงาน! โบนัสล็อก P(E) เพิ่มเป็น +4 ชิป");
    }

    human.hand.splice(idx, 1);
    this.roundState.humanCardPlayed = true;
    this.onEvent("human_card", { gadgetId });
    this.onStateChange(this);
    return { ok: true, message: `เล่นการ์ด ${GADGET_CATALOG[gadgetId].name} แล้ว!` };
  }

  triggerHumanSnap() {
    if (this.stage !== "table" || !this.roundState || this.roundState.snappedByHuman) {
      return { ok: false, message: "คุณเกทับรอบนี้ไปแล้ว!" };
    }
    this.roundState.snappedByHuman = true;
    const human = this.getHuman();
    human.snapped = true;
    this.roundState.stakeMultiplier = Math.min(4, this.roundState.stakeMultiplier * 2);

    const stats = computeLiveProbability(
      this.roundState.mission,
      this.roundState.removedIds,
      this.roundState.useReTarget
    );

    this._pushFeed(`⚡ คุณกด SNAP x2! เดิมพันรอบนี้พุ่งเป็น ${this.getCurrentStake()} ชิป!`);
    this.onEvent("human_snap", { stake: this.getCurrentStake() });

    // Bots react dynamically!
    this.players.forEach((p) => {
      if (p.isBot) {
        const react = reactBotToHumanSnap(p, stats);
        p.speech = react.speech;
        if (react.fold) {
          p.folded = true;
          this._pushFeed(`🏳️ ${p.displayName} ยอมหมอบเพราะแรงกดดันจาก SNAP!`);
        }
      }
    });

    this.onStateChange(this);
    return { ok: true, stake: this.getCurrentStake() };
  }

  sendTeamSignal(senderName, text) {
    this.teamSignalLog.unshift({
      sender: senderName,
      text,
      ts: new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })
    });
    this.teamSignalLog = this.teamSignalLog.slice(0, 4);
    this.onStateChange(this);
  }

  getSuspectRivals() {
    return this.players.filter((p) => p.isBot && !p.isAlly && !p.folded && (p.hasFaceDownCard || p.snapped));
  }

  /**
   * ตัดสินใจจบตา (raid / expose / fold) และคำนวณผล Showdown
   */
  resolveHumanDecision({ decision, probInput = "", selectedChoiceIsCorrect = null, exposeTargetUid = null }) {
    if (this.stage !== "table" || !this.roundState) return null;
    this._clearTimeouts();

    const human = this.getHuman();
    const rs = this.roundState;
    const stake = this.getCurrentStake();
    const outcome = drawRandomOutcome(rs.mission, rs.removedIds, rs.useReTarget);
    const stats = outcome.stats;

    let probChecked = false;
    let isProbCorrect = false;
    let normalizedProbInput = probInput || "-";

    if (decision === "raid") {
      probChecked = true;
      if (typeof selectedChoiceIsCorrect === "boolean") {
        isProbCorrect = selectedChoiceIsCorrect;
      } else {
        const evalRes = evaluateProbabilityAnswer(probInput, stats, 0.01);
        isProbCorrect = evalRes.isCorrect;
        normalizedProbInput = evalRes.normalizedInput || probInput || "-";
      }
    }

    const caughtBluffers = new Set();
    const summaries = [];

    // 1. Evaluate Human
    let hDelta = 0;
    const hNotes = [];
    let hExposeSuccess = false;
    let hMissionSuccess = false;

    if (decision === "raid") {
      if (isProbCorrect) {
        const bonus = rs.overclockActive ? 4 : 2;
        hDelta += bonus;
        hNotes.push(`⚡ ล็อก P(E) เป๊ะ! (+${bonus} ชิป)`);
      } else {
        hNotes.push(`ล็อก P(E) คลาดเคลื่อน (เฉลย ${stats.fraction})`);
      }

      hMissionSuccess = outcome.isSuccess;
      if (hMissionSuccess) {
        hDelta += stake;
        hNotes.push(`🎯 เจาะระบบสำเร็จ! (+${stake} ชิป)`);
      } else if (rs.shieldActive && isProbCorrect) {
        hDelta += 1;
        hNotes.push(`🛡️ เกราะคำนวณกันเสียเดิมพัน (+1 ชิป)`);
      } else {
        hDelta -= Math.ceil(stake / 2);
        hNotes.push(`💥 ผลสุ่มพลาดเป้า (-${Math.ceil(stake / 2)} ชิป)`);
      }
    } else if (decision === "expose") {
      const target = this.players.find((p) => p.uid === exposeTargetUid);
      if (target && target.isBluffing) {
        const steal = 4;
        hDelta += steal;
        hExposeSuccess = true;
        caughtBluffers.add(target.uid);
        target.speech = pickBanter("caughtBluffing");
        hNotes.push(`🚨 จับโกหก ${target.displayName} คาหนังคาเขา! (+${steal} ชิป)`);
      } else {
        hDelta -= 2;
        hNotes.push(`❌ จับผิดตัว! ${target ? target.displayName : "คู่แข่ง"} ไม่ได้บลัฟ (-2 ชิป)`);
      }
    } else {
      // Fold & Draw 2 cards
      human.folded = true;
      hDelta -= 1;
      const c1 = this._drawCard();
      const c2 = this._drawCard();
      human.hand.push(c1, c2);
      hNotes.push(`🛡️ หมอบหนีเดิมพัน (-1 ชิป) จั่วไพ่เพิ่ม 2 ใบ`);
    }

    summaries.push({
      uid: human.uid,
      displayName: human.displayName,
      avatarKey: human.avatarKey,
      isBot: false,
      mission: rs.mission,
      decision,
      probInput: normalizedProbInput,
      probChecked,
      isProbCorrect,
      expectedStats: stats,
      drawnItem: outcome.drawnItem,
      missionSuccess: hMissionSuccess,
      exposeSuccess: hExposeSuccess,
      delta: hDelta,
      notes: hNotes
    });

    // 2. Evaluate Bots
    for (const bot of this.players.filter((p) => p.isBot)) {
      const move = decideBotFinalMove(bot, stats, human.hasFaceDownCard);
      let bDelta = 0;
      const bNotes = [];

      if (move.decision === "fold") {
        bDelta -= 1;
        bNotes.push("หมอบเก็บชิป (-1)");
      } else if (move.decision === "call_bluff_human") {
        if (human.isBluffing) {
          bDelta += 3;
          caughtBluffers.add(human.uid);
          bNotes.push("จับโกหกคุณได้! (+3)");
        } else {
          bDelta -= 2;
          bNotes.push("ทายบลัฟคุณพลาด (-2)");
        }
      } else {
        if (move.isProbCorrect) {
          bDelta += 2;
          bNotes.push("คำนวณ P(E) ถูก (+2)");
        }
        if (outcome.isSuccess) {
          bDelta += stake;
          bNotes.push(`เจาะสำเร็จ (+${stake})`);
          if (!caughtBluffers.has(bot.uid)) bot.speech = pickBanter("winRoll");
        } else {
          bDelta -= Math.ceil(stake / 2);
          bNotes.push(`ผลสุ่มพลาด (-${Math.ceil(stake / 2)})`);
          if (!caughtBluffers.has(bot.uid)) bot.speech = pickBanter("loseRoll");
        }
      }

      summaries.push({
        uid: bot.uid,
        displayName: bot.displayName,
        avatarKey: bot.avatarKey,
        isBot: true,
        mission: rs.mission,
        decision: move.decision,
        isProbCorrect: move.isProbCorrect,
        expectedStats: stats,
        drawnItem: outcome.drawnItem,
        missionSuccess: move.decision === "raid" && outcome.isSuccess,
        exposeSuccess: move.decision === "call_bluff_human" && human.isBluffing,
        delta: bDelta,
        notes: bNotes
      });
    }

    // 3. Apply Decoy bluff bonuses / penalties & update chip stacks
    for (const sum of summaries) {
      const pObj = this.players.find((x) => x.uid === sum.uid);
      if (pObj.isBluffing) {
        if (caughtBluffers.has(pObj.uid)) {
          sum.delta -= 3;
          sum.notes.push("โดนเปิดโปงการ์ดลวง (-3 ชิป)");
        } else if (!pObj.folded) {
          sum.delta += 3;
          sum.notes.push("บลัฟเนียนไม่มีใครจับ (+3 ชิป)");
        }
      }
      pObj.chips = Math.max(0, pObj.chips + sum.delta);
      pObj.score = pObj.chips; // compatibility alias
    }

    const humanResult = summaries.find((s) => s.uid === this.humanUid);
    const record = {
      roundNum: this.currentRound,
      mission: rs.mission,
      stake,
      stakeMultiplier: rs.stakeMultiplier,
      useReTarget: rs.useReTarget,
      removedIds: [...rs.removedIds],
      outcome,
      summaries,
      humanResult
    };
    this.roundHistory.push(record);
    this.stage = "showdown";
    this.onStateChange(this);
    return record;
  }

  getStandings() {
    return [...this.players].sort((a, b) => b.chips - a.chips);
  }
}
