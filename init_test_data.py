#!/usr/bin/env python3

import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), 'backend'))

from backend import create_app
from backend.models import db, User, Reminder, Message, senior_association
from datetime import datetime, timedelta
from flask import current_app

# Create Flask app
app = create_app()

with app.app_context():
    # Initialize database
    db.create_all()
    print("Database tables created!")
    
    # Check if users exist
    users = User.query.all()
    print(f"Found {len(users)} users in database")
    
    # Find senior user 8 and caregiver user 9
    senior = User.query.filter_by(id=8).first()
    caregiver = User.query.filter_by(id=9).first()
    
    if senior and caregiver:
        print(f"Senior: {senior.username} (ID: {senior.id})")
        print(f"Caregiver: {caregiver.username} (ID: {caregiver.id})")
        
        # Check if relationship exists in senior_association table
        from sqlalchemy import and_
        existing_rel = db.session.execute(
            db.select(senior_association).where(
                and_(
                    senior_association.c.senior_id == 8,
                    senior_association.c.related_id == 9,
                    senior_association.c.relation_type == 'caregiver'
                )
            )
        ).first()
        
        if not existing_rel:
            # Create relationship
            stmt = senior_association.insert().values(
                senior_id=8,
                related_id=9,
                relation_type='caregiver'
            )
            db.session.execute(stmt)
            db.session.commit()
            print("Created relationship between senior 8 and caregiver 9")
        else:
            print("Relationship already exists")
        
        # Create a test reminder that should trigger an alert
        # Set time to 2 minutes ago so it's already missed
        reminder_time = datetime.now() - timedelta(minutes=2)
        
        existing_reminder = Reminder.query.filter_by(senior_id=8, title="Test Alert Reminder").first()
        if not existing_reminder:
            test_reminder = Reminder(
                title="Test Alert Reminder",
                message="This is a test reminder to trigger caregiver alerts",
                time=reminder_time.time(),
                frequency="daily",  # Daily frequency
                senior_id=8,
                created_by=9,  # Created by caregiver
                grace_period_minutes=1,  # Short grace period
                is_active=True
            )
            db.session.add(test_reminder)
            db.session.commit()
            print(f"Created test reminder: {test_reminder.title} at {reminder_time.time()}")
        else:
            print(f"Test reminder already exists: {existing_reminder.title}")
        
        # Check current reminders
        reminders = Reminder.query.filter_by(senior_id=8, is_active=True).all()
        print(f"\nActive reminders for senior 8:")
        for r in reminders:
            print(f"  - {r.title} at {r.time}, grace: {r.grace_period_minutes}min, missed: {r.missed_count}")
            
        # Check caregiver alert messages
        caregiver_alerts = Message.query.filter_by(message_type="caregiver_alert").order_by(Message.timestamp.desc()).limit(5).all()
        print(f"\nRecent caregiver alerts:")
        for msg in caregiver_alerts:
            print(f"  - From {msg.sender_id} to {msg.receiver_id}: {msg.content[:50]}...")
            
    else:
        print(f"Users not found: Senior 8 = {senior}, Caregiver 9 = {caregiver}")
