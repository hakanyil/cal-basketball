// Maçlar: bütün maçlar yeniden eskiye; skor, kadrolar ve maçın liderleri.

import { startPage } from '../components/page.js';
import { formatMetric, teamTag } from '../components/bits.js';
import { longDate, weekday } from '../format.js';
import { html, mount } from '../html.js';
import { leaders, score, winner } from '../stats/game.js';
import { metric } from '../stats/metrics.js';

const LEADERS = ['pts', 'ast', 'reb', 'stl', 'blk', 'eff'].map(metric);
const MAX_NAMES = 2;

function leaderItem(game, m) {
  const { value, rows } = leaders(game, m.value);
  const names = rows.slice(0, MAX_NAMES).map((r) => r.name).join(', ');
  const rest = rows.length - MAX_NAMES;
  return html`
    <div>
      <dt>${m.label}</dt>
      <dd>${rows.length ? html`<b>${formatMetric(m, value, 'tot')}</b> ${names}${rest > 0 ? ` +${rest}` : ''}` : '–'}</dd>
    </div>`;
}

function gameCard(game) {
  const total = score(game);
  const win = game.finished ? winner(game) : null;
  const side = (team) => html`
    <div class="side">
      ${teamTag(game, team)}
      <span class="big ${win && win !== team ? 'loser' : ''}">${total[team]}</span>
      <ul class="roster" aria-label="${game.teams[team]} kadrosu">
        ${game.roster.filter((r) => r.team === team).map((r) => html`<li>${r.name}</li>`)}
      </ul>
    </div>`;
  return html`
    <article class="card game">
      <h2 class="date">
        <a href="mac.html?id=${game.id}">${longDate(game.date)}</a>
        <span>${weekday(game.date)}${game.finished ? '' : html` · <b>Devam ediyor</b>`}</span>
      </h2>
      <div class="sides">${side('A')}${side('B')}</div>
      ${game.events.length ? html`<dl class="leaders" aria-label="Maçın liderleri">${LEADERS.map((m) => leaderItem(game, m))}</dl>` : ''}
    </article>`;
}

startPage('mac', (model, main) => {
  mount(main, html`
    <h1 class="title">Maçlar</h1>
    <div class="games">${[...model.games].reverse().map(gameCard)}</div>`);
});
