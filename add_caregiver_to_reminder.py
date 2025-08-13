"""
Migration script to add caregiver_id field to Reminder model
This will track which caregiver created each reminder
"""
from backend import create_app
from backend.models import db, Reminder
from sqlalchemy import text

app = create_app()

with app.app_context():
    try:
        # Add caregiver_id column to reminder table
        db.session.execute(text("""
            ALTER TABLE reminder 
            ADD COLUMN caregiver_id INTEGER NULL
        """))
        
        db.session.commit()
        print("✅ Successfully added caregiver_id column to reminder table")
        
    except Exception as e:
        db.session.rollback()
        print(f"❌ Error adding caregiver_id column: {e}")
        print("This column might already exist")
