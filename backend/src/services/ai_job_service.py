import json
import logging
import os
import urllib.request
import urllib.error
from datetime import datetime, timezone
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from infrastructure.models.ai_job import AiJob
from infrastructure.models.ai_summary import AiSummary
from infrastructure.models.syllabus_section import SyllabusSection
from infrastructure.models.syllabus_version import SyllabusVersion

logger = logging.getLogger(__name__)


class AiJobService:
    """
    Minimal async AI job processing (no Celery).

    Worker claims PENDING jobs and processes them into AiSummary.
    """

    def __init__(self, session: Session):
        self.session = session

    def claim_next_pending_summary_job(self) -> Optional[int]:
        job = (
            self.session.query(AiJob)
            .filter_by(job_type="SUMMARY", status="PENDING")
            .order_by(AiJob.requested_at.asc())
            .first()
        )
        if not job:
            return None

        job.status = "RUNNING"
        self.session.commit()
        return job.job_id

    def process_summary_job(self, job_id: int) -> None:
        job = self.session.query(AiJob).filter_by(job_id=job_id).first()
        if not job:
            return

        try:
            version = self.session.query(SyllabusVersion).filter_by(version_id=job.version_id).first()
            if not version or version.workflow_status != "PUBLISHED":
                job.status = "FAILED"
                job.finished_at = datetime.now(timezone.utc)
                self.session.commit()
                return

            sections = (
                self.session.query(SyllabusSection)
                .filter_by(version_id=job.version_id)
                .order_by(SyllabusSection.section_id.asc())
                .all()
            )
            joined = "\n\n".join(
                [
                    f"## {s.title}\n{s.content_text or ''}".strip()
                    for s in sections
                    if (s.content_text or "").strip()
                ]
            ).strip()
            if not joined:
                joined = "(No section content available.)"

            api_key = os.environ.get("OPENAI_API_KEY")
            if not api_key:
                job.status = "FAILED"
                job.finished_at = datetime.now(timezone.utc)
                self.session.commit()
                return

            prompt = (
                "Summarize the syllabus content below in Vietnamese.\n"
                "- Output: 6-10 bullet points\n"
                "- Focus on learning outcomes, assessment, schedule, policies\n"
                "- Keep it concise and clear\n\n"
                f"Syllabus version_id={job.version_id}\n\n"
                f"{joined}"
            )
            text = self._openai_chat(
                [
                    {"role": "system", "content": "You summarize academic syllabi."},
                    {"role": "user", "content": prompt},
                ]
            )
            if not text:
                raise RuntimeError("Empty response")

            summary = AiSummary(
                version_id=job.version_id,
                job_id=job.job_id,
                summary_text=text[:5000],
                generated_at=datetime.now(timezone.utc),
            )
            self.session.add(summary)
            job.status = "SUCCEEDED"
            job.finished_at = datetime.now(timezone.utc)
            self.session.commit()
        except Exception as e:
            logger.exception("AI job processing failed job_id=%s: %s", job_id, str(e))
            job.status = "FAILED"
            job.finished_at = datetime.now(timezone.utc)
            try:
                self.session.commit()
            except Exception:
                self.session.rollback()

    def _openai_chat(self, messages: List[Dict[str, str]]) -> str:
        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("OPENAI_API_KEY is not configured")

        model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
        url = "https://api.openai.com/v1/chat/completions"
        body = json.dumps(
            {
                "model": model,
                "messages": messages,
                "temperature": 0.3,
                "max_tokens": 900,
            }
        ).encode("utf-8")

        req = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )

        with urllib.request.urlopen(req, timeout=45) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
        data = json.loads(raw)
        text = ((data.get("choices") or [{}])[0].get("message", {}) or {}).get("content", "")
        return (text or "").strip()

