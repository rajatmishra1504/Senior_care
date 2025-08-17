"""
Test script to check and fix duplicate missed activity alerts
"""

import sqlite3
import os
from datetime import datetime

def check_duplicate_messages():
    """Check for duplicate messages in the database"""
    db_paths = ['saathi.db', 'backend/saathi.db', 'instance/saathi.db']
    
    # Try all possible locations
    for path in db_paths:
        if os.path.exists(path):
            print(f"Found database at: {path}")
            conn = sqlite3.connect(path)
            cursor = conn.cursor()
            
            try:
                # Check for recent duplicate messages
                cursor.execute("""
                    SELECT sender_id, receiver_id, content, timestamp, COUNT(*) as count
                    FROM message 
                    WHERE content LIKE '%MISSED ACTIVITY ALERT%' 
                    AND timestamp > datetime('now', '-1 day')
                    GROUP BY sender_id, receiver_id, content, DATE(timestamp)
                    HAVING COUNT(*) > 1
                    ORDER BY timestamp DESC
                """)
                
                duplicates = cursor.fetchall()
                if duplicates:
                    print(f"\n❌ Found {len(duplicates)} sets of duplicate missed activity alerts:")
                    for dup in duplicates:
                        print(f"  - Sender: {dup[0]}, Receiver: {dup[1]}, Count: {dup[4]}")
                        print(f"    Content: {dup[2][:50]}...")
                        
                    # Optionally clean up duplicates
                    print("\n🧹 Would you like to clean up these duplicates? (This will keep only the latest message for each unique alert)")
                    
                else:
                    print("✅ No duplicate missed activity alerts found in the last 24 hours")
                    
                # Check reminder status
                cursor.execute("""
                    SELECT id, title, grace_period_notified, missed_count, frequency
                    FROM reminder 
                    WHERE grace_period_notified = 1 
                    AND frequency = 'daily'
                    ORDER BY id
                """)
                
                notified_reminders = cursor.fetchall()
                if notified_reminders:
                    print(f"\n📋 Found {len(notified_reminders)} reminders currently marked as notified:")
                    for rem in notified_reminders:
                        print(f"  - ID: {rem[0]}, Title: {rem[1]}, Missed Count: {rem[3]}")
                        
            except Exception as e:
                print(f"❌ Error checking database: {e}")
            finally:
                conn.close()
            break
    else:
        print("❌ Database file not found in expected locations")

if __name__ == "__main__":
    check_duplicate_messages()
