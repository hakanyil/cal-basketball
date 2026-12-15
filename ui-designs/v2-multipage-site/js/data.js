// CAL Basketball — Tam Kapsamlı Veri & İstatistik Motoru (6 sayfa · canlı DB + demo yedeği)

const TR_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];
const TR_DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const POSITIONS = ['Oyun Kurucu', 'Şutör Guard', 'Kısa Forvet', 'Uzun Forvet', 'Pivot'];

export function formatTrNum(value, decimals = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  if (decimals === 0) return Math.round(value).toLocaleString('tr-TR');
  return Number(value).toLocaleString('tr-TR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPct(value, decimals = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  return `%${formatTrNum(value, decimals)}`;
}

export function formatLongDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${TR_MONTHS[m - 1]} ${y}`;
}

export function formatShortDate(isoDate) {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${d} ${TR_MONTHS[m - 1].slice(0, 3)}`;
}

export function formatWeekday(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return TR_DAYS[new Date(y, m - 1, d).getDay()];
}

export function upperTr(text) {
  return String(text ?? '').toLocaleUpperCase('tr-TR');
}

export function createEmptyLine() {
  return {
    fg2m: 0, fg2a: 0, fg3m: 0, fg3a: 0,
    ast: 0, orb: 0, drb: 0, stl: 0, blk: 0, tov: 0,
  };
}

export function addLines(a, b) {
  const out = createEmptyLine();
  for (const k of Object.keys(out)) out[k] = (a[k] || 0) + (b[k] || 0);
  return out;
}

function addEventToLine(line, type) {
  switch (type) {
    case 'fg2_made': line.fg2m += 1; line.fg2a += 1; break;
    case 'fg2_miss': line.fg2a += 1; break;
    case 'fg3_made': line.fg3m += 1; line.fg3a += 1; break;
    case 'fg3_miss': line.fg3a += 1; break;
    case 'assist': line.ast += 1; break;
    case 'off_rebound': line.orb += 1; break;
    case 'def_rebound': line.drb += 1; break;
    case 'steal': line.stl += 1; break;
    case 'block': line.blk += 1; break;
    case 'turnover': line.tov += 1; break;
    default: break;
  }
}

export function computeMetrics(line) {
  const fgm = line.fg2m + line.fg3m;
  const fga = line.fg2a + line.fg3a;
  const pts = line.fg2m * 2 + line.fg3m * 3;
  const reb = line.orb + line.drb;
  const efg = fga > 0 ? ((fgm + 0.5 * line.fg3m) / fga) * 100 : null;
  const fgPct = fga > 0 ? (fgm / fga) * 100 : null;
  const fg2Pct = line.fg2a > 0 ? (line.fg2m / line.fg2a) * 100 : null;
  const fg3Pct = line.fg3a > 0 ? (line.fg3m / line.fg3a) * 100 : null;
  const threeRate = fga > 0 ? (line.fg3a / fga) * 100 : null;
  const pps = fga > 0 ? pts / fga : null;
  const astTo = line.tov > 0 ? line.ast / line.tov : null;
  const eff = pts + reb + line.ast + line.stl + line.blk - (fga - fgm) - line.tov;
  const gsc = pts + 0.4 * fgm - 0.7 * fga + 0.7 * line.orb + 0.3 * line.drb
    + line.stl + 0.7 * line.ast + 0.7 * line.blk - line.tov;
  return {
    ...line,
    fgm, fga, pts, reb, efg, fgPct, fg2Pct, fg3Pct, threeRate, pps, astTo, eff, gsc,
  };
}

function byTime(a, b) {
  const at = a.time ?? Infinity;
  const bt = b.time ?? Infinity;
  return at === bt ? a.id - b.id : at - bt;
}

/** Video süresinden ≤5 sn ikili eşleştirme (asist↔isabet, top çalma↔top kaybı) */
function matchPairs(events, leftFilter, rightFilter, canMatch) {
  const left = events.filter((e) => e.time !== null && leftFilter(e));
  const right = events.filter((e) => e.time !== null && rightFilter(e));
  const candidates = [];
  for (const l of left) {
    for (const r of right) {
      if (!canMatch(l, r)) continue;
      const gap = Math.abs(l.time - r.time);
      if (gap <= 5) candidates.push({ l, r, gap });
    }
  }
  candidates.sort((a, b) => a.gap - b.gap || a.l.id - b.l.id || a.r.id - b.r.id);
  const usedL = new Set();
  const usedR = new Set();
  const pairs = [];
  for (const c of candidates) {
    if (usedL.has(c.l.id) || usedR.has(c.r.id)) continue;
    usedL.add(c.l.id);
    usedR.add(c.r.id);
    pairs.push({ from: c.l, to: c.r, gap: c.gap });
  }
  return { pairs, unmatched: left.length - pairs.length };
}

