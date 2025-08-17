#!/usr/bin/env python3

# Simple script to reset reminder status directly via database
import sqlite3
from datetime import datetime

def main():
    # Connect to the database
    conn = sqlite3.connect('saathi.db')
    cursor = conn.cursor()
    
    print("=== Checking 11:02 PM reminder status ===")
    
    # Find reminders at 23:02
    cursor.execute("""
        SELECT id, title, time, date, is_done, grace_period_notified, missed_count, status 
        FROM reminder 
        WHERE time LIKE '23:02%'
        ORDER BY date DESC
    """)
    
    reminders = cursor.fetchall()
    print(f"Found {len(reminders)} reminders at 23:02:")
    
    for reminder in reminders:
        print(f"\n  ID: {reminder[0]}")
        print(f"  Title: {reminder[1]}")
        print(f"  Time: {reminder[2]}")
        print(f"  Date: {reminder[3]}")
        print(f"  is_done: {reminder[4]}")
        print(f"  grace_period_notified: {reminder[5]}")
        print(f"  missed_count: {reminder[6]}")
        print(f"  status: {reminder[7]}")
        
        # Check if it's a future reminder that's incorrectly marked
        reminder_date = datetime.strptime(reminder[3], '%Y-%m-%d').date()
        today = datetime.now().date()
        
        if reminder_date >= today and (reminder[5] or reminder[6] > 0):
            print(f"  -> This future reminder is incorrectly marked as missed!")
            print(f"  -> Resetting status...")
            
            # Reset the status
            cursor.execute("""
                UPDATE reminder 
                SET grace_period_notified = 0, missed_count = 0, status = NULL 
                WHERE id = ?
            """, (reminder[0],))
            
            conn.commit()
            print(f"  -> Status reset successfully!")
    
    # Also check all today's future reminders
    today_str = datetime.now().strftime('%Y-%m-%d')
    current_time = datetime.now().time()
    
    print(f"\n=== Checking all future reminders for today ({today_str}) ===")
    
    cursor.execute("""
        SELECT id, title, time, grace_period_notified, missed_count, status 
        FROM reminder 
        WHERE date = ? AND time > ?
        ORDER BY time
    """, (today_str, current_time.strftime('%H:%M:%S')))
    
    future_reminders = cursor.fetchall()
    print(f"Found {len(future_reminders)} future reminders for today:")
    
    reset_count = 0
    for reminder in future_reminders:
        if reminder[3] or reminder[4] > 0:  # grace_period_notified or missed_count > 0
            print(f"  Resetting: {reminder[1]} at {reminder[2]}")
            cursor.execute("""
                UPDATE reminder 
                SET grace_period_notified = 0, missed_count = 0, status = NULL 
                WHERE id = ?
            """, (reminder[0],))
            reset_count += 1
    
    if reset_count > 0:
        conn.commit()
        print(f"Reset {reset_count} incorrectly marked future reminders")
    else:
        print("No future reminders needed resetting")
    
    conn.close()
    print("\nDone! Please refresh the browser page.")

if __name__ == "__main__":
    main()
