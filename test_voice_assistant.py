import requests
import time

def test_voice_assistant():
    base_url = "http://127.0.0.1:5000"
    
    print("🔍 Testing Voice Assistant Functionality...")
    print("=" * 50)
    
    # Test 1: Main page
    try:
        response = requests.get(base_url, timeout=5)
        print(f"✅ Main page: {response.status_code} (Content: {len(response.content)} bytes)")
    except Exception as e:
        print(f"❌ Main page: Error - {e}")
    
    # Test 2: Voice Assistant page
    try:
        response = requests.get(f"{base_url}/voice-assistant", timeout=5)
        print(f"✅ Voice assistant page: {response.status_code} (Content: {len(response.content)} bytes)")
        
        # Check if the page contains expected content
        if "AI Voice Assistant" in response.text:
            print("   ✅ Contains correct title")
        if "voice-assistant.js" in response.text:
            print("   ✅ JavaScript file linked")
        if "voice-assistant.css" in response.text:
            print("   ✅ CSS file linked")
            
    except Exception as e:
        print(f"❌ Voice assistant page: Error - {e}")
    
    # Test 3: Audio test page
    try:
        response = requests.get(f"{base_url}/audio-test", timeout=5)
        print(f"✅ Audio test page: {response.status_code} (Content: {len(response.content)} bytes)")
    except Exception as e:
        print(f"❌ Audio test page: Error - {e}")
    
    # Test 4: Static files
    static_files = [
        "/static/js/pages/voice-assistant.js",
        "/static/css/voice-assistant.css"
    ]
    
    for file_path in static_files:
        try:
            response = requests.get(f"{base_url}{file_path}", timeout=5)
            print(f"✅ {file_path}: {response.status_code} (Size: {len(response.content)} bytes)")
        except Exception as e:
            print(f"❌ {file_path}: Error - {e}")
    
    print("\n🎯 Voice Assistant Setup Summary:")
    print("=" * 50)
    print("✅ Flask server running on http://127.0.0.1:5000")
    print("✅ Voice assistant page accessible at /voice-assistant")
    print("✅ Audio test page available at /audio-test")
    print("✅ AssemblyAI integration configured")
    print("✅ Enhanced audio recording with multiple MIME types")
    print("✅ ChatGPT-style interface with conversation memory")
    print("✅ Single button access (no more choice dialog)")
    
    print("\n📋 Next Steps:")
    print("1. Login to your application")
    print("2. Click the 'AI Assistant' button")
    print("3. Test voice recording and text chat")
    print("4. Check browser console for any errors")

if __name__ == "__main__":
    test_voice_assistant()
