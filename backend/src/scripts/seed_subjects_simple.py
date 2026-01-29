"""
Seed Subject Data - Simple Version

Insert sample Computer Science subjects using existing infrastructure.
Run this from backend/src directory: python -m scripts.seed_subjects_simple
"""
from infrastructure.databases.mssql import get_session
from infrastructure.models.subject import Subject as SubjectModel

def seed_subjects():
    """Insert sample subjects into the database."""
    
    subjects_data = [
        {'code': 'CS101', 'name': 'Introduction to Computer Science', 'department_id': 1},
        {'code': 'CS102', 'name': 'Programming Fundamentals', 'department_id': 1},
        {'code': 'CS201', 'name': 'Object-Oriented Programming', 'department_id': 1},
        {'code': 'CS202', 'name': 'Data Structures and Algorithms', 'department_id': 1},
        {'code': 'CS203', 'name': 'Database Management Systems', 'department_id': 1},
        {'code': 'CS204', 'name': 'Operating Systems', 'department_id': 1},
        {'code': 'CS205', 'name': 'Computer Networks', 'department_id': 1},
        {'code': 'CS206', 'name': 'Software Engineering', 'department_id': 1},
        {'code': 'CS207', 'name': 'Web Application Development', 'department_id': 1},
        {'code': 'CS208', 'name': 'Artificial Intelligence Fundamentals', 'department_id': 1},
    ]
    
    print("🌱 Seeding subjects...")
    
    db = get_session()
    try:
        # Check existing subjects
        existing_subjects = db.query(SubjectModel).all()
        existing_codes = {s.code for s in existing_subjects}
        
        print(f"ℹ️  Found {len(existing_subjects)} existing subjects")
        
        # Insert new subjects
        inserted_count = 0
        for subject_data in subjects_data:
            code = subject_data['code']
            
            if code in existing_codes:
                print(f"⏭️  Skipping {code} (already exists)")
                continue
            
            subject = SubjectModel(
                code=code,
                name=subject_data['name'],
                department_id=subject_data['department_id']
            )
            db.add(subject)
            print(f"✅ Inserted: {code} - {subject_data['name']}")
            inserted_count += 1
        
        db.commit()
        print(f"\n✅ Successfully inserted {inserted_count} new subjects!")
        
        # Show all subjects
        print("\n📋 All subjects in database:")
        all_subjects = db.query(SubjectModel).order_by(SubjectModel.code).all()
        for subj in all_subjects:
            print(f"  ID {subj.subject_id}: {subj.code} - {subj.name}")
        
        print(f"\n📊 Total subjects: {len(all_subjects)}")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
        raise
    finally:
        db.close()

if __name__ == '__main__':
    seed_subjects()
