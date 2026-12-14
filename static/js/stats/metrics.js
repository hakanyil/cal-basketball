// Sayaçlar ve istatistik formülleri. Bir formül yalnızca burada tanımlanır.

const COUNTS = ['fg2m', 'fg2a', 'fg3m', 'fg3a', 'ast', 'orb', 'drb', 'stl', 'tov', 'blk'];

const EVENT_COUNTS = {
  fg2_made: ['fg2m', 'fg2a'],
  fg2_miss: ['fg2a'],
  fg3_made: ['fg3m', 'fg3a'],
  fg3_miss: ['fg3a'],
  assist: ['ast'],
  off_rebound: ['orb'],
  def_rebound: ['drb'],
  steal: ['stl'],
  turnover: ['tov'],
  block: ['blk'],
};

export const eventPoints = (type) => (type === 'fg2_made' ? 2 : type === 'fg3_made' ? 3 : 0);

export function emptyLine() {
  return Object.fromEntries(COUNTS.map((k) => [k, 0]));
}

export function addEvent(line, type) {
  for (const key of EVENT_COUNTS[type] ?? []) line[key] += 1;
  return line;
}

export const lineFromEvents = (events) => events.reduce((line, e) => addEvent(line, e.type), emptyLine());

export function sumLines(lines) {
  return lines.reduce((sum, line) => {
    for (const key of COUNTS) sum[key] += line[key];
    return sum;
  }, emptyLine());
}

/** Payda 0 ise null: ekranda "–" görünür. */
export const ratio = (n, d) => (d ? n / d : null);
export const percent = (n, d) => (d ? (100 * n) / d : null);

export const pts = (l) => 2 * l.fg2m + 3 * l.fg3m;
export const reb = (l) => l.orb + l.drb;
export const fgm = (l) => l.fg2m + l.fg3m;
export const fga = (l) => l.fg2a + l.fg3a;
export const fg2Pct = (l) => percent(l.fg2m, l.fg2a);
export const fg3Pct = (l) => percent(l.fg3m, l.fg3a);
export const fgPct = (l) => percent(fgm(l), fga(l));
export const efgPct = (l) => percent(fgm(l) + 0.5 * l.fg3m, fga(l));
export const pointsPerShot = (l) => ratio(pts(l), fga(l));
export const threeRate = (l) => percent(l.fg3a, fga(l));
export const astToRatio = (l) => ratio(l.ast, l.tov);

export const efficiency = (l) =>
  pts(l) + reb(l) + l.ast + l.stl + l.blk - (fga(l) - fgm(l)) - l.tov;

export const gameScore = (l) =>
  pts(l) + 0.4 * fgm(l) - 0.7 * fga(l) + 0.7 * l.orb + 0.3 * l.drb + l.stl + 0.7 * l.ast + 0.7 * l.blk - l.tov;

/** PTS, REB, AST, STL, BLK içinden kaçı 10 ve üzeri. Tek maçlık sayaç ister. */
export const doubleDigits = (l) => [pts(l), reb(l), l.ast, l.stl, l.blk].filter((v) => v >= 10).length;

export const MIN_ATTEMPTS = 5;
export const MIN_GAMES = 3;

// type "total": ortalama modunda maç sayısına bölünür. type "rate": toplamlardan hesaplanır.
export const METRICS = [
  { key: 'pts', label: 'Sayı', type: 'total', value: pts },
  { key: 'reb', label: 'Ribaund', type: 'total', value: reb },
  { key: 'ast', label: 'Asist', type: 'total', value: (l) => l.ast },
  { key: 'stl', label: 'Top çalma', type: 'total', value: (l) => l.stl },
  { key: 'blk', label: 'Blok', type: 'total', value: (l) => l.blk },
  { key: 'tov', label: 'Top kaybı', type: 'total', value: (l) => l.tov, lowBetter: true },
  { key: 'fg', label: 'Şut %', type: 'rate', percent: true, value: fgPct, attempts: fga, made: fgm },
  { key: 'efg', label: 'eFG%', type: 'rate', percent: true, value: efgPct, attempts: fga, made: fgm },
  { key: 'eff', label: 'EFF', type: 'total', value: efficiency },
  { key: 'gs', label: 'Game Score', type: 'total', value: gameScore, decimals: 1 },
  { key: 'fg2', label: '2’lik %', type: 'rate', percent: true, value: fg2Pct, attempts: (l) => l.fg2a, made: (l) => l.fg2m },
  { key: 'fg3', label: '3’lük %', type: 'rate', percent: true, value: fg3Pct, attempts: (l) => l.fg3a, made: (l) => l.fg3m },
  { key: 'orb', label: 'Hücum ribaundu', type: 'total', value: (l) => l.orb },
  { key: 'drb', label: 'Savunma ribaundu', type: 'total', value: (l) => l.drb },
  { key: 'astto', label: 'Asist / top kaybı', type: 'rate', decimals: 2, value: astToRatio, attempts: (l) => l.tov, unit: 'top kaybı' },
  { key: 'pps', label: 'Şut başına sayı', type: 'rate', decimals: 2, value: pointsPerShot, attempts: fga },
  { key: 'rate3', label: '3’lük deneme oranı', type: 'rate', percent: true, value: threeRate, attempts: fga },
];

export const metric = (key) => METRICS.find((m) => m.key === key);
