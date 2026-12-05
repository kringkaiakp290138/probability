function escapeHtml(str) {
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

  // Best strategic round (highest points earned)
  const bestRound = [...session.roundHistory].sort(
    (a, b) => (b.humanResult?.delta || 0) - (a.humanResult?.delta || 0)
  )[0];

  const standingsHtml = standings
    .map((p, i) => `
      <div class="player-row ${p.uid === session.humanUid ? "is-me" : ""}">
        <div>
          <strong>#${i + 1} ${escapeHtml(p.displayName)}</strong>
          ${p.uid === session.humanUid ? '<span class="badge" style="margin-left:6px;">คุณ</span>' : ""}
        </div>
        <span class="badge emerald">${p.score} แต้ม</span>
      </div>
    `)
    .join("");

  const badgesHtml = gamificationResult.newlyUnlockedBadges.length
    ? gamificationResult.newlyUnlockedBadges
        .map((b) => `<span class="badge amber">🏅 ${escapeHtml(b.thaiName)} (${escapeHtml(b.name)})</span>`)
        .join(" ")
    : `<span style="color:var(--text-muted);font-size:0.9rem;">ปลดล็อกเหรียญตราแล้วทั้งหมด ${gamificationResult.newProfile.badges.length} เหรียญ</span>`;

  const mistakesHtml = mistakes.length
    ? mistakes
        .map((r) => {
          const hr = r.humanResult;
          const useRT = Boolean(r.reTargetedByMission?.[hr.mission.id]);
          const expText = useRT ? hr.mission.reTargetExplanation : hr.mission.explanation;
          const removedList = r.removedByMission?.[hr.mission.id] || [];
          return `
            <div class="mistake-card">
              <div><strong>รอบที่ ${r.roundNum}: ${escapeHtml(hr.mission.title)}</strong> (${escapeHtml(hr.mission.topicLabel)})</div>
              <div style="margin-top:6px;font-size:0.92rem;">
                คำตอบที่คุณป้อน: <span style="color:var(--accent-crimson);font-weight:600;">${escapeHtml(hr.probInput)}</span>
                → ค่าที่ถูกต้อง: <span style="color:var(--accent-emerald);font-weight:600;">${hr.expectedStats.nE}/${hr.expectedStats.nS} = ${hr.expectedStats.fraction} (${hr.expectedStats.decimal})</span>
              </div>
              ${removedList.length ? `<div style="font-size:0.84rem;color:var(--accent-amber);margin-top:4px;">หมายเหตุ: รอบนี้มีการ์ดแทรกแซงตัดสมาชิกออกจากกอง ${removedList.length} ชิ้น ทำให้ n(S) เหลือ ${hr.expectedStats.nS}</div>` : ""}
              <div style="margin-top:6px;font-size:0.88rem;color:var(--text-muted);">${escapeHtml(expText)}</div>
            </div>
          `;
        })
        .join("")
    : `<div class="panel" style="background:rgba(16,185,129,0.12);border-color:rgba(16,185,129,0.4);margin-top:10px;">
         ยอดเยี่ยมมาก! คุณคำนวณค่าความน่าจะเป็น P(E) ได้ถูกต้องทุกรอบที่ส่งคำตอบ
       </div>`;

  container.innerHTML = `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <span class="badge emerald">สรุปปฏิบัติการครบ 5 รอบ</span>
          <h2 style="margin:6px 0 0;color:var(--accent-cyan);">วิเคราะห์ความน่าจะเป็นย้อนหลัง (Post-Game Review)</h2>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="btn-play-again" class="btn btn-primary">เล่นรอบใหม่</button>
          <a href="./index.html" class="btn btn-outline">กลับหน้าแรก</a>
        </div>
      </div>

      <div class="review-grid" style="margin-top:16px;">
        <div class="panel" style="background:var(--bg-card);">
          <h3 style="margin-top:0;">ผลงานและระดับสายลับ (Gamification)</h3>
          <div>แรงก์ปัจจุบัน: <strong style="color:var(--accent-cyan);">${escapeHtml(gamificationResult.rankInfo.current.title)} (${escapeHtml(gamificationResult.rankInfo.current.thaiTitle)})</strong>
            ${gamificationResult.rankUp ? '<span class="badge amber">RANK UP!</span>' : ""}
          </div>
          <div style="margin-top:8px;font-size:0.92rem;">
            XP ที่ได้รับรอบนี้: <strong>+${gamificationResult.totalEarnedXp} XP</strong>
            (จากการแข่งขัน +${gamificationResult.compXp} | จากความแม่นยำ P(E) +${gamificationResult.accuracyXp})
          </div>
          <div class="xp-bar"><div class="xp-bar-fill" style="width:${gamificationResult.rankInfo.progressPct}%;"></div></div>
          <div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">
            XP สะสมรวม ${gamificationResult.newProfile.xpTotal} XP
            ${gamificationResult.rankInfo.next ? `(อีก ${gamificationResult.rankInfo.next.minXp - gamificationResult.newProfile.xpTotal} XP สู่ ${gamificationResult.rankInfo.next.title})` : "(ระดับสูงสุดแล้ว!)"}
          </div>
          <div style="margin-top:12px;">${badgesHtml}</div>
        </div>

        <div class="panel" style="background:var(--bg-card);">
          <h3 style="margin-top:0;">ตัวชี้วัดทักษะและอันดับห้อง</h3>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <span class="badge emerald">ความแม่นยำ P(E): ${gamificationResult.matchAccuracyPct}%</span>
            ${bestRound ? `<span class="badge amber">รอบคุ้มค่าสุด: รอบ ${bestRound.roundNum} (+${bestRound.humanResult.delta} แต้ม)</span>` : ""}
          </div>
          ${standingsHtml}
        </div>
      </div>

      <div style="margin-top:18px;">
        <h3 style="margin-bottom:4px;">เฉลยและทบทวนเฉพาะรอบที่คำนวณคลาดเคลื่อน</h3>
        ${mistakesHtml}
      </div>
    </div>
  `;

  document.getElementById("btn-play-again").onclick = onPlayAgain;
}
