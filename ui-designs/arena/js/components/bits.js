// Birkaç sayfada kullanılan küçük parçalar.

import { num, pct } from '../format.js';
import { html } from '../html.js';

export const dot = (team) => html`<span class="dot dot-${team.toLowerCase()}" aria-hidden="true"></span>`;

export const teamTag = (game, team) => html`<span class="tag tag-${team.toLowerCase()}">${game.teams[team].toLocaleUpperCase('tr-TR')}</span>`;

export const playIcon = (size = 14) =>
  html`<svg width="${size}" height="${size}" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z" style="fill:var(--accent)"></path></svg>`;

export const rich = (parts) => parts.map((p) => (p.strong ? html`<strong>${p.text}</strong>` : p.text));

/**
 * Ortadan iki yana çubuklu karşılaştırma satırı.
 * left/right: { text, small, value, win, lose }; bar: 'outline' | 'white' | 'orange'
 */
export function compareRow({ label, left, right, bars = ['outline', 'white'], wideOnly = false }) {
  const max = Math.max(Math.abs(left.value ?? 0), Math.abs(right.value ?? 0));
  const width = (side) => (max > 0 && side.value !== null ? (100 * Math.max(0, side.value)) / max : 0);
  const cls = (side) => (side.win ? 'win' : side.lose ? 'lose' : '');
  const small = (side) => (side.small ? html`<small>${side.small}</small>` : '');
  return html`
    <div class="compare-row ${wideOnly ? 'wide-only' : ''}">
      <div class="values">
        <span class="${cls(left)}">${left.text} ${small(left)}</span>
        <span class="label">${label}</span>
        <span class="${cls(right)} ${bars[1] === 'orange' ? 'accent' : ''}">${small(right)} ${right.text}</span>
      </div>
      <div class="bars">
        <div><div class="fill fill-${bars[0]}" style="width:${width(left)}%"></div></div>
        <div><div class="fill fill-${bars[1]}" style="width:${width(right)}%"></div></div>
      </div>
    </div>`;
}

/** İki değeri kıyaslayıp kazananı işaretler. */
export function judge(a, b, lowBetter = false) {
  if (a === null || b === null || a === b) return [false, false];
  const aWins = lowBetter ? a < b : a > b;
  return [aWins, !aWins];
}

/** Bir istatistiğin ekrandaki yazımı. mode: 'avg' | 'tot' */
export function formatMetric(m, value, mode) {
  if (m.percent) return pct(value);
  if (m.type === 'rate') return num(value, m.decimals ?? 1);
  return num(value, mode === 'avg' ? 1 : (m.decimals ?? 0));
}
