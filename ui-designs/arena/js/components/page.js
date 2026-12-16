// Her sayfanın ortak başlangıcı: üst menü, sonraki maç şeridi, veri yükleme, hata durumu.

import { loadModel } from '../data.js';
import { startTime } from '../format.js';
import { startFlipClock } from './countdown.js';
import { html, mount } from '../html.js';
import { nextPlanned } from '../stats/teams.js';

/** icon: telefondaki alt sekme çubuğunda görünür (24×24, çizgi). */
const LINKS = [
  { id: 'genel', href: 'index.html', short: 'Ana sayfa', long: 'Ana sayfa', icon: html`<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>` },
  { id: 'mac', href: 'maclar.html', short: 'Maç', long: 'Maçlar', icon: html`<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.5 3.5 3.5 9.3 0 12.8M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.8"/>` },
  { id: 'oyuncu', href: 'oyuncu.html', short: 'Oyuncu', long: 'Oyuncular', icon: html`<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>` },
  { id: 'istatistik', href: 'istatistik.html', short: 'İstatistik', long: 'İstatistik', icon: html`<path d="M5 21V10M12 21V3M19 21v-7"/>` },
  { id: 'karsilastir', href: 'karsilastir.html', short: 'Kıyasla', long: 'Karşılaştır', icon: html`<path d="M7 4L3 8l4 4M3 8h13M17 12l4 4-4 4M21 16H8"/>` },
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
          (l) => html`<a href="${l.href}" ${l.id === page || (home && l.id === 'genel') ? html`aria-current="page"` : ''}>
            <svg class="phone-only" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${l.icon}</svg>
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

/** Arena temasında 3B sahne modülünü yükler ve use(modül) çağırır; açılamazsa sayfa sahnesiz kalır. */
function with3d(use) {
  if (document.documentElement.dataset.theme !== 'arena') return;
  import('./scene3d.js').then(use).catch((error) => console.warn('3B sahne açılamadı.', error));
}

/**
 * Bir 3B sahne kurar (kind: scene3d.js'teki 'startPodium3d' | 'startBars3d') ve veriyi alan fonksiyonu döndürür.
 * Arena dışındaki temalarda hiçbir şey çizilmez; modül yüklenene kadar gelen son veri saklanır.
 */
export function scene3d(kind, element, aria) {
  let set = null;
  let last = null;
  with3d((module) => {
    set = module[kind](element, aria);
    if (last) set(last);
  });
  return (data) => {
    last = data;
    set?.(data);
  };
}

/** render(model, main) veri yüklenince çağrılır. */
export async function startPage(page, render) {
  const headerEl = document.getElementById('site-header');
  const main = document.getElementById('main');
  headerEl.className = page === 'giris' ? 'site-header home' : 'site-header';
  let summary = '';
  const drawHeader = () => mount(headerEl, header(page, summary));
  drawHeader();
  with3d((module) => module.startBackdrop());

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
    // Açılış canlandırması bir kez oynar; sonraki yeniden çizimlerde (filtre, seçim) tekrarlanmaz.
    main.classList.add('enter');
    setTimeout(() => main.classList.remove('enter'), 1200);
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
