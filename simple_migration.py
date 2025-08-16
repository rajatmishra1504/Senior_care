import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from backend.models import db, User
from app import app

def run_migration():
    with app.app_context():
        try:
            # Check if migration is needed
            inspector = db.inspect(db.engine)
            columns = [col['name'] for col in inspector.get_columns('user')]
            
            fields_to_add = []
            if 'date_of_birth' not in columns:
                fields_to_add.append('date_of_birth')
            if 'city' not in columns:
                fields_to_add.append('city')
            if 'state' not in columns:
                fields_to_add.append('state')
            if 'country' not in columns:
                fields_to_add.append('country')
            
            if not fields_to_add:
                print("All personal information fields already exist!")
                return True
            
            print(f"Adding fields: {', '.join(fields_to_add)}")
            
            # Add columns one by one
            if 'date_of_birth' in fields_to_add:
                print("Adding date_of_birth column...")
                db.engine.execute('ALTER TABLE user ADD COLUMN date_of_birth DATE')
                
            if 'city' in fields_to_add:
                print("Adding city column...")
                db.engine.execute('ALTER TABLE user ADD COLUMN city VARCHAR(100)')
                
            if 'state' in fields_to_add:
                print("Adding state column...")
                db.engine.execute('ALTER TABLE user ADD COLUMN state VARCHAR(100)')
                
            if 'country' in fields_to_add:
                print("Adding country column...")
                db.engine.execute('ALTER TABLE user ADD COLUMN country VARCHAR(100)')
            
            print(f"Successfully added {len(fields_to_add)} new fields!")
            return True
            
        except Exception as e:
            print(f"Migration failed: {str(e)}")
            return False

if __name__ == "__main__":
    print("Running migration...")
    success = run_migration()
    if success:
        print("Migration completed successfully!")
    else:
        print("Migration failed!")
