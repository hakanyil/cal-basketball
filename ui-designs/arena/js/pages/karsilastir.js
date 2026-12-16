// Karşılaştırma: oyuncu–oyuncu ve maç–maç.

import { isWide, onLayoutChange, params, scene3d, setParams, startPage } from '../components/page.js';
import { compareRow, formatMetric, judge } from '../components/bits.js';
import { drawChart } from '../components/chart.js';
import { compareFlowOption } from '../charts/score-flow.js';
import { COLORS } from '../charts/theme.js';
import { longDate, num, pct, quarterName, shortDate } from '../format.js';
import { html, mount } from '../html.js';
import { scoreFlow, timeAxis } from '../stats/flow.js';
import { quarterScores, score, teamSummary } from '../stats/game.js';
import { efficiency, efgPct, metric, percent, pts, sumLines } from '../stats/metrics.js';
import { metricValue, seasonStats } from '../stats/season.js';

const PLAYER_ROWS = ['pts', 'reb', 'orb', 'ast', 'stl', 'blk', 'tov', 'fg', 'fg3', 'efg', 'eff', 'gs', 'astto'];

/** Oyuncunun yalnızca son maçını tek maçlık bir özet gibi döndürür. */
const lastGameOnly = (season) => ({ ...season, played: 1, line: season.games.at(-1).line });

function playerRows(a, b) {
  let winsA = 0;
  let winsB = 0;
  let total = 0;
  const rows = PLAYER_ROWS.map((key) => {
    const m = metric(key);
    const va = metricValue(a, m, 'avg');
    const vb = metricValue(b, m, 'avg');
    const [aw, bw] = judge(va, vb, m.lowBetter);
    if (va !== null && vb !== null) total += 1;
    winsA += aw;
    winsB += bw;
    const side = (season, value, won) => ({
      value,
      text: formatMetric(m, value, 'avg'),
      small: m.made && value !== null ? `${m.made(season.line)}/${m.attempts(season.line)}` : '',
      win: won,
      lose: !won,
    });
    return compareRow({ label: m.label, left: side(a, va, aw), right: side(b, vb, bw), bars: ['white', 'orange'] });
  });
  return { rows, winsA, winsB, total };
}

function playerView(seasons, state) {
  const select = (id, label, value) => html`
    <div class="field">
      <label for="${id}" class="eyebrow"><i></i>${label}</label>
      <select id="${id}" class="select">
        ${seasons.map((s) => html`<option value="${s.id}" ${s.id === value ? 'selected' : ''}>${s.name}</option>`)}
      </select>
    </div>`;

  const same = state.a === state.b;
  const seasonA = seasons.find((s) => s.id === state.a);
  const seasonB = seasons.find((s) => s.id === state.b);
  const a = same ? lastGameOnly(seasonA) : seasonA;
  const nameA = same ? `${seasonA.name} · son maç` : seasonA.name;
  const nameB = same ? `${seasonB.name} · ortalama` : seasonB.name;
  const { rows, winsA, winsB, total } = playerRows(a, seasonB);
  const games = same || seasonA.played === seasonB.played ? `${seasonB.played} MAÇ` : `${seasonA.played} / ${seasonB.played} MAÇ`;

  return html`
    <div class="grid-2 pickers">${select('player-a', 'OYUNCU 1', state.a)}${select('player-b', 'OYUNCU 2', state.b)}</div>
    <div class="card wins">
      <div><span class="big">${winsA}</span><span>${nameA} önde</span></div>
      <span>${total} KATEGORİ<br>${games}</span>
      <div><span class="big">${winsB}</span><span>${nameB} önde</span></div>
    </div>
    <section class="rows" aria-label="Kategori kategori">${rows}</section>
    <p class="note">Değerler maç başına; yüzdeler toplamlardan hesaplanır. Top kaybında az olan önde sayılır. Aynı oyuncuyu iki kez seçince son maçı sezon ortalamasıyla kıyaslar.</p>`;
}

/** Maç–maç satırları: her hücre "A takımı – B takımı", çubuk iki takımın birlikte değeri. */
function gameRows(games) {
  const data = games.map((game) => {
    const summary = teamSummary(game);
    return { game, summary, both: sumLines([summary.A.line, summary.B.line]) };
  });
  const compare = (label, side) =>
    compareRow({ label, left: side(data[0]), right: side(data[1]), bars: ['white', 'orange'] });
  const row = (label, read, combined, format = (v) => num(v)) =>
    compare(label, (d) => ({ value: combined(d), text: `${format(read(d.summary.A))} – ${format(read(d.summary.B))}` }));

  const quarterList = [...new Set(games.flatMap((g) => quarterScores(g).map((q) => q.quarter)))].sort((a, b) => a - b);
  const quarterRows = quarterList.map((q) =>
    compare(`${quarterName(q)} skoru`, (d) => {
      const found = quarterScores(d.game).find((x) => x.quarter === q);
      return { value: found ? found.A + found.B : null, text: found ? `${found.A} – ${found.B}` : '–' };
    }));

  return [
    row('Sayı', (s) => pts(s.line), (d) => pts(d.both)),
    ...quarterRows,
    row('eFG%', (s) => efgPct(s.line), (d) => efgPct(d.both), pct),
    row('Hücum ribaundu', (s) => s.line.orb, (d) => d.both.orb),
    row('Asist', (s) => s.line.ast, (d) => d.both.ast),
    row('Top çalma', (s) => s.line.stl, (d) => d.both.stl),
    row('Top kaybı', (s) => s.line.tov, (d) => d.both.tov),
    row('EFF', (s) => efficiency(s.line), (d) => efficiency(d.both)),
    row('Hücum verimliliği', (s) => s.offRating, (d) => percent(pts(d.both), 2 * d.summary.possessions), (v) => num(v, 1)),
  ];
}

