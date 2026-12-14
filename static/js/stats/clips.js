// Videoda izlenecek olay grupları ve oynatma aralıkları.

export const CLIP_TYPES = {
  pts: { label: 'sayılar', types: ['fg2_made', 'fg3_made'] },
  fg2: { label: '2’likler', types: ['fg2_made'] },
  fg3: { label: 'üçlükler', types: ['fg3_made'] },
  shots: { label: 'şutlar', types: ['fg2_made', 'fg2_miss', 'fg3_made', 'fg3_miss'] },
  reb: { label: 'ribaundlar', types: ['off_rebound', 'def_rebound'] },
  orb: { label: 'hücum ribaundları', types: ['off_rebound'] },
  ast: { label: 'asistler', types: ['assist'] },
  stl: { label: 'top çalmalar', types: ['steal'] },
  blk: { label: 'bloklar', types: ['block'] },
  tov: { label: 'top kayıpları', types: ['turnover'] },
  best: {
    label: 'öne çıkan anlar',
    types: ['fg2_made', 'fg3_made', 'assist', 'off_rebound', 'def_rebound', 'steal', 'block'],
  },
};

export const LEAD_SEC = 4;
export const TAIL_SEC = 2;

export function clipEvents(events, playerId, kind) {
  const types = CLIP_TYPES[kind]?.types ?? [];
  return events.filter((e) => e.playerId === playerId && e.time !== null && types.includes(e.type));
}

/** Sıralı saniyelerden [başlangıç, bitiş] aralıkları; çakışanlar birleşir. */
export function clipRanges(times) {
  const ranges = [];
  for (const time of [...times].sort((a, b) => a - b)) {
    const start = Math.max(0, time - LEAD_SEC);
    const end = time + TAIL_SEC;
    const last = ranges.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else ranges.push([start, end]);
  }
  return ranges;
}
