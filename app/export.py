"""Yayınlanacak statik kopyayı üretir: `static/` + `api/data.json` → `yayin/`."""
import json
import shutil
from pathlib import Path

import psycopg
from fastapi.encoders import jsonable_encoder

from app import config, db

OUTPUT_DIR: Path = config.ROOT / "yayin"


def export(target: Path = OUTPUT_DIR) -> dict[str, int]:
    """Kopyayı baştan yazar; her tablodaki satır sayısını döndürür."""
    # Veri önce okunur: veritabanı kapalıysa eldeki kopya bozulmaz.
    db.ensure_schema()
    data = db.load_data()
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(config.STATIC_DIR, target)
    api_dir = target / "api"
    api_dir.mkdir()
    (api_dir / "data.json").write_text(
        json.dumps(jsonable_encoder(data), ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    # Cloudflare ayarı: linki bilen girer ama site arama motorlarında çıkmaz.
    (target / "_headers").write_text("/*\n  X-Robots-Tag: noindex\n", encoding="utf-8")
    return {name: len(rows) for name, rows in data.items()}


if __name__ == "__main__":
    try:
        counts = export()
    except psycopg.Error as error:
        raise SystemExit(f"Veritabani okunamadi, PostgreSQL acik mi?\n{error}")
    print(f"Hazir: {OUTPUT_DIR}")
    print(f"{counts['games']} mac, {counts['players']} oyuncu, {counts['events']} olay")
