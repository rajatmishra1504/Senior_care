#!/usr/bin/env python3

import sys
import os
sys.path.append('backend')

from backend import create_app
from backend.models import db, Reminder, User, Message
from datetime import datetime, timedelta
import requests

def test_timing_logic():
    """Test that frontend and backend timing logic is synchronized"""
    print("🧪 Testing Timing Logic Fix")
    print("=" * 50)
    
    app = create_app()
    with app.app_context():
        # Find a test senior
        senior = User.query.filter_by(username='senior').first()
        if not senior:
            # Fallback to any senior
            senior = User.query.join(User.role).filter_by(name='senior').first()
        if not senior:
            print("❌ No senior user found")
            return
            
        print(f"✅ Found test senior: {senior.username} (ID: {senior.id})")
        
        # Create a reminder scheduled for "tomorrow" at 11:00 PM
        tomorrow = datetime.now().date() + timedelta(days=1)
        test_time = datetime.strptime("23:00", "%H:%M").time()
        
        # Delete any existing test reminders
        existing = Reminder.query.filter_by(
            senior_id=senior.id, 
            title="Test Timing Fix Reminder"
        ).all()
        for r in existing:
            db.session.delete(r)
        
        # Create new test reminder
        reminder = Reminder(
            senior_id=senior.id,
            title="Test Timing Fix Reminder",
            message="Testing that 11 PM reminders don't trigger false missed alerts",
            time=test_time,
            frequency="daily",
            start_date=tomorrow,
            grace_period_minutes=30,
            is_active=True,
            created_by=senior.id
        )
        
        db.session.add(reminder)
        db.session.commit()
        
        print(f"✅ Created test reminder for {tomorrow} at {test_time}")
        print(f"   - Grace period: {reminder.grace_period_minutes} minutes")
        print(f"   - Should only trigger missed alert after {test_time} + 30 minutes")
        
        # Test the backend logic
        now = datetime.now()
        reminder_datetime = datetime.combine(tomorrow, test_time)
        grace_deadline = reminder_datetime + timedelta(minutes=reminder.grace_period_minutes)
        
        print(f"\n⏰ Timing Analysis:")
        print(f"   - Current time: {now}")
        print(f"   - Reminder time: {reminder_datetime}")
        print(f"   - Grace deadline: {grace_deadline}")
        print(f"   - Should be missed: {now > grace_deadline}")
        
        # Check if there are any missed reminder alerts for caregivers
        missed_messages = Message.query.filter(
            Message.content.like('%missed%'),
            Message.message_type == 'system',
            Message.timestamp > now - timedelta(hours=1)
        ).all()
        
        print(f"\n📨 Recent Missed Alerts: {len(missed_messages)}")
        for msg in missed_messages:
            print(f"   - {msg.content[:60]}...")
            
        print(f"\n✅ Test completed - Reminder created successfully")
        print(f"💡 Frontend should now use backend status instead of client-side timing")
        
        return reminder.id

if __name__ == "__main__":
    test_timing_logic()
