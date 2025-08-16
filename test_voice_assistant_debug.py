import requests
import json
import time

# First, let's login to get a token
login_data = {
    "username": "testuser",  # Replace with actual test user
    "password": "testpass"   # Replace with actual password
}

try:
    # Login
    login_response = requests.post("http://127.0.0.1:5000/auth/login", json=login_data)
    print(f"Login response: {login_response.status_code}")
    
    if login_response.status_code == 200:
        token = login_response.json().get("access_token")
        print(f"Got token: {token[:20]}...")
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Send a text message to voice assistant
        voice_data = {
            "type": "text",
            "text": "Hello, how are you today?"
        }
        
        print("Sending voice assistant request...")
        voice_response = requests.post("http://127.0.0.1:5000/api/v1/voice_assistant/", 
                                     json=voice_data, headers=headers)
        print(f"Voice assistant response: {voice_response.status_code}")
        print(f"Response body: {voice_response.json()}")
        
        if voice_response.status_code == 202:
            chat_id = voice_response.json().get("chat_id")
            print(f"Got chat_id: {chat_id}")
            
            # Poll for response
            print("Polling for response...")
            for i in range(10):  # Poll up to 10 times
                time.sleep(2)
                response_req = requests.get(f"http://127.0.0.1:5000/api/v1/voice_assistant/response/{chat_id}",
                                          headers=headers)
                print(f"Poll {i+1}: Status {response_req.status_code}")
                
                if response_req.status_code == 200:
                    response_data = response_req.json()
                    print(f"SUCCESS! Got response: {response_data['ai_response'][:100]}...")
                    break
                elif response_req.status_code == 202:
                    print("Still processing...")
                else:
                    print(f"Error: {response_req.json()}")
                    break
            else:
                print("Timeout - no response received")
    else:
        print(f"Login failed: {login_response.json()}")
        
except Exception as e:
    print(f"Error: {e}")
