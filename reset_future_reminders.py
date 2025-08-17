#!/usr/bin/env python3
import sys
sys.path.append('backend')

from backend import create_app
from backend.models import db, Reminder
from datetime import datetime

app = create_app()
with app.app_context():
    # Find the specific reminder that's showing as missed incorrectly
    # Based on the logs, it seems to be "ll" reminder or similar at 23:02
    
    print("Looking for 11:02 PM reminder that's incorrectly marked as missed...")
    
    # Find reminders at 23:02 (11:02 PM) for today
    today = datetime.now().date()
    reminders = Reminder.query.filter(
        Reminder.time.like('23:02%'),
        Reminder.start_date == today
    ).all()
    
    print(f"Found {len(reminders)} reminders at 11:02 PM for today:")
    
    for reminder in reminders:
        print(f"\nReminder ID: {reminder.id}")
        print(f"  Title: {reminder.title}")
        print(f"  Time: {reminder.time}")
        print(f"  Date: {reminder.start_date}")
        print(f"  is_done: {reminder.is_done}")
        print(f"  grace_period_notified: {reminder.grace_period_notified}")
        print(f"  missed_count: {reminder.missed_count}")
        print(f"  status: {reminder.status}")
        
        # Reset the status if it was incorrectly marked as missed
        if reminder.grace_period_notified or reminder.missed_count > 0:
            print(f"  -> RESETTING status for future reminder")
            reminder.grace_period_notified = False
            reminder.missed_count = 0
            reminder.status = None
            db.session.commit()
            print(f"  -> Status reset successfully!")
        else:
            print(f"  -> Status is already correct")
    
    # Also check if there are any other future reminders marked as missed
    print(f"\nChecking all future reminders that might be incorrectly marked as missed...")
    
    now = datetime.now()
    future_reminders = Reminder.query.filter(
        Reminder.is_active == True,
        Reminder.start_date >= today
    ).all()
    
    reset_count = 0
    for reminder in future_reminders:
        reminder_datetime = datetime.combine(reminder.start_date, reminder.time)
        if reminder_datetime > now and (reminder.grace_period_notified or reminder.missed_count > 0):
            print(f"  Resetting future reminder: {reminder.title} at {reminder.time}")
            reminder.grace_period_notified = False
            reminder.missed_count = 0
            reminder.status = None
            reset_count += 1
    
    if reset_count > 0:
        db.session.commit()
        print(f"Reset {reset_count} incorrectly marked future reminders")
    else:
        print("No future reminders needed resetting")
        
    print("\nDone!")
