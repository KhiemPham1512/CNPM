"""
Database Diagnosis Script

Comprehensive diagnostic tool to check database connection, tables, and data state.

Usage:
    python -m scripts.db_diagnosis
    or
    python scripts/db_diagnosis.py
"""
import sys
from pathlib import Path
from datetime import datetime

# Bootstrap: ensure backend/src is in sys.path
_script_dir = Path(__file__).resolve().parent
_src_dir = _script_dir.parent
if str(_src_dir) not in sys.path:
    sys.path.insert(0, str(_src_dir))


def diagnose():
    """Run comprehensive database diagnostics."""
    from dotenv import load_dotenv
    from sqlalchemy import create_engine, text, inspect
    from sqlalchemy.exc import OperationalError, ProgrammingError
    import os

    # Load .env
    env_path = _src_dir.parent / ".env"
    env_path_src = _src_dir / ".env"
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)
        print(f"✓ Loaded .env from: {env_path}")
    elif env_path_src.exists():
        load_dotenv(dotenv_path=env_path_src)
        print(f"✓ Loaded .env from: {env_path_src}")
    else:
        load_dotenv()
        print("⚠ No .env file found, using environment variables")

    print("=" * 70)
    print("SMD DATABASE DIAGNOSIS")
    print("=" * 70)
    print(f"Timestamp: {datetime.now().isoformat()}")
    print()

    database_uri = os.environ.get('DATABASE_URI')
    if not database_uri:
        print("✗ DATABASE_URI is not set in .env")
        print()
        print("Expected format:")
        print("  DATABASE_URI=mssql+pymssql://sa:Aa%40123456@127.0.0.1:14330/smd")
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

    print(f"Connection URI: {masked_uri}")
    
    # Extract connection details
    try:
        if '@' in database_uri:
            host_part = database_uri.split('@')[1]
            if '/' in host_part:
                host_port = host_part.split('/')[0]
                dbname = host_part.split('/')[1]
                if ':' in host_port:
                    host, port = host_port.split(':')
                else:
                    host = host_port
                    port = "1433"
                print(f"Host: {host}")
                print(f"Port: {port}")
                print(f"Database: {dbname}")
    except:
        pass
    
    print()
    print("-" * 70)
    print("STEP 1: Testing Connection")
    print("-" * 70)

    try:
        engine = create_engine(
            database_uri,
            connect_args={'timeout': 10, 'login_timeout': 10},
            pool_pre_ping=True
        )
        
        with engine.connect() as conn:
            # Test basic connection
            result = conn.execute(text("SELECT @@VERSION as version, @@SERVERNAME as server"))
            row = result.fetchone()
            print(f"✓ Connection successful")
            print(f"  Server: {row[1]}")
            print(f"  Version: {row[0][:80]}...")
            
            # Get current database
            result = conn.execute(text("SELECT DB_NAME() as db_name"))
            current_db = result.fetchone()[0]
            print(f"  Current DB: {current_db}")

    except OperationalError as e:
        error_msg = str(e)
        print(f"✗ Connection failed: {error_msg[:200]}")
        
        if "cannot open database" in error_msg.lower() or "database does not exist" in error_msg.lower():
            print()
            print("⚠ DATABASE DOES NOT EXIST")
            print()
            print("The 'smd' database needs to be created. Options:")
            print("  1. Run Docker init: docker compose -f docker-compose-mssql.yml up -d")
            print("  2. Or manually create: CREATE DATABASE smd;")
            return False
        elif "login failed" in error_msg.lower():
            print()
            print("⚠ LOGIN FAILED")
            print("  Check password in .env matches SQL Server 'sa' password")
            print("  Remember to URL-encode special chars (@ → %40)")
            return False
        else:
            print()
            print("⚠ CONNECTION ERROR")
            print("  Is SQL Server running?")
            print("  Check: docker ps | grep mssql")
            return False
    except Exception as e:
        print(f"✗ Unexpected error: {e}")
        return False

    print()
    print("-" * 70)
    print("STEP 2: Analyzing Schema")
    print("-" * 70)

    try:
        inspector = inspect(engine)
        tables = inspector.get_table_names()
        
        if not tables:
            print("⚠ No tables found - database is empty")
            print()
            print("You need to run migrations or create schema:")
            print("  python -m scripts.init_db")
            return False
        
        print(f"✓ Found {len(tables)} tables:")
        for table in sorted(tables):
            print(f"  - {table}")

    except Exception as e:
        print(f"✗ Error inspecting schema: {e}")
        return False

    print()
    print("-" * 70)
    print("STEP 3: Checking Critical Data")
    print("-" * 70)

    try:
        with engine.connect() as conn:
            # Check roles (SQLAlchemy inspector returns lowercase table names)
            role_count = 0
            if 'role' in tables:
                result = conn.execute(text("SELECT COUNT(*) as cnt FROM role"))
                role_count = result.fetchone()[0]
                print(f"✓ role table: {role_count} roles")
                
                if role_count == 0:
                    print("  ⚠ No roles found - run seed script")
                elif role_count == 6:
                    print("  ✓ Expected 6 roles present")
                    result = conn.execute(text("SELECT role_name FROM role ORDER BY role_name"))
                    roles = [row[0] for row in result]
                    print(f"    Roles: {', '.join(roles)}")
            else:
                print("⚠ 'role' table not found")

            # Check users
            if 'user' in tables:
                result = conn.execute(text("SELECT COUNT(*) as cnt FROM [user]"))
                user_count = result.fetchone()[0]
                print(f"✓ user table: {user_count} users")
            else:
                print("⚠ 'user' table not found")

            # Check syllabi
            if 'syllabus' in tables:
                result = conn.execute(text("SELECT COUNT(*) as cnt FROM syllabus"))
                syllabus_count = result.fetchone()[0]
                print(f"✓ syllabus table: {syllabus_count} syllabi")
            else:
                print("⚠ 'syllabus' table not found")

            # Check syllabus_versions
            if 'syllabus_version' in tables:
                result = conn.execute(text("SELECT COUNT(*) as cnt FROM syllabus_version"))
                version_count = result.fetchone()[0]
                print(f"✓ syllabus_version table: {version_count} versions")
            else:
                print("⚠ 'syllabus_version' table not found")

    except Exception as e:
        print(f"✗ Error checking data: {e}")
        return False

    print()
    print("=" * 70)
    print("DIAGNOSIS COMPLETE")
    print("=" * 70)
    
    # Determine overall status
    if len(tables) >= 10 and role_count >= 6:
        print("✓ Database appears healthy and seeded")
        return True
    elif len(tables) > 0 and role_count >= 6:
        print("⚠ Database has schema and roles, but may need more seed data")
        print("  Consider running: python -m scripts.seed_demo")
        return True  # Still successful - basic setup is complete
    elif len(tables) > 0:
        print("⚠ Database has schema but needs roles")
        print("  Run: python -m scripts.init_db")
        return False
    else:
        print("⚠ Database is empty - needs initialization")
        print("  Run: python -m scripts.init_db")
        return False


if __name__ == '__main__':
    success = diagnose()
    sys.exit(0 if success else 1)
