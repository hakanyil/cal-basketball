// Oyuncu sayfası.

import { isWide, onLayoutChange, params, scene3d, setParams, startPage } from '../components/page.js';
import { dot, playIcon } from '../components/bits.js';
import { drawChart } from '../components/chart.js';
import { progressOption } from '../charts/progress.js';
import { addDays, num, pct, shortDate, upper } from '../format.js';
import { html, mount } from '../html.js';
import {
  astToRatio, efficiency, efgPct, fg2Pct, fg3Pct, fga, fgm, fgPct, gameScore, MIN_GAMES,
  percent, pointsPerShot, pts, reb, threeRate,
} from '../stats/metrics.js';
import {
  form, FORM_GAMES, groupLine, MIN_TOGETHER, personalRecords, seasonStats, teammates, winRate,
} from '../stats/season.js';

const SERIES = [
  { key: 'pts', label: 'Sayı', name: 'sayı', value: pts },
  { key: 'reb', label: 'Ribaund', name: 'ribaund', value: reb },
  { key: 'ast', label: 'Asist', name: 'asist', value: (l) => l.ast },
  { key: 'eff', label: 'EFF', name: 'EFF', value: efficiency },
];

const TABS = [['ozet', 'Özet'], ['sut', 'Şut'], ['rekor', 'Rekorlar'], ['mac', 'Maçlar']];

const tile = (label, value, note, accent) =>
  html`<div class="tile ${accent ? 'full' : ''}"><span class="k">${label}</span><span class="v">${value}</span>${note ? html`<small>${note}</small>` : ''}</div>`;

function shot(label, note, value, average) {
  return html`
    <div class="shot">
      <div><span>${label} <small>${note}</small></span><b>${pct(value)}</b></div>
      <div class="track"><div class="value" style="width:${value ?? 0}%"></div>${average === null ? '' : html`<span class="avg" style="left:${average}%" title="Grup ortalaması ${pct(average)}"></span>`}</div>
    </div>`;
}

/** Form kutuları grafiğin düğmeleridir: basılan istatistik aşağıda maç maç çizilir. */
function formSection(season) {
  const rows = form(season, SERIES);
  const enough = rows[0].recent !== null;
  const box = (r, i) => {
    if (!enough) {
      return html`<span class="v">${num(r.overall, 1)}</span><small>maç başına</small>`;
    }
    const change = num(Math.abs(r.delta), 1);
    const dir = change === num(0, 1) ? '' : r.delta > 0 ? 'up' : 'down';
    const mark = { up: '▲', down: '▼', '': '=' }[dir];
    return html`<span class="v">${num(r.recent, 1)}</span><small class="${dir}">${mark} ${change}</small><small>genel ${num(r.overall, 1)}</small>`;
  };
  return html`
    <section class="section form" aria-labelledby="h-form">
      <div class="head">
        <h2 class="h2" id="h-form">Form</h2>
        <span class="note">${enough ? `son ${FORM_GAMES} maç · genel ortalamaya göre` : `son ${FORM_GAMES} maç kıyası ${FORM_GAMES + 1}. maçtan sonra`}</span>
      </div>
      <div class="form-grid" role="group" aria-label="Grafikte gösterilen istatistik">
        ${rows.map((r, i) => html`<button type="button" class="tile form-tile" data-series="${SERIES[i].key}" aria-pressed="false"><span class="k">${upper(SERIES[i].label)}</span>${box(r, i)}</button>`)}
      </div>
      <div class="chart" id="progress-chart" role="img" aria-label="Maç maç gelişim grafiği"></div>
      <p class="note">Her maç bir nokta. ${enough ? `Turuncu: son ${FORM_GAMES} maç ve ortalaması. ` : ''}Kesik çizgi genel ortalama, ${MIN_GAMES} maçtan sonra görünür.</p>
    </section>`;
}

function mateTable(season) {
  const mates = teammates(season);
  if (!mates.length) return html`<p class="note">Henüz kimseyle aynı takımda ${MIN_TOGETHER} maç oynamadı.</p>`;
  return html`
    <div class="table-card mates">
      <table class="table">
        <thead><tr><th scope="col">OYUNCU</th><th scope="col" class="harmony">UYUM</th><th scope="col">MAÇ</th><th scope="col">G–M</th><th scope="col" class="wide-only">%</th><th scope="col">FARK</th><th scope="col">ASİST</th></tr></thead>
        <tbody>${mates.map((m) => {
          const margin = m.margin / m.played;
          return html`
          <tr class="${winRate(m) < 50 ? 'below' : ''}">
            <th scope="row"><a href="oyuncu.html?id=${m.id}">${m.name}</a></th>
            <td class="harmony"><b>${pct(m.harmony, 0)}</b></td>
            <td>${m.played}</td><td>${m.wins}–${m.losses}</td><td class="wide-only"><b>${num(winRate(m))}</b></td>
            <td>${margin > 0 ? '+' : ''}${num(margin, 1)}</td><td>${m.given} / ${m.received}</td>
          </tr>`;
        })}
        </tbody>
      </table>
    </div>
    <p class="note">FARK: birlikteyken takımın maç başı skor farkı. ASİST: ${season.name} verdi / aldı (video süresinden eşleştirilir).
      UYUM: %40 galibiyet, %35 skor farkı (±20 sayı tavan), %25 karşılıklı asist (maç başı 3 tavan). 2–3 maçlık ikililerde değer oynaktır.</p>`;
}

