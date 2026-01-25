import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from infrastructure.models.ai_job import AiJob
from infrastructure.models.ai_summary import AiSummary
from infrastructure.models.syllabus_section import SyllabusSection
from infrastructure.models.syllabus_version import SyllabusVersion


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
        self._objects = objects
        self.added = []
        self.commits = 0
        self.rollbacks = 0

    def query(self, model):
        return _FakeQuery(model, self)

    def add(self, obj):
        if isinstance(obj, AiSummary) and getattr(obj, "summary_id", None) is None:
            obj.summary_id = 1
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


class AiWorkerTests(unittest.TestCase):
    def test_worker_claims_and_processes_summary_job(self):
        from services.ai_job_service import AiJobService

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
            created_by=1,
            created_at=now,
        )
        section = SyllabusSection(
            section_id=1,
            version_id=10,
            section_key="intro",
            title="Intro",
            content_text="Hello",
        )
        job = AiJob(
            job_id=1,
            version_id=10,
            job_type="SUMMARY",
            status="PENDING",
            requested_by=1,
            requested_at=now,
            finished_at=None,
        )

        sess = _FakeSession(
            {
                "AiJob": job,
                "SyllabusVersion": version,
                "SyllabusSection": [section],
                "AiSummary": [],
            }
        )
        svc = AiJobService(sess)

        with patch.dict("os.environ", {"OPENAI_API_KEY": "dummy"}), patch.object(
            AiJobService, "_openai_chat", return_value="- summary"
        ):
            claimed = svc.claim_next_pending_summary_job()
            self.assertEqual(claimed, 1)
            self.assertEqual(job.status, "RUNNING")

            svc.process_summary_job(1)
            self.assertEqual(job.status, "SUCCEEDED")
            self.assertIsNotNone(job.finished_at)
            self.assertTrue(any(isinstance(x, AiSummary) for x in sess.added))


if __name__ == "__main__":
    unittest.main()

