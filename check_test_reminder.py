#!/usr/bin/env python3

import sys
import os
sys.path.append('backend')

from backend import create_app
from backend.models import db, Reminder, Message
from datetime import datetime, timedelta

app = create_app()
with app.app_context():
    # Get our test reminder
    test_reminder = Reminder.query.filter_by(senior_id=8, title='Test Alert Reminder').first()
    if test_reminder:
        print(f'Test reminder found: {test_reminder.title}')
        print(f'  - Time: {test_reminder.time}')
        print(f'  - Grace period: {test_reminder.grace_period_minutes} minutes')
        print(f'  - Grace period notified: {test_reminder.grace_period_notified}')
        print(f'  - Missed count: {test_reminder.missed_count}')
        print(f'  - Created by: {test_reminder.created_by}')
        
        # Check current time vs reminder time
        now = datetime.now()
        print(f'  - Current time: {now.time()}')
        
        # Calculate how long ago the reminder was scheduled
        reminder_datetime = datetime.combine(now.date(), test_reminder.time)
        time_diff = now - reminder_datetime
        print(f'  - Time difference: {time_diff.total_seconds()} seconds')
        
        # Check if grace period has passed
        grace_period_seconds = test_reminder.grace_period_minutes * 60
        print(f'  - Grace period: {grace_period_seconds} seconds')
        print(f'  - Should trigger alert: {time_diff.total_seconds() > grace_period_seconds}')
        
        # Update the reminder to force it to be missed
        if time_diff.total_seconds() > grace_period_seconds and test_reminder.missed_count == 0:
            test_reminder.missed_count = 1
            test_reminder.grace_period_notified = False  # Reset to trigger alert
            db.session.commit()
            print(f'  - Updated reminder to force missed status')
        
    else:
        print('Test reminder not found')
        
    # Check recent caregiver alerts
    print(f'\nRecent caregiver alerts:')
    alerts = Message.query.filter_by(message_type='caregiver_alert').order_by(Message.timestamp.desc()).limit(3).all()
    for alert in alerts:
        print(f'  - ID: {alert.id}, From: {alert.sender_id}, To: {alert.receiver_id}, Content: {alert.content[:50]}...')
