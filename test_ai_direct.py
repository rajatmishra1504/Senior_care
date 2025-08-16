import requests
import json
import time

def test_ai_functionality():
    print("🤖 Testing AI Voice Assistant API...")
    print("=" * 50)
    
    # First, let's test if we can login and get a token
    base_url = "http://127.0.0.1:5000"
    
    # For testing, let's use the API directly
    # Note: You'll need to be logged in to get a valid token
    print("⚠️  Note: You need to be logged in to test the AI functionality")
    print("1. Login to your application first")
    print("2. Open browser dev tools (F12)")
    print("3. Go to Application/Storage > Session Storage")
    print("4. Copy the 'token' value")
    print("5. Replace 'YOUR_TOKEN_HERE' in this script")
    print()
    
    # Test token (replace with actual token from browser)
    token = "YOUR_TOKEN_HERE"
    
    if token == "YOUR_TOKEN_HERE":
        print("❌ Please update the token in the script first")
        return
    
    headers = {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/x-www-form-urlencoded'
    }
    
    # Test text input
    test_message = "Hello, how are you today?"
    data = {
        'text': test_message,
        'lang': 'en'
    }
    
    print(f"📤 Sending test message: '{test_message}'")
    
    try:
        # Send message
        response = requests.post(f"{base_url}/api/v1/voice_assistant/", 
                               headers=headers, data=data)
        
        if response.status_code == 200:
            result = response.json()
            chat_id = result.get('chat_id')
            transcript = result.get('transcript')
            
            print(f"✅ Message sent successfully")
            print(f"   Chat ID: {chat_id}")
            print(f"   Transcript: {transcript}")
            
            # Poll for response
            print("⏳ Waiting for AI response...")
            for i in range(30):  # Wait up to 30 seconds
                time.sleep(1)
                response = requests.get(f"{base_url}/api/v1/voice_assistant/response/{chat_id}",
                                      headers={'Authorization': f'Bearer {token}'})
                
                if response.status_code == 200:
                    result = response.json()
                    if 'ai_response' in result:
                        print(f"✅ AI Response received:")
                        print(f"   User: {result.get('transcript', '')}")
                        print(f"   AI: {result.get('ai_response', '')}")
                        break
                    else:
                        print(f"   Still processing... ({i+1}/30)")
                else:
                    print(f"   Error checking response: {response.status_code}")
            else:
                print("❌ AI response timeout")
                
        else:
            print(f"❌ Failed to send message: {response.status_code}")
            print(f"   Response: {response.text}")
            
    except Exception as e:
        print(f"❌ Error testing AI: {e}")

if __name__ == "__main__":
    test_ai_functionality()
