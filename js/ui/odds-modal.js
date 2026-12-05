import { generateQuickLockChoices, parseProbabilityInput } from "../engine/prob-engine.js";
import { AVATAR_SVG } from "./svg-assets.js";
import { sfx } from "./sfx-engine.js";

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * แผงท่าไม้ตายล็อกโอกาสไว (Quick-Lock P(E) Ultimate — 4 ปุ่มกดไว ไม่เหมือนทำข้อสอบ!)
 */
export function openQuickLockModal(session, onLockSubmitted) {
  const backdrop = document.getElementById("quicklock-overlay");
  const body = document.getElementById("quicklock-body");
  if (!backdrop || !body || !session.roundState) return;

  const rs = session.roundState;
  const { choices, stats } = generateQuickLockChoices(rs.mission, rs.removedIds, rs.useReTarget);
  const bonusChips = rs.overclockActive ? 4 : 2;
  let timer = 15;
  let timerId = null;

  const choicesHtml = choices
    .map(
      (c, idx) => `
      <button type="button" class="quick-choice-btn" data-idx="${idx}">
        <span class="quick-choice-frac">${esc(c.label)}</span>
        <span class="quick-choice-pct">≈ ${c.percent}%</span>
      </button>
    `
    )
    .join("");

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <div>
        <span class="badge amber">⚡ ท่าไม้ตายล็อกโอกาสไว (QUICK-LOCK)</span>
        <h2 style="margin:6px 0 0;color:var(--accent-cyan);">P(E) ของโต๊ะนี้เท่ากับเท่าไร?</h2>
      </div>
      <button id="btn-ql-cancel" class="btn btn-outline" style="padding:6px 12px;">กลับไปดูโต๊ะ</button>
    </div>

    <div class="vault-target ${rs.useReTarget ? "retargeted" : ""}" style="margin-top:10px;font-size:0.9rem;">
      <strong>${esc(rs.mission.title)}</strong> (n(S) = ${stats.nS}) —
      ${esc(rs.useReTarget ? rs.mission.reTargetLabel : rs.mission.eventConditionLabel)}
    </div>

    <div class="charge-bar"><div class="charge-bar-fill" id="ql-bar-fill" style="width:100%;"></div></div>
    <div style="display:flex;justify-content:space-between;font-size:0.82rem;color:var(--text-muted);">
      <span>กดถูกต้องรับโบนัสทันที <strong style="color:#fde047;">+${bonusChips} ชิป + 25 XP</strong></span>
      <span id="ql-timer-text">⏱️ ${timer} วิ</span>
    </div>

    <div class="quick-lock-grid" id="ql-buttons-wrap">
      ${choicesHtml}
    </div>

    <div style="margin-top:14px;border-top:1px solid var(--border-subtle);padding-top:10px;">
      <button type="button" id="btn-toggle-manual" class="btn btn-outline" style="padding:6px 12px;font-size:0.8rem;">
        ⌨️ สลับเป็นโหมดพิมพ์เศษส่วน/ทศนิยมเอง
      </button>
      <div id="ql-manual-box" class="hidden" style="display:flex;gap:8px;margin-top:8px;">
        <input id="ql-manual-input" class="input" placeholder="เช่น 5/18 หรือ 0.28 หรือ 50%">
        <button type="button" id="btn-ql-manual-go" class="btn btn-primary">ล็อก!</button>
      </div>
      <div id="ql-manual-err" style="color:var(--accent-crimson);font-size:0.82rem;margin-top:4px;"></div>
    </div>
  `;

  backdrop.classList.remove("hidden");

  const cleanup = () => {
    if (timerId) clearInterval(timerId);
    backdrop.classList.add("hidden");
  };

  timerId = setInterval(() => {
    timer -= 1;
    const fill = document.getElementById("ql-bar-fill");
    const txt = document.getElementById("ql-timer-text");
    if (fill) fill.style.width = `${Math.max(0, (timer / 15) * 100)}%`;
    if (txt) txt.textContent = `⏱️ ${timer} วิ`;
    if (timer <= 0) {
      cleanup();
      sfx.lockFail();
      onLockSubmitted({ probInput: "หมดเวลา", selectedChoiceIsCorrect: false });
    }
  }, 1000);

  document.getElementById("btn-ql-cancel").onclick = () => {
    sfx.click();
    cleanup();
  };

  body.querySelectorAll(".quick-choice-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = choices[Number(btn.dataset.idx)];
      cleanup();
      if (choice.isCorrect) sfx.lockSuccess();
      else sfx.lockFail();
      onLockSubmitted({
        probInput: choice.label,
        selectedChoiceIsCorrect: choice.isCorrect
      });
    });
  });

  document.getElementById("btn-toggle-manual").onclick = () => {
    document.getElementById("ql-manual-box").classList.toggle("hidden");
  };

  document.getElementById("btn-ql-manual-go").onclick = () => {
    const raw = document.getElementById("ql-manual-input").value.trim();
    const parsed = parseProbabilityInput(raw);
    if (!parsed.valid) {
      document.getElementById("ql-manual-err").textContent = parsed.error;
      return;
    }
    cleanup();
    onLockSubmitted({ probInput: raw, selectedChoiceIsCorrect: null });
  };
}

/**
 * หน้าต่างเลือกคู่แข่งที่จะกด "จับโกหก! (Call Bluff)"
 */
export function openBluffPickerModal(session, onPickTarget) {
  const backdrop = document.getElementById("quicklock-overlay");
  const body = document.getElementById("quicklock-body");
  if (!backdrop || !body) return;

  const suspects = session.getSuspectRivals();
  const rows = suspects
    .map((p) => {
      const avatar = AVATAR_SVG[p.avatarKey] || AVATAR_SVG.bluffer;
      return `
        <button type="button" class="player-row" data-uid="${p.uid}" style="width:100%;cursor:pointer;text-align:left;color:var(--text-main);">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:40px;height:40px;">${avatar}</div>
            <div>
              <div style="font-weight:700;">${esc(p.displayName)}</div>
              <div style="font-size:0.8rem;color:var(--text-muted);">
                ${p.hasFaceDownCard ? "🃏 วางการ์ดคว่ำบนโต๊ะ" : ""} ${p.snapped ? "⚡ กดเกทับ SNAP" : ""}
              </div>
            </div>
          </div>
          <span class="badge crimson">ชี้เป้าจับโกหก →</span>
        </button>
      `;
    })
    .join("");

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <div>
        <span class="badge crimson">🚨 CALL BLUFF</span>
        <h2 style="margin:6px 0 0;">สงสัยว่าใครกำลังบลัฟอยู่?</h2>
      </div>
      <button id="btn-bluff-cancel" class="btn btn-outline" style="padding:6px 12px;">ยกเลิก</button>
    </div>
    <p style="font-size:0.88rem;color:var(--text-muted);margin:8px 0 14px;">
      จับโกหกสำเร็จรับทันที <strong style="color:#34d399;">+4 ชิป</strong> (และคู่แข่งโดนหัก -3 ชิป) แต่ถ้าจับผิดตัวเสีย <strong>-2 ชิป</strong>
    </p>
    <div>${rows}</div>
  `;

  backdrop.classList.remove("hidden");
  document.getElementById("btn-bluff-cancel").onclick = () => {
    sfx.click();
    backdrop.classList.add("hidden");
  };

  body.querySelectorAll("[data-uid]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sfx.bluffAlert();
      backdrop.classList.add("hidden");
      onPickTarget(btn.dataset.uid);
    });
  });
}
