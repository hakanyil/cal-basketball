// Maçtan otomatik çıkarılan kısa anlatım ve öne çıkan oyuncular.
// Metin parçaları [{ text, strong }] olarak döner; HTML üretilmez.

import { dative, genitive, num, pct } from '../format.js';
import { doubleDigits, efficiency, efgPct, fga, fgm, percent, pts, reb } from './metrics.js';
import { playerLines, quarterScores, score, teamLines, winner } from './game.js';
import { longestRun, scoreFlow } from './flow.js';
import { otherTeam } from './model.js';

const t = (text) => ({ text });
const b = (text) => ({ text, strong: true });

export function summary(game) {
  const win = winner(game);
  const total = score(game);
  const { teams } = game;
  if (!game.finished) return [t(`Maç henüz bitmedi: ${teams.A} ${total.A}-${total.B} ${teams.B}.`)];
  if (!win) return [t(`Maç ${total.A}-${total.B} berabere bitti.`)];

  const lose = otherTeam(win);
  const parts = [];
  const byQuarter = quarterScores(game);

  if (byQuarter.length >= 4) {
    const half = byQuarter.filter((q) => q.quarter <= 2).reduce((s, q) => ({ A: s.A + q.A, B: s.B + q.B }), { A: 0, B: 0 });
    if (half.A === half.B) parts.push(t(`İlk yarı ${half.A}-${half.B} berabere bitti. `));
    else {
      const ahead = half.A > half.B ? 'A' : 'B';
      parts.push(t(`${teams[ahead]} ilk yarıyı ${half[ahead]}-${half[otherTeam(ahead)]} önde kapattı. `));
    }
  }

  const flow = scoreFlow(game);
  const run = longestRun(flow, lose);
  if (run && run.points >= 6) {
    const gap = (s) => (win === 'A' ? s.a - s.b : s.b - s.a);
    const after = gap(run.after);
    const when = run.quarter ? `${run.quarter}. çeyrekteki ` : '';
    const effect =
      after > 0 ? ` farkı ${dative(after)} indirdi.` : after === 0 ? ' skoru eşitledi.' : ` ${-after} sayı öne geçti.`;
    parts.push(t(`${teams[lose]} ${when}`), b(`${run.points}-0'lık seriyle`), t(`${effect} `));
  }

  const last = byQuarter.at(-1);
  if (byQuarter.length >= 4 && last[win] > last[lose]) {
    parts.push(t(`${teams[win]} son çeyreği ${last[win]}-${last[lose]} alıp kazandı.`));
  } else {
    parts.push(t(`Maçı ${teams[win]} ${total[win]}-${total[lose]} kazandı.`));
  }
  return parts;
}

/** Kazananın en belirgin üstünlüğü. */
export function difference(game) {
  const win = winner(game);
  if (!win) return null;
  const lines = teamLines(game);
  const own = lines[win];
  const opp = lines[otherTeam(win)];
  const edges = [
    { label: 'hücum ribaundu', own: own.orb, opp: opp.orb, edge: own.orb - opp.orb },
    { label: 'top kaybı', own: own.tov, opp: opp.tov, edge: opp.tov - own.tov },
    { label: 'asist', own: own.ast, opp: opp.ast, edge: own.ast - opp.ast },
    { label: 'üçlük isabeti', own: own.fg3m, opp: opp.fg3m, edge: (own.fg3m - opp.fg3m) * 2 },
  ].sort((x, y) => y.edge - x.edge);
  const top = edges[0];
  return top.edge > 0 ? [t('Farkı yaratan: '), b(`${top.label} ${top.own} – ${top.opp}.`)] : null;
}

/** Maç sayfasındaki uzun anlatım. */
export function story(game) {
  const parts = summary(game);
  const win = winner(game);
  if (!game.finished || !win) return parts;

  const lose = otherTeam(win);
  const lines = teamLines(game);
  const own = lines[win];
  const opp = lines[lose];
  const { teams } = game;

  if (efgPct(opp) !== null && efgPct(own) !== null && efgPct(opp) > efgPct(own)) {
    parts.push(t(` ${teams[lose]} daha isabetli attı (eFG ${pct(efgPct(opp))} – ${pct(efgPct(own))})`));
    if (fga(own) > fga(opp)) {
      parts.push(t(`, ama ${teams[win]} `), b(`${own.orb} hücum ribaundu`), t(` alıp ${fga(own) - fga(opp)} şut fazla kullandı`));
    }
    parts.push(t(`; ${teams[lose]} ${opp.tov} top kaybı yaptı.`));
  } else {
    const diff = difference(game);
    if (diff) parts.push(t(' '), ...diff);
  }
  return parts;
}

