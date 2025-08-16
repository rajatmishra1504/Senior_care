import requests
import time

# Test with proper authentication
try:
    print("=== Testing Voice Assistant with Authentication ===")
    
    # First, log in to get a token
    login_data = {
        "email": "s@gmail.com",  # Use email instead of username
        "password": "pass"
    }
    
    login_response = requests.post("http://127.0.0.1:5000/api/v1/auth/login", json=login_data)
    print(f"Login status: {login_response.status_code}")
    
    if login_response.status_code == 200:
        token = login_response.json().get("access_token")
        print(f"Got token: {token[:20]}...")
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Send text message to voice assistant
        voice_data = {"text": "Hello, can you hear me?"}
        
        print("Sending voice assistant request...")
        voice_response = requests.post("http://127.0.0.1:5000/api/v1/voice_assistant/", 
                                     data=voice_data, headers=headers)
        
        print(f"Voice response status: {voice_response.status_code}")
        print(f"Voice response: {voice_response.text}")
        
        if voice_response.status_code == 200:
            response_data = voice_response.json()
            chat_id = response_data.get("chat_id")
            print(f"Chat ID: {chat_id}")
            
            # Wait a moment for background processing
            print("Waiting for AI processing...")
            time.sleep(5)
            
            # Check response
            response_check = requests.get(f"http://127.0.0.1:5000/api/v1/voice_assistant/response/{chat_id}",
                                        headers=headers)
            print(f"Response check status: {response_check.status_code}")
            print(f"Response check: {response_check.text}")
        
    else:
        print(f"Login failed: {login_response.text}")
        
except Exception as e:
    print(f"Error: {e}")
