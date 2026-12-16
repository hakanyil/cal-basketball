"""API ve hesap testleri.

Hesaplar tarayıcıda çalıştığı için (static/js/stats) testleri de Edge içinde koşar.
Beklenen değerler CLAUDE.md Bölüm 5.5'tir (game_id = 1); maç kayıt tool'unda
düzeltilirse ikisi birlikte yenilenmelidir.
"""
import json
import socket
import threading
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import psycopg
import pytest
import uvicorn
from fastapi.testclient import TestClient

from app import db
from app.export import export
from app.main import app


@pytest.fixture(scope="module", autouse=True)
def planned_tables() -> None:
    """TestClient uygulama açılışını (lifespan) çalıştırmaz; sitenin kendi tabloları burada kurulur."""
    db.ensure_schema()


def test_data_json() -> None:
    response = TestClient(app).get("/api/data.json")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"players", "games", "rosters", "events", "planned_games", "planned_rosters", "editable"}
    assert body["events"]
    assert body["editable"] is True


def test_connection_is_read_only() -> None:
    with db.connect() as conn, pytest.raises(psycopg.errors.ReadOnlySqlTransaction):
        conn.execute("UPDATE players SET name = name WHERE false")


@pytest.mark.parametrize("name", ["index", "genel", "maclar", "mac", "oyuncu", "istatistik", "karsilastir"])
def test_pages_exist(name: str) -> None:
    assert TestClient(app).get(f"/{name}.html").status_code == 200


def test_export_writes_static_copy(tmp_path: Path) -> None:
    target = tmp_path / "yayin"
    export(target)
    assert (target / "index.html").is_file()
    exported = json.loads((target / "api" / "data.json").read_text(encoding="utf-8"))
    served = TestClient(app).get("/api/data.json").json()
    assert served.pop("editable") is True  # yayında düzenleme düğmeleri görünmez
    assert exported == served


def planned_body(player_ids: list[int], venue: str = "Test sahası") -> dict[str, Any]:
    half = len(player_ids) // 2
    return {
        "starts_at": "2030-01-02T17:30:00+00:00",
        "venue": venue,
        "players": [{"player_id": pid, "team": "A" if i < half else "B"} for i, pid in enumerate(player_ids)],
    }


def test_planned_game_crud() -> None:
    client = TestClient(app, base_url="http://127.0.0.1")
    ids = [p["id"] for p in client.get("/api/data.json").json()["players"]][:4]

    created = client.post("/api/planned-games", json=planned_body(ids))
    assert created.status_code == 201
    game_id = created.json()["id"]
    try:
        body = client.get("/api/data.json").json()
        game = next(g for g in body["planned_games"] if g["id"] == game_id)
        assert game["venue"] == "Test sahası"
        assert game["starts_at"].startswith("2030-01-02T")
        assert sorted(r["player_id"] for r in body["planned_rosters"] if r["planned_game_id"] == game_id) == sorted(ids)

        rows = {r["player_id"]: r for r in body["planned_rosters"] if r["planned_game_id"] == game_id}
        assert rows[ids[0]]["position"] is None and rows[ids[0]]["captain"] is False

        with_roles = planned_body(ids)
        with_roles["players"][0] |= {"position": 1, "captain": True}
        with_roles["players"][2] |= {"position": 5}
        with_roles["maps_url"] = "  https://maps.app.goo.gl/AbC123  "
        assert client.put(f"/api/planned-games/{game_id}", json=with_roles).status_code == 200
        rows = {r["player_id"]: r for r in client.get("/api/data.json").json()["planned_rosters"]
                if r["planned_game_id"] == game_id}
        assert (rows[ids[0]]["position"], rows[ids[0]]["captain"]) == (1, True)
        assert (rows[ids[2]]["position"], rows[ids[2]]["captain"]) == (5, False)
        game = next(g for g in client.get("/api/data.json").json()["planned_games"] if g["id"] == game_id)
        assert game["maps_url"] == "https://maps.app.goo.gl/AbC123"

        updated = client.put(f"/api/planned-games/{game_id}", json=planned_body(ids[:2], venue="Yeni saha"))
        assert updated.status_code == 200
        body = client.get("/api/data.json").json()
        assert next(g for g in body["planned_games"] if g["id"] == game_id)["venue"] == "Yeni saha"
        assert sorted(r["player_id"] for r in body["planned_rosters"] if r["planned_game_id"] == game_id) == sorted(ids[:2])
    finally:
        assert client.delete(f"/api/planned-games/{game_id}").status_code == 204
    assert all(g["id"] != game_id for g in client.get("/api/data.json").json()["planned_games"])
    assert client.delete(f"/api/planned-games/{game_id}").status_code == 404


