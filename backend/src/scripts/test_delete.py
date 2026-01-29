"""Simple test for admin DELETE user endpoint"""
import requests

BASE_URL = "http://localhost:9999"

print("Testing Admin User Management...")
print("="*60)

# 1. Login as admin
print("\n1. Login as admin...")
r = requests.post(f"{BASE_URL}/auth/login", json={"username":"admin","password":"admin123"})
if r.status_code != 200:
    print(f"FAILED: Cannot login. Status: {r.status_code}")
    exit(1)

admin_token = r.json()["data"]["token"]
print(f"OK: Got admin token")

headers = {"Authorization": f"Bearer {admin_token}"}

# 2. Create test user
print("\n2. Create test user...")
r = requests.post(f"{BASE_URL}/users", headers=headers, json={
    "username":"deltest999","password":"test123","full_name":"Delete Test",
    "email":"deltest@test.com","status":"active"
})

if r.status_code == 201:
    user_id = r.json()["data"]["user_id"]
    print(f"OK: Created user ID {user_id}")
elif "already exists" in r.text.lower():
    print("User already exists, finding it...")
    r = requests.get(f"{BASE_URL}/users", headers=headers)
    users = r.json()["data"]
    user_id = next((u["user_id"] for u in users if u["username"]=="deltest999"), None)
    if user_id:
        print(f"OK: Found existing user ID {user_id}")
    else:
        print("FAILED: Cannot find user")
        exit(1)
else:
    print(f"FAILED: Cannot create user. Status: {r.status_code}, Response: {r.text[:200]}")
    exit(1)

# 3. Delete user as admin
print(f"\n3. Delete user {user_id} as ADMIN...")
r = requests.delete(f"{BASE_URL}/users/{user_id}", headers=headers)
print(f"Status: {r.status_code}")
print(f"Response: {r.text if r.text else '(empty - 204 No Content)'}")

if r.status_code == 204:
    print("SUCCESS: Admin can delete user")
elif r.status_code == 403:
    print("FAILED: Admin got 403 Forbidden - permission check is wrong!")
    print(f"Full response: {r.text}")
else:
    print(f"FAILED: Unexpected status {r.status_code}")
    print(f"Full response: {r.text}")

# 4. Test with non-admin
print("\n4. Test DELETE with non-admin (lecturer)...")
r = requests.post(f"{BASE_URL}/auth/login", json={"username":"lecturer","password":"lecturer123"})
if r.status_code != 200:
    print("FAILED: Cannot login as lecturer")
    exit(1)

lecturer_token = r.json()["data"]["token"]
lecturer_headers = {"Authorization": f"Bearer {lecturer_token}"}

r = requests.delete(f"{BASE_URL}/users/1", headers=lecturer_headers)
print(f"Status: {r.status_code}")
print(f"Response: {r.text[:200] if r.text else '(empty)'}")

if r.status_code == 403:
    print("SUCCESS: Non-admin correctly blocked from deleting")
elif r.status_code == 204:
    print("SECURITY ISSUE: Non-admin was able to delete user!")
else:
    print(f"Unexpected status: {r.status_code}")

print("\n" + "="*60)
print("Test complete")
