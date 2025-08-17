#!/usr/bin/env python3

import sqlite3
from datetime import datetime

def main():
    print("=== Debugging Timing Issue ===")
    print(f"Current time: {datetime.now()}")
    
    conn = sqlite3.connect('senior_care_network.db')
    cursor = conn.cursor()

    # Find reminders around 11:04 PM
    cursor.execute('''
    SELECT id, title, time, date, is_done, is_missed, is_in_grace_period, grace_period_minutes, ignored
    FROM reminders 
    WHERE time LIKE '23:04%' OR title LIKE '%11%'
    ORDER BY date DESC, time DESC
    LIMIT 10
    ''')

    reminders = cursor.fetchall()
    print(f"\nFound {len(reminders)} reminders:")
    
    for r in reminders:
        print(f"\nID: {r[0]}")
        print(f"  Title: {r[1]}")
        print(f"  Time: {r[2]}")
        print(f"  Date: {r[3]}")
        print(f"  Done: {r[4]}")
        print(f"  Missed: {r[5]}")
        print(f"  In Grace: {r[6]}")
        print(f"  Grace Period: {r[7]} minutes")
        print(f"  Ignored: {r[8]}")

    # Also check today's reminders
    today = datetime.now().strftime('%Y-%m-%d')
    print(f"\n=== All reminders for today ({today}) ===")
    
    cursor.execute('''
    SELECT id, title, time, date, is_done, is_missed, is_in_grace_period
    FROM reminders 
    WHERE date = ?
    ORDER BY time
    ''', (today,))

    today_reminders = cursor.fetchall()
    for r in today_reminders:
        status = "PENDING"
        if r[4]:  # is_done
            status = "COMPLETED"
        elif r[5]:  # is_missed
            status = "MISSED"
        elif r[6]:  # is_in_grace_period
            status = "GRACE PERIOD"
            
        print(f"  {r[2]} - {r[1]} [{status}]")

    conn.close()

if __name__ == "__main__":
    main()
