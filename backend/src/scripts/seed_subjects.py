"""
Seed Subject Data

Insert sample Computer Science subjects into the subjects table.
"""
import sys
import os

# Add parent directory to path to import from src
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import create_engine, text
from config import Config

def seed_subjects():
    """Insert sample subjects into the database."""
    
    # Get database URI from config
    config = Config()
    engine = create_engine(config.DATABASE_URI)
    
    subjects_data = [
        ('CS101', 'Introduction to Computer Science', 1),
        ('CS102', 'Programming Fundamentals', 1),
        ('CS201', 'Object-Oriented Programming', 1),
        ('CS202', 'Data Structures and Algorithms', 1),
        ('CS203', 'Database Management Systems', 1),
        ('CS204', 'Operating Systems', 1),
        ('CS205', 'Computer Networks', 1),
        ('CS206', 'Software Engineering', 1),
        ('CS207', 'Web Application Development', 1),
        ('CS208', 'Artificial Intelligence Fundamentals', 1),
    ]
    
    print("🌱 Seeding subjects...")
    
    with engine.connect() as conn:
        # Check if subjects already exist
        result = conn.execute(text("SELECT COUNT(*) as count FROM subjects"))
        existing_count = result.fetchone()[0]
        
        if existing_count > 0:
            print(f"⚠️  Found {existing_count} existing subjects.")
            response = input("Do you want to add more subjects anyway? (y/n): ")
            if response.lower() != 'y':
                print("❌ Cancelled.")
                return
        
        # Insert subjects
        inserted_count = 0
        for code, name, dept_id in subjects_data:
            try:
                # Check if subject code already exists
                check_result = conn.execute(
                    text("SELECT COUNT(*) as count FROM subjects WHERE code = :code"),
                    {"code": code}
                )
                if check_result.fetchone()[0] > 0:
                    print(f"⏭️  Skipping {code} (already exists)")
                    continue
                
                # Insert subject
                conn.execute(
                    text("""
                        INSERT INTO subjects (code, name, department_id)
                        VALUES (:code, :name, :dept_id)
                    """),
                    {"code": code, "name": name, "dept_id": dept_id}
                )
                print(f"✅ Inserted: {code} - {name}")
                inserted_count += 1
            except Exception as e:
                print(f"❌ Error inserting {code}: {e}")
        
        conn.commit()
        print(f"\n✅ Successfully inserted {inserted_count} subjects!")
        
        # Show all subjects
        print("\n📋 All subjects in database:")
        result = conn.execute(text("SELECT subject_id, code, name FROM subjects ORDER BY code"))
        for row in result:
            print(f"  ID {row.subject_id}: {row.code} - {row.name}")

if __name__ == '__main__':
    try:
        seed_subjects()
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
