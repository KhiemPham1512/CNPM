"""
Test Admin User Management API
Direct backend API test to verify permissions
"""
import requests
import json

BASE_URL = "http://localhost:9999"

def test_admin_operations():
    print("="*70)
    print("TESTING ADMIN USER MANAGEMENT")
    print("="*70)
    
    # Step 1: Login as admin
    print("\n1. Login as admin...")
    login_response = requests.post(
        f"{BASE_URL}/auth/login",
        json={"username": "admin", "password": "admin123"}
    )
    print(f"   Status: {login_response.status_code}")
    print(f"   Response: {login_response.text[:200]}")
    
    if login_response.status_code != 200:
        print("   ❌ FAILED: Cannot login as admin")
        return
    
    admin_token = login_response.json()["data"]["token"]
    print(f"   ✅ SUCCESS: Got admin token")
    
    headers = {"Authorization": f"Bearer {admin_token}"}
    
    # Step 2: List users
    print("\n2. List all users...")
    list_response = requests.get(f"{BASE_URL}/users", headers=headers)
    print(f"   Status: {list_response.status_code}")
    
    if list_response.status_code != 200:
        print(f"   ❌ FAILED: {list_response.text}")
        return
    
    users = list_response.json()["data"]
    print(f"   ✅ SUCCESS: Found {len(users)} users")
    for u in users:
        print(f"      - {u['user_id']}: {u['username']} ({u['full_name']})")
    
    # Step 3: Create a test user
    print("\n3. Create new test user...")
    create_response = requests.post(
        f"{BASE_URL}/users",
        headers=headers,
        json={
            "username": "testuser999",
            "password": "test123",
            "full_name": "Test User 999",
            "email": "test999@test.com",
            "status": "active"
        }
    )
    print(f"   Status: {create_response.status_code}")
    print(f"   Response: {create_response.text[:300]}")
    
    if create_response.status_code == 201:
        new_user = create_response.json()["data"]
        new_user_id = new_user["user_id"]
        print(f"   ✅ SUCCESS: Created user ID {new_user_id}")
    elif create_response.status_code == 400 and "already exists" in create_response.text.lower():
        print(f"   ⚠ User already exists, will try to find it...")
        # Find existing user
        for u in users:
            if u["username"] == "testuser999":
                new_user_id = u["user_id"]
                print(f"   ✅ Found existing user ID {new_user_id}")
                break
        else:
            print("   ❌ FAILED: Cannot find or create test user")
            return
    else:
        print(f"   ❌ FAILED: {create_response.text}")
        return
    
    # Step 4: Assign ADMIN role
    print(f"\n4. Assign ADMIN role to user {new_user_id}...")
    assign_response = requests.post(
        f"{BASE_URL}/users/{new_user_id}/roles",
        headers=headers,
        json={"role_name": "ADMIN"}
    )
    print(f"   Status: {assign_response.status_code}")
    print(f"   Response: {assign_response.text[:300]}")
    
    if assign_response.status_code == 200:
        print(f"   ✅ SUCCESS: Assigned ADMIN role")
    else:
        print(f"   ❌ FAILED: Cannot assign ADMIN role")
        print(f"   Full response: {assign_response.text}")
    
    # Step 5: Get user roles
    print(f"\n5. Get roles for user {new_user_id}...")
    roles_response = requests.get(
        f"{BASE_URL}/users/{new_user_id}/roles",
        headers=headers
    )
    print(f"   Status: {roles_response.status_code}")
    print(f"   Response: {roles_response.text[:300]}")
    
    if roles_response.status_code == 200:
        roles = roles_response.json()["data"]
        print(f"   ✅ SUCCESS: User has roles: {roles}")
    else:
        print(f"   ❌ FAILED: Cannot get user roles")
    
    # Step 6: Delete user
    print(f"\n6. Delete user {new_user_id}...")
    delete_response = requests.delete(
        f"{BASE_URL}/users/{new_user_id}",
        headers=headers
    )
    print(f"   Status: {delete_response.status_code}")
    print(f"   Response: {delete_response.text if delete_response.text else '(empty - 204 No Content)'}")
    
    if delete_response.status_code == 204:
        print(f"   ✅ SUCCESS: User deleted")
    else:
        print(f"   ❌ FAILED: Cannot delete user")
        print(f"   Full response: {delete_response.text}")
    
    # Step 7: Test with non-admin user
    print("\n7. Test DELETE with non-admin (lecturer)...")
    lecturer_login = requests.post(
        f"{BASE_URL}/auth/login",
        json={"username": "lecturer", "password": "lecturer123"}
    )
    
    if lecturer_login.status_code == 200:
        lecturer_token = lecturer_login.json()["data"]["token"]
        lecturer_headers = {"Authorization": f"Bearer {lecturer_token}"}
        
        # Try to delete a user (should fail with 403)
        delete_as_lecturer = requests.delete(
            f"{BASE_URL}/users/1",  # Try to delete admin user
            headers=lecturer_headers
        )
        print(f"   Status: {delete_as_lecturer.status_code}")
        print(f"   Response: {delete_as_lecturer.text[:300]}")
        
        if delete_as_lecturer.status_code == 403:
            print(f"   ✅ SUCCESS: Correctly blocked non-admin from deleting")
        else:
            print(f"   ❌ SECURITY ISSUE: Non-admin was able to delete! Status: {delete_as_lecturer.status_code}")
    
    print("\n" + "="*70)
    print("TEST COMPLETE")
    print("="*70)

if __name__ == "__main__":
    try:
        test_admin_operations()
    except Exception as e:
        print(f"\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