function view(season, seasons) {
  const line = season.line;
  const group = groupLine(seasons);
  const perGame = (value) => num(value / season.played, 1);
  const lastGame = season.games.at(-1).game;
  const share = (label, own, team) => tile(label, pct(percent(own, team), 0), `${own} / ${team}`, team > 0 && own === team);

  const clipLink = (record) =>
    record.clip && record.value > 0 && record.entry.game.videoId
      ? html`<a class="play" href="mac.html?id=${record.entry.game.id}&oyuncu=${season.id}&tur=${record.clip}" aria-label="Videoda izle: ${record.value} ${record.label}">${playIcon(12)}</a>`
      : '';

  return html`
        <section class="section">
          <div class="identity">
            <h1 class="name">${season.name}</h1>
            <p class="meta">
              <span>${season.played} maç</span>
              <span>${season.wins}G ${season.losses}M · galibiyet ${pct(winRate(season), 0)}</span>
              <span>son takım ${dot(season.lastTeam)}${lastGame.teams[season.lastTeam]}</span>
            </p>
          </div>
          <div class="headline">
            <div><span class="eyebrow">SAYI</span><b class="big">${perGame(pts(line))}</b></div>
            <div><span class="eyebrow">RİBAUND</span><b class="big">${perGame(reb(line))}</b></div>
            <div><span class="eyebrow">ASİST</span><b class="big">${perGame(line.ast)}</b></div>
          </div>
          <span class="note">Maç başına ortalama</span>
        </section>

        <div class="segmented tabs" role="group" aria-label="Bölüm">
          ${TABS.map(([key, label]) => html`<button type="button" data-tab="${key}">${label}</button>`)}
        </div>

      <div class="panel two" data-panel="ozet">
        <section class="section" aria-label="Ortalamalar">
          <div class="grid-3">
            ${tile('TOP ÇALMA', perGame(line.stl))}
            ${tile('BLOK', perGame(line.blk))}
            ${tile('TOP KAYBI', perGame(line.tov))}
            ${tile('EFF', perGame(efficiency(line)))}
            ${tile('GAME SCORE', perGame(gameScore(line)))}
            ${tile('AST / TK', num(astToRatio(line), 2))}
            ${tile('HÜC. RİB.', perGame(line.orb))}
            ${tile('SAV. RİB.', perGame(line.drb))}
            ${tile('SAYI / ŞUT', num(pointsPerShot(line), 2))}
            ${tile('3’LÜK ORANI', pct(threeRate(line), 0))}
            ${tile('DOUBLE-DBL', season.doubles)}
            ${tile('TRIPLE-DBL', season.triples)}
          </div>
        </section>

        ${formSection(season)}
      </div>

      <div class="panel two" data-panel="sut">
        <section class="section" aria-labelledby="h-shots">
          <div class="head"><h2 class="h2" id="h-shots">Şut yüzdeleri</h2><span class="avg-key"><i></i>grup ortalaması</span></div>
          ${shot('2’lik', `${line.fg2m}/${line.fg2a}`, fg2Pct(line), fg2Pct(group))}
          ${shot('3’lük', `${line.fg3m}/${line.fg3a}`, fg3Pct(line), fg3Pct(group))}
          ${shot('Toplam', `${fgm(line)}/${fga(line)}`, fgPct(line), fgPct(group))}
          ${shot('eFG%', 'üçlük 1,5 sayılır', efgPct(line), efgPct(group))}
        </section>

        <section class="section" aria-labelledby="h-share">
          <h2 class="h2" id="h-share">Takım içi pay</h2>
          <div class="grid-2 shares">
            ${share('SAYILAR', pts(line), pts(season.teamLine))}
            ${share('ŞUTLAR', fga(line), fga(season.teamLine))}
            ${share('ASİSTLER', line.ast, season.teamLine.ast)}
            ${share('ÜÇLÜKLER', line.fg3m, season.teamLine.fg3m)}
          </div>
        </section>
      </div>

      <div class="panel two" data-panel="rekor">
        <section aria-labelledby="h-records">
          <h2 class="h2" id="h-records">Kişisel rekorlar</h2>
          ${personalRecords(season, seasons).map((r) => html`
            <div class="record">
              <b class="big">${num(r.value, r.decimals ?? 0)}</b>
              <div>
                <span class="what">${r.label}${r.isGroupRecord ? html`<span class="badge">GRUP REKORU</span>` : ''}</span>
                <span class="when">${shortDate(r.entry.game.date)} · ${r.note ? r.note(r.entry.line) : r.entry.game.teams[r.entry.team]}</span>
              </div>
              ${clipLink(r)}
            </div>`)}
        </section>

        <section class="section" aria-labelledby="h-mates">
          <div>
            <h2 class="h2" id="h-mates">Takım arkadaşları</h2>
            <span class="note">Aynı takımda en az ${MIN_TOGETHER} maç</span>
          </div>
          ${mateTable(season)}
        </section>
      </div>

      <div class="panel" data-panel="mac">
        <section class="section games" aria-labelledby="h-games">
          <h2 class="h2" id="h-games">Maçları</h2>
          <table class="table">
            <thead><tr><th scope="col">MAÇ</th><th scope="col">SAY</th><th scope="col">RİB</th><th scope="col">AST</th><th scope="col">EFF</th><th scope="col"><span hidden>Video</span></th></tr></thead>
            <tbody>${[...season.games].reverse().map((g) => {
              const own = g.score[g.team];
              const other = g.score[g.team === 'A' ? 'B' : 'A'];
              const mark = { W: 'G', L: 'M', D: 'B' }[g.result];
              return html`<tr>
                <th scope="row"><a class="when" href="mac.html?id=${g.game.id}"><span>${shortDate(g.game.date)}</span><small>${dot(g.team)}${mark} ${own}-${other}</small></a></th>
                <td><b>${pts(g.line)}</b></td><td>${reb(g.line)}</td><td>${g.line.ast}</td><td>${efficiency(g.line)}</td>
                <td>${g.game.videoId ? html`<a class="watch" href="mac.html?id=${g.game.id}&oyuncu=${season.id}&tur=best">${playIcon(10)}İzle</a>` : ''}</td>
              </tr>`;
            })}</tbody>
          </table>
        </section>
      </div>`;
}

