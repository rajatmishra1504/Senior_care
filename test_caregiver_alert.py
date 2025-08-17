import requests
from datetime import datetime, timedelta
import time

# Test caregiver alert system
base_url = "http://127.0.0.1:5000"

# Login as caregiver to create a reminder for senior
caregiver_login = {
    "username": "caregiver",
    "password": "123"
}

print("1. Logging in as caregiver...")
response = requests.post(f"{base_url}/api/v1/auth/login", json=caregiver_login)
if response.status_code == 200:
    caregiver_token = response.json()["access_token"]
    print("✓ Caregiver logged in successfully")
else:
    print(f"✗ Failed to login: {response.text}")
    exit(1)

# Create an overdue reminder for senior (user 8)
headers = {"Authorization": f"Bearer {caregiver_token}"}

# Create reminder that's already overdue (5 minutes ago)
overdue_time = (datetime.now() - timedelta(minutes=5)).strftime("%H:%M")

reminder_data = {
    "title": "Critical Medicine Test",
    "description": "Test reminder to trigger caregiver alert",
    "time": overdue_time,
    "frequency": "daily",
    "grace_period_minutes": 1,
    "senior_id": 8
}

print("2. Creating overdue reminder for senior...")
response = requests.post(f"{base_url}/api/v1/reminders/create-for-senior", 
                        json=reminder_data, headers=headers)
if response.status_code == 201:
    reminder_id = response.json().get("id")
    print(f"✓ Created overdue reminder with ID: {reminder_id}")
else:
    print(f"✗ Failed to create reminder: {response.text}")
    exit(1)

print("3. Waiting 10 seconds for background thread to detect missed reminder...")
time.sleep(10)

# Check if caregiver alert was created
print("4. Checking for caregiver alerts...")
response = requests.get(f"{base_url}/api/v1/message-alerts/missed-reminders", headers=headers)
if response.status_code == 200:
    alerts = response.json()
    print(f"Found {len(alerts)} caregiver alerts:")
    for alert in alerts:
        print(f"  - Alert ID: {alert.get('id')}, Content: {alert.get('content', '')[:50]}...")
        if "Critical Medicine Test" in alert.get('content', ''):
            print("✓ SUCCESS! Caregiver alert for test reminder found!")
            break
    else:
        print("✗ No caregiver alert found for test reminder")
else:
    print(f"✗ Failed to get alerts: {response.text}")

print("5. Test completed.")
