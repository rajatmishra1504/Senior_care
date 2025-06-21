from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from gtts import gTTS
from app.models import db, Reminder
from config import Config
import os, datetime, logging

# Configure logging (optional, helpful for debugging)
logging.basicConfig(level=logging.INFO)

reminder_bp = Blueprint('reminder', __name__, url_prefix='/api')

# -------------------- Reminder Routes --------------------

@reminder_bp.route('/set_reminder', methods=['POST'])
@login_required
def set_reminder():
    data = request.get_json()

    try:
        title = data['title']
        message = data['message']
        date = data['date']
        time_ = data['time']

        # Generate TTS
        tts = gTTS(text=message, lang='en')
        filename = f"tts_{datetime.datetime.now().strftime('%Y%m%d%H%M%S')}.mp3"
        filepath = os.path.join(Config.UPLOAD_FOLDER, filename)
        tts.save(filepath)

        # Save Reminder
        reminder = Reminder(
            user_id=current_user.id,
            title=title,
            message=message,
            date=date,
            time=time_,
            audio_path=filepath
        )
        db.session.add(reminder)
        db.session.commit()

        return jsonify({'msg': 'Reminder created!', 'audio_path': filepath})

    except KeyError as e:
        return jsonify({'error': f'Missing field {e}'}), 400


@reminder_bp.route('/get_reminders', methods=['GET'])
@login_required
def get_reminders():
    reminders = Reminder.query.filter_by(user_id=current_user.id).all()
    result = [{
        'id': r.id,
        'title': r.title,
        'message': r.message,
        'date': r.date,
        'time': r.time,
        'audio_path': '/' + r.audio_path
    } for r in reminders]
    return jsonify(result)


# -------------------- Reminder Alarm Scheduler Function --------------------

def check_and_ring(app):
    with app.app_context():
        now = datetime.datetime.now()
        current_date = now.strftime('%Y-%m-%d')
        current_time = now.strftime('%H:%M')

        reminders = Reminder.query.filter_by(date=current_date, time=current_time).all()

        for r in reminders:
            try:
                audio_file_path = os.path.abspath(r.audio_path)
                logging.info(f"🔔 Alarm: {r.title} — {r.message}")

                if not os.path.exists(audio_file_path):
                    logging.warning(f"⚠ Audio file not found: {audio_file_path}")
                    continue

                if os.name == 'posix':
                    os.system(f'mpg123 \"{audio_file_path}\"')
                elif os.name == 'nt':
                    os.system(f'start {audio_file_path}')  # basic Windows support
                else:
                    logging.warning("⚠ Audio playback not supported on this OS")

            except Exception as e:
                logging.error(f"❌ Error playing reminder '{r.title}': {e}")
