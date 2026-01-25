import json
import logging
import os
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

from flask import Blueprint, Response, request

from api.responses import success_response, error_response, validation_error_response, not_found_response
from api.utils.authz import ai_auth_required, get_user_id_from_token, get_user_roles
from api.utils.db import get_db_session

logger = logging.getLogger(__name__)

bp = Blueprint("ai", __name__, url_prefix="/ai")


def _openai_chat(messages: List[Dict[str, str]]) -> str:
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


def _audit(db, actor_user_id: int, action: str, entity_name: str, entity_id: str, detail: str = "") -> None:
    from infrastructure.models.audit_log import AuditLog

    # include endpoint path for traceability
    enriched_detail = f"endpoint={request.path}"
    if detail:
        enriched_detail = f"{enriched_detail}; {detail}"

    log = AuditLog(
        actor_user_id=actor_user_id,
        action=action,
        entity_name=entity_name,
        entity_id=str(entity_id),
        detail=enriched_detail[:2000],
        created_at=datetime.now(timezone.utc),
    )
    db.add(log)


@bp.route("/summary", methods=["POST"])
@ai_auth_required("AI_SUMMARY_REQUEST")
def ai_summary() -> Tuple[Response, int]:
    """
    Generate AI summary for a syllabus version.
    ---
    post:
      summary: Generate AI summary (AI_SERVICE only)
      tags: [AI]
      security:
        - Bearer: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [version_id]
              properties:
                version_id:
                  type: integer
      responses:
        200:
          description: Summary generated
        401: { description: Unauthorized }
        403: { description: Forbidden }
        404: { description: Version not found }
        503: { description: AI not configured }
        502: { description: Upstream AI error }
        500: { description: Internal server error }
    """
    db = get_db_session()
    payload = request.get_json(silent=True) or {}
    version_id = payload.get("version_id")
    if not isinstance(version_id, int):
        return validation_error_response(
            errors=[{"field": "version_id", "message": "version_id must be an integer"}],
            message="Validation errors",
        )

    from infrastructure.models.syllabus_version import SyllabusVersion
    from infrastructure.models.syllabus_section import SyllabusSection
    from infrastructure.models.ai_job import AiJob
    from infrastructure.models.ai_summary import AiSummary

    version = db.query(SyllabusVersion).filter_by(version_id=version_id).first()
    if not version:
        return not_found_response("Syllabus version not found")

    # Enforce least privilege for AI_SERVICE: published-only
    actor_user_id = get_user_id_from_token()
    actor_roles = get_user_roles(actor_user_id, db) if actor_user_id else []
    if "AI_SERVICE" in actor_roles and version.workflow_status != "PUBLISHED":
        return not_found_response("Syllabus version not found")

    sections = (
        db.query(SyllabusSection)
        .filter_by(version_id=version_id)
        .order_by(SyllabusSection.section_id.asc())
        .all()
    )
    joined = "\n\n".join(
        [f"## {s.title}\n{s.content_text or ''}".strip() for s in sections if (s.content_text or "").strip()]
    ).strip()
    if not joined:
        joined = "(No section content available.)"

    # Create job record
    job = AiJob(
        version_id=version_id,
        job_type="SUMMARY",
        status="RUNNING",
        requested_by=actor_user_id,
        requested_at=datetime.now(timezone.utc),
        finished_at=None,
    )
    db.add(job)
    db.flush()

    _audit(
        db,
        actor_user_id=actor_user_id,
        action="AI_SUMMARY_REQUEST",
        entity_name="SyllabusVersion",
        entity_id=str(version_id),
        detail=f"job_id={job.job_id}",
    )

    try:
        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            job.status = "FAILED"
            job.finished_at = datetime.now(timezone.utc)
            db.commit()
            return error_response("AI is not configured. Set OPENAI_API_KEY on the backend.", 503)

        prompt = (
            "Summarize the syllabus content below in Vietnamese.\n"
            "- Output: 6-10 bullet points\n"
            "- Focus on learning outcomes, assessment, schedule, policies\n"
            "- Keep it concise and clear\n\n"
            f"Syllabus version_id={version_id}\n\n"
            f"{joined}"
        )
        text = _openai_chat(
            [
                {"role": "system", "content": "You summarize academic syllabi."},
                {"role": "user", "content": prompt},
            ]
        )
        if not text:
            raise RuntimeError("Empty response")

        summary = AiSummary(
            version_id=version_id,
            job_id=job.job_id,
            summary_text=text[:5000],
            generated_at=datetime.now(timezone.utc),
        )
        db.add(summary)
        job.status = "SUCCEEDED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()

        return success_response(
            data={
                "job_id": job.job_id,
                "summary_id": summary.summary_id,
                "summary_text": summary.summary_text,
            },
            message="OK",
        )
    except urllib.error.HTTPError as e:
        try:
            err_body = e.read().decode("utf-8", errors="replace")
        except Exception:
            err_body = ""
        logger.error("OpenAI HTTPError %s: %s", e.code, err_body[:500])
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response(f"AI upstream error (HTTP {e.code})", 502)
    except urllib.error.URLError as e:
        logger.error("OpenAI URLError: %s", str(e))
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response("AI network error", 502)
    except Exception as e:
        logger.exception("AI summary error: %s", str(e))
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response("AI internal error", 500)


