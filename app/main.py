"""Yalnızca JSON ve statik dosya sunar, HTML üretmez. Yazma yalnızca planlanan maçlar için ve yalnızca yerelde."""
import logging
import mimetypes
import re
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any, Literal
from urllib.parse import urlsplit

import psycopg
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import AwareDatetime, BaseModel, Field, field_validator, model_validator

from app import config, db

# Windows kayıt defteri .js dosyalarını "text/plain" gösterebiliyor; ES modülleri bunu reddeder.
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("font/woff2", ".woff2")

logger = logging.getLogger("basketball_web")

@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    try:
        db.ensure_schema()
    except psycopg.Error:
        logger.exception("Planlanan maç tabloları kurulamadı")
    yield


app = FastAPI(title="Basket İstatistik", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)

# Yazma uçları yalnızca bu adlarla çağrılabilir: başka bir sitenin tarayıcı üzerinden
# (DNS rebinding) yerel sunucuya yazmasını engeller.
LOCAL_HOSTS = {"127.0.0.1", "localhost"}


def local_only(request: Request) -> None:
    if request.url.hostname not in LOCAL_HOSTS:
        raise HTTPException(status_code=400, detail="Yalnızca yerel sunucuda kullanılabilir.")


class PlannedPlayer(BaseModel):
    player_id: int
    team: Literal["A", "B"]
    position: int | None = Field(default=None, ge=1, le=5)
    captain: bool = False


# Saha bağlantısı yalnızca Google Maps olabilir: sayfada tıklanabilir link olarak gösterilir.
GOOGLE_HOST = re.compile(r"(www\.|maps\.)?google\.[a-z]{2,3}(\.[a-z]{2})?")


def is_maps_url(url: str) -> bool:
    parts = urlsplit(url)
    host = parts.hostname or ""
    if parts.scheme != "https":
        return False
    if host == "maps.app.goo.gl":
        return True
    if host == "goo.gl":
        return parts.path.startswith("/maps")
    return bool(GOOGLE_HOST.fullmatch(host)) and (host.startswith("maps.") or parts.path.startswith("/maps"))


class PlannedGame(BaseModel):
    starts_at: AwareDatetime
    venue: str = Field(max_length=100)
    maps_url: str | None = Field(default=None, max_length=500)
    players: list[PlannedPlayer]

    @field_validator("maps_url")
    @classmethod
    def maps_only(cls, value: str | None) -> str | None:
        value = (value or "").strip()
        if not value:
            return None
        if not is_maps_url(value):
            raise ValueError("Konum linki bir Google Maps bağlantısı olmalı (https://maps.app.goo.gl/…).")
        return value

    @field_validator("venue")
    @classmethod
    def venue_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Saha adı boş olamaz.")
        return value.strip()

    @model_validator(mode="after")
    def roster_is_valid(self) -> "PlannedGame":
        ids = [p.player_id for p in self.players]
        if len(ids) != len(set(ids)):
            raise ValueError("Bir oyuncu iki kez seçilmiş.")
        if {p.team for p in self.players} != {"A", "B"}:
            raise ValueError("İki takımda da en az bir oyuncu olmalı.")
        for team in ("A", "B"):
            if sum(p.captain for p in self.players if p.team == team) > 1:
                raise ValueError("Bir takımın tek kaptanı olabilir.")
        return self


@app.middleware("http")
async def revalidate(request: Request, call_next: Any) -> Response:
    """Tarayıcı her dosyayı sunucuya sorar; değişen dosya eski halinden gösterilmez."""
    response = await call_next(request)
    response.headers.setdefault("Cache-Control", "no-cache")
    return response


@app.get("/api/data.json")
def data() -> dict[str, Any]:
    try:
        # editable yalnızca yerel sunucuda gelir; yayın kopyasında yoktur, düzenleme düğmeleri gizlenir.
        return {**db.load_data(), "editable": True}
    except psycopg.Error:
        logger.exception("Veritabanı okunamadı")
        raise HTTPException(status_code=503, detail="Veritabanına bağlanılamadı.")


def save(game_id: int | None, game: PlannedGame) -> int:
    try:
        players = [(p.player_id, p.team, p.position, p.captain) for p in game.players]
        saved = db.save_planned(game_id, game.starts_at, game.venue, game.maps_url, players)
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(status_code=400, detail="Kayıtlı olmayan bir oyuncu seçilmiş.")
    except psycopg.Error:
        logger.exception("Planlanan maç kaydedilemedi")
        raise HTTPException(status_code=503, detail="Veritabanına yazılamadı.")
    if saved is None:
        raise HTTPException(status_code=404, detail="Maç bulunamadı.")
    return saved


@app.post("/api/planned-games", status_code=201, dependencies=[Depends(local_only)])
def create_planned(game: PlannedGame) -> dict[str, int]:
    return {"id": save(None, game)}


@app.put("/api/planned-games/{game_id}", dependencies=[Depends(local_only)])
def update_planned(game_id: int, game: PlannedGame) -> dict[str, int]:
    return {"id": save(game_id, game)}


@app.delete("/api/planned-games/{game_id}", status_code=204, dependencies=[Depends(local_only)])
def delete_planned(game_id: int) -> Response:
    try:
        deleted = db.delete_planned(game_id)
    except psycopg.Error:
        logger.exception("Planlanan maç silinemedi")
        raise HTTPException(status_code=503, detail="Veritabanına yazılamadı.")
    if not deleted:
        raise HTTPException(status_code=404, detail="Maç bulunamadı.")
    return Response(status_code=204)


app.mount("/", StaticFiles(directory=config.STATIC_DIR, html=True), name="static")