def test_planned_game_rejects_bad_roster() -> None:
    client = TestClient(app, base_url="http://127.0.0.1")
    ids = [p["id"] for p in client.get("/api/data.json").json()["players"]][:2]
    twice = planned_body(ids)
    twice["players"].append({"player_id": ids[0], "team": "B"})
    one_team = planned_body(ids)
    for p in one_team["players"]:
        p["team"] = "A"
    missing = planned_body([ids[0], 999_999])
    ids4 = [p["id"] for p in client.get("/api/data.json").json()["players"]][:4]
    two_captains = planned_body(ids4)
    for p in two_captains["players"][:2]:  # ikisi de A
        p["captain"] = True
    bad_position = planned_body(ids)
    bad_position["players"][0]["position"] = 6
    for url in ["javascript:alert(1)", "https://evil.example/maps", "http://maps.app.goo.gl/x", "https://google.com.evil.example/maps"]:
        assert client.post("/api/planned-games", json=planned_body(ids) | {"maps_url": url}).status_code == 422, url
    assert client.post("/api/planned-games", json=two_captains).status_code == 422
    assert client.post("/api/planned-games", json=bad_position).status_code == 422
    assert client.post("/api/planned-games", json=twice).status_code == 422
    assert client.post("/api/planned-games", json=one_team).status_code == 422
    assert client.post("/api/planned-games", json=planned_body(ids, venue="  ")).status_code == 422
    assert client.post("/api/planned-games", json=missing).status_code == 400
    assert client.post("/api/planned-games", json=planned_body(ids), headers={"Host": "evil.example"}).status_code == 400


@pytest.fixture(scope="module")
def server_url() -> Iterator[str]:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        time.sleep(0.05)
    yield f"http://127.0.0.1:{port}"
    server.should_exit = True
    thread.join()


COMPUTE = """
async () => {
  const { loadModel } = await import('./js/data.js');
  const game_ = await import('./js/stats/game.js');
  const flow_ = await import('./js/stats/flow.js');
  const links = await import('./js/stats/links.js');
  const m = await import('./js/stats/metrics.js');

  const model = await loadModel();
  const game = model.games.find((g) => g.id === 1);
  const summary = game_.teamSummary(game);
  const flow = flow_.scoreFlow(game);
  const round = (v) => Math.round(v * 10) / 10;

  const team = (code) => {
    const s = summary[code];
    return {
      score: m.pts(s.line),
      quarters: game_.quarterScores(game).map((q) => q[code]),
      shots: [m.fgm(s.line), m.fga(s.line)],
      efg: round(m.efgPct(s.line)),
      orb: [s.line.orb, round(s.orbRate)],
      tov: [s.line.tov, round(s.tovRate)],
      ast: [s.line.ast, round(s.astRate)],
      rating: round(s.offRating),
      possessions: s.ownPossessions,
    };
  };
  const player = (name) => {
    const { line } = game_.playerLines(game).find((r) => r.name === name);
    return [m.pts(line), m.reb(line), round(m.efgPct(line)), m.efficiency(line), round(m.gameScore(line))];
  };
  const lead = (code) => {
    const p = flow_.biggestLead(flow, code);
    return [p.lead, p.a, p.b];
  };
  const run = flow_.longestRun(flow);
  const assists = links.assistLinks(game.events);
  const steals = links.stealLinks(game.events);

  return {
    A: team('A'),
    B: team('B'),
    possessions: summary.possessions,
    leadChanges: flow_.leadChanges(flow),
    leadA: lead('A'),
    leadB: lead('B'),
    run: [run.team, run.points, run.quarter],
    assists: [assists.pairs.length, assists.unmatched],
    steals: [steals.pairs.length, steals.unmatched],
    players: Object.fromEntries(['Bartu', 'BatuG', 'Deniz', 'Serdar'].map((n) => [n, player(n)])),
  };
}
"""

EXPECTED = {
    "A": {"score": 61, "quarters": [18, 15, 8, 20], "shots": [28, 85], "efg": 35.9, "orb": [21, 50.0],
          "tov": [16, 15.8], "ast": [18, 64.3], "rating": 79.2, "possessions": 80},
    "B": {"score": 49, "quarters": [13, 8, 14, 14], "shots": [24, 58], "efg": 42.2, "orb": [10, 43.5],
          "tov": [26, 31.0], "ast": [10, 41.7], "rating": 63.6, "possessions": 74},
    "possessions": 77,
    "leadChanges": 1,
    "leadA": [13, 48, 35],
    "leadB": [2, 0, 2],
    "run": ["B", 10, 3],
    "assists": [28, 0],
    "steals": [34, 0],
    "players": {
        "Bartu": [25, 5, 40.3, 7, 6.9],
        "BatuG": [16, 16, 34.8, 21, 15.2],
        "Deniz": [24, 12, 63.2, 31, 21.0],
        "Serdar": [2, 7, 9.1, -5, -5.5],
    },
}


