// Biten maçların toplamları: oyuncu özetleri, sıralama, rekorlar.

import { doubleDigits, efficiency, gameScore, MIN_ATTEMPTS, MIN_GAMES, pts, reb, sumLines } from './metrics.js';
import { playerLines, result, score, teamLines } from './game.js';
import { assistLinks } from './links.js';
import { otherTeam } from './model.js';

/** En az bir biten maçta oynamış her oyuncu, ada göre sıralı. */
export function seasonStats(model) {
  const seasons = new Map();
  for (const game of model.finishedGames) {
    const teams = teamLines(game);
    for (const row of playerLines(game)) {
      if (!seasons.has(row.playerId)) {
        seasons.set(row.playerId, { id: row.playerId, name: row.name, games: [] });
      }
      seasons.get(row.playerId).games.push({
        game,
        team: row.team,
        line: row.line,
        teamLine: teams[row.team],
        score: score(game),
        result: result(game, row.team),
      });
    }
  }

  return [...seasons.values()]
    .map((s) => ({
      ...s,
      played: s.games.length,
      line: sumLines(s.games.map((g) => g.line)),
      teamLine: sumLines(s.games.map((g) => g.teamLine)),
      wins: s.games.filter((g) => g.result === 'W').length,
      losses: s.games.filter((g) => g.result === 'L').length,
      lastTeam: s.games.at(-1).team,
      doubles: s.games.filter((g) => doubleDigits(g.line) >= 2).length,
      triples: s.games.filter((g) => doubleDigits(g.line) >= 3).length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

export const winRate = (s) => (s.played ? (100 * s.wins) / s.played : null);

export const groupLine = (seasons) => sumLines(seasons.map((s) => s.line));

export const MIN_TOGETHER = 2;

/**
 * Aynı takımda oynadığı arkadaşları: birlikte maç, G–M, toplam skor farkı (margin) ve
 * birbirlerine asistleri (given: oyuncudan arkadaşa, received: arkadaştan oyuncuya).
 * Maçlar 5'e 5 ve yedeksiz oynandığı için aynı takımdakiler bütün maçı birlikte oynar.
 * Galibiyet oranı winRate ile.
 */
export function teammates(season, min = MIN_TOGETHER) {
  const mates = new Map();
  for (const { game, team, score: s, result: res } of season.games) {
    const links = assistLinks(game.events).pairs;
    for (const r of game.roster) {
      if (r.team !== team || r.playerId === season.id) continue;
      if (!mates.has(r.playerId)) {
        mates.set(r.playerId, { id: r.playerId, name: r.name, played: 0, wins: 0, losses: 0, margin: 0, given: 0, received: 0 });
      }
      const m = mates.get(r.playerId);
      m.played += 1;
      if (res === 'W') m.wins += 1;
      if (res === 'L') m.losses += 1;
      m.margin += s[team] - s[otherTeam(team)];
      m.given += links.filter((p) => p.source.playerId === season.id && p.target.playerId === r.playerId).length;
      m.received += links.filter((p) => p.source.playerId === r.playerId && p.target.playerId === season.id).length;
    }
  }
  return [...mates.values()]
    .filter((m) => m.played >= min)
    .map((m) => ({ ...m, harmony: harmony(m) }))
    .sort((a, b) => b.harmony - a.harmony || b.played - a.played || a.name.localeCompare(b.name, 'tr'));
}

const clamp = (value) => Math.min(100, Math.max(0, value));

/**
 * Uyum (0–100): 0,40 × birlikte galibiyet % + 0,35 × skor farkı puanı + 0,25 × asist puanı.
 * Skor farkı puanı 50 + 2,5 × maç başı fark (±20 sayıda tavan/taban); asist puanı maç başı
 * karşılıklı asistin 3'e oranı (3 ve üstü 100). Ölçekler sabit: puan yalnız o ikilinin maçlarına bağlı.
 */
export function harmony(m) {
  const margin = clamp(50 + (2.5 * m.margin) / m.played);
  const assists = clamp((100 * (m.given + m.received)) / m.played / 3);
  return 0.4 * winRate(m) + 0.35 * margin + 0.25 * assists;
}

export const FORM_GAMES = 3;

/**
 * Son FORM_GAMES maçın maç başı değeri ile genel ortalama. values: [{ key, value(line) }].
 * Oyuncu FORM_GAMES maçtan fazla oynamadıysa recent ve delta null: "son 3" bütün maçları kapsardı.
 */
export function form(season, values) {
  const enough = season.played > FORM_GAMES;
  const recentLine = sumLines(season.games.slice(-FORM_GAMES).map((g) => g.line));
  return values.map(({ key, value }) => {
    const overall = value(season.line) / season.played;
    const recent = enough ? value(recentLine) / FORM_GAMES : null;
    return { key, recent, overall, delta: enough ? recent - overall : null };
  });
}

export function metricValue(season, m, mode) {
  const value = m.value(season.line);
  if (value === null) return null;
  return m.type === 'total' && mode === 'avg' ? value / season.played : value;
}

/**
 * Bir istatistiğe göre sıralama. Yüzde ve oranlarda en az MIN_ATTEMPTS deneme,
 * sezonda MIN_GAMES maç olduktan sonra ortalamada en az MIN_GAMES maç gerekir.
 */
export function ranking(seasons, m, mode, totalGames) {
  const needGames = mode === 'avg' && totalGames >= MIN_GAMES ? MIN_GAMES : 0;
  const rows = [];
  const excluded = [];
  for (const season of seasons) {
    const value = metricValue(season, m, mode);
    const tooFewShots = m.type === 'rate' && m.attempts(season.line) < MIN_ATTEMPTS;
    if (value === null || tooFewShots || season.played < needGames) {
      excluded.push({ season, reason: season.played < needGames ? 'games' : 'attempts' });
    } else {
      rows.push({ season, value });
    }
  }
  rows.sort((a, b) => b.value - a.value || a.season.name.localeCompare(b.season.name, 'tr'));
  return { rows, excluded, needGames };
}

export const RECORDS = [
  { key: 'pts', label: 'Sayı', value: pts, clip: 'pts' },
  { key: 'fg3m', label: 'Üçlük isabet', value: (l) => l.fg3m, clip: 'fg3', note: (l) => `${l.fg3a} denemede` },
  { key: 'reb', label: 'Ribaund', value: reb, clip: 'reb' },
  { key: 'ast', label: 'Asist', value: (l) => l.ast, clip: 'ast' },
  { key: 'stl', label: 'Top çalma', value: (l) => l.stl, clip: 'stl' },
  { key: 'blk', label: 'Blok', value: (l) => l.blk, clip: 'blk' },
  { key: 'eff', label: 'Verimlilik (EFF)', value: efficiency },
  { key: 'gs', label: 'Game Score', value: gameScore, decimals: 1 },
];

/** Oyuncunun tek maçlık en yüksekleri; grup rekoruna eşitse işaretlenir. */
export function personalRecords(season, seasons) {
  return RECORDS.map((record) => {
    const best = season.games.reduce((top, g) => (!top || record.value(g.line) > record.value(top.line) ? g : top), null);
    const value = record.value(best.line);
    const groupBest = Math.max(...seasons.flatMap((s) => s.games.map((g) => record.value(g.line))));
    return { ...record, value, entry: best, isGroupRecord: value > 0 && value === groupBest };
  });
}
