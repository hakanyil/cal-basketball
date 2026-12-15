// İkili ilişkiler DB'de kayıtlı değildir; video süresinden çıkarılır.

export const MAX_GAP_SEC = 5;

/** En yakın çiftten başlar; her olay en çok bir kez eşleşir. */
function pair(events, sources, targets, allowed) {
  const candidates = [];
  for (const source of sources) {
    for (const target of targets) {
      if (source.time === null || target.time === null || !allowed(source, target)) continue;
      const gap = Math.abs(source.time - target.time);
      if (gap <= MAX_GAP_SEC) candidates.push({ source, target, gap });
    }
  }
  candidates.sort((a, b) => a.gap - b.gap || a.source.id - b.source.id || a.target.id - b.target.id);

  const used = new Set();
  const pairs = [];
  for (const c of candidates) {
    if (used.has(c.source.id) || used.has(c.target.id)) continue;
    used.add(c.source.id);
    used.add(c.target.id);
    pairs.push(c);
  }
  return { pairs, unmatched: sources.length - pairs.length };
}

/** source = asist, target = aynı takımdan başka bir oyuncunun isabeti. */
export function assistLinks(events) {
  return pair(
    events,
    events.filter((e) => e.type === 'assist'),
    events.filter((e) => e.type === 'fg2_made' || e.type === 'fg3_made'),
    (a, shot) => a.team === shot.team && a.playerId !== shot.playerId,
  );
}

/** source = top çalma, target = rakibin top kaybı. */
export function stealLinks(events) {
  return pair(
    events,
    events.filter((e) => e.type === 'steal'),
    events.filter((e) => e.type === 'turnover'),
    (steal, loss) => steal.team !== loss.team,
  );
}
