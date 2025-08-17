"""
Migration to add last_notified_date field to Reminder model
to prevent duplicate missed activity alerts for the same day
"""

from backend.models import db, Reminder
from datetime import date

def migrate_last_notified_date():
    """Add last_notified_date column to Reminder table"""
    try:
        # Check if column already exists
        from sqlalchemy import inspect
        inspector = inspect(db.engine)
        columns = [column['name'] for column in inspector.get_columns('reminder')]
        
        if 'last_notified_date' not in columns:
            # Add the new column
            db.engine.execute('ALTER TABLE reminder ADD COLUMN last_notified_date DATE')
            print("✅ Added last_notified_date column to reminder table")
        else:
            print("ℹ️ last_notified_date column already exists")
            
        db.session.commit()
        return True
        
    except Exception as e:
        print(f"❌ Error adding last_notified_date column: {e}")
        db.session.rollback()
        return False

if __name__ == "__main__":
    migrate_last_notified_date()
