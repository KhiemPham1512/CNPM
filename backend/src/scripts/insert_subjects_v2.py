import os
from sqlalchemy import create_engine, text
from dotenv import load_dotenv
from pathlib import Path

# Try to load .env from parent directory
BASE_DIR = Path(__file__).resolve().parent.parent # backend/
ENV_PATH = BASE_DIR / ".env"
ENV_PATH_SRC = BASE_DIR / "src" / ".env"

if ENV_PATH.exists():
    load_dotenv(dotenv_path=ENV_PATH)
elif ENV_PATH_SRC.exists():
    load_dotenv(dotenv_path=ENV_PATH_SRC)
else:
    load_dotenv()

DATABASE_URI = os.environ.get('DATABASE_URI')

if not DATABASE_URI:
    print("Error: DATABASE_URI not found in environment.")
    # Fallback to the one I found in .env if not loaded correctly
    DATABASE_URI = "mssql+pymssql://sa:Aa%40123456@127.0.0.1:14330/smd"
    print(f"Using fallback URI: {DATABASE_URI}")
else:
    print(f"Using DATABASE_URI: {DATABASE_URI.split('@')[0]}@***")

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

def run():
    engine = create_engine(DATABASE_URI)
    
    with engine.connect() as connection:
        # Check if table exists (optional, but good for safety)
        # Assuming table 'subjects' exists based on controller code
        
        # Check existing codes to avoid duplicates
        result = connection.execute(text("SELECT code FROM subjects"))
        existing_codes = {row[0] for row in result}
        print(f"Existing subjects in DB: {len(existing_codes)}")
        
        inserted = 0
        for code, name, dept_id in subjects:
            if code in existing_codes:
                print(f"Skipping {code} (already exists)")
                continue
            
            try:
                connection.execute(
                    text("INSERT INTO subjects (code, name, department_id) VALUES (:code, :name, :dept_id)"),
                    {"code": code, "name": name, "dept_id": dept_id}
                )
                print(f"Inserted: {code} - {name}")
                inserted += 1
            except Exception as e:
                print(f"Error inserting {code}: {e}")
        
        connection.commit()
        print(f"Total inserted: {inserted}")

if __name__ == "__main__":
    run()
