#!/usr/bin/env python3
"""
Database Migration Script: Add specific_relation column to senior_association table

This script adds the missing 'specific_relation' column to the senior_association table
to fix the SQLAlchemy error.
"""

import sqlite3
import os
import sys
from pathlib import Path

def migrate_database():
    """Add the specific_relation column to both senior_association and relationship_invitation tables"""
    
    # Path to the database file
    db_path = Path(__file__).parent / "instance" / "saathi.db"
    
    if not db_path.exists():
        print(f"Database file not found at: {db_path}")
        print("Please make sure the application has been run at least once to create the database.")
        return False
    
    try:
        # Connect to the database
        conn = sqlite3.connect(str(db_path))
        cursor = conn.cursor()
        
        # Migrate senior_association table
        print("🔧 Checking senior_association table...")
        cursor.execute("PRAGMA table_info(senior_association)")
        columns = [column[1] for column in cursor.fetchall()]
        
        if 'specific_relation' not in columns:
            print("   Adding 'specific_relation' column to senior_association table...")
            cursor.execute("""
                ALTER TABLE senior_association 
                ADD COLUMN specific_relation VARCHAR(50)
            """)
            print("   ✅ Added specific_relation to senior_association")
        else:
            print("   ✅ Column 'specific_relation' already exists in senior_association table.")
        
        # Migrate relationship_invitation table
        print("🔧 Checking relationship_invitation table...")
        cursor.execute("PRAGMA table_info(relationship_invitation)")
        columns = [column[1] for column in cursor.fetchall()]
        
        if 'specific_relation' not in columns:
            print("   Adding 'specific_relation' column to relationship_invitation table...")
            cursor.execute("""
                ALTER TABLE relationship_invitation 
                ADD COLUMN specific_relation VARCHAR(50)
            """)
            print("   ✅ Added specific_relation to relationship_invitation")
        else:
            print("   ✅ Column 'specific_relation' already exists in relationship_invitation table.")
        
        # Check if custom_message column exists in relationship_invitation
        if 'custom_message' not in columns:
            print("   Adding 'custom_message' column to relationship_invitation table...")
            cursor.execute("""
                ALTER TABLE relationship_invitation 
                ADD COLUMN custom_message TEXT
            """)
            print("   ✅ Added custom_message to relationship_invitation")
        else:
            print("   ✅ Column 'custom_message' already exists in relationship_invitation table.")
        
        # Commit all changes
        conn.commit()
        
        # Verify the columns were added
        print("\n📋 Final table structures:")
        
        print("senior_association:")
        cursor.execute("PRAGMA table_info(senior_association)")
        for column in cursor.fetchall():
            print(f"  - {column[1]} ({column[2]})")
        
        print("\nrelationship_invitation:")
        cursor.execute("PRAGMA table_info(relationship_invitation)")
        for column in cursor.fetchall():
            print(f"  - {column[1]} ({column[2]})")
        
        return True
        
    except sqlite3.Error as e:
        print(f"❌ Database error: {e}")
        return False
    except Exception as e:
        print(f"❌ Unexpected error: {e}")
        return False
    finally:
        if conn:
            conn.close()

def main():
    """Main migration function"""
    print("=== Database Migration: Add specific_relation column ===\n")
    
    success = migrate_database()
    
    if success:
        print("\n🎉 Migration completed successfully!")
        print("You can now restart the application and the invitation system should work properly.")
    else:
        print("\n💥 Migration failed!")
        print("Please check the error messages above and try again.")
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())
