"""
Manual SQL Insert for Subjects

Run this with: python scripts/manual_insert_subjects.py

This script directly inserts subjects using raw SQL to bypass any ORM/import issues.
"""
import pyodbc

# Database connection string (matching backend config)
connection_string = (
    "DRIVER={ODBC Driver 17 for SQL Server};"
    "SERVER=localhost,14330;"
    "DATABASE=SMD_DB;"
    "UID=sa;"
    "PWD=YourStrong@Passw0rd"
)

subjects = [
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

def insert_subjects():
    """Insert subjects using raw SQL."""
    print("🌱 Connecting to database...")
    
    try:
        conn = pyodbc.connect(connection_string)
        cursor = conn.cursor()
        print("✅ Connected to SMD_DB")
        
        # Check existing subjects
        cursor.execute("SELECT code FROM subjects")
        existing_codes = {row[0] for row in cursor.fetchall()}
        print(f"ℹ️  Found {len(existing_codes)} existing subjects: {existing_codes}")
        
        # Insert new subjects
        inserted_count = 0
        for code, name, dept_id in subjects:
            if code in existing_codes:
                print(f"⏭️  Skipping {code} (already exists)")
                continue
            
            try:
                cursor.execute(
                    "INSERT INTO subjects (code, name, department_id) VALUES (?, ?, ?)",
                    (code, name, dept_id)
                )
                print(f"✅ Inserted: {code} - {name}")
                inserted_count += 1
            except pyodbc.IntegrityError as e:
                print(f"⏭️  Skipping {code} (constraint violation, probably already exists)")
            except Exception as e:
                print(f"❌ Error inserting {code}: {e}")
        
        conn.commit()
        print(f"\n✅ Successfully inserted {inserted_count} new subjects!")
        
        # List all subjects
        print("\n📋 All subjects in database:")
        cursor.execute("SELECT subject_id, code, name FROM subjects ORDER BY code")
        for row in cursor.fetchall():
            print(f"  ID {row[0]}: {row[1]} - {row[2]}")
        
        cursor.close()
        conn.close()
        print("\n✅ Done!")
        
    except pyodbc.Error as e:
        print(f"❌ Database error: {e}")
        return False
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    insert_subjects()
