from unittest.mock import Mock
import importlib
from fastapi.testclient import TestClient
from sqlalchemy.exc import ProgrammingError


def test_missing_schema_logs_only_error_class_and_sqlstate(monkeypatch):
    main = importlib.import_module("app.main")
    log = Mock()
    monkeypatch.setattr(main, "logger", log)
    app = main.create_app()

    class MissingColumn(Exception):
        sqlstate = "42703"

    @app.get("/fixture-database-error")
    def failure():
        raise ProgrammingError("sensitive SQL", {"private": "customer-data"}, MissingColumn("private connection"))

    with TestClient(app) as client:
        response = client.get("/fixture-database-error")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "DATABASE_UNAVAILABLE"
    log.error.assert_called_once_with("Database request failed: class=%s sqlstate=%s", "ProgrammingError", "42703")
    assert "sensitive" not in response.text and "customer-data" not in response.text
