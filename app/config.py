"""`.env` okuma. Ortamda zaten tanımlı değişkenler ezilmez."""
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

DB_HOST: str = os.getenv("DB_HOST", "localhost")
DB_PORT: str = os.getenv("DB_PORT", "5432")
DB_NAME: str = os.getenv("DB_NAME", "basketball_stats")
DB_USER: str = os.getenv("DB_USER", "basket_app")
DB_PASSWORD: str = os.getenv("DB_PASSWORD", "")

STATIC_DIR: Path = ROOT / "static"
