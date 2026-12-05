import { AVATAR_SVG } from "./svg-assets.js";

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function renderReviewScreen(container, session, gamificationResult, onPlayAgain) {
  if (!container) return;

  const standings = session.getStandings();
  const mistakes = session.roundHistory.filter(
    (r) => r.humanResult && r.humanResult.probChecked && !r.humanResult.isProbCorrect
  );

  const bestRound = [...session.roundHistory].sort(
    (a, b) => (b.humanResult?.delta || 0) - (a.humanResult?.delta || 0)
  )[0];

  const standingsHtml = standings
    .map((p, i) => `
      <div class="player-row ${p.uid === session.humanUid ? "is-me" : ""}">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="width:34px;height:34px;">${AVATAR_SVG[p.avatarKey] || AVATAR_SVG.analyst}</div>
          <div>
            <strong>#${i + 1} ${esc(p.displayName)}</strong>
            ${p.uid === session.humanUid ? '<span class="badge" style="margin-left:6px;">คุณ</span>' : ""}
          </div>
        </div>
        <span class="badge amber">🪙 ${p.chips} ชิป</span>
      </div>
    `)
    .join("");

  const badgesHtml = gamificationResult.newlyUnlockedBadges.length
    ? gamificationResult.newlyUnlockedBadges
        .map((b) => `<span class="badge amber">🏅 ${esc(b.thaiName)}</span>`)
        .join(" ")
    : `<span style="color:var(--text-muted);font-size:0.88rem;">สะสมเหรียญตราแล้ว ${gamificationResult.newProfile.badges.length} เหรียญ</span>`;

  const mistakesHtml = mistakes.length
    ? mistakes
        .map((r) => {
          const hr = r.humanResult;
          const expText = r.useReTarget ? r.mission.reTargetExplanation : r.mission.explanation;
          return `
            <div class="mistake-card">
              <div><strong>รอบที่ ${r.roundNum}: ${esc(r.mission.title)}</strong> (${esc(r.mission.topicLabel)})</div>
              <div style="margin-top:6px;font-size:0.9rem;">
                คุณเลือก: <span style="color:#fb7185;font-weight:700;">${esc(hr.probInput)}</span>
                → คำตอบจริง: <span style="color:#34d399;font-weight:700;">${hr.expectedStats.nE}/${hr.expectedStats.nS} = ${hr.expectedStats.fraction} (${hr.expectedStats.percent}%)</span>
              </div>
              ${r.removedIds.length ? `<div style="font-size:0.82rem;color:#fde047;margin-top:4px;">หมายเหตุ: รอบนี้มีการ์ด Shift ตัดไพ่ออก ${r.removedIds.length} ใบ เหลือ n(S) = ${hr.expectedStats.nS}</div>` : ""}
              <div style="margin-top:6px;font-size:0.86rem;color:var(--text-muted);">${esc(expText)}</div>
            </div>
          `;
        })
        .join("")
    : `<div class="panel" style="background:rgba(16,185,129,0.14);border-color:rgba(16,185,129,0.45);margin-top:10px;">
         🎯 ยอดเยี่ยมมาก! คุณล็อกค่าความน่าจะเป็น P(E) ได้แม่นยำทุกรอบที่ลงบุก
       </div>`;

  container.innerHTML = `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <span class="badge emerald">จบปฏิบัติการครบ 5 รอบ</span>
          <h2 style="margin:6px 0 0;color:var(--accent-gold);">สรุปอันดับโต๊ะ & วิเคราะห์ความน่าจะเป็น</h2>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="btn-play-again" class="btn btn-primary">🔁 เล่นตาใหม่</button>
          <a href="./index.html" class="btn btn-outline">กลับหน้าแรก</a>
        </div>
      </div>

      <div class="review-grid" style="margin-top:16px;">
        <div class="panel" style="background:var(--bg-card);">
          <h3 style="margin-top:0;">ระดับสายลับและแต้ม XP</h3>
          <div>แรงก์: <strong style="color:var(--accent-cyan);">${esc(gamificationResult.rankInfo.current.title)} (${esc(gamificationResult.rankInfo.current.thaiTitle)})</strong>
            ${gamificationResult.rankUp ? '<span class="badge amber">RANK UP!</span>' : ""}
          </div>
          <div style="margin-top:8px;font-size:0.9rem;">
            XP ที่ได้: <strong>+${gamificationResult.totalEarnedXp} XP</strong>
            (อันดับโต๊ะ +${gamificationResult.compXp} | แม่นยำ P(E) +${gamificationResult.accuracyXp})
          </div>
          <div class="xp-bar"><div class="xp-bar-fill" style="width:${gamificationResult.rankInfo.progressPct}%;"></div></div>
          <div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">
            รวม ${gamificationResult.newProfile.xpTotal} XP
            ${gamificationResult.rankInfo.next ? `(อีก ${gamificationResult.rankInfo.next.minXp - gamificationResult.newProfile.xpTotal} XP สู่ ${gamificationResult.rankInfo.next.title})` : "(ระดับสูงสุดแล้ว!)"}
          </div>
          <div style="margin-top:12px;">${badgesHtml}</div>
        </div>

        <div class="panel" style="background:var(--bg-card);">
          <h3 style="margin-top:0;">สรุปชิปบนโต๊ะ</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <span class="badge emerald">แม่นยำ P(E): ${gamificationResult.matchAccuracyPct}%</span>
            ${bestRound ? `<span class="badge amber">ตารวยสุด: รอบ ${bestRound.roundNum} (${bestRound.humanResult.delta >= 0 ? "+" : ""}${bestRound.humanResult.delta} ชิป)</span>` : ""}
          </div>
          ${standingsHtml}
        </div>
      </div>

      <div style="margin-top:18px;">
        <h3 style="margin-bottom:4px;">ทบทวนเฉพาะรอบที่ล็อกค่า P(E) คลาดเคลื่อน</h3>
        ${mistakesHtml}
      </div>
    </div>
  `;

  document.getElementById("btn-play-again").onclick = onPlayAgain;
}
