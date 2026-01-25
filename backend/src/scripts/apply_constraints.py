"""
Apply incremental DB constraints (MSSQL) without Alembic.

Usage:
  python -m scripts.apply_constraints
"""

import sys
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


def apply_constraints() -> None:
    from sqlalchemy import create_engine, text

    database_uri = Config.DATABASE_URI
    if not database_uri:
        raise ValueError("DATABASE_URI is not set (check backend/.env)")

    engine = create_engine(database_uri)

    # 1) subscription(user_id, syllabus_id) must be unique
    create_unique_idx_sql = text(
        """
        IF NOT EXISTS (
            SELECT 1
            FROM sys.indexes
            WHERE name = 'uq_subscription_user_syllabus'
              AND object_id = OBJECT_ID('subscription')
        )
        BEGIN
            CREATE UNIQUE INDEX uq_subscription_user_syllabus
            ON subscription (user_id, syllabus_id);
        END
        """
    )

    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
        conn.execute(create_unique_idx_sql)

    print("✓ Applied constraints: uq_subscription_user_syllabus")


if __name__ == "__main__":
    apply_constraints()

