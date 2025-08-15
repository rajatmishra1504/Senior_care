from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, Reminder, Message, senior_association
from datetime import datetime, timedelta, date
from sqlalchemy import and_
from datetime import datetime, timedelta, timezone

caregiver_alerts = Blueprint('caregiver_alerts', __name__)

@caregiver_alerts.route('/api/v1/alerts/caregiver/missed', methods=['GET'])
@jwt_required()
def get_missed_activities():
    try:
        print("Starting get_missed_activities")  # Debug log
        
        # Get user ID from token
        user_id = get_jwt_identity()
        if not user_id:
            print("No user_id found in token")
            return jsonify({'error': 'No user ID found'}), 401
        print(f"User ID: {user_id}")  # Debug log
        
        # Get user object
        user = User.query.get(user_id)
        if not user:
            print(f"No user found for ID {user_id}")
            return jsonify({'error': 'User not found'}), 404
        print(f"User found: {user.username}")  # Debug log
        
        # Check user role
        if not user.role:
            print(f"User {user_id} has no role")
            return jsonify({'error': 'User has no role'}), 403
        print(f"User role: {user.role.name}")  # Debug log
        
        if user.role.name != 'caregiver':
            print(f"User {user_id} is not a caregiver (role: {user.role.name})")
            return jsonify({'error': 'Only caregivers can access this endpoint'}), 403

        # Get seniors associated with this caregiver
        print("Fetching seniors...")  # Debug log
        seniors_query = User.query.join(
            senior_association,
            and_(
                senior_association.c.senior_id == User.id,
                senior_association.c.related_id == user_id,
                senior_association.c.relation_type == 'caregiver'
            )
        )
        print(f"SQL Query: {seniors_query}")  # Debug log
        
        seniors = seniors_query.all()
        if not seniors:
            print(f"No seniors found for caregiver {user_id}")
            return jsonify({'message': 'No seniors found for this caregiver', 'activities': []}), 200
        print(f"Found {len(seniors)} seniors")  # Debug log

        missed_activities = []
        now = datetime.utcnow()
        yesterday = now - timedelta(days=1)
        print(f"Checking for activities between {yesterday} and {now}")  # Debug log

        for senior in seniors:
            # Get current date for comparison
            today = now.date()
            print(f"Processing senior: {senior.username}")  # Debug log

            try:
                # Get missed reminders within last 24 hours that are not completed
                missed_reminders = Reminder.query.filter(
                    and_(
                        Reminder.senior_id == senior.id,
                        Reminder.is_done == False,
                        Reminder.is_active == True,
                        Reminder.start_date <= today
                    )
                ).all()
                print(f"Found {len(missed_reminders)} potential reminders")  # Debug log
                
                # Filter reminders based on time
                filtered_reminders = []
                current_time = now.time()
                yesterday_time = yesterday.time()

                for reminder in missed_reminders:
                    try:
                        # For same day reminders
                        if reminder.start_date == today and reminder.time < current_time:
                            filtered_reminders.append(reminder)
                        # For yesterday's reminders
                        elif reminder.start_date == yesterday.date() and reminder.time > yesterday_time:
                            filtered_reminders.append(reminder)
                    except Exception as e:
                        print(f"Error processing reminder {reminder.id}: {str(e)}")
                        continue

                missed_reminders = filtered_reminders
                print(f"After filtering: {len(missed_reminders)} reminders")  # Debug log

            except Exception as e:
                print(f"Error processing reminders for senior {senior.username}: {str(e)}")
                continue

            for reminder in missed_reminders:
                try:
                    # Format the datetime for the response
                    scheduled_time = datetime.combine(reminder.start_date, reminder.time)
                    scheduled_time = scheduled_time.replace(tzinfo=timezone.utc)
                    
                    # Get the activity type
                    activity_type = 'reminder'
                    if reminder.is_event:
                        activity_type = 'event'
                    elif reminder.is_appointment:
                        activity_type = 'appointment'
                    
                    # Build the activity object with safe fallbacks
                    activity = {
                        'id': reminder.id,
                        'type': activity_type,
                        'title': reminder.title or 'Untitled',
                        'description': reminder.message or '',
                        'scheduled_time': scheduled_time.isoformat(),
                        'senior_id': senior.id,
                        'senior_name': senior.username,
                        'is_event': bool(reminder.is_event),
                        'is_appointment': bool(reminder.is_appointment),
                        'missed_count': reminder.missed_count or 0,
                        'frequency': reminder.frequency or 'daily'
                    }
                    
                    if reminder.event_id:
                        activity['event_id'] = reminder.event_id
                    if reminder.appointment_id:
                        activity['appointment_id'] = reminder.appointment_id
                    
                    missed_activities.append(activity)
                    print(f"Added {activity_type}: {activity['title']} for {activity['senior_name']}")  # Debug log
                except Exception as e:
                    print(f"Error processing reminder {reminder.id} into activity: {str(e)}")
                    print(f"Reminder data: {vars(reminder)}")  # Print reminder object data
                    continue

        return jsonify(missed_activities)

    except Exception as e:
        import traceback
        import sys
        exc_type, exc_value, exc_traceback = sys.exc_info()
        
        print(f"Error in get_missed_activities: {str(e)}")
        print(f"Exception type: {exc_type.__name__}")
        print("Exception details:")
        traceback_str = ''.join(traceback.format_exception(exc_type, exc_value, exc_traceback))
        print(traceback_str)
        
        error_msg = str(e)
        error_response = {
            'error': 'An unexpected error occurred',
            'details': error_msg,
            'trace': traceback_str,
            'type': exc_type.__name__
        }
        
        if 'no such table' in error_msg.lower():
            error_response['error'] = 'Database table not found'
            error_response['suggestion'] = 'The system might be in an inconsistent state. Try running database migrations.'
        elif 'operational error' in error_msg.lower():
            error_response['error'] = 'Database operation failed'
            error_response['suggestion'] = 'Please try again later. If the problem persists, contact support.'
        elif 'attribute error' in error_msg.lower():
            error_response['error'] = 'Invalid data structure'
            error_response['suggestion'] = 'There might be a mismatch between the database schema and the application code.'
        
        return jsonify(error_response), 500
