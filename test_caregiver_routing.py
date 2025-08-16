"""
Test script to verify caregiver alert routing is working correctly.
This will check if messages sent via caregiver alert endpoints appear in the alerts page.
"""

import requests
import json

# Configuration
BASE_URL = "http://localhost:5000"
CAREGIVER_TOKEN = None  # Will be set after login
SENIOR_TOKEN = None     # Will be set after login

def login_user(username, password):
    """Login and get token"""
    response = requests.post(f"{BASE_URL}/api/v1/auth/login", json={
        "username": username,
        "password": password
    })
    if response.status_code == 200:
        return response.json().get('access_token')
    else:
        print(f"Login failed for {username}: {response.text}")
        return None

def send_caregiver_reminder(token, senior_id, content, reminder_title):
    """Send a caregiver reminder message"""
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    data = {
        "senior_id": senior_id,
        "content": content,
        "priority": "Medium",
        "reminder_title": reminder_title
    }
    
    response = requests.post(f"{BASE_URL}/api/v1/message-alerts/send-reminder-message", 
                           headers=headers, json=data)
    print(f"Send reminder response: {response.status_code}")
    if response.status_code == 200:
        print(f"Reminder sent successfully: {response.json()}")
    else:
        print(f"Failed to send reminder: {response.text}")
    return response.status_code == 200

def send_caregiver_alarm(token, senior_id, subject, content):
    """Send a caregiver alarm message"""
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    data = {
        "senior_id": senior_id,
        "subject": subject,
        "content": content,
        "alarm_type": "urgent"
    }
    
    response = requests.post(f"{BASE_URL}/api/v1/message-alerts/send-alarm-message", 
                           headers=headers, json=data)
    print(f"Send alarm response: {response.status_code}")
    if response.status_code == 200:
        print(f"Alarm sent successfully: {response.json()}")
    else:
        print(f"Failed to send alarm: {response.text}")
    return response.status_code == 200

def get_senior_alerts(token):
    """Get alerts for senior"""
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(f"{BASE_URL}/api/v1/api/alerts", headers=headers)
    print(f"Get alerts response: {response.status_code}")
    if response.status_code == 200:
        alerts = response.json()
        print(f"Alerts received: {json.dumps(alerts, indent=2)}")
        return alerts
    else:
        print(f"Failed to get alerts: {response.text}")
        return None

def get_senior_messages(token):
    """Get regular messages for senior"""
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(f"{BASE_URL}/api/v1/messages/conversations", headers=headers)
    print(f"Get messages response: {response.status_code}")
    if response.status_code == 200:
        messages = response.json()
        print(f"Messages received: {json.dumps(messages, indent=2)}")
        return messages
    else:
        print(f"Failed to get messages: {response.text}")
        return None

def main():
    print("🧪 Testing Caregiver Alert Routing")
    print("=" * 50)
    
    # Test data - you'll need to replace with actual usernames/passwords
    caregiver_username = "caregiver1"  # Replace with actual caregiver username
    caregiver_password = "password123"  # Replace with actual password
    senior_username = "senior1"        # Replace with actual senior username  
    senior_password = "password123"    # Replace with actual password
    senior_id = 1                      # Replace with actual senior ID
    
    # Login caregiver
    print("1. Logging in caregiver...")
    caregiver_token = login_user(caregiver_username, caregiver_password)
    if not caregiver_token:
        print("❌ Caregiver login failed")
        return
    print("✅ Caregiver logged in successfully")
    
    # Login senior
    print("\n2. Logging in senior...")
    senior_token = login_user(senior_username, senior_password)
    if not senior_token:
        print("❌ Senior login failed")
        return
    print("✅ Senior logged in successfully")
    
    # Send reminder message from caregiver
    print("\n3. Sending reminder message from caregiver...")
    reminder_sent = send_caregiver_reminder(
        caregiver_token, 
        senior_id, 
        "Don't forget to take your morning medication!", 
        "Morning Medication Reminder"
    )
    
    # Send alarm message from caregiver
    print("\n4. Sending alarm message from caregiver...")
    alarm_sent = send_caregiver_alarm(
        caregiver_token,
        senior_id,
        "URGENT: Please respond",
        "This is an urgent message that requires immediate attention!"
    )
    
    # Check senior alerts page
    print("\n5. Checking senior alerts page...")
    alerts = get_senior_alerts(senior_token)
    
    # Check senior messages page
    print("\n6. Checking senior messages page...")
    messages = get_senior_messages(senior_token)
    
    # Analysis
    print("\n" + "=" * 50)
    print("📊 ROUTING ANALYSIS")
    print("=" * 50)
    
    if alerts and 'caregiver_alerts' in alerts:
        caregiver_alerts = alerts['caregiver_alerts']
        print(f"✅ Caregiver alerts found in alerts page: {len(caregiver_alerts)} alerts")
        for alert in caregiver_alerts:
            print(f"   - {alert.get('content', 'No content')}")
    else:
        print("❌ No caregiver alerts found in alerts page")
    
    if messages:
        message_count = len(messages)
        print(f"📨 Regular messages found: {message_count} conversations")
        # Check if any caregiver messages are in regular chat
        for conv in messages:
            if conv.get('last_message') and 'medication' in conv.get('last_message', '').lower():
                print(f"⚠️  Possible caregiver message in regular chat: {conv['last_message']}")
    
    print("\n🎯 EXPECTED BEHAVIOR:")
    print("- Caregiver reminder/alarm messages should appear in Alerts & Notifications page")
    print("- Caregiver reminder/alarm messages should NOT appear in regular Messages page")
    print("- Regular chat messages should appear in Messages page")

if __name__ == "__main__":
    main()
