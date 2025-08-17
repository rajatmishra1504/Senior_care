#!/usr/bin/env python3

import requests
import json
from datetime import datetime

def test_api():
    print("=== Testing API Response ===")
    print(f"Current time: {datetime.now()}")
    
    # Test login first (you might need to adjust credentials)
    login_data = {
        "email": "test@example.com",
        "password": "password123"
    }
    
    try:
        # Login to get token
        response = requests.post("http://127.0.0.1:5000/api/v1/auth/login", json=login_data)
        if response.status_code == 200:
            token = response.json().get('access_token')
            print(f"Login successful, token: {token[:20]}...")
            
            # Get reminders
            headers = {'Authorization': f'Bearer {token}'}
            reminders_response = requests.get("http://127.0.0.1:5000/api/v1/reminders", headers=headers)
            
            if reminders_response.status_code == 200:
                reminders = reminders_response.json()
                print(f"\nFound {len(reminders.get('reminders', []))} reminders:")
                
                for reminder in reminders.get('reminders', []):
                    print(f"\n  Title: {reminder.get('title')}")
                    print(f"  Time: {reminder.get('time')}")
                    print(f"  Date: {reminder.get('date')}")
                    print(f"  is_done: {reminder.get('is_done')}")
                    print(f"  is_missed: {reminder.get('is_missed')}")
                    print(f"  is_in_grace_period: {reminder.get('is_in_grace_period')}")
                    print(f"  grace_period_minutes: {reminder.get('grace_period_minutes')}")
            else:
                print(f"Failed to get reminders: {reminders_response.status_code}")
                print(reminders_response.text)
        else:
            print(f"Login failed: {response.status_code}")
            print(response.text)
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    test_api()
