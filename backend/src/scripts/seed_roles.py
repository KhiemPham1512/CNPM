"""
Seed script to create standard roles, permissions, users, and department + subjects.
Does NOT create any syllabus/draft (bản nháp).

- Roles: ADMIN, LECTURER, HOD, AA, PRINCIPAL, STUDENT, AI_SERVICE
- Department: Computer Science (id 1)
- Subjects: CS101–CS208 (10 subjects in department 1)
- No syllabus / no draft

Usage:
    python -m scripts.seed_roles
    or
    python scripts/seed_roles.py
"""
import sys
from pathlib import Path
# Bootstrap: ensure backend/src is in sys.path
_script_dir = Path(__file__).resolve().parent
_src_dir = _script_dir.parent
if str(_src_dir) not in sys.path:
    sys.path.insert(0, str(_src_dir))

from dotenv import load_dotenv
load_dotenv(dotenv_path=_src_dir.parent / ".env")

from infrastructure.databases.base import Base
from infrastructure.models.role import Role
from infrastructure.models.permission import Permission
from infrastructure.models.role_permission import RolePermission
from infrastructure.models.user import User
from infrastructure.models.user_role import UserRole
from infrastructure.models.department import Department
from infrastructure.models.subject import Subject
from werkzeug.security import generate_password_hash
from datetime import datetime
from config import Config
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.exc import OperationalError

# Business roles (6 roles for workflow) + internal service role for AI endpoints
ROLES = ['ADMIN', 'LECTURER', 'HOD', 'AA', 'PRINCIPAL', 'STUDENT', 'AI_SERVICE']

# Permission catalog used for AI endpoints (least-privilege)
AI_PERMISSIONS = [
    ("AI_SUMMARY_REQUEST", "AI Summary Request", "Allow generating AI summary for a syllabus version"),
    ("AI_DIFF_REQUEST", "AI Diff Request", "Allow generating AI diff between syllabus versions"),
    ("CLO_PLO_SUGGEST_REQUEST", "CLO–PLO Suggest Request", "Allow suggesting CLO–PLO mapping"),
    ("READ_PUBLISHED_SYLLABUS", "Read Published Syllabus", "Allow reading published syllabus/version for AI processing"),
]

# Department 1: Computer Science
DEFAULT_DEPARTMENT_CODE = "CS"
DEFAULT_DEPARTMENT_NAME = "Computer Science"

# Subjects to seed in department_id=1 (code, name). credits=3, status='active'
SUBJECTS = [
    ("CS101", "Introduction to Computer Science"),
    ("CS102", "Programming Fundamentals"),
    ("CS201", "Object-Oriented Programming"),
    ("CS202", "Data Structures and Algorithms"),
    ("CS203", "Database Management Systems"),
    ("CS204", "Operating Systems"),
    ("CS205", "Computer Networks"),
    ("CS206", "Software Engineering"),
    ("CS207", "Web Application Development"),
    ("CS208", "Artificial Intelligence Fundamentals"),
]


def _get_session():
    """Use SessionLocal from mssql if set (Flask app), else create from Config (standalone)."""
    try:
        from infrastructure.databases.mssql import SessionLocal
        if SessionLocal is not None:
            return SessionLocal()
    except Exception:
        pass
    raise RuntimeError("Database not initialized. Call seed_all() which sets up the connection.")

def seed_roles():
    """Create all standard roles if they don't exist. Upsert logic: update name if exists."""
    db = _get_session()
    try:
        for role_name in ROLES:
            existing_role = db.query(Role).filter_by(role_name=role_name).first()
            if not existing_role:
                role = Role(role_name=role_name)
                db.add(role)
                print(f"Created role: {role_name}")
            else:
                # Update role name if different (defensive - should not happen)
                if existing_role.role_name != role_name:
                    existing_role.role_name = role_name
                    print(f"Updated role name: {role_name}")
                else:
                    print(f"Role already exists: {role_name}")
        
        db.commit()
        print(f"Roles seeded successfully: {len(ROLES)} roles ({', '.join(ROLES)})")
    except Exception as e:
        db.rollback()
        print(f"Error seeding roles: {e}")
        raise
    finally:
        db.close()


