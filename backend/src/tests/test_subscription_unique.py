import unittest
from types import SimpleNamespace
from unittest.mock import patch

import jwt
from flask import Flask
from sqlalchemy.exc import IntegrityError


class _FakeQuery:
    def __init__(self, session):
        self._session = session

    def filter_by(self, **_kwargs):
        return self

    def first(self):
        return None


class _FakeSession:
    def __init__(self, *, raise_on_commit: bool):
        self._raise_on_commit = raise_on_commit

    def query(self, _model):
        return _FakeQuery(self)

    def add(self, _obj):
        return None

    def commit(self):
        if self._raise_on_commit:
            raise IntegrityError("insert", params={}, orig=Exception("uq_subscription_user_syllabus"))

    def rollback(self):
        return None


class SubscriptionUniqueTests(unittest.TestCase):
    def _make_app(self):
        app = Flask(__name__)
        app.config["TESTING"] = True
        app.config["DEBUG"] = True
        app.config["SECRET_KEY"] = "test-secret"
        return app

    def _make_jwt(self, user_id: int):
        return jwt.encode({"user_id": user_id}, "test-secret", algorithm="HS256")

    def test_duplicate_subscribe_returns_409_on_integrity_error(self):
        from api.controllers.public_controller import bp as public_bp

        app = self._make_app()
        app.register_blueprint(public_bp)
        client = app.test_client()

        token = self._make_jwt(user_id=123)

        fake_db = _FakeSession(raise_on_commit=True)

        # Stub syllabus_service.get_by_id to return a published syllabus
        fake_syllabus_service = SimpleNamespace(
            get_by_id=lambda syllabus_id: SimpleNamespace(
                syllabus_id=syllabus_id, lifecycle_status="PUBLISHED"
            )
        )

        with patch("api.controllers.public_controller.get_db_session", return_value=fake_db), patch(
            "api.controllers.public_controller.container"
        ) as fake_container:
            fake_container.syllabus_service.return_value = fake_syllabus_service

            resp = client.post(
                "/public/syllabi/1/subscribe",
                headers={"Authorization": f"Bearer {token}"},
            )

            self.assertEqual(resp.status_code, 409)
            payload = resp.get_json()
            self.assertFalse(payload["success"])


if __name__ == "__main__":
    unittest.main()

