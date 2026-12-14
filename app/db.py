"""Salt okunur bağlantı ve ham verinin okunması."""
from typing import Any

import psycopg
from psycopg.rows import dict_row

from app import config


def connect() -> psycopg.Connection:
    """Yazmaya kapalı bir bağlantı açar."""
    return psycopg.connect(
        host=config.DB_HOST,
        port=config.DB_PORT,
        dbname=config.DB_NAME,
        user=config.DB_USER,
        password=config.DB_PASSWORD,
        options="-c default_transaction_read_only=on",
        connect_timeout=5,
        row_factory=dict_row,
    )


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
    return {"players": players, "games": games, "rosters": rosters, "events": events}
