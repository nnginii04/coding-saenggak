"""SQLite 저장소. MVP는 테이블 하나. 학습자 코드도 같이 저장해 사다리 화면에서 바로 위치를 찾게 한다."""
import os
import secrets
import sqlite3
from datetime import datetime, timezone

from .schemas import Ladder

DB_PATH = os.environ.get("DB_PATH", "ladders.db")


def _conn() -> sqlite3.Connection:
    c = sqlite3.connect(DB_PATH)
    c.execute("CREATE TABLE IF NOT EXISTS ladders (slug TEXT PRIMARY KEY, json TEXT NOT NULL, "
              "learner_code TEXT, created_at TEXT NOT NULL)")
    return c


def save(ladder: Ladder, learner_code: str | None = None) -> str:
    slug = secrets.token_urlsafe(6)
    with _conn() as c:
        c.execute("INSERT INTO ladders VALUES (?, ?, ?, ?)",
                  (slug, ladder.model_dump_json(), learner_code, datetime.now(timezone.utc).isoformat()))
    return slug


def load(slug: str) -> tuple[Ladder, str | None] | None:
    with _conn() as c:
        row = c.execute("SELECT json, learner_code FROM ladders WHERE slug = ?", (slug,)).fetchone()
    return (Ladder.model_validate_json(row[0]), row[1]) if row else None