def run_in_browser(server_url: str, script: str, arg: Any = None) -> Any:
    sync_api = pytest.importorskip("playwright.sync_api")
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        page = browser.new_page()
        page.goto(f"{server_url}/index.html")
        result = page.evaluate(script, arg)
        browser.close()
    return result


def synthetic(rosters: list[dict[str, list[int]]], made: list[dict[int, int]]) -> dict[str, list[dict[str, Any]]]:
    """DB'siz ham veri: rosters[i] i. maçın kadrosu, made[i] oyuncu başına 2'lik isabet sayısı."""
    ids = sorted({pid for roster in rosters for team in roster.values() for pid in team})
    events: list[dict[str, Any]] = []
    for game_id, (roster, counts) in enumerate(zip(rosters, made), start=1):
        team_of = {pid: team for team, pids in roster.items() for pid in pids}
        for pid, n in counts.items():
            for _ in range(n):
                events.append({"id": len(events) + 1, "game_id": game_id, "player_id": pid, "team": team_of[pid],
                               "type": "fg2_made", "quarter": 1, "time": float(len(events))})
    return {
        "players": [{"id": pid, "name": f"P{pid}", "active": True} for pid in ids],
        "games": [{"id": i, "game_date": f"2026-11-{i:02d}", "team_a_name": "Siyah", "team_b_name": "Beyaz",
                   "youtube_video_id": None, "status": "finished"} for i in range(1, len(rosters) + 1)],
        "rosters": [{"game_id": i, "player_id": pid, "team": team}
                    for i, roster in enumerate(rosters, start=1) for team, pids in roster.items() for pid in pids],
        "events": events,
    }


FORM = """
async (raws) => {
  const { buildModel } = await import('./js/stats/model.js');
  const { seasonStats, form } = await import('./js/stats/season.js');
  const { pts } = await import('./js/stats/metrics.js');
  return raws.map((raw) => form(seasonStats(buildModel(raw))[0], [{ key: 'pts', value: pts }]));
}
"""


def test_form_compares_last_three_games(server_url: str) -> None:
    roster = {"A": [1], "B": [2]}
    four = synthetic([roster] * 4, [{1: 1}, {1: 2}, {1: 3}, {1: 4}])  # 2, 4, 6, 8 sayı
    three = synthetic([roster] * 3, [{1: 1}, {1: 2}, {1: 3}])
    assert run_in_browser(server_url, FORM, [four, three]) == [
        [{"key": "pts", "recent": 6, "overall": 5, "delta": 1}],
        [{"key": "pts", "recent": None, "overall": 4, "delta": None}],  # 3 maç: kıyas yok, ortalama var
    ]


TEAMMATES = """
async (raw) => {
  const { buildModel } = await import('./js/stats/model.js');
  const { seasonStats, teammates } = await import('./js/stats/season.js');
  const p1 = seasonStats(buildModel(raw)).find((s) => s.id === 1);
  const rounded = (list) => list.map((m) => ({ ...m, harmony: Math.round(m.harmony * 100) / 100 }));
  return [rounded(teammates(p1)), rounded(teammates(p1, 1))];
}
"""


def test_teammates_counts_games_on_same_team(server_url: str) -> None:
    raw = synthetic(
        [{"A": [1, 2], "B": [3, 4]}, {"A": [1, 2], "B": [3, 4]}, {"A": [1, 3], "B": [2, 4]}],
        [{1: 1}, {3: 1}, {1: 1}],  # A, B, A kazanır; her maç 2-0
    )
    # 1. maçta P1'in isabetinden 0,5 sn önce P2'nin asisti: P2 → P1.
    raw["events"].append({"id": 99, "game_id": 1, "player_id": 2, "team": "A", "type": "assist", "quarter": 1, "time": -0.5})
    # Uyum = 0,40 × galibiyet % + 0,35 × (50 + 2,5 × maç başı fark) + 0,25 × (maç başı karşılıklı asist / 3 × 100)
    # P2: 0,4×50 + 0,35×50 + 0,25×16,67 = 41,67 · P3: 0,4×100 + 0,35×55 + 0 = 59,25
    p2 = {"id": 2, "name": "P2", "played": 2, "wins": 1, "losses": 1, "margin": 0, "given": 0, "received": 1,
          "harmony": 41.67}
    p3 = {"id": 3, "name": "P3", "played": 1, "wins": 1, "losses": 0, "margin": 2, "given": 0, "received": 0,
          "harmony": 59.25}
    assert run_in_browser(server_url, TEAMMATES, raw) == [[p2], [p3, p2]]


def test_stats_match_reference_values(server_url: str) -> None:
    sync_api = pytest.importorskip("playwright.sync_api")
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        page = browser.new_page()
        page.goto(f"{server_url}/istatistik.html")
        result = page.evaluate(COMPUTE)
        browser.close()
    assert result == EXPECTED


