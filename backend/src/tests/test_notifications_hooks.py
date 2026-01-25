import unittest
from types import SimpleNamespace
from unittest.mock import patch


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
        # objects: dict model_name -> obj
        self._objects = objects
        self.commits = 0
        self.rollbacks = 0

    def query(self, model):
        return _FakeQuery(model, self)

    def add(self, _obj):
        return None

    def flush(self):
        return None

    def refresh(self, _obj):
        return None

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1

    def _first(self, model, filters):
        key = getattr(model, "__name__", str(model))
        obj = self._objects.get(key)
        if obj is None:
            return None
        if all(getattr(obj, k, None) == v for k, v in filters.items()):
            return obj
        return None


class _Repo:
    def __init__(self, syllabus_obj):
        self._syllabus = syllabus_obj

    def get_by_id(self, syllabus_id):
        if self._syllabus and getattr(self._syllabus, "syllabus_id", None) == syllabus_id:
            return self._syllabus
        return None

    def update(self, syllabus):
        return syllabus


class _NotifySpy:
    calls = []

    def __init__(self, _session):
        pass

    def notify_role(self, role_code, **kwargs):
        self.__class__.calls.append(("role", role_code, kwargs.get("title")))

    def notify_user(self, user_id, **kwargs):
        self.__class__.calls.append(("user", user_id, kwargs.get("title")))

    def notify_subscribers(self, syllabus_id, **kwargs):
        self.__class__.calls.append(("subs", syllabus_id, kwargs.get("title")))


