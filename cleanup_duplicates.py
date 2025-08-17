"""
Script to clean up duplicate missed activity alerts and reset problematic reminders
"""

import sqlite3
import os
from datetime import datetime

def cleanup_duplicates():
    """Clean up duplicate missed activity alerts"""
    db_path = 'instance/saathi.db'
    
    if not os.path.exists(db_path):
        print("❌ Database file not found")
        return
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    try:
        print("🧹 Cleaning up duplicate missed activity alerts...")
        
        # First, let's see how many duplicates we have
        cursor.execute("""
            SELECT COUNT(*) FROM message 
            WHERE content LIKE '%MISSED ACTIVITY ALERT%' 
            AND timestamp > datetime('now', '-1 day')
        """)
        total_before = cursor.fetchone()[0]
        print(f"📊 Total missed activity alerts in last 24h: {total_before}")
        
        # Delete duplicates, keeping only the latest message for each unique alert
        cursor.execute("""
            DELETE FROM message 
            WHERE id NOT IN (
                SELECT MAX(id) 
                FROM message 
                WHERE content LIKE '%MISSED ACTIVITY ALERT%' 
                AND timestamp > datetime('now', '-1 day')
                GROUP BY sender_id, receiver_id, 
                    CASE 
                        WHEN content LIKE '%Activity: ''hf''%' THEN 'hf'
                        WHEN content LIKE '%Activity: ''aaaaaaa''%' THEN 'aaaaaaa'
                        ELSE SUBSTR(content, 1, 50)
                    END,
                    DATE(timestamp)
            ) 
            AND content LIKE '%MISSED ACTIVITY ALERT%' 
            AND timestamp > datetime('now', '-1 day')
        """)
        
        deleted_count = cursor.rowcount
        print(f"🗑️ Deleted {deleted_count} duplicate alerts")
        
        # Reset the problematic reminder that has been triggered too many times
        cursor.execute("""
            UPDATE reminder 
            SET grace_period_notified = 0, missed_count = 1
            WHERE id = 35 AND missed_count > 10
        """)
        
        if cursor.rowcount > 0:
            print("🔄 Reset reminder ID 35 (reduced missed_count and cleared notification flag)")
        
        # Check final count
        cursor.execute("""
            SELECT COUNT(*) FROM message 
            WHERE content LIKE '%MISSED ACTIVITY ALERT%' 
            AND timestamp > datetime('now', '-1 day')
        """)
        total_after = cursor.fetchone()[0]
        print(f"📊 Total missed activity alerts after cleanup: {total_after}")
        
        conn.commit()
        print("✅ Cleanup completed successfully!")
        
    except Exception as e:
        print(f"❌ Error during cleanup: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    cleanup_duplicates()
