import { computeLiveProbability } from "../engine/prob-engine.js";
import { GADGET_CATALOG } from "../engine/game-loop.js";
import { CARD_SVG, AVATAR_SVG, renderDieFaceSvg, renderCoinSvg } from "./svg-assets.js";
import { sfx } from "./sfx-engine.js";

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderHud(session) {
  const human = session.getHuman();
  const chipsEl = document.getElementById("hud-chips");
  const pipsEl = document.getElementById("hud-round-pips");
  const roundLabelEl = document.getElementById("hud-round-label");
  const muteBtn = document.getElementById("btn-toggle-sfx");

  if (chipsEl && human) chipsEl.textContent = `${human.chips} ชิป`;
  if (roundLabelEl) roundLabelEl.textContent = `รอบ ${session.currentRound}/${session.roundTotal}`;

  if (pipsEl) {
    let html = "";
    for (let i = 1; i <= session.roundTotal; i++) {
      const cls = i < session.currentRound ? "done" : i === session.currentRound ? "current" : "";
      html += `<span class="round-pip ${cls}"></span>`;
    }
    pipsEl.innerHTML = html;
  }

  if (muteBtn) {
    muteBtn.textContent = sfx.muted ? "🔇 ปิดเสียง" : "🔊 เสียงเกม";
  }
}

export function renderRivals(session) {
  const arcEl = document.getElementById("rivals-arc");
  if (!arcEl) return;

  const rivals = session.players.filter((p) => p.uid !== session.humanUid);
  const scanInfo = session.roundState?.scannedBluffInfo;

  arcEl.innerHTML = rivals
    .map((p) => {
      const avatar = AVATAR_SVG[p.avatarKey] || AVATAR_SVG.analyst;
      const scannedBadge =
        scanInfo && scanInfo.uid === p.uid
          ? scanInfo.isBluff
            ? `<span class="badge crimson" style="font-size:0.7rem;">📡 สแกนเจอ: บลัฟ!</span>`
            : `<span class="badge emerald" style="font-size:0.7rem;">📡 สแกนเจอ: ปลอดภัย</span>`
          : "";

      const classes = [
        "rival-pod",
        p.isAlly ? "ally" : "",
        p.hasFaceDownCard ? "has-bluff-card" : "",
        p.snapped ? "snapped" : "",
        p.folded ? "folded" : ""
      ]
        .filter(Boolean)
        .join(" ");

      return `
        <div class="${classes}">
          <div class="rival-avatar">${avatar}</div>
          <div class="rival-info">
            <div class="rival-name">${esc(p.displayName)}</div>
            <div class="rival-meta">
              <span style="color:#fde047;font-weight:600;">🪙 ${p.chips}</span>
              <span>• 🃏 ${p.hand.length}</span>
              ${p.snapped ? '<span style="color:#facc15;font-weight:700;">⚡SNAP</span>' : ""}
              ${p.folded ? '<span style="color:#94a3b8;">หมอบแล้ว</span>' : ""}
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
              ${p.hasFaceDownCard ? '<span class="facedown-pill">🃏 การ์ดคว่ำ</span>' : ""}
              ${scannedBadge}
            </div>
            ${p.speech ? `<div class="speech-bubble">"${esc(p.speech)}"</div>` : ""}
          </div>
        </div>
      `;
    })
    .join("");
}