export function analyzeGame(game) {
  const score = { A: 0, B: 0 };
  const quarterMap = new Map();
  const playerMap = new Map();
  const teamLines = { A: createEmptyLine(), B: createEmptyLine() };

  for (const r of game.roster) {
    playerMap.set(r.playerId, {
      playerId: r.playerId,
      name: r.name,
      team: r.team,
      line: createEmptyLine(),
    });
  }

  const flow = [{ idx: 0, time: 0, A: 0, B: 0, diff: 0, quarter: 1, team: null, pts: 0 }];
  let runTeam = null;
  let runPts = 0;
  let bestRun = { team: 'A', pts: 0, quarter: 1 };
  let maxLead = { A: { diff: 0, score: '0-0' }, B: { diff: 0, score: '0-0' } };
  let leadChanges = 0;
  let lastLeader = null;

  for (const ev of game.events) {
    const entry = playerMap.get(ev.playerId);
    if (entry) addEventToLine(entry.line, ev.type);
    if (teamLines[ev.team]) addEventToLine(teamLines[ev.team], ev.type);

    const pts = ev.type === 'fg3_made' ? 3 : ev.type === 'fg2_made' ? 2 : 0;
    if (pts > 0) {
      score[ev.team] += pts;
      const q = ev.quarter ?? 1;
      if (!quarterMap.has(q)) quarterMap.set(q, { quarter: q, A: 0, B: 0 });
      quarterMap.get(q)[ev.team] += pts;

      if (ev.team === runTeam) runPts += pts;
      else { runTeam = ev.team; runPts = pts; }
      if (runPts > bestRun.pts) bestRun = { team: ev.team, pts: runPts, quarter: q };

      const diff = score.A - score.B;
      if (diff > maxLead.A.diff) maxLead.A = { diff, score: `${score.A}-${score.B}` };
      if (-diff > maxLead.B.diff) maxLead.B = { diff: -diff, score: `${score.B}-${score.A}` };

      const leader = diff > 0 ? 'A' : diff < 0 ? 'B' : null;
      if (leader && lastLeader && leader !== lastLeader) leadChanges += 1;
      if (leader) lastLeader = leader;

      if (ev.time !== null) {
        flow.push({
          idx: flow.length,
          time: ev.time,
          A: score.A,
          B: score.B,
          diff,
          quarter: q,
          team: ev.team,
          pts,
          playerName: entry?.name ?? '',
        });
      }
    }
  }

  const players = [...playerMap.values()]
    .map((p) => ({ ...p, stats: computeMetrics(p.line) }))
    .sort((a, b) => b.stats.eff - a.stats.eff || b.stats.pts - a.stats.pts);

  const quarters = [...quarterMap.values()].sort((a, b) => a.quarter - b.quarter);
  const teamStats = { A: computeMetrics(teamLines.A), B: computeMetrics(teamLines.B) };
  const possA = teamStats.A.fga - teamStats.A.orb + teamStats.A.tov;
  const possB = teamStats.B.fga - teamStats.B.orb + teamStats.B.tov;
  const possessions = (possA + possB) / 2;

  const teamAdvanced = {
    A: {
      ...teamStats.A,
      offRating: possessions > 0 ? (100 * teamStats.A.pts) / possessions : null,
      tovPct: teamStats.A.fga + teamStats.A.tov > 0 ? (teamStats.A.tov / (teamStats.A.fga + teamStats.A.tov)) * 100 : null,
      orbPct: teamStats.A.orb + teamStats.B.drb > 0 ? (teamStats.A.orb / (teamStats.A.orb + teamStats.B.drb)) * 100 : null,
      astPct: teamStats.A.fgm > 0 ? (teamStats.A.ast / teamStats.A.fgm) * 100 : null,
    },
    B: {
      ...teamStats.B,
      offRating: possessions > 0 ? (100 * teamStats.B.pts) / possessions : null,
      tovPct: teamStats.B.fga + teamStats.B.tov > 0 ? (teamStats.B.tov / (teamStats.B.fga + teamStats.B.tov)) * 100 : null,
      orbPct: teamStats.B.orb + teamStats.A.drb > 0 ? (teamStats.B.orb / (teamStats.B.orb + teamStats.A.drb)) * 100 : null,
      astPct: teamStats.B.fgm > 0 ? (teamStats.B.ast / teamStats.B.fgm) * 100 : null,
    },
    possessions,
  };

  const assists = matchPairs(
    game.events,
    (e) => e.type === 'assist',
    (e) => e.type === 'fg2_made' || e.type === 'fg3_made',
    (a, b) => a.team === b.team && a.playerId !== b.playerId,
  );
  const steals = matchPairs(
    game.events,
    (e) => e.type === 'steal',
    (e) => e.type === 'turnover',
    (a, b) => a.team !== b.team,
  );

  const mvp = players[0] ?? null;
  const topScorer = [...players].sort((a, b) => b.stats.pts - a.stats.pts)[0] ?? null;
  const winner = game.finished ? (score.A > score.B ? 'A' : score.B > score.A ? 'B' : null) : null;

  return {
    ...game,
    score,
    quarters,
    players,
    teamStats: teamAdvanced,
    assists,
    steals,
    mvp,
    topScorer,
    winner,
    flow,
    bestRun,
    maxLead,
    leadChanges,
  };
}

