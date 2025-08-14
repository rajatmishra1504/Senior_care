#!/usr/bin/env python3
"""Script to check recent notifications and reminders in the database."""

import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), 'backend'))

from flask import Flask
from backend.models import db, Message, Reminder, User
from backend.config import Config

app = Flask(__name__)
app.config.from_object(Config)
db.init_app(app)

with app.app_context():
    print("=== RECENT MESSAGES (Last 10) ===")
    messages = Message.query.order_by(Message.timestamp.desc()).limit(10).all()
    for msg in messages:
        from_user = User.query.get(msg.sender_id) if msg.sender_id else None
        to_user = User.query.get(msg.receiver_id)
        print(f"- {msg.timestamp}: From {from_user.username if from_user else 'System'} to {to_user.username if to_user else 'Unknown'}")
        print(f"  Content: {msg.content[:100]}...")
        print()
    
    print("=== RECENT REMINDERS (Last 5) ===")
    reminders = Reminder.query.order_by(Reminder.time.desc()).limit(5).all()
    for rem in reminders:
        creator = User.query.get(rem.created_by) if rem.created_by else None
        senior = User.query.get(rem.senior_id)
        print(f"- ID {rem.id}: '{rem.title}' for {senior.username if senior else 'Unknown'}")
        print(f"  Time: {rem.time}")
        print(f"  Created by: {creator.username if creator else 'Unknown'} (ID: {rem.created_by})")
        print(f"  Status: {'Done' if rem.is_done else 'Pending'}")
        print(f"  Missed: {'Yes' if getattr(rem, 'is_missed', False) else 'No'}")
        print()
        
    print("=== SYSTEM MESSAGES TO CAREGIVER 'ce' (User ID 4) ===")
    ce_messages = Message.query.filter_by(receiver_id=4, sender_id=None).order_by(Message.timestamp.desc()).limit(5).all()
    for msg in ce_messages:
        print(f"- {msg.timestamp}: {msg.content}")
        print()
