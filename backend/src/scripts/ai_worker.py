"""
Lightweight AI job worker (polling).

Runs outside Flask to process ai_job records.

Usage:
  python -m scripts.ai_worker

Env:
  DATABASE_URI (required)
  OPENAI_API_KEY (required to succeed)
  AI_WORKER_POLL_SECONDS (default: 2)
"""

import sys
import time
from pathlib import Path

from dotenv import load_dotenv

# Bootstrap: ensure backend/src is in sys.path
_script_dir = Path(__file__).resolve().parent
_src_dir = _script_dir.parent
if str(_src_dir) not in sys.path:
    sys.path.insert(0, str(_src_dir))

# Load env from backend/.env
_env_path = _src_dir.parent / ".env"  # backend/.env
load_dotenv(dotenv_path=_env_path if _env_path.exists() else None)

from config import Config  # noqa: E402


def run_worker() -> None:
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from services.ai_job_service import AiJobService

    database_uri = Config.DATABASE_URI
    if not database_uri:
        raise ValueError("DATABASE_URI is not set (check backend/.env)")

    poll_seconds = int((__import__("os").environ.get("AI_WORKER_POLL_SECONDS") or "2").strip())

    engine = create_engine(database_uri)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    print(f"[ai_worker] started poll_seconds={poll_seconds}")
    while True:
        session = SessionLocal()
        try:
            svc = AiJobService(session)
            job_id = svc.claim_next_pending_summary_job()
            if job_id is None:
                time.sleep(poll_seconds)
                continue
            svc.process_summary_job(job_id)
        finally:
            try:
                session.close()
            except Exception:
                pass


if __name__ == "__main__":
    run_worker()

