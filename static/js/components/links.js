// "Kim kime asist yaptı" ve "kim kimden top çaldı" görünümleri.

import { upper } from '../format.js';
import { html } from '../html.js';
import { dot, playIcon } from './bits.js';

export const pairKey = (a, b) => `${a}:${b}`;

/** (kaynak oyuncu, hedef oyuncu) -> eşleşen çiftler */
export function groupPairs(pairs) {
  const groups = new Map();
  for (const p of pairs) {
    const k = pairKey(p.source.playerId, p.target.playerId);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  }
  return groups;
}

const barRow = (name, value, max, team, attrs) => html`
  <button type="button" class="bar-row" ${attrs}>
    <span>${name}</span>
    <span class="pbar"><span class="fill fill-${team === 'A' ? 'outline' : 'white'}" style="display:block;width:${max ? (100 * value) / max : 0}%"></span></span>
    <span>${value}</span>
  </button>`;

const sortByCount = (rows, count) =>
  [...rows].sort((a, b) => count(b) - count(a) || a.name.localeCompare(b.name, 'tr'));

/** Telefon: pasör listesi, dokununca kime yaptığı açılır. */
export function assistList({ game, team, rows, groups, open }) {
  const passers = sortByCount(rows.filter((r) => r.line.ast > 0), (r) => r.line.ast);
  const max = passers[0]?.line.ast ?? 0;
  const total = rows.reduce((n, r) => n + r.line.ast, 0);
  return html`
    <div class="pair-block">
      <span class="eyebrow">${dot(team)}${upper(game.teams[team])} · ${total} ASİST</span>
      ${passers.map((p) => {
        const count = (r) => groups.get(pairKey(p.playerId, r.playerId)).length;
        const targets = sortByCount(rows.filter((r) => groups.has(pairKey(p.playerId, r.playerId))), count);
        return html`
          ${barRow(p.name, p.line.ast, max, team, html`data-open="${p.playerId}" aria-expanded="${open.has(p.playerId)}"`)}
          ${open.has(p.playerId)
            ? html`<div class="targets">
                ${targets.length
                  ? targets.map((r) => html`<button type="button" data-pair="${pairKey(p.playerId, r.playerId)}">${playIcon(10)}${r.name} ${count(r)}</button>`)
                  : html`<span class="note">Eşleşen isabet yok.</span>`}
              </div>`
            : ''}`;
      })}
    </div>`;
}

/** Bilgisayar: satır pası veren, sütun sayıyı atan. Koyuluk sayıyla artar. */
export function assistMatrix({ game, team, rows, groups }) {
  const max = Math.max(1, ...[...groups.values()].map((g) => g.length));
  const total = rows.reduce((n, r) => n + r.line.ast, 0);
  return html`
    <div class="pair-block">
      <span class="eyebrow">${dot(team)}${upper(game.teams[team])} · ${total} ASİST</span>
      <table class="mx" aria-label="${game.teams[team]} asist eşleşmeleri">
        <thead><tr>
          <th scope="col">VEREN</th>
          ${rows.map((r) => html`<th scope="col" title="${r.name}">${r.name}</th>`)}
          <th scope="col">TOP.</th>
        </tr></thead>
        <tbody>
          ${rows.map(
            (from) => html`<tr>
              <th scope="row">${from.name}</th>
              ${rows.map((to) => {
                if (from === to) return html`<td class="zero">—</td>`;
                const count = groups.get(pairKey(from.playerId, to.playerId))?.length ?? 0;
                if (!count) return html`<td class="zero">·</td>`;
                const shade = (0.12 + (0.38 * count) / max).toFixed(2);
                return html`<td><button type="button" data-pair="${pairKey(from.playerId, to.playerId)}" style="background:rgba(255,255,255,${shade})" title="${from.name} → ${to.name}: videoda izle">${count}</button></td>`;
              })}
              <td class="total">${from.line.ast}</td>
            </tr>`,
          )}
        </tbody>
      </table>
    </div>`;
}

const ROW = 24;
const GAP = 8;
const rowCenter = (i) => i * (ROW + GAP) + ROW / 2;

/** `team` çalan takım; sağ sütun rakibin top kayıpları; eşleşenler çizgiyle bağlı. */
export function stealCard({ game, team, rows, opponents, groups }) {
  const other = team === 'A' ? 'B' : 'A';
  const stealers = sortByCount(rows.filter((r) => r.line.stl > 0), (r) => r.line.stl);
  const losers = sortByCount(opponents.filter((r) => r.line.tov > 0), (r) => r.line.tov);
  const stolen = rows.reduce((n, r) => n + r.line.stl, 0);
  const lost = opponents.reduce((n, r) => n + r.line.tov, 0);
  const height = Math.max(0, Math.max(stealers.length, losers.length) * (ROW + GAP) - GAP);

  return html`
    <div class="pair-block">
      <p class="steal-head">${game.teams[team]} <b>${stolen}</b> top çaldı · ${game.teams[other]} <b>${lost}</b> kaybetti</p>
      <div class="steal-grid">
        <span class="eyebrow">ÇALAN</span><span></span><span class="eyebrow">KAPTIRAN</span>
        <div class="steal-col">
          ${stealers.map((r) => barRow(r.name, r.line.stl, stealers[0].line.stl, team, html`data-from="${r.playerId}"`))}
        </div>
        <svg class="steal-lines" viewBox="0 0 100 ${height || 1}" preserveAspectRatio="none" height="${height}" aria-hidden="true">
          ${stealers.map((s, i) =>
            losers.map((l, j) => {
              const count = groups.get(pairKey(s.playerId, l.playerId))?.length;
              return count
                ? html`<line x1="0" y1="${rowCenter(i)}" x2="100" y2="${rowCenter(j)}" stroke-width="${0.5 + count}" data-from="${s.playerId}" data-to="${l.playerId}"></line>`
                : '';
            }),
          )}
        </svg>
        <div class="steal-col">
          ${losers.map((r) => barRow(r.name, r.line.tov, losers[0].line.tov, other, html`data-to="${r.playerId}"`))}
        </div>
      </div>
      <p class="steal-detail" aria-live="polite">Bir oyuncuya dokun: eşleşmeleri görünür.</p>
    </div>`;
}