export function renderTableVault(session, { onInspectSampleSpace, onSnapClick, onTeamSignal }) {
  const rs = session.roundState;
  if (!rs) return;
  const m = rs.mission;
  const stats = computeLiveProbability(m, rs.removedIds, rs.useReTarget);
  const stake = session.getCurrentStake();

  const tableEl = document.getElementById("felt-table");
  if (tableEl) tableEl.classList.toggle("snap-active", rs.stakeMultiplier >= 2);

  const potEl = document.getElementById("pot-badge");
  if (potEl) {
    const multTag = rs.stakeMultiplier >= 4 ? " (DOUBLE SNAP x4!)" : rs.stakeMultiplier >= 2 ? " (SNAP x2!)" : "";
    potEl.textContent = `🪙 เดิมพันรอบนี้: ${stake} ชิป${multTag}`;
  }

  const snapBtn = document.getElementById("btn-snap");
  if (snapBtn) {
    snapBtn.disabled = rs.snappedByHuman || session.stage !== "table";
    snapBtn.textContent = rs.snappedByHuman ? "⚡ เกทับ SNAP x2 แล้ว!" : "⚡ เกทับ x2 (SNAP!)";
    snapBtn.onclick = onSnapClick;
  }

  const vaultEl = document.getElementById("vault-stage");
  if (vaultEl) {
    const stars = "★".repeat(m.tier);
    const removedSet = new Set(rs.removedIds);
    const scannedSet = new Set(rs.scannedItemIds);

    // Compact preview for small decks (<= 16), neat inspect button for larger (20-36)
    const showInlineChips = m.sampleSpace.length <= 16;
    const previewHtml = showInlineChips
      ? `<div class="mini-sample-preview">
          ${m.sampleSpace
            .map((it) => {
              const cls = [
                "ss-pip",
                `group-${it.group}`,
                removedSet.has(it.id) ? "removed" : "",
                scannedSet.has(it.id) ? "scanned" : ""
              ]
                .filter(Boolean)
                .join(" ");
              return `<span class="${cls}">${esc(it.label)}</span>`;
            })
            .join("")}
         </div>`
      : `<div style="margin-top:8px;font-size:0.84rem;color:var(--text-muted);">
           ปริภูมิตัวอย่างขนาดใหญ่ (${stats.nS} แบบ) — กดปุ่ม <strong>"🔍 ส่องปริภูมิตัวอย่าง S"</strong> เพื่อดูตารางครบทุกแบบ
         </div>`;

    const activeBuffs = [
      rs.shieldActive ? '<span class="badge emerald">🛡️ เกราะคำนวณพร้อม</span>' : "",
      rs.overclockActive ? '<span class="badge amber">⚡ โอเวอร์คล็อก (+4 ชิป)</span>' : "",
      rs.removedIds.length ? `<span class="badge crimson">🔥 ตัดไพ่แล้ว ${rs.removedIds.length} ใบ</span>` : ""
    ]
      .filter(Boolean)
      .join(" ");

    vaultEl.innerHTML = `
      <div class="vault-header">
        <div>
          <span class="badge ${m.tier === 3 ? "crimson" : m.tier === 2 ? "amber" : ""}">ระดับ ${stars} • ${esc(m.topicLabel)}</span>
          <h2 class="vault-title">${esc(m.title)}</h2>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span class="badge emerald">n(S) = ${stats.nS}</span>
          <button id="btn-inspect-ss" class="btn btn-outline" style="padding:6px 12px;font-size:0.84rem;">🔍 ส่องปริภูมิตัวอย่าง S</button>
        </div>
      </div>
      <p class="vault-prompt">${esc(m.prompt)}</p>
      <div class="vault-target ${rs.useReTarget ? "retargeted" : ""}">
        <strong>เป้าหมาย ${rs.useReTarget ? "E' (พลิกเป้าแล้ว!)" : "E"}:</strong>
        ${esc(rs.useReTarget ? m.reTargetLabel : m.eventConditionLabel)}
      </div>
      ${previewHtml}
      <div class="vault-footer-tools">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">${activeBuffs}</div>
        <div style="font-size:0.8rem;color:var(--text-muted);">${m.shiftable ? "✂️ รองรับการ์ดตัดไพ่ (Shift)" : "🎲 อุปกรณ์สุ่มคงที่"}</div>
      </div>
    `;

    document.getElementById("btn-inspect-ss").onclick = () => onInspectSampleSpace(false);
  }

  const tickerEl = document.getElementById("table-ticker");
  if (tickerEl) {
    tickerEl.innerHTML = `<span>📢 ${esc(rs.tableFeed[0] || "")}</span>`;
  }

  // Team Signal bar in 2v2 mode
  const teamDock = document.getElementById("team-dock");
  if (teamDock) {
    if (session.mode === "team") {
      teamDock.classList.remove("hidden");
      const lastSig = session.teamSignalLog[0];
      const msgEl = document.getElementById("team-dock-msg");
      if (msgEl) {
        msgEl.textContent = lastSig ? `📡 ${lastSig.sender}: ${lastSig.text}` : "📡 ทีม Alpha: ส่งสัญญาณบอกคู่หูได้ทันที";
      }
      teamDock.querySelectorAll("[data-sig]").forEach((b) => {
        b.onclick = () => onTeamSignal(b.dataset.sig);
      });
    } else {
      teamDock.classList.add("hidden");
    }
  }

  // Enable/Disable Call Bluff button based on whether rivals have a face-down card or snapped
  const exposeBtn = document.getElementById("btn-action-expose");
  if (exposeBtn) {
    const suspects = session.getSuspectRivals();
    exposeBtn.disabled = suspects.length === 0;
    exposeBtn.textContent = suspects.length > 0 ? `🚨 จับโกหก! (${suspects.length})` : "🚨 จับโกหก (ยังไม่มีคนบลัฟ)";
  }
}

