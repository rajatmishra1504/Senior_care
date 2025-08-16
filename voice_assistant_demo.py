"""
Voice Assistant Demo and Test Script
Demonstrates the complete voice assistant functionality
"""

import requests
import json
import time
import sys

class VoiceAssistantDemo:
    def __init__(self, base_url="http://localhost:5000"):
        self.base_url = base_url
        self.token = None
        self.session = requests.Session()

    def login(self, username="demo_senior", password="password123"):
        """Login to get access token"""
        print("🔐 Logging in...")
        
        response = self.session.post(
            f"{self.base_url}/api/v1/auth/login",
            json={
                "username": username,
                "password": password
            }
        )
        
        if response.status_code == 200:
            data = response.json()
            self.token = data.get('access_token')
            self.session.headers.update({
                'Authorization': f'Bearer {self.token}',
                'Content-Type': 'application/json'
            })
            print("✅ Login successful!")
            return True
        else:
            print(f"❌ Login failed: {response.status_code}")
            print(response.text)
            return False

    def send_text_message(self, message, language="en"):
        """Send a text message to the voice assistant"""
        print(f"📝 Sending text: '{message}'")
        
        response = self.session.post(
            f"{self.base_url}/api/v1/voice_assistant/",
            data={
                "text": message,
                "lang": language
            }
        )
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Message sent successfully!")
            print(f"   Transcript: {data.get('transcript')}")
            print(f"   Chat ID: {data.get('chat_id')}")
            return data.get('chat_id')
        else:
            print(f"❌ Failed to send message: {response.status_code}")
            print(response.text)
            return None

    def poll_for_response(self, chat_id, max_attempts=15):
        """Poll for AI response"""
        print(f"⏳ Waiting for AI response (Chat ID: {chat_id})...")
        
        for attempt in range(max_attempts):
            response = self.session.get(
                f"{self.base_url}/api/v1/voice_assistant/response/{chat_id}"
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get('ai_response'):
                    print(f"🤖 AI Response: {data['ai_response']}")
                    return data['ai_response']
                elif data.get('status') == 'processing':
                    print(f"   Still processing... (attempt {attempt + 1}/{max_attempts})")
                    time.sleep(2)
                else:
                    print(f"   Unexpected response: {data}")
            else:
                print(f"❌ Error polling response: {response.status_code}")
                break
        
        print("❌ No response received within timeout")
        return None

    def get_conversations(self):
        """Get conversation history"""
        print("📚 Fetching conversation history...")
        
        response = self.session.get(
            f"{self.base_url}/api/v1/voice_assistant/conversations"
        )
        
        if response.status_code == 200:
            conversations = response.json()
            print(f"✅ Found {len(conversations)} conversation groups:")
            for conv in conversations:
                print(f"   📅 {conv['display_date']}: {conv['count']} messages")
            return conversations
        else:
            print(f"❌ Failed to get conversations: {response.status_code}")
            return []

    def get_conversation_by_date(self, date):
        """Get specific conversation by date"""
        print(f"📖 Fetching conversation for {date}...")
        
        response = self.session.get(
            f"{self.base_url}/api/v1/voice_assistant/conversation/{date}"
        )
        
        if response.status_code == 200:
            chats = response.json()
            print(f"✅ Found {len(chats)} messages:")
            for chat in chats:
                print(f"   👤 User: {chat['user_message']}")
                print(f"   🤖 AI: {chat['ai_response']}")
                print(f"   🕐 Time: {chat['created_at']}")
                print()
            return chats
        else:
            print(f"❌ Failed to get conversation: {response.status_code}")
            return []

    def run_interactive_demo(self):
        """Run interactive demo"""
        print("\n🎤 Voice Assistant Interactive Demo")
        print("=" * 50)
        
        if not self.login():
            return
        
        while True:
            print("\nChoose an option:")
            print("1. Send text message")
            print("2. View conversation history")
            print("3. View specific conversation")
            print("4. Run automated test")
            print("5. Exit")
            
            choice = input("\nEnter choice (1-5): ").strip()
            
            if choice == "1":
                message = input("Enter your message: ").strip()
                if message:
                    chat_id = self.send_text_message(message)
                    if chat_id:
                        self.poll_for_response(chat_id)
            
            elif choice == "2":
                self.get_conversations()
            
            elif choice == "3":
                date = input("Enter date (YYYY-MM-DD): ").strip()
                if date:
                    self.get_conversation_by_date(date)
            
            elif choice == "4":
                self.run_automated_test()
            
            elif choice == "5":
                print("👋 Goodbye!")
                break
            
            else:
                print("❌ Invalid choice")

    def run_automated_test(self):
        """Run automated test sequence"""
        print("\n🤖 Running Automated Test Sequence")
        print("=" * 40)
        
        test_messages = [
            "Hello, how are you today?",
            "What's the weather like?",
            "Can you help me with my medication reminder?",
            "Tell me a joke",
            "What should I eat for lunch?"
        ]
        
        for i, message in enumerate(test_messages, 1):
            print(f"\n--- Test {i}/{len(test_messages)} ---")
            chat_id = self.send_text_message(message)
            if chat_id:
                response = self.poll_for_response(chat_id)
                if response:
                    print("✅ Test passed")
                else:
                    print("❌ Test failed - no response")
            else:
                print("❌ Test failed - couldn't send message")
            
            time.sleep(1)  # Brief pause between tests
        
        print("\n📊 Test Summary Complete")
        self.get_conversations()

    def test_error_handling(self):
        """Test error handling scenarios"""
        print("\n⚠️ Testing Error Handling")
        print("=" * 30)
        
        # Test empty message
        print("Testing empty message...")
        response = self.session.post(
            f"{self.base_url}/api/v1/voice_assistant/",
            data={}
        )
        print(f"Empty message response: {response.status_code}")
        
        # Test invalid chat ID
        print("Testing invalid chat ID...")
        response = self.session.get(
            f"{self.base_url}/api/v1/voice_assistant/response/99999"
        )
        print(f"Invalid chat ID response: {response.status_code}")

def main():
    """Main demo function"""
    print("🎤 Voice Assistant Complete Demo")
    print("================================")
    print("This demo will test the voice assistant functionality")
    print("Make sure the Flask app is running on localhost:5000")
    print()
    
    # Check if server is running
    try:
        response = requests.get("http://localhost:5000/api/v1/health", timeout=5)
        print("✅ Server is running")
    except requests.exceptions.RequestException:
        print("❌ Server is not running. Please start the Flask app first.")
        print("   Run: python app.py")
        return
    
    demo = VoiceAssistantDemo()
    
    # Ask user what they want to do
    print("\nChoose demo mode:")
    print("1. Interactive demo (recommended)")
    print("2. Automated test only")
    print("3. Error handling test")
    
    choice = input("Enter choice (1-3): ").strip()
    
    if choice == "1":
        demo.run_interactive_demo()
    elif choice == "2":
        if demo.login():
            demo.run_automated_test()
    elif choice == "3":
        if demo.login():
            demo.test_error_handling()
    else:
        print("❌ Invalid choice")

if __name__ == "__main__":
    main()
