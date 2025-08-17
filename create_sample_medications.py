#!/usr/bin/env python3
"""
Script to create sample medications for testing the enhanced medication feature
"""

import sys
import os

# Add the current directory to the Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from backend import create_app
from backend.models import db, User, MedicineManager, Role, senior_association

def create_sample_medications():
    app = create_app()
    
    with app.app_context():
        # Find a senior user to add medications to
        senior_role = Role.query.filter_by(name='senior').first()
        if not senior_role:
            print("No senior role found. Please run the database setup first.")
            return
            
        seniors = User.query.filter_by(role_id=senior_role.id).all()
        if not seniors:
            print("No senior users found. Please create a senior user first.")
            return
            
        # Find a caregiver to prescribe medications
        caregiver_role = Role.query.filter_by(name='caregiver').first()
        if not caregiver_role:
            print("No caregiver role found. Please run the database setup first.")
            return
            
        caregivers = User.query.filter_by(role_id=caregiver_role.id).all()
        if not caregivers:
            print("No caregiver users found. Please create a caregiver user first.")
            return
            
        # Use the first senior and caregiver
        senior = seniors[0]
        caregiver = caregivers[0]
        
        print(f"Adding medications for senior: {senior.username}")
        print(f"Prescribed by caregiver: {caregiver.username}")
        
        # Sample medications with diverse purposes and descriptions
        sample_medications = [
            {
                "name": "Lisinopril",
                "description": "10mg tablet, once daily in the morning with water",
                "no_of_days": 30,
                "purpose": "Blood pressure control",
                "image": "/static/medicine-placeholder.png"
            },
            {
                "name": "Metformin",
                "description": "500mg tablet, twice daily with meals",
                "no_of_days": 90,
                "purpose": "Diabetes management",
                "image": "/static/medicine-placeholder.png"
            },
            {
                "name": "Vitamin D3",
                "description": "1000 IU capsule, once daily in the morning",
                "no_of_days": 60,
                "purpose": "Vitamin supplement",
                "image": "/static/medicine-placeholder.png"
            },
            {
                "name": "Aspirin",
                "description": "81mg tablet, once daily in the evening with food",
                "no_of_days": 180,
                "purpose": "Heart health",
                "image": "/static/medicine-placeholder.png"
            },
            {
                "name": "Ibuprofen",
                "description": "400mg tablet, as needed for pain, maximum 3 times daily",
                "no_of_days": 7,
                "purpose": "Pain relief",
                "image": "/static/medicine-placeholder.png"
            },
            {
                "name": "Calcium Carbonate",
                "description": "500mg tablet, twice daily with meals",
                "no_of_days": 90,
                "purpose": "Bone health supplement",
                "image": "/static/medicine-placeholder.png"
            },
            {
                "name": "Amlodipine",
                "description": "5mg tablet, once daily in the morning",
                "no_of_days": 2,  # Ending soon to test warning status
                "purpose": "Blood pressure control",
                "image": "/static/medicine-placeholder.png"
            },
            {
                "name": "Simvastatin",
                "description": "20mg tablet, once daily at bedtime",
                "no_of_days": 30,
                "purpose": "Cholesterol management",
                "image": "/static/medicine-placeholder.png"
            }
        ]
        
        # Clear existing medications for this senior to avoid duplicates
        existing_meds = MedicineManager.query.filter_by(senior_id=senior.id).all()
        for med in existing_meds:
            db.session.delete(med)
        
        # Add new sample medications
        for med_data in sample_medications:
            medication = MedicineManager(
                senior_id=senior.id,
                caregiver_id=caregiver.id,
                name=med_data["name"],
                description=med_data["description"],
                no_of_days=med_data["no_of_days"],
                purpose=med_data["purpose"],
                image=med_data["image"]
            )
            db.session.add(medication)
            print(f"Added medication: {medication.name}")
        
        # Commit changes
        db.session.commit()
        print(f"\nSuccessfully created {len(sample_medications)} sample medications!")
        print(f"Senior user: {senior.username} (ID: {senior.id})")
        print(f"Caregiver user: {caregiver.username} (ID: {caregiver.id})")
        
        # Ensure the senior-caregiver relationship exists
        existing_relation = db.session.query(senior_association).filter_by(
            senior_id=senior.id, 
            caregiver_id=caregiver.id
        ).first()
        
        if not existing_relation:
            # Add the relationship
            stmt = senior_association.insert().values(
                senior_id=senior.id,
                caregiver_id=caregiver.id
            )
            db.session.execute(stmt)
            db.session.commit()
            print(f"Created relationship between {senior.username} and {caregiver.username}")
        else:
            print(f"Relationship already exists between {senior.username} and {caregiver.username}")

if __name__ == "__main__":
    create_sample_medications()
