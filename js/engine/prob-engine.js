/**
 * Probability Engine v2 สำหรับเกม AGENT 0-1
 * คำนวณค่า n(S), n(E), P(E) แบบไดนามิก และสร้างตัวเลือกปุ่มไว Quick-Lock 4 ตัวเลือกที่ไม่ซ้ำซ้อน
 */

export function gcd(a, b) {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function simplifyFraction(numerator, denominator) {
  if (denominator <= 0 || numerator <= 0) {
    return { numerator: 0, denominator: 1, text: "0" };
  }
  const g = gcd(numerator, denominator);
  const n = numerator / g;
  const d = denominator / g;
  return {
    numerator: n,
    denominator: d,
    text: d === 1 ? `${n}` : `${n}/${d}`
  };
}

export function computeLiveProbability(mission, removedIds = [], useReTarget = false) {
  const removedSet = new Set(removedIds || []);
  const activeItems = (mission.sampleSpace || []).filter((item) => !removedSet.has(item.id));
  const eventItems = activeItems.filter((item) =>
    useReTarget ? Boolean(item.isReTargetEvent) : Boolean(item.isEvent)
  );
  const nS = activeItems.length;
  const nE = eventItems.length;
  const simplified = simplifyFraction(nE, nS);
  const decimal = nS > 0 ? Number((nE / nS).toFixed(4)) : 0;

  return {
    nS,
    nE,
    fraction: simplified.text,
    simplified,
    decimal,
    percent: Math.round(decimal * 100),
    activeItems,
    eventItems
  };
}

/**
 * สร้าง 4 ตัวเลือกปุ่มไว (Quick-Lock Choices) ที่ทุกตัวเลือกมีค่าไม่เท่ากันและไม่ซ้ำกัน
 */
export function generateQuickLockChoices(mission, removedIds = [], useReTarget = false) {
  const stats = computeLiveProbability(mission, removedIds, useReTarget);
  const { nE, nS } = stats;
  const origNS = (mission.sampleSpace || []).length;
  const exactVal = nS > 0 ? nE / nS : 0;

  const choices = [
    {
      label: stats.fraction,
      rawFraction: `${nE}/${nS}`,
      percent: Math.round(exactVal * 100),
      value: exactVal,
      isCorrect: true
    }
  ];

  // Candidate pedagogical distractors: off-by-1, forgetting shift, complement, nearby denominators
  const rawCandidates = [
    [nE + 1, nS],
    [nE - 1, nS],
    [nS - nE, nS],
    ...(origNS !== nS ? [[nE, origNS], [nE + 1, origNS]] : []),
    [nE + 2, nS],
    [nE - 2, nS],
    [nE, nS + 1],
    [nE, Math.max(2, nS - 1)],
    [nE + 1, nS + 2],
    [Math.max(1, nE - 1), nS + 1],
    [1, 2],
    [1, 3],
    [2, 3],
    [1, 4],
    [3, 4],
    [2, 5],
    [3, 5]
  ];

  const isUnique = (val, text) =>
    choices.every((c) => Math.abs(c.value - val) > 0.015 && c.label !== text);

  for (const [cn, cd] of rawCandidates) {
    if (choices.length >= 4) break;
    if (cd <= 0 || cn < 0 || cn > cd) continue;
    const val = cn / cd;
    const simp = simplifyFraction(cn, cd);
    if (isUnique(val, simp.text)) {
      choices.push({
        label: simp.text,
        rawFraction: `${cn}/${cd}`,
        percent: Math.round(val * 100),
        value: val,
        isCorrect: false
      });
    }
  }

  // Fallback sweep if needed
  for (let d = 5; d <= 12 && choices.length < 4; d++) {
    for (let n = 1; n < d && choices.length < 4; n++) {
      const val = n / d;
      const simp = simplifyFraction(n, d);
      if (isUnique(val, simp.text)) {
        choices.push({
          label: simp.text,
          rawFraction: `${n}/${d}`,
          percent: Math.round(val * 100),
          value: val,
          isCorrect: false
        });
      }
    }
  }

  // Shuffle deterministically-safe Fisher-Yates
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  return { choices, stats };
}

export function parseProbabilityInput(rawInput) {
  const cleaned = String(rawInput ?? "").trim().replace(/\s+/g, "");
  if (!cleaned) {
    return { valid: false, value: null, normalizedText: "", error: "กรุณาระบุค่าความน่าจะเป็น P(E)" };
  }
  if (cleaned.endsWith("%")) {
    const num = Number(cleaned.slice(0, -1));
    if (!Number.isFinite(num) || num < 0 || num > 100) {
      return { valid: false, value: null, normalizedText: cleaned, error: "ค่าร้อยละต้องอยู่ระหว่าง 0% ถึง 100%" };
    }
    return { valid: true, value: num / 100, normalizedText: cleaned, error: null };
  }
  if (cleaned.includes("/")) {
    const parts = cleaned.split("/");
    if (parts.length !== 2) {
      return { valid: false, value: null, normalizedText: cleaned, error: "รูปแบบเศษส่วนไม่ถูกต้อง (เช่น 5/18)" };
    }
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0 || num < 0 || num > den) {
      return { valid: false, value: null, normalizedText: cleaned, error: "ค่าความน่าจะเป็นต้องอยู่ในช่วง 0 ถึง 1" };
    }
    return { valid: true, value: num / den, normalizedText: `${num}/${den}`, error: null };
  }
  const val = Number(cleaned);
  if (!Number.isFinite(val) || val < 0 || val > 1) {
    return { valid: false, value: null, normalizedText: cleaned, error: "ค่า P(E) ต้องอยู่ระหว่าง 0 ถึง 1" };
  }
  return { valid: true, value: val, normalizedText: String(val), error: null };
}

export function evaluateProbabilityAnswer(rawInput, expectedStats, tolerance = 0.01) {
  const parsed = parseProbabilityInput(rawInput);
  if (!parsed.valid) {
    return {
      valid: false,
      isCorrect: false,
      error: parsed.error,
      userValue: null,
      expectedValue: expectedStats.decimal,
      expectedFraction: expectedStats.fraction,
      diff: null
    };
  }
  const exact = expectedStats.nS > 0 ? expectedStats.nE / expectedStats.nS : 0;
  const diff = Math.abs(parsed.value - exact);
  return {
    valid: true,
    isCorrect: diff <= tolerance,
    error: null,
    userValue: Number(parsed.value.toFixed(4)),
    normalizedInput: parsed.normalizedText,
    expectedValue: Number(exact.toFixed(4)),
    expectedFraction: expectedStats.fraction,
    diff: Number(diff.toFixed(4))
  };
}

export function drawRandomOutcome(mission, removedIds = [], useReTarget = false) {
  const stats = computeLiveProbability(mission, removedIds, useReTarget);
  if (stats.activeItems.length === 0) {
    return { drawnItem: null, isSuccess: false, stats };
  }
  const idx = Math.floor(Math.random() * stats.activeItems.length);
  const drawnItem = stats.activeItems[idx];
  const isSuccess = useReTarget ? Boolean(drawnItem.isReTargetEvent) : Boolean(drawnItem.isEvent);
  return { drawnItem, isSuccess, stats };
}