export function renderHandFan(session, onCardPlay) {
  const handEl = document.getElementById("hand-fan");
  const hintEl = document.getElementById("hand-status-hint");
  if (!handEl) return;

  const human = session.getHuman();
  const usedThisRound = Boolean(session.roundState?.humanCardPlayed);

  if (hintEl) {
    hintEl.textContent = usedThisRound
      ? "ใช้การ์ดรอบนี้แล้ว — กด ⚡ SNAP x2 หรือเลือก ลุย / จับโกหก / หมอบ ได้เลย!"
      : "แตะการ์ดสายลับ 1 ใบเพื่อป่วนโต๊ะเกม หรือกดลุยเจาะระบบทันที";
  }

  if (!human || !human.hand.length) {
    handEl.innerHTML = `<div style="color:var(--text-muted);font-size:0.88rem;padding:12px;">การ์ดหมดมือแล้ว (กด "หมอบ & จั่วไพ่" เพื่อจั่วเพิ่ม 2 ใบ)</div>`;
    return;
  }

  handEl.innerHTML = human.hand
    .map((gid, idx) => {
      const card = GADGET_CATALOG[gid];
      if (!card) return "";
      const art = CARD_SVG[gid] || "";
      return `
        <div class="spy-card rarity-${card.rarity} ${usedThisRound ? "disabled" : ""}" data-gadget="${gid}" data-idx="${idx}">
          <div class="spy-card-top">
            <span>${esc(card.enName)}</span>
            <span style="color:var(--accent-gold);">${esc(card.tag)}</span>
          </div>
          <div class="spy-card-art">${art}</div>
          <div>
            <div class="spy-card-title">${esc(card.name)}</div>
            <div class="spy-card-desc">${esc(card.desc)}</div>
          </div>
        </div>
      `;
    })
    .join("");

  handEl.querySelectorAll(".spy-card").forEach((cardEl) => {
    cardEl.addEventListener("mouseenter", () => {
      if (!cardEl.classList.contains("disabled")) sfx.cardHover();
    });
    cardEl.addEventListener("click", () => {
      if (usedThisRound) return;
      onCardPlay(cardEl.dataset.gadget);
    });
  });
}

