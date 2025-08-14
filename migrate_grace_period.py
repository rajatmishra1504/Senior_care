#!/usr/bin/env python3
"""
Database migration script to add grace period functionality to reminders
"""
import sqlite3
import os

def migrate_grace_period():
    """Add grace period columns to the reminder table"""
    db_path = os.path.join('instance', 'saathi.db')
    
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        print("🔄 Starting grace period migration...")
        
        # Check if columns already exist
        cursor.execute("PRAGMA table_info(reminder)")
        columns = [column[1] for column in cursor.fetchall()]
        
        # Add grace_period_minutes column if not exists
        if 'grace_period_minutes' not in columns:
            cursor.execute("""
                ALTER TABLE reminder 
                ADD COLUMN grace_period_minutes INTEGER DEFAULT 30
            """)
            print("✅ Added grace_period_minutes column")
        else:
            print("ℹ️ grace_period_minutes column already exists")
        
        # Add grace_period_notified column if not exists
        if 'grace_period_notified' not in columns:
            cursor.execute("""
                ALTER TABLE reminder 
                ADD COLUMN grace_period_notified BOOLEAN DEFAULT 0
            """)
            print("✅ Added grace_period_notified column")
        else:
            print("ℹ️ grace_period_notified column already exists")
        
        # Update existing reminders with default grace period
        cursor.execute("""
            UPDATE reminder 
            SET grace_period_minutes = 30 
            WHERE grace_period_minutes IS NULL
        """)
        
        cursor.execute("""
            UPDATE reminder 
            SET grace_period_notified = 0 
            WHERE grace_period_notified IS NULL
        """)
        
        conn.commit()
        
        print("✅ Grace period migration completed successfully!")
        print("📊 All existing reminders now have a 30-minute grace period")
        
        # Show updated schema
        cursor.execute("PRAGMA table_info(reminder)")
        columns = cursor.fetchall()
        print("\n📋 Updated Reminder table schema:")
        for col in columns:
            print(f"  - {col[1]} ({col[2]})")
            
    except Exception as e:
        print(f"❌ Migration failed: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    migrate_grace_period()
