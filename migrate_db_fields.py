import sqlite3
import os

def check_and_update_database():
    db_path = os.path.join('instance', 'saathi.db')
    
    if not os.path.exists(db_path):
        print("Database file not found!")
        return False
    
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Check current table structure
        cursor.execute("PRAGMA table_info(user)")
        columns = cursor.fetchall()
        
        print("Current User table columns:")
        existing_columns = []
        for col in columns:
            print(f"  {col[1]} ({col[2]})")
            existing_columns.append(col[1])
        
        # Check which fields need to be added
        fields_to_add = []
        if 'date_of_birth' not in existing_columns:
            fields_to_add.append(('date_of_birth', 'DATE'))
        if 'city' not in existing_columns:
            fields_to_add.append(('city', 'VARCHAR(100)'))
        if 'state' not in existing_columns:
            fields_to_add.append(('state', 'VARCHAR(100)'))
        if 'country' not in existing_columns:
            fields_to_add.append(('country', 'VARCHAR(100)'))
        
        if not fields_to_add:
            print("\nAll fields already exist!")
            conn.close()
            return True
        
        print(f"\nFields to add: {[field[0] for field in fields_to_add]}")
        
        # Add new columns
        for field_name, field_type in fields_to_add:
            print(f"Adding {field_name} column...")
            cursor.execute(f"ALTER TABLE user ADD COLUMN {field_name} {field_type}")
        
        conn.commit()
        
        # Verify changes
        cursor.execute("PRAGMA table_info(user)")
        updated_columns = cursor.fetchall()
        
        print("\nUpdated User table columns:")
        for col in updated_columns:
            status = "NEW" if col[1] in [field[0] for field in fields_to_add] else "   "
            print(f"  {status} {col[1]} ({col[2]})")
        
        conn.close()
        print(f"\nSuccessfully added {len(fields_to_add)} new fields!")
        return True
        
    except Exception as e:
        print(f"Error: {str(e)}")
        if 'conn' in locals():
            conn.rollback()
            conn.close()
        return False

if __name__ == "__main__":
    print("Checking and updating database structure...")
    print("=" * 50)
    success = check_and_update_database()
    print("=" * 50)
    if success:
        print("Migration completed successfully!")
    else:
        print("Migration failed!")
