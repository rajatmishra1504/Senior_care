#!/usr/bin/env python3
"""
Test script to verify caregiver alert messages appear in alerts page instead of messages page
"""

import requests
import json
import time

BASE_URL = "http://127.0.0.1:5000"

def authenticate_caregiver():
    """Login as caregiver"""
    login_data = {"username": "c", "password": "123"}
    response = requests.post(f"{BASE_URL}/api/v1/auth/login", json=login_data)
    if response.status_code == 200:
        return response.json()['token']
    else:
        print(f"❌ Caregiver login failed: {response.status_code}")
        return None

def authenticate_senior():
    """Login as senior"""
    login_data = {"username": "shyaam", "password": "123"}
    response = requests.post(f"{BASE_URL}/api/v1/auth/login", json=login_data)
    if response.status_code == 200:
        return response.json()['token']
    else:
        print(f"❌ Senior login failed: {response.status_code}")
        return None

def send_caregiver_reminder_message(caregiver_token):
    """Send a caregiver reminder message"""
    headers = {"Authorization": f"Bearer {caregiver_token}"}
    message_data = {
        "senior_id": 1,  # Assuming shyaam has ID 1
        "content": "Please remember to take your morning medication",
        "priority": "High",
        "reminder_title": "Morning Medication"
    }
    
    response = requests.post(
        f"{BASE_URL}/api/v1/message-alerts/send-reminder-message",
        json=message_data,
        headers=headers
    )
    
    if response.status_code == 201:
        print("✅ Caregiver reminder message sent successfully!")
        return True
    else:
        print(f"❌ Failed to send reminder message: {response.status_code}")
        print(f"   Response: {response.text}")
        return False

def send_alarm_message(caregiver_token):
    """Send an alarm message"""
    headers = {"Authorization": f"Bearer {caregiver_token}"}
    alarm_data = {
        "senior_id": 1,
        "subject": "Urgent Medication Alert",
        "content": "Your blood pressure medication is overdue!",
        "alarm_type": "critical"
    }
    
    response = requests.post(
        f"{BASE_URL}/api/v1/message-alerts/send-alarm-message",
        json=alarm_data,
        headers=headers
    )
    
    if response.status_code == 201:
        print("✅ Alarm message sent successfully!")
        return True
    else:
        print(f"❌ Failed to send alarm message: {response.status_code}")
        print(f"   Response: {response.text}")
        return False

def check_senior_alerts(senior_token):
    """Check if alerts appear in senior alerts page"""
    headers = {"Authorization": f"Bearer {senior_token}"}
    
    response = requests.get(f"{BASE_URL}/api/v1/user/senior-alerts", headers=headers)
    
    if response.status_code == 200:
        alerts = response.json().get('alerts', [])
        caregiver_alerts = [a for a in alerts if a['type'] == 'caregiver']
        
        print(f"\\n📊 Senior Alerts Check:")
        print(f"   Total alerts: {len(alerts)}")
        print(f"   Caregiver alerts: {len(caregiver_alerts)}")
        
        for alert in caregiver_alerts[-3:]:  # Show last 3 caregiver alerts
            print(f"   - {alert['message'][:50]}... (from: {alert['from']})")
        
        return len(caregiver_alerts) > 0
    else:
        print(f"❌ Failed to fetch senior alerts: {response.status_code}")
        return False

def check_senior_messages(senior_token):
    """Check if caregiver_alert messages do NOT appear in regular messages"""
    headers = {"Authorization": f"Bearer {senior_token}"}
    
    # Check messages with caregiver (user ID 2)
    response = requests.get(f"{BASE_URL}/api/v1/messages/chat/2", headers=headers)
    
    if response.status_code == 200:
        messages = response.json()
        caregiver_alert_messages = [m for m in messages if m.get('message_type') == 'caregiver_alert']
        
        print(f"\\n💬 Senior Messages Check:")
        print(f"   Total messages with caregiver: {len(messages)}")
        print(f"   Caregiver_alert messages in chat: {len(caregiver_alert_messages)}")
        
        # This should be 0 - caregiver_alert messages should not appear in regular chat
        return len(caregiver_alert_messages) == 0
    else:
        print(f"❌ Failed to fetch senior messages: {response.status_code}")
        return False

def main():
    print("🧪 Testing Caregiver Alert Message Routing")
    print("=" * 50)
    
    # Step 1: Authenticate users
    caregiver_token = authenticate_caregiver()
    senior_token = authenticate_senior()
    
    if not caregiver_token or not senior_token:
        print("❌ Authentication failed. Cannot proceed with tests.")
        return
    
    print("✅ Both users authenticated successfully")
    
    # Step 2: Send caregiver reminder message
    print("\\n📤 Sending caregiver reminder message...")
    send_caregiver_reminder_message(caregiver_token)
    
    # Step 3: Send alarm message
    print("\\n🚨 Sending alarm message...")
    send_alarm_message(caregiver_token)
    
    # Wait a bit for messages to be processed
    time.sleep(1)
    
    # Step 4: Check if alerts appear in senior alerts page
    print("\\n🔍 Checking senior alerts page...")
    alerts_working = check_senior_alerts(senior_token)
    
    # Step 5: Check if caregiver_alert messages do NOT appear in regular messages
    print("\\n🔍 Checking senior messages page...")
    messages_working = check_senior_messages(senior_token)
    
    # Step 6: Summary
    print("\\n🎯 Test Results Summary:")
    print("=" * 30)
    if alerts_working:
        print("✅ Caregiver alerts appear in Alerts page")
    else:
        print("❌ Caregiver alerts NOT appearing in Alerts page")
    
    if messages_working:
        print("✅ Caregiver alerts do NOT appear in Messages page")
    else:
        print("❌ Caregiver alerts still appearing in Messages page")
    
    if alerts_working and messages_working:
        print("\\n🎉 SUCCESS: Caregiver alert routing is working correctly!")
        print("   • Caregiver reminder messages appear in Alerts page under 'Caregiver' section")
        print("   • They do not clutter the regular Messages page")
        print("   • Senior can filter alerts by type (All, Missed, Caregiver, Family, Reminder)")
    else:
        print("\\n❌ FAILED: Alert routing needs fixes")

if __name__ == "__main__":
    main()
