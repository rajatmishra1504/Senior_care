"""
Test script to verify profile picture upload functionality
for all three user categories (senior, caregiver, family)
"""

import os
import requests
import json
import io
from PIL import Image

# Test configuration
BASE_URL = "http://localhost:5000"
API_URL = f"{BASE_URL}/api/v1"

# Test image data
def create_test_image():
    """Create a simple test image in memory"""
    img = Image.new('RGB', (100, 100), color='red')
    img_bytes = io.BytesIO()
    img.save(img_bytes, format='PNG')
    img_bytes.seek(0)
    return img_bytes

def test_login_and_upload(username, password, user_type):
    """Test login and profile picture upload for a specific user"""
    print(f"\n=== Testing {user_type} user: {username} ===")
    
    # Step 1: Login
    login_data = {
        "username": username,
        "password": password
    }
    
    session = requests.Session()
    
    try:
        # Login request
        login_response = session.post(f"{API_URL}/auth/login", json=login_data)
        print(f"Login response status: {login_response.status_code}")
        
        if login_response.status_code != 200:
            print(f"Login failed: {login_response.text}")
            return False
        
        login_result = login_response.json()
        print(f"Login successful! User ID: {login_result.get('user', {}).get('id')}")
        
        # Step 2: Test profile picture upload
        test_image = create_test_image()
        
        # Prepare multipart form data
        files = {
            'profile_pic': ('test_image.png', test_image, 'image/png')
        }
        
        # Include other user data
        data = {
            'username': username,
            'email': f"{username}@test.com"
        }
        
        # Upload profile picture
        upload_response = session.post(f"{API_URL}/user/update", files=files, data=data)
        print(f"Profile picture upload status: {upload_response.status_code}")
        
        if upload_response.status_code == 200:
            upload_result = upload_response.json()
            profile_pic_path = upload_result.get('user', {}).get('profile_pic')
            print(f"✅ Profile picture uploaded successfully: {profile_pic_path}")
            
            # Check if file exists
            if profile_pic_path:
                full_path = f"c:\\Users\\RAJAT\\Desktop\\soft-engg-project-may-2025-se-May-37\\frontend{profile_pic_path}"
                if os.path.exists(full_path):
                    print(f"✅ Profile picture file exists at: {full_path}")
                else:
                    print(f"❌ Profile picture file not found at: {full_path}")
            
            return True
        else:
            print(f"❌ Profile picture upload failed: {upload_response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing {user_type} user {username}: {str(e)}")
        return False

def check_uploads_directory():
    """Check if uploads directory exists and create if needed"""
    uploads_dir = "c:\\Users\\RAJAT\\Desktop\\soft-engg-project-may-2025-se-May-37\\frontend\\static\\uploads"
    
    if not os.path.exists(uploads_dir):
        print(f"Creating uploads directory: {uploads_dir}")
        os.makedirs(uploads_dir, exist_ok=True)
        return False
    else:
        print(f"✅ Uploads directory exists: {uploads_dir}")
        return True

def main():
    """Main test function"""
    print("🧪 Testing Profile Picture Upload Functionality")
    print("=" * 50)
    
    # Check uploads directory
    check_uploads_directory()
    
    # Test users for each category
    test_users = [
        ("testsenior", "password123", "Senior"),
        ("testcaregiver", "password123", "Caregiver"), 
        ("testfamily", "password123", "Family Member")
    ]
    
    results = []
    
    for username, password, user_type in test_users:
        success = test_login_and_upload(username, password, user_type)
        results.append((user_type, success))
    
    # Summary
    print("\n" + "=" * 50)
    print("📊 TEST RESULTS SUMMARY")
    print("=" * 50)
    
    all_passed = True
    for user_type, success in results:
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{user_type:15} | {status}")
        if not success:
            all_passed = False
    
    print("\n" + "=" * 50)
    if all_passed:
        print("🎉 ALL TESTS PASSED! Profile picture upload works for all user categories.")
    else:
        print("⚠️  SOME TESTS FAILED! Check the error messages above.")
    print("=" * 50)

if __name__ == "__main__":
    main()
