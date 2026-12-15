// Maç sayfası.

import { isWide, onLayoutChange, params, scene3d, setParams, startPage } from '../components/page.js';
import { compareRow, dot, judge, playIcon, rich, teamTag } from '../components/bits.js';
import { boxTable, COLUMNS } from '../components/box-score.js';
import { drawChart } from '../components/chart.js';
import { assistList, assistMatrix, groupPairs, pairKey, stealCard } from '../components/links.js';
import { createVideo } from '../components/video.js';
import { scoreFlowOption } from '../charts/score-flow.js';
import { clock, longDate, num, pct, quarterName, weekday } from '../format.js';
import { html, mount } from '../html.js';
import { CLIP_TYPES, clipEvents } from '../stats/clips.js';
import { biggestLead, keyMoments, leadChanges, longestRun, scoreFlow, timeAxis } from '../stats/flow.js';
import { playerLines, quarterScores, quarters, score, teamSummary, winner } from '../stats/game.js';
import { assistLinks, MAX_GAP_SEC, stealLinks } from '../stats/links.js';
import { fga, fg2Pct, fg3Pct, fgm, fgPct, efgPct, reb } from '../stats/metrics.js';
import { highlights, story } from '../stats/story.js';

const TEAMS = ['A', 'B'];
const TABS = [['ozet', 'Yıldızlar'], ['takim', 'Takımlar'], ['box', 'Box score'], ['ikili', 'İkililer']];

