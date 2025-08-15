"""Migration script to add ignored activity tracking columns"""
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from backend.config import Config
from backend.models import db, Reminder

def main():
    # Create Flask app
    app = Flask(__name__)
    app.config.from_object(Config)
    
    # Initialize extensions
    db.init_app(app)
    migrate = Migrate(app, db)
    
    with app.app_context():
        db.engine.execute('ALTER TABLE reminder ADD COLUMN ignored BOOLEAN DEFAULT FALSE')
        db.engine.execute('ALTER TABLE reminder ADD COLUMN ignored_by INTEGER REFERENCES user(id)')
        db.engine.execute('ALTER TABLE reminder ADD COLUMN ignored_at TIMESTAMP')
        
        print("Migration completed successfully!")

if __name__ == '__main__':
    main()
