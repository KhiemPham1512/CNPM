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

    def first(self):
        return self._session._first(self._model, self._filters)


class _FakeSession:
    def __init__(self, objects):
        self._objects = objects
        self.commits = 0
        self.rollbacks = 0
        self.added = []

    def query(self, model):
        return _FakeQuery(model, self)

    def add(self, obj):
        if hasattr(obj, "log_id") and getattr(obj, "log_id") is None:
            obj.log_id = 1
        self.added.append(obj)

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1

    def _first(self, model, filters):
        key = getattr(model, "__name__", str(model))
        data = self._objects.get(key)
        if data is None:
            return None
        if all(getattr(data, k, None) == v for k, v in filters.items()):
            return data
        return None


class ArchiveEndpointTests(unittest.TestCase):
    def _make_app(self):
        app = Flask(__name__)
        app.config["TESTING"] = True
        app.config["DEBUG"] = True
        app.config["SECRET_KEY"] = "test-secret"
        return app

    def _make_jwt(self, user_id: int):
        return jwt.encode({"user_id": user_id}, "test-secret", algorithm="HS256")

    def test_archive_sets_archived_status(self):
        from api.controllers.admin_controller import bp as admin_bp
        from infrastructure.models.audit_log import AuditLog
        from infrastructure.models.syllabus import Syllabus
        from infrastructure.models.syllabus_version import SyllabusVersion

        now = datetime.now(timezone.utc)
        version = SyllabusVersion(
            version_id=10,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="PUBLISHED",
            submitted_at=None,
            approved_at=None,
            published_at=now,
            created_by=2,
            created_at=now,
        )
        syllabus = Syllabus(
            syllabus_id=1,
            subject_id=1,
            program_id=1,
            owner_lecturer_id=2,
            current_version_id=10,
            lifecycle_status="PUBLISHED",
            created_at=now,
        )

        fake_db = _FakeSession({"SyllabusVersion": version, "Syllabus": syllabus})

        app = self._make_app()
        app.register_blueprint(admin_bp)
        client = app.test_client()

        token = self._make_jwt(user_id=1)

        with patch("api.controllers.admin_controller.get_db_session", return_value=fake_db), patch(
            "api.utils.authz.get_db_session", return_value=fake_db
        ), patch("api.utils.authz.has_role", return_value=True), patch(
            "api.utils.authz.get_user_roles", return_value=["ADMIN"]
        ):
            resp = client.post(
                "/admin/publishing/10/archive",
                headers={"Authorization": f"Bearer {token}"},
            )

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(version.workflow_status, "ARCHIVED")
        self.assertEqual(syllabus.lifecycle_status, "ARCHIVED")
        self.assertTrue(any(isinstance(x, AuditLog) and x.action == "ARCHIVE_VERSION" for x in fake_db.added))


if __name__ == "__main__":
    unittest.main()