startPage('oyuncu', (model, main) => {
  const seasons = seasonStats(model);
  if (!seasons.length) {
    mount(main, html`<p class="empty">Henüz biten maç yok.</p>`);
    return;
  }
  let season = seasons.find((s) => s.id === Number(params().get('id'))) ?? seasons[0];
  let series = SERIES[0];
  let tab = TABS.some(([key]) => key === params().get('sekme')) ? params().get('sekme') : 'ozet';

  mount(main, html`
    <div class="chips rail" role="group" aria-label="Oyuncu seç">
      ${seasons.map((s) => html`<button type="button" class="chip" data-player="${s.id}">${dot(s.lastTeam)}${s.name}</button>`)}
    </div>
    <div id="hero3d" class="scene-box"></div>
    <div id="player-view" class="stack"></div>`);
  const showHero = scene3d('startPodium3d', document.getElementById('hero3d'), 'Oyuncu kaidede, üç boyutlu');

  const target = document.getElementById('player-view');
  const rail = main.querySelector('.rail');

  function showTab() {
    for (const b of target.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    for (const panel of target.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== tab;
  }

  function renderChart() {
    for (const chip of target.querySelectorAll('[data-series]')) chip.setAttribute('aria-pressed', chip.dataset.series === series.key);
    const entries = season.games.map((g) => ({ label: shortDate(g.game.date), value: series.value(g.line) }));
    const last = model.finishedGames.at(-1).date;
    // Az maçta grafik boş görünmesin diye sonraki haftalar için yer ayrılır.
    const slots = isWide() ? 6 : 4;
    const future = Array.from({ length: Math.max(0, slots - entries.length) }, (_, i) => shortDate(addDays(last, 7 * (i + 1))));
    const { overall, recent } = form(season, [series])[0];
    const average = entries.length >= MIN_GAMES ? overall : null;
    drawChart(document.getElementById('progress-chart'),
      progressOption({ entries, future, average, recent, recentCount: FORM_GAMES, decimals: 0, name: series.name }));
  }

  function render() {
    document.title = `${season.name} — CAL Basketball`;
    for (const chip of rail.children) chip.setAttribute('aria-pressed', Number(chip.dataset.player) === season.id);
    mount(target, view(season, seasons));
    const line = season.line;
    const stat = (name, total) => ({ name, value: num(total / season.played, 1), height: 0.6 + 2.4 * Math.min(1, total / season.played / 20) });
    const main3d = stat('Sayı', pts(line));
    showHero([stat('Ribaund', reb(line)), { ...main3d, name: season.name, value: `${main3d.value} sayı`, team: season.lastTeam, accent: true }, stat('Asist', line.ast)]);
    showTab();
    renderChart();
  }

  rail.addEventListener('click', (event) => {
    const id = event.target.closest('[data-player]')?.dataset.player;
    if (!id) return;
    season = seasons.find((s) => s.id === Number(id));
    setParams({ id: season.id });
    render();
  });

  target.addEventListener('click', (event) => {
    const picked = event.target.closest('[data-tab]')?.dataset.tab;
    if (picked) {
      tab = picked;
      setParams({ sekme: tab });
      showTab();
      return;
    }
    const key = event.target.closest('[data-series]')?.dataset.series;
    if (!key) return;
    series = SERIES.find((s) => s.key === key);
    renderChart();
  });

  render();
  rail.querySelector('[aria-pressed="true"]').scrollIntoView({ inline: 'center', block: 'nearest' });
  onLayoutChange(renderChart);
});
