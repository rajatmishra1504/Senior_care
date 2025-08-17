#!/usr/bin/env python3
"""
Quick check to see what medications were created
"""

import sys
import os

# Add the current directory to the Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from backend import create_app
from backend.models import db, User, MedicineManager, Role

def check_medications():
    app = create_app()
    
    with app.app_context():
        # Get all medications
        medications = MedicineManager.query.all()
        
        print(f"Total medications in database: {len(medications)}")
        print("\nMedications:")
        for med in medications:
            print(f"- {med.name} ({med.purpose}) - {med.no_of_days} days")
            print(f"  Senior ID: {med.senior_id}, Caregiver ID: {med.caregiver_id}")
            print(f"  Description: {med.description}")
            print()

if __name__ == "__main__":
    check_medications()
