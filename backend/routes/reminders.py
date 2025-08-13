from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Events, Reminder, User, db

reminders = Blueprint("reminders", __name__, url_prefix="/api/v1/reminders")
from datetime import datetime
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Reminder


@reminders.route("/", methods=["GET"])
@jwt_required()
def get_reminders():
    '''Function to get all reminders for a user'''
    user_id = get_jwt_identity()
    now = datetime.utcnow()
    reminders_q = Reminder.query.filter(
        Reminder.senior_id == user_id,
        Reminder.is_active == True,
        Reminder.time >= now.time(),
        Reminder.is_event == False,
        Reminder.is_appointment == False,
        Reminder.start_date <= now.date(),  
        Reminder.is_done == False
    ).order_by(Reminder.start_date, Reminder.time).all()
    results = []
    for r in reminders_q:
        results.append({
            "id": r.id,
            "title": r.title,
            "message": r.message,
            "time": r.time.strftime("%H:%M"),
            "date": r.start_date.strftime("%Y-%m-%d")
        })
    return jsonify({"upcoming_reminders": results})


@reminders.route("/add", methods=["POST"])
@jwt_required()
def add_reminder():
    '''Function to add a reminder for a user'''
    data = request.json
    event_id = data.get("id")
    event = Events.query.get(event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404

    senior_id = get_jwt_identity()
    if not senior_id:
        return jsonify({"error": "Missing senior ID"}), 400
    existing = Reminder.query.filter_by(senior_id=senior_id,event_id=event_id).first()
    if existing:
            return jsonify({"message": "Reminder already created"}),400



    reminder = Reminder(
        senior_id=senior_id,
        title=f"Event: {event.title}",
        message=event.description,
        time=event.timestamp.time(),
        is_event=True,
        event_id=event.id,
        frequency="once",
        start_date=event.timestamp.date()
    )

    db.session.add(reminder)
    db.session.commit()

    return jsonify({"message": "Reminder for event created", "reminder_id": reminder.id})


@reminders.route("/inactive/<int:reminder_id>", methods=["POST"])
@jwt_required()
def mark_reminder_inactive(reminder_id):
    '''Function to mark a reminder as inactive'''
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(id=reminder_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    reminder.is_active = False
    db.session.commit()
    return jsonify({"message": "Reminder set to inactive."})

@reminders.route("/done/<int:reminder_id>", methods=["POST"])
@jwt_required()
def mark_reminder_done(reminder_id):
    '''Function to mark a reminder as done'''
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(id=reminder_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    reminder.is_done = True
    db.session.commit()
    return jsonify({"message": "Reminder marked as done."})

@reminders.route("/create", methods=["POST"])
@jwt_required()
def create_reminder():
    '''Function to create a custom reminder'''
    user_id = get_jwt_identity()
    data = request.json
    
    try:
        # Validate required fields
        if not data.get('title') or not data.get('time'):
            return jsonify({"error": "Title and time are required"}), 400
        
        # Parse time string to time object
        time_str = data.get('time')
        try:
            from datetime import datetime
            time_obj = datetime.strptime(time_str, '%H:%M').time()
        except ValueError:
            return jsonify({"error": "Invalid time format. Use HH:MM"}), 400
        
        # Parse start date if provided
        start_date = datetime.now().date()
        if data.get('start_date'):
            try:
                start_date = datetime.strptime(data.get('start_date'), '%Y-%m-%d').date()
            except ValueError:
                return jsonify({"error": "Invalid date format. Use YYYY-MM-DD"}), 400
        
        reminder = Reminder(
            senior_id=user_id,
            title=data.get('title'),
            message=data.get('message', ''),
            time=time_obj,
            frequency=data.get('frequency', 'daily'),
            start_date=start_date,
            is_event=False,
            is_appointment=False
        )
        
        db.session.add(reminder)
        db.session.commit()
        
        return jsonify({
            "message": "Reminder created successfully",
            "reminder": {
                "id": reminder.id,
                "title": reminder.title,
                "message": reminder.message,
                "time": reminder.time.strftime("%H:%M"),
                "frequency": reminder.frequency,
                "start_date": reminder.start_date.strftime("%Y-%m-%d")
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

@reminders.route("/all", methods=["GET"])
@jwt_required()
def get_all_reminders():
    '''Function to get all reminders (including completed ones) for a user'''
    user_id = get_jwt_identity()
    reminders_q = Reminder.query.filter(
        Reminder.senior_id == user_id,
        Reminder.is_active == True
    ).order_by(Reminder.start_date, Reminder.time).all()
    
    results = []
    for r in reminders_q:
        # Get caregiver info if reminder was created by a caregiver
        caregiver_info = None
        if r.caregiver_id:
            caregiver_user = User.query.get(r.caregiver_id)
            if caregiver_user:
                caregiver_info = {
                    "id": caregiver_user.id,
                    "username": caregiver_user.username,
                    "profile_pic": caregiver_user.profile_pic
                }
        
        results.append({
            "id": r.id,
            "title": r.title,
            "message": r.message,
            "time": r.time.strftime("%H:%M"),
            "date": r.start_date.strftime("%Y-%m-%d"),
            "frequency": r.frequency,
            "is_done": r.is_done,
            "is_event": r.is_event,
            "is_appointment": r.is_appointment,
            "missed_count": r.missed_count,
            "created_by_caregiver": caregiver_info
        })
    return jsonify({"reminders": results})

@reminders.route("/delete/<int:reminder_id>", methods=["DELETE"])
@jwt_required()
def delete_reminder(reminder_id):
    '''Function to delete a reminder'''
    user_id = get_jwt_identity()
    
    # First check if the reminder exists
    reminder = Reminder.query.get(reminder_id)
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    
    # Check authorization: user can delete if they are:
    # 1. The senior who owns the reminder
    # 2. The caregiver who created the reminder  
    # 3. A caregiver associated with the senior
    # 4. A family member associated with the senior
    authorized = False
    
    if reminder.senior_id == user_id:
        # User is the senior who owns the reminder
        authorized = True
    elif reminder.caregiver_id == user_id:
        # User is the caregiver who created the reminder
        authorized = True
    else:
        # Check if user is associated with this senior (caregiver or family)
        try:
            from sqlalchemy import text
            
            # Query to check if current user is associated with the senior
            association_query = text("""
                SELECT 1 FROM senior_association 
                WHERE senior_id = :senior_id AND related_id = :user_id 
                AND relation_type IN ('caregiver', 'family')
            """)
            
            result = db.session.execute(association_query, {
                'senior_id': reminder.senior_id,
                'user_id': user_id
            }).fetchone()
            
            if result:
                authorized = True
        except Exception as e:
            print(f"Error checking association: {e}")
            # Fallback: if there's an error, deny access
            authorized = False
    
    if not authorized:
        return jsonify({"error": "Unauthorized to delete this reminder"}), 403
    
    # Only allow deletion of custom reminders (not event/appointment based)
    if reminder.is_event or reminder.is_appointment:
        return jsonify({"error": "Cannot delete event or appointment reminders"}), 403
    
    try:
        db.session.delete(reminder)
        db.session.commit()
        return jsonify({"message": "Reminder deleted successfully"})
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Failed to delete reminder: {str(e)}"}), 500

@reminders.route("/create-for-senior", methods=["POST"])
@jwt_required()
def create_reminder_for_senior():
    '''Function for caregivers to create a reminder for a senior'''
    caregiver_id = get_jwt_identity()
    data = request.json
    
    try:
        # Check if the user is a caregiver
        from backend.models import User
        caregiver = User.query.get(caregiver_id)
        if not caregiver or not caregiver.role or caregiver.role.name.lower() != 'caregiver':
            return jsonify({"error": "Only caregivers can create reminders for seniors"}), 403
        
        # Validate required fields
        senior_id = data.get('senior_id')
        if not senior_id:
            return jsonify({"error": "Senior ID is required"}), 400
        
        # Verify the caregiver has access to this senior
        from backend.models import senior_association
        from sqlalchemy import and_
        
        relationship = db.session.query(senior_association).filter(
            and_(
                senior_association.c.senior_id == senior_id,
                senior_association.c.related_id == caregiver_id,
                senior_association.c.relation_type == 'caregiver'
            )
        ).first()
        
        if not relationship:
            return jsonify({"error": "You don't have permission to create reminders for this senior"}), 403
        
        # Validate other required fields
        if not data.get('title') or not data.get('time'):
            return jsonify({"error": "Title and time are required"}), 400
        
        # Parse time string to time object
        time_str = data.get('time')
        try:
            from datetime import datetime
            time_obj = datetime.strptime(time_str, '%H:%M').time()
        except ValueError:
            return jsonify({"error": "Invalid time format. Use HH:MM"}), 400
        
        # Parse start date if provided
        start_date = datetime.now().date()
        if data.get('start_date'):
            try:
                start_date = datetime.strptime(data.get('start_date'), '%Y-%m-%d').date()
            except ValueError:
                return jsonify({"error": "Invalid date format. Use YYYY-MM-DD"}), 400
        
        reminder = Reminder(
            senior_id=senior_id,
            caregiver_id=caregiver_id,  # Track who created this reminder
            title=data.get('title'),
            message=data.get('message', ''),
            time=time_obj,
            frequency=data.get('frequency', 'daily'),
            start_date=start_date,
            is_event=False,
            is_appointment=False
        )
        
        db.session.add(reminder)
        db.session.commit()
        
        return jsonify({
            "message": "Reminder created successfully for senior",
            "reminder": {
                "id": reminder.id,
                "title": reminder.title,
                "message": reminder.message,
                "time": reminder.time.strftime("%H:%M"),
                "frequency": reminder.frequency,
                "start_date": reminder.start_date.strftime("%Y-%m-%d"),
                "senior_id": reminder.senior_id
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

@reminders.route("/senior/<int:senior_id>", methods=["GET"])
@jwt_required()
def get_senior_reminders(senior_id):
    '''Function for caregivers to get reminders for a specific senior'''
    caregiver_id = get_jwt_identity()
    
    try:
        # Check if the user is a caregiver and has relationship with the senior
        from backend.models import User, senior_association
        from sqlalchemy import and_
        caregiver = User.query.get(caregiver_id)
        if not caregiver or not caregiver.role or caregiver.role.name.lower() != 'caregiver':
            return jsonify({"error": "Only caregivers can view senior reminders"}), 403
        
        # Check relationship using senior_association table
        relationship = db.session.query(senior_association).filter(
            and_(
                senior_association.c.senior_id == senior_id,
                senior_association.c.related_id == caregiver_id,
                senior_association.c.relation_type == 'caregiver'
            )
        ).first()
        
        if not relationship:
            return jsonify({"error": "You don't have permission to view reminders for this senior"}), 403
        
        # Get reminders for the senior
        reminders_q = Reminder.query.filter(
            Reminder.senior_id == senior_id,
            Reminder.is_active == True
        ).order_by(Reminder.start_date, Reminder.time).all()
        
        results = []
        for r in reminders_q:
            # Get caregiver info if reminder was created by a caregiver
            caregiver_info = None
            if r.caregiver_id:
                caregiver_user = User.query.get(r.caregiver_id)
                if caregiver_user:
                    caregiver_info = {
                        "id": caregiver_user.id,
                        "username": caregiver_user.username,
                        "profile_pic": caregiver_user.profile_pic
                    }
            
            results.append({
                "id": r.id,
                "title": r.title,
                "message": r.message,
                "time": r.time.strftime("%H:%M"),
                "date": r.start_date.strftime("%Y-%m-%d"),
                "frequency": r.frequency,
                "is_done": r.is_done,
                "is_event": r.is_event,
                "is_appointment": r.is_appointment,
                "missed_count": r.missed_count,
                "created_by_caregiver": caregiver_info
            })
        
        return jsonify({"reminders": results})
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@reminders.route("/process-daily", methods=["POST"])
@jwt_required()
def process_daily_reminders():
    '''Process daily reminders - reset completed daily reminders for new day'''
    try:
        from datetime import datetime, timedelta
        from sqlalchemy import text, and_
        
        current_date = datetime.now().date()
        yesterday = current_date - timedelta(days=1)
        
        # Reset daily reminders that were completed yesterday
        # This simulates the auto-reset when date changes
        reset_query = text("""
            UPDATE reminder 
            SET is_done = 0, last_triggered = NULL
            WHERE frequency = 'daily' 
            AND is_active = 1 
            AND is_done = 1
            AND DATE(last_triggered) < :current_date
        """)
        
        result = db.session.execute(reset_query, {"current_date": current_date})
        reset_count = result.rowcount
        db.session.commit()
        
        return jsonify({
            "message": f"Daily processing completed. Reset {reset_count} daily reminders for new day.",
            "reset_count": reset_count,
            "processed_date": current_date.strftime("%Y-%m-%d")
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500


@reminders.route("/test-daily-reset", methods=["POST"]) 
@jwt_required()
def test_daily_reset():
    '''Test endpoint to simulate daily reset for demonstration'''
    try:
        from datetime import datetime
        from sqlalchemy import text
        
        # Get the reminder ID from request
        data = request.get_json()
        reminder_id = data.get('reminder_id')
        
        if not reminder_id:
            return jsonify({"error": "reminder_id is required"}), 400
        
        # Simulate the daily reset for a specific reminder
        reset_query = text("""
            UPDATE reminder 
            SET is_done = 0, last_triggered = NULL
            WHERE id = :reminder_id 
            AND frequency = 'daily' 
            AND is_active = 1
        """)
        
        result = db.session.execute(reset_query, {"reminder_id": reminder_id})
        db.session.commit()
        
        if result.rowcount > 0:
            # Get the updated reminder
            reminder = Reminder.query.get(reminder_id)
            return jsonify({
                "message": "Daily reminder reset successfully",
                "reminder": {
                    "id": reminder.id,
                    "title": reminder.title,
                    "is_done": reminder.is_done,
                    "last_triggered": reminder.last_triggered,
                    "status": "reset for new day"
                }
            }), 200
        else:
            return jsonify({"error": "No reminder found or not eligible for daily reset"}), 404
            
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500
