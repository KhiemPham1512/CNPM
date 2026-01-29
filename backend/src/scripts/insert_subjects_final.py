import pymssql

subjects = [
    ('CS101', 'Introduction to Computer Science', 1, 3, 'ACTIVE'),
    ('CS102', 'Programming Fundamentals', 1, 3, 'ACTIVE'),
    ('CS201', 'Object-Oriented Programming', 1, 3, 'ACTIVE'),
    ('CS202', 'Data Structures and Algorithms', 1, 3, 'ACTIVE'),
    ('CS203', 'Database Management Systems', 1, 3, 'ACTIVE'),
    ('CS204', 'Operating Systems', 1, 3, 'ACTIVE'),
    ('CS205', 'Computer Networks', 1, 3, 'ACTIVE'),
    ('CS206', 'Software Engineering', 1, 3, 'ACTIVE'),
    ('CS207', 'Web Application Development', 1, 3, 'ACTIVE'),
    ('CS208', 'Artificial Intelligence Fundamentals', 1, 3, 'ACTIVE'),
]

def run():
    try:
        conn = pymssql.connect(
            server='127.0.0.1',
            user='sa',
            password='Aa@123456',
            database='smd',
            port=14330
        )
        print("Connected to database.")
        cursor = conn.cursor()
        
        # Check existing codes
        cursor.execute("SELECT code FROM subject")
        existing_codes = {row[0] for row in cursor.fetchall()}
        print(f"Existing count: {len(existing_codes)}")
        
        inserted = 0
        for code, name, dept_id, credits, status in subjects:
            if code in existing_codes:
                print(f"Skipping {code}")
                continue
            
            cursor.execute(
                "INSERT INTO subject (code, name, department_id, credits, status) VALUES (%s, %s, %d, %d, %s)",
                (code, name, dept_id, credits, status)
            )
            print(f"Inserted: {code}")
            inserted += 1
        
        conn.commit()
        print(f"Total inserted: {inserted}")
        conn.close()
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    run()
