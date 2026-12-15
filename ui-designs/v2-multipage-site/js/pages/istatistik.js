// İstatistik & Sıralama Sayfası: Kategori Seçimi + 3B Mimari Podyum + Tam Sıralama Tablosu
import {
  METRIC_DEFS,
  formatMetricValue,
  getLeaderboard,
  metricDef,
} from '../data.js';
import { getQueryParam, setQueryParams, startArenaPage } from '../shell.js';
import { mountPodiumStage } from '../stages3d.js';

const CATS = METRIC_DEFS.filter((m) => m.key !== 'tov' && m.key !== 'astTo');

startArenaPage('istatistik', (model, main) => {
  if (!model.seasons.length) {
    main.innerHTML = '<div class="glass-card card-pad"><p>Henüz biten maç yok.</p></div>';
    return;
  }

  let activeCat = CATS.some((c) => c.key === getQueryParam('kat')) ? getQueryParam('kat') : 'pts';
  let mode = getQueryParam('mod') === 'tot' ? 'tot' : 'avg';

  main.innerHTML = `
    <div class="section-head" style="margin-bottom:0;">
      <div>
        <span class="eyebrow"><span class="eyebrow-dot"></span>SEZON SIRALAMASI · ${model.finishedGames.length} MAÇ</span>
        <h1 class="page-title">İstatistik Liderleri</h1>
      </div>
      <div class="segmented" id="stat-mode" role="group" aria-label="Mod">
        <button type="button" data-mode="avg" class="${mode === 'avg' ? 'is-active' : ''}">Ortalama</button>
        <button type="button" data-mode="tot" class="${mode === 'tot' ? 'is-active' : ''}">Toplam</button>
      </div>
    </div>

    <div class="pill-bar" id="cat-pills">
      ${CATS.map((c) => `<button type="button" class="pill-btn ${c.key === activeCat ? 'is-active' : ''}" data-cat="${c.key}">${c.label}</button>`).join('')}
    </div>

    <!-- 3B MİMARİ PODYUM SAHNESİ -->
    <div class="stage-frame" id="podium-3d-stage" style="--stage-h:430px;--stage-h-sm:320px;">
      <div class="stage-hud-top">
        <span class="stage-chip" id="podium-hud-title">3B LİDERLİK PODYUMU · SAYI</span>
        <span class="stage-chip">SÜRÜKLE: 360° ÇEVİR</span>
      </div>
    </div>

    <!-- TAM SIRALAMA TABLOSU -->
    <section class="glass-card card-pad">
      <div class="section-head" style="margin-bottom:10px;">
        <h2 class="section-title" id="rank-table-title">Tüm Sıralama</h2>
        <span class="note" id="rank-table-note"></span>
      </div>
      <div class="table-wrap" id="rank-table-wrap"></div>
    </section>
  `;

  const podiumStage = mountPodiumStage(document.getElementById('podium-3d-stage'));

  const render = () => {
    const def = metricDef(activeCat);
    const rows = getLeaderboard(model.seasons, activeCat, mode);
    const top3 = rows.slice(0, 3);
    const maxVal = Math.max(0.01, rows[0]?.value ?? 1);

    document.getElementById('podium-hud-title').textContent =
      `3B PODYUM · ${def.label.toLocaleUpperCase('tr-TR')} (${mode === 'avg' ? 'MAÇ BAŞI' : 'TOPLAM'})`;
    document.getElementById('rank-table-title').textContent = `${def.label} Sıralaması`;
    document.getElementById('rank-table-note').textContent = `${rows.length} oyuncu · ${mode === 'avg' ? 'Maç başına ortalama' : 'Sezon toplamı'}`;

    podiumStage.update(
      top3.map((r, i) => ({
        rank: i + 1,
        name: r.season.name,
        valueText: formatMetricValue(activeCat, r.value, mode),
        ratio: Math.max(0.25, r.value / maxVal),
        team: r.season.lastTeam,
      })),
    );

    document.getElementById('rank-table-wrap').innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:48px;">#</th>
            <th>OYUNCU</th>
            <th class="num">MAÇ</th>
            <th style="width:36%;">ORAN</th>
            <th class="num">${def.type === 'pct' ? 'YÜZDE' : (mode === 'avg' ? 'MAÇ BAŞI' : 'TOPLAM')}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => {
            const pctW = Math.max(4, (Math.max(0, r.value) / maxVal) * 100);
            return `
              <tr>
                <td class="${i < 3 ? 'hi' : ''}" style="font-family:var(--display);font-size:20px;">#${i + 1}</td>
                <td>
                  <a href="oyuncu.html?id=${r.season.id}" style="display:inline-flex;align-items:center;gap:8px;font-weight:600;">
                    <span class="team-dot ${r.season.lastTeam === 'A' ? 'a' : 'b'}"></span>${r.season.name}
                  </a>
                </td>
                <td class="num">${r.season.played}</td>
                <td><div class="bar-track"><div class="bar-fill" style="width:${pctW}%"></div></div></td>
                <td class="num ${i === 0 ? 'hi' : ''}" style="font-family:var(--display);font-size:22px;">${formatMetricValue(activeCat, r.value, mode)}</td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  };

  document.getElementById('cat-pills').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    activeCat = btn.dataset.cat;
    setQueryParams({ kat: activeCat, mod: mode });
    document.querySelectorAll('#cat-pills button').forEach((b) => b.classList.toggle('is-active', b === btn));
    render();
  });

  document.getElementById('stat-mode').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (!btn) return;
    mode = btn.dataset.mode;
    setQueryParams({ kat: activeCat, mod: mode });
    document.querySelectorAll('#stat-mode button').forEach((b) => b.classList.toggle('is-active', b === btn));
    render();
  });

  render();
});
