from backend.models import db, Reminder
from backend.config import Config
from flask import Flask
from sqlalchemy import create_engine
from sqlalchemy.schema import CreateTable

def migrate():
    """Add ignored activity tracking columns to the Reminder table"""
    print("Starting migration: Adding ignored activity tracking...")
    
    # Create Flask app context
    app = Flask(__name__)
    app.config.from_object(Config)
    db.init_app(app)
    
    with app.app_context():
        try:
            # Add ignored column
            db.session.execute('ALTER TABLE reminder ADD COLUMN ignored BOOLEAN DEFAULT FALSE')
            
            # Add ignored_by column
            db.session.execute('ALTER TABLE reminder ADD COLUMN ignored_by INTEGER REFERENCES user(id)')
            
            # Add ignored_at column
            db.session.execute('ALTER TABLE reminder ADD COLUMN ignored_at TIMESTAMP')
            
            db.session.commit()
            print("Migration completed successfully!")
            
        except Exception as e:
            db.session.rollback()
            print(f"Migration failed: {str(e)}")
            return False
    
    return True

if __name__ == "__main__":
    migrate()