export const METRIC_DEFS = [
  { key: 'pts', label: 'Sayı', short: 'SAYI', type: 'count' },
  { key: 'reb', label: 'Ribaund', short: 'RİB', type: 'count' },
  { key: 'ast', label: 'Asist', short: 'AST', type: 'count' },
  { key: 'stl', label: 'Top Çalma', short: 'TÇ', type: 'count' },
  { key: 'blk', label: 'Blok', short: 'BLK', type: 'count' },
  { key: 'eff', label: 'Verimlilik (EFF)', short: 'EFF', type: 'count' },
  { key: 'gsc', label: 'Game Score', short: 'GSC', type: 'count' },
  { key: 'efg', label: 'eFG%', short: 'eFG%', type: 'pct' },
  { key: 'fgPct', label: 'Şut %', short: 'FG%', type: 'pct' },
  { key: 'fg3Pct', label: "3'lük %", short: '3P%', type: 'pct' },
  { key: 'tov', label: 'Top Kaybı', short: 'TK', type: 'count', lowBetter: true },
  { key: 'astTo', label: 'AST/TK', short: 'A/T', type: 'ratio' },
];

export function metricDef(key) {
  return METRIC_DEFS.find((m) => m.key === key) ?? METRIC_DEFS[0];
}

export function seasonMetricValue(season, key, mode = 'avg') {
  const def = metricDef(key);
  if (def.type === 'pct' || def.type === 'ratio') return season.totals[key];
  return mode === 'avg' ? season.avgs[key] : season.totals[key];
}

export function formatMetricValue(key, value, mode = 'avg') {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  const def = metricDef(key);
  if (def.type === 'pct') return `%${formatTrNum(value, 1)}`;
  if (def.type === 'ratio') return formatTrNum(value, 2);
  if (key === 'gsc') return formatTrNum(value, 1);
  return formatTrNum(value, mode === 'avg' ? 1 : 0);
}

export function getLeaderboard(seasons, key, mode = 'avg') {
  const def = metricDef(key);
  return [...seasons]
    .map((s) => ({ season: s, value: seasonMetricValue(s, key, mode) }))
    .filter((row) => row.value !== null && row.value !== undefined)
    .sort((a, b) => (def.lowBetter ? a.value - b.value : b.value - a.value) || b.season.played - a.season.played);
}

/** Takım arkadaşı uyum tablosu */
export function computeTeammates(season, finishedGames) {
  const map = new Map();
  for (const g of finishedGames) {
    const me = g.players.find((p) => p.playerId === season.id);
    if (!me) continue;
    const myScore = g.score[me.team];
    const oppScore = g.score[me.team === 'A' ? 'B' : 'A'];
    const margin = myScore - oppScore;
    const won = g.winner === me.team;

    for (const other of g.players) {
      if (other.playerId === season.id || other.team !== me.team) continue;
      if (!map.has(other.playerId)) {
        map.set(other.playerId, {
          id: other.playerId, name: other.name, played: 0, wins: 0, losses: 0, margin: 0, given: 0, received: 0,
        });
      }
      const m = map.get(other.playerId);
      m.played += 1;
      if (won) m.wins += 1;
      else if (g.winner) m.losses += 1;
      m.margin += margin;
    }

    for (const pair of g.assists.pairs) {
      if (pair.from.playerId === season.id && map.has(pair.to.playerId)) {
        map.get(pair.to.playerId).given += 1;
      } else if (pair.to.playerId === season.id && map.has(pair.from.playerId)) {
        map.get(pair.from.playerId).received += 1;
      }
    }
  }

  return [...map.values()]
    .filter((m) => m.played >= 1)
    .map((m) => {
      const wr = m.wins / m.played;
      const avgMargin = m.margin / m.played;
      const marginNorm = Math.max(0, Math.min(1, (avgMargin + 20) / 40));
      const astNorm = Math.min(1, (m.given + m.received) / m.played / 3);
      const harmony = (0.4 * wr + 0.35 * marginNorm + 0.25 * astNorm) * 100;
      return { ...m, winRate: wr * 100, avgMargin, harmony };
    })
    .sort((a, b) => b.harmony - a.harmony || b.played - a.played);
}

