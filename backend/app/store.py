"""SQLite 저장소. MVP는 테이블 하나."""
import os
import secrets
import sqlite3
from datetime import datetime, timezone

from .schemas import Workbook

DB_PATH = os.environ.get("DB_PATH", "workbooks.db")


def _conn() -> sqlite3.Connection:
    c = sqlite3.connect(DB_PATH)
    c.execute("CREATE TABLE IF NOT EXISTS workbooks (slug TEXT PRIMARY KEY, json TEXT NOT NULL, created_at TEXT NOT NULL)")
    return c


def save(wb: Workbook) -> str:
    slug = secrets.token_urlsafe(6)
    with _conn() as c:
        c.execute("INSERT INTO workbooks VALUES (?, ?, ?)",
                  (slug, wb.model_dump_json(), datetime.now(timezone.utc).isoformat()))
    return slug


def load(slug: str) -> Workbook | None:
    with _conn() as c:
        row = c.execute("SELECT json FROM workbooks WHERE slug = ?", (slug,)).fetchone()
    return Workbook.model_validate_json(row[0]) if row else None