function gameView(model, state) {
  const games = model.finishedGames;
  if (games.length < 2) {
    const only = games[0];
    const total = only ? score(only) : null;
    return html`
      <div class="grid-2">
        ${only
          ? html`<div class="game-card"><span class="eyebrow">MAÇ 1</span><b>${shortDate(only.date)}</b><span class="big">${total.A}–${total.B}</span></div>`
          : ''}
        <div class="game-card placeholder"><span class="eyebrow">MAÇ 2</span><span>İkinci maç eklenince seçilebilir</span></div>
      </div>
      <p class="lede">Maç–maç karşılaştırma iki maçın skorunu, çeyreklerini, takım istatistiklerini ve skor akışını üst üste gösterir. Şimdilik yeterli sayıda biten maç yok.</p>
      <div class="ghost" aria-hidden="true"><div style="width:80%"></div><div style="width:64%"></div><div style="width:72%"></div></div>`;
  }

  const chosen = [state.m1, state.m2].map((id) => games.find((g) => g.id === id));
  const card = (game, i) => {
    const total = score(game);
    return html`
      <div class="game-card ${i ? 'second' : ''}">
        <label class="eyebrow" for="game-${i}">MAÇ ${i + 1}</label>
        <select id="game-${i}" class="select">
          ${[...games].reverse().map((g) => html`<option value="${g.id}" ${g === game ? 'selected' : ''}>${longDate(g.date)}</option>`)}
        </select>
        <span class="big">${game.teams.A} ${total.A}–${total.B} ${game.teams.B}</span>
      </div>`;
  };

  return html`
    <div class="grid-2">${chosen.map(card)}</div>
    <section class="rows" aria-label="Takım istatistikleri">${gameRows(chosen)}</section>
    <p class="note">Her değer “${chosen[0].teams.A} – ${chosen[0].teams.B}” sırasındadır; çubuklar iki takımın birlikte değerini gösterir.</p>
    <section class="section">
      <div class="head"><h2 class="h2">Skor akışı</h2><span class="note">Fark, ${chosen[0].teams.A} açısından</span></div>
      <div class="chart" id="compare-chart" role="img" aria-label="İki maçın skor farkı"></div>
    </section>`;
}

startPage('karsilastir', (model, main) => {
  const seasons = seasonStats(model);
  const games = model.finishedGames;
  const query = params();

  // Varsayılan: en skorer ile en verimli oyuncu.
  const by = (value) => [...seasons].sort((x, y) => value(y.line) / y.played - value(x.line) / x.played);
  const known = (key) => seasons.find((s) => s.id === Number(query.get(key)))?.id;
  const knownGame = (key) => games.find((g) => g.id === Number(query.get(key)))?.id;
  const first = known('a') ?? by(pts)[0]?.id;
  const state = {
    kind: query.get('tur') === 'mac' ? 'mac' : 'oyuncu',
    a: first,
    b: known('b') ?? by(efficiency).find((s) => s.id !== first)?.id ?? first,
    m1: knownGame('m1') ?? games.at(-2)?.id,
    m2: knownGame('m2') ?? games.at(-1)?.id,
  };

  mount(main, html`
    <h1 class="title">Karşılaştır</h1>
    <div class="segmented" role="group" aria-label="Karşılaştırma türü">
      <button type="button" data-kind="oyuncu">Oyuncu – oyuncu</button>
      <button type="button" data-kind="mac">Maç – maç</button>
    </div>
    <div id="duel3d" class="scene-box"></div>
    <div id="comparison" class="stack"></div>`);
  const showDuel = scene3d('startPodium3d', document.getElementById('duel3d'), 'Karşılaştırılan iki oyuncu kaidede, üç boyutlu');

  const target = document.getElementById('comparison');

  function renderChart() {
    const element = document.getElementById('compare-chart');
    if (!element) return;
    const lines = [state.m1, state.m2].map((id, i) => {
      const game = games.find((g) => g.id === id);
      return { name: `Maç ${i + 1} · ${shortDate(game.date)}`, color: i ? COLORS.accent : COLORS.text, flow: scoreFlow(game), axis: timeAxis(game) };
    });
    drawChart(element, compareFlowOption({ lines, compact: !isWide() }));
  }

  function render() {
    for (const b of main.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', b.dataset.kind === state.kind);
    const duel = state.kind === 'oyuncu' ? [state.a, state.b].map((id) => seasons.find((s) => s.id === id)).filter(Boolean) : [];
    const perGame = (s) => pts(s.line) / s.played;
    const top = Math.max(1, ...duel.map(perGame));
    showDuel(duel.map((s, i) => ({ name: s.name, team: s.lastTeam, value: `${num(perGame(s), 1)} sayı`, height: 0.8 + (2.2 * perGame(s)) / top, accent: i === 1 })));
    if (state.kind === 'oyuncu') {
      mount(target, seasons.length ? playerView(seasons, state) : html`<p class="empty">Henüz biten maç yok.</p>`);
    } else {
      mount(target, gameView(model, state));
      renderChart();
    }
  }

  main.addEventListener('click', (event) => {
    const kind = event.target.closest('[data-kind]')?.dataset.kind;
    if (!kind) return;
    state.kind = kind;
    setParams({ tur: kind });
    render();
  });

  target.addEventListener('change', (event) => {
    const key = { 'player-a': 'a', 'player-b': 'b', 'game-0': 'm1', 'game-1': 'm2' }[event.target.id];
    if (!key) return;
    state[key] = Number(event.target.value);
    setParams({ [key]: state[key] });
    render();
  });

  render();
  onLayoutChange(renderChart);
});
