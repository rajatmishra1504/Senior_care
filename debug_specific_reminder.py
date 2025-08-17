import sqlite3
from datetime import datetime, timezone, timedelta

# Connect to the database
conn = sqlite3.connect('senior_care_network.db')
cursor = conn.cursor()

# Check our specific test reminder
cursor.execute("""
    SELECT id, senior_id, title, time, start_date, frequency, 
           grace_period_minutes, is_done, grace_period_notified, 
           missed_count, status, created_by, is_active
    FROM reminders 
    WHERE title = 'Test Reminder'
""")

reminder = cursor.fetchone()
if reminder:
    print(f"Reminder Details:")
    print(f"  ID: {reminder[0]}")
    print(f"  Senior ID: {reminder[1]}")
    print(f"  Title: {reminder[2]}")
    print(f"  Time: {reminder[3]}")
    print(f"  Start Date: {reminder[4]}")
    print(f"  Frequency: {reminder[5]}")
    print(f"  Grace Period: {reminder[6]} minutes")
    print(f"  Is Done: {reminder[7]}")
    print(f"  Grace Period Notified: {reminder[8]}")
    print(f"  Missed Count: {reminder[9]}")
    print(f"  Status: {reminder[10]}")
    print(f"  Created By: {reminder[11]}")
    print(f"  Is Active: {reminder[12]}")
    
    # Calculate if it should trigger
    reminder_time = reminder[3]  # This is time as string
    start_date = reminder[4]     # This is date as string
    grace_minutes = reminder[6] or 30
    
    print(f"\nAnalysis:")
    print(f"  Reminder time: {reminder_time}")
    print(f"  Start date: {start_date}")
    print(f"  Grace period: {grace_minutes} minutes")
    
    # Parse the datetime
    from datetime import datetime, time
    reminder_date = datetime.strptime(start_date, '%Y-%m-%d').date()
    reminder_time_obj = datetime.strptime(reminder_time, '%H:%M:%S').time()
    
    # Combine date and time
    scheduled_dt = datetime.combine(reminder_date, reminder_time_obj)
    print(f"  Scheduled datetime: {scheduled_dt}")
    
    # Add grace period
    grace_deadline = scheduled_dt + timedelta(minutes=grace_minutes)
    print(f"  Grace deadline: {grace_deadline}")
    
    # Current time
    now = datetime.now()
    print(f"  Current time: {now}")
    
    # Check conditions
    print(f"\nCondition checks:")
    print(f"  is_active: {reminder[12]} (should be 1)")
    print(f"  is_done: {reminder[7]} (should be 0)")
    print(f"  grace_period_notified: {reminder[8]} (should be 0)")
    print(f"  Current time > grace deadline: {now > grace_deadline}")
    
    if reminder[5] == 'daily':
        today_scheduled = datetime.combine(now.date(), reminder_time_obj)
        today_grace_deadline = today_scheduled + timedelta(minutes=grace_minutes)
        print(f"  Today's scheduled time: {today_scheduled}")
        print(f"  Today's grace deadline: {today_grace_deadline}")
        print(f"  Current time > today's grace deadline: {now > today_grace_deadline}")
        print(f"  Start date <= today: {reminder_date <= now.date()}")

else:
    print("Test reminder not found!")

conn.close()
