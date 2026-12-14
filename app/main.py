"""Yalnızca JSON ve statik dosya sunar, HTML üretmez."""
import logging
import mimetypes
from typing import Any

import psycopg
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles

from app import config, db

# Windows kayıt defteri .js dosyalarını "text/plain" gösterebiliyor; ES modülleri bunu reddeder.
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("font/woff2", ".woff2")

logger = logging.getLogger("basketball_web")

app = FastAPI(title="Basket İstatistik", docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def revalidate(request: Request, call_next: Any) -> Response:
    """Tarayıcı her dosyayı sunucuya sorar; değişen dosya eski halinden gösterilmez."""
    response = await call_next(request)
    response.headers.setdefault("Cache-Control", "no-cache")
    return response


@app.get("/api/data.json")
def data() -> dict[str, list[dict[str, Any]]]:
    try:
        return db.load_data()
    except psycopg.Error:
        logger.exception("Veritabanı okunamadı")
        raise HTTPException(status_code=503, detail="Veritabanına bağlanılamadı.")


app.mount("/", StaticFiles(directory=config.STATIC_DIR, html=True), name="static")
