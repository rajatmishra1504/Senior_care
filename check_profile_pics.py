#!/usr/bin/env python3
"""
Check profile pictures in database
"""
import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from backend import create_app
from backend.models import db, User

def check_profile_pictures():
    app = create_app()
    
    with app.app_context():
        print("Checking profile pictures in database...")
        print("=" * 50)
        
        users = User.query.all()
        
        for user in users:
            print(f"User: {user.username} ({user.email})")
            print(f"Profile Pic: {user.profile_pic}")
            print(f"Role ID: {user.role_id}")
            print("-" * 30)

if __name__ == "__main__":
    check_profile_pictures()
