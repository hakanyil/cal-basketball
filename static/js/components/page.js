// Her sayfanın ortak başlangıcı: üst menü, sonraki maç şeridi, veri yükleme, hata durumu.

import { loadModel } from '../data.js';
import { startTime } from '../format.js';
import { startFlipClock } from './countdown.js';
import { html, mount } from '../html.js';
import { nextPlanned } from '../stats/teams.js';

const LINKS = [
  { id: 'genel', href: 'genel.html', short: 'Genel', long: 'Genel bakış' },
  { id: 'mac', href: 'maclar.html', short: 'Maç', long: 'Maçlar' },
  { id: 'oyuncu', href: 'oyuncu.html', short: 'Oyuncu', long: 'Oyuncular' },
  { id: 'istatistik', href: 'istatistik.html', short: 'İstatistik', long: 'İstatistik' },
  { id: 'karsilastir', href: 'karsilastir.html', short: 'Kıyasla', long: 'Karşılaştır' },
];

function header(page, summary) {
  const home = page === 'giris';
  return html`
    <div class="bar">
      <a class="brand" href="index.html">
        ${home
          ? html`<img class="mark wide-only" src="img/logo-mark.png" alt="CAL Basketball ana sayfa" width="46" height="46">
                 <img class="wordmark phone-only" src="img/logo-wordmark.png" alt="CAL Basketball ana sayfa" width="172" height="108">`
          : html`<img class="mark" src="img/logo-mark.png" alt="CAL Basketball ana sayfa" width="46" height="46">`}
      </a>
      ${home ? '' : html`<span class="count phone-only">${summary}</span>`}
      <nav aria-label="Bölümler">
        ${LINKS.map(
          (l) => html`<a href="${l.href}" ${l.id === page ? html`aria-current="page"` : ''}>
            <span class="phone-only">${l.short}</span><span class="wide-only">${l.long}</span></a>`,
        )}
      </nav>
    </div>`;
}

/**
 * Sonraki maç şeridi: sayfanın en üstünde, kaydırınca da yerinde kalır (body'nin ilk çocuğu,
 * position: sticky). Tıklanınca Maçlar'daki gelecek maç. Yüksekliği --next-bar-h ile bildirilir:
 * maç sayfasındaki yapışkan video onun altında durur.
 */
function showNextBar(planned) {
  const when = startTime(planned.startsAt);
  const bar = document.createElement('div');
  bar.className = 'next-bar';
  mount(bar, html`
    <a class="next-bar-in" href="maclar.html#gelecek">
      <span class="next-info">
        <span class="eyebrow">SONRAKİ MAÇ</span>
        <span class="when"><span class="weekday">${when.weekday} </span>${when.short} · ${when.time}<span class="venue"> · ${planned.venue}</span></span>
      </span>
      <span class="next-clock"></span>
    </a>`);
  document.body.prepend(bar);
  const setHeight = () => document.documentElement.style.setProperty('--next-bar-h', `${bar.offsetHeight}px`);
  startFlipClock(bar.querySelector('.next-clock'), planned.startsAt, () => {
    mount(bar.querySelector('.next-clock'), html`<b class="started">MAÇ BAŞLADI</b>`);
    setHeight();
  });
  setHeight();
  addEventListener('resize', setHeight);
}

/** render(model, main) veri yüklenince çağrılır. */
export async function startPage(page, render) {
  const headerEl = document.getElementById('site-header');
  const main = document.getElementById('main');
  headerEl.className = page === 'giris' ? 'site-header home' : 'site-header';
  let summary = '';
  const drawHeader = () => mount(headerEl, header(page, summary));
  drawHeader();

  try {
    const model = await loadModel();
    const players = new Set(model.finishedGames.flatMap((g) => g.roster.map((r) => r.playerId)));
    summary = `${model.finishedGames.length} maç · ${players.size} oyuncu`;
    drawHeader();
    const planned = nextPlanned(model);
    if (planned) showNextBar(planned);
    if (!model.games.length) {
      mount(main, html`<p class="empty">Henüz kayıtlı maç yok.</p>`);
      return;
    }
    render(model, main);
  } catch (error) {
    console.error(error);
    mount(main, html`<p class="empty" role="alert">Sayfa yüklenemedi. ${error.message}</p>`);
  }
}

export const params = () => new URLSearchParams(location.search);

export function setParams(values) {
  const next = params();
  for (const [key, value] of Object.entries(values)) next.set(key, value);
  history.replaceState(null, '', `?${next}`);
}

export const isWide = () => matchMedia('(min-width: 900px)').matches;

/** Genişlik sınırı geçilince grafikler yeniden çizilsin. */
export function onLayoutChange(callback) {
  matchMedia('(min-width: 900px)').addEventListener('change', callback);
}
