"""
Database Initialization Script

Idempotent initialization script that safely initializes the SMD database:
1. Creates schema (if tables don't exist)
2. Seeds critical reference data (6 roles)
3. Optionally seeds demo data

SAFE TO RUN MULTIPLE TIMES - does not destroy existing data.

Usage:
    python -m scripts.init_db
    python -m scripts.init_db --with-demo  # Also seed demo users/subjects
"""
import sys
from pathlib import Path
import argparse

# Bootstrap: ensure backend/src is in sys.path
_script_dir = Path(__file__).resolve().parent
_src_dir = _script_dir.parent
if str(_src_dir) not in sys.path:
    sys.path.insert(0, str(_src_dir))

from dotenv import load_dotenv

# Load .env from backend/ directory
env_path = _src_dir.parent / ".env"  # backend/.env
env_path_src = _src_dir / ".env"  # backend/src/.env
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
elif env_path_src.exists():
    load_dotenv(dotenv_path=env_path_src)
else:
    load_dotenv()


def init_database(seed_demo=False):
    """Initialize database schema and seed critical data."""
    from config import Config
    from infrastructure.databases.base import Base
    from sqlalchemy import create_engine, inspect
    from sqlalchemy.orm import sessionmaker
    from infrastructure.models.role import Role
    from datetime import datetime
    
    # Import all models to ensure they're registered with Base.metadata
    from infrastructure.models import (
        user, role, user_role, permission, role_permission,
        department, program, subject, subject_relation,
        syllabus, syllabus_version, syllabus_section,
        plo, clo, clo_plo_map, assessment_item,
        review_round, review_comment, workflow_action,
        notification, subscription, feedback, file_asset,
        ai_job, ai_summary, system_setting, audit_log
    )
    
    print("=" * 70)
    print("SMD DATABASE INITIALIZATION")
    print("=" * 70)
    print()
    
    # Check DATABASE_URI
    database_uri = Config.DATABASE_URI
    if not database_uri:
        import os
        database_uri = os.environ.get('DATABASE_URI')
        if not database_uri:
            print("✗ DATABASE_URI is not set")
            print()
            print("Please set DATABASE_URI in your .env file:")
            print("  DATABASE_URI=mssql+pymssql://sa:Aa%40123456@127.0.0.1:14330/smd")
            print()
            print("Note: Use port 14330 for Docker, or 1433 for local SQL Server")
            return False
    
    # Mask password for display
    masked_uri = database_uri
    if '@' in database_uri and ':' in database_uri:
        try:
            parts = database_uri.split('@')
            auth = parts[0].split('://')
            if len(auth) == 2:
                scheme = auth[0]
                user_pass = auth[1].split(':')
                if len(user_pass) == 2:
                    masked_uri = f"{scheme}://{user_pass[0]}:***@{parts[1]}"
        except:
            masked_uri = "mssql+pymssql://***:***@***:***/***"
    
    print(f"Connection: {masked_uri}")
    print()
    
    # Create engine
    try:
        engine = create_engine(
            database_uri,
            connect_args={'timeout': 30, 'login_timeout': 30},
            pool_pre_ping=True,
            pool_recycle=3600,
            echo=False
        )
        
        # Test connection
        with engine.connect():
            print("✓ Database connection successful")
        
    except Exception as e:
        error_msg = str(e)
        print(f"✗ Connection failed: {error_msg[:200]}")
        
        if "cannot open database" in error_msg.lower() or "does not exist" in error_msg.lower():
            print()
            print("⚠ Database 'smd' does not exist")
            print()
            print("Please create it first:")
            print("  - For Docker: docker compose -f docker-compose-mssql.yml up -d")
            print("  - For local SQL Server: CREATE DATABASE smd;")
        elif "login failed" in error_msg.lower():
            print()
            print("⚠ Login failed - check password in .env")
            print("  Ensure @ is encoded as %40 in DATABASE_URI")
        
        return False
    
    print()
    print("-" * 70)
    print("STEP 1: Creating/Verifying Schema")
    print("-" * 70)
    
    try:
        # Check existing tables
        inspector = inspect(engine)
        existing_tables = inspector.get_table_names()
        
        if existing_tables:
            print(f"Found {len(existing_tables)} existing tables")
            print("  Skipping table creation (tables already exist)")
        else:
            print("No tables found - creating schema...")
            Base.metadata.create_all(bind=engine)
            inspector = inspect(engine)
            created_tables = inspector.get_table_names()
            print(f"✓ Created {len(created_tables)} tables")
        
    except Exception as e:
        print(f"✗ Schema creation failed: {e}")
        return False
    
    print()
    print("-" * 70)
    print("STEP 2: Seeding Critical Reference Data (6 Roles)")
    print("-" * 70)
    
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = SessionLocal()
    
    try:
        # Required roles for the system
        REQUIRED_ROLES = ['ADMIN', 'LECTURER', 'HOD', 'AA', 'PRINCIPAL', 'STUDENT']
        
        roles_created = 0
        roles_existing = 0
        
        for role_name in REQUIRED_ROLES:
            existing_role = db.query(Role).filter_by(role_name=role_name).first()
            if not existing_role:
                role = Role(role_name=role_name)
                db.add(role)
                db.flush()
                roles_created += 1
                print(f"  ✓ Created role: {role_name}")
            else:
                roles_existing += 1
                print(f"  - Role exists: {role_name}")
        
        db.commit()
        
        if roles_created > 0:
            print(f"✓ Created {roles_created} new roles")
        if roles_existing > 0:
            print(f"  ({roles_existing} roles already existed)")
        
    except Exception as e:
        db.rollback()
        print(f"✗ Role seeding failed: {e}")
        db.close()
        return False
    finally:
        db.close()
    
    # Optional demo data
    if seed_demo:
        print()
        print("-" * 70)
        print("STEP 3: Seeding Demo Data")
        print("-" * 70)
        
        try:
            # Import and run seed_demo
            import scripts.seed_demo as seed_demo_module
            seed_demo_module.seed_all()
        except Exception as e:
            print(f"✗ Demo seeding failed: {e}")
            print("  You can run it manually later: python -m scripts.seed_demo")
    
    print()
    print("=" * 70)
    print("✓ DATABASE INITIALIZATION COMPLETE")
    print("=" * 70)
    print()
    print("Database is ready for use!")
    print()
    
    if not seed_demo:
        print("Optional next steps:")
        print("  - Seed demo users/subjects: python -m scripts.seed_demo")
        print("  - Start backend: python backend/src/app.py")
    
    return True


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Initialize SMD database')
    parser.add_argument(
        '--with-demo',
        action='store_true',
        help='Also seed demo users and subjects'
    )
    
    args = parser.parse_args()
    
    success = init_database(seed_demo=args.with_demo)
    sys.exit(0 if success else 1)
