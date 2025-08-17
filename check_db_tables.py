#!/usr/bin/env python3

import sqlite3

def main():
    conn = sqlite3.connect('saathi.db')
    cursor = conn.cursor()
    
    # Get all tables
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
    tables = cursor.fetchall()
    print('Available tables:')
    for table in tables:
        print(f'  {table[0]}')
    
    # Check if reminder table exists and show its structure
    if any('reminder' in table[0].lower() for table in tables):
        for table in tables:
            if 'reminder' in table[0].lower():
                print(f'\n=== Structure of {table[0]} ===')
                cursor.execute(f"PRAGMA table_info({table[0]})")
                columns = cursor.fetchall()
                for col in columns:
                    print(f'  {col[1]} ({col[2]})')
                
                # Show some sample data
                print(f'\n=== Sample data from {table[0]} ===')
                cursor.execute(f"SELECT * FROM {table[0]} LIMIT 5")
                rows = cursor.fetchall()
                for row in rows:
                    print(f'  {row}')
    
    conn.close()

if __name__ == "__main__":
    main()
