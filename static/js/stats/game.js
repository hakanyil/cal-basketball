// Tek maçın oyuncu ve takım istatistikleri.

import { addEvent, emptyLine, fga, fgm, percent, pts, ratio, sumLines } from './metrics.js';
import { otherTeam } from './model.js';

/** Kadrodaki her oyuncu için bir satır (olayı olmayanlar dahil). */
export function playerLines(game, events = game.events) {
  const rows = new Map(game.roster.map((r) => [r.playerId, { ...r, line: emptyLine() }]));
  for (const e of events) {
    const row = rows.get(e.playerId);
    if (row) addEvent(row.line, e.type);
  }
  return [...rows.values()];
}

export function teamLines(game, events = game.events) {
  const rows = playerLines(game, events);
  const of = (team) => sumLines(rows.filter((r) => r.team === team).map((r) => r.line));
  return { A: of('A'), B: of('B') };
}

export function score(game, events = game.events) {
  const lines = teamLines(game, events);
  return { A: pts(lines.A), B: pts(lines.B) };
}

/** 'A' | 'B' | null (beraberlik) */
export function winner(game) {
  const s = score(game);
  return s.A === s.B ? null : s.A > s.B ? 'A' : 'B';
}

/** Maçta bir değerin en yükseği ve ona ulaşan oyuncular; en yüksek 0 ise kimse lider sayılmaz. */
export function leaders(game, value) {
  const rows = playerLines(game);
  const best = Math.max(0, ...rows.map((r) => value(r.line)));
  return { value: best, rows: best > 0 ? rows.filter((r) => value(r.line) === best) : [] };
}

export function result(game, team) {
  if (!game.finished) return null;
  const w = winner(game);
  return w === null ? 'D' : w === team ? 'W' : 'L';
}

/** Pozisyon tahmini iki takımın ortalamasıdır; hücum verimliliği bu ortak değeri kullanır. */
export function teamSummary(game, events = game.events) {
  const lines = teamLines(game, events);
  const own = (team) => fga(lines[team]) - lines[team].orb + lines[team].tov;
  const possessions = (own('A') + own('B')) / 2;

  const summary = (team) => {
    const line = lines[team];
    const opponent = lines[otherTeam(team)];
    return {
      line,
      ownPossessions: own(team),
      offRating: percent(pts(line), possessions),
      tovRate: percent(line.tov, fga(line) + line.tov),
      orbRate: percent(line.orb, line.orb + opponent.drb),
      astRate: ratio(100 * line.ast, fgm(line)),
    };
  };

  return { A: summary('A'), B: summary('B'), possessions };
}

/** Maçtaki çeyrek numaraları, sıralı. */
export function quarters(game) {
  return [...new Set(game.events.map((e) => e.quarter).filter((q) => q !== null))].sort((a, b) => a - b);
}

export function quarterScores(game) {
  return quarters(game).map((q) => ({
    quarter: q,
    ...score(game, game.events.filter((e) => e.quarter === q)),
  }));
}
