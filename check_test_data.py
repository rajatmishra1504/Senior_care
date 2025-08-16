#!/usr/bin/env python3
"""
Simple test to check database users and create test data if needed
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from backend.models import db, User, Role, Message, Reminder, senior_association
from datetime import datetime, timezone
from app import app

def check_users():
    """Check existing users in the database"""
    with app.app_context():
        print("=== Checking Database Users ===")
        
        # Get all roles
        roles = Role.query.all()
        print(f"Available roles: {[role.name for role in roles]}")
        
        # Get all users by role
        for role in roles:
            users = User.query.filter_by(role_id=role.id).all()
            print(f"\n{role.name.upper()} users:")
            for user in users:
                print(f"  - ID: {user.id}, Username: {user.username}, Email: {user.email}")
        
        # Check senior associations
        print("\n=== Senior-Caregiver Associations ===")
        associations = db.session.query(senior_association).all()
        for assoc in associations:
            senior = User.query.get(assoc.senior_id)
            caregiver = User.query.get(assoc.related_id)
            print(f"  Senior: {senior.username if senior else 'Unknown'} -> Caregiver: {caregiver.username if caregiver else 'Unknown'}")

def create_test_alert():
    """Create a test missed reminder alert"""
    with app.app_context():
        print("\n=== Creating Test Alert ===")
        
        # Find first caregiver
        caregiver_role = Role.query.filter_by(name='caregiver').first()
        if not caregiver_role:
            print("No caregiver role found")
            return
            
        caregiver = User.query.filter_by(role_id=caregiver_role.id).first()
        if not caregiver:
            print("No caregiver found")
            return
            
        # Find first senior associated with this caregiver
        senior_ids = db.session.query(senior_association.c.senior_id).filter(
            senior_association.c.related_id == caregiver.id,
            senior_association.c.relation_type == 'caregiver'
        ).all()
        
        if not senior_ids:
            print("No seniors associated with caregiver")
            return
            
        senior_id = senior_ids[0][0]
        senior = User.query.get(senior_id)
        
        if not senior:
            print("Senior not found")
            return
        
        # Create test alert
        test_message = Message(
            receiver_id=caregiver.id,
            content=f"{senior.username} missed a reminder: Take morning medication",
            priority="High",
            message_type="system",
            timestamp=datetime.now(timezone.utc),
            is_read=False
        )
        
        db.session.add(test_message)
        db.session.commit()
        
        print(f"✅ Created test alert for caregiver '{caregiver.username}' about senior '{senior.username}'")
        print(f"Alert ID: {test_message.id}")

def check_alerts():
    """Check existing alerts"""
    with app.app_context():
        print("\n=== Checking Existing Alerts ===")
        
        alerts = Message.query.filter_by(message_type="system").filter(
            Message.content.like("%missed a reminder%")
        ).all()
        
        print(f"Found {len(alerts)} missed reminder alerts:")
        for alert in alerts:
            receiver = User.query.get(alert.receiver_id)
            print(f"  - ID: {alert.id}, To: {receiver.username if receiver else 'Unknown'}")
            print(f"    Content: {alert.content}")
            print(f"    Priority: {alert.priority}, Read: {alert.is_read}")
            print(f"    Timestamp: {alert.timestamp}")

if __name__ == "__main__":
    check_users()
    check_alerts()
    
    create_test = input("\nCreate test alert? (y/n): ").strip().lower()
    if create_test == 'y':
        create_test_alert()
        check_alerts()  # Check again after creation
