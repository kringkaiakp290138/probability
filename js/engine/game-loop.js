import { computeLiveProbability, evaluateProbabilityAnswer, drawRandomOutcome } from "./prob-engine.js";
import { createBotPlayer, decideBotTactical, decideBotOddsLock } from "./bot-ai.js";

export const GADGET_CATALOG = {
  scan: {
    id: "scan",
    name: "สแกน (Scan)",
    phase: "tactical",
    desc: "ไฮไลต์องค์ประกอบที่เข้าเงื่อนไข E บนกระดาน 2 ชิ้น หรือตรวจสอบร่องรอยคู่แข่ง"
  },
  shift: {
    id: "shift",
    name: "แทรกแซง (Shift)",
    phase: "tactical",
    desc: "คลิกตัดการ์ดรหัส 1 ใบออกจากกองกลางแบบไม่ใส่คืน ค่า n(S) ลดลง 1 ทันที"
  },
  decoy: {
    id: "decoy",
    name: "วางกับดัก (Decoy)",
    phase: "tactical",
    desc: "วางการ์ดคว่ำเพื่อบลัฟคู่แข่ง หากไม่ถูกจับและภารกิจผ่านได้ +2 แต้ม (ถูกจับเสีย -2)"
  },
  expose: {
    id: "expose",
    name: "จับโกหก (Expose)",
    phase: "odds_lock",
    desc: "ใช้ในเฟส Odds Lock เพื่อชี้เป้าคู่แข่งที่วางการ์ดคว่ำ จับถูกได้ +3 แต้ม (ผิด -1)"
  },
  re_target: {
    id: "re_target",
    name: "ปรับเป้าหมาย (Re-Target)",
    phase: "tactical",
    desc: "เปลี่ยนเงื่อนไขเหตุการณ์ E ของภารกิจที่เลือกเป็นเงื่อนไขสำรอง ทำให้ n(E) เปลี่ยนทันที"
  },
  calc_shield: {
    id: "calc_shield",
    name: "เกราะวิเคราะห์ (Calc-Shield)",
    phase: "odds_lock",
    desc: "เปิดใช้ตอนบุกเจาะระบบ หากคำนวณ P(E) ถูกแต่เปิดผลสุ่มพลาด ได้แต้มปลอบใจ +1"
  }
};

const GADGET_DECK_POOL = [
  "scan", "scan", "scan", "scan",
  "shift", "shift", "shift", "shift",
  "decoy", "decoy", "decoy", "decoy",
  "expose", "expose", "expose", "expose",
  "re_target", "re_target",
  "calc_shield", "calc_shield"
];

