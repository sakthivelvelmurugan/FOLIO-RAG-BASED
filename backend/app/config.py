import os
from pathlib import Path

from dotenv import load_dotenv
from slowapi import Limiter
from slowapi.util import get_remote_address

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")
DATA = Path(os.getenv("DATA_DIR", ROOT / "data"))
ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
LIMIT = 20 * 1024 * 1024
limiter = Limiter(key_func=get_remote_address)
