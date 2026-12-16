// Karşılaştır Sayfası: Oyuncu–Oyuncu & Maç–Maç + 3B İkiz Sütun Sahnesi
import {
  METRIC_DEFS,
  formatLongDate,
  formatMetricValue,
  formatPct,
  formatTrNum,
  seasonMetricValue,
} from '../data.js';
import { getQueryParam, startArenaPage } from '../shell.js';
import { mountCompareBarsStage } from '../stages3d.js';

const COMPARE_KEYS = ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fgPct', 'fg3Pct', 'efg', 'eff', 'gsc', 'astTo'];
const STAGE_KEYS = [
  ['pts', 'SAYI'],
  ['reb', 'RİB'],
  ['ast', 'AST'],
  ['stl', 'TÇ'],
  ['eff', 'EFF'],
];

startArenaPage('karsilastir', (model, main) => {
  const seasons = [...model.seasons].sort((a, b) => b.avgs.eff - a.avgs.eff);
  const games = [...model.games].reverse();
  if (seasons.length < 2) {
    main.innerHTML = '<div class="glass-card card-pad"><p>Karşılaştırma için en az 2 oyuncu gerekir.</p></div>';
    return;
  }

  let mode = 'oyuncu'; // 'oyuncu' | 'mac'
  let idA = seasons.find((s) => s.id === Number(getQueryParam('a')))?.id ?? seasons[0].id;
  let idB = seasons.find((s) => s.id === Number(getQueryParam('b')))?.id ?? seasons[1].id;
  let gameA = games[0]?.id;
  let gameB = games[1]?.id ?? games[0]?.id;

  main.innerHTML = `
    <div class="section-head" style="margin-bottom:0;">
      <div>
        <span class="eyebrow"><span class="eyebrow-dot"></span>KAFA KAFAYA ANALİZ</span>
        <h1 class="page-title">Karşılaştır</h1>
      </div>
      <div class="segmented" id="cmp-mode">
        <button type="button" data-cmode="oyuncu" class="is-active">Oyuncu – Oyuncu</button>
        <button type="button" data-cmode="mac">Maç – Maç</button>
      </div>
    </div>

    <div class="grid-2" id="cmp-pickers"></div>

    <!-- 3B İKİZ KIYAS SÜTUNLARI -->
    <div class="stage-frame" id="compare-3d-stage" style="--stage-h:380px;--stage-h-sm:290px;">
      <div class="stage-hud-top">
        <span class="stage-chip" id="cmp-legend">BEYAZ: 1. SEÇİM · TURUNCU: 2. SEÇİM</span>
        <span class="stage-chip">SÜRÜKLE: 360° ÇEVİR</span>
      </div>
    </div>

    <div id="cmp-summary"></div>
    <section class="glass-card card-pad" id="cmp-rows"></section>
  `;

  const barsStage = mountCompareBarsStage(document.getElementById('compare-3d-stage'));

  const renderPickers = () => {
    const wrap = document.getElementById('cmp-pickers');
    if (mode === 'oyuncu') {
      wrap.innerHTML = `
        <div class="glass-card card-pad" style="display:flex;flex-direction:column;gap:8px;">
          <label class="eyebrow" for="pick-a">OYUNCU 1 (BEYAZ SÜTUN)</label>
          <select id="pick-a" class="select-box">${seasons.map((s) => `<option value="${s.id}" ${s.id === idA ? 'selected' : ''}>${s.name} (${s.played} maç)</option>`).join('')}</select>
        </div>
        <div class="glass-card card-pad" style="display:flex;flex-direction:column;gap:8px;">
          <label class="eyebrow" for="pick-b">OYUNCU 2 (VURGU SÜTUN)</label>
          <select id="pick-b" class="select-box">${seasons.map((s) => `<option value="${s.id}" ${s.id === idB ? 'selected' : ''}>${s.name} (${s.played} maç)</option>`).join('')}</select>
        </div>`;
      document.getElementById('pick-a').addEventListener('change', (e) => { idA = Number(e.target.value); renderCompare(); });
      document.getElementById('pick-b').addEventListener('change', (e) => { idB = Number(e.target.value); renderCompare(); });
    } else {
      wrap.innerHTML = `
        <div class="glass-card card-pad" style="display:flex;flex-direction:column;gap:8px;">
          <label class="eyebrow" for="pick-ga">MAÇ 1 (BEYAZ SÜTUN)</label>
          <select id="pick-ga" class="select-box">${games.map((g) => `<option value="${g.id}" ${g.id === gameA ? 'selected' : ''}>${formatLongDate(g.date)} · ${g.score.A}–${g.score.B}</option>`).join('')}</select>
        </div>
        <div class="glass-card card-pad" style="display:flex;flex-direction:column;gap:8px;">
          <label class="eyebrow" for="pick-gb">MAÇ 2 (VURGU SÜTUN)</label>
          <select id="pick-gb" class="select-box">${games.map((g) => `<option value="${g.id}" ${g.id === gameB ? 'selected' : ''}>${formatLongDate(g.date)} · ${g.score.A}–${g.score.B}</option>`).join('')}</select>
        </div>`;
      document.getElementById('pick-ga').addEventListener('change', (e) => { gameA = Number(e.target.value); renderCompare(); });
      document.getElementById('pick-gb').addEventListener('change', (e) => { gameB = Number(e.target.value); renderCompare(); });
    }
  };

  const renderCompare = () => {
    if (mode === 'oyuncu') {
      const a = seasons.find((s) => s.id === idA) ?? seasons[0];
      const b = seasons.find((s) => s.id === idB) ?? seasons[1];

      document.getElementById('cmp-legend').textContent = `BEYAZ: ${a.name.toLocaleUpperCase('tr-TR')} · VURGU: ${b.name.toLocaleUpperCase('tr-TR')}`;

      barsStage.update(STAGE_KEYS.map(([k, lbl]) => {
        const va = seasonMetricValue(a, k, 'avg') ?? 0;
        const vb = seasonMetricValue(b, k, 'avg') ?? 0;
        return { label: lbl, a: va, b: vb, textA: formatMetricValue(k, va, 'avg'), textB: formatMetricValue(k, vb, 'avg') };
      }));

      let winsA = 0, winsB = 0, total = 0;
      const rowsHtml = COMPARE_KEYS.map((k) => {
        const def = METRIC_DEFS.find((m) => m.key === k);
        const va = seasonMetricValue(a, k, 'avg');
        const vb = seasonMetricValue(b, k, 'avg');
        const winA = va !== null && vb !== null && (def.lowBetter ? va < vb : va > vb);
        const winB = va !== null && vb !== null && (def.lowBetter ? vb < va : vb > va);
        if (va !== null && vb !== null) total++;
        if (winA) winsA++;
        if (winB) winsB++;
        const max = Math.max(0.01, va ?? 0, vb ?? 0);
        return `
          <div class="compare-row">
            <div class="compare-side left">
              <span class="compare-val ${winA ? 'is-win' : ''}">${formatMetricValue(k, va, 'avg')}</span>
              <div class="compare-bar-track"><div class="compare-bar-fill a" style="width:${((va ?? 0) / max) * 100}%"></div></div>
            </div>
            <div class="compare-mid">${def.label}</div>
            <div class="compare-side right">
              <span class="compare-val ${winB ? 'is-win' : ''}">${formatMetricValue(k, vb, 'avg')}</span>
              <div class="compare-bar-track"><div class="compare-bar-fill b" style="width:${((vb ?? 0) / max) * 100}%"></div></div>
            </div>
          </div>`;
      }).join('');

      document.getElementById('cmp-summary').innerHTML = `
        <div class="glass-card card-pad" style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;text-align:center;gap:14px;">
          <div><div class="page-title">${winsA}</div><span class="note">${a.name} önde</span></div>
          <div><span class="eyebrow">${total} KATEGORİ</span><div class="note">${a.played} / ${b.played} maç</div></div>
          <div><div class="page-title accent">${winsB}</div><span class="note">${b.name} önde</span></div>
        </div>`;

      document.getElementById('cmp-rows').innerHTML = rowsHtml +
        '<p class="note" style="margin-top:12px;">Değerler maç başına; yüzdeler sezon toplamlarından hesaplanır. Top kaybında düşük değer öndedir.</p>';
    } else {
      const g1 = games.find((g) => g.id === gameA) ?? games[0];
      const g2 = games.find((g) => g.id === gameB) ?? games[0];
      const totPts = (g) => g.score.A + g.score.B;
      const totReb = (g) => g.teamStats.A.reb + g.teamStats.B.reb;
      const totAst = (g) => g.teamStats.A.ast + g.teamStats.B.ast;
      const totTov = (g) => g.teamStats.A.tov + g.teamStats.B.tov;
      const avgEfg = (g) => ((g.teamStats.A.efg ?? 0) + (g.teamStats.B.efg ?? 0)) / 2;

      document.getElementById('cmp-legend').textContent = `BEYAZ: ${formatLongDate(g1.date)} · VURGU: ${formatLongDate(g2.date)}`;

      barsStage.update([
        { label: 'TOPLAM SAYI', a: totPts(g1), b: totPts(g2), textA: String(totPts(g1)), textB: String(totPts(g2)) },
        { label: 'POZİSYON', a: g1.teamStats.possessions, b: g2.teamStats.possessions, textA: formatTrNum(g1.teamStats.possessions, 0), textB: formatTrNum(g2.teamStats.possessions, 0) },
        { label: 'RİBAUND', a: totReb(g1), b: totReb(g2), textA: String(totReb(g1)), textB: String(totReb(g2)) },
        { label: 'ASİST', a: totAst(g1), b: totAst(g2), textA: String(totAst(g1)), textB: String(totAst(g2)) },
        { label: 'TOP KAYBI', a: totTov(g1), b: totTov(g2), textA: String(totTov(g1)), textB: String(totTov(g2)) },
      ]);

      const specs = [
        ['Skor', totPts(g1), totPts(g2), `${g1.score.A}–${g1.score.B}`, `${g2.score.A}–${g2.score.B}`],
        ['Tahmini Pozisyon', g1.teamStats.possessions, g2.teamStats.possessions, formatTrNum(g1.teamStats.possessions, 0), formatTrNum(g2.teamStats.possessions, 0)],
        ['Ortalama eFG%', avgEfg(g1), avgEfg(g2), formatPct(avgEfg(g1)), formatPct(avgEfg(g2))],
        ['Toplam Ribaund', totReb(g1), totReb(g2), `${g1.teamStats.A.reb}–${g1.teamStats.B.reb}`, `${g2.teamStats.A.reb}–${g2.teamStats.B.reb}`],
        ['Toplam Asist', totAst(g1), totAst(g2), `${g1.teamStats.A.ast}–${g1.teamStats.B.ast}`, `${g2.teamStats.A.ast}–${g2.teamStats.B.ast}`],
        ['Toplam Top Kaybı', totTov(g1), totTov(g2), `${g1.teamStats.A.tov}–${g1.teamStats.B.tov}`, `${g2.teamStats.A.tov}–${g2.teamStats.B.tov}`],
        ['En Uzun Seri', g1.bestRun.pts, g2.bestRun.pts, `${g1.bestRun.pts}-0`, `${g2.bestRun.pts}-0`],
      ];

      document.getElementById('cmp-summary').innerHTML = `
        <div class="glass-card card-pad" style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;text-align:center;gap:14px;">
          <div><div class="section-title">${formatLongDate(g1.date)}</div><span class="note">${g1.teams.A} ${g1.score.A}–${g1.score.B} ${g1.teams.B}</span></div>
          <span class="eyebrow">VS</span>
          <div><div class="section-title accent">${formatLongDate(g2.date)}</div><span class="note">${g2.teams.A} ${g2.score.A}–${g2.score.B} ${g2.teams.B}</span></div>
        </div>`;

      document.getElementById('cmp-rows').innerHTML = specs.map(([lbl, va, vb, ta, tb]) => {
        const max = Math.max(0.01, va, vb);
        return `
          <div class="compare-row">
            <div class="compare-side left">
              <span class="compare-val ${va > vb ? 'is-win' : ''}">${ta}</span>
              <div class="compare-bar-track"><div class="compare-bar-fill a" style="width:${(va / max) * 100}%"></div></div>
            </div>
            <div class="compare-mid">${lbl}</div>
            <div class="compare-side right">
              <span class="compare-val ${vb > va ? 'is-win' : ''}">${tb}</span>
              <div class="compare-bar-track"><div class="compare-bar-fill b" style="width:${(vb / max) * 100}%"></div></div>
            </div>
          </div>`;
      }).join('');
    }
  };

  document.getElementById('cmp-mode').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cmode]');
    if (!btn) return;
    mode = btn.dataset.cmode;
    document.querySelectorAll('#cmp-mode button').forEach((b) => b.classList.toggle('is-active', b === btn));
    renderPickers();
    renderCompare();
  });

  renderPickers();
  renderCompare();
});
