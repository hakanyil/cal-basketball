// Oyuncu Sayfası: Oyuncu Şeridi + 3B Spot Pedestal + Özet (Form & Gelişim) / Şut / Rekorlar & Uyum / Maçlar
import {
  computeTeammates,
  formatLongDate,
  formatPct,
  formatShortDate,
  formatTrNum,
  upperTr,
} from '../data.js';
import { getQueryParam, setQueryParams, startArenaPage } from '../shell.js';
import { mountSpotlightStage } from '../stages3d.js';

const TABS = [
  ['ozet', 'Özet'],
  ['sut', 'Şut'],
  ['rekor', 'Rekorlar & Uyum'],
  ['mac', 'Maçlar'],
];

const SERIES = [
  ['pts', 'Sayı'],
  ['reb', 'Ribaund'],
  ['ast', 'Asist'],
  ['eff', 'EFF'],
];

startArenaPage('oyuncu', (model, main) => {
  const seasons = [...model.seasons].sort((a, b) => b.avgs.eff - a.avgs.eff || a.name.localeCompare(b.name, 'tr'));
  if (!seasons.length) {
    main.innerHTML = '<div class="glass-card card-pad"><p>Henüz oyuncu istatistiği yok.</p></div>';
    return;
  }

  let current = seasons.find((s) => s.id === Number(getQueryParam('id'))) ?? seasons[0];
  let activeTab = TABS.some(([k]) => k === getQueryParam('sekme')) ? getQueryParam('sekme') : 'ozet';
  let activeSeries = 'pts';

  main.innerHTML = `
    <!-- Üst yatay oyuncu seçim şeridi -->
    <div class="player-strip" id="player-strip" role="navigation" aria-label="Oyuncu seç">
      ${seasons.map((s) => `
        <button type="button" class="player-strip-btn ${s.id === current.id ? 'is-active' : ''}" data-pid="${s.id}">
          <span class="team-dot ${s.lastTeam === 'A' ? 'a' : 'b'}"></span>
          <span>${s.name}</span>
        </button>`).join('')}
    </div>

    <!-- Üst Vitrin: 3B Oyuncu Spot Pedestalı + Profil Özeti -->
    <section class="grid-2" style="align-items:stretch;">
      <div class="stage-frame" id="player-spot-stage" style="--stage-h:360px;--stage-h-sm:290px;">
        <div class="stage-hud-top">
          <span class="stage-chip">3B OYUNCU VİTRİNİ · SÜRÜKLE: 360°</span>
        </div>
      </div>

      <article class="glass-card card-pad stack" style="justify-content:space-between;" id="player-hero-card"></article>
    </section>

    <!-- Alt Sekmeler -->
    <section class="glass-card card-pad stack">
      <div class="sub-tabs" id="oyuncu-tabs">
        ${TABS.map(([id, label]) => `<button type="button" data-tab="${id}" class="${id === activeTab ? 'is-active' : ''}">${label}</button>`).join('')}
      </div>
      <div id="oyuncu-tab-body"></div>
    </section>
  `;

  const spotlight = mountSpotlightStage(document.getElementById('player-spot-stage'));

  const renderHero = () => {
    const s = current;
    spotlight.update(
      { name: s.name, team: s.lastTeam },
      `${formatTrNum(s.avgs.pts, 1)} SAYI · ${formatTrNum(s.avgs.eff, 1)} EFF`,
    );

    document.getElementById('player-hero-card').innerHTML = `
      <div>
        <span class="eyebrow"><span class="eyebrow-dot"></span>${s.played} MAÇ · ${s.wins}G – ${s.losses}M (%${formatTrNum(s.winRate, 0)} GALİBİYET)</span>
        <h1 class="page-title" style="margin-top:6px;">${s.name}</h1>
      </div>
      <div class="grid-4" style="gap:10px;">
        <div class="stat-tile is-accent"><b>${formatTrNum(s.avgs.eff, 1)}</b><small>EFF / MAÇ</small></div>
        <div class="stat-tile"><b>${formatTrNum(s.avgs.pts, 1)}</b><small>SAYI</small></div>
        <div class="stat-tile"><b>${formatTrNum(s.avgs.reb, 1)}</b><small>RİBAUND</small></div>
        <div class="stat-tile"><b>${formatTrNum(s.avgs.ast, 1)}</b><small>ASİST</small></div>
      </div>
      <div class="grid-4" style="gap:10px;">
        <div class="stat-tile"><b>${formatPct(s.totals.efg)}</b><small>eFG%</small></div>
        <div class="stat-tile"><b>${formatTrNum(s.avgs.stl, 1)}</b><small>TOP ÇALMA</small></div>
        <div class="stat-tile"><b>${formatTrNum(s.avgs.blk, 1)}</b><small>BLOK</small></div>
        <div class="stat-tile"><b>${formatTrNum(s.avgs.gsc, 1)}</b><small>GAME SCR</small></div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <a class="btn btn-sm btn-primary" href="karsilastir.html?a=${s.id}">Başka Oyuncuyla Kıyasla →</a>
        <a class="btn btn-sm" href="istatistik.html">Sıralamadaki Yeri</a>
      </div>`;
  };

  const renderTab = () => {
    const s = current;
    const body = document.getElementById('oyuncu-tab-body');

    if (activeTab === 'ozet') {
      const recent = s.games.slice(-3);
      const avgOf = (list, key) => list.reduce((sum, g) => sum + g.stats[key], 0) / Math.max(1, list.length);
      const maxVal = Math.max(1, ...s.games.map((g) => Math.max(0, g.stats[activeSeries])));

      body.innerHTML = `
        <div class="stack">
          <div>
            <div class="section-head" style="margin-bottom:10px;">
              <div>
                <h3 class="section-title" style="font-size:21px;">Form & Maç Maç Gelişim</h3>
                <span class="note">Kutulara tıklayarak grafikteki istatistiği değiştir · son ${recent.length} maç karşılaştırması</span>
              </div>
            </div>
            <div class="grid-4" style="margin-bottom:14px;">
              ${SERIES.map(([k, lbl]) => {
                const ov = s.avgs[k];
                const rc = avgOf(recent, k);
                const d = rc - ov;
                const badge = s.played > 3 ? (d > 0.05 ? `▲ +${formatTrNum(d, 1)}` : d < -0.05 ? `▼ ${formatTrNum(d, 1)}` : '= sabit') : 'maç başı';
                return `
                  <button type="button" class="stat-tile ${k === activeSeries ? 'is-accent' : ''}" data-series="${k}" style="text-align:center;">
                    <small style="margin-top:0;margin-bottom:4px;">${upperTr(lbl)}</small>
                    <b>${formatTrNum(ov, 1)}</b>
                    <small style="color:${d > 0.05 && s.played > 3 ? 'var(--accent)' : 'var(--muted)'};">${badge}</small>
                  </button>`;
              }).join('')}
            </div>

            <div class="glass-card card-pad" style="background:rgba(255,255,255,0.025);">
              <div class="mini-bars-chart">
                ${s.games.map((g) => {
                  const v = g.stats[activeSeries];
                  const h = Math.max(8, (Math.max(0, v) / maxVal) * 100);
                  return `
                    <a href="mac.html?id=${g.game.id}" class="mini-bar-col" title="${formatLongDate(g.game.date)}: ${v}">
                      <span class="mini-bar-val">${v}</span>
                      <div class="mini-bar-stick" style="height:${h}%"></div>
                      <span class="mini-bar-date">${formatShortDate(g.game.date)}</span>
                    </a>`;
                }).join('')}
              </div>
            </div>
          </div>

          <div>
            <h3 class="section-title" style="font-size:21px;margin-bottom:10px;">Toplam Sezon Değerleri</h3>
            <div class="grid-4">
              <div class="stat-tile"><b>${s.totals.pts}</b><small>TOPLAM SAYI</small></div>
              <div class="stat-tile"><b>${s.totals.reb}</b><small>RİBAUND (${s.totals.orb}H / ${s.totals.drb}S)</small></div>
              <div class="stat-tile"><b>${s.totals.ast}</b><small>ASİST (A/T: ${formatTrNum(s.totals.astTo, 2)})</small></div>
              <div class="stat-tile"><b>${s.totals.stl} / ${s.totals.blk}</b><small>TOP ÇALMA / BLOK</small></div>
            </div>
          </div>
        </div>`;

      body.querySelectorAll('[data-series]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeSeries = btn.dataset.series;
          renderTab();
        });
      });
    } else if (activeTab === 'sut') {
      const t = s.totals;
      const g = model.groupStats;
      const rows = [
        ['Genel Şut (FG%)', `${t.fgm}/${t.fga}`, t.fgPct, g.fgPct],
        ['2 Sayı %', `${t.fg2m}/${t.fg2a}`, t.fg2Pct, g.fg2Pct],
        ['3 Sayı %', `${t.fg3m}/${t.fg3a}`, t.fg3Pct, g.fg3Pct],
        ['Efektif Şut (eFG%)', `${t.fgm}+0.5×${t.fg3m} / ${t.fga}`, t.efg, g.efg],
        ["3'lük Deneme Oranı", `${t.fg3a}/${t.fga}`, t.threeRate, g.threeRate],
      ];
      body.innerHTML = `
        <div class="stack">
          ${rows.map(([label, note, val, avg]) => `
            <div class="bar-row" style="grid-template-columns:190px 1fr 72px;">
              <div><b>${label}</b><div class="note">${note}</div></div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${Math.min(100, val ?? 0)}%"></div>
                ${avg !== null ? `<span class="bar-avg-mark" style="left:${Math.min(100, avg)}%" title="Grup ortalaması ${formatPct(avg)}"></span>` : ''}
              </div>
              <b style="text-align:right;font-family:var(--display);font-size:22px;color:var(--accent);">${formatPct(val)}</b>
            </div>`).join('')}
          <div class="grid-2" style="margin-top:6px;">
            <div class="stat-tile"><b>${formatTrNum(t.pps, 2)}</b><small>ŞUT BAŞINA SAYI (GRUP: ${formatTrNum(g.pps, 2)})</small></div>
            <div class="stat-tile"><b>${t.fg3m}</b><small>TOPLAM 3'LÜK İSABETİ</small></div>
          </div>
          <p class="note">Dikey beyaz çizgi tüm grubun ortalamasını gösterir.</p>
        </div>`;
    } else if (activeTab === 'rekor') {
      const recDefs = [
        ['pts', 'EN YÜKSEK SAYI'],
        ['reb', 'EN YÜKSEK RİBAUND'],
        ['ast', 'EN YÜKSEK ASİST'],
        ['stl', 'EN YÜKSEK TOP ÇALMA'],
        ['blk', 'EN YÜKSEK BLOK'],
        ['eff', 'EN YÜKSEK EFF'],
      ];
      const mates = computeTeammates(s, model.finishedGames);
      body.innerHTML = `
        <div class="stack">
          <div>
            <h3 class="section-title" style="font-size:20px;margin-bottom:10px;">Tek Maç Kişisel Rekorlar</h3>
            <div class="grid-3">
              ${recDefs.map(([k, lbl]) => {
                const r = s.records[k];
                return `
                  <a href="${r ? `mac.html?id=${r.game.id}` : '#'}" class="stat-tile" style="display:block;">
                    <small style="margin-top:0;margin-bottom:4px;">${lbl}</small>
                    <b class="accent">${r ? r.value : '–'}</b>
                    <span class="note" style="display:block;margin-top:4px;">${r ? formatLongDate(r.game.date) : ''}</span>
                  </a>`;
              }).join('')}
            </div>
          </div>

          <div>
            <h3 class="section-title" style="font-size:20px;margin-bottom:10px;">Takım Arkadaşlarıyla Uyum</h3>
            ${mates.length ? `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr><th>OYUNCU</th><th class="num">UYUM</th><th class="num">MAÇ</th><th class="num">G–M</th><th class="num">FARK</th><th class="num">ASİST (V/A)</th></tr>
                  </thead>
                  <tbody>
                    ${mates.map((m) => `
                      <tr>
                        <td><a href="oyuncu.html?id=${m.id}" style="font-weight:600;">${m.name}</a></td>
                        <td class="num hi">%${formatTrNum(m.harmony, 0)}</td>
                        <td class="num">${m.played}</td>
                        <td class="num">${m.wins}–${m.losses}</td>
                        <td class="num">${m.avgMargin > 0 ? '+' : ''}${formatTrNum(m.avgMargin, 1)}</td>
                        <td class="num">${m.given} / ${m.received}</td>
                      </tr>`).join('')}
                  </tbody>
                </table>
              </div>` : '<p class="note">Henüz yeterli ortak maç verisi yok.</p>'}
          </div>
        </div>`;
    } else if (activeTab === 'mac') {
      body.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>TARİH</th><th>SKOR</th><th class="num">SAYI</th><th class="num">RİB</th><th class="num">AST</th><th class="num">TÇ</th><th class="num">BLK</th><th class="num">ŞUT</th><th class="num">eFG%</th><th class="num">EFF</th></tr>
            </thead>
            <tbody>
              ${[...s.games].reverse().map(({ game: g, team, stats }) => {
                const won = g.winner === team;
                return `
                  <tr>
                    <td><a href="mac.html?id=${g.id}" style="font-weight:600;">${formatLongDate(g.date)}</a></td>
                    <td><span style="color:${won ? 'var(--accent)' : 'var(--muted)'};font-weight:700;">${won ? 'G' : 'M'}</span> ${g.teams.A} ${g.score.A}–${g.score.B} ${g.teams.B}</td>
                    <td class="num hi">${stats.pts}</td>
                    <td class="num">${stats.reb}</td>
                    <td class="num">${stats.ast}</td>
                    <td class="num">${stats.stl}</td>
                    <td class="num">${stats.blk}</td>
                    <td class="num">${stats.fgm}/${stats.fga}</td>
                    <td class="num">${formatPct(stats.efg)}</td>
                    <td class="num hi">${stats.eff}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    }
  };

  document.getElementById('player-strip').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pid]');
    if (!btn) return;
    const found = seasons.find((s) => s.id === Number(btn.dataset.pid));
    if (!found) return;
    current = found;
    setQueryParams({ id: current.id, sekme: activeTab });
    document.querySelectorAll('#player-strip button').forEach((b) => b.classList.toggle('is-active', b === btn));
    renderHero();
    renderTab();
  });

  document.getElementById('oyuncu-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    activeTab = btn.dataset.tab;
    setQueryParams({ id: current.id, sekme: activeTab });
    document.querySelectorAll('#oyuncu-tabs button').forEach((b) => b.classList.toggle('is-active', b === btn));
    renderTab();
  });

  renderHero();
  renderTab();
});
