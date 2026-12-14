// Her sayfanın ortak başlangıcı: üst menü, veri yükleme, hata durumu.

import { loadModel } from '../data.js';
import { html, mount } from '../html.js';

const LINKS = [
  { id: 'genel', href: 'genel.html', short: 'Genel', long: 'Genel bakış' },
  { id: 'mac', href: 'genel.html#maclar', short: 'Maç', long: 'Maçlar' },
  { id: 'oyuncu', href: 'oyuncu.html', short: 'Oyuncu', long: 'Oyuncular' },
  { id: 'istatistik', href: 'istatistik.html', short: 'İstatistik', long: 'İstatistik' },
  { id: 'karsilastir', href: 'karsilastir.html', short: 'Kıyasla', long: 'Karşılaştır' },
];

function header(page, summary) {
  const home = page === 'giris';
  // Maç listesi genel.html#maclar adresinde; orada "Maçlar" sekmesi seçili görünür.
  const current = page === 'genel' && location.hash === '#maclar' ? 'mac' : page;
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
          (l) => html`<a href="${l.href}" ${l.id === current ? html`aria-current="page"` : ''}>
            <span class="phone-only">${l.short}</span><span class="wide-only">${l.long}</span></a>`,
        )}
      </nav>
    </div>`;
}

/** render(model, main) veri yüklenince çağrılır. */
export async function startPage(page, render) {
  const headerEl = document.getElementById('site-header');
  const main = document.getElementById('main');
  headerEl.className = page === 'giris' ? 'site-header home' : 'site-header';
  let summary = '';
  const drawHeader = () => mount(headerEl, header(page, summary));
  drawHeader();
  // Aynı sayfada yalnızca # kısmı değişince sayfa yenilenmez.
  addEventListener('hashchange', drawHeader);

  try {
    const model = await loadModel();
    const players = new Set(model.finishedGames.flatMap((g) => g.roster.map((r) => r.playerId)));
    summary = `${model.finishedGames.length} maç · ${players.size} oyuncu`;
    drawHeader();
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
