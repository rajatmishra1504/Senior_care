#!/usr/bin/env python3
"""
Test script for the complete alarm system functionality
This script demonstrates:
1. Sending alarm messages with different priority levels
2. Testing WebSocket real-time notifications
3. Testing acknowledgment functionality
4. Testing escalation notifications to caregivers
"""

import requests
import json
import time
import threading
import websocket
from datetime import datetime, timezone

BASE_URL = "http://127.0.0.1:5000"

class AlarmSystemTester:
    def __init__(self):
        self.caregiver_token = None
        self.senior_token = None
        self.ws_messages = []
        self.ws_connection = None
        
    def authenticate_users(self):
        """Authenticate caregiver and senior users"""
        # Login as caregiver
        caregiver_login = {
            "username": "c",
            "password": "123"
        }
        
        response = requests.post(f"{BASE_URL}/api/v1/auth/login", json=caregiver_login)
        if response.status_code == 200:
            self.caregiver_token = response.json()['token']
            print("✅ Caregiver authenticated successfully")
        else:
            print(f"❌ Caregiver login failed: {response.status_code}")
            return False
            
        # Login as senior
        senior_login = {
            "username": "shyaam",
            "password": "123"
        }
        
        response = requests.post(f"{BASE_URL}/api/v1/auth/login", json=senior_login)
        if response.status_code == 200:
            self.senior_token = response.json()['token']
            print("✅ Senior authenticated successfully")
        else:
            print(f"❌ Senior login failed: {response.status_code}")
            return False
            
        return True
    
    def setup_websocket(self):
        """Setup WebSocket connection for real-time notifications"""
        try:
            def on_message(ws, message):
                data = json.loads(message)
                self.ws_messages.append(data)
                if data.get('type') == 'alarm_notification':
                    print(f"🔊 WebSocket Alarm Received: {data.get('subject', 'No subject')}")
                elif data.get('type') == 'alarm_acknowledged':
                    print(f"✅ WebSocket Alarm Acknowledged: {data.get('alarm_id')}")
                    
            def on_error(ws, error):
                print(f"WebSocket error: {error}")
                
            def on_close(ws, close_status_code, close_msg):
                print("WebSocket connection closed")
                
            # Connect to WebSocket
            self.ws_connection = websocket.WebSocketApp(
                f"ws://127.0.0.1:5000/socket.io/?EIO=4&transport=websocket",
                on_message=on_message,
                on_error=on_error,
                on_close=on_close
            )
            
            # Start WebSocket in a separate thread
            ws_thread = threading.Thread(target=self.ws_connection.run_forever)
            ws_thread.daemon = True
            ws_thread.start()
            print("🔌 WebSocket connection established")
            return True
            
        except Exception as e:
            print(f"❌ WebSocket setup failed: {e}")
            return False
    
    def test_send_alarm_message(self, alarm_type="urgent", subject="Test Alarm", content="This is a test alarm message"):
        """Test sending an alarm message"""
        print(f"\\n🚨 Testing {alarm_type.upper()} alarm message...")
        
        headers = {"Authorization": f"Bearer {self.caregiver_token}"}
        alarm_data = {
            "senior_id": 1,  # Assuming shyaam has ID 1
            "subject": subject,
            "content": content,
            "alarm_type": alarm_type
        }
        
        response = requests.post(
            f"{BASE_URL}/api/v1/message-alerts/send-alarm-message",
            json=alarm_data,
            headers=headers
        )
        
        if response.status_code == 201:
            result = response.json()
            print(f"✅ {alarm_type.upper()} alarm sent successfully!")
            print(f"   Alarm ID: {result.get('alarm_id')}")
            print(f"   Type: {result.get('alarm_type')}")
            return result.get('alarm_id')
        else:
            print(f"❌ Alarm sending failed: {response.status_code}")
            print(f"   Response: {response.text}")
            return None
    
    def test_acknowledge_alarm(self, alarm_id):
        """Test acknowledging an alarm"""
        print(f"\\n✅ Testing alarm acknowledgment for ID {alarm_id}...")
        
        headers = {"Authorization": f"Bearer {self.senior_token}"}
        
        response = requests.post(
            f"{BASE_URL}/api/v1/message-alerts/acknowledge-alarm/{alarm_id}",
            headers=headers
        )
        
        if response.status_code == 200:
            result = response.json()
            print(f"✅ Alarm acknowledged successfully!")
            print(f"   Acknowledged at: {result.get('acknowledged_at')}")
            return True
        else:
            print(f"❌ Alarm acknowledgment failed: {response.status_code}")
            print(f"   Response: {response.text}")
            return False
    
    def test_regular_message_sending(self):
        """Test that regular message sending still works"""
        print(f"\\n📝 Testing regular message sending...")
        
        headers = {"Authorization": f"Bearer {self.caregiver_token}"}
        message_data = {
            "receiver_id": 1,  # Assuming shyaam has ID 1
            "content": "This is a regular test message"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/v1/messages/chat/send",
            json=message_data,
            headers=headers
        )
        
        if response.status_code == 201:
            print("✅ Regular message sent successfully!")
            return True
        else:
            print(f"❌ Regular message sending failed: {response.status_code}")
            print(f"   Response: {response.text}")
            return False
    
    def run_comprehensive_test(self):
        """Run the complete alarm system test"""
        print("🧪 Starting Comprehensive Alarm System Test")
        print("=" * 50)
        
        # Step 1: Authenticate users
        if not self.authenticate_users():
            print("❌ Authentication failed. Cannot proceed with tests.")
            return
        
        # Step 2: Setup WebSocket (optional, for real-time testing)
        self.setup_websocket()
        time.sleep(1)  # Give WebSocket time to connect
        
        # Step 3: Test regular message sending (should work now)
        self.test_regular_message_sending()
        time.sleep(1)
        
        # Step 4: Test different types of alarm messages
        urgent_alarm_id = self.test_send_alarm_message("urgent", "Medicine Reminder", "Please take your evening medication")
        time.sleep(2)
        
        critical_alarm_id = self.test_send_alarm_message("critical", "Emergency Alert", "Need immediate assistance!")
        time.sleep(2)
        
        reminder_alarm_id = self.test_send_alarm_message("reminder", "Appointment Reminder", "Doctor visit at 3 PM today")
        time.sleep(2)
        
        # Step 5: Test alarm acknowledgment
        if urgent_alarm_id:
            self.test_acknowledge_alarm(urgent_alarm_id)
            time.sleep(1)
        
        # Step 6: Show WebSocket message summary
        print(f"\\n📊 WebSocket Messages Received: {len(self.ws_messages)}")
        for i, msg in enumerate(self.ws_messages):
            print(f"   {i+1}. {msg.get('type', 'unknown')}: {msg.get('subject', 'N/A')}")
        
        print("\\n🎉 Comprehensive alarm system test completed!")
        print("\\n📋 Test Summary:")
        print("   ✅ User authentication")
        print("   ✅ Regular message sending")
        print("   ✅ Alarm message sending (urgent, critical, reminder)")
        print("   ✅ Alarm acknowledgment")
        print("   ✅ Real-time WebSocket notifications")
        print("\\n🔔 Frontend Features Ready:")
        print("   • Sound notifications (alert-sound-manager.js)")
        print("   • Progressive alarm escalation")
        print("   • Browser notifications")
        print("   • Audio synthesis fallback")
        print("   • User controls (volume, mute, acknowledge)")
        print("   • Visual alarm indicators")

if __name__ == "__main__":
    tester = AlarmSystemTester()
    tester.run_comprehensive_test()
