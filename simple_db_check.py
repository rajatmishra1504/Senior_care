import sqlite3

# Connect to database
conn = sqlite3.connect('instance/saathi.db')
cursor = conn.cursor()

# Check users
print("=== USERS ===")
cursor.execute('SELECT id, username, role_id FROM user LIMIT 10')
users = cursor.fetchall()
for user in users:
    print(f"ID: {user[0]}, Username: {user[1]}, Role ID: {user[2]}")

# Check roles
print("\n=== ROLES ===")
cursor.execute('SELECT id, name FROM role')
roles = cursor.fetchall()
for role in roles:
    print(f"ID: {role[0]}, Name: {role[1]}")

# Check system messages
print("\n=== SYSTEM MESSAGES ===")
cursor.execute('SELECT COUNT(*) FROM message WHERE message_type="system"')
system_count = cursor.fetchone()[0]
print(f"Total system messages: {system_count}")

cursor.execute('SELECT id, receiver_id, content, priority FROM message WHERE message_type="system" LIMIT 5')
messages = cursor.fetchall()
for msg in messages:
    print(f"ID: {msg[0]}, Receiver: {msg[1]}, Content: {msg[2][:50]}..., Priority: {msg[3]}")

# Check senior associations
print("\n=== SENIOR ASSOCIATIONS ===")
cursor.execute('SELECT senior_id, related_id, relation_type FROM senior_association')
associations = cursor.fetchall()
for assoc in associations:
    print(f"Senior ID: {assoc[0]}, Related ID: {assoc[1]}, Type: {assoc[2]}")

conn.close()
