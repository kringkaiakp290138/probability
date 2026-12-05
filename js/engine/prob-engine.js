/**
 * Probability Engine สำหรับเกม AGENT 0-1
 * คำนวณค่า n(S), n(E), P(E) แบบไดนามิกเมื่อมีการ์ด Shift หรือ Re-Target
 * และตรวจคำตอบเศษส่วน / ทศนิยม / เปอร์เซ็นต์ ของนักเรียน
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
  if (denominator <= 0) {
    return { numerator: 0, denominator: 1, text: "0" };
  }
  if (numerator === 0) {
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
    percent: Number((decimal * 100).toFixed(2)),
    activeItems,
    eventItems
  };
}

export function parseProbabilityInput(rawInput) {
  const cleaned = String(rawInput ?? "").trim().replace(/\s+/g, "");
  if (!cleaned) {
    return { valid: false, value: null, normalizedText: "", error: "กรุณาระบุค่าความน่าจะเป็น P(E)" };
  }

  // Percent format e.g. 50% or 27.8%
  if (cleaned.endsWith("%")) {
    const num = Number(cleaned.slice(0, -1));
    if (!Number.isFinite(num) || num < 0 || num > 100) {
      return { valid: false, value: null, normalizedText: cleaned, error: "ค่าร้อยละต้องอยู่ระหว่าง 0% ถึง 100%" };
    }
    return { valid: true, value: num / 100, normalizedText: cleaned, error: null };
  }

  // Fraction format e.g. 5/18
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

  // Decimal format e.g. 0.28, 0, 1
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