export function openSampleSpaceOverlay(session, { shiftPickMode = false, onBurnItem = () => {} } = {}) {
  const backdrop = document.getElementById("ss-overlay");
  const body = document.getElementById("ss-overlay-body");
  if (!backdrop || !body || !session.roundState) return;

  const rs = session.roundState;
  const m = rs.mission;
  const removedSet = new Set(rs.removedIds);
  const scannedSet = new Set(rs.scannedItemIds);
  const stats = computeLiveProbability(m, rs.removedIds, rs.useReTarget);
  const isDice2 = m.sampleSpace.length === 36;

  const chipsHtml = m.sampleSpace
    .map((it) => {
      const isRemoved = removedSet.has(it.id);
      const isScanned = scannedSet.has(it.id);
      const canBurn = shiftPickMode && m.shiftable && !isRemoved;
      const cls = [
        "ss-pip",
        `group-${it.group}`,
        isRemoved ? "removed" : "",
        isScanned ? "scanned" : "",
        canBurn ? "burnable" : ""
      ]
        .filter(Boolean)
        .join(" ");
      return `<div class="${cls}" data-item-id="${it.id}" style="padding:7px 10px;font-size:0.86rem;text-align:center;">${esc(it.label)}</div>`;
    })
    .join("");

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
      <div>
        <span class="badge ${shiftPickMode ? "amber" : ""}">${shiftPickMode ? "🔥 เลือกตัดไพ่ 1 ใบ (SHIFT)" : "🔍 ปริภูมิตัวอย่าง S"}</span>
        <h3 style="margin:6px 0 0;">${esc(m.title)} (n(S) = ${stats.nS})</h3>
      </div>
      <button id="btn-close-ss" class="btn btn-outline" style="padding:6px 12px;">ปิด</button>
    </div>
    <div class="vault-target ${rs.useReTarget ? "retargeted" : ""}" style="margin-top:10px;">
      <strong>เงื่อนไข ${rs.useReTarget ? "E'" : "E"}:</strong> ${esc(rs.useReTarget ? m.reTargetLabel : m.eventConditionLabel)}
    </div>
    ${shiftPickMode ? '<p style="color:var(--accent-gold);font-size:0.88rem;margin:8px 0 0;">แตะที่การ์ด 1 ใบด้านล่างเพื่อเผาออกจากกอง (แนะนำ: ตัดใบที่ไม่ใช่เป้าหมายออกเพื่อเพิ่มโอกาส หรือตัดใบเป้าหมายทิ้งเพื่อป่วนคู่แข่ง!)</p>' : ""}
    <div class="ss-modal-grid ${isDice2 ? "dice-6x6" : ""}">
      ${chipsHtml}
    </div>
  `;

  backdrop.classList.remove("hidden");
  document.getElementById("btn-close-ss").onclick = () => backdrop.classList.add("hidden");

  if (shiftPickMode) {
    body.querySelectorAll(".ss-pip.burnable").forEach((el) => {
      el.addEventListener("click", () => {
        backdrop.classList.add("hidden");
        onBurnItem(el.dataset.itemId);
      });
    });
  }
}

/**
 * 3D Showdown Overlay: อนิเมชันทอยลูกเต๋า / โยนเหรียญ / พลิกไพ่ 3D ลุ้นผลจริง
 */
export function showShowdown3D(record, isLastRound, onContinue) {
  const backdrop = document.getElementById("showdown-overlay");
  const body = document.getElementById("showdown-body");
  if (!backdrop || !body) return;

  const { mission, outcome, humanResult, summaries, stake } = record;
  const drawn = outcome.drawnItem;
  const isHit = outcome.isSuccess;
  const group = drawn?.group || "card";

  // Build initial rolling/spinning 3D visual
  let stageHtml = "";
  let revealFn = () => {};

  if (group === "dice" || group === "dice2") {
    const nums = (drawn.label.match(/\d+/g) || ["1"]).map(Number);
    const isTwo = nums.length >= 2;
    stageHtml = `
      <div class="dice-stage" id="anim-dice-stage">
        ${renderDieFaceSvg(1, "#22d3ee")}
        ${isTwo ? renderDieFaceSvg(6, "#f43f5e") : ""}
      </div>
      <div id="showdown-caption" style="margin-top:12px;font-weight:600;color:var(--accent-gold);">🎲 กำลังทอยลูกเต๋าถอดรหัส...</div>
    `;
    revealFn = () => {
      const ds = document.getElementById("anim-dice-stage");
      if (!ds) return;
      ds.innerHTML =
        renderDieFaceSvg(nums[0], "#22d3ee") +
        (isTwo ? renderDieFaceSvg(nums[1], "#f43f5e") : "");
      const cap = document.getElementById("showdown-caption");
      if (cap) {
        cap.innerHTML = isHit
          ? `<span class="badge emerald" style="font-size:0.95rem;">🎯 ออก ${esc(drawn.label)} — ตรงเงื่อนไข E!</span>`
          : `<span class="badge crimson" style="font-size:0.95rem;">💥 ออก ${esc(drawn.label)} — ไม่ตรงเงื่อนไข E</span>`;
      }
    };
  } else if (group === "coin") {
    const letters = drawn.label.split("");
    stageHtml = `
      <div class="coin-stage" id="anim-coin-stage">
        ${letters.map((c) => renderCoinSvg(c)).join("")}
      </div>
      <div id="showdown-caption" style="margin-top:12px;font-weight:600;color:var(--accent-gold);">🪙 กำลังโยนเหรียญสัญญาณ...</div>
    `;
    revealFn = () => {
      const cs = document.getElementById("anim-coin-stage");
      if (cs) cs.querySelectorAll(".coin-svg").forEach((el) => el.classList.remove("spinning"));
      const cap = document.getElementById("showdown-caption");
      if (cap) {
        cap.innerHTML = isHit
          ? `<span class="badge emerald" style="font-size:0.95rem;">🎯 ออก ${esc(drawn.label)} — ตรงเงื่อนไข E!</span>`
          : `<span class="badge crimson" style="font-size:0.95rem;">💥 ออก ${esc(drawn.label)} — ไม่ตรงเงื่อนไข E</span>`;
      }
    };
  } else {
    stageHtml = `
      <div class="flip-card-3d" id="anim-flip-card">
        <div class="flip-face flip-back">AGENT<br>0–1</div>
        <div class="flip-face flip-front ${isHit ? "hit" : "miss"}">
          <div style="font-size:0.78rem;color:var(--text-muted);">ผลสุ่มที่เปิดได้</div>
          <div style="font-size:1.35rem;font-weight:800;margin:8px 0;">${esc(drawn ? drawn.label : "-")}</div>
          <span class="badge ${isHit ? "emerald" : "crimson"}">${isHit ? "ตรงเงื่อนไข E!" : "พลาดเป้า"}</span>
        </div>
      </div>
      <div id="showdown-caption" style="margin-top:12px;font-weight:600;color:var(--accent-gold);">🃏 กำลังเปิดไพ่ตัดสิน...</div>
    `;
    revealFn = () => {
      const fc = document.getElementById("anim-flip-card");
      if (fc) fc.classList.add("flipped");
      const cap = document.getElementById("showdown-caption");
      if (cap) {
        cap.innerHTML = isHit
          ? `<span class="badge emerald">🎯 เจาะระบบสำเร็จ!</span>`
          : `<span class="badge crimson">💥 ผลสุ่มไม่เข้าเงื่อนไข E</span>`;
      }
    };
  }

  const rowsHtml = summaries
    .map((s) => `
      <div class="player-row ${s.uid === humanResult.uid ? "is-me" : ""}">
        <div>
          <div style="font-weight:600;">${esc(s.displayName)} ${s.uid === humanResult.uid ? "(คุณ)" : ""}</div>
          <div style="font-size:0.8rem;color:var(--text-muted);">${s.notes.map(esc).join(" • ")}</div>
        </div>
        <span class="badge ${s.delta > 0 ? "emerald" : s.delta < 0 ? "crimson" : ""}" style="font-size:0.92rem;">
          ${s.delta >= 0 ? "+" : ""}${s.delta} ชิป
        </span>
      </div>
    `)
    .join("");

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <h2 style="margin:0;color:var(--accent-gold);">SHOWDOWN รอบที่ ${record.roundNum}</h2>
      <span class="badge amber">เดิมพัน ${stake} ชิป</span>
    </div>
    <div class="showdown-arena">${stageHtml}</div>
    <div id="showdown-details" class="hidden">
      <div class="panel" style="background:rgba(15,23,42,0.75);padding:12px;margin-bottom:12px;">
        <div><strong>ค่าความน่าจะเป็นจริงของรอบนี้:</strong>
          <span style="color:var(--accent-cyan);font-weight:700;">P(E) = ${outcome.stats.nE}/${outcome.stats.nS} = ${outcome.stats.fraction} (${outcome.stats.percent}%)</span>
        </div>
        ${humanResult.probChecked
          ? `<div style="margin-top:4px;font-size:0.88rem;">คุณล็อกค่า: <code>${esc(humanResult.probInput)}</code> → ${
              humanResult.isProbCorrect
                ? '<span style="color:#34d399;font-weight:600;">ถูกต้องเป๊ะ! รับโบนัสชิป + 25 XP</span>'
                : '<span style="color:#fb7185;font-weight:600;">คลาดเคลื่อน</span>'
            }</div>`
          : ""}
      </div>
      ${rowsHtml}
      <div style="margin-top:14px;text-align:right;">
        <button id="btn-showdown-next" class="btn btn-primary" style="width:100%;">
          ${isLastRound ? "🏆 ดูสรุปอันดับ & วิเคราะห์ความน่าจะเป็น →" : "ลุยรอบถัดไป →"}
        </button>
      </div>
    </div>
  `;

  backdrop.classList.remove("hidden");

  // Start spinning/tumbling animation + suspense sound
  sfx.rollSuspense();
  body.querySelectorAll(".die-svg").forEach((d) => d.classList.add("rolling"));
  body.querySelectorAll(".coin-svg").forEach((c) => c.classList.add("spinning"));

  setTimeout(() => {
    sfx.cardFlip();
    revealFn();
    const details = document.getElementById("showdown-details");
    if (details) details.classList.remove("hidden");

    if (humanResult.delta > 0) sfx.winRound();
    else if (humanResult.delta < 0) sfx.loseRound();

    const nextBtn = document.getElementById("btn-showdown-next");
    if (nextBtn) {
      nextBtn.onclick = () => {
        sfx.click();
        backdrop.classList.add("hidden");
        onContinue();
      };
    }
  }, 950);
}
