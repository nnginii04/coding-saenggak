import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app

EXAMPLE = Path(__file__).resolve().parents[2] / "examples" / "grade-manager.json"
client = TestClient(app)


def test_health():
    assert client.get("/health").json() == {"ok": True}


def test_verify_endpoint_accepts_example():
    body = json.loads(EXAMPLE.read_text(encoding="utf-8"))
    r = client.post("/api/verify", json=body)
    assert r.status_code == 200 and r.json() == {"ok": True, "failures": []}


def test_unknown_workbook_404(tmp_path, monkeypatch):
    monkeypatch.setattr("app.store.DB_PATH", str(tmp_path / "t.db"))
    assert client.get("/api/workbooks/nope").status_code == 404
