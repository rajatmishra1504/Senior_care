import sqlite3

# Connect to the database
conn = sqlite3.connect('senior_care_network.db')
cursor = conn.cursor()

# Get all table names
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = cursor.fetchall()
print("Available tables:")
for table in tables:
    print(f"  {table[0]}")

# Check if there's a reminder table (different case)
for table in tables:
    if 'reminder' in table[0].lower():
        print(f"\nFound reminder-like table: {table[0]}")
        cursor.execute(f"PRAGMA table_info({table[0]})")
        columns = cursor.fetchall()
        print("Columns:")
        for col in columns:
            print(f"  {col[1]} ({col[2]})")

conn.close()
