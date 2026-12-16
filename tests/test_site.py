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


def test_data_json() -> None:
    response = TestClient(app).get("/api/data.json")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"players", "games", "rosters", "events"}
    assert body["events"]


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
    assert exported == TestClient(app).get("/api/data.json").json()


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
