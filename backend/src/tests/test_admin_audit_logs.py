import unittest
from datetime import datetime, timezone
from unittest.mock import patch

import jwt
from flask import Flask


class _FakeQuery:
    def __init__(self, model, session):
        self._model = model
        self._session = session

    def filter(self, *_args, **_kwargs):
        return self

    def order_by(self, *_args, **_kwargs):
        return self

    def limit(self, _n):
        return self

    def all(self):
        return self._session._all(self._model)


class _FakeSession:
    def __init__(self, objects):
        self._objects = objects

    def query(self, model):
        return _FakeQuery(model, self)

    def _all(self, model):
        key = getattr(model, "__name__", str(model))
        data = self._objects.get(key, [])
        if not isinstance(data, list):
            return [data]
        return data


class AdminAuditLogsTests(unittest.TestCase):
    def _make_app(self):
        app = Flask(__name__)
        app.config["TESTING"] = True
        app.config["DEBUG"] = True
        app.config["SECRET_KEY"] = "test-secret"
        return app

    def _make_jwt(self, user_id: int):
        return jwt.encode({"user_id": user_id}, "test-secret", algorithm="HS256")

    def test_admin_can_list_audit_logs(self):
        from api.controllers.admin_controller import bp as admin_bp
        from infrastructure.models.audit_log import AuditLog

        now = datetime.now(timezone.utc)
        log = AuditLog(
            log_id=1,
            actor_user_id=1,
            action="AI_SUMMARY_REQUEST",
            entity_name="SyllabusVersion",
            entity_id="10",
            detail="endpoint=/ai/summary; job_id=1",
            created_at=now,
        )

        fake_db = _FakeSession({"AuditLog": [log]})

        app = self._make_app()
        app.register_blueprint(admin_bp)
        client = app.test_client()

        token = self._make_jwt(user_id=1)

        with patch("api.controllers.admin_controller.get_db_session", return_value=fake_db), patch(
            "api.utils.authz.get_db_session", return_value=fake_db
        ), patch("api.utils.authz.has_role", return_value=True), patch(
            "api.utils.authz.get_user_roles", return_value=["ADMIN"]
        ):
            resp = client.get(
                "/admin/audit-logs?limit=10",
                headers={"Authorization": f"Bearer {token}"},
            )

        self.assertEqual(resp.status_code, 200)
        payload = resp.get_json()
        self.assertTrue(payload["success"])
        self.assertEqual(len(payload["data"]), 1)
        self.assertEqual(payload["data"][0]["log_id"], 1)


if __name__ == "__main__":
    unittest.main()

