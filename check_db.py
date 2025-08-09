#!/usr/bin/env python3

from backend.models import db, User, Message
from backend import create_app

app = create_app()

def check_database():
    with app.app_context():
        print('=== Users in Database ===')
        users = User.query.all()
        for user in users:
            print(f'ID: {user.id}, Email: {user.email}, Username: {user.username}, Role: {user.role.name if user.role else "No role"}')
        
        print('\n=== Checking for caregiver c@gmail.com and senior s@gmail.com ===')
        caregiver = User.query.filter_by(email='c@gmail.com').first()
        senior = User.query.filter_by(email='s@gmail.com').first()
        
        print(f'Caregiver: {caregiver.username if caregiver else "Not found"} (ID: {caregiver.id if caregiver else "N/A"})')
        print(f'Senior: {senior.username if senior else "Not found"} (ID: {senior.id if senior else "N/A"})')
        
        print(f'\n=== Messages ===')
        messages = Message.query.all()
        print(f'Total messages: {len(messages)}')
        for msg in messages:
            sender = User.query.get(msg.sender_id) if msg.sender_id else None
            receiver = User.query.get(msg.receiver_id) if msg.receiver_id else None
            print(f'Message {msg.id}: {sender.username if sender else "System"} -> {receiver.username if receiver else "Unknown"}: "{msg.content}"')

if __name__ == '__main__':
    check_database()
