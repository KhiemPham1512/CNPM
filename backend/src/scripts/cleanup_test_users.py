"""Clean up test users and reset to clean state"""
import requests

BASE_URL = "http://localhost:9999"

print("Cleaning up test users...")
print("="*60)

# Login as admin
r = requests.post(f"{BASE_URL}/auth/login", json={"username":"admin","password":"admin123"})
if r.status_code != 200:
    print("FAILED: Cannot login as admin")
    exit(1)

token = r.json()["data"]["token"]
headers = {"Authorization": f"Bearer {token}"}

# Get all users
r = requests.get(f"{BASE_URL}/users", headers=headers)
if r.status_code != 200:
    print("FAILED: Cannot list users")
    exit(1)

users = r.json()["data"]
print(f"\nFound {len(users)} users:")
for u in users:
    print(f"  - ID {u['user_id']}: {u['username']}")

# Delete test users (keep the 6 core users: admin, lecturer, hod, aa, principal, student)
core_usernames = ['admin', 'lecturer', 'hod', 'aa', 'principal', 'student']
deleted = 0

for u in users:
    if u['username'] not in core_usernames:
        print(f"\nDeleting test user: {u['username']} (ID {u['user_id']})")
        r = requests.delete(f"{BASE_URL}/users/{u['user_id']}", headers=headers)
        if r.status_code == 204:
            print(f"  OK: Deleted")
            deleted += 1
        else:
            print(f"  FAILED: Status {r.status_code}, Response: {r.text[:200]}")

print(f"\n{'='*60}")
print(f"Cleanup complete!")
print(f"Deleted {deleted} test users")
print(f"Remaining: 6 core users (admin, lecturer, hod, aa, principal, student)")
print(f"{'='*60}")