def seed_permissions_and_grants():
    """Create AI permissions and grant them to AI_SERVICE role."""
    db = _get_session()
    try:
        # Ensure AI_SERVICE role exists
        ai_role = db.query(Role).filter_by(role_name="AI_SERVICE").first()
        if not ai_role:
            raise ValueError("AI_SERVICE role not found. Run seed_roles() first.")

        perms = {}
        for code, name, desc in AI_PERMISSIONS:
            existing = db.query(Permission).filter_by(code=code).first()
            if not existing:
                p = Permission(code=code, name=name, description=desc)
                db.add(p)
                db.flush()
                perms[code] = p
                print(f"Created permission: {code}")
            else:
                perms[code] = existing
                print(f"Permission already exists: {code}")

        for code, perm in perms.items():
            rp = (
                db.query(RolePermission)
                .filter_by(role_id=ai_role.role_id, permission_id=perm.permission_id)
                .first()
            )
            if rp:
                print(f"RolePermission already exists: AI_SERVICE -> {code}")
                continue
            db.add(RolePermission(role_id=ai_role.role_id, permission_id=perm.permission_id))
            print(f"Granted: AI_SERVICE -> {code}")

        db.commit()
        print("AI permissions seeded successfully")
    except Exception as e:
        db.rollback()
        print(f"Error seeding AI permissions: {e}")
        raise
    finally:
        db.close()


def seed_ai_service_user():
    """Create an internal ai_service user with AI_SERVICE role."""
    db = _get_session()
    try:
        ai_user = db.query(User).filter_by(username="ai_service").first()
        if ai_user:
            print("ai_service user already exists")
            return ai_user.user_id

        ai_role = db.query(Role).filter_by(role_name="AI_SERVICE").first()
        if not ai_role:
            raise ValueError("AI_SERVICE role not found. Run seed_roles() first.")

        ai_user = User(
            username="ai_service",
            password_hash=generate_password_hash("ai_service123"),
            full_name="AI Service Account",
            email="ai_service@system.local",
            status="active",
            created_at=datetime.utcnow(),
        )
        db.add(ai_user)
        db.flush()

        db.add(UserRole(user_id=ai_user.user_id, role_id=ai_role.role_id))
        db.commit()
        print(f"Created ai_service user: {ai_user.username} (ID: {ai_user.user_id})")
        return ai_user.user_id
    except Exception as e:
        db.rollback()
        print(f"Error seeding ai_service user: {e}")
        raise
    finally:
        db.close()

def seed_department_and_subjects():
    """Create department (Computer Science) and 10 subjects. No syllabus/draft."""
    db = _get_session()
    try:
        dept = db.query(Department).filter_by(code=DEFAULT_DEPARTMENT_CODE).first()
        if not dept:
            dept = Department(code=DEFAULT_DEPARTMENT_CODE, name=DEFAULT_DEPARTMENT_NAME)
            db.add(dept)
            db.flush()
            print(f"Created department: {dept.name} (ID: {dept.department_id})")
        else:
            db.flush()
            print(f"Department already exists: {dept.name} (ID: {dept.department_id})")

        department_id = dept.department_id
        for code, name in SUBJECTS:
            existing = db.query(Subject).filter_by(code=code).first()
            if not existing:
                subj = Subject(
                    department_id=department_id,
                    code=code,
                    name=name,
                    credits=3,
                    status="active",
                )
                db.add(subj)
                print(f"Created subject: {code} - {name}")
            else:
                print(f"Subject already exists: {code}")

        db.commit()
        print(f"Department and subjects seeded: 1 department, {len(SUBJECTS)} subjects (no draft)")
    except Exception as e:
        db.rollback()
        print(f"Error seeding department/subjects: {e}")
        raise
    finally:
        db.close()


