// Giriş: son maçın skoru ve sahada hareket eden kadro.

import { startPage } from '../components/page.js';
import { playIcon } from '../components/bits.js';
import { longDate, upper, weekday } from '../format.js';
import { html, mount } from '../html.js';
import { score } from '../stats/game.js';
import { difference, summary } from '../stats/story.js';

const COURT = html`
  <rect x="1" y="1" width="938" height="498" rx="2"></rect>
  <line x1="470" y1="1" x2="470" y2="499"></line>
  <circle cx="470" cy="250" r="60"></circle>
  <circle cx="470" cy="250" r="20"></circle>
  <rect x="1" y="170" width="189" height="160"></rect>
  <rect x="750" y="170" width="189" height="160"></rect>
  <circle cx="190" cy="250" r="60"></circle>
  <circle cx="750" cy="250" r="60"></circle>
  <path d="M1 30 L140 30 A237.5 237.5 0 0 1 140 470 L1 470"></path>
  <path d="M939 30 L800 30 A237.5 237.5 0 0 0 800 470 L939 470"></path>
  <path d="M52.5 210 A40 40 0 0 1 52.5 290"></path>
  <path d="M887.5 210 A40 40 0 0 0 887.5 290"></path>
  <line x1="40" y1="220" x2="40" y2="280"></line>
  <line x1="900" y1="220" x2="900" y2="280"></line>
  <circle cx="52.5" cy="250" r="7.5"></circle>
  <circle cx="887.5" cy="250" r="7.5"></circle>`;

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
        <circle r="${size.r}" fill="${black ? '#000' : '#fff'}" ${black ? html`stroke="#fff" stroke-width="${size.stroke}"` : ''}></circle>
        <text y="${size.y}" text-anchor="middle" font-size="${size.font}" fill="${black ? '#fff' : '#d4d4d4'}" font-weight="${black ? 600 : 500}">${row.name}</text>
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
          <circle r="${portrait ? 14.9 : 12.6}" fill="#e8642a" opacity="0.25"></circle>
          <circle r="${portrait ? 7.2 : 6.1}" fill="#e8642a"></circle>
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
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h11M10 4.5L14.5 9 10 13.5" fill="none" stroke="#fff" stroke-width="1.8"></path></svg>
            </a>
          </div>
          <p class="hero-summary wide-only">${summary(game).map((p) => p.text)}${diff ? [' ', diff.map((p) => p.text)] : ''}</p>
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
        <span class="wide-only">Sahada son maçın kadrosu · yukarıdan bir bölüm seç</span>
      </div>
    </div>`);
});
