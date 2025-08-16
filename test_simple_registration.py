import requests
import json
from datetime import datetime

def test_registration_simple():
    base_url = "http://localhost:5000"
    
    print("Testing Enhanced Registration...")
    
    # Test data with new fields
    test_user = {
        "username": f"test_user_{datetime.now().strftime('%H%M%S')}",
        "email": f"test_{datetime.now().strftime('%H%M%S')}@example.com",
        "password": "testpass123",
        "role": "senior",
        "contact_number": "+1234567890",
        "date_of_birth": "1950-06-15",
        "city": "New York",
        "state": "NY",
        "country": "USA"
    }
    
    try:
        # Test registration
        response = requests.post(
            f"{base_url}/api/v1/auth/register",
            data=test_user,
            timeout=10
        )
        
        print(f"Registration Status: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code == 201:
            print("✅ Registration successful!")
            
            # Test login
            login_data = {
                "email": test_user["email"],
                "password": test_user["password"]
            }
            
            login_response = requests.post(
                f"{base_url}/api/v1/auth/login",
                json=login_data,
                timeout=10
            )
            
            print(f"Login Status: {login_response.status_code}")
            
            if login_response.status_code == 200:
                token = login_response.json().get("access_token")
                print("✅ Login successful!")
                
                # Test profile fetch
                headers = {"Authorization": f"Bearer {token}"}
                profile_response = requests.get(
                    f"{base_url}/api/v1/user/me",
                    headers=headers,
                    timeout=10
                )
                
                print(f"Profile Status: {profile_response.status_code}")
                
                if profile_response.status_code == 200:
                    profile = profile_response.json()
                    print("✅ Profile fetch successful!")
                    print("Profile data:")
                    for key, value in profile.items():
                        print(f"  {key}: {value}")
                else:
                    print("❌ Profile fetch failed")
                    print(profile_response.text)
            else:
                print("❌ Login failed")
                print(login_response.text)
        else:
            print("❌ Registration failed")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    test_registration_simple()
