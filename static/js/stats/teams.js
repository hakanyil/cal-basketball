// Gelecek maç: sıradaki planlanan maç, oyuncu gücü ve dengeli takım önerisi.

import { gameScore } from './metrics.js';
import { seasonStats } from './season.js';

/** Planlanan maç, başlangıcından bu kadar saat sonra listeden düşer. */
export const PLANNED_GRACE_HOURS = 3;

export function nextPlanned(model, now = new Date()) {
  const cutoff = now.getTime() - PLANNED_GRACE_HOURS * 3600 * 1000;
  return model.planned.find((p) => Date.parse(p.startsAt) > cutoff) ?? null;
}

/** Güç: biten maçlarda maç başı Game Score. Hiç maçı olmayana grup ortalaması (kimse yoksa 0). */
export function ratings(model) {
  const known = new Map(seasonStats(model).map((s) => [s.id, gameScore(s.line) / s.played]));
  const average = known.size ? [...known.values()].reduce((a, b) => a + b, 0) / known.size : 0;
  return new Map([...model.players.keys()].map((id) => [id, known.get(id) ?? average]));
}

export const strength = (ids, rating) => ids.reduce((sum, id) => sum + (rating.get(id) ?? 0), 0);

function* combinations(list, k, start = 0, prefix = []) {
  if (prefix.length === k) {
    yield prefix;
    return;
  }
  for (let i = start; i <= list.length - (k - prefix.length); i++) yield* combinations(list, k, i + 1, [...prefix, list[i]]);
}

/**
 * İki takımın güç toplamı en yakın olacak bölüşüm; tek sayıda bir takım bir kişi eksik.
 * Tam arama: ilk oyuncu A'da sabit tutulur, böylece bir bölüşümün aynası ayrıca denenmez (10 kişide 126).
 */
export function balance(ids, rating) {
  if (ids.length < 2) return { A: [...ids], B: [] };
  const [first, ...rest] = ids;
  const total = strength(ids, rating);
  const sizes = new Set([Math.floor(ids.length / 2), Math.ceil(ids.length / 2)]);
  let best = null;
  for (const size of sizes) {
    for (const chosen of combinations(rest, size - 1)) {
      const A = [first, ...chosen];
      const diff = Math.abs(total - 2 * strength(A, rating));
      if (!best || diff < best.diff) best = { A, diff };
    }
  }
  const inA = new Set(best.A);
  return { A: ids.filter((id) => inA.has(id)), B: ids.filter((id) => !inA.has(id)) };
}

/** Maça özel pozisyonlar (1–5). */
export const POSITIONS = ['Oyun kurucu', 'Şutör', 'Kısa forvet', 'Uzun forvet', 'Pivot'];

const stronger = (rating) => (a, b) => rating.get(b.playerId) - rating.get(a.playerId) || a.playerId - b.playerId;

/** Liste sırası: pozisyonu olanlar 1'den 5'e, sonra güce göre. players: [{ playerId, position }]. */
export const byRole = (players, rating) =>
  [...players].sort((a, b) => (a.position ?? 9) - (b.position ?? 9) || stronger(rating)(a, b));

/**
 * Sahadaki nokta (0–4 pozisyon noktaları, 5 ve sonrası kenar): pozisyonu olan kendi noktasına
 * (aynı pozisyonda güçlü olan), kalanlar boş noktalara güç sırasıyla. Map<playerId, spot>.
 */
export function courtSpots(players, rating) {
  const ordered = [...players].sort(stronger(rating));
  const spots = new Map();
  const taken = new Set();
  for (const p of ordered) {
    if (p.position && !taken.has(p.position - 1)) {
      spots.set(p.playerId, p.position - 1);
      taken.add(p.position - 1);
    }
  }
  let next = 0;
  for (const p of ordered) {
    if (spots.has(p.playerId)) continue;
    while (taken.has(next)) next += 1;
    spots.set(p.playerId, next);
    taken.add(next);
  }
  return spots;
}
