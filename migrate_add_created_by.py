#!/usr/bin/env python3
"""
Migration script to add the 'created_by' column to the Reminder table.
This script safely adds the column and handles existing data.
"""

import sqlite3
import os
from datetime import datetime

def migrate_add_created_by():
    """Add created_by column to reminder table"""
    
    # Database path
    db_path = os.path.join(os.path.dirname(__file__), 'instance', 'saathi.db')
    
    if not os.path.exists(db_path):
        print("Database not found!")
        return False
    
    try:
        # Connect to database
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Check if column already exists
        cursor.execute("PRAGMA table_info(reminder)")
        columns = cursor.fetchall()
        column_names = [col[1] for col in columns]
        
        if 'created_by' in column_names:
            print("Column 'created_by' already exists in reminder table.")
            return True
            
        print("Adding 'created_by' column to reminder table...")
        
        # Add the new column (nullable, as existing reminders won't have this data)
        cursor.execute("ALTER TABLE reminder ADD COLUMN created_by INTEGER")
        
        # For existing reminders, we can set created_by to the senior_id 
        # (assuming they created their own reminders before this feature)
        cursor.execute("""
            UPDATE reminder 
            SET created_by = senior_id 
            WHERE created_by IS NULL
        """)
        
        # Commit changes
        conn.commit()
        
        # Verify the changes
        cursor.execute("PRAGMA table_info(reminder)")
        new_columns = cursor.fetchall()
        print("Updated table structure:")
        for col in new_columns:
            print(f"  {col[1]} ({col[2]})")
            
        print(f"Migration completed successfully at {datetime.now()}")
        
        return True
        
    except Exception as e:
        print(f"Migration failed: {str(e)}")
        if conn:
            conn.rollback()
        return False
        
    finally:
        if conn:
            conn.close()

if __name__ == "__main__":
    print("Starting migration to add 'created_by' column to reminder table...")
    success = migrate_add_created_by()
    
    if success:
        print("✅ Migration completed successfully!")
        print("\nThe 'created_by' field will now track:")
        print("- When a caregiver creates a reminder → created_by = caregiver_id")
        print("- When a senior creates their own reminder → created_by = senior_id")
        print("- Existing reminders → created_by = senior_id (assumed self-created)")
    else:
        print("❌ Migration failed!")
        print("Please check the error messages above and try again.")
