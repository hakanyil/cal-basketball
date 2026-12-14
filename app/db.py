"""Salt okunur bağlantı ve ham verinin okunması; yazma yalnızca planlanan maç tablolarına."""
from datetime import datetime
from typing import Any

import psycopg
from psycopg.rows import dict_row

from app import config

PLANNED_SCHEMA = config.ROOT / "db" / "gelecek_mac.sql"


def connect(read_only: bool = True) -> psycopg.Connection:
    """Varsayılan bağlantı yazmaya kapalıdır. Yazma yalnızca bu modüldeki planlanan maç fonksiyonlarında açılır."""
    return psycopg.connect(
        host=config.DB_HOST,
        port=config.DB_PORT,
        dbname=config.DB_NAME,
        user=config.DB_USER,
        password=config.DB_PASSWORD,
        options="-c default_transaction_read_only=on" if read_only else "",
        connect_timeout=5,
        row_factory=dict_row,
    )


def ensure_schema() -> None:
    """Sitenin kendi tablolarını kurar (yoksa). Kayıt tool'unun tablolarına dokunmaz."""
    with connect(read_only=False) as conn:
        conn.execute(PLANNED_SCHEMA.read_text(encoding="utf-8"))


def save_planned(
    game_id: int | None,
    starts_at: datetime,
    venue: str,
    maps_url: str | None,
    players: list[tuple[int, str, int | None, bool]],
) -> int | None:
    """Planlanan maçı ekler (game_id None) ya da kadrosuyla birlikte değiştirir. Maç yoksa None.

    players: (oyuncu id, takım, pozisyon 1–5 ya da None, kaptan mı).
    """
    with connect(read_only=False) as conn:
        if game_id is None:
            row = conn.execute(
                "INSERT INTO planned_games (starts_at, venue, maps_url) VALUES (%s, %s, %s) RETURNING id",
                (starts_at, venue, maps_url),
            ).fetchone()
        else:
            row = conn.execute(
                "UPDATE planned_games SET starts_at = %s, venue = %s, maps_url = %s, updated_at = now() "
                "WHERE id = %s RETURNING id",
                (starts_at, venue, maps_url, game_id),
            ).fetchone()
        if row is None:
            return None
        conn.execute("DELETE FROM planned_game_players WHERE planned_game_id = %s", (row["id"],))
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO planned_game_players (planned_game_id, player_id, team, position, captain) "
                "VALUES (%s, %s, %s, %s, %s)",
                [(row["id"], *player) for player in players],
            )
        return row["id"]


def delete_planned(game_id: int) -> bool:
    with connect(read_only=False) as conn:
        return conn.execute("DELETE FROM planned_games WHERE id = %s", (game_id,)).rowcount > 0


def load_data() -> dict[str, list[dict[str, Any]]]:
    """Sitenin ihtiyaç duyduğu bütün ham veri, tek bir anlık görüntüden."""
    with connect() as conn:
        conn.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
        players = conn.execute("SELECT id, name, active FROM players ORDER BY id").fetchall()
        games = conn.execute(
            """
            SELECT id, game_date, team_a_name, team_b_name, youtube_video_id, status
            FROM games ORDER BY game_date, id
            """
        ).fetchall()
        rosters = conn.execute(
            "SELECT game_id, player_id, team FROM game_players ORDER BY game_id, team, player_id"
        ).fetchall()
        events = conn.execute(
            """
            SELECT id, game_id, player_id, team, event_type AS type, quarter,
                   video_time_sec::float8 AS time
            FROM events
            ORDER BY game_id, video_time_sec NULLS LAST, id
            """
        ).fetchall()
        planned_games = conn.execute(
            "SELECT id, starts_at, venue, maps_url, team_a_name, team_b_name FROM planned_games ORDER BY starts_at, id"
        ).fetchall()
        planned_rosters = conn.execute(
            "SELECT planned_game_id, player_id, team, position, captain FROM planned_game_players "
            "ORDER BY planned_game_id, team, player_id"
        ).fetchall()
    return {
        "players": players,
        "games": games,
        "rosters": rosters,
        "events": events,
        "planned_games": planned_games,
        "planned_rosters": planned_rosters,
    }
