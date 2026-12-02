from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime, timedelta
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Events, Reminder, User, db, Message, senior_association
from sqlalchemy import and_
from backend.services.access import can_contact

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
    
    # Reset daily reminders for this senior
    reset_daily_reminders(user_id)
    
    # Reminder times are stored in local time (like the rest of the app)
    now = datetime.now()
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
            "date": r.start_date.strftime("%Y-%m-%d"),
            "status": r.status if hasattr(r, 'status') else None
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
    try:
        from backend.ai.health_risk import log_reminder_done
        log_reminder_done(reminder)
    except Exception as exc:  # history logging must never block marking done
        print(f"[health-risk] could not log reminder done: {exc}")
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
            grace_period_minutes=data.get('grace_period_minutes', 30),  # Default 30 minutes
            created_by=user_id,  # Senior created their own reminder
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
        # Get creator information
        creator_info = None
        if r.created_by:
            creator = User.query.get(r.created_by)
            if creator:
                if creator.role.name == 'caregiver':
                    creator_info = {
                        "name": creator.username,
                        "type": "caregiver"
                    }
                elif creator.id == user_id:
                    creator_info = {
                        "name": "You",
                        "type": "self"
                    }
                else:
                    creator_info = {
                        "name": creator.username,
                        "type": "other"
                    }
        else:
            creator_info = {
                "name": "You",
                "type": "self"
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
            "grace_period_minutes": r.grace_period_minutes,
            "grace_period_notified": r.grace_period_notified,
            "creator": creator_info
        })
    return jsonify({"reminders": results})

@reminders.route("/delete/<int:reminder_id>", methods=["DELETE"])
@jwt_required()
def delete_reminder(reminder_id):
    '''Function to delete a reminder'''
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(id=reminder_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    
    # Only allow deletion of custom reminders (not event/appointment based)
    if reminder.is_event or reminder.is_appointment:
        return jsonify({"error": "Cannot delete event or appointment reminders"}), 403
    
    db.session.delete(reminder)
    db.session.commit()
    return jsonify({"message": "Reminder deleted successfully"})

@reminders.route("/delete-for-senior/<int:reminder_id>", methods=["DELETE"])
@jwt_required()
def delete_reminder_for_senior(reminder_id):
    '''Function for caregiver to delete a reminder for a senior'''
    caregiver_id = get_jwt_identity()
    
    # Get the reminder first
    reminder = Reminder.query.get(reminder_id)
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    
    # Verify the caregiver has access to this senior
    from backend.models import senior_association
    relationship = db.session.query(senior_association).filter_by(
        senior_id=reminder.senior_id,
        related_id=caregiver_id,
        relation_type='caregiver'
    ).first()
    
    if not relationship:
        return jsonify({"error": "You don't have permission to delete reminders for this senior"}), 403
    
    # Only allow deletion of custom reminders (not event/appointment based)
    if reminder.is_event or reminder.is_appointment:
        return jsonify({"error": "Cannot delete event or appointment reminders"}), 403
    
    db.session.delete(reminder)
    db.session.commit()
    return jsonify({"message": "Reminder deleted successfully"})

@reminders.route("/create-for-senior", methods=["POST"])
@jwt_required()
def create_reminder_for_senior():
    '''Function for caregiver to create a reminder for a senior'''
    caregiver_id = get_jwt_identity()
    data = request.json
    
    try:
        # Validate required fields
        if not data.get('title') or not data.get('time') or not data.get('senior_id'):
            return jsonify({"error": "Title, time, and senior_id are required"}), 400
        
        # Verify the caregiver has access to this senior
        from backend.models import senior_association
        relationship = db.session.query(senior_association).filter_by(
            senior_id=data.get('senior_id'),
            related_id=caregiver_id,
            relation_type='caregiver'
        ).first()
        
        if not relationship:
            return jsonify({"error": "You don't have permission to create reminders for this senior"}), 403
        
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
            senior_id=data.get('senior_id'),
            title=data.get('title'),
            message=data.get('message', ''),
            time=time_obj,
            frequency=data.get('frequency', 'daily'),
            start_date=start_date,
            grace_period_minutes=data.get('grace_period_minutes', 30),  # Default 30 minutes
            created_by=caregiver_id,  # Caregiver created this reminder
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
    '''Function for caregiver to get all reminders for a specific senior'''
    caregiver_id = get_jwt_identity()
    
    # Verify the caregiver has access to this senior
    from backend.models import senior_association
    relationship = db.session.query(senior_association).filter_by(
        senior_id=senior_id,
        related_id=caregiver_id,
        relation_type='caregiver'
    ).first()
    
    if not relationship:
        return jsonify({"error": "You don't have permission to view reminders for this senior"}), 403
    
    # Reset daily reminders for new day
    reset_daily_reminders(senior_id)
    
    reminders_q = Reminder.query.filter(
        Reminder.senior_id == senior_id,
        Reminder.is_active == True
    ).order_by(Reminder.start_date, Reminder.time).all()
    
    now = datetime.now()
    today = now.date()
    now_time = now.time()
    results = []
    for r in reminders_q:
        # For daily reminders, only check today's status
        if r.frequency == 'daily':
            reminder_datetime = datetime.combine(today, r.time)
            grace_deadline = reminder_datetime + timedelta(minutes=r.grace_period_minutes or 30)
            
            # A reminder is missed only if:
            # 1. It's not done AND
            # 2. Today is on or after the start date AND
            # 3. Current time is past the grace deadline AND
            # 4. It's not an event/appointment AND
            # 5. The reminder is scheduled for today
            is_missed = (
                not r.is_done and 
                today >= r.start_date and 
                now > grace_deadline and 
                not r.is_event and 
                not r.is_appointment and
                today == r.start_date  # For daily reminders, only check if it should happen today
            )
            
            is_in_grace_period = (
                not r.is_done and 
                today >= r.start_date and 
                now > reminder_datetime and 
                now <= grace_deadline and 
                not r.is_event and 
                not r.is_appointment and
                today == r.start_date
            )
        else:
            # For non-daily reminders, use original logic
            reminder_datetime = datetime.combine(r.start_date, r.time)
            grace_deadline = reminder_datetime + timedelta(minutes=r.grace_period_minutes or 30)
            is_missed = (not r.is_done) and (today >= r.start_date) and (now > grace_deadline) and (not r.is_event) and (not r.is_appointment)
            is_in_grace_period = (not r.is_done) and (today >= r.start_date) and (now > reminder_datetime) and (now <= grace_deadline) and (not r.is_event) and (not r.is_appointment)
            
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
            "is_missed": is_missed,
            "is_in_grace_period": is_in_grace_period,
            "status": r.status if hasattr(r, 'status') else None
        })
    return jsonify({"reminders": results})

