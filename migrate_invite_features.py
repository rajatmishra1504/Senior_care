"""
Database migration script to add support for enhanced invitation features.
This script adds the new columns to the RelationshipInvitation table and 
senior_association table to support specific relationships and custom messages.
"""

from backend.models import db
from sqlalchemy import text

def migrate_database():
    """Add new columns for enhanced invitation features"""
    
    # Add columns to relationship_invitation table
    try:
        # Add specific_relation column
        db.session.execute(text(
            "ALTER TABLE relationship_invitation ADD COLUMN specific_relation VARCHAR(50)"
        ))
        print("Added specific_relation column to relationship_invitation table")
        
        # Add custom_message column
        db.session.execute(text(
            "ALTER TABLE relationship_invitation ADD COLUMN custom_message TEXT"
        ))
        print("Added custom_message column to relationship_invitation table")
        
    except Exception as e:
        print(f"Note: Columns might already exist in relationship_invitation table: {e}")

    # Add column to senior_association table
    try:
        # Add specific_relation column to association table
        db.session.execute(text(
            "ALTER TABLE senior_association ADD COLUMN specific_relation VARCHAR(50)"
        ))
        print("Added specific_relation column to senior_association table")
        
    except Exception as e:
        print(f"Note: Column might already exist in senior_association table: {e}")
    
    # Commit the changes
    try:
        db.session.commit()
        print("Database migration completed successfully!")
    except Exception as e:
        db.session.rollback()
        print(f"Error during migration: {e}")

if __name__ == "__main__":
    # This would be run from a Flask app context
    print("Database migration script created. Run this within Flask app context.")