@bp.route("/diff", methods=["POST"])
@ai_auth_required("AI_DIFF_REQUEST")
def ai_diff() -> Tuple[Response, int]:
    """
    Generate an AI diff/changes summary between two syllabus versions.
    ---
    post:
      summary: Generate AI diff (AI_SERVICE only)
      tags: [AI]
      security:
        - Bearer: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [from_version_id, to_version_id]
              properties:
                from_version_id: { type: integer }
                to_version_id: { type: integer }
      responses:
        200: { description: Diff generated }
        401: { description: Unauthorized }
        403: { description: Forbidden }
        404: { description: Version not found }
        503: { description: AI not configured }
        502: { description: Upstream AI error }
        500: { description: Internal server error }
    """
    db = get_db_session()
    payload = request.get_json(silent=True) or {}
    from_version_id = payload.get("from_version_id")
    to_version_id = payload.get("to_version_id")
    if not isinstance(from_version_id, int) or not isinstance(to_version_id, int):
        return validation_error_response(
            errors=[
                {"field": "from_version_id", "message": "from_version_id must be an integer"},
                {"field": "to_version_id", "message": "to_version_id must be an integer"},
            ],
            message="Validation errors",
        )

    from infrastructure.models.syllabus_version import SyllabusVersion
    from infrastructure.models.syllabus_section import SyllabusSection
    from infrastructure.models.ai_job import AiJob

    v1 = db.query(SyllabusVersion).filter_by(version_id=from_version_id).first()
    v2 = db.query(SyllabusVersion).filter_by(version_id=to_version_id).first()
    if not v1 or not v2:
        return not_found_response("Syllabus version not found")

    actor_user_id = get_user_id_from_token()
    actor_roles = get_user_roles(actor_user_id, db) if actor_user_id else []
    if "AI_SERVICE" in actor_roles and (v1.workflow_status != "PUBLISHED" or v2.workflow_status != "PUBLISHED"):
        return not_found_response("Syllabus version not found")

    def _text(version_id: int) -> str:
        sections = (
            db.query(SyllabusSection)
            .filter_by(version_id=version_id)
            .order_by(SyllabusSection.section_id.asc())
            .all()
        )
        return "\n\n".join(
            [f"## {s.title}\n{s.content_text or ''}".strip() for s in sections if (s.content_text or "").strip()]
        ).strip() or "(No section content available.)"

    job = AiJob(
        version_id=to_version_id,
        job_type="DIFF",
        status="RUNNING",
        requested_by=actor_user_id,
        requested_at=datetime.now(timezone.utc),
        finished_at=None,
    )
    db.add(job)
    db.flush()

    _audit(
        db,
        actor_user_id=actor_user_id,
        action="AI_DIFF_REQUEST",
        entity_name="SyllabusVersion",
        entity_id=f"{from_version_id}->{to_version_id}",
        detail=f"job_id={job.job_id}",
    )

    try:
        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            job.status = "FAILED"
            job.finished_at = datetime.now(timezone.utc)
            db.commit()
            return error_response("AI is not configured. Set OPENAI_API_KEY on the backend.", 503)

        prompt = (
            "Compare the OLD and NEW syllabus contents and list the most important changes.\n"
            "- Output in Vietnamese\n"
            "- 8-12 bullet points\n"
            "- Mention changes to learning outcomes, assessments, schedule, policies\n\n"
            f"OLD (version_id={from_version_id}):\n{_text(from_version_id)}\n\n"
            f"NEW (version_id={to_version_id}):\n{_text(to_version_id)}"
        )
        text = _openai_chat(
            [
                {"role": "system", "content": "You summarize changes between syllabus versions."},
                {"role": "user", "content": prompt},
            ]
        )
        if not text:
            raise RuntimeError("Empty response")

        job.status = "SUCCEEDED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return success_response(data={"job_id": job.job_id, "diff_text": text}, message="OK")
    except urllib.error.HTTPError as e:
        try:
            err_body = e.read().decode("utf-8", errors="replace")
        except Exception:
            err_body = ""
        logger.error("OpenAI HTTPError %s: %s", e.code, err_body[:500])
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response(f"AI upstream error (HTTP {e.code})", 502)
    except urllib.error.URLError as e:
        logger.error("OpenAI URLError: %s", str(e))
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response("AI network error", 502)
    except Exception as e:
        logger.exception("AI diff error: %s", str(e))
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response("AI internal error", 500)


