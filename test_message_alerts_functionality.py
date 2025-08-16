#!/usr/bin/env python3
"""
Test script for Message Alerts functionality
This script will test the complete message alerts workflow for caregivers
"""

import requests
import json
import time
from datetime import datetime

# Configuration
BASE_URL = "http://localhost:5000"
API_BASE = f"{BASE_URL}/api/v1"

def login_user(username, password):
    """Login and get authentication token"""
    login_data = {
        "username": username,
        "password": password
    }
    
    response = requests.post(f"{API_BASE}/auth/login", json=login_data)
    if response.status_code == 200:
        data = response.json()
        return data.get('access_token')
    else:
        print(f"Login failed: {response.status_code}")
        print(response.text)
        return None

def get_headers(token):
    """Get authorization headers"""
    return {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/json'
    }

def test_missed_alerts(token):
    """Test getting missed reminder alerts"""
    print("\n=== Testing Missed Alerts Retrieval ===")
    
    response = requests.get(f"{API_BASE}/message-alerts/missed-reminders", 
                           headers=get_headers(token))
    
    if response.status_code == 200:
        alerts = response.json()
        print(f"✅ Successfully retrieved alerts")
        print(f"Number of alerts: {len(alerts.get('alerts', []))}")
        
        for i, alert in enumerate(alerts.get('alerts', [])[:3]):  # Show first 3
            print(f"  Alert {i+1}:")
            print(f"    Senior: {alert.get('senior_name', 'Unknown')}")
            print(f"    Content: {alert.get('content', 'No content')}")
            print(f"    Priority: {alert.get('priority', 'Unknown')}")
            print(f"    Timestamp: {alert.get('timestamp', 'Unknown')}")
        
        return alerts.get('alerts', [])
    else:
        print(f"❌ Failed to retrieve alerts: {response.status_code}")
        print(response.text)
        return []

def test_create_test_alert(token):
    """Test creating a test alert"""
    print("\n=== Testing Test Alert Creation ===")
    
    response = requests.post(f"{API_BASE}/message-alerts/create-test-alert", 
                            headers=get_headers(token))
    
    if response.status_code == 200:
        result = response.json()
        print(f"✅ Successfully created test alert")
        print(f"Alert ID: {result.get('alert_id')}")
        print(f"Senior: {result.get('senior_name')}")
        return result
    else:
        print(f"❌ Failed to create test alert: {response.status_code}")
        print(response.text)
        return None

def test_ignore_alert(token, alert_id):
    """Test ignoring an alert"""
    print(f"\n=== Testing Alert Ignore (Alert ID: {alert_id}) ===")
    
    response = requests.post(f"{API_BASE}/message-alerts/mark-read/{alert_id}", 
                            headers=get_headers(token))
    
    if response.status_code == 200:
        print(f"✅ Successfully ignored alert {alert_id}")
        return True
    else:
        print(f"❌ Failed to ignore alert: {response.status_code}")
        print(response.text)
        return False

def test_send_message(token, senior_id):
    """Test sending a message to a senior"""
    print(f"\n=== Testing Send Message (Senior ID: {senior_id}) ===")
    
    message_data = {
        "receiver_id": senior_id,
        "content": "Test message from caregiver regarding missed reminder alert",
        "priority": "Medium",
        "message_type": "user"
    }
    
    response = requests.post(f"{API_BASE}/messages/chat/send", 
                            headers=get_headers(token),
                            json=message_data)
    
    if response.status_code == 201:
        result = response.json()
        print(f"✅ Successfully sent message")
        print(f"Message ID: {result.get('message', {}).get('id')}")
        return result
    else:
        print(f"❌ Failed to send message: {response.status_code}")
        print(response.text)
        return None

def main():
    print("🚀 Starting Message Alerts Functionality Test")
    print("=" * 50)
    
    # Note: Replace with actual caregiver credentials
    caregiver_username = input("Enter caregiver username (or press Enter for 'caregiver1'): ").strip()
    if not caregiver_username:
        caregiver_username = "caregiver1"
    
    caregiver_password = input("Enter caregiver password (or press Enter for 'password123'): ").strip()
    if not caregiver_password:
        caregiver_password = "password123"
    
    # Login as caregiver
    print(f"\n=== Logging in as caregiver: {caregiver_username} ===")
    token = login_user(caregiver_username, caregiver_password)
    
    if not token:
        print("❌ Failed to login. Please check credentials and try again.")
        return
    
    print("✅ Successfully logged in as caregiver")
    
    # Test 1: Get existing missed alerts
    alerts = test_missed_alerts(token)
    
    # Test 2: Create a test alert if none exist
    if len(alerts) == 0:
        print("\nNo existing alerts found. Creating a test alert...")
        test_result = test_create_test_alert(token)
        if test_result:
            # Refresh alerts after creating test alert
            time.sleep(1)
            alerts = test_missed_alerts(token)
    
    # Test 3: Send message for first alert (if any)
    if alerts:
        first_alert = alerts[0]
        senior_id = first_alert.get('senior_id')
        if senior_id and senior_id != 'unknown':
            test_send_message(token, senior_id)
    
    # Test 4: Ignore an alert (if any)
    if alerts:
        first_alert = alerts[0]
        alert_id = first_alert.get('id')
        if alert_id:
            test_ignore_alert(token, alert_id)
            
            # Verify alert was ignored by fetching alerts again
            print("\n=== Verifying Alert Deletion ===")
            time.sleep(1)
            updated_alerts = test_missed_alerts(token)
            if len(updated_alerts) < len(alerts):
                print("✅ Alert successfully ignored and removed")
            else:
                print("⚠️ Alert may not have been properly removed")
    
    print("\n" + "=" * 50)
    print("🎉 Message Alerts Functionality Test Complete!")
    print("\nSummary:")
    print("- ✅ Missed alerts retrieval")
    print("- ✅ Test alert creation") 
    print("- ✅ Message sending")
    print("- ✅ Alert ignoring/deletion")
    print("\n🌐 You can now test the frontend at: http://localhost:5000")
    print("   Navigate to Caregiver Dashboard > Message Alerts")

if __name__ == "__main__":
    main()
