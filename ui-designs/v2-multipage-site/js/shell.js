// CAL Basketball — Ortak Çok Sayfalı Kabuk (Yapışkan sonraki maç + 5 sekme + 4 canlı 3B tema)
import { formatLongDate, formatWeekday, loadArenaModel } from './data.js';

const NAV_ITEMS = [
  { id: 'genel', href: 'index.html', label: 'Ana sayfa', short: 'Ana sayfa', icon: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
  { id: 'mac', href: 'maclar.html', label: 'Maçlar', short: 'Maçlar', icon: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18"/>' },
  { id: 'oyuncu', href: 'oyuncu.html', label: 'Oyuncular', short: 'Oyuncu', icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>' },
  { id: 'istatistik', href: 'istatistik.html', label: 'İstatistik', short: 'Sıralama', icon: '<path d="M5 21V10M12 21V3M19 21v-7"/>' },
  { id: 'karsilastir', href: 'karsilastir.html', label: 'Karşılaştır', short: 'Kıyasla', icon: '<path d="M7 4L3 8l4 4M3 8h13M17 12l4 4-4 4M21 16H8"/>' },
];

const THEME_ITEMS = [
  ['arena', 'Noir'],
  ['neon', 'Neon'],
  ['parke', 'Parke'],
  ['asfalt', 'Asfalt'],
];

const THEME_KEY = 'cal-3d-draft-theme';

export function getSavedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (THEME_ITEMS.some(([id]) => id === t)) return t;
  } catch { /* ignore */ }
  return 'arena';
}

export function applyTheme(themeId) {
  document.documentElement.dataset.theme = themeId;
  try { localStorage.setItem(THEME_KEY, themeId); } catch { /* ignore */ }
  document.querySelectorAll('[data-theme-btn]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.themeBtn === themeId);
  });
  window.dispatchEvent(new CustomEvent('cal-theme-change', { detail: themeId }));
}

function mountNextStrip(planned) {
  if (!planned) return;
  const dt = new Date(planned.startsAt);
  const iso = dt.toISOString().slice(0, 10);
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');

  const strip = document.createElement('div');
  strip.className = 'next-strip';
  strip.innerHTML = `
    <a class="next-strip-in" href="maclar.html#gelecek">
      <div class="next-strip-meta">
        <span class="next-strip-tag">SONRAKİ MAÇ</span>
        <span class="next-strip-text">
          <b>${formatWeekday(iso)}, ${formatLongDate(iso)} · ${hh}:${mm}</b>
          <span class="venue-part"> · ${planned.venue}</span>
        </span>
      </div>
      <div class="flip-mini" id="top-flip-mini">
        <span class="flip-mini-unit"><b id="tm-d">00</b><small>G</small></span>
        <span class="flip-mini-unit"><b id="tm-h">00</b><small>S</small></span>
        <span class="flip-mini-unit"><b id="tm-m">00</b><small>D</small></span>
        <span class="flip-mini-unit"><b id="tm-s">00</b><small>SN</small></span>
      </div>
    </a>`;
  document.body.prepend(strip);

  const syncH = () => document.documentElement.style.setProperty('--next-strip-h', `${strip.offsetHeight}px`);
  syncH();
  window.addEventListener('resize', syncH);

  const tick = () => {
    const diff = Math.max(0, Date.parse(planned.startsAt) - Date.now());
    if (diff === 0) {
      document.getElementById('top-flip-mini').innerHTML = '<span class="next-strip-tag">MAÇ BAŞLADI</span>';
      return;
    }
    const sec = Math.floor(diff / 1000);
    document.getElementById('tm-d').textContent = String(Math.floor(sec / 86400)).padStart(2, '0');
    document.getElementById('tm-h').textContent = String(Math.floor((sec % 86400) / 3600)).padStart(2, '0');
    document.getElementById('tm-m').textContent = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    document.getElementById('tm-s').textContent = String(sec % 60).padStart(2, '0');
  };
  tick();
  setInterval(tick, 1000);
}

function mountHeader(activePage, summaryText, source) {
  const header = document.getElementById('site-header');
  if (!header) return;
  const curTheme = document.documentElement.dataset.theme || 'arena';
  header.className = 'site-header';
  header.innerHTML = `
    <div class="header-in">
      <a class="brand-link" href="index.html">
        <img class="brand-logo-img" src="assets/img/logo-mark.png" alt="CAL Basketball">
        <span class="brand-link-txt">
          <b>CAL BASKETBALL</b>
          <small>${summaryText}</small>
        </span>
      </a>

      <nav class="main-nav" aria-label="Ana menü">
        ${NAV_ITEMS.map((item) => `
          <a href="${item.href}" ${item.id === activePage ? 'aria-current="page"' : ''}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${item.icon}</svg>
            <span>${item.label}</span>
          </a>`).join('')}
      </nav>

      <div class="header-right">
        <div class="theme-switcher" role="group" aria-label="3B Tema">
          ${THEME_ITEMS.map(([id, label]) => `
            <button type="button" class="theme-btn ${id === curTheme ? 'is-active' : ''}" data-theme-btn="${id}">${label}</button>`).join('')}
        </div>
        <span class="source-pill" title="Veri kaynağı">
          <span class="source-dot"></span>
          ${source === 'live' ? 'CANLI DB' : 'DEMO'}
        </span>
      </div>
    </div>`;

  header.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.themeBtn));
  });
}

function mountFooter() {
  if (document.querySelector('.site-footer')) return;
  const f = document.createElement('footer');
  f.className = 'site-footer';
  f.innerHTML = `
    <span>CAL Basketball · Bağımsız 3B UI/UX Taslağı (<code>draft-arena-3d</code>)</span>
    <span>Kısayollar: <b>1–4</b> Tema Değiştir · 3B sahnelerde sürükleyip 360° çevirebilirsin</span>`;
  document.body.append(f);
}

/** Cam kartlara fare takipli ince parıltı */
function bindGlassHover() {
  window.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.glass-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
}

export function getQueryParam(key) {
  return new URLSearchParams(window.location.search).get(key);
}

export function setQueryParams(obj) {
  const p = new URLSearchParams(window.location.search);
  for (const [k, v] of Object.entries(obj)) p.set(k, v);
  window.history.replaceState(null, '', `?${p.toString()}`);
}

/** Her sayfanın ortak giriş noktası */
export async function startArenaPage(pageId, renderFn) {
  applyTheme(getSavedTheme());
  bindGlassHover();

  window.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      applyTheme(THEME_ITEMS[Number(e.key) - 1][0]);
    }
  });

  mountHeader(pageId, 'Yükleniyor…', 'demo');

  const main = document.getElementById('main');
  try {
    const [model] = await Promise.all([loadArenaModel(), document.fonts.ready.catch(() => {})]);
    const summary = `${model.finishedGames.length} maç · ${model.seasons.length} oyuncu`;
    mountHeader(pageId, summary, model.source);
    if (model.planned[0]) mountNextStrip(model.planned[0]);
    renderFn(model, main);
    mountFooter();
  } catch (err) {
    console.error(err);
    main.innerHTML = `<div class="glass-card card-pad"><p>Sayfa yüklenemedi: ${err.message}</p></div>`;
  }
}
