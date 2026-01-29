"""
Insert Subjects using pymssql

This script directly inserts subjects using pymssql (which is already in requirements.txt).
Run: python scripts/insert_subjects_pymssql.py
"""
import pymssql

# Database configuration
DB_CONFIG = {
    'server': 'localhost',
    'port': 14330,
    'user': 'sa',
    'password': 'YourStrong@Passw0rd',
    'database': 'SMD_DB'
}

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
    """Insert subjects using pymssql."""
    print("🌱 Connecting to database...")
    print(f"   Server: {DB_CONFIG['server']}:{DB_CONFIG['port']}")
    print(f"   Database: {DB_CONFIG['database']}")
    
    try:
        conn = pymssql.connect(
            server=DB_CONFIG['server'],
            port=DB_CONFIG['port'],
            user=DB_CONFIG['user'],
            password=DB_CONFIG['password'],
            database=DB_CONFIG['database']
        )
        cursor = conn.cursor()
        print("✅ Connected successfully!")
        
        # Check existing subjects
        cursor.execute("SELECT code FROM subjects")
        existing_codes = {row[0] for row in cursor.fetchall()}
        print(f"\nℹ️  Found {len(existing_codes)} existing subjects")
        if existing_codes:
            print(f"   Existing codes: {sorted(existing_codes)}")
        
        # Insert new subjects
        print("\n📝 Inserting new subjects...")
        inserted_count = 0
        skipped_count = 0
        
        for code, name, dept_id in subjects:
            if code in existing_codes:
                print(f"⏭️  Skipping {code} (already exists)")
                skipped_count += 1
                continue
            
            try:
                cursor.execute(
                    "INSERT INTO subjects (code, name, department_id) VALUES (%s, %s, %d)",
                    (code, name, dept_id)
                )
                print(f"✅ Inserted: {code} - {name}")
                inserted_count += 1
            except Exception as e:
                error_msg = str(e)
                if 'duplicate' in error_msg.lower() or 'unique' in error_msg.lower():
                    print(f"⏭️  Skipping {code} (duplicate key)")
                    skipped_count += 1
                else:
                    print(f"❌ Error inserting {code}: {e}")
        
        conn.commit()
        print(f"\n📊 Summary:")
        print(f"   ✅ Inserted: {inserted_count}")
        print(f"   ⏭️  Skipped: {skipped_count}")
        print(f"   📋 Total: {len(subjects)}")
        
        # List all subjects
        print("\n📋 All subjects in database:")
        cursor.execute("SELECT subject_id, code, name FROM subjects ORDER BY code")
        all_subjects = cursor.fetchall()
        for row in all_subjects:
            print(f"   ID {row[0]}: {row[1]} - {row[2]}")
        
        print(f"\n✅ Total subjects in database: {len(all_subjects)}")
        
        cursor.close()
        conn.close()
        print("\n✅ Done!")
        
    except pymssql.Error as e:
        print(f"\n❌ Database error: {e}")
        return False
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    insert_subjects()
