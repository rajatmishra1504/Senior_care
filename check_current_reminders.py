#!/usr/bin/env python3

import sqlite3
from datetime import datetime

# Connect to the database
conn = sqlite3.connect('senior_care_network.db')
cursor = conn.cursor()

print("=== DATABASE TABLES ===")
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = cursor.fetchall()
for table in tables:
    print(f"Table: {table[0]}")

print("\n=== CURRENT REMINDERS FOR SENIOR 8 ===")
try:
    cursor.execute('''SELECT id, title, time, grace_period_minutes, grace_period_notified, missed_count, created_by 
                     FROM reminder WHERE senior_id = 8 AND is_active = 1''')
    reminders = cursor.fetchall()
    
    if reminders:
        for reminder in reminders:
            print(f'ID: {reminder[0]}, Title: {reminder[1]}, Time: {reminder[2]}, Grace: {reminder[3]}min, Notified: {reminder[4]}, Missed: {reminder[5]}, Creator: {reminder[6]}')
    else:
        print("No active reminders found for senior 8")
        
except Exception as e:
    print(f"Error checking reminders: {e}")

print("\n=== RECENT CAREGIVER ALERT MESSAGES ===")
try:
    cursor.execute('''SELECT id, sender_id, receiver_id, content, message_type, timestamp 
                     FROM message WHERE message_type = "caregiver_alert" 
                     ORDER BY timestamp DESC LIMIT 10''')
    messages = cursor.fetchall()
    
    if messages:
        for msg in messages:
            print(f'ID: {msg[0]}, From: {msg[1]}, To: {msg[2]}, Type: {msg[4]}, Time: {msg[5]}, Content: {msg[3][:50]}...')
    else:
        print("No caregiver alert messages found")
        
except Exception as e:
    print(f"Error checking messages: {e}")

print("\n=== RECENT SYSTEM MESSAGES ===")
try:
    cursor.execute('''SELECT id, sender_id, receiver_id, content, message_type, timestamp 
                     FROM message WHERE message_type = "system" 
                     ORDER BY timestamp DESC LIMIT 5''')
    messages = cursor.fetchall()
    
    if messages:
        for msg in messages:
            print(f'ID: {msg[0]}, From: {msg[1]}, To: {msg[2]}, Type: {msg[4]}, Time: {msg[5]}, Content: {msg[3][:50]}...')
    else:
        print("No system messages found")
        
except Exception as e:
    print(f"Error checking system messages: {e}")

print("\n=== USER RELATIONSHIPS ===")
try:
    cursor.execute('''SELECT senior_id, caregiver_id, status FROM relationship WHERE senior_id = 8''')
    relationships = cursor.fetchall()
    
    if relationships:
        for rel in relationships:
            print(f'Senior: {rel[0]}, Caregiver: {rel[1]}, Status: {rel[2]}')
    else:
        print("No relationships found for senior 8")
        
except Exception as e:
    print(f"Error checking relationships: {e}")

conn.close()
