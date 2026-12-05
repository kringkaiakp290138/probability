/**
 * Illustrated Inline SVG Assets for AGENT 0-1 v2
 * การ์ดสายลับ อวตารบอท ชิปเดิมพัน ลูกเต๋า และเหรียญ
 */

export const CARD_SVG = {
  scan: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" stroke="#22d3ee" stroke-width="2.5" stroke-dasharray="6 4"/>
    <circle cx="32" cy="32" r="14" stroke="#22d3ee" stroke-width="2" fill="rgba(34,211,238,0.14)"/>
    <path d="M32 6V16M32 48V58M6 32H16M48 32H58" stroke="#67e8f9" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="32" cy="32" r="4" fill="#22d3ee"/>
    <path d="M32 32L44 20" stroke="#a5f3fc" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  shift: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="14" y="10" width="26" height="36" rx="4" fill="rgba(245,158,11,0.16)" stroke="#f59e0b" stroke-width="2.5"/>
    <rect x="26" y="18" width="26" height="36" rx="4" fill="#1e293b" stroke="#fbbf24" stroke-width="2.5"/>
    <path d="M18 46L48 16" stroke="#f43f5e" stroke-width="4" stroke-linecap="round"/>
    <path d="M40 16H48V24" stroke="#f43f5e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  decoy: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 24C12 16 20 12 32 12C44 12 52 16 52 24C52 38 44 50 32 54C20 50 12 38 12 24Z" fill="rgba(244,63,94,0.16)" stroke="#f43f5e" stroke-width="2.5"/>
    <path d="M20 27L28 30L20 33" stroke="#fda4af" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M44 27L36 30L44 33" stroke="#fda4af" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M24 41C28 45 36 45 40 41" stroke="#fb7185" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  re_target: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="20" stroke="#a78bfa" stroke-width="2.5"/>
    <path d="M16 24A18 18 0 0 1 46 18" stroke="#c4b5fd" stroke-width="3" stroke-linecap="round"/>
    <path d="M48 40A18 18 0 0 1 18 46" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
    <polygon points="48,12 50,22 40,20" fill="#c4b5fd"/>
    <polygon points="16,52 14,42 24,44" fill="#f59e0b"/>
    <circle cx="32" cy="32" r="5" fill="#f59e0b"/>
  </svg>`,
  calc_shield: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M32 8L52 16V32C52 44 43 52 32 56C21 52 12 44 12 32V16L32 8Z" fill="rgba(16,185,129,0.18)" stroke="#10b981" stroke-width="2.8"/>
    <path d="M23 32L29 38L42 25" stroke="#6ee7b7" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  overclock: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <polygon points="36,8 14,36 30,36 26,56 50,28 34,28" fill="rgba(250,204,21,0.25)" stroke="#facc15" stroke-width="2.8" stroke-linejoin="round"/>
  </svg>`
};

export const AVATAR_SVG = {
  human: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="24" cy="24" r="22" fill="#0f2942" stroke="#22d3ee" stroke-width="2.5"/>
    <path d="M12 20L24 11L36 20H12Z" fill="#22d3ee"/>
    <rect x="14" y="22" width="20" height="7" rx="3.5" fill="#06131f" stroke="#67e8f9" stroke-width="1.8"/>
    <circle cx="20" cy="25.5" r="2" fill="#22d3ee"/><circle cx="28" cy="25.5" r="2" fill="#22d3ee"/>
    <path d="M14 39C16 33 32 33 34 39" stroke="#22d3ee" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  analyst: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="24" cy="24" r="22" fill="#172554" stroke="#818cf8" stroke-width="2.5"/>
    <rect x="13" y="18" width="22" height="10" rx="5" fill="#0f172a" stroke="#a5b4fc" stroke-width="2"/>
    <line x1="17" y1="23" x2="31" y2="23" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M15 37C18 32 30 32 33 37" stroke="#818cf8" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  bluffer: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="24" cy="24" r="22" fill="#3b0d1f" stroke="#f43f5e" stroke-width="2.5"/>
    <path d="M11 19H37L33 12H15L11 19Z" fill="#f43f5e"/>
    <path d="M16 25L22 27M32 25L26 27" stroke="#fda4af" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M18 35C22 39 28 38 32 34" stroke="#fb7185" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  rookie: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="24" cy="24" r="22" fill="#0d332a" stroke="#10b981" stroke-width="2.5"/>
    <circle cx="19" cy="22" r="2.5" fill="#6ee7b7"/><circle cx="29" cy="22" r="2.5" fill="#6ee7b7"/>
    <path d="M19 31C22 34 26 34 29 31" stroke="#34d399" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  ally: `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="24" cy="24" r="22" fill="#1e293b" stroke="#f59e0b" stroke-width="2.5"/>
    <circle cx="24" cy="22" r="7" stroke="#fbbf24" stroke-width="2.2" fill="rgba(245,158,11,0.2)"/>
    <circle cx="24" cy="22" r="2.5" fill="#f59e0b"/>
    <path d="M14 38C17 33 31 33 34 38" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`
};

export function renderDieFaceSvg(value, color = "#22d3ee") {
  const pips = {
    1: [[32, 32]],
    2: [[18, 18], [46, 46]],
    3: [[18, 18], [32, 32], [46, 46]],
    4: [[18, 18], [46, 18], [18, 46], [46, 46]],
    5: [[18, 18], [46, 18], [32, 32], [18, 46], [46, 46]],
    6: [[18, 16], [46, 16], [18, 32], [46, 32], [18, 48], [46, 48]]
  };
  const dots = (pips[value] || pips[1])
    .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="5.2" fill="${color}"/>`)
    .join("");
  return `<svg viewBox="0 0 64 64" class="die-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="56" height="56" rx="12" fill="#0f172a" stroke="${color}" stroke-width="3"/>
    ${dots}
  </svg>`;
}

export function renderCoinSvg(side) {
  const isHead = side === "H";
  const color = isHead ? "#f59e0b" : "#38bdf8";
  const bg = isHead ? "rgba(245,158,11,0.22)" : "rgba(56,189,248,0.22)";
  return `<svg viewBox="0 0 64 64" class="coin-svg" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="27" fill="${bg}" stroke="${color}" stroke-width="3.5"/>
    <circle cx="32" cy="32" r="21" stroke="${color}" stroke-width="1.5" stroke-dasharray="4 3"/>
    <text x="32" y="40" text-anchor="middle" fill="${color}" font-size="26" font-weight="700" font-family="Kanit, sans-serif">${side}</text>
  </svg>`;
}
