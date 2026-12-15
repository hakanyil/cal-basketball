// Skor akışı, seriler, farklar ve anahtar anlar. Süresi olmayan olaylar akışa katılmaz.

import { eventPoints } from './metrics.js';
import { quarterScores, quarters } from './game.js';

/** Her isabetten sonraki skor. margin = A - B. */
export function scoreFlow(game) {
  const total = { A: 0, B: 0 };
  const points = [];
  for (const e of game.events) {
    const value = eventPoints(e.type);
    if (!value || e.time === null) continue;
    total[e.team] += value;
    points.push({
      time: e.time,
      quarter: e.quarter,
      team: e.team,
      playerId: e.playerId,
      type: e.type,
      value,
      a: total.A,
      b: total.B,
      margin: total.A - total.B,
    });
  }
  return points;
}

/** Bir takımın rakip sayı atmadan üst üste attığı sayılar. */
export function runs(flow) {
  const list = [];
  flow.forEach((p, i) => {
    const current = list.at(-1);
    if (current && current.team === p.team) {
      current.points += p.value;
      current.end = i;
      current.after = { a: p.a, b: p.b };
    } else {
      const before = i ? { a: flow[i - 1].a, b: flow[i - 1].b } : { a: 0, b: 0 };
      list.push({ team: p.team, points: p.value, start: i, end: i, before, after: { a: p.a, b: p.b } });
    }
  });
  return list.map((r) => ({ ...r, time: flow[r.start].time, quarter: flow[r.start].quarter }));
}

export function longestRun(flow, team = null) {
  return runs(flow)
    .filter((r) => !team || r.team === team)
    .reduce((best, r) => (!best || r.points > best.points ? r : best), null);
}

/** Takımın en büyük farkı; hiç öne geçmediyse null. */
export function biggestLead(flow, team) {
  const sign = team === 'A' ? 1 : -1;
  let best = null;
  for (const p of flow) {
    const lead = sign * p.margin;
    if (lead > 0 && (!best || lead > best.lead)) best = { ...p, lead };
  }
  return best;
}

/** Aradaki beraberlik tek başına değişim sayılmaz. */
export function leadChanges(flow) {
  let leader = 0;
  let changes = 0;
  for (const p of flow) {
    const sign = Math.sign(p.margin);
    if (!sign) continue;
    if (leader && sign !== leader) changes += 1;
    leader = sign;
  }
  return changes;
}

/**
 * Grafiğin yatay ekseni. Her isabetin çeyreği biliniyorsa çeyrekler eşit genişlikte çizilir
 * (video süresindeki aralar atılır); değilse doğrudan video süresi kullanılır.
 */
export function timeAxis(game) {
  const flow = scoreFlow(game);
  const list = quarters(game);
  if (list.length && flow.every((p) => p.quarter !== null)) {
    const spans = list.map((q) => {
      const times = game.events.filter((e) => e.quarter === q && e.time !== null).map((e) => e.time);
      return { q, from: Math.min(...times), to: Math.max(...times) };
    });
    return {
      byQuarter: true,
      quarters: list,
      max: list.length,
      x(point) {
        const i = list.indexOf(point.quarter);
        const span = spans[i];
        return i + (span.to > span.from ? (point.time - span.from) / (span.to - span.from) : 0.5);
      },
    };
  }
  const max = flow.length ? flow.at(-1).time : 1;
  return { byQuarter: false, quarters: [], max, x: (point) => point.time };
}

/** Maçın anlatılacak anları: devre arası, en uzun seri, en büyük fark, maç sonu. */
export function keyMoments(game) {
  const flow = scoreFlow(game);
  if (!flow.length) return [];
  const moments = [];
  const lead = (a, b) => (a === b ? `${a}-${b} berabere` : a > b ? `${game.teams.A} ${a}-${b} önde` : `${game.teams.B} ${b}-${a} önde`);

  if (quarters(game).length >= 4) {
    const half = flow.filter((p) => p.quarter !== null && p.quarter <= 2).at(-1);
    const [a, b] = quarterScores(game)
      .filter((q) => q.quarter <= 2)
      .reduce(([x, y], q) => [x + q.A, y + q.B], [0, 0]);
    if (half) moments.push({ kind: 'half', point: half, time: half.time, title: `Devre arası · ${lead(a, b)}` });
  }

  const run = longestRun(flow);
  if (run && run.points >= 6) {
    const first = flow[run.start];
    moments.push({
      kind: 'run',
      run,
      point: flow[run.end],
      time: first.time,
      title: `${first.quarter ? `Ç${first.quarter} · ` : ''}${game.teams[run.team]} ${run.points}-0 seri, ${run.before.a}-${run.before.b} → ${run.after.a}-${run.after.b}`,
    });
  }

  const best = [biggestLead(flow, 'A'), biggestLead(flow, 'B')]
    .filter(Boolean)
    .sort((x, y) => y.lead - x.lead)[0];
  if (best) {
    moments.push({
      kind: 'lead',
      point: best,
      time: best.time,
      title: `${best.quarter ? `Ç${best.quarter} · ` : ''}En büyük fark +${best.lead}, ${best.a}-${best.b}`,
    });
  }

  const last = flow.at(-1);
  moments.push({
    kind: 'end',
    point: last,
    time: last.time,
    title: `${game.finished ? 'Maç sonu' : 'Son sayı'} · ${last.a}-${last.b}`,
  });

  return moments.sort((x, y) => x.time - y.time).map((m, i) => ({ ...m, number: i + 1 }));
}
