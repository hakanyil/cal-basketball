// Giriş: son maçın skoru ve sahada hareket eden kadro.

import { startPage } from '../components/page.js';
import { playIcon } from '../components/bits.js';
import { COURT } from '../components/court.js';
import { longDate, upper, weekday } from '../format.js';
import { html, mount } from '../html.js';
import { score } from '../stats/game.js';
import { difference, summary } from '../stats/story.js';
import { renderOverview } from './genel.js';

/** Canlandırmada takım başına beş hareket yolu var; fazla oyuncu sahada gösterilmez. */
const PER_TEAM = 5;

/** prefix 'l': yatay saha, 'p': dikey saha (court-paths.css). */
function court(game, prefix) {
  const portrait = prefix === 'p';
  const size = portrait ? { r: 13, stroke: 3.5, font: 21, y: -22 } : { r: 11, stroke: 2.5, font: 15, y: -18 };
  const player = (row, path) => {
    const black = row.team === 'A';
    return html`
      <g class="pl" style="animation-name:${prefix}-${path}">
        <circle r="${size.r}" fill="${black ? '#111' : '#fff'}" style="stroke:var(--ring)" stroke-width="${size.stroke}"></circle>
        <text y="${size.y}" text-anchor="middle" font-size="${size.font}" fill="currentColor" font-weight="${black ? 600 : 500}">${row.name}</text>
      </g>`;
  };
  const team = (code, path) =>
    game.roster.filter((r) => r.team === code).slice(0, PER_TEAM).map((row, i) => player(row, `${path}${i}`));

  return html`
    <svg class="${portrait ? 'portrait' : 'landscape'}" viewBox="${portrait ? '0 0 500 940' : '0 0 940 500'}" role="img"
         aria-label="Basketbol sahasında son maçın kadrosunun hareket ettiği canlandırma: ${game.teams.A} takımı içi boş halkalar, ${game.teams.B} takımı dolu beyaz noktalar.">
      <g class="court-lines">${portrait ? html`<g transform="matrix(0,-1,-1,0,500,940)">${COURT}</g>` : COURT}</g>
      <g>
        ${team('A', 's')}
        ${team('B', 'w')}
        <g class="ball" style="animation-name:${prefix}-ball">
          <circle r="${portrait ? 14.9 : 12.6}" style="fill:var(--accent)" opacity="0.25"></circle>
          <circle r="${portrait ? 7.2 : 6.1}" style="fill:var(--accent)"></circle>
        </g>
      </g>
    </svg>`;
}

startPage('giris', (model, main) => {
  const game = model.finishedGames.at(-1) ?? model.games.at(-1);
  const total = score(game);
  const href = `mac.html?id=${game.id}`;
  const diff = difference(game);

  mount(main, html`
    <section class="hero">
      <div class="hero-main">
        <img class="wordmark wide-only" src="img/logo-wordmark.png" alt="" width="224" height="140">
        <div class="hero-text">
          <span class="eyebrow">SON MAÇ · <span class="wide-only">${upper(weekday(game.date))}, </span>${upper(longDate(game.date))}</span>
          <div class="hero-row">
            <h1 class="big hero-score">${upper(game.teams.A)} ${total.A}<span class="sep"> – </span><span class="away">${total.B} ${upper(game.teams.B)}</span></h1>
            <a class="round phone-only" href="${href}" aria-label="Maçı aç">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h11M10 4.5L14.5 9 10 13.5" fill="none" stroke="currentColor" stroke-width="1.8"></path></svg>
            </a>
          </div>
          <p class="hero-summary">${summary(game).map((p) => p.text)}${diff ? [' ', diff.map((p) => p.text)] : ''}</p>
        </div>
      </div>
      <div class="hero-actions wide-only">
        <a class="button primary" href="${href}">Maçı aç →</a>
        ${game.videoId ? html`<a class="button" href="${href}#video">${playIcon()}Videoyu izle</a>` : ''}
      </div>
    </section>

    <div class="court">
      ${court(game, 'p')}
      ${court(game, 'l')}
      <div class="court-foot">
        <div class="legend">
          <span><span class="dot dot-a"></span>${game.teams.A}</span>
          <span><span class="dot dot-b"></span>${game.teams.B}</span>
          <span><span class="ball-dot"></span>Top</span>
        </div>
        <span class="wide-only">Sahada son maçın kadrosu · sürükle: sahayı çevir</span>
      </div>
    </div>
    <div id="overview" class="stack"></div>`);
  renderOverview(model, document.getElementById('overview'));

  // 3B saha ayrı yüklenir; WebGL ya da three.js açılamazsa yukarıdaki SVG çizimi kalır.
  const box = main.querySelector('.court');
  const players = ['A', 'B'].flatMap((code) => game.roster.filter((r) => r.team === code).slice(0, PER_TEAM));
  import('../components/court3d.js')
    .then((module) => {
      module.startCourt3d(box, players, box.querySelector('svg').getAttribute('aria-label'));
      box.classList.add('has-3d');
    })
    .catch((error) => console.warn('3B saha açılamadı, çizim gösteriliyor.', error));
});