def seed_principal_user():
    """Create a principal user with PRINCIPAL role."""
    db = _get_session()
    try:
        # Check if principal user already exists
        principal_user = db.query(User).filter_by(username='principal').first()
        if principal_user:
            print("Principal user already exists")
            return principal_user.user_id
        
        # Get PRINCIPAL role
        principal_role = db.query(Role).filter_by(role_name='PRINCIPAL').first()
        if not principal_role:
            raise ValueError("PRINCIPAL role not found. Run seed_roles() first.")
        
        # Create principal user
        principal_user = User(
            username='principal',
            password_hash=generate_password_hash('principal123'),  # Change in production!
            full_name='Principal User',
            email='principal@university.edu',
            status='active',
            created_at=datetime.utcnow()
        )
        db.add(principal_user)
        db.flush()  # Get user_id
        
        # Assign PRINCIPAL role
        user_role = UserRole(
            user_id=principal_user.user_id,
            role_id=principal_role.role_id
        )
        db.add(user_role)
        
        db.commit()
        print(f"Created principal user: {principal_user.username} (ID: {principal_user.user_id})")
        return principal_user.user_id
    except Exception as e:
        db.rollback()
        print(f"Error seeding principal user: {e}")
        raise
    finally:
        db.close()


def seed_all():
    """Seed roles, permissions, users, department, subjects. Works standalone (no Flask app)."""
    print("Starting database seeding...")
    print("=" * 50)

    # Standalone: create engine/session from Config if not set by Flask
    database_uri = Config.DATABASE_URI
    if not database_uri:
        import os
        database_uri = os.environ.get("DATABASE_URI")
    if not database_uri:
        raise ValueError(
            "DATABASE_URI not set. Add DATABASE_URI to backend/.env\n"
            "Example: DATABASE_URI=mssql+pymssql://sa:YOUR_PASSWORD@127.0.0.1:1433/smd\n"
            "If password contains @ use %%40 (e.g. Aa%%40123456 for Aa@12345)"
        )

    try:
        engine = create_engine(
            database_uri,
            connect_args={"timeout": 30, "login_timeout": 30},
            pool_pre_ping=True,
            pool_recycle=3600,
        )
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
        # Inject so _get_session() can use it
        import infrastructure.databases.mssql as mssql
        mssql.engine = engine
        mssql.SessionLocal = SessionLocal

        # Ensure tables exist (first real connection - may raise Login failed for 'sa')
        Base.metadata.create_all(bind=engine)
    except OperationalError as e:
        err = str(e).lower()
        if "login failed" in err or "18456" in str(e):
            print("")
            print("Login failed for database user (e.g. 'sa'). Check:")
            print("  1. SQL Server is running (127.0.0.1:1433)")
            print("  2. backend/.env DATABASE_URI: correct password for 'sa'")
            print("     - If password has @ use %%40 (e.g. Aa%%40123456 for Aa@12345)")
            print("  3. SQL Server: mixed mode (SQL Server + Windows auth) enabled")
            print("  4. User 'sa' is enabled and password is correct")
            print("")
        raise
    print("Database tables verified/created")
    print("-" * 50)
    
    # Seed roles
    seed_roles()
    print("-" * 50)

    # Seed AI permissions + grants
    seed_permissions_and_grants()
    print("-" * 50)
    
    # Seed ai_service user
    seed_ai_service_user()
    print("-" * 50)
    
    # Seed principal user
    seed_principal_user()
    print("-" * 50)

    # Seed department + subjects (no syllabus / no draft)
    seed_department_and_subjects()
    print("-" * 50)

    print("=" * 50)
    print("Database seeding completed successfully! (roles, permissions, users, department, subjects - no draft)")


if __name__ == '__main__':
    seed_all()