class NotificationHooksTests(unittest.TestCase):
    def setUp(self):
        _NotifySpy.calls = []

    def test_submit_for_review_notifies_hod(self):
        from services.syllabus_service import SyllabusService
        from infrastructure.models.syllabus_version import SyllabusVersion

        syllabus = SimpleNamespace(
            syllabus_id=1,
            owner_lecturer_id=10,
            lifecycle_status="DRAFT",
            current_version_id=99,
        )
        version = SyllabusVersion(
            version_id=99,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="DRAFT",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=10,
            created_at=None,
        )

        sess = _FakeSession({"SyllabusVersion": version})
        svc = SyllabusService(repository=_Repo(syllabus), session=sess)

        with patch("services.syllabus_service.NotificationService", _NotifySpy):
            svc.submit_for_review(syllabus_id=1, role="LECTURER", user_id=10)

        self.assertIn(("role", "HOD", "Syllabus submitted for review"), _NotifySpy.calls)

    def test_hod_approve_notifies_owner_and_aa(self):
        from services.syllabus_service import SyllabusService
        from infrastructure.models.syllabus_version import SyllabusVersion

        syllabus = SimpleNamespace(
            syllabus_id=1,
            owner_lecturer_id=10,
            lifecycle_status="PENDING_REVIEW",
            current_version_id=99,
        )
        version = SyllabusVersion(
            version_id=99,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="PENDING_REVIEW",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=10,
            created_at=None,
        )

        sess = _FakeSession({"SyllabusVersion": version})
        svc = SyllabusService(repository=_Repo(syllabus), session=sess)

        with patch("services.syllabus_service.NotificationService", _NotifySpy):
            svc.hod_approve(syllabus_id=1, role="HOD")

        self.assertIn(("user", 10, "Syllabus approved by HOD"), _NotifySpy.calls)
        self.assertIn(("role", "AA", "Syllabus pending AA approval"), _NotifySpy.calls)

    def test_hod_reject_notifies_owner(self):
        from services.syllabus_service import SyllabusService
        from infrastructure.models.syllabus_version import SyllabusVersion

        syllabus = SimpleNamespace(
            syllabus_id=1,
            owner_lecturer_id=10,
            lifecycle_status="PENDING_REVIEW",
            current_version_id=99,
        )
        version = SyllabusVersion(
            version_id=99,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="PENDING_REVIEW",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=10,
            created_at=None,
        )

        sess = _FakeSession({"SyllabusVersion": version})
        svc = SyllabusService(repository=_Repo(syllabus), session=sess)

        with patch("services.syllabus_service.NotificationService", _NotifySpy):
            svc.hod_reject(syllabus_id=1, role="HOD", reason="Needs changes")

        self.assertIn(("user", 10, "Syllabus rejected by HOD"), _NotifySpy.calls)

    def test_aa_approve_notifies_owner_and_hod(self):
        from services.syllabus_service import SyllabusService
        from infrastructure.models.syllabus_version import SyllabusVersion

        syllabus = SimpleNamespace(
            syllabus_id=1,
            owner_lecturer_id=10,
            lifecycle_status="PENDING_APPROVAL",
            current_version_id=99,
        )
        version = SyllabusVersion(
            version_id=99,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="PENDING_APPROVAL",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=10,
            created_at=None,
        )

        sess = _FakeSession({"SyllabusVersion": version})
        svc = SyllabusService(repository=_Repo(syllabus), session=sess)

        with patch("services.syllabus_service.NotificationService", _NotifySpy):
            svc.aa_approve(syllabus_id=1, role="AA")

        self.assertIn(("user", 10, "Syllabus approved by AA"), _NotifySpy.calls)
        self.assertIn(("role", "HOD", "Syllabus approved by AA"), _NotifySpy.calls)

    def test_aa_reject_notifies_owner_and_hod(self):
        from services.syllabus_service import SyllabusService
        from infrastructure.models.syllabus_version import SyllabusVersion

        syllabus = SimpleNamespace(
            syllabus_id=1,
            owner_lecturer_id=10,
            lifecycle_status="PENDING_APPROVAL",
            current_version_id=99,
        )
        version = SyllabusVersion(
            version_id=99,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="PENDING_APPROVAL",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=10,
            created_at=None,
        )

        sess = _FakeSession({"SyllabusVersion": version})
        svc = SyllabusService(repository=_Repo(syllabus), session=sess)

        with patch("services.syllabus_service.NotificationService", _NotifySpy):
            svc.aa_reject(syllabus_id=1, role="AA", reason="Not aligned with guidelines")

        self.assertIn(("user", 10, "Syllabus rejected by AA"), _NotifySpy.calls)
        self.assertIn(("role", "HOD", "Syllabus rejected by AA"), _NotifySpy.calls)

    def test_publish_notifies_owner_and_subscribers(self):
        from services.syllabus_service import SyllabusService
        from infrastructure.models.syllabus_version import SyllabusVersion

        syllabus = SimpleNamespace(
            syllabus_id=1,
            owner_lecturer_id=10,
            lifecycle_status="APPROVED",
            current_version_id=99,
        )
        version = SyllabusVersion(
            version_id=99,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="APPROVED",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=10,
            created_at=None,
        )

        sess = _FakeSession({"SyllabusVersion": version})
        svc = SyllabusService(repository=_Repo(syllabus), session=sess)

        with patch("services.syllabus_service.NotificationService", _NotifySpy):
            svc.publish(syllabus_id=1, role="ADMIN")

        self.assertIn(("user", 10, "Syllabus published"), _NotifySpy.calls)
        self.assertIn(("subs", 1, "Syllabus published"), _NotifySpy.calls)

    def test_unpublish_notifies_owner(self):
        from services.syllabus_service import SyllabusService
        from infrastructure.models.syllabus_version import SyllabusVersion

        syllabus = SimpleNamespace(
            syllabus_id=1,
            owner_lecturer_id=10,
            lifecycle_status="PUBLISHED",
            current_version_id=99,
        )
        version = SyllabusVersion(
            version_id=99,
            syllabus_id=1,
            academic_year="2025-2026",
            version_no=1,
            workflow_status="PUBLISHED",
            submitted_at=None,
            approved_at=None,
            published_at=None,
            created_by=10,
            created_at=None,
        )

        sess = _FakeSession({"SyllabusVersion": version})
        svc = SyllabusService(repository=_Repo(syllabus), session=sess)

        with patch("services.syllabus_service.NotificationService", _NotifySpy):
            svc.unpublish(syllabus_id=1, role="ADMIN")

        self.assertIn(("user", 10, "Syllabus unpublished"), _NotifySpy.calls)


if __name__ == "__main__":
    unittest.main()