/** Üç kart: en verimli, ikinci en verimli, en skorer. */
export function highlights(game) {
  const rows = playerLines(game);
  const byEff = [...rows].sort((x, y) => efficiency(y.line) - efficiency(x.line) || pts(y.line) - pts(x.line));
  const byPts = [...rows].sort((x, y) => pts(y.line) - pts(x.line) || efficiency(y.line) - efficiency(x.line));
  const chosen = new Set();
  const take = (list) => {
    const row = list.find((r) => !chosen.has(r.playerId));
    if (row) chosen.add(row.playerId);
    return row;
  };
  const best = take(byEff);
  const second = take(byEff);
  const scorer = take(byPts);

  const teams = teamLines(game);
  const stat = (value, label, accent) => ({ value: String(value), label, accent });
  const cards = [];

  const shots = (row) => `${num(fga(row.line))} şutta ${fgm(row.line)} isabet`;
  const badge = (row, fallback) => {
    const n = doubleDigits(row.line);
    return n >= 3 ? 'TRIPLE-DOUBLE' : n === 2 ? 'DOUBLE-DOUBLE' : fallback;
  };

  if (best) {
    const share = percent(pts(best.line), pts(teams[best.team]));
    cards.push({
      row: best,
      badge: badge(best, 'EN VERİMLİ'),
      stats: [stat(pts(best.line), 'SAY'), stat(reb(best.line), 'RİB'), stat(efficiency(best.line), 'EFF', true)],
      text: `Maçın en verimlisi. ${shots(best)}; ${genitive(game.teams[best.team])} sayılarının ${pct(share, 0)}’i.`,
      clip: 'pts',
      action: 'Sayılarını izle',
    });
  }

  if (second) {
    const options = [
      { value: second.line.ast, label: 'AST' },
      { value: second.line.stl, label: 'TÇ' },
      { value: second.line.blk, label: 'BLK' },
    ].sort((x, y) => y.value - x.value);
    const bestOfTeam = byEff.find((r) => r.team === second.team).playerId === second.playerId;
    const boards = reb(second.line) >= pts(second.line) / 2 && second.line.orb >= 4;
    cards.push({
      row: second,
      badge: badge(second, ''),
      stats: [stat(pts(second.line), 'SAY'), stat(reb(second.line), 'RİB'), stat(options[0].value, options[0].label)],
      text:
        (boards
          ? `${second.line.orb} hücum ribaundu; takımın toplamı ${teams[second.team].orb}.`
          : `${shots(second)}, ${second.line.ast} asist.`) +
        (bestOfTeam ? ` ${genitive(game.teams[second.team])} EFF lideri (${efficiency(second.line)}).` : ''),
      clip: boards ? 'reb' : 'pts',
      action: boards ? 'Ribaundlarını izle' : 'Sayılarını izle',
    });
  }

  if (scorer) {
    const { line, team } = scorer;
    const threes = line.fg3a > 0;
    const topScorer = byPts[0].playerId === scorer.playerId;
    let text = topScorer ? 'Maçın en skoreri. ' : '';
    if (line.fg3m > 0 && line.fg3m === teams[team].fg3m) text += `${genitive(game.teams[team])} ${line.fg3m} üçlüğünün hepsi onun. `;
    text += `${fga(line)} şutla takımın şutlarının ${pct(percent(fga(line), fga(teams[team])), 0)}’i.`;
    cards.push({
      row: scorer,
      badge: badge(scorer, topScorer ? 'EN SKORER' : ''),
      stats: [stat(pts(line), 'SAY'), threes ? stat(`${line.fg3m}/${line.fg3a}`, '3’LÜK') : stat(`${fgm(line)}/${fga(line)}`, 'ŞUT')],
      text,
      clip: line.fg3m > 0 ? 'fg3' : 'pts',
      action: line.fg3m > 0 ? 'Üçlüklerini izle' : 'Sayılarını izle',
    });
  }

  return cards;
}
