// Ham JSON -> hesaplarda kullanılan yapı.

/** Olaylar video süresiyle sıralanır, eşitlikte id ile. Süresi olmayanlar sona gider. */
export function byTime(a, b) {
  const at = a.time ?? Infinity;
  const bt = b.time ?? Infinity;
  return at === bt ? a.id - b.id : at - bt;
}

export function buildModel(raw) {
  const players = new Map(raw.players.map((p) => [p.id, p]));

  const games = raw.games
    .map((g) => ({
      id: g.id,
      date: g.game_date,
      teams: { A: g.team_a_name, B: g.team_b_name },
      videoId: g.youtube_video_id,
      finished: g.status === 'finished',
      roster: raw.rosters
        .filter((r) => r.game_id === g.id)
        .map((r) => ({ playerId: r.player_id, team: r.team, name: players.get(r.player_id).name })),
      events: raw.events
        .filter((e) => e.game_id === g.id)
        .map((e) => ({
          id: e.id,
          playerId: e.player_id,
          team: e.team,
          type: e.type,
          quarter: e.quarter,
          time: e.time,
        }))
        .sort(byTime),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

  return {
    players,
    games,
    finishedGames: games.filter((g) => g.finished),
    nameOf: (id) => players.get(id)?.name ?? '?',
  };
}

export const otherTeam = (team) => (team === 'A' ? 'B' : 'A');