# --- Gelecek maç: dengeleme, kalan süre, sahada diziliş ---

PLANNING = """
async (raw) => {
  const { buildModel } = await import('./js/stats/model.js');
  const t = await import('./js/stats/teams.js');
  const rating = (o) => new Map(Object.entries(o).map(([k, v]) => [Number(k), v]));
  const model = buildModel(raw);
  const r = t.ratings(model);
  const at = (iso) => t.nextPlanned(model, new Date(iso))?.id ?? null;
  return {
    even: t.balance([1, 2, 3, 4], rating({ 1: 10, 2: 8, 3: 6, 4: 4 })),
    odd: t.balance([1, 2, 3], rating({ 1: 10, 2: 6, 3: 5 })),
    fresh: t.balance([1, 2, 3, 4], rating({ 1: 10, 2: 8, 3: 6, 4: 4 }), new Map([[1, 'B'], [4, 'B'], [2, 'A'], [3, 'A']])),
    forced: t.balance([1, 2], rating({ 1: 10, 2: 8 }), new Map([[1, 'A'], [2, 'B']])),
    ratings: [r.get(1), r.get(2), r.get(3)],
    next: [at('2030-01-01T00:00:00Z'), at('2030-01-02T20:00:00Z'), at('2030-01-02T21:00:00Z')],
    roster: model.planned[0].roster,
  };
}
"""


def test_balance_and_next_planned(server_url: str) -> None:
    raw = synthetic([{"A": [1], "B": [2]}] * 2, [{1: 1}, {1: 3}])  # P1: 2 ve 6 sayı, P2: 0
    raw["players"].append({"id": 3, "name": "P3", "active": True})  # hiç maçı yok
    raw["planned_games"] = [{"id": 7, "starts_at": "2030-01-02T17:30:00+00:00", "venue": "Saha",
                             "team_a_name": "Siyah", "team_b_name": "Beyaz"}]
    raw["planned_rosters"] = [{"planned_game_id": 7, "player_id": 3, "team": "B", "position": None, "captain": False}]
    result = run_in_browser(server_url, PLANNING, raw)
    assert result["even"] == {"A": [1, 4], "B": [2, 3]}
    assert result["odd"] == {"A": [1], "B": [2, 3]}
    # Önceki maç {1,4} – {2,3} (aynası): en dengeli bölüşüm elenir, sıradaki en iyi {1,3} – {2,4} gelir.
    assert result["fresh"] == {"A": [1, 3], "B": [2, 4]}
    assert result["forced"] == {"A": [1], "B": [2]}  # başka bölüşüm yoksa aynısı
    # Güç = maç başı Game Score: P1 iki maçta 2 ve 6 sayı (4 isabet, 4 deneme) → (8 + 1,6 − 2,8) / 2 = 3,4
    assert result["ratings"] == [pytest.approx(3.4), 0, pytest.approx(1.7)]  # P3: grup ortalaması
    assert result["next"] == [7, 7, None]  # başlangıçtan 3 saat sonra düşer
    assert result["roster"] == [{"playerId": 3, "team": "B", "name": "P3", "position": None, "captain": False}]


TIME_LEFT = """
() => import('./js/format.js').then((f) => {
  const now = new Date('2030-01-01T16:29:15Z');
  return [f.timeLeft('2030-01-02T17:30:00Z', now), f.timeLeft('2030-01-01T16:29:14Z', now), f.countdown('2030-01-02T17:30:00Z', now)];
})
"""


def test_time_left_counts_seconds(server_url: str) -> None:
    left, past, text = run_in_browser(server_url, TIME_LEFT)
    assert left == {"days": 1, "hours": 1, "minutes": 0, "seconds": 45}
    assert past is None
    assert text == "1g 01s 00dk"


SPOTS = """
() => import('./js/stats/teams.js').then((t) => {
  const rating = new Map([[1, 10], [2, 9], [3, 8], [4, 7], [5, 6], [6, 5]]);
  const players = [1, 2, 3, 4, 5, 6].map((id) => ({ playerId: id, position: id === 2 || id === 4 ? 5 : null }));
  return {
    spots: Object.fromEntries(t.courtSpots(players, rating)),
    order: t.byRole(players, rating).map((p) => p.playerId),
  };
})
"""


def test_court_spots_follow_position_then_strength(server_url: str) -> None:
    result = run_in_browser(server_url, SPOTS)
    # İki pivottan güçlüsü (2) pivot noktasına; 4 kalanlarla güç sırasına girer; altıncı oyuncu kenara (5).
    assert result["spots"] == {"1": 0, "2": 4, "3": 1, "4": 2, "5": 3, "6": 5}
    assert result["order"] == [2, 4, 1, 3, 5, 6]  # pozisyonu olanlar önce, sonra güç
