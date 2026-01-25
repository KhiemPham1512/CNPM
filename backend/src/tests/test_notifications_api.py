import unittest
from datetime import datetime, timezone
from unittest.mock import patch

import jwt
from flask import Flask


class _FakeQuery:
    def __init__(self, model, session):
        self._model = model
        self._session = session
        self._filters = {}

    def filter_by(self, **kwargs):
        self._filters.update(kwargs)
        return self

    def order_by(self, *_args, **_kwargs):
        return self

    def first(self):
        return self._session._first(self._model, self._filters)

    def all(self):
        return self._session._all(self._model, self._filters)


class _FakeSession:
    def __init__(self, objects):
        # objects: dict of model_name -> list/obj
        self._objects = objects
        self._deleted = []
        self._commits = 0
        self._rollbacks = 0

    def query(self, model):
        return _FakeQuery(model, self)

    def delete(self, obj):
        self._deleted.append(obj)

    def commit(self):
        self._commits += 1

    def rollback(self):
        self._rollbacks += 1

    def _first(self, model, filters):
        key = getattr(model, "__name__", str(model))
        data = self._objects.get(key)
        if data is None:
            return None
        if isinstance(data, list):
            for item in data:
                if all(getattr(item, k, None) == v for k, v in filters.items()):
                    return item
            return None
        if all(getattr(data, k, None) == v for k, v in filters.items()):
            return data
        return None

    def _all(self, model, filters):
        key = getattr(model, "__name__", str(model))
        data = self._objects.get(key, [])
        if not isinstance(data, list):
            data = [data]
        out = []
        for item in data:
            if all(getattr(item, k, None) == v for k, v in filters.items()):
                out.append(item)
        return out


class NotificationsApiTests(unittest.TestCase):
    def _make_app(self):
        app = Flask(__name__)
        app.config["TESTING"] = True
        app.config["DEBUG"] = True
        app.config["SECRET_KEY"] = "test-secret"
        return app

    def _make_jwt(self, user_id: int):
        return jwt.encode({"user_id": user_id}, "test-secret", algorithm="HS256")

    def test_list_notifications_only_returns_current_user(self):
        from api.controllers.notification_controller import bp as notification_bp
        from infrastructure.models.notification import Notification

        app = self._make_app()
        app.register_blueprint(notification_bp)
        client = app.test_client()

        now = datetime.now(timezone.utc)
        n1 = Notification(
            noti_id=1,
            user_id=1,
            type="WORKFLOW",
            title="A",
            body="B",
            ref_entity="syllabus",
            ref_id="10",
            is_read=False,
            created_at=now,
        )
        n2 = Notification(
            noti_id=2,
            user_id=2,
            type="WORKFLOW",
            title="C",
            body="D",
            ref_entity="syllabus",
            ref_id="11",
            is_read=False,
            created_at=now,
        )

        fake_db = _FakeSession({"Notification": [n1, n2]})
        token = self._make_jwt(user_id=1)

        with patch("api.controllers.notification_controller.get_db_session", return_value=fake_db):
            resp = client.get("/notifications", headers={"Authorization": f"Bearer {token}"})
            self.assertEqual(resp.status_code, 200)
            payload = resp.get_json()
            self.assertTrue(payload["success"])
            self.assertEqual(len(payload["data"]), 1)
            self.assertEqual(payload["data"][0]["noti_id"], 1)
            self.assertEqual(payload["data"][0]["user_id"], 1)

    def test_mark_notifications_read_only_updates_owned(self):
        from api.controllers.notification_controller import bp as notification_bp
        from infrastructure.models.notification import Notification

        app = self._make_app()
        app.register_blueprint(notification_bp)
        client = app.test_client()

        now = datetime.now(timezone.utc)
        owned = Notification(
            noti_id=1,
            user_id=1,
            type="WORKFLOW",
            title="A",
            body="B",
            ref_entity=None,
            ref_id=None,
            is_read=False,
            created_at=now,
        )
        other = Notification(
            noti_id=2,
            user_id=2,
            type="WORKFLOW",
            title="C",
            body="D",
            ref_entity=None,
            ref_id=None,
            is_read=False,
            created_at=now,
        )

        fake_db = _FakeSession({"Notification": [owned, other]})
        token = self._make_jwt(user_id=1)

        with patch("api.controllers.notification_controller.get_db_session", return_value=fake_db):
            resp = client.post(
                "/notifications/read",
                json={"noti_ids": [1]},
                headers={"Authorization": f"Bearer {token}"},
            )
            self.assertEqual(resp.status_code, 200)
            self.assertTrue(owned.is_read)
            self.assertFalse(other.is_read)

            payload = resp.get_json()
            self.assertTrue(payload["success"])
            self.assertEqual(payload["data"]["updated"], 1)
            self.assertEqual(fake_db._commits, 1)

    def test_delete_notification_denies_cross_user(self):
        from api.controllers.notification_controller import bp as notification_bp
        from infrastructure.models.notification import Notification

        app = self._make_app()
        app.register_blueprint(notification_bp)
        client = app.test_client()

        now = datetime.now(timezone.utc)
        other = Notification(
            noti_id=2,
            user_id=2,
            type="WORKFLOW",
            title="C",
            body="D",
            ref_entity=None,
            ref_id=None,
            is_read=False,
            created_at=now,
        )

        fake_db = _FakeSession({"Notification": [other]})
        token = self._make_jwt(user_id=1)

        with patch("api.controllers.notification_controller.get_db_session", return_value=fake_db):
            resp = client.delete("/notifications/2", headers={"Authorization": f"Bearer {token}"})
            self.assertEqual(resp.status_code, 404)
            self.assertEqual(fake_db._commits, 0)
            self.assertEqual(len(fake_db._deleted), 0)


if __name__ == "__main__":
    unittest.main()

