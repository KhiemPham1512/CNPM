import os
import unittest
from types import SimpleNamespace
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
        self._added = []

    def query(self, model):
        return _FakeQuery(model, self)

    def add(self, obj):
        # emulate autoincrement ids for job/summary/log
        if hasattr(obj, "job_id") and getattr(obj, "job_id") is None:
            obj.job_id = 1
        if hasattr(obj, "summary_id") and getattr(obj, "summary_id") is None:
            obj.summary_id = 1
        if hasattr(obj, "log_id") and getattr(obj, "log_id") is None:
            obj.log_id = 1
        self._added.append(obj)

    def flush(self):
        return None

    def commit(self):
        return None

    def rollback(self):
        return None

    def _first(self, model, filters):
        key = getattr(model, "__name__", str(model))
        data = self._objects.get(key)
        if data is None:
            return None
        if isinstance(data, list):
            for item in data:
                ok = True
                for k, v in filters.items():
                    if getattr(item, k, None) != v:
                        ok = False
                        break
                if ok:
                    return item
            return None
        # single object
        for k, v in filters.items():
            if getattr(data, k, None) != v:
                return None
        return data

    def _all(self, model, filters):
        key = getattr(model, "__name__", str(model))
        data = self._objects.get(key, [])
        if not isinstance(data, list):
            data = [data]
        out = []
        for item in data:
            ok = True
            for k, v in filters.items():
                if getattr(item, k, None) != v:
                    ok = False
                    break
            if ok:
                out.append(item)
        return out


class AiRbacTests(unittest.TestCase):
    def _make_app(self):
        app = Flask(__name__)
        app.config["TESTING"] = True
        app.config["DEBUG"] = True
        app.config["SECRET_KEY"] = "test-secret"
        return app

    def _make_jwt(self, user_id: int):
        return jwt.encode({"user_id": user_id}, "test-secret", algorithm="HS256")

    def test_invalid_token_returns_401(self):
        from api.utils.authz import token_required

        app = self._make_app()

        @app.get("/protected")
        @token_required
        def protected():
            return ("ok", 200)

        client = app.test_client()
        resp = client.get("/protected", headers={"Authorization": "Bearer abc"})
        self.assertEqual(resp.status_code, 401)

    def test_ai_service_can_call_ai_summary_200_via_internal_token(self):
        from api.controllers.ai_controller import bp as ai_bp
        from infrastructure.models.user import User
        from infrastructure.models.syllabus_version import SyllabusVersion
        from infrastructure.models.syllabus_section import SyllabusSection

        app = self._make_app()
        app.register_blueprint(ai_bp)
        client = app.test_client()

        os.environ["INTERNAL_AI_TOKEN"] = "internal"
        os.environ["OPENAI_API_KEY"] = "dummy"  # won't be used (we'll patch network call)

        fake_db = _FakeSession(
            {
                "User": User(user_id=1, username="ai_service"),
                "SyllabusVersion": SyllabusVersion(
                    version_id=10,
                    syllabus_id=1,
                    academic_year="2025-2026",
                    version_no=1,
                    workflow_status="PUBLISHED",
                    submitted_at=None,
                    approved_at=None,
                    published_at=None,
                    created_by=2,
                    created_at=None,
                ),
                "SyllabusSection": [
                    SyllabusSection(
                        section_id=1,
                        version_id=10,
                        section_key="intro",
                        title="Intro",
                        content_text="Hello",
                    )
                ],
            }
        )

        # Note: ai_auth_required decorator uses get_db_session imported into api.utils.authz,
        # and the controller uses get_db_session imported into api.controllers.ai_controller.
        with patch("api.utils.authz.get_db_session", return_value=fake_db), patch(
            "api.controllers.ai_controller.get_db_session", return_value=fake_db
        ), patch(
            "api.utils.authz._user_has_any_permission", return_value=True
        ), patch("api.controllers.ai_controller.get_user_roles", return_value=["AI_SERVICE"]), patch(
            "api.controllers.ai_controller._openai_chat", return_value="- summary"
        ):
            resp = client.post(
                "/ai/summary",
                json={"version_id": 10},
                headers={"X-Internal-AI-Token": "internal"},
            )
            self.assertEqual(resp.status_code, 200)

    def test_ai_service_cannot_call_admin_only_403(self):
        from api.utils.authz import token_required, role_required

        app = self._make_app()

        @app.get("/admin-only")
        @token_required
        @role_required("ADMIN")
        def admin_only():
            return ("ok", 200)

        token = self._make_jwt(user_id=1)

        # role_required uses get_db_session imported into api.utils.authz (patch to avoid DB init)
        with patch("api.utils.authz.get_db_session", return_value=_FakeSession({})), patch(
            "api.utils.authz.has_role", return_value=False
        ):
            client = app.test_client()
            resp = client.get("/admin-only", headers={"Authorization": f"Bearer {token}"})
            self.assertEqual(resp.status_code, 403)

    def test_student_unpublished_version_is_hidden_as_not_found(self):
        # Unit-test the policy mapping used by get_version_detail: students get "not found" for non-published.
        from services.syllabus_service import SyllabusService
        from services.authz import file_access_policy

        class _Repo:
            def get_by_id(self, _syllabus_id):
                return SimpleNamespace(
                    syllabus_id=_syllabus_id,
                    subject_id=1,
                    program_id=1,
                    owner_lecturer_id=2,
                    lifecycle_status="DRAFT",
                    created_at=None,
                )

        class _Version:
            def __init__(self):
                self.version_id = 99
                self.syllabus_id = 1
                self.academic_year = "2025-2026"
                self.version_no = 1
                self.workflow_status = "DRAFT"
                self.submitted_at = None
                self.approved_at = None
                self.published_at = None
                self.created_at = None
                self.created_by = 2

        class _User:
            def __init__(self):
                self.user_id = 123
                self.full_name = "Student"
                self.email = "s@example.com"

        # Fake session returns version + creator
        class _Sess:
            def query(self, model):
                class _Q:
                    def __init__(self, model):
                        self.model = model
                        self.kw = {}

                    def filter_by(self, **kw):
                        self.kw = kw
                        return self

                    def first(self):
                        name = getattr(self.model, "__name__", "")
                        if name == "SyllabusVersion":
                            return _Version()
                        if name == "User":
                            return _User()
                        return None

                return _Q(model)

        svc = SyllabusService(repository=_Repo(), session=_Sess())

        with patch.object(file_access_policy, "can_view_file", return_value=False):
            with self.assertRaises(ValueError) as ctx:
                svc.get_version_detail(version_id=99, user_id=123, user_roles=["STUDENT"])
            self.assertIn("not found", str(ctx.exception).lower())


if __name__ == "__main__":
    unittest.main()

