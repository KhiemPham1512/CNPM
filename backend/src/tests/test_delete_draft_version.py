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

    def filter(self, *_args, **_kwargs):
        # Best-effort: ignore complex filters in unit test
        return self

    def first(self):
        return self._session._first(self._model, self._filters)

    def all(self):
        return self._session._all(self._model, self._filters)

    def delete(self, **_kwargs):
        return self._session._delete(self._model, self._filters)

    def count(self):
        return self._session._count(self._model, self._filters)


class _FakeSession:
    def __init__(self, *, objects, lists, counts):
        self._objects = objects
        self._lists = lists
        self._counts = counts
        self.deleted = []
        self.commits = 0
        self.rollbacks = 0
        self.added = []

    def query(self, model):
        return _FakeQuery(model, self)

    def delete(self, obj):
        self.deleted.append(obj)

    def add(self, obj):
        self.added.append(obj)

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1

    def _key(self, model):
        return getattr(model, "__name__", str(model))

    def _first(self, model, filters):
        key = self._key(model)
        data = self._objects.get(key)
        if data is None:
            return None
        if all(getattr(data, k, None) == v for k, v in filters.items()):
            return data
        return None

    def _all(self, model, filters):
        key = self._key(model)
        rows = self._lists.get(key, [])
        # naive filter_by support
        out = []
        for r in rows:
            if all(getattr(r, k, None) == v for k, v in filters.items()):
                out.append(r)
        return out

    def _delete(self, model, filters):
        # For our tests, just return a fake count
        return 0

    def _count(self, model, filters):
        key = self._key(model)
        # support syllabus_id filter for version count
        if key == "SyllabusVersion" and "syllabus_id" in filters:
            return self._counts.get(("SyllabusVersion", filters["syllabus_id"]), 0)
        return self._counts.get((key, None), 0)


class DeleteDraftVersionTests(unittest.TestCase):
    def _make_app(self):
        app = Flask(__name__)
        app.config["TESTING"] = True
        app.config["DEBUG"] = True
        app.config["SECRET_KEY"] = "test-secret"
        app.config["FILE_STORAGE_ENABLED"] = False
        return app

    def _make_jwt(self, user_id: int):
        return jwt.encode({"user_id": user_id}, "test-secret", algorithm="HS256")

    def test_owner_can_delete_current_draft(self):
        from api.controllers.syllabus_controller import bp as syllabus_bp
        from infrastructure.models.syllabus import Syllabus
        from infrastructure.models.syllabus_version import SyllabusVersion
        from infrastructure.models.file_asset import FileAsset

        now = datetime.now(timezone.utc)
        syllabus = Syllabus(
            syllabus_id=1,
            subject_id=1,
            program_id=1,
            owner_lecturer_id=2,
            current_version_id=10,
            lifecycle_status="DRAFT",
            created_at=now,
        )
        version = SyllabusVersion(
            version_id=10,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="DRAFT",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=2,
            created_at=now,
        )
        fa = FileAsset(
            file_id=99,
            syllabus_version_id=10,
            original_filename="a.pdf",
            display_name=None,
            bucket="syllabus-files",
            object_path="syllabi/1/versions/10/x.pdf",
            mime_type="application/pdf",
            size_bytes=1,
            uploaded_by=2,
            created_at=now,
        )

        fake_db = _FakeSession(
            objects={"Syllabus": syllabus, "SyllabusVersion": version},
            lists={"FileAsset": [fa]},
            counts={("SyllabusVersion", 1): 1},
        )

        app = self._make_app()
        app.register_blueprint(syllabus_bp)
        client = app.test_client()
        token = self._make_jwt(user_id=2)

        with patch("api.controllers.syllabus_controller.get_db_session", return_value=fake_db), patch(
            "api.utils.authz.get_db_session", return_value=fake_db
        ), patch("api.utils.authz.has_role", return_value=True):
            resp = client.delete(
                "/syllabi/1/versions/10",
                headers={"Authorization": f"Bearer {token}"},
            )

        self.assertEqual(resp.status_code, 200)
        payload = resp.get_json()
        self.assertTrue(payload["success"])
        self.assertEqual(fake_db.commits, 1)

    def test_not_owner_forbidden(self):
        from api.controllers.syllabus_controller import bp as syllabus_bp
        from infrastructure.models.syllabus import Syllabus
        from infrastructure.models.syllabus_version import SyllabusVersion

        now = datetime.now(timezone.utc)
        syllabus = Syllabus(
            syllabus_id=1,
            subject_id=1,
            program_id=1,
            owner_lecturer_id=2,
            current_version_id=10,
            lifecycle_status="DRAFT",
            created_at=now,
        )
        version = SyllabusVersion(
            version_id=10,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="DRAFT",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=2,
            created_at=now,
        )

        fake_db = _FakeSession(
            objects={"Syllabus": syllabus, "SyllabusVersion": version},
            lists={"FileAsset": []},
            counts={("SyllabusVersion", 1): 1},
        )

        app = self._make_app()
        app.register_blueprint(syllabus_bp)
        client = app.test_client()
        token = self._make_jwt(user_id=999)

        with patch("api.controllers.syllabus_controller.get_db_session", return_value=fake_db), patch(
            "api.utils.authz.get_db_session", return_value=fake_db
        ), patch("api.utils.authz.has_role", return_value=True):
            resp = client.delete(
                "/syllabi/1/versions/10",
                headers={"Authorization": f"Bearer {token}"},
            )

        self.assertEqual(resp.status_code, 403)

    def test_non_draft_conflict(self):
        from api.controllers.syllabus_controller import bp as syllabus_bp
        from infrastructure.models.syllabus import Syllabus
        from infrastructure.models.syllabus_version import SyllabusVersion

        now = datetime.now(timezone.utc)
        syllabus = Syllabus(
            syllabus_id=1,
            subject_id=1,
            program_id=1,
            owner_lecturer_id=2,
            current_version_id=10,
            lifecycle_status="PENDING_REVIEW",
            created_at=now,
        )
        version = SyllabusVersion(
            version_id=10,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="PENDING_REVIEW",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=2,
            created_at=now,
        )

        fake_db = _FakeSession(
            objects={"Syllabus": syllabus, "SyllabusVersion": version},
            lists={"FileAsset": []},
            counts={("SyllabusVersion", 1): 1},
        )

        app = self._make_app()
        app.register_blueprint(syllabus_bp)
        client = app.test_client()
        token = self._make_jwt(user_id=2)

        with patch("api.controllers.syllabus_controller.get_db_session", return_value=fake_db), patch(
            "api.utils.authz.get_db_session", return_value=fake_db
        ), patch("api.utils.authz.has_role", return_value=True):
            resp = client.delete(
                "/syllabi/1/versions/10",
                headers={"Authorization": f"Bearer {token}"},
            )

        self.assertEqual(resp.status_code, 409)


if __name__ == "__main__":
    unittest.main()

