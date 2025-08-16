#!/usr/bin/env python3
"""
Migration: Add Date of Birth and Address Fields
Adds date_of_birth, city, state, and country fields to the User model
"""

import sys
import os
from datetime import datetime

# Add the project root to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from backend.models import db, User
from app import app

def migrate_add_personal_info():
    """Add date_of_birth, city, state, and country fields to User table"""
    
    print("🚀 Starting Migration: Add Personal Information Fields")
    print("=" * 60)
    
    with app.app_context():
        try:
            # Check if migration is needed
            inspector = db.inspect(db.engine)
            columns = [col['name'] for col in inspector.get_columns('user')]
            
            fields_to_add = []
            if 'date_of_birth' not in columns:
                fields_to_add.append('date_of_birth')
            if 'city' not in columns:
                fields_to_add.append('city')
            if 'state' not in columns:
                fields_to_add.append('state')
            if 'country' not in columns:
                fields_to_add.append('country')
            
            if not fields_to_add:
                print("✅ All personal information fields already exist!")
                return True
            
            print(f"📝 Adding fields: {', '.join(fields_to_add)}")
            
            # Add columns one by one to avoid SQL errors
            if 'date_of_birth' in fields_to_add:
                print("   Adding date_of_birth column...")
                db.engine.execute('ALTER TABLE user ADD COLUMN date_of_birth DATE')
                
            if 'city' in fields_to_add:
                print("   Adding city column...")
                db.engine.execute('ALTER TABLE user ADD COLUMN city VARCHAR(100)')
                
            if 'state' in fields_to_add:
                print("   Adding state column...")
                db.engine.execute('ALTER TABLE user ADD COLUMN state VARCHAR(100)')
                
            if 'country' in fields_to_add:
                print("   Adding country column...")
                db.engine.execute('ALTER TABLE user ADD COLUMN country VARCHAR(100)')
            
            # Verify the changes
            inspector = db.inspect(db.engine)
            new_columns = [col['name'] for col in inspector.get_columns('user')]
            
            print("\n📊 Updated User table columns:")
            for col in sorted(new_columns):
                status = "🆕" if col in fields_to_add else "✅"
                print(f"   {status} {col}")
            
            print(f"\n✅ Successfully added {len(fields_to_add)} new fields to User table!")
            return True
            
        except Exception as e:
            print(f"❌ Migration failed: {str(e)}")
            return False

def verify_migration():
    """Verify that the migration was successful"""
    
    print("\n🔍 Verifying Migration...")
    print("-" * 40)
    
    with app.app_context():
        try:
            # Check table structure
            inspector = db.inspect(db.engine)
            columns = inspector.get_columns('user')
            
            required_fields = ['date_of_birth', 'city', 'state', 'country']
            found_fields = []
            
            for col in columns:
                if col['name'] in required_fields:
                    found_fields.append(col['name'])
                    print(f"✅ {col['name']} - Type: {col['type']}")
            
            missing_fields = set(required_fields) - set(found_fields)
            if missing_fields:
                print(f"❌ Missing fields: {', '.join(missing_fields)}")
                return False
            
            # Test creating a user with new fields
            print("\n🧪 Testing user creation with new fields...")
            
            test_data = {
                'username': f'test_user_{datetime.now().strftime("%Y%m%d_%H%M%S")}',
                'email': f'test_{datetime.now().strftime("%Y%m%d_%H%M%S")}@example.com',
                'password': 'test_password_hash',
                'date_of_birth': datetime(1990, 5, 15).date(),
                'city': 'Test City',
                'state': 'Test State',
                'country': 'Test Country',
                'role_id': 1  # Assuming role with ID 1 exists
            }
            
            # Create test user
            test_user = User(**test_data)
            db.session.add(test_user)
            db.session.commit()
            
            # Verify the user was created with all fields
            created_user = User.query.filter_by(username=test_data['username']).first()
            if created_user:
                print(f"✅ Test user created successfully")
                print(f"   ID: {created_user.id}")
                print(f"   Username: {created_user.username}")
                print(f"   Date of Birth: {created_user.date_of_birth}")
                print(f"   City: {created_user.city}")
                print(f"   State: {created_user.state}")
                print(f"   Country: {created_user.country}")
                
                # Clean up test user
                db.session.delete(created_user)
                db.session.commit()
                print("✅ Test user cleaned up")
            else:
                print("❌ Test user creation failed")
                return False
            
            print("\n🎉 Migration verification successful!")
            return True
            
        except Exception as e:
            print(f"❌ Verification failed: {str(e)}")
            return False

if __name__ == "__main__":
    print("🏥 Personal Information Migration Tool")
    print("Adding date of birth and address fields to User model")
    print()
    
    # Run migration
    migration_success = migrate_add_personal_info()
    
    if migration_success:
        # Verify migration
        verification_success = verify_migration()
        
        if verification_success:
            print("\n" + "=" * 60)
            print("🎉 MIGRATION COMPLETED SUCCESSFULLY!")
            print("✅ Date of birth and address fields added to User model")
            print("✅ Registration system ready for enhanced user data collection")
            print("=" * 60)
        else:
            print("\n" + "=" * 60)
            print("⚠️  MIGRATION COMPLETED WITH WARNINGS")
            print("Migration ran but verification failed")
            print("=" * 60)
    else:
        print("\n" + "=" * 60)
        print("❌ MIGRATION FAILED!")
        print("Please check the error messages above")
        print("=" * 60)
