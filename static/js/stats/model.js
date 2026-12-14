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

  // Eski yayın kopyalarında planlanan maç anahtarları yoktur.
  const plannedRosters = raw.planned_rosters ?? [];
  const planned = (raw.planned_games ?? [])
    .map((p) => ({
      id: p.id,
      startsAt: p.starts_at,
      venue: p.venue,
      mapsUrl: p.maps_url ?? null,
      teams: { A: p.team_a_name, B: p.team_b_name },
      roster: plannedRosters
        .filter((r) => r.planned_game_id === p.id)
        .map((r) => ({
          playerId: r.player_id,
          team: r.team,
          name: players.get(r.player_id).name,
          position: r.position ?? null,
          captain: r.captain === true,
        })),
    }))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.id - b.id);

  return {
    players,
    games,
    finishedGames: games.filter((g) => g.finished),
    planned,
    // Yalnızca yerel sunucu true gönderir; yayın kopyasında planlama düğmeleri gizlenir.
    editable: raw.editable === true,
    nameOf: (id) => players.get(id)?.name ?? '?',
  };
}

export const otherTeam = (team) => (team === 'A' ? 'B' : 'A');
