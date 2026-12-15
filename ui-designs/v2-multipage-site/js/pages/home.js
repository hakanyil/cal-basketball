// Ana Sayfa: Son maç + 3B Hero Top + Canlı 3B Saha + Haftanın Oyuncusu + Liderler + Galibiyet Oranı + Geçmiş Maçlar
import {
  formatLongDate,
  formatMetricValue,
  formatPct,
  formatTrNum,
  formatWeekday,
  getLeaderboard,
  upperTr,
} from '../data.js';
import { startArenaPage } from '../shell.js';
import { mountCourtStage, mountHeroBallStage } from '../stages3d.js';

const LEADER_CATS = [
  { key: 'pts', label: 'SAYI' },
  { key: 'reb', label: 'RİBAUND' },
  { key: 'ast', label: 'ASİST' },
  { key: 'stl', label: 'TOP ÇALMA' },
  { key: 'eff', label: 'VERİMLİLİK (EFF)' },
  { key: 'efg', label: 'eFG%' },
];

startArenaPage('genel', (model, main) => {
  const game = model.finishedGames.at(-1) ?? model.games.at(-1);
  if (!game) {
    main.innerHTML = '<div class="glass-card card-pad"><p>Henüz kayıtlı maç yok.</p></div>';
    return;
  }

  let leaderMode = 'avg';
  const mvp = game.mvp;
  const winTeam = game.winner ? game.teams[game.winner] : null;
  const diff = Math.abs(game.score.A - game.score.B);

  main.innerHTML = `
    <!-- HERO: Son maç skoru + 3B CAL Basketbol Topu -->
    <section class="glass-card hero-banner">
      <div class="hero-left">
        <span class="eyebrow"><span class="eyebrow-dot"></span>SON MAÇ · ${upperTr(formatWeekday(game.date))}, ${upperTr(formatLongDate(game.date))}</span>
        <h1 class="hero-score-line">
          ${upperTr(game.teams.A)} ${game.score.A}<span class="sep">–</span><span class="away">${game.score.B} ${upperTr(game.teams.B)}</span>
        </h1>
        <p style="color:var(--text-2);font-size:15px;max-width:520px;">
          ${winTeam
            ? `${winTeam} takımı ${diff} sayı farkla kazandı. En uzun seri ${game.teams[game.bestRun.team]} takımından ${game.bestRun.pts}-0 (${game.bestRun.quarter}. çeyrek).`
            : 'Kıran kırana geçen mücadele.'}
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
          <a class="btn btn-primary" href="mac.html?id=${game.id}">Maçı Aç →</a>
          <button type="button" class="btn" id="btn-spin-ball">Topu Çevir ↻</button>
          <a class="btn" href="maclar.html">Tüm Maçlar</a>
        </div>
      </div>
      <div class="hero-ball-box" id="hero-ball-box" title="Tıkla veya sürükle"></div>
    </section>

    <!-- CANLI 3B SAHA (Son maçın kadrosu + 3'lük şut + oyuncu tıklama) -->
    <section>
      <div class="section-head">
        <div>
          <h2 class="section-title">Canlı 3B Saha</h2>
          <span class="note">Sahada son maçın kadrosu · sürükle: 360° çevir · oyuncuya tıkla: istatistik kartı</span>
        </div>
      </div>
      <div class="stage-frame" id="home-court-stage" style="--stage-h:470px;--stage-h-sm:340px;">
        <div class="stage-hud-top">
          <span class="stage-chip"><span class="team-dot a"></span>${game.teams.A} &nbsp;·&nbsp; <span class="team-dot b"></span>${game.teams.B}</span>
          <span class="swish-badge" id="home-swish-badge">SWISH · +3 SAYI!</span>
        </div>
        <div class="stage-hud-bottom">
          <div class="stage-dock">
            <button type="button" class="btn btn-sm is-active" data-preset="broadcast">Yayın</button>
            <button type="button" class="btn btn-sm" data-preset="courtside">Saha Kenarı</button>
            <button type="button" class="btn btn-sm" data-preset="backboard">Pota Arkası</button>
            <button type="button" class="btn btn-sm" data-preset="overhead">Kuş Bakışı</button>
          </div>
          <div class="stage-dock">
            <button type="button" class="btn btn-sm btn-primary" id="btn-home-shoot">🏀 3'lük At</button>
          </div>
        </div>
      </div>
    </section>

    <!-- 2 SÜTUNLU ANA PANO (Mevcut genel.js alışkanlığıyla birebir aynı düzen!) -->
    <div class="home-cols">
      <!-- SOL SÜTUN: Haftanın Oyuncusu + Liderler -->
      <div class="stack">
        ${mvp ? `
          <section class="glass-card card-pad">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
              <span class="eyebrow"><span class="eyebrow-dot"></span>HAFTANIN OYUNCUSU · ${upperTr(formatLongDate(game.date))}</span>
              <span style="font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(var(--accent-rgb),0.18);color:var(--accent);">MVP</span>
            </div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;">
              <span class="team-dot ${mvp.team === 'A' ? 'a' : 'b'}"></span>
              <a href="oyuncu.html?id=${mvp.playerId}" class="page-title" style="font-size:38px;">${mvp.name}</a>
            </div>
            <div class="grid-4" style="margin-bottom:16px;">
              <div class="stat-tile is-accent"><b>${mvp.stats.eff}</b><small>EFF</small></div>
              <div class="stat-tile"><b>${mvp.stats.pts}</b><small>SAYI</small></div>
              <div class="stat-tile"><b>${mvp.stats.reb}</b><small>RİBAUND</small></div>
              <div class="stat-tile"><b>${mvp.stats.ast}</b><small>ASİST</small></div>
            </div>
            <p class="note" style="font-size:13px;color:var(--text-2);margin-bottom:16px;">
              ${mvp.name}, ${mvp.stats.fgm}/${mvp.stats.fga} saha içi isabet (${formatPct(mvp.stats.efg)} eFG%) ve ${formatTrNum(mvp.stats.gsc, 1)} Game Score ile haftanın en verimli performansını sergiledi.
            </p>
            <div style="display:flex;gap:10px;">
              <a class="btn btn-sm btn-primary" href="oyuncu.html?id=${mvp.playerId}">Oyuncu Profili →</a>
              <a class="btn btn-sm" href="mac.html?id=${game.id}">Maç Detayı</a>
            </div>
          </section>` : ''}

        <section>
          <div class="section-head">
            <div>
              <h2 class="section-title">Liderler</h2>
              <span class="note" id="leader-note"></span>
            </div>
            <div class="segmented" role="group" aria-label="Gösterim">
              <button type="button" data-mode="avg" aria-pressed="true">Ortalama</button>
              <button type="button" data-mode="tot" aria-pressed="false">Toplam</button>
            </div>
          </div>
          <div class="grid-2" id="leaders-grid"></div>
          <div style="margin-top:12px;">
            <a class="btn btn-sm" href="istatistik.html">Tüm Sıralama & 3B Podyum →</a>
          </div>
        </section>
      </div>

      <!-- SAĞ SÜTUN: Galibiyet Oranı + Geçmiş Maçlar -->
      <div class="stack">
        <section class="glass-card card-pad">
          <div class="section-head" style="margin-bottom:10px;">
            <div>
              <h2 class="section-title">Galibiyet Oranı</h2>
              <span class="note">Takımlar her hafta yeniden kurulduğu için oyuncu bazında</span>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>OYUNCU</th>
                  <th class="num">MAÇ</th>
                  <th class="num">G–M</th>
                  <th class="num">%</th>
                </tr>
              </thead>
              <tbody>
                ${[...model.seasons]
                  .sort((a, b) => b.winRate - a.winRate || b.played - a.played || a.name.localeCompare(b.name, 'tr'))
                  .map((s) => `
                    <tr>
                      <td><a href="oyuncu.html?id=${s.id}" style="display:inline-flex;align-items:center;gap:8px;font-weight:600;"><span class="team-dot ${s.lastTeam === 'A' ? 'a' : 'b'}"></span>${s.name}</a></td>
                      <td class="num">${s.played}</td>
                      <td class="num">${s.wins}–${s.losses}</td>
                      <td class="num ${s.winRate >= 50 ? 'hi' : ''}">%${formatTrNum(s.winRate, 0)}</td>
                    </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <section class="glass-card card-pad">
          <div class="section-head" style="margin-bottom:12px;">
            <h2 class="section-title">Geçmiş Maçlar</h2>
            <a class="note" href="maclar.html" style="color:var(--accent);font-weight:600;">Tümü →</a>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${[...model.games].reverse().slice(0, 6).map((g) => `
              <a class="game-item" href="mac.html?id=${g.id}">
                <div>
                  <div class="note">${formatLongDate(g.date)} · ${formatWeekday(g.date)}${g.finished ? '' : ' · DEVAM EDİYOR'}</div>
                  <div class="game-item-score">${g.teams.A} ${g.score.A} – ${g.score.B} ${g.teams.B}</div>
                  <div class="note">EFF: <b style="color:var(--text);">${g.mvp?.name ?? '–'}</b> · Skorer: <b style="color:var(--text);">${g.topScorer?.name ?? '–'}</b></div>
                </div>
                <span style="color:var(--accent);font-size:18px;">→</span>
              </a>`).join('')}
          </div>
        </section>
      </div>
    </div>

    <!-- Oyuncu Telemetri Çekmecesi (3B sahadan tıklanınca açılır) -->
    <aside class="glass-card player-drawer" id="home-drawer">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="team-dot a" id="hd-dot"></span>
          <h3 class="section-title" id="hd-name">–</h3>
        </div>
        <button type="button" class="btn btn-sm" id="hd-close" style="padding:4px 10px;">×</button>
      </div>
      <div class="grid-3" id="hd-stats" style="gap:8px;margin-bottom:14px;"></div>
      <a class="btn btn-sm btn-primary" id="hd-profile-link" href="oyuncu.html" style="width:100%;">Oyuncu Profiline Git →</a>
    </aside>
  `;

  // 3B Hero Topu başlat
  const heroBall = mountHeroBallStage(document.getElementById('hero-ball-box'));
  document.getElementById('btn-spin-ball').addEventListener('click', () => heroBall.spin());

  // 3B Canlı Saha başlat
  let swishTimeout = null;
  const courtStage = mountCourtStage(document.getElementById('home-court-stage'), {
    players: game.players,
    lineupMode: false,
    onShotScored: (name) => {
      const b = document.getElementById('home-swish-badge');
      b.textContent = `SWISH · ${upperTr(name)} +3 SAYI!`;
      b.classList.add('is-show');
      clearTimeout(swishTimeout);
      swishTimeout = setTimeout(() => b.classList.remove('is-show'), 2200);
    },
    onSelectPlayer: (pl) => {
      const s = pl.stats;
      document.getElementById('hd-name').textContent = pl.name;
      document.getElementById('hd-dot').className = `team-dot ${pl.team === 'A' ? 'a' : 'b'}`;
      document.getElementById('hd-profile-link').href = `oyuncu.html?id=${pl.playerId}`;
      document.getElementById('hd-stats').innerHTML = [
        ['SAYI', s.pts], ['RİB', s.reb], ['AST', s.ast],
        ['EFF', s.eff], ['eFG%', formatPct(s.efg)], ['GSC', formatTrNum(s.gsc, 1)],
      ].map(([l, v]) => `<div class="stat-tile" style="padding:10px 6px;"><b style="font-size:24px;">${v}</b><small>${l}</small></div>`).join('');
      document.getElementById('home-drawer').classList.add('is-open');
    },
  });

  document.getElementById('hd-close').addEventListener('click', () => {
    document.getElementById('home-drawer').classList.remove('is-open');
    courtStage.focusPlayer(null);
  });

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('is-active', b === btn));
      courtStage.setPreset(btn.dataset.preset);
    });
  });
  document.getElementById('btn-home-shoot').addEventListener('click', () => courtStage.triggerShot());

  // Liderler kartlarını çiz
  const renderLeaders = () => {
    const grid = document.getElementById('leaders-grid');
    document.getElementById('leader-note').textContent = `${leaderMode === 'avg' ? 'Maç başına' : 'Toplam'} · ${model.finishedGames.length} maç`;
    grid.innerHTML = LEADER_CATS.map(({ key, label }) => {
      const rows = getLeaderboard(model.seasons, key, leaderMode);
      const best = rows[0];
      if (!best) return `<div class="glass-card leader-card"><span class="k">${label}</span><span class="v">–</span></div>`;
      return `
        <a class="glass-card leader-card" href="oyuncu.html?id=${best.season.id}">
          <span class="k">${label}</span>
          <span class="v">${formatMetricValue(key, best.value, leaderMode)}</span>
          <span class="who"><span class="team-dot ${best.season.lastTeam === 'A' ? 'a' : 'b'}"></span>${best.season.name}</span>
        </a>`;
    }).join('');
  };
  renderLeaders();

  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      leaderMode = btn.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
      renderLeaders();
    });
  });
});
