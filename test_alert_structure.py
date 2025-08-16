"""
Test script to verify caregiver alert message structure and formatting
"""

import requests
import json
import time
from datetime import datetime

# Configuration
BASE_URL = "http://localhost:5000"

def test_caregiver_alert_structure():
    """Test the improved caregiver alert message structure"""
    print("🧪 Testing Caregiver Alert Structure")
    print("=" * 50)
    
    # Test credentials - replace with actual ones
    caregiver_creds = {"username": "caregiver1", "password": "password123"}
    senior_creds = {"username": "senior1", "password": "password123"}
    
    # Login caregiver
    print("1. Logging in caregiver...")
    caregiver_response = requests.post(f"{BASE_URL}/api/v1/auth/login", json=caregiver_creds)
    
    if caregiver_response.status_code != 200:
        print(f"❌ Caregiver login failed: {caregiver_response.text}")
        return
    
    caregiver_token = caregiver_response.json().get('access_token')
    print("✅ Caregiver logged in successfully")
    
    # Login senior  
    print("\n2. Logging in senior...")
    senior_response = requests.post(f"{BASE_URL}/api/v1/auth/login", json=senior_creds)
    
    if senior_response.status_code != 200:
        print(f"❌ Senior login failed: {senior_response.text}")
        return
        
    senior_token = senior_response.json().get('access_token')
    print("✅ Senior logged in successfully")
    
    # Test 1: Send a well-structured reminder message
    print("\n3. Sending structured reminder message...")
    reminder_data = {
        "senior_id": 1,  # Replace with actual senior ID
        "content": "Subject: Morning Medication Reminder\n\nPlease take your prescribed morning medications with breakfast. Don't forget the blood pressure medication.",
        "priority": "Medium",
        "reminder_title": "Morning Medication Reminder"
    }
    
    reminder_response = requests.post(
        f"{BASE_URL}/api/v1/message-alerts/send-reminder-message",
        headers={"Authorization": f"Bearer {caregiver_token}", "Content-Type": "application/json"},
        json=reminder_data
    )
    
    print(f"Reminder response: {reminder_response.status_code}")
    if reminder_response.status_code == 201:
        print("✅ Structured reminder sent successfully")
        print(f"Response: {reminder_response.json()}")
    else:
        print(f"❌ Reminder failed: {reminder_response.text}")
    
    # Test 2: Send an alarm message
    print("\n4. Sending alarm message...")
    alarm_data = {
        "senior_id": 1,  # Replace with actual senior ID
        "subject": "URGENT: Health Check Required",
        "content": "Please respond immediately. We noticed some irregular activity patterns and need to confirm you are okay.",
        "alarm_type": "urgent"
    }
    
    alarm_response = requests.post(
        f"{BASE_URL}/api/v1/message-alerts/send-alarm-message",
        headers={"Authorization": f"Bearer {caregiver_token}", "Content-Type": "application/json"},
        json=alarm_data
    )
    
    print(f"Alarm response: {alarm_response.status_code}")
    if alarm_response.status_code == 201:
        print("✅ Alarm message sent successfully")
        print(f"Response: {alarm_response.json()}")
    else:
        print(f"❌ Alarm failed: {alarm_response.text}")
    
    # Wait a moment for messages to be processed
    time.sleep(2)
    
    # Test 3: Check senior alerts structure
    print("\n5. Checking senior alerts structure...")
    alerts_response = requests.get(
        f"{BASE_URL}/api/v1/user/senior-alerts",
        headers={"Authorization": f"Bearer {senior_token}"}
    )
    
    if alerts_response.status_code == 200:
        alerts_data = alerts_response.json()
        print("✅ Successfully retrieved senior alerts")
        
        # Analyze the alert structure
        alerts = alerts_data.get('alerts', [])
        caregiver_alerts = [alert for alert in alerts if alert.get('type') == 'caregiver']
        
        print(f"\n📊 ALERT ANALYSIS:")
        print(f"Total alerts: {len(alerts)}")
        print(f"Caregiver alerts: {len(caregiver_alerts)}")
        
        # Check each caregiver alert
        for i, alert in enumerate(caregiver_alerts[:3]):  # Show first 3
            print(f"\n🔍 Caregiver Alert #{i+1}:")
            print(f"  ID: {alert.get('id')}")
            print(f"  Type: {alert.get('type')}")
            print(f"  From: {alert.get('from')}")
            print(f"  Date: {alert.get('date')}")
            print(f"  Time: {alert.get('time')}")
            print(f"  Priority: {alert.get('priority')}")
            print(f"  Timestamp: {alert.get('timestamp')}")
            print(f"  Message: {alert.get('message')}")
            
            # Check for issues
            issues = []
            if not alert.get('date') or alert.get('date') == 'null':
                issues.append("❌ Invalid/missing date")
            if not alert.get('time') or alert.get('time') == 'null':
                issues.append("❌ Invalid/missing time")
            if not alert.get('from'):
                issues.append("❌ Missing sender info")
            if 'Subject:' in alert.get('message', '') and 'Subject:' in alert.get('message', '').count('Subject:') > 1:
                issues.append("❌ Duplicate subject in message")
            
            if issues:
                print(f"  Issues found: {', '.join(issues)}")
            else:
                print(f"  ✅ Alert structure looks good")
        
    else:
        print(f"❌ Failed to get alerts: {alerts_response.text}")
    
    # Test 4: Check regular messages to ensure no leakage
    print("\n6. Checking regular messages for caregiver alert leakage...")
    messages_response = requests.get(
        f"{BASE_URL}/api/v1/messages/conversations",
        headers={"Authorization": f"Bearer {senior_token}"}
    )
    
    if messages_response.status_code == 200:
        conversations = messages_response.json()
        print(f"✅ Retrieved {len(conversations)} conversations")
        
        # Check if any caregiver alerts leaked into regular messages
        leaked_alerts = 0
        for conv in conversations:
            last_msg = conv.get('last_message', '')
            if ('Reminder Follow-up' in last_msg or 
                'Morning Medication' in last_msg or 
                'URGENT:' in last_msg):
                leaked_alerts += 1
                print(f"⚠️ Possible leaked caregiver alert in messages: {last_msg[:50]}...")
        
        if leaked_alerts == 0:
            print("✅ No caregiver alerts found in regular messages - routing is working correctly!")
        else:
            print(f"❌ Found {leaked_alerts} potential caregiver alerts in regular messages")
    else:
        print(f"❌ Failed to get messages: {messages_response.text}")
    
    print("\n" + "=" * 50)
    print("🎯 SUMMARY:")
    print("- Caregiver alerts should have proper date/time formatting")
    print("- Messages should be well-structured without duplication")
    print("- Alerts should appear in 'Alerts & Notifications' page only")
    print("- No caregiver alerts should appear in regular messages")

if __name__ == "__main__":
    test_caregiver_alert_structure()