@reminders.route("/check-missed", methods=["POST"])
@jwt_required()
def check_missed_reminders():
    '''Function to check and update missed reminders, notify caregivers (prevents duplicates)'''
    user_id = get_jwt_identity()
    now = datetime.now()
    today = now.date()
    
    # Get today's reminders that are not done and not ignored
    reminders = Reminder.query.filter(
        Reminder.senior_id == user_id,
        Reminder.is_active == True,
        Reminder.is_done == False,
        Reminder.start_date <= today,
        Reminder.ignored == False  # Don't check ignored activities
    ).all()
    
    missed_reminders = []
    
    for reminder in reminders:
        # Check if this is scheduled for today
        if not is_reminder_for_date(reminder, today):
            continue
            
        # Calculate deadline with grace period
        reminder_datetime = datetime.combine(today, reminder.time)
        grace_deadline = reminder_datetime + timedelta(minutes=reminder.grace_period_minutes)
        
        # CRITICAL FIX: Check if grace period has expired AND we haven't already notified
        # AND there isn't already an alert for this specific reminder today
        if now > grace_deadline and not reminder.grace_period_notified:
            
            # DUPLICATE PREVENTION: Check if we already created an alert for this reminder today
            existing_alert = Message.query.filter(
                Message.receiver_id.in_(
                    db.session.query(User.id).join(
                        senior_association, 
                        and_(
                            senior_association.c.related_id == User.id,
                            senior_association.c.senior_id == reminder.senior_id,
                            senior_association.c.relation_type == 'caregiver'
                        )
                    )
                ),
                Message.content.like(f"%{reminder.title}%"),
                Message.content.like("%MISSED ACTIVITY ALERT%"),
                Message.message_type == 'caregiver_alert',
                db.func.date(Message.timestamp) == today
            ).first()
            
            if existing_alert:
                print(f"Skipping duplicate alert for reminder {reminder.id} - alert already exists today")
                continue
            
            # Mark as missed and set notification flag to prevent future duplicates
            reminder.missed_count += 1
            reminder.grace_period_notified = True

            # Notify caregivers (this function now prevents duplicates)
            notify_caregivers_of_missed_activity(reminder)

            # If senior created their own reminder, send a system message to the senior
            if reminder.created_by == reminder.senior_id:
                senior = User.query.get(reminder.senior_id)
                if senior:
                    # Check if senior already has this alert today
                    existing_senior_alert = Message.query.filter(
                        Message.receiver_id == senior.id,
                        Message.content.like(f"%{reminder.title}%"),
                        Message.content.like("%MISSED ACTIVITY ALERT%"),
                        Message.message_type == "system",
                        db.func.date(Message.timestamp) == today
                    ).first()
                    
                    if not existing_senior_alert:
                        # Create a more detailed and helpful system message
                        message_content = f"🚨 MISSED ACTIVITY ALERT 🚨\n\n" \
                                        f"Activity: '{reminder.title}'\n" \
                                        f"Scheduled time: {reminder.time.strftime('%H:%M')}\n" \
                                        f"Grace period: {reminder.grace_period_minutes} minutes (expired)\n\n" \
                                        f"💡 Tips:\n" \
                                        f"• You can still mark this activity as completed if you did it late\n" \
                                        f"• Consider adjusting your schedule or setting earlier reminders\n" \
                                        f"• Your caregivers have been notified for safety\n\n" \
                                        f"📱 Go to 'Daily Activities' to manage your activities."
                        
                        message = Message(
                            sender_id=None,  # System message
                            receiver_id=senior.id,
                            content=message_content,
                            priority="High",
                            message_type="system"
                        )
                        db.session.add(message)
            missed_reminders.append(reminder)
    
    db.session.commit()
    
    return jsonify({
        "message": f"Checked reminders, found {len(missed_reminders)} missed activities",
        "missed_count": len(missed_reminders)
    })