startPage('mac', (model, main) => {
  const query = params();
  const game = model.games.find((g) => g.id === Number(query.get('id'))) ?? model.games.at(-1);
  const state = { quarter: null, sortKey: 'pts', sortDir: -1, open: new Set() };

  const total = score(game);
  const win = game.finished ? winner(game) : null;
  const flow = scoreFlow(game);
  const axis = timeAxis(game);
  const moments = keyMoments(game);
  const assists = assistLinks(game.events);
  const steals = stealLinks(game.events);
  const assistPairs = groupPairs(assists.pairs);
  const stealPairs = groupPairs(steals.pairs);
  const untimed = game.events.filter((e) => e.time === null).length;

  // --- Sayfa iskeleti ---

  const header = () => {
    const number = model.games.indexOf(game) + 1;
    return html`
      <div class="match-head">
        <a href="maclar.html">← Tüm maçlar</a>
        ${model.games.length > 1
          ? html`<label><span hidden>Maç seç</span><select class="select" id="game-select">
              ${[...model.games].reverse().map((g) => html`<option value="${g.id}" ${g === game ? 'selected' : ''}>${longDate(g.date)}</option>`)}
            </select></label>`
          : html`<span><span class="wide-only">Maç ${number} · </span>${weekday(game.date)}, ${longDate(game.date)}</span>`}
      </div>`;
  };

  const scoreboard = () => {
    const byQuarter = quarterScores(game);
    const state_ = !game.finished
      ? html`DEVAM EDİYOR`
      : html`BİTTİ <small class="wide-only">${win ? `${game.teams[win]} +${Math.abs(total.A - total.B)}` : 'Berabere'}</small>`;
    const side = (team) => html`<span class="side">${teamTag(game, team)}<span class="num ${win && win !== team ? 'loser' : ''}">${total[team]}</span></span>`;
    return html`
      <section class="scoreboard" aria-label="Skor">
        <h1>${side('A')}<span class="state">${state_}</span>${side('B')}</h1>
        ${byQuarter.length
          ? html`<table class="qt" aria-label="Çeyrek skorları">
              <thead><tr><th scope="col"></th>${byQuarter.map((q) => html`<th scope="col">${quarterName(q.quarter)}</th>`)}<th scope="col">T</th></tr></thead>
              <tbody>${TEAMS.map((team) => html`<tr>
                <th scope="row"><span>${dot(team)}${game.teams[team]}</span></th>
                ${byQuarter.map((q) => html`<td class="${q[team] > q[team === 'A' ? 'B' : 'A'] ? 'win' : 'lose'}">${q[team]}</td>`)}
                <td class="total">${total[team]}</td>
              </tr>`)}</tbody>
            </table>`
          : ''}
      </section>`;
  };

  const facts = (wide) => {
    const lead = TEAMS.map((t) => ({ team: t, best: biggestLead(flow, t) }))
      .filter((x) => x.best)
      .sort((a, b) => b.best.lead - a.best.lead)[0];
    const run = longestRun(flow);
    const fact = (label, value, note) => html`<div class="fact"><span class="eyebrow">${label}</span><b>${value}</b><small>${note}</small></div>`;
    const lines = teamSummary(game);
    const shotsA = fga(lines.A.line);
    const shotsB = fga(lines.B.line);
    const more = shotsA === shotsB ? 'Eşit' : `${game.teams[shotsA > shotsB ? 'A' : 'B']} ${Math.abs(shotsA - shotsB)} fazla`;
    return html`
      <div class="facts ${wide ? 'four' : 'phone-only'}">
        ${fact('EN BÜYÜK FARK', lead ? `+${lead.best.lead}` : '–', lead ? `${game.teams[lead.team]} · ${lead.best.a}-${lead.best.b}` : '')}
        ${fact('EN UZUN SERİ', run ? `${run.points}-0` : '–', run ? `${game.teams[run.team]}${run.quarter ? ` · ${quarterName(run.quarter)}` : ''}` : '')}
        ${wide ? fact('ŞUT DENEMESİ', `${shotsA}–${shotsB}`, more) : ''}
        ${fact('LİDERLİK DEĞ.', leadChanges(flow), 'Öndeki takım değişti')}
      </div>`;
  };

  const duration = Math.max(1, ...game.events.map((e) => e.time ?? 0)) * 1.02;

  mount(main, html`
    ${header()}
    ${scoreboard()}
    <div class="match-body">
      <div class="content">
        <section class="sec-story section" aria-labelledby="h-story">
          <h2 class="h2" id="h-story">Maçın hikâyesi</h2>
          <p class="story-text">${rich(story(game))}</p>
          ${flow.length ? facts(true) : ''}
        </section>

        <section class="sec-flow" aria-labelledby="h-flow">
          <div class="head"><h2 class="h2" id="h-flow">Skor akışı</h2><span class="note">Fark, ${game.teams.A} açısından</span></div>
          ${flow.length
            ? html`<div class="chart-card"><div class="chart" id="flow-chart" role="img" aria-label="Skor farkı grafiği"></div></div>`
            : html`<p class="note">Video süresi olan isabet yok.</p>`}
          ${untimed ? html`<p class="note">${untimed} olayın video süresi yok: toplamlarda sayılır, skor akışında ve eşleştirmede yer almaz.</p>` : ''}
        </section>

        <div id="quarters3d" class="scene-box sec-q3d"></div>

        <div class="sec-tabs segmented" role="group" aria-label="Bölüm">
          ${TABS.map(([key, label]) => html`<button type="button" data-tab="${key}">${label}</button>`)}
        </div>

        <section class="sec-compare section" data-panel="takim" aria-labelledby="h-compare">
          <div class="head">
            <h2 class="h2" id="h-compare">Takım karşılaştırması</h2>
            <div class="team-key wide-only"><span>${dot('A')}${game.teams.A} · sol</span><span>${dot('B')}${game.teams.B} · sağ</span></div>
          </div>
          <div class="team-key phone-only"><span>${dot('A')}${game.teams.A}</span><span>${game.teams.B}${dot('B')}</span></div>
          <div class="compare-grid" id="compare"></div>
          ${flow.length ? facts(false) : ''}
        </section>

        <section class="sec-highlights section" data-panel="ozet" aria-labelledby="h-stars">
          <h2 class="h2" id="h-stars">Öne çıkanlar</h2>
          <div class="stars">
            ${highlights(game).map((card) => html`
              <article class="star">
                <div class="star-head">
                  <a href="oyuncu.html?id=${card.row.playerId}">${dot(card.row.team)}${card.row.name}</a>
                  ${card.badge ? html`<span class="badge">${card.badge}</span>` : ''}
                </div>
                <div class="star-stats">${card.stats.map((s) => html`<span><b class="${s.accent ? 'accent' : ''}">${s.value}</b><small>${s.label}</small></span>`)}</div>
                <p>${card.text}</p>
                <button type="button" data-clip="${card.clip}" data-player="${card.row.playerId}" data-whole="1">${playIcon(12)}${card.action}</button>
              </article>`)}
          </div>
        </section>

        <section class="sec-box section" data-panel="box" aria-labelledby="h-box">
          <div class="head"><h2 class="h2" id="h-box">Box score</h2>
            <span class="note"><span class="phone-only">← kaydır · başlığa dokun, sırala</span><span class="wide-only">Sütun başlığına tıkla, iki tablo birlikte sıralanır</span></span></div>
          <div id="box" class="section box-card"></div>
          <p class="note">HR hücum ribaundu · TÇ top çalma · TK top kaybı · EFF verimlilik · GmSc Game Score (yaklaşık: serbest atış ve faul kaydedilmiyor) · DD double-double · TD triple-double. Sayıya dokununca videoda izlenir.</p>
        </section>

        <section class="sec-assists section" data-panel="ikili" aria-labelledby="h-assists">
          <div class="head"><h2 class="h2" id="h-assists">Kim kime asist yaptı</h2>
            <span class="note wide-only">Satır: pası veren · sütun: sayıyı atan</span></div>
          <div id="assists"></div>
          <p class="note">Eşleşme video süresinden çıkarılır (en fazla ${MAX_GAP_SEC} sn arayla). ${assists.pairs.length + assists.unmatched} asistin ${assists.pairs.length} tanesi eşleşti.
            <span class="phone-only">Bir pasöre dokununca kime asist yaptığı açılır.</span></p>
        </section>

        <section class="sec-steals section" data-panel="ikili" aria-labelledby="h-steals">
          <h2 class="h2" id="h-steals">Kim kimden top çaldı</h2>
          <div id="steals" class="pair-grid section"></div>
          <p class="note">${steals.pairs.length + steals.unmatched} top çalmanın ${steals.pairs.length} tanesi bir top kaybıyla eşleşti (en fazla ${MAX_GAP_SEC} sn arayla). Kaptıran sütunu top kayıplarının tamamıdır.</p>
        </section>
      </div>

      <aside class="side-col" aria-label="Video ve anlar">
        <section class="sec-video" id="video">
          <div class="player"></div>
          <p class="video-hint">Grafikte, listede ya da tabloda bir ana dokun: video o saniyeye atlar.</p>
        </section>

        <div class="sec-moments">
          ${moments.length ? html`<span class="eyebrow wide-only">ANAHTAR ANLAR</span>` : ''}
          ${moments.map((m) => html`
            <button type="button" class="moment ${m.kind}" data-seek="${m.time}" data-title="${m.title}">
              <span class="n">${m.number}</span><span class="t">${m.title}</span>${playIcon()}
            </button>`)}
        </div>

        ${quarters(game).length
          ? html`<section class="sec-filter" aria-label="Çeyrek filtresi">
              <span class="eyebrow"><span class="phone-only">AŞAĞIDAKİ SAYILAR</span><span class="wide-only">ÇEYREK FİLTRESİ · SOLDAKİ SAYILAR</span></span>
              <div class="chips" role="group" aria-label="Çeyrek seç">
                <button type="button" class="chip" data-quarter="" aria-pressed="true">Tümü</button>
                ${quarters(game).map((q) => html`<button type="button" class="chip" data-quarter="${q}" aria-pressed="false">${quarterName(q)}</button>`)}
              </div>
            </section>`
          : ''}
      </aside>
    </div>`);

  // --- Video ---

  const videoSection = document.getElementById('video');
  const video = createVideo(videoSection.querySelector('.player'), {
    videoId: game.videoId,
    markers: moments.map((m) => ({ time: m.time, label: m.title })),
    duration,
  });

  // Telefonda oynatıcı üste yapışınca küçülür.
  const sentinel = document.createElement('div');
  sentinel.className = 'sentinel';
  videoSection.before(sentinel);
  new IntersectionObserver(([entry]) => {
    videoSection.classList.toggle('stuck', !entry.isIntersecting && entry.boundingClientRect.top < 0);
  }).observe(sentinel);

  const inPeriod = (e) => state.quarter === null || e.quarter === state.quarter;

  function clipTitle(playerId, kind) {
    return `${model.nameOf(playerId)} · ${CLIP_TYPES[kind].label}`;
  }

  function playPlayer(playerId, kind, events) {
    video.playClips(clipEvents(events, playerId, kind).map((e) => e.time), clipTitle(playerId, kind));
  }

  // --- Çeyreğe göre değişen bölümler ---

  function compareRows() {
    const summary = teamSummary(game, game.events.filter(inPeriod));
    const { A, B } = summary;
    const row = (label, read, { format = (v) => num(v), small, low, wide, neutral } = {}) => {
      const [a, b] = [read(A), read(B)];
      const [aw, bw] = neutral ? [false, false] : judge(a, b, low);
      const side = (value, sum, won, lost) => ({ value, text: format(value), small: small?.(sum), win: won, lose: neutral || lost });
      return compareRow({ label, left: side(a, A, aw, bw), right: side(b, B, bw, aw), wideOnly: wide });
    };
    const one = (v) => num(v, 1);
    return [
      row('Şut yüzdesi', (s) => fgPct(s.line), { format: pct, small: (s) => `${fgm(s.line)}/${fga(s.line)}` }),
      row('eFG%', (s) => efgPct(s.line), { format: pct }),
      row('2’lik', (s) => fg2Pct(s.line), { format: pct, small: (s) => `${s.line.fg2m}/${s.line.fg2a}`, wide: true }),
      row('3’lük', (s) => fg3Pct(s.line), { format: pct, small: (s) => `${s.line.fg3m}/${s.line.fg3a}`, wide: true }),
      row('Ribaund', (s) => reb(s.line)),
      row('Hücum ribaundu', (s) => s.line.orb),
      row('Savunma ribaundu', (s) => s.line.drb),
      row('Asist', (s) => s.line.ast),
      row('Top çalma', (s) => s.line.stl),
      row('Top kaybı · az olan iyi', (s) => s.line.tov, { low: true }),
      row('Blok', (s) => s.line.blk),
      row('Hücum verimliliği', (s) => s.offRating, { format: one }),
      row('Hücum ribaundu oranı', (s) => s.orbRate, { format: pct }),
      row('Top kaybı oranı', (s) => s.tovRate, { format: pct, low: true }),
      row('Asistli basket oranı', (s) => s.astRate, { format: pct }),
      row(`Pozisyon (tahmini) · ort. ${num(summary.possessions, summary.possessions % 1 ? 1 : 0)}`, (s) => s.ownPossessions, { neutral: true }),
    ];
  }

  function renderBox() {
    const rows = playerLines(game, game.events.filter(inPeriod));
    mount(document.getElementById('box'), TEAMS.map((team) => {
      const teamScore = score(game, game.events.filter(inPeriod))[team];
      return html`
        <div class="box-head">${teamTag(game, team)}<span>${teamScore} sayı${state.quarter === null && win === team ? ' · kazandı' : ''}</span></div>
        <div class="box-scroll">
          ${boxTable({
            rows: rows.filter((r) => r.team === team),
            sortKey: state.sortKey,
            sortDir: state.sortDir,
            showBadges: state.quarter === null,
            label: `${game.teams[team]} box score`,
          })}
        </div>`;
    }));
  }

  function renderPairs() {
    const rows = playerLines(game, game.events.filter(inPeriod));
    const of = (team) => rows.filter((r) => r.team === team);
    const assisted = groupPairs(assists.pairs.filter((p) => inPeriod(p.source)));
    const stolen = groupPairs(steals.pairs.filter((p) => inPeriod(p.source)));
    mount(document.getElementById('assists'), html`
      <div class="section phone-only">
        ${TEAMS.map((team) => assistList({ game, team, rows: of(team), groups: assisted, open: state.open }))}
      </div>
      <div class="pair-grid wide-only">
        ${TEAMS.map((team) => assistMatrix({ game, team, rows: of(team), groups: assisted }))}
      </div>`);
    mount(document.getElementById('steals'), TEAMS.map((team) =>
      stealCard({ game, team, rows: of(team), opponents: of(team === 'A' ? 'B' : 'A'), groups: stolen })));
  }

  function renderPeriod() {
    mount(document.getElementById('compare'), compareRows());
    renderBox();
    renderPairs();
  }

  // --- Grafik ---

  function nearest(x) {
    return flow.reduce((best, p) => (Math.abs(axis.x(p) - x) < Math.abs(axis.x(best) - x) ? p : best), flow[0]);
  }

  function describe(p) {
    return `${game.teams.A} ${p.a} – ${p.b} ${game.teams.B}<br>${p.quarter ? `${quarterName(p.quarter)} · ` : ''}${clock(p.time)} · ${model.nameOf(p.playerId)} +${p.value}`;
  }

  function renderChart() {
    const element = document.getElementById('flow-chart');
    if (!element) return;
    const escape = (text) => html`${text}`.toString();
    const chart = drawChart(element, scoreFlowOption({
      teams: game.teams,
      flow,
      axis,
      moments,
      compact: !isWide(),
      describe: (x) => {
        const p = nearest(x);
        const [first, second] = describe(p).split('<br>');
        return `${escape(first)}<br>${escape(second)}`;
      },
    }));
    chart.getZr().off('click');
    chart.getZr().on('click', (event) => {
      const point = [event.offsetX, event.offsetY];
      if (!chart.containPixel('grid', point)) return;
      const p = nearest(chart.convertFromPixel({ gridIndex: 0 }, point)[0]);
      video.seek(p.time, `${model.nameOf(p.playerId)} · ${p.a}-${p.b}`);
    });
  }

  // --- Olaylar ---

  main.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    const data = target.dataset;

    if (data.tab) {
      setParams({ sekme: data.tab });
      showTab(data.tab);
    } else if (data.quarter !== undefined) {
      state.quarter = data.quarter === '' ? null : Number(data.quarter);
      for (const chip of main.querySelectorAll('[data-quarter]')) chip.setAttribute('aria-pressed', chip === target);
      renderPeriod();
    } else if (data.sort) {
      const column = COLUMNS.find((c) => c.key === data.sort);
      if (state.sortKey === data.sort) state.sortDir = -state.sortDir;
      else Object.assign(state, { sortKey: data.sort, sortDir: column.lowFirst ? 1 : -1 });
      renderBox();
    } else if (data.seek) {
      video.seek(Number(data.seek), data.title);
    } else if (data.clip) {
      const events = data.whole ? game.events : game.events.filter(inPeriod);
      playPlayer(Number(data.player), data.clip, events);
    } else if (data.open) {
      const id = Number(data.open);
      if (!state.open.delete(id)) state.open.add(id);
      renderPairs();
    } else if (data.pair) {
      const pairs = assistPairs.get(data.pair).filter((p) => inPeriod(p.source));
      const [from, to] = data.pair.split(':').map(Number);
      video.playClips(pairs.map((p) => p.target.time), `${model.nameOf(from)} → ${model.nameOf(to)}`);
    } else if (data.from || data.to) {
      pickSteal(target);
    }
  });

  function pickSteal(button) {
    const block = button.closest('.pair-block');
    const grid = block.querySelector('.steal-grid');
    const { from, to } = button.dataset;
    const already = button.classList.contains('picked');
    for (const el of grid.querySelectorAll('.on, .picked')) el.classList.remove('on', 'picked');
    const detail = block.querySelector('.steal-detail');
    grid.classList.toggle('picking', !already);
    if (already) {
      detail.textContent = 'Bir oyuncuya dokun: eşleşmeleri görünür.';
      return;
    }
    button.classList.add('on', 'picked');
    const id = Number(from ?? to);
    const parts = [];
    for (const line of grid.querySelectorAll(from ? `line[data-from="${from}"]` : `line[data-to="${to}"]`)) {
      line.classList.add('on');
      const other = Number(from ? line.dataset.to : line.dataset.from);
      grid.querySelector(from ? `[data-to="${other}"].bar-row` : `[data-from="${other}"].bar-row`).classList.add('on');
      const key = from ? pairKey(id, other) : pairKey(other, id);
      const count = stealPairs.get(key).filter((p) => inPeriod(p.source)).length;
      parts.push(`${model.nameOf(other)} ${count}`);
    }
    detail.textContent = from
      ? `${model.nameOf(id)} şunlardan çaldı: ${parts.join(', ') || 'eşleşme yok'}`
      : `${model.nameOf(id)} şunlara kaptırdı: ${parts.join(', ') || 'eşleşme yok'}`;
  }

  document.getElementById('game-select')?.addEventListener('change', (event) => {
    location.search = `?id=${event.target.value}`;
  });

  function showTab(tab) {
    for (const b of main.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    for (const panel of main.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== tab;
    // Yıldızlar bütün maçı gösterir; çeyrek filtresi yalnızca süzdüğü sekmelerde durur.
    const filter = main.querySelector('.sec-filter');
    if (filter) filter.hidden = tab === 'ozet';
  }

  scene3d('startBars3d', document.getElementById('quarters3d'), 'Çeyrek skorları, üç boyutlu sütunlar')(
    quarterScores(game).map((q) => ({
      label: quarterName(q.quarter),
      bars: TEAMS.map((team) => ({ value: q[team], text: String(q[team]), team })),
    })));

  renderPeriod();
  renderChart();
  showTab(TABS.some(([key]) => key === query.get('sekme')) ? query.get('sekme') : 'ozet');
  onLayoutChange(renderChart);
  if (query.has('id')) setParams({ id: game.id });

  // --- Başka sayfadan gelen "videoda izle" bağlantısı ---

  const playerId = Number(query.get('oyuncu'));
  const kind = query.get('tur');
  if (playerId && CLIP_TYPES[kind]) {
    video.prepare(clipEvents(game.events, playerId, kind).map((e) => e.time), clipTitle(playerId, kind));
    videoSection.scrollIntoView();
  } else if (location.hash === '#video') {
    videoSection.scrollIntoView();
  }
});
