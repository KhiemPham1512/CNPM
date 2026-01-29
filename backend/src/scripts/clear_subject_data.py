"""
Clear all subject data (and dependent syllabi) from the database.
Use this when you only want roles/users and no subjects or syllabi.

Deletes in order:
- Syllabi and their versions, file_assets, subscriptions, etc.
- SubjectRelation rows
- Subject rows

Usage:
    python -m scripts.clear_subject_data
"""
import sys
from pathlib import Path

_script_dir = Path(__file__).resolve().parent
_src_dir = _script_dir.parent
if str(_src_dir) not in sys.path:
    sys.path.insert(0, str(_src_dir))

from dotenv import load_dotenv
load_dotenv(dotenv_path=_src_dir.parent / ".env")

from config import Config
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from infrastructure.models.syllabus import Syllabus as SyllabusModel
from infrastructure.models.syllabus_version import SyllabusVersion as SyllabusVersionModel
from infrastructure.models.file_asset import FileAsset
from infrastructure.models.review_comment import ReviewComment
from infrastructure.models.review_round import ReviewRound
from infrastructure.models.workflow_action import WorkflowAction
from infrastructure.models.ai_summary import AiSummary
from infrastructure.models.ai_job import AiJob
from infrastructure.models.feedback import Feedback
from infrastructure.models.syllabus_section import SyllabusSection
from infrastructure.models.assessment_item import AssessmentItem
from infrastructure.models.clo import Clo
from infrastructure.models.clo_plo_map import CloPloMap
from infrastructure.models.subscription import Subscription
from infrastructure.models.subject_relation import SubjectRelation
from infrastructure.models.subject import Subject as SubjectModel


def clear_subject_data():
    database_uri = Config.DATABASE_URI
    if not database_uri:
        raise ValueError("DATABASE_URI not set. Check backend/.env")

    engine = create_engine(database_uri, connect_args={"timeout": 30, "login_timeout": 30})
    Session = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    db = Session()

    try:
        # 1. Get all syllabi (they reference subject_id) and delete each with all versions
        syllabi = db.query(SyllabusModel).all()
        versions = db.query(SyllabusVersionModel).filter(
            SyllabusVersionModel.syllabus_id.in_([s.syllabus_id for s in syllabi])
        ).all() if syllabi else []
        for v in versions:
            vid = v.version_id
            try:
                db.query(FileAsset).filter_by(syllabus_version_id=vid).delete(synchronize_session=False)
            except Exception:
                pass
            db.query(ReviewComment).filter_by(version_id=vid).delete(synchronize_session=False)
            db.query(ReviewRound).filter_by(version_id=vid).delete(synchronize_session=False)
            db.query(WorkflowAction).filter_by(version_id=vid).delete(synchronize_session=False)
            db.query(AiSummary).filter_by(version_id=vid).delete(synchronize_session=False)
            db.query(AiJob).filter_by(version_id=vid).delete(synchronize_session=False)
            db.query(Feedback).filter_by(version_id=vid).delete(synchronize_session=False)
            db.query(AssessmentItem).filter_by(version_id=vid).delete(synchronize_session=False)
            clos = db.query(Clo).filter_by(version_id=vid).all()
            clo_ids = [c.clo_id for c in clos]
            if clo_ids:
                db.query(CloPloMap).filter(CloPloMap.clo_id.in_(clo_ids)).delete(synchronize_session=False)
            db.query(Clo).filter_by(version_id=vid).delete(synchronize_session=False)
            db.query(SyllabusSection).filter_by(version_id=vid).delete(synchronize_session=False)
        for s in syllabi:
            s.current_version_id = None  # Break FK before deleting versions
        db.flush()
        for s in syllabi:
            db.query(SyllabusVersionModel).filter_by(syllabus_id=s.syllabus_id).delete(synchronize_session=False)
            db.query(Subscription).filter_by(syllabus_id=s.syllabus_id).delete(synchronize_session=False)
            db.delete(s)
        db.flush()

        # 2. SubjectRelation
        db.query(SubjectRelation).delete(synchronize_session=False)

        # 3. Subject
        n = db.query(SubjectModel).delete(synchronize_session=False)

        db.commit()
        print(f"[OK] Cleared subject data: deleted {len(syllabi)} syllabi and {n} subject(s).")
    except Exception as e:
        db.rollback()
        print(f"[FAIL] Error: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    clear_subject_data()
