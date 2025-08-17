#!/usr/bin/env python3
import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from datetime import datetime, timedelta
from backend import create_app, db
from backend.models import Reminder, User, Message

print("Setting up Flask app context...")
app = create_app()

with app.app_context():
    # Get senior and caregiver users
    senior = User.query.filter_by(username='senior').first()
    caregiver = User.query.filter_by(username='caregiver').first()
    
    if not senior or not caregiver:
        print("❌ Could not find senior or caregiver users")
        exit(1)
    
    print(f"✅ Found senior user {senior.id} and caregiver user {caregiver.id}")
    
    # Create an overdue reminder
    from datetime import time
    overdue_time = datetime.now() - timedelta(minutes=10)
    
    reminder = Reminder(
        title="Test Critical Medicine Alert",
        message="This is a test reminder to trigger caregiver alert",
        time=time(overdue_time.hour, overdue_time.minute),
        frequency="daily",
        grace_period_minutes=2,
        senior_id=senior.id,
        created_by=caregiver.id,
        is_active=True,
        is_done=False,
        grace_period_notified=False,
        missed_count=0,
        start_date=datetime.now().date()  # Set start_date to today
    )
    
    db.session.add(reminder)
    db.session.commit()
    
    print(f"✅ Created overdue reminder with ID {reminder.id}")
    print(f"   - Time: {reminder.time} (created {overdue_time})")
    print(f"   - Grace period: {reminder.grace_period_minutes} minutes")
    print(f"   - Status: grace_period_notified={reminder.grace_period_notified}, missed_count={reminder.missed_count}")
    
    # Now trigger the background thread logic manually
    print("\n🔍 Running missed reminder check...")
    
    # Use local time instead of UTC to match the logic
    now = datetime.now()  # Local time
    print(f"Current local time: {now}")
    
    reminders = Reminder.query.filter_by(is_active=True).all()
    
    print(f"Checking {len(reminders)} reminders")
    
    for rem in reminders:
        if not rem.is_done and not rem.grace_period_notified:
            print(f"\nChecking reminder: {rem.title} (ID: {rem.id})")
            
            # For daily reminders, check today's schedule
            if rem.frequency == 'daily':
                scheduled_dt = datetime.combine(now.date(), rem.time)
            else:
                scheduled_dt = datetime.combine(rem.start_date, rem.time)
                
            grace_deadline = scheduled_dt + timedelta(minutes=rem.grace_period_minutes or 30)
            
            print(f"  Scheduled: {scheduled_dt}")
            print(f"  Grace deadline: {grace_deadline}")
            print(f"  Now: {now}")
            print(f"  Time diff: {(now - grace_deadline).total_seconds()} seconds")
            
            # For daily reminders, only mark as missed if it's today's reminder
            should_check = True
            if rem.frequency == 'daily':
                should_check = rem.start_date <= now.date()
            
            print(f"  Should check: {should_check}")
            print(f"  Past deadline: {now > grace_deadline}")
            
            if should_check and now > grace_deadline:
                print(f"🚨 MISSED DETECTED: {rem.title} for senior {rem.senior_id}")
                
                # Mark as missed and notified
                rem.grace_period_notified = True
                rem.missed_count = (rem.missed_count or 0) + 1
                db.session.commit()
                
                # Create caregiver alert message
                senior_user = User.query.get(rem.senior_id)
                creator = User.query.get(rem.created_by) if rem.created_by else None
                
                if creator and creator.role.name == 'caregiver':
                    missed_msg = Message(
                        sender_id=senior_user.id,
                        receiver_id=creator.id,
                        content=f"{senior_user.username} missed a reminder: {rem.title}",
                        priority="High",
                        message_type="caregiver_alert"
                    )
                    db.session.add(missed_msg)
                    db.session.commit()
                    print(f"✅ Created caregiver alert message ID: {missed_msg.id}")
                else:
                    print(f"❌ Creator not found or not a caregiver: {creator}")
            else:
                print(f"  ⏳ Not missed yet - grace period still active")
    
    # Check for caregiver alert messages
    print("\n📧 Checking for caregiver alert messages...")
    caregiver_alerts = Message.query.filter_by(
        message_type="caregiver_alert",
        receiver_id=caregiver.id
    ).order_by(Message.timestamp.desc()).limit(5).all()
    
    print(f"Found {len(caregiver_alerts)} caregiver alert messages:")
    for alert in caregiver_alerts:
        print(f"  - Alert ID: {alert.id}")
        print(f"    Content: {alert.content[:100]}...")
        print(f"    Time: {alert.timestamp}")
        print(f"    From Senior: {alert.sender_id}")
        print()
        
        if "Test Critical Medicine Alert" in alert.content:
            print("🎉 SUCCESS! Caregiver alert for test reminder was created!")
            break
    else:
        print("❌ No caregiver alert found for test reminder")
        
    print(f"\n📊 Total messages in database: {Message.query.count()}")
    print(f"📊 Total caregiver_alert messages: {Message.query.filter_by(message_type='caregiver_alert').count()}")
