import { computeLiveProbability, parseProbabilityInput } from "../engine/prob-engine.js";

export function openOddsModal(session, onSubmitDecision) {
  const modal = document.getElementById("odds-modal");
  const body = document.getElementById("odds-modal-body");
  if (!modal || !body || !session.roundState) return;

  const human = session.getHuman();
  const missionIds = session.roundState.missionIds;
  const hasShield = human.hand.includes("calc_shield");

  const suspects = session.players.filter(
    (p) => p.uid !== session.humanUid && p.teamId !== human.teamId && session.roundState.publicActions[p.uid]?.hasFaceDownCard
  );

  const missionOptions = missionIds
    .map((mid, idx) => {
      const m = session.missionsMap.get(mid);
      const removed = session.roundState.removedByMission[mid] || [];
      const useRT = Boolean(session.roundState.reTargetedByMission[mid]);
      const stats = computeLiveProbability(m, removed, useRT);
      return `<option value="${mid}">ภารกิจ ${idx === 0 ? "A" : "B"}: ${m.title} (+${m.basePoints} แต้ม, n(S)=${stats.nS})</option>`;
    })
    .join("");

  const suspectOptions = suspects.length
    ? suspects.map((s) => `<option value="${s.uid}">${s.displayName} — ${session.roundState.publicActions[s.uid].actionLabel}</option>`).join("")
    : `<option value="">ไม่มีคู่แข่งที่วางการ์ดคว่ำในรอบนี้</option>`;

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <h2 style="margin:0;color:var(--accent-cyan);">ล็อกเรดาร์ความน่าจะเป็น (Odds Lock)</h2>
      <button id="btn-close-odds" class="btn btn-outline" style="padding:6px 12px;">ซ่อนชั่วคราว</button>
    </div>
    <p style="color:var(--text-muted);font-size:0.9rem;margin:8px 0 14px;">
      ระบุค่า P(E) = n(E) / n(S) จากสถานะกองการ์ดล่าสุด หากคำนวณถูกต้องรับโบนัสทันที +2 แต้ม และ +20 XP
    </p>

    <div class="form-group">
      <label for="odds-mission-select">เลือกภารกิจที่ต้องการคำนวณและปฏิบัติการ</label>
      <select id="odds-mission-select" class="select">${missionOptions}</select>
    </div>

    <div class="panel" style="background:var(--bg-card);padding:14px;margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong>ป้อนค่า P(E)</strong>
        <div style="display:flex;gap:6px;">
          <button type="button" id="mode-frac" class="btn btn-primary" style="padding:4px 10px;font-size:0.82rem;">เศษส่วน</button>
          <button type="button" id="mode-dec" class="btn btn-outline" style="padding:4px 10px;font-size:0.82rem;">ทศนิยม / %</button>
        </div>
      </div>

      <div id="input-frac-wrap" class="fraction-box">
        <span>P(E) =</span>
        <input id="odds-num" type="number" min="0" class="input fraction-input" placeholder="n(E)">
        <span style="font-size:1.3rem;">/</span>
        <input id="odds-den" type="number" min="1" class="input fraction-input" placeholder="n(S)">
      </div>

      <div id="input-dec-wrap" class="hidden" style="margin:8px 0;">
        <input id="odds-dec" type="text" class="input" placeholder="เช่น 0.5, 0.28, 5/18 หรือ 60%">
      </div>
      <div id="odds-preview" style="font-size:0.84rem;color:var(--accent-cyan);min-height:20px;"></div>
    </div>

    ${hasShield ? `
      <label style="display:flex;align-items:center;gap:8px;margin-bottom:12px;font-size:0.9rem;cursor:pointer;">
        <input id="odds-use-shield" type="checkbox">
        เปิดใช้การ์ด <strong>เกราะวิเคราะห์ (Calc-Shield)</strong> ในมือ (ป้องกันผลสุ่มพลาด)
      </label>
    ` : ""}

    <div class="form-group">
      <label for="odds-suspect-select">หากเลือก "จับโกหก (Expose)" — เลือกคู่แข่งที่สงสัยว่าวางกับดัก:</label>
      <select id="odds-suspect-select" class="select" ${suspects.length ? "" : "disabled"}>${suspectOptions}</select>
    </div>

    <div id="odds-error" style="color:var(--accent-crimson);font-size:0.88rem;min-height:20px;"></div>

    <div class="decision-actions">
      <button type="button" id="btn-act-raid" class="btn btn-primary">บุกเจาะระบบ (Raid)</button>
      <button type="button" id="btn-act-expose" class="btn btn-crimson" ${suspects.length ? "" : "disabled"}>จับโกหก (Expose)</button>
      <button type="button" id="btn-act-retreat" class="btn btn-outline">ถอย + จั่วการ์ด</button>
    </div>
  `;

  modal.classList.remove("hidden");

  let inputMode = "frac";
  const fracWrap = document.getElementById("input-frac-wrap");
  const decWrap = document.getElementById("input-dec-wrap");
  const modeFracBtn = document.getElementById("mode-frac");
  const modeDecBtn = document.getElementById("mode-dec");
  const numEl = document.getElementById("odds-num");
  const denEl = document.getElementById("odds-den");
  const decEl = document.getElementById("odds-dec");
  const previewEl = document.getElementById("odds-preview");
  const errorEl = document.getElementById("odds-error");

  const getRawInput = () => {
    if (inputMode === "frac") {
      const n = numEl.value.trim();
      const d = denEl.value.trim();
      if (!n && !d) return "";
      return `${n}/${d}`;
    }
    return decEl.value.trim();
  };

  const updatePreview = () => {
    const raw = getRawInput();
    if (!raw) {
      previewEl.textContent = "";
      return;
    }
    const parsed = parseProbabilityInput(raw);
    if (parsed.valid) {
      previewEl.textContent = `ค่าที่ป้อน: ${parsed.normalizedText} ≈ ${parsed.value.toFixed(4)} (${(parsed.value * 100).toFixed(1)}%)`;
      errorEl.textContent = "";
    } else {
      previewEl.textContent = "";
    }
  };

  [numEl, denEl, decEl].forEach((el) => el.addEventListener("input", updatePreview));

  modeFracBtn.onclick = () => {
    inputMode = "frac";
    fracWrap.classList.remove("hidden");
    decWrap.classList.add("hidden");
    modeFracBtn.className = "btn btn-primary";
    modeDecBtn.className = "btn btn-outline";
    updatePreview();
  };

  modeDecBtn.onclick = () => {
    inputMode = "dec";
    decWrap.classList.remove("hidden");
    fracWrap.classList.add("hidden");
    modeDecBtn.className = "btn btn-primary";
    modeFracBtn.className = "btn btn-outline";
    updatePreview();
  };

  document.getElementById("btn-close-odds").onclick = () => closeOddsModal();

  const submit = (decision) => {
    const chosenMissionId = document.getElementById("odds-mission-select").value;
    const raw = getRawInput();
    if (decision === "raid") {
      const parsed = parseProbabilityInput(raw);
      if (!parsed.valid) {
        errorEl.textContent = parsed.error || "กรุณาระบุค่า P(E) ก่อนบุกเจาะระบบ";
        return;
      }
    }
    const exposeTargetUid = document.getElementById("odds-suspect-select").value || null;
    const useCalcShield = Boolean(document.getElementById("odds-use-shield")?.checked);
    closeOddsModal();
    onSubmitDecision({
      chosenMissionId,
      decision,
      probInput: raw,
      exposeTargetUid,
      useCalcShield
    });
  };

  document.getElementById("btn-act-raid").onclick = () => submit("raid");
  document.getElementById("btn-act-expose").onclick = () => submit("expose");
  document.getElementById("btn-act-retreat").onclick = () => submit("retreat");
}

export function closeOddsModal() {
  const modal = document.getElementById("odds-modal");
  if (modal) modal.classList.add("hidden");
}