export function buildRichModel(raw, source = 'live') {
  const playersById = new Map(raw.players.map((p) => [p.id, p]));

  const games = raw.games
    .map((g) => {
      const roster = raw.rosters
        .filter((r) => r.game_id === g.id)
        .map((r) => ({
          playerId: r.player_id,
          team: r.team,
          name: playersById.get(r.player_id)?.name ?? `#${r.player_id}`,
        }));
      const events = raw.events
        .filter((e) => e.game_id === g.id)
        .map((e) => ({
          id: e.id,
          playerId: e.player_id,
          team: e.team,
          type: e.type,
          quarter: e.quarter,
          time: e.time,
        }))
        .sort(byTime);
      return analyzeGame({
        id: g.id,
        date: g.game_date,
        teams: { A: g.team_a_name || 'Siyah', B: g.team_b_name || 'Beyaz' },
        videoId: g.youtube_video_id ?? null,
        finished: g.status === 'finished',
        roster,
        events,
      });
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

  const finishedGames = games.filter((g) => g.finished);

  const seasonMap = new Map();
  let groupLine = createEmptyLine();
  for (const g of finishedGames) {
    for (const p of g.players) {
      groupLine = addLines(groupLine, p.line);
      if (!seasonMap.has(p.playerId)) {
        seasonMap.set(p.playerId, {
          id: p.playerId,
          name: p.name,
          lastTeam: p.team,
          played: 0,
          wins: 0,
          losses: 0,
          line: createEmptyLine(),
          games: [],
        });
      }
      const s = seasonMap.get(p.playerId);
      s.played += 1;
      s.lastTeam = p.team;
      if (g.winner === p.team) s.wins += 1;
      else if (g.winner) s.losses += 1;
      s.line = addLines(s.line, p.line);
      s.games.push({ game: g, team: p.team, line: p.line, stats: p.stats });
    }
  }

  const seasons = [...seasonMap.values()].map((s) => {
    const totals = computeMetrics(s.line);
    const gp = Math.max(1, s.played);
    const records = {};
    for (const k of ['pts', 'reb', 'ast', 'stl', 'blk', 'eff', 'fg3m']) {
      const best = [...s.games].sort((a, b) => (b.stats[k] ?? 0) - (a.stats[k] ?? 0))[0];
      records[k] = best ? { value: best.stats[k] ?? 0, game: best.game } : null;
    }
    return {
      ...s,
      winRate: (s.wins / gp) * 100,
      totals,
      records,
      avgs: {
        pts: totals.pts / gp,
        reb: totals.reb / gp,
        ast: totals.ast / gp,
        stl: totals.stl / gp,
        blk: totals.blk / gp,
        tov: totals.tov / gp,
        eff: totals.eff / gp,
        gsc: totals.gsc / gp,
        efg: totals.efg,
        fgPct: totals.fgPct,
        fg3Pct: totals.fg3Pct,
        astTo: totals.astTo,
      },
    };
  });

  const groupStats = computeMetrics(groupLine);

  const nowMs = Date.now();
  const plannedRosters = raw.planned_rosters ?? [];
  const planned = (raw.planned_games ?? [])
    .filter((p) => Date.parse(p.starts_at) + 3 * 3600 * 1000 > nowMs)
    .map((p) => ({
      id: p.id,
      startsAt: p.starts_at,
      venue: p.venue,
      mapsUrl: p.maps_url ?? null,
      teams: { A: p.team_a_name || 'Siyah', B: p.team_b_name || 'Beyaz' },
      roster: plannedRosters
        .filter((r) => r.planned_game_id === p.id)
        .map((r) => ({
          playerId: r.player_id,
          team: r.team,
          name: playersById.get(r.player_id)?.name ?? `#${r.player_id}`,
          position: r.position ?? null,
          captain: r.captain === true,
        })),
    }))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  return {
    source,
    playersById,
    games,
    finishedGames,
    seasons,
    groupStats,
    planned,
    nameOf: (id) => playersById.get(id)?.name ?? `#${id}`,
  };
}

// --- Demo yedeği (yerel sunucu kapalıysa) ---
function generateDemoRawData() {
  const players = [
    { id: 1, name: 'Bartu', active: true },
    { id: 2, name: 'BatuG', active: true },
    { id: 3, name: 'Deniz', active: true },
    { id: 4, name: 'Serdar', active: true },
    { id: 5, name: 'Kaan', active: true },
    { id: 6, name: 'Emre', active: true },
    { id: 7, name: 'Mert', active: true },
    { id: 8, name: 'Can', active: true },
    { id: 9, name: 'Ege', active: true },
    { id: 10, name: 'Arda', active: true },
  ];

  let evId = 1;
  const events = [];
  const rosters = [];

  function addMatch({ id, teamA, teamB, lines }) {
    for (const pid of teamA) rosters.push({ game_id: id, player_id: pid, team: 'A' });
    for (const pid of teamB) rosters.push({ game_id: id, player_id: pid, team: 'B' });
    const teamOf = (pid) => (teamA.includes(pid) ? 'A' : 'B');
    const pool = [];
    for (const [pidStr, spec] of Object.entries(lines)) {
      const pid = Number(pidStr);
      const team = teamOf(pid);
      const push = (type, count) => { for (let i = 0; i < (count || 0); i++) pool.push({ pid, team, type }); };
      push('fg2_made', spec.fg2m); push('fg2_miss', spec.fg2x);
      push('fg3_made', spec.fg3m); push('fg3_miss', spec.fg3x);
      push('assist', spec.ast); push('off_rebound', spec.orb);
      push('def_rebound', spec.drb); push('steal', spec.stl);
      push('block', spec.blk); push('turnover', spec.tov);
    }
    pool.sort((a, b) => ((a.pid * 73 + a.type.length * 31) % 97) - ((b.pid * 73 + b.type.length * 31) % 97));
    pool.forEach((item, idx) => {
      const progress = idx / Math.max(1, pool.length);
      events.push({
        id: evId++, game_id: id, player_id: item.pid, team: item.team, type: item.type,
        quarter: Math.min(4, Math.floor(progress * 4) + 1),
        time: Math.round(progress * 2400) + (idx % 5),
      });
    });
  }

  const games = [
    { id: 1, game_date: '2026-12-02', team_a_name: 'Siyah', team_b_name: 'Beyaz', status: 'finished', youtube_video_id: null },
    { id: 2, game_date: '2026-12-09', team_a_name: 'Siyah', team_b_name: 'Beyaz', status: 'finished', youtube_video_id: null },
  ];

  addMatch({
    id: 1, teamA: [1, 3, 5, 7, 9], teamB: [2, 4, 6, 8, 10],
    lines: {
      1: { fg2m: 6, fg2x: 7, fg3m: 2, fg3x: 4, ast: 4, orb: 1, drb: 4, stl: 2, blk: 0, tov: 3 },
      3: { fg2m: 8, fg2x: 4, fg3m: 1, fg3x: 2, ast: 4, orb: 3, drb: 7, stl: 3, blk: 1, tov: 2 },
      5: { fg2m: 4, fg2x: 5, fg3m: 1, fg3x: 3, ast: 5, orb: 2, drb: 4, stl: 2, blk: 0, tov: 2 },
      7: { fg2m: 4, fg2x: 5, fg3m: 0, fg3x: 1, ast: 2, orb: 4, drb: 6, stl: 1, blk: 2, tov: 2 },
      9: { fg2m: 3, fg2x: 4, fg3m: 1, fg3x: 2, ast: 3, orb: 1, drb: 3, stl: 1, blk: 0, tov: 2 },
      2: { fg2m: 7, fg2x: 6, fg3m: 0, fg3x: 1, ast: 3, orb: 6, drb: 9, stl: 2, blk: 2, tov: 2 },
      4: { fg2m: 3, fg2x: 5, fg3m: 1, fg3x: 2, ast: 2, orb: 1, drb: 4, stl: 1, blk: 0, tov: 3 },
      6: { fg2m: 5, fg2x: 5, fg3m: 2, fg3x: 3, ast: 5, orb: 1, drb: 3, stl: 2, blk: 0, tov: 2 },
      8: { fg2m: 4, fg2x: 4, fg3m: 0, fg3x: 1, ast: 2, orb: 3, drb: 5, stl: 1, blk: 1, tov: 2 },
      10: { fg2m: 3, fg2x: 4, fg3m: 1, fg3x: 2, ast: 2, orb: 1, drb: 3, stl: 1, blk: 0, tov: 2 },
    },
  });

  addMatch({
    id: 2, teamA: [1, 2, 5, 6, 8], teamB: [3, 4, 7, 9, 10],
    lines: {
      1: { fg2m: 8, fg2x: 14, fg3m: 3, fg3x: 6, ast: 3, orb: 1, drb: 4, stl: 1, blk: 0, tov: 4 },
      2: { fg2m: 8, fg2x: 14, fg3m: 0, fg3x: 1, ast: 3, orb: 7, drb: 9, stl: 2, blk: 1, tov: 2 },
      5: { fg2m: 3, fg2x: 5, fg3m: 1, fg3x: 3, ast: 5, orb: 4, drb: 3, stl: 3, blk: 1, tov: 3 },
      6: { fg2m: 2, fg2x: 5, fg3m: 1, fg3x: 3, ast: 4, orb: 3, drb: 4, stl: 2, blk: 0, tov: 4 },
      8: { fg2m: 2, fg2x: 4, fg3m: 0, fg3x: 2, ast: 3, orb: 6, drb: 3, stl: 1, blk: 1, tov: 3 },
      3: { fg2m: 12, fg2x: 7, fg3m: 0, fg3x: 0, ast: 3, orb: 4, drb: 8, stl: 2, blk: 1, tov: 4 },
      4: { fg2m: 1, fg2x: 9, fg3m: 0, fg3x: 1, ast: 1, orb: 2, drb: 5, stl: 0, blk: 0, tov: 5 },
      7: { fg2m: 4, fg2x: 5, fg3m: 0, fg3x: 1, ast: 2, orb: 2, drb: 5, stl: 1, blk: 2, tov: 6 },
      9: { fg2m: 3, fg2x: 4, fg3m: 1, fg3x: 2, ast: 2, orb: 1, drb: 2, stl: 2, blk: 0, tov: 5 },
      10: { fg2m: 3, fg2x: 4, fg3m: 0, fg3x: 1, ast: 2, orb: 1, drb: 2, stl: 1, blk: 0, tov: 6 },
    },
  });

  const nextDate = new Date(Date.now() + (2 * 24 + 5) * 3600 * 1000);
  nextDate.setMinutes(30, 0, 0);

  return {
    players, games, rosters, events,
    planned_games: [{
      id: 1, starts_at: nextDate.toISOString(), venue: 'CAL Kapalı Spor Salonu',
      maps_url: 'https://maps.google.com/?q=Cagaloglu+Anadolu+Lisesi+Istanbul',
      team_a_name: 'Siyah', team_b_name: 'Beyaz',
    }],
    planned_rosters: [
      { planned_game_id: 1, player_id: 1, team: 'A', position: 2, captain: true },
      { planned_game_id: 1, player_id: 2, team: 'A', position: 5, captain: false },
      { planned_game_id: 1, player_id: 6, team: 'A', position: 1, captain: false },
      { planned_game_id: 1, player_id: 7, team: 'A', position: 4, captain: false },
      { planned_game_id: 1, player_id: 9, team: 'A', position: 3, captain: false },
      { planned_game_id: 1, player_id: 3, team: 'B', position: 4, captain: true },
      { planned_game_id: 1, player_id: 5, team: 'B', position: 1, captain: false },
      { planned_game_id: 1, player_id: 4, team: 'B', position: 2, captain: false },
      { planned_game_id: 1, player_id: 8, team: 'B', position: 5, captain: false },
      { planned_game_id: 1, player_id: 10, team: 'B', position: 3, captain: false },
    ],
  };
}

let cachedPromise = null;
export function loadArenaModel() {
  if (!cachedPromise) {
    cachedPromise = (async () => {
      try {
        const res = await fetch('/api/data.json', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json?.games?.length && json?.players?.length) {
            return buildRichModel(json, 'live');
          }
        }
      } catch {
        // Demo yedeğine düş
      }
      return buildRichModel(generateDemoRawData(), 'demo');
    })();
  }
  return cachedPromise;
}
