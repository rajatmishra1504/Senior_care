#!/usr/bin/env python3
"""
Comprehensive Alert System Testing
Tests the entire flow:
1. Senior misses reminder -> caregiver gets alert
2. Caregiver sends message -> senior receives message
3. Priority system for high-priority alerts
4. Sound notification system
"""

import requests
import json
import time
from datetime import datetime, timedelta

BASE_URL = "http://127.0.0.1:5000"

class AlertSystemTester:
    def __init__(self):
        self.caregiver_token = None
        self.senior_token = None
        self.senior_id = None
        self.caregiver_id = None
        
    def login_caregiver(self, username="caregiver", password="password123"):
        """Login as caregiver"""
        print("🔐 Logging in as caregiver...")
        response = requests.post(f"{BASE_URL}/api/v1/auth/login", json={
            "username": username,
            "password": password
        })
        
        if response.status_code == 200:
            data = response.json()
            self.caregiver_token = data.get('access_token')
            self.caregiver_id = data.get('user_id')
            print(f"✅ Caregiver login successful (ID: {self.caregiver_id})")
            return True
        else:
            print(f"❌ Caregiver login failed: {response.text}")
            return False
    
    def login_senior(self, username="senior", password="password123"):
        """Login as senior"""
        print("🔐 Logging in as senior...")
        response = requests.post(f"{BASE_URL}/api/v1/auth/login", json={
            "username": username,
            "password": password
        })
        
        if response.status_code == 200:
            data = response.json()
            self.senior_token = data.get('access_token')
            self.senior_id = data.get('user_id')
            print(f"✅ Senior login successful (ID: {self.senior_id})")
            return True
        else:
            print(f"❌ Senior login failed: {response.text}")
            return False
    
    def check_caregiver_alerts(self):
        """Check if caregiver has missed alerts"""
        print("\n📢 Checking caregiver alerts...")
        if not self.caregiver_token:
            print("❌ Caregiver not logged in")
            return []
            
        response = requests.get(f"{BASE_URL}/api/v1/message-alerts/missed-reminders", 
                               headers={"Authorization": f"Bearer {self.caregiver_token}"})
        
        if response.status_code == 200:
            data = response.json()
            alerts = data.get('alerts', [])
            print(f"✅ Found {len(alerts)} missed alerts")
            for alert in alerts:
                print(f"   - {alert.get('senior_name')}: {alert.get('title')} at {alert.get('scheduled_time')}")
            return alerts
        else:
            print(f"❌ Failed to get alerts: {response.text}")
            return []
    
    def send_reminder_message(self, senior_id, priority="Medium"):
        """Send a reminder message from caregiver to senior"""
        print(f"\n💌 Sending {priority} priority message to senior...")
        if not self.caregiver_token:
            print("❌ Caregiver not logged in")
            return False
            
        message_data = {
            "senior_id": senior_id,
            "content": f"Subject: Missed Activity Reminder\n\nHi! I noticed you missed your scheduled activity. Please complete it when you can.",
            "priority": priority,
            "reminder_title": "Missed Activity Reminder"
        }
        
        response = requests.post(f"{BASE_URL}/api/v1/message-alerts/send-reminder-message",
                               headers={"Authorization": f"Bearer {self.caregiver_token}"},
                               json=message_data)
        
        if response.status_code == 201:
            print(f"✅ {priority} priority message sent successfully")
            return True
        else:
            print(f"❌ Failed to send message: {response.text}")
            return False
    
    def send_alarm_message(self, senior_id):
        """Send high-priority alarm message"""
        print(f"\n🚨 Sending HIGH PRIORITY ALARM to senior...")
        if not self.caregiver_token:
            print("❌ Caregiver not logged in")
            return False
            
        alarm_data = {
            "senior_id": senior_id,
            "subject": "URGENT: Please Respond",
            "content": "This is a high-priority alarm. Please respond immediately to confirm you are okay.",
            "alarm_type": "urgent"
        }
        
        response = requests.post(f"{BASE_URL}/api/v1/message-alerts/send-alarm-message",
                               headers={"Authorization": f"Bearer {self.caregiver_token}"},
                               json=alarm_data)
        
        if response.status_code == 201:
            print("✅ HIGH PRIORITY ALARM sent successfully")
            print("🔊 This should trigger sound notification on senior's device")
            return True
        else:
            print(f"❌ Failed to send alarm: {response.text}")
            return False
    
    def check_senior_alerts(self):
        """Check senior's received alerts/messages"""
        print("\n📱 Checking senior alerts...")
        if not self.senior_token:
            print("❌ Senior not logged in")
            return []
            
        response = requests.get(f"{BASE_URL}/api/v1/user/senior-alerts",
                               headers={"Authorization": f"Bearer {self.senior_token}"})
        
        if response.status_code == 200:
            data = response.json()
            alerts = data.get('alerts', [])
            print(f"✅ Senior has {len(alerts)} alerts")
            for alert in alerts:
                alert_type = alert.get('type', 'unknown')
                message = alert.get('message', 'No message')
                from_user = alert.get('from', 'Unknown')
                priority = alert.get('priority', 'Normal')
                print(f"   - {alert_type.upper()}: {message[:50]}... (from: {from_user}, priority: {priority})")
            return alerts
        else:
            print(f"❌ Failed to get senior alerts: {response.text}")
            return []
    
    def test_missed_reminder_flow(self):
        """Test the complete missed reminder flow"""
        print("\n" + "="*60)
        print("🧪 TESTING COMPLETE MISSED REMINDER ALERT FLOW")
        print("="*60)
        
        # Step 1: Login both users
        if not self.login_caregiver():
            return False
        if not self.login_senior():
            return False
        
        # Step 2: Check current alerts
        caregiver_alerts = self.check_caregiver_alerts()
        senior_alerts_before = self.check_senior_alerts()
        
        # Step 3: Send different priority messages if we have alerts
        if caregiver_alerts:
            senior_id = caregiver_alerts[0].get('senior_id')
            if senior_id:
                # Test medium priority message
                self.send_reminder_message(senior_id, "Medium")
                time.sleep(2)
                
                # Test high priority alarm
                self.send_alarm_message(senior_id)
                time.sleep(2)
        else:
            print("⚠️ No missed alerts found. The system may need missed reminders to test.")
            # Still test with known senior ID
            if self.senior_id:
                self.send_reminder_message(self.senior_id, "Medium")
                time.sleep(2)
                self.send_alarm_message(self.senior_id)
                time.sleep(2)
        
        # Step 4: Check senior alerts after messages
        senior_alerts_after = self.check_senior_alerts()
        
        # Step 5: Analyze results
        print("\n" + "="*60)
        print("📊 TEST RESULTS ANALYSIS")
        print("="*60)
        
        print(f"📈 Caregiver alerts found: {len(caregiver_alerts)}")
        print(f"📱 Senior alerts before: {len(senior_alerts_before)}")
        print(f"📱 Senior alerts after: {len(senior_alerts_after)}")
        
        new_alerts = len(senior_alerts_after) - len(senior_alerts_before)
        if new_alerts > 0:
            print(f"✅ {new_alerts} new alerts delivered to senior")
            print("✅ Message routing is working!")
        else:
            print("⚠️ No new alerts found - check message routing")
        
        # Check for high-priority alerts
        high_priority_alerts = [a for a in senior_alerts_after if a.get('priority') == 'High']
        if high_priority_alerts:
            print(f"🚨 {len(high_priority_alerts)} high-priority alerts found")
            print("🔊 These should trigger sound notifications")
        
        return True
    
    def test_sound_notification_system(self):
        """Test the sound notification system"""
        print("\n" + "="*60)
        print("🔊 TESTING SOUND NOTIFICATION SYSTEM")
        print("="*60)
        
        print("📝 Sound system features to test manually:")
        print("1. Open senior alerts page: http://127.0.0.1:5000/senior/alerts")
        print("2. Send high-priority alarm from caregiver")
        print("3. Verify sound plays on senior's device")
        print("4. Check alert escalation (sound gets more urgent)")
        print("5. Test acknowledgment (sound stops when alert acknowledged)")
        
        return True

def main():
    tester = AlertSystemTester()
    
    print("🚀 Starting Comprehensive Alert System Test")
    print("Make sure the Flask app is running on http://127.0.0.1:5000")
    print()
    
    # Test the complete flow
    tester.test_missed_reminder_flow()
    
    # Test sound system (manual verification)
    tester.test_sound_notification_system()
    
    print("\n" + "="*60)
    print("✅ ALERT SYSTEM TEST COMPLETE")
    print("="*60)
    print("🔍 Manual verification steps:")
    print("1. Check caregiver message alerts page: http://127.0.0.1:5000/caregiver/message-alerts")
    print("2. Check senior alerts page: http://127.0.0.1:5000/senior/alerts")
    print("3. Test high-priority sound notifications")
    print("4. Verify message routing between caregiver and senior")

if __name__ == "__main__":
    main()