export const PHASES = {
  reveal: { id: "reveal", label: "เปิดแฟ้มภารกิจ", durationSec: 15 },
  tactical: { id: "tactical", label: "ปฏิบัติการลับและบลัฟ", durationSec: 45 },
  odds_lock: { id: "odds_lock", label: "ล็อกเรดาร์ P(E) และตัดสินใจ", durationSec: 40 },
  resolution: { id: "resolution", label: "เปิดผลสุ่มและวัดใจ", durationSec: 0 },
  finished: { id: "finished", label: "สรุปปฏิบัติการ", durationSec: 0 }
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class GameSession {
  constructor({ mode = "bot", botLevel = "analyst", humanName = "สายลับ 01", studentCode = "", missions = [], oddsLockSec = 40, onStateChange = () => {} }) {
    this.mode = mode; // 'bot' | 'duel' | 'team' | 'online'
    this.botLevel = botLevel;
    this.roundTotal = 5;
    this.currentRound = 0;
    this.phase = "reveal";
    this.timeLeft = 0;
    this.timerHandle = null;
    this.oddsLockSec = oddsLockSec;
    this.onStateChange = onStateChange;

    this.missions = missions;
    this.missionsMap = new Map(missions.map((m) => [m.id, m]));
    this.usedMissionIds = new Set();
    this.gadgetDeck = shuffle(GADGET_DECK_POOL);

    this.humanUid = "human_player";
    this.players = this._initPlayers(humanName, studentCode);
    this.roundState = null;
    this.roundHistory = [];
    this.teamSignalLog = [];
  }

  _drawGadget() {
    if (this.gadgetDeck.length === 0) {
      this.gadgetDeck = shuffle(GADGET_DECK_POOL);
    }
    return this.gadgetDeck.pop();
  }

  _dealInitialHand() {
    return ["scan", "shift", "decoy", this._drawGadget()].slice(0, 3);
  }

  _initPlayers(humanName, studentCode) {
    const human = {
      uid: this.humanUid,
      studentCode,
      displayName: humanName || "สายลับ 01",
      teamId: this.mode === "team" ? "team_alpha" : null,
      role: this.mode === "team" ? "analyst" : "solo",
      isBot: false,
      botLevel: null,
      score: 0,
      hand: ["scan", "shift", "decoy", "re_target"],
      connected: true,
      submitted: false
    };

    if (this.mode === "duel") {
      return [human, createBotPlayer(1, this.botLevel, null, "solo")];
    }
    if (this.mode === "team") {
      const ally = createBotPlayer(1, "analyst", "team_alpha", "scanner");
      ally.displayName = "คู่หู Scanner-AI";
      const opp1 = createBotPlayer(2, this.botLevel, "team_beta", "analyst");
      const opp2 = createBotPlayer(3, "bluffer", "team_beta", "scanner");
      return [human, ally, opp1, opp2];
    }
    // Default solo vs 2 bots
    return [
      human,
      createBotPlayer(1, this.botLevel, null, "solo"),
      createBotPlayer(2, this.botLevel === "bluffer" ? "analyst" : "bluffer", null, "solo")
    ];
  }

  getHuman() {
    return this.players.find((p) => p.uid === this.humanUid);
  }

  _pickRoundMissions() {
    const available = this.missions.filter((m) => !this.usedMissionIds.has(m.id));
    const pool = available.length >= 2 ? available : this.missions;

    // Pair one lower-tier (safer) with one higher-tier (riskier/higher points)
    const lowTier = pool.filter((m) => m.tier <= 2);
    const highTier = pool.filter((m) => m.tier >= 2);

    const pickA = lowTier.length
      ? lowTier[Math.floor(Math.random() * lowTier.length)]
      : pool[0];
    const remainingHigh = highTier.filter((m) => m.id !== pickA.id);
    const pickB = remainingHigh.length
      ? remainingHigh[Math.floor(Math.random() * remainingHigh.length)]
      : pool.find((m) => m.id !== pickA.id) || pickA;

    this.usedMissionIds.add(pickA.id);
    this.usedMissionIds.add(pickB.id);
    return [pickA.id, pickB.id];
  }

  startNextRound() {
    this.stopTimer();
    if (this.currentRound >= this.roundTotal) {
      this.phase = "finished";
      this.onStateChange(this);
      return;
    }

    this.currentRound += 1;
    const missionIds = this._pickRoundMissions();

    this.players.forEach((p) => {
      p.submitted = false;
    });

    this.roundState = {
      roundNum: this.currentRound,
      missionIds,
      removedByMission: { [missionIds[0]]: [], [missionIds[1]]: [] },
      reTargetedByMission: { [missionIds[0]]: false, [missionIds[1]]: false },
      scannedHintsByMission: { [missionIds[0]]: [], [missionIds[1]]: [] },
      publicActions: {},
      secretBluffs: {},
      humanTacticalUsed: false,
      humanSubmission: null
    };

    this._enterPhase("reveal");
  }

  _enterPhase(phaseId) {
    this.stopTimer();
    this.phase = phaseId;
    const baseSec = phaseId === "odds_lock" ? this.oddsLockSec : (PHASES[phaseId]?.durationSec || 0);
    this.timeLeft = baseSec;

    if (phaseId === "tactical") {
      this._runBotTacticalTurn();
    }

    this.onStateChange(this);

    if (baseSec > 0) {
      this.timerHandle = setInterval(() => {
        this.timeLeft -= 1;
        if (this.timeLeft <= 0) {
          this.advancePhase();
        } else {
          this.onStateChange(this);
        }
      }, 1000);
    }
  }

  stopTimer() {
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  advancePhase() {
    if (this.phase === "reveal") {
      this._enterPhase("tactical");
    } else if (this.phase === "tactical") {
      this._enterPhase("odds_lock");
    } else if (this.phase === "odds_lock") {
      // Auto-retreat if human did not submit before timeout
      if (!this.roundState.humanSubmission) {
        this.submitHumanOddsLock({
          chosenMissionId: this.roundState.missionIds[0],
          decision: "retreat",
          probInput: "",
          exposeTargetUid: null,
          useCalcShield: false
        });
      }
    }
  }

  _runBotTacticalTurn() {
    const bots = this.players.filter((p) => p.isBot);
    for (const bot of bots) {
      const act = decideBotTactical(bot, this.roundState, this.missionsMap);
      if (!act.gadget) continue;

      // Consume gadget from bot hand
      const idx = bot.hand.indexOf(act.gadget);
      if (idx >= 0) bot.hand.splice(idx, 1);

      if (act.gadget === "shift" && act.targetMissionId && act.targetItemId) {
        this.roundState.removedByMission[act.targetMissionId].push(act.targetItemId);
        this.roundState.publicActions[bot.uid] = {
          hasFaceDownCard: false,
          actionLabel: `ใช้แทรกแซงตัดรหัสออกจากภารกิจ ${this.missionsMap.get(act.targetMissionId)?.title}`
        };
      } else if (act.gadget === "decoy") {
        this.roundState.secretBluffs[bot.uid] = true;
        this.roundState.publicActions[bot.uid] = {
          hasFaceDownCard: true,
          actionLabel: `วางการ์ดคว่ำ: "${act.bluffClaim}"`
        };
      } else if (act.gadget === "scan") {
        this.roundState.publicActions[bot.uid] = {
          hasFaceDownCard: true,
          actionLabel: `วางการ์ดคว่ำ: "${act.bluffClaim}"`
        };
        // If ally scanner in Team mode, share 1 hint with human!
        if (this.mode === "team" && bot.teamId === "team_alpha") {
          this.applyScanHint(act.targetMissionId, 1);
          this.sendTeamSignal(bot.displayName, "สแกนข้อมูลให้แล้ว! ดูไฮไลต์สีเขียวบนกระดาน");
        }
      }
    }
  }

  applyScanHint(missionId, count = 2) {
    const m = this.missionsMap.get(missionId);
    if (!m) return;
    const removed = this.roundState.removedByMission[missionId] || [];
    const useRT = Boolean(this.roundState.reTargetedByMission[missionId]);
    const stats = computeLiveProbability(m, removed, useRT);
    const existing = new Set(this.roundState.scannedHintsByMission[missionId] || []);
    const candidates = stats.eventItems.filter((x) => !existing.has(x.id));
    for (const item of candidates.slice(0, count)) {
      existing.add(item.id);
    }
    this.roundState.scannedHintsByMission[missionId] = Array.from(existing);
  }

  playHumanTacticalGadget({ gadgetId, missionId = null, itemId = null, bluffClaim = "" }) {
    if (this.phase !== "tactical" || this.roundState.humanTacticalUsed) {
      return { ok: false, message: "สามารถใช้การ์ดอุปกรณ์ได้ 1 ใบในเฟสปฏิบัติการลับเท่านั้น" };
    }
    const human = this.getHuman();
    const idx = human.hand.indexOf(gadgetId);
    if (idx < 0) return { ok: false, message: "ไม่มีการ์ดนี้ในมือ" };

    if (gadgetId === "shift") {
      const m = this.missionsMap.get(missionId);
      if (!m || !m.shiftable) {
        return { ok: false, message: "ภารกิจนี้เป็นอุปกรณ์สุ่มคงที่ ไม่สามารถตัดสมาชิกออกได้ (เลือกภารกิจกองการ์ด/ชิปแทน)" };
      }
      if (!itemId) return { ok: false, message: "กรุณาคลิกเลือกการ์ด 1 ใบในตารางปริภูมิตัวอย่างที่ต้องการตัดออก" };
      if (!this.roundState.removedByMission[missionId].includes(itemId)) {
        this.roundState.removedByMission[missionId].push(itemId);
      }
      this.roundState.publicActions[human.uid] = {
        hasFaceDownCard: false,
        actionLabel: `ใช้แทรกแซงตัดรหัสออกจากภารกิจ ${m.title}`
      };
    } else if (gadgetId === "scan") {
      const targetId = missionId || this.roundState.missionIds[0];
      this.applyScanHint(targetId, 2);
      this.roundState.publicActions[human.uid] = {
        hasFaceDownCard: true,
        actionLabel: "วางการ์ดคว่ำ (สแกนข้อมูลลับ)"
      };
    } else if (gadgetId === "decoy") {
      this.roundState.secretBluffs[human.uid] = true;
      this.roundState.publicActions[human.uid] = {
        hasFaceDownCard: true,
        actionLabel: `วางการ์ดคว่ำ: "${bluffClaim || "ข้อมูลรอบนี้ชัวร์มาก!"}"`
      };
    } else if (gadgetId === "re_target") {
      const targetId = missionId || this.roundState.missionIds[0];
      this.roundState.reTargetedByMission[targetId] = true;
      this.roundState.publicActions[human.uid] = {
        hasFaceDownCard: false,
        actionLabel: `ใช้ Re-Target เปลี่ยนเงื่อนไข E ของภารกิจ ${this.missionsMap.get(targetId)?.title}`
      };
    } else {
      return { ok: false, message: "การ์ดนี้ใช้ในเฟส Odds Lock" };
    }

    human.hand.splice(idx, 1);
    this.roundState.humanTacticalUsed = true;
    this.onStateChange(this);
    return { ok: true, message: `ใช้งานการ์ด ${GADGET_CATALOG[gadgetId].name} สำเร็จ` };
  }

  sendTeamSignal(senderName, text) {
    this.teamSignalLog.unshift({
      round: this.currentRound,
      sender: senderName,
      text,
      ts: new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })
    });
    this.teamSignalLog = this.teamSignalLog.slice(0, 6);
    this.onStateChange(this);
  }

  submitHumanOddsLock({ chosenMissionId, decision, probInput, exposeTargetUid = null, useCalcShield = false }) {
    if (this.phase !== "odds_lock") return null;
    this.stopTimer();

    const human = this.getHuman();
    const mission = this.missionsMap.get(chosenMissionId) || this.missionsMap.get(this.roundState.missionIds[0]);
    const removed = this.roundState.removedByMission[mission.id] || [];
    const useRT = Boolean(this.roundState.reTargetedByMission[mission.id]);
    const expectedStats = computeLiveProbability(mission, removed, useRT);

    let evalRes = { valid: false, isCorrect: false, normalizedInput: probInput || "-" };
    if (decision === "raid" || (probInput && String(probInput).trim().length > 0)) {
      evalRes = evaluateProbabilityAnswer(probInput, expectedStats, 0.01);
    }

    // Consume Calc-Shield if used
    let shieldActive = false;
    if (useCalcShield && human.hand.includes("calc_shield")) {
      human.hand.splice(human.hand.indexOf("calc_shield"), 1);
      shieldActive = true;
    }
    if (decision === "expose" && human.hand.includes("expose")) {
      human.hand.splice(human.hand.indexOf("expose"), 1);
    }

    this.roundState.humanSubmission = {
      chosenMissionId: mission.id,
      decision,
      probInput: evalRes.normalizedInput || probInput || "-",
      probChecked: decision === "raid" || evalRes.valid,
      isProbCorrect: Boolean(evalRes.isCorrect),
      exposeTargetUid,
      shieldActive
    };

    return this._resolveRound();
  }

  _resolveRound() {
    // 1. Perform random experiment for each mission on board
    const outcomesByMission = {};
    for (const mid of this.roundState.missionIds) {
      const m = this.missionsMap.get(mid);
      const removed = this.roundState.removedByMission[mid] || [];
      const useRT = Boolean(this.roundState.reTargetedByMission[mid]);
      outcomesByMission[mid] = drawRandomOutcome(m, removed, useRT);
    }

    // 2. Collect submissions for all players (human + bots)
    const submissions = { [this.humanUid]: this.roundState.humanSubmission };
    for (const p of this.players) {
      if (p.isBot) {
        submissions[p.uid] = decideBotOddsLock(
          p,
          this.roundState,
          this.missionsMap,
          this.players,
          this.roundState.publicActions
        );
      }
    }

    // 3. Track who got exposed
    const caughtBluffers = new Set();
    const roundSummaries = [];

    for (const p of this.players) {
      const sub = submissions[p.uid];
      const mission = this.missionsMap.get(sub.chosenMissionId);
      const outcome = outcomesByMission[sub.chosenMissionId];
      let delta = 0;
      const notes = [];
      let exposeSuccess = false;
      let missionSuccess = false;

      // Instant accuracy bonus (+2 pts) whenever P(E) is correctly computed
      if (sub.isProbCorrect) {
        delta += 2;
        notes.push("คำนวณ P(E) ถูกต้อง (+2)");
      }

      if (sub.decision === "raid") {
        missionSuccess = outcome.isSuccess;
        if (missionSuccess) {
          delta += mission.basePoints;
          notes.push(`บุกเจาะระบบสำเร็จ (+${mission.basePoints})`);
        } else if (sub.shieldActive && sub.isProbCorrect) {
          delta += 1;
          notes.push("ผลสุ่มพลาดแต่เกราะวิเคราะห์ทำงาน (+1)");
        } else {
          notes.push("ผลสุ่มไม่ตรงเงื่อนไข E (+0)");
        }
      } else if (sub.decision === "expose") {
        const targetUid = sub.exposeTargetUid;
        if (targetUid && this.roundState.secretBluffs[targetUid]) {
          delta += 3;
          exposeSuccess = true;
          caughtBluffers.add(targetUid);
          notes.push("จับโกหกสำเร็จ! (+3)");
        } else {
          delta -= 1;
          notes.push("จับโกหกพลาด (-1)");
        }
      } else {
        // Retreat: draw 1 gadget card
        const newCard = this._drawGadget();
        p.hand.push(newCard);
        notes.push(`ถอยตั้งหลัก จั่วการ์ด ${GADGET_CATALOG[newCard].name}`);
      }

      roundSummaries.push({
        uid: p.uid,
        displayName: p.displayName,
        isBot: p.isBot,
        mission,
        decision: sub.decision,
        probInput: sub.probInput,
        probChecked: sub.probChecked,
        isProbCorrect: sub.isProbCorrect,
        expectedStats: outcome.stats,
        drawnItem: outcome.drawnItem,
        missionSuccess,
        exposeSuccess,
        delta,
        notes
      });
    }

    // 4. Resolve Decoy bluff bonuses / penalties
    for (const summary of roundSummaries) {
      if (this.roundState.secretBluffs[summary.uid]) {
        if (caughtBluffers.has(summary.uid)) {
          summary.delta -= 2;
          summary.notes.push("ถูกเปิดโปงการ์ดกับดัก (-2)");
        } else if (summary.missionSuccess) {
          summary.delta += 2;
          summary.notes.push("บลัฟเนียนไม่ถูกจับ (+2)");
        }
      }
      const playerObj = this.players.find((x) => x.uid === summary.uid);
      playerObj.score = Math.max(0, playerObj.score + summary.delta);
    }

    const humanResult = roundSummaries.find((s) => s.uid === this.humanUid);
    const roundRecord = {
      roundNum: this.currentRound,
      outcomesByMission,
      reTargetedByMission: { ...this.roundState.reTargetedByMission },
      removedByMission: JSON.parse(JSON.stringify(this.roundState.removedByMission)),
      summaries: roundSummaries,
      humanResult
    };
    this.roundHistory.push(roundRecord);

    this.phase = "resolution";
    this.onStateChange(this);
    return roundRecord;
  }

  getStandings() {
    return [...this.players].sort((a, b) => b.score - a.score);
  }
}
