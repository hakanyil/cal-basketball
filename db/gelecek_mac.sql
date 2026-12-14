-- Sitenin kendi tabloları: planlanan (henüz oynanmamış) maçlar. Tekrar çalıştırılabilir.
-- Kayıt tool'unun tablolarına dokunmaz; yalnızca players'a başvurur.
-- Uygulama açılışında ve yayın kopyası üretilirken kendiliğinden uygulanır (app/db.py ensure_schema).

CREATE TABLE IF NOT EXISTS planned_games (
    id           serial PRIMARY KEY,
    starts_at    timestamptz NOT NULL,
    venue        text NOT NULL CHECK (length(btrim(venue)) > 0),
    team_a_name  text NOT NULL DEFAULT 'Siyah',
    team_b_name  text NOT NULL DEFAULT 'Beyaz',
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS planned_game_players (
    planned_game_id  integer NOT NULL REFERENCES planned_games(id) ON DELETE CASCADE,
    player_id        integer NOT NULL REFERENCES players(id),
    team             char(1) NOT NULL CHECK (team IN ('A', 'B')),
    PRIMARY KEY (planned_game_id, player_id)
);

-- Maça özel pozisyon (1 oyun kurucu … 5 pivot) ve takım kaptanı (15 Aralık 2026).
ALTER TABLE planned_game_players ADD COLUMN IF NOT EXISTS position smallint NULL CHECK (position BETWEEN 1 AND 5);
ALTER TABLE planned_game_players ADD COLUMN IF NOT EXISTS captain boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS planned_one_captain_per_team
    ON planned_game_players (planned_game_id, team) WHERE captain;

-- Sahanın Google Maps bağlantısı (isteğe bağlı; yoksa site saha adıyla arama açar).
ALTER TABLE planned_games ADD COLUMN IF NOT EXISTS maps_url text NULL;
