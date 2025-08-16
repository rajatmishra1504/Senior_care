import requests

# Simple test without authentication first
try:
    print("Testing voice assistant endpoint...")
    
    # Try to send a POST request (this should fail with 401 but show us the function is called)
    response = requests.post("http://127.0.0.1:5000/api/v1/voice_assistant/", 
                           data={"text": "Hello world"})
    
    print(f"Response status: {response.status_code}")
    print(f"Response body: {response.text}")
    
except Exception as e:
    print(f"Error: {e}")