@bp.route("/clo-plo/suggest", methods=["POST"])
@ai_auth_required("CLO_PLO_SUGGEST_REQUEST")
def clo_plo_suggest() -> Tuple[Response, int]:
    """
    Suggest CLO–PLO mapping for a syllabus version.
    ---
    post:
      summary: Suggest CLO–PLO mapping (AI_SERVICE only)
      tags: [AI]
      security:
        - Bearer: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [version_id]
              properties:
                version_id: { type: integer }
      responses:
        200: { description: Suggestions generated }
        401: { description: Unauthorized }
        403: { description: Forbidden }
        404: { description: Version not found }
        503: { description: AI not configured }
        502: { description: Upstream AI error }
        500: { description: Internal server error }
    """
    db = get_db_session()
    payload = request.get_json(silent=True) or {}
    version_id = payload.get("version_id")
    if not isinstance(version_id, int):
        return validation_error_response(
            errors=[{"field": "version_id", "message": "version_id must be an integer"}],
            message="Validation errors",
        )

    from infrastructure.models.syllabus_version import SyllabusVersion
    from infrastructure.models.ai_job import AiJob
    from infrastructure.models.clo import Clo
    from infrastructure.models.plo import Plo

    version = db.query(SyllabusVersion).filter_by(version_id=version_id).first()
    if not version:
        return not_found_response("Syllabus version not found")

    actor_user_id = get_user_id_from_token()
    actor_roles = get_user_roles(actor_user_id, db) if actor_user_id else []
    if "AI_SERVICE" in actor_roles and version.workflow_status != "PUBLISHED":
        return not_found_response("Syllabus version not found")

    clos = db.query(Clo).filter_by(version_id=version_id).order_by(Clo.clo_id.asc()).all()
    plos = db.query(Plo).order_by(Plo.plo_id.asc()).all()

    clo_text = "\n".join([f"- CLO{c.clo_id}: {getattr(c, 'description', '') or getattr(c, 'content', '') or ''}".strip() for c in clos]) or "(No CLOs)"
    plo_text = "\n".join([f"- PLO{p.plo_id}: {getattr(p, 'description', '') or getattr(p, 'content', '') or ''}".strip() for p in plos]) or "(No PLOs)"

    job = AiJob(
        version_id=version_id,
        job_type="CLO_PLO_SUGGEST",
        status="RUNNING",
        requested_by=actor_user_id,
        requested_at=datetime.now(timezone.utc),
        finished_at=None,
    )
    db.add(job)
    db.flush()

    _audit(
        db,
        actor_user_id=actor_user_id,
        action="CLO_PLO_SUGGEST_REQUEST",
        entity_name="SyllabusVersion",
        entity_id=str(version_id),
        detail=f"job_id={job.job_id}",
    )

    try:
        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            job.status = "FAILED"
            job.finished_at = datetime.now(timezone.utc)
            db.commit()
            return error_response("AI is not configured. Set OPENAI_API_KEY on the backend.", 503)

        prompt = (
            "Given the CLO list and PLO list, suggest a mapping CLO -> [PLOs].\n"
            "Output JSON array with items: {clo: string, plos: string[], reason: string}.\n"
            "Write reason in Vietnamese, concise.\n\n"
            f"CLOs:\n{clo_text}\n\nPLOs:\n{plo_text}"
        )
        text = _openai_chat(
            [
                {"role": "system", "content": "You help map course learning outcomes to program learning outcomes."},
                {"role": "user", "content": prompt},
            ]
        )
        if not text:
            raise RuntimeError("Empty response")

        job.status = "SUCCEEDED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return success_response(data={"job_id": job.job_id, "suggestions": text}, message="OK")
    except urllib.error.HTTPError as e:
        try:
            err_body = e.read().decode("utf-8", errors="replace")
        except Exception:
            err_body = ""
        logger.error("OpenAI HTTPError %s: %s", e.code, err_body[:500])
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response(f"AI upstream error (HTTP {e.code})", 502)
    except urllib.error.URLError as e:
        logger.error("OpenAI URLError: %s", str(e))
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response("AI network error", 502)
    except Exception as e:
        logger.exception("CLO-PLO suggest error: %s", str(e))
        job.status = "FAILED"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
        return error_response("AI internal error", 500)

