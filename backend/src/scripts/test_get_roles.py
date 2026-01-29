"""Test GET user roles endpoint"""
import requests
import json

BASE_URL = "http://localhost:9999"

# Login as admin
print("1. Login as admin...")
r = requests.post(f"{BASE_URL}/auth/login", json={"username":"admin","password":"admin123"})
if r.status_code != 200:
    print(f"FAILED: Cannot login. Status: {r.status_code}")
    exit(1)

token = r.json()["data"]["token"]
print(f"OK: Got token")

headers = {"Authorization": f"Bearer {token}"}

# Test get roles for different users
print("\n2. Testing GET /users/{id}/roles...")
for user_id in [1, 2, 3, 4, 5, 6, 7, 8, 9]:
    print(f"\nUser ID {user_id}:")
    r = requests.get(f"{BASE_URL}/users/{user_id}/roles", headers=headers)
    print(f"  Status: {r.status_code}")
    
    if r.status_code == 200:
        data = r.json()
        print(f"  Roles: {data.get('data', [])}")
    elif r.status_code == 404:
        print(f"  Not found")
    elif r.status_code == 500:
        print(f"  ERROR 500 - INTERNAL SERVER ERROR")
        print(f"  Response: {r.text[:300]}")
    else:
        print(f"  Response: {r.text[:200]}")

print("\n3. List all users to see which exist...")
r = requests.get(f"{BASE_URL}/users", headers=headers)
if r.status_code == 200:
    users = r.json()["data"]
    print(f"Total users: {len(users)}")
    for u in users:
        print(f"  - ID {u['user_id']}: {u['username']} ({u['full_name']})")
