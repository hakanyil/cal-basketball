// Takvim yaprağı gibi dönen geri sayım (gün, saat, dakika, saniye). Hesap format.js timeLeft'te.

import { timeLeft } from '../format.js';
import { html, mount } from '../html.js';

const UNITS = [['days', 'GÜN'], ['hours', 'SAAT'], ['minutes', 'DK'], ['seconds', 'SN']];

const pad = (n) => String(n).padStart(2, '0');
const label = (left) => `${left.days} gün ${left.hours} saat ${left.minutes} dakika kaldı`;

/** Her rakam bir yaprak: üst ve alt yarı ayrı çizilir, değişince üst yarı aşağı katlanır. */
const leaf = (digit) => html`
  <span class="leaf" data-digit="${digit}">
    <span class="half top"><span>${digit}</span></span>
    <span class="half bottom"><span>${digit}</span></span>
  </span>`;

function clock(left) {
  return html`
    <span class="flip-clock" role="timer" aria-label="${label(left)}">
      ${UNITS.map(([key, name]) => html`
        <span class="unit" data-unit="${key}">
          <span class="leaves">${[...pad(left[key])].map(leaf)}</span>
          <small>${name}</small>
        </span>`)}
    </span>`;
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function flip(el, next) {
  const prev = el.dataset.digit;
  el.dataset.digit = next;
  const [top, bottom] = el.querySelectorAll(':scope > .half > span');
  top.textContent = next;
  if (reducedMotion()) {
    bottom.textContent = next;
    return;
  }
  // Alt yarı, katlanan yaprak üstünü kapatana kadar eski rakamı gösterir.
  bottom.textContent = prev;
  const flapTop = document.createElement('span');
  flapTop.className = 'half top flap';
  flapTop.innerHTML = `<span>${prev}</span>`;
  const flapBottom = document.createElement('span');
  flapBottom.className = 'half bottom flap';
  flapBottom.innerHTML = `<span>${next}</span>`;
  flapBottom.addEventListener('animationend', () => {
    bottom.textContent = next;
    flapTop.remove();
    flapBottom.remove();
  });
  el.append(flapTop, flapBottom);
}

/** root içine sayacı çizer ve saniyede bir günceller; süre bitince onEnd çağrılır. */
export function startFlipClock(root, iso, onEnd) {
  let left = timeLeft(iso);
  if (!left) {
    onEnd();
    return;
  }
  mount(root, clock(left));
  const timer = setInterval(() => {
    left = timeLeft(iso);
    if (!left) {
      clearInterval(timer);
      onEnd();
      return;
    }
    root.querySelector('.flip-clock').setAttribute('aria-label', label(left));
    for (const [key] of UNITS) {
      const text = pad(left[key]);
      const leaves = root.querySelectorAll(`[data-unit="${key}"] .leaf`);
      // Gün 99'dan 100'e geçerse yaprak sayısı değişir: o birim yeniden çizilir.
      if (leaves.length !== text.length) {
        mount(root.querySelector(`[data-unit="${key}"] .leaves`), [...text].map(leaf));
        continue;
      }
      [...text].forEach((digit, i) => {
        if (leaves[i].dataset.digit !== digit) flip(leaves[i], digit);
      });
    }
  }, 1000);
}
