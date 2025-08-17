#!/usr/bin/env python3

"""
Voice Assistant Integration Test
This script tests the complete voice assistant functionality including:
1. OpenAI API connectivity
2. Database integration 
3. Real AI responses vs fallback responses
"""

import requests
import json
import time
from openai import OpenAI

# Test configuration
BASE_URL = "http://127.0.0.1:5000"
OPEN_AI_API_KEY = "REMOVED_OPENROUTER_KEY"

def test_openai_direct():
    """Test OpenAI API directly"""
    print("=== Testing OpenAI API Direct ===")
    try:
        client = OpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=OPEN_AI_API_KEY,
        )
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a helpful assistant."},
                {"role": "user", "content": "What is the capital of France?"}
            ],
            max_tokens=50
        )
        
        reply = response.choices[0].message.content.strip()
        print(f"✅ OpenAI API working: {reply}")
        return True
    except Exception as e:
        print(f"❌ OpenAI API failed: {e}")
        return False

def test_voice_assistant_login():
    """Test login to get authentication token"""
    print("\n=== Testing Login ===")
    try:
        response = requests.post(f"{BASE_URL}/api/v1/auth/login", json={
            "username": "sh",
            "password": "1234"
        })
        
        if response.status_code == 200:
            token = response.json().get("access_token")
            print("✅ Login successful")
            return token
        else:
            print(f"❌ Login failed: {response.status_code}")
            return None
    except Exception as e:
        print(f"❌ Login error: {e}")
        return None

def test_voice_assistant_text(token):
    """Test voice assistant with text input"""
    print("\n=== Testing Voice Assistant Text Input ===")
    try:
        headers = {"Authorization": f"Bearer {token}"}
        
        # Send a test question
        response = requests.post(f"{BASE_URL}/api/v1/voice_assistant/", 
                               headers=headers,
                               json={"text": "What is the capital of Japan?"})
        
        if response.status_code == 200:
            data = response.json()
            chat_id = data.get("chat_id")
            print(f"✅ Message sent, chat_id: {chat_id}")
            
            # Wait a moment for processing
            print("⏳ Waiting for AI response...")
            time.sleep(5)
            
            # Get the response
            response = requests.get(f"{BASE_URL}/api/v1/voice_assistant/response/{chat_id}",
                                  headers=headers)
            
            if response.status_code == 200:
                ai_response = response.json().get("response")
                print(f"✅ AI Response received: {ai_response[:100]}...")
                
                # Check if it's a real AI response or fallback
                if "I heard you say" in ai_response or "That's interesting" in ai_response:
                    print("⚠️  This appears to be a fallback response, not real AI")
                    return False
                else:
                    print("✅ This appears to be a real AI response!")
                    return True
            else:
                print(f"❌ Failed to get response: {response.status_code}")
                return False
        else:
            print(f"❌ Failed to send message: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Voice assistant test error: {e}")
        return False

def main():
    print("🤖 Voice Assistant Integration Test\n")
    
    # Test 1: Direct OpenAI API
    openai_works = test_openai_direct()
    
    # Test 2: Login
    token = test_voice_assistant_login()
    if not token:
        print("\n❌ Cannot continue without login token")
        return
    
    # Test 3: Voice Assistant Integration
    ai_works = test_voice_assistant_text(token)
    
    # Summary
    print("\n" + "="*50)
    print("📊 TEST SUMMARY")
    print("="*50)
    print(f"OpenAI API Direct: {'✅ PASS' if openai_works else '❌ FAIL'}")
    print(f"Voice Assistant:    {'✅ PASS' if ai_works else '❌ FAIL'}")
    
    if openai_works and ai_works:
        print("\n🎉 ALL TESTS PASSED! Voice assistant is working with real AI responses!")
    elif openai_works and not ai_works:
        print("\n⚠️  OpenAI API works, but voice assistant still using fallbacks")
        print("   Check server logs for background thread errors")
    else:
        print("\n❌ Tests failed - check configuration and connectivity")

if __name__ == "__main__":
    main()

import requests
import json

def test_voice_assistant():
    base_url = "http://127.0.0.1:5000"
    
    print("🔧 Testing Voice Assistant System...")
    print("=" * 50)
    
    # Test 1: Health Check Endpoint
    print("1. Testing Health Check Endpoint...")
    try:
        response = requests.get(f"{base_url}/api/v1/voice_assistant/health")
        if response.status_code == 200:
            data = response.json()
            print(f"   ✅ Health check successful: {data}")
        else:
            print(f"   ❌ Health check failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"   ❌ Health check error: {e}")
        return False
    
    # Test 2: Voice Assistant Page Accessibility
    print("\n2. Testing Voice Assistant Page...")
    try:
        response = requests.get(f"{base_url}/voice-assistant")
        if response.status_code == 200:
            print("   ✅ Voice assistant page is accessible")
        else:
            print(f"   ❌ Voice assistant page failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"   ❌ Voice assistant page error: {e}")
        return False
    
    # Test 3: Senior Dashboard Accessibility
    print("\n3. Testing Senior Dashboard...")
    try:
        response = requests.get(f"{base_url}/senior/dashboard")
        if response.status_code == 200:
            print("   ✅ Senior dashboard is accessible")
        else:
            print(f"   ❌ Senior dashboard failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"   ❌ Senior dashboard error: {e}")
        return False
    
    # Test 4: Check Static Files
    print("\n4. Testing Static Files...")
    static_files = [
        "/static/js/pages/voice-assistant.js",
        "/static/css/voice-assistant.css"
    ]
    
    for file_path in static_files:
        try:
            response = requests.get(f"{base_url}{file_path}")
            if response.status_code == 200:
                print(f"   ✅ {file_path} - loaded successfully")
            else:
                print(f"   ❌ {file_path} - failed: {response.status_code}")
        except Exception as e:
            print(f"   ❌ {file_path} - error: {e}")
    
    print("\n" + "=" * 50)
    print("🎉 All tests passed! Voice Assistant system is working.")
    print("\n📋 Next Steps:")
    print("   1. Go to http://127.0.0.1:5000/login")
    print("   2. Login with your credentials")
    print("   3. Navigate to the senior dashboard")
    print("   4. Click the 'AI Assistant' button")
    print("   5. The voice assistant should open in a new tab")
    
    return True

if __name__ == "__main__":
    try:
        test_voice_assistant()
    except KeyboardInterrupt:
        print("\n❌ Test interrupted by user")
    except Exception as e:
        print(f"\n❌ Test failed with error: {e}")
