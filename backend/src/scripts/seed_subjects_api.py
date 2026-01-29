"""
Quick script to seed subjects via API endpoint.

This sends a POST request to create subjects using the existing /subjects endpoint.
Requires ADMIN credentials.
"""
import requests
import json

API_BASE = "http://localhost:9999"
ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "admin123"

def seed_subjects_via_api():
    """Seed subjects by calling the API."""
    
    subjects = [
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
    
    print("🌱 Seeding subjects via API...")
    print(f"API Base: {API_BASE}")
    
    # Step 1: Login as admin
    print("\n1️⃣ Logging in as admin...")
    login_response = requests.post(
        f"{API_BASE}/auth/login",
        json={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD}
    )
    
    if login_response.status_code != 200:
        print(f"❌ Login failed: {login_response.status_code}")
        print(login_response.text)
        return
    
    token = login_response.json()['data']['token']
    print(f"✅ Logged in successfully (token: {token[:20]}...)")
    
    headers = {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/json'
    }
    
    # Step 2: Check existing subjects
    print("\n2️⃣ Checking existing subjects...")
    try:
        list_response = requests.get(f"{API_BASE}/subjects", headers=headers)
        if list_response.status_code == 200:
            existing_subjects = list_response.json().get('data', [])
            existing_codes = {s['code'] for s in existing_subjects}
            print(f"ℹ️  Found {len(existing_subjects)} existing subjects")
        else:
            existing_codes = set()
            print(f"⚠️  Could not fetch existing subjects (status: {list_response.status_code})")
    except Exception as e:
        existing_codes = set()
        print(f"⚠️  Could not fetch existing subjects: {e}")
    
    # Step 3: Insert subjects
    print("\n3️⃣ Inserting subjects...")
    inserted_count = 0
    skipped_count = 0
    failed_count = 0
    
    for subject in subjects:
        code = subject['code']
        
        if code in existing_codes:
            print(f"⏭️  Skipping {code} (already exists)")
            skipped_count += 1
            continue
        
        try:
            response = requests.post(
                f"{API_BASE}/subjects",
                headers=headers,
                json=subject
            )
            
            if response.status_code in [200, 201]:
                print(f"✅ Inserted: {code} - {subject['name']}")
                inserted_count += 1
            else:
                print(f"❌ Failed to insert {code}: {response.status_code} - {response.text[:100]}")
                failed_count += 1
        except Exception as e:
            print(f"❌ Error inserting {code}: {e}")
            failed_count += 1
    
    # Step 4: Summary
    print(f"\n📊 Summary:")
    print(f"  ✅ Inserted: {inserted_count}")
    print(f"  ⏭️  Skipped: {skipped_count}")
    print(f"  ❌ Failed: {failed_count}")
    print(f"  📋 Total attempted: {len(subjects)}")
    
    # Step 5: List all subjects
    print("\n4️⃣ Listing all subjects...")
    try:
        final_response = requests.get(f"{API_BASE}/subjects", headers=headers)
        if final_response.status_code == 200:
            all_subjects = final_response.json().get('data', [])
            print(f"\n📋 All subjects ({len(all_subjects)}):")
            for s in sorted(all_subjects, key=lambda x: x.get('code', '')):
                print(f"  ID {s.get('subject_id')}: {s.get('code')} - {s.get('name')}")
        else:
            print(f"❌ Could not list subjects: {final_response.status_code}")
    except Exception as e:
        print(f"❌ Error listing subjects: {e}")

if __name__ == '__main__':
    seed_subjects_via_api()