def reset_daily_reminders(senior_id):
    '''Reset daily reminders for a new day'''
    now = datetime.now()
    today = now.date()
    
    # Get all daily reminders for this senior
    daily_reminders = Reminder.query.filter(
        Reminder.senior_id == senior_id,
        Reminder.is_active == True,
        Reminder.frequency == 'daily'
    ).all()
    
    for reminder in daily_reminders:
        # Always reset daily reminders if it's a new day OR if the reminder time hasn't passed today
        should_reset = False
        
        if reminder.last_triggered:
            last_trigger_date = reminder.last_triggered.date()
            # If it's a new day, reset the daily reminder status
            if today > last_trigger_date:
                should_reset = True
        else:
            # For reminders that haven't been triggered yet, set up for today
            if reminder.start_date <= today:
                should_reset = True
        
        # Also reset if the reminder time hasn't passed today (in case it was wrongly marked as missed)
        today_reminder_time = datetime.combine(today, reminder.time)
        if now < today_reminder_time:
            should_reset = True
            
        if should_reset:
            reminder.is_done = False
            reminder.status = None  # Clear any "missed" status
            reminder.grace_period_notified = False
            # Update last_triggered only if the time hasn't passed yet
            if now < today_reminder_time:
                reminder.last_triggered = None  # Clear so it can be triggered today
                    
    # Commit the changes
    db.session.commit()

def is_reminder_for_date(reminder, date):
    '''Check if a reminder is scheduled for a specific date'''
    if reminder.frequency == 'daily':
        return reminder.start_date <= date
    elif reminder.frequency == 'weekly':
        start_date = reminder.start_date
        target_weekday = date.weekday()
        start_weekday = start_date.weekday()
        return target_weekday == start_weekday and date >= start_date
    elif reminder.frequency == 'custom':
        return reminder.start_date == date
    return False

def notify_caregivers_of_missed_activity(reminder):
    '''Send notification ONLY to the caregiver who created the reminder, with duplicate prevention'''
    senior = User.query.get(reminder.senior_id)
    senior_name = senior.username if senior else "Senior"
    creator = User.query.get(reminder.created_by) if reminder.created_by else None
    today = datetime.now().date()
    
    if creator and creator.role.name == 'caregiver' and can_contact(creator.id, reminder.senior_id):
        # DUPLICATE PREVENTION: Check if caregiver already has this alert today
        existing_caregiver_alert = Message.query.filter(
            Message.receiver_id == creator.id,
            Message.content.like(f"%{reminder.title}%"),
            Message.content.like("%MISSED ACTIVITY ALERT%"),
            Message.message_type == 'caregiver_alert',
            db.func.date(Message.timestamp) == today
        ).first()
        
        if not existing_caregiver_alert:
            message = Message(
                sender_id=None,  # System message
                receiver_id=creator.id,
                content=f"⚠️ MISSED ACTIVITY ALERT\n\n{senior_name} missed their activity: '{reminder.title}' scheduled at {reminder.time.strftime('%H:%M')}.\n\nGrace period of {reminder.grace_period_minutes} minutes has expired.\n\nPlease check on them and provide assistance if needed.",
                priority="High",
                message_type="caregiver_alert"
            )
            db.session.add(message)
            print(f"Created new missed activity alert for caregiver {creator.username}")
        else:
            print(f"Skipping duplicate caregiver alert for {creator.username} - already exists today")
