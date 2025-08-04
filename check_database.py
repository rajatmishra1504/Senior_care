#!/usr/bin/env python3
"""
Database Verification Script: Check the current state of the database

This script verifies that the database schema is consistent and shows current data.
"""

import sqlite3
import os
import sys
from pathlib import Path

def check_database():
    """Check the current state of the database"""
    
    # Path to the database file
    db_path = Path(__file__).parent / "instance" / "saathi.db"
    
    if not db_path.exists():
        print(f"Database file not found at: {db_path}")
        return False
    
    try:
        # Connect to the database
        conn = sqlite3.connect(str(db_path))
        cursor = conn.cursor()
        
        print("=== Database Verification ===\n")
        
        # Check senior_association table structure
        print("📋 senior_association table structure:")
        cursor.execute("PRAGMA table_info(senior_association)")
        for column in cursor.fetchall():
            print(f"  - {column[1]} ({column[2]}) {'NOT NULL' if column[3] else 'NULL'}")
        
        # Check current data in senior_association
        print("\n📊 Current data in senior_association:")
        cursor.execute("SELECT COUNT(*) FROM senior_association")
        count = cursor.fetchone()[0]
        print(f"  Total relationships: {count}")
        
        if count > 0:
            cursor.execute("SELECT * FROM senior_association LIMIT 5")
            relationships = cursor.fetchall()
            print("  Sample relationships:")
            for rel in relationships:
                print(f"    Senior: {rel[0]}, Related: {rel[1]}, Type: {rel[2]}, Specific: {rel[3]}")
        
        # Check relationship_invitation table
        print("\n📧 relationship_invitation table:")
        cursor.execute("SELECT COUNT(*) FROM relationship_invitation")
        inv_count = cursor.fetchone()[0]
        print(f"  Total invitations: {inv_count}")
        
        if inv_count > 0:
            cursor.execute("SELECT status, COUNT(*) FROM relationship_invitation GROUP BY status")
            for status, count in cursor.fetchall():
                print(f"    {status}: {count}")
        
        # Check users table
        print("\n👥 Users table:")
        cursor.execute("SELECT role_id, COUNT(*) FROM user GROUP BY role_id")
        for role_id, count in cursor.fetchall():
            cursor.execute("SELECT name FROM role WHERE id = ?", (role_id,))
            role_name = cursor.fetchone()
            role_name = role_name[0] if role_name else "Unknown"
            print(f"    {role_name}: {count} users")
        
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
    """Main verification function"""
    success = check_database()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())
