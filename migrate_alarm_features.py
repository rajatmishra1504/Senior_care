#!/usr/bin/env python3
"""
Migration script to add alarm acknowledgment features to the Message model
"""

import sqlite3
import os

def migrate_alarm_features():
    """Add acknowledged_at column to Message table"""
    
    db_path = os.path.join('instance', 'saathi.db')
    
    if not os.path.exists(db_path):
        print(f"Database not found at {db_path}")
        return False
    
    try:
        # Connect to database
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Check if acknowledged_at column already exists
        cursor.execute("PRAGMA table_info(message)")
        columns = [column[1] for column in cursor.fetchall()]
        
        if 'acknowledged_at' not in columns:
            print("Adding acknowledged_at column to Message table...")
            cursor.execute("""
                ALTER TABLE message 
                ADD COLUMN acknowledged_at DATETIME NULL
            """)
            
            print("✅ Added acknowledged_at column")
        else:
            print("✅ acknowledged_at column already exists")
        
        # Commit changes
        conn.commit()
        
        print("🎉 Alarm features migration completed successfully!")
        return True
        
    except Exception as e:
        print(f"❌ Migration failed: {e}")
        return False
    finally:
        if conn:
            conn.close()

if __name__ == "__main__":
    migrate_alarm_features()
