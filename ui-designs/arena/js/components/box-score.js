// Takım box score tablosu. İki tablo aynı sıralamayı paylaşır.

import { num, pct } from '../format.js';
import { html } from '../html.js';
import {
  doubleDigits, efficiency, efgPct, fga, fgm, fgPct, gameScore, percent, pts, reb, sumLines,
} from '../stats/metrics.js';

const made = (m, a) => `${m}/${a}`;

export const COLUMNS = [
  { key: 'pts', head: 'SAY', value: pts, clip: 'pts', strong: true },
  { key: 'reb', head: 'RİB', value: reb, clip: 'reb' },
  { key: 'orb', head: 'HR', value: (l) => l.orb, clip: 'orb' },
  { key: 'ast', head: 'AST', value: (l) => l.ast, clip: 'ast' },
  { key: 'stl', head: 'TÇ', value: (l) => l.stl, clip: 'stl' },
  { key: 'blk', head: 'BLK', value: (l) => l.blk, clip: 'blk' },
  { key: 'tov', head: 'TK', value: (l) => l.tov, clip: 'tov', lowFirst: true },
  { key: 'fgm', head: 'ŞUT', value: fgm, text: (l) => made(fgm(l), fga(l)), clip: 'shots' },
  { key: 'fg', head: 'FG%', value: fgPct, text: (l) => num(fgPct(l), 1), wideOnly: true },
  { key: 'fg2', head: '2’LİK', value: (l) => l.fg2m, text: (l) => made(l.fg2m, l.fg2a), clip: 'fg2' },
  { key: 'fg3', head: '3’LÜK', value: (l) => l.fg3m, text: (l) => made(l.fg3m, l.fg3a), clip: 'fg3' },
  { key: 'efg', head: 'eFG%', value: efgPct, text: (l) => num(efgPct(l), 1) },
  { key: 'eff', head: 'EFF', value: efficiency, text: (l) => num(efficiency(l)) },
  { key: 'gs', head: 'GmSc', value: gameScore, text: (l) => num(gameScore(l), 1), noTotal: true },
  { key: 'share', head: 'PAY', value: pts, text: (l, teamPts) => pct(percent(pts(l), teamPts), 0), wideOnly: true },
];

const cellText = (column, line, teamPts) => (column.text ? column.text(line, teamPts) : String(column.value(line)));

export function boxTable({ rows, sortKey, sortDir, showBadges, label }) {
  const column = COLUMNS.find((c) => c.key === sortKey);
  const sorted = [...rows].sort((x, y) => {
    const a = column.value(x.line) ?? -Infinity;
    const b = column.value(y.line) ?? -Infinity;
    return a === b ? x.name.localeCompare(y.name, 'tr') : (a < b ? -1 : 1) * sortDir;
  });
  const total = sumLines(rows.map((r) => r.line));
  const teamPts = pts(total);
  const cls = (c) => `${c.wideOnly ? 'wide-only' : ''} ${c.strong ? 'strong' : ''}`;

  const badge = (line) => {
    const n = doubleDigits(line);
    if (!showBadges || n < 2) return '';
    return html`<span class="badge" title="${n >= 3 ? 'Triple-double' : 'Double-double'}">${n >= 3 ? 'TD' : 'DD'}</span>`;
  };

  return html`
    <table class="box" aria-label="${label}">
      <thead><tr>
        <th scope="col">OYUNCU</th>
        ${COLUMNS.map(
          (c) => html`<th scope="col" class="${cls(c)}"><button type="button" data-sort="${c.key}" aria-pressed="${c.key === sortKey}">${c.head}${c.key === sortKey ? (sortDir < 0 ? ' ↓' : ' ↑') : ''}</button></th>`,
        )}
      </tr></thead>
      <tbody>
        ${sorted.map(
          (row) => html`<tr>
            <th scope="row"><a href="oyuncu.html?id=${row.playerId}">${row.name}</a>${badge(row.line)}</th>
            ${COLUMNS.map((c) => {
              const text = cellText(c, row.line, teamPts);
              const playable = c.clip && !/^0(\/0)?$/.test(text);
              return html`<td class="${cls(c)}">${playable
                ? html`<button type="button" data-clip="${c.clip}" data-player="${row.playerId}" title="Videoda izle">${text}</button>`
                : text}</td>`;
            })}
          </tr>`,
        )}
      </tbody>
      <tfoot><tr>
        <th scope="row">Toplam</th>
        ${COLUMNS.map((c) => html`<td class="${cls(c)}">${c.noTotal ? '' : cellText(c, total, teamPts)}</td>`)}
      </tr></tfoot>
    </table>`;
}
