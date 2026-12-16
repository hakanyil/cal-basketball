// Maçlar Sayfası: Gelecek Maç (3B Taktik Diziliş Sahası + Güç Dengesi) ve Tüm Geçmiş Maçlar
import {
  POSITIONS,
  formatLongDate,
  formatTrNum,
  formatWeekday,
  upperTr,
} from '../data.js';
import { startArenaPage } from '../shell.js';
import { mountCourtStage } from '../stages3d.js';

const GAME_LEADER_KEYS = [
  ['pts', 'SAYI'],
  ['ast', 'ASİST'],
  ['reb', 'RİBAUND'],
  ['stl', 'TOP ÇALMA'],
  ['blk', 'BLOK'],
  ['eff', 'EFF'],
];

startArenaPage('mac', (model, main) => {
  const next = model.planned[0];
  const avgGsc = new Map(model.seasons.map((s) => [s.id, s.avgs.gsc]));
  const groupGsc = model.seasons.length
    ? model.seasons.reduce((sum, s) => sum + s.avgs.gsc, 0) / model.seasons.length
    : 8;
  const ratingOf = (pid) => avgGsc.get(pid) ?? groupGsc;

  let nextHtml = '';
  if (next) {
    const dt = new Date(next.startsAt);
    const iso = dt.toISOString().slice(0, 10);
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    const teamA = next.roster.filter((r) => r.team === 'A');
    const teamB = next.roster.filter((r) => r.team === 'B');
    const powA = teamA.reduce((s, p) => s + ratingOf(p.playerId), 0);
    const powB = teamB.reduce((s, p) => s + ratingOf(p.playerId), 0);
    const gap = Math.abs(powA - powB);
    const mapsHref = next.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(next.venue)}`;

    const renderSide = (code, label, list, power) => `
      <div class="glass-card card-pad" style="background:rgba(255,255,255,0.03);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <span style="display:inline-flex;align-items:center;gap:8px;font-family:var(--display);font-size:24px;letter-spacing:0.06em;">
            <span class="team-dot ${code === 'A' ? 'a' : 'b'}"></span>${upperTr(label)}
          </span>
          <span class="note"><b style="color:var(--accent);">${formatTrNum(power, 1)}</b> güç · ${list.length} kişi</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${list.map((p) => `
            <a href="oyuncu.html?id=${p.playerId}" style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid var(--border);">
              <span style="font-weight:600;">${p.captain ? '<span class="accent">★ </span>' : ''}${p.name}</span>
              <span class="note">${p.position ? `${p.position} · ${POSITIONS[p.position - 1]}` : 'Serbest'} · ${formatTrNum(ratingOf(p.playerId), 1)}</span>
            </a>`).join('')}
        </div>
      </div>`;

    nextHtml = `
      <section id="gelecek" class="stack">
        <div class="section-head" style="margin-bottom:0;">
          <div>
            <span class="eyebrow"><span class="eyebrow-dot"></span>GELECEK MAÇ · ${upperTr(formatWeekday(iso))}</span>
            <h1 class="page-title">${next.venue}</h1>
            <span class="note">${formatLongDate(iso)} · Saat ${hh}:${mm} · Güç farkı: <b class="accent">${formatTrNum(gap, 1)}</b></span>
          </div>
          <a class="btn btn-primary" href="${mapsHref}" target="_blank" rel="noopener">📍 Google Maps ↗</a>
        </div>

        <div class="stage-frame" id="planned-court-stage" style="--stage-h:410px;--stage-h-sm:310px;">
          <div class="stage-hud-top">
            <span class="stage-chip">3B TAKTİK DİZİLİŞ · SÜRÜKLE: 360° ÇEVİR</span>
            <span class="stage-chip">GÜÇ FARKI: ${formatTrNum(gap, 1)}</span>
          </div>
        </div>

        <div class="grid-2">
          ${renderSide('A', next.teams.A, teamA, powA)}
          ${renderSide('B', next.teams.B, teamB, powB)}
        </div>
      </section>`;
  }

  const gamesHtml = [...model.games].reverse().map((g) => {
    const sideHtml = (code) => {
      const lost = g.winner && g.winner !== code;
      const list = g.roster.filter((r) => r.team === code);
      return `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="display:inline-flex;align-items:center;gap:8px;font-weight:700;"><span class="team-dot ${code === 'A' ? 'a' : 'b'}"></span>${g.teams[code]}</span>
            <span style="font-family:var(--display);font-size:46px;line-height:0.9;${lost ? 'opacity:0.45;' : 'color:var(--accent);'}">${g.score[code]}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${list.map((r) => `<a href="oyuncu.html?id=${r.playerId}" class="note" style="padding:3px 9px;border-radius:999px;border:1px solid var(--border);color:var(--text-2);">${r.name}</a>`).join('')}
          </div>
        </div>`;
    };

    const leadersHtml = GAME_LEADER_KEYS.map(([key, label]) => {
      const top = [...g.players].sort((a, b) => (b.stats[key] ?? 0) - (a.stats[key] ?? 0))[0];
      return `
        <div class="stat-tile" style="padding:10px 8px;">
          <small style="margin-top:0;margin-bottom:4px;">${label}</small>
          <b style="font-size:24px;">${top ? top.stats[key] : '–'}</b>
          <span class="note" style="display:block;margin-top:2px;color:var(--text-2);">${top?.name ?? '–'}</span>
        </div>`;
    }).join('');

    return `
      <article class="glass-card card-pad stack" style="gap:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <span class="eyebrow">${upperTr(formatWeekday(g.date))}${g.finished ? '' : ' · DEVAM EDİYOR'}</span>
            <h3 class="section-title"><a href="mac.html?id=${g.id}">${formatLongDate(g.date)}</a></h3>
          </div>
          <a class="btn btn-sm btn-primary" href="mac.html?id=${g.id}">Maçı İncele →</a>
        </div>
        <div class="grid-2">${sideHtml('A')}${sideHtml('B')}</div>
        <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;">${leadersHtml}</div>
      </article>`;
  }).join('');

  main.innerHTML = `
    ${nextHtml}
    <section class="stack">
      <div class="section-head" style="margin-bottom:0;">
        <div>
          <h2 class="page-title">Oynanan Maçlar</h2>
          <span class="note">Toplam ${model.games.length} maç · yeniden eskiye sıralı</span>
        </div>
      </div>
      ${gamesHtml}
    </section>
  `;

  if (next) {
    mountCourtStage(document.getElementById('planned-court-stage'), {
      players: next.roster,
      lineupMode: true,
      onSelectPlayer: (pl) => { window.location.href = `oyuncu.html?id=${pl.playerId}`; },
    });
  }
});
