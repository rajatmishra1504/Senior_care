from flask import Blueprint, request, jsonify, current_app
from backend.security import rate_limit
import uuid
import os
import assemblyai as aai
from openai import OpenAI
import threading
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, VoiceAssistantChat, User

voiceassistant = Blueprint("VoiceAssistant", __name__, url_prefix="/api/v1/voice_assistant")
AUDIO_FOLDER = "backend/static/voice_assistant_files"
from backend.config import Config

# API keys come from environment variables (see .env.example).
aai.settings.api_key = Config.ASSEMBLYAI_API_KEY
OPEN_AI_API_KEY = Config.OPENROUTER_API_KEY

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPEN_AI_API_KEY,
)

languages = ['en', 'hi', 'bn', 'gu', 'kn', 'ml', 'mr', 'pa', 'ta', 'te']

def _ai_client():
    """The AI model client, or None if no API key is configured."""
    return client if OPEN_AI_API_KEY else None


def _transcription_config(lang):
    """A fresh config per request (a shared one would leak languages between users)."""
    if lang and lang in languages:
        return aai.TranscriptionConfig(speech_model=aai.SpeechModel.universal, language_code=lang)
    return aai.TranscriptionConfig(speech_model=aai.SpeechModel.universal, language_detection=True)


def complete_ai(user_id, chat_id, transcript_text, app):
    """Work out the assistant's reply in the background and save it."""
    from backend.ai.assistant import respond
    from backend.socket_io import socketio

    with app.app_context():
        reply = None
        try:
            user = db.session.get(User, int(user_id))
            recent = (
                VoiceAssistantChat.query.filter(
                    VoiceAssistantChat.user_id == user_id,
                    VoiceAssistantChat.id != chat_id,
                )
                .order_by(VoiceAssistantChat.created_at.desc())
                .limit(3)
                .all()
            )
            history = []
            for past in reversed(recent):
                if past.user_message and past.ai_response:
                    history.append({"role": "user", "content": past.user_message})
                    history.append({"role": "assistant", "content": past.ai_response})

            reply = respond(
                user,
                transcript_text,
                history=history,
                client=_ai_client(),
                model=Config.AI_MODEL,
                socketio=socketio,
            )
        except Exception as exc:
            db.session.rollback()
            print(f"[voice assistant] reply failed for chat {chat_id}: {exc}")
            reply = "Sorry, something went wrong on my side. Please try again in a moment."

        try:
            chat = db.session.get(VoiceAssistantChat, chat_id)
            if chat:
                chat.ai_response = reply
                db.session.commit()
        except Exception as exc:
            db.session.rollback()
            print(f"[voice assistant] could not save reply for chat {chat_id}: {exc}")
    return reply

@voiceassistant.route("/", methods=["POST"])
@jwt_required()
def transcribe():
    '''Function to transcribe audio sent from front end or handle text input'''
    print("=== TRANSCRIBE FUNCTION CALLED ===")
    user_id = get_jwt_identity()
    print(f"User ID: {user_id}")
    lang = request.form.get("lang", "en")
    
    # Check if it's text input
    text_input = request.form.get("text")
    print(f"Text input: {text_input}")
    if text_input:
        print(f"Processing text input from user {user_id}: {text_input}")
        # Handle direct text input
        chat = VoiceAssistantChat(
            user_id=user_id,
            user_message=text_input,
            ai_response=None,
            audio_filename=None
        )
        db.session.add(chat)
        db.session.commit()
        chat_id = chat.id
        
        # Start AI processing in background with correct arguments
        threading.Thread(target=complete_ai, args=(user_id, chat_id, text_input, current_app._get_current_object()), daemon=True).start()
        
        return jsonify({"transcript": text_input, "chat_id": chat_id}), 200
    
    # Handle audio input
    file = request.files.get("audio")
    if not file:
        return jsonify({"error": "No audio file or text provided"}), 400
        
    transcribe_config = _transcription_config(lang)

    filename = f"{uuid.uuid4()}.wav"
    filepath = AUDIO_FOLDER+"/"+filename
    print(filepath)
    file.save(filepath)
    try:
        transcript = aai.Transcriber(config=transcribe_config).transcribe(filepath)
        #API to transcribe audio
        if transcript.status == "error":
            return jsonify({"transcript error": transcript.error}), 400
        transcript_text = transcript.text
        if "</think>" in transcript_text:
            transcript_text = transcript_text.split("</think>")[1]
        chat = VoiceAssistantChat(
            user_id=user_id,
            user_message=transcript_text,
            ai_response=None,
            audio_filename=filename
        )
        db.session.add(chat)
        db.session.commit()
        chat_id = chat.id
        #async function so that multiple calls are not made  
        threading.Thread(target=complete_ai, args=(user_id, chat_id, transcript_text, current_app._get_current_object())).start()        
        return jsonify({"transcript": transcript_text, "chat_id": chat_id})
    finally:
        if os.path.exists(filepath):
            os.remove(filepath)#delete file to save on space

@voiceassistant.route("/response/<int:chat_id>", methods=["GET"])
@jwt_required()
def get_response(chat_id):
    '''Function to send the AI response to the frontend'''
    user_id = get_jwt_identity()
    
    # Force a fresh query to avoid any caching issues
    chat = db.session.query(VoiceAssistantChat).filter_by(id=chat_id, user_id=user_id).first()
    
    if not chat:
        print(f"Chat {chat_id} not found for user {user_id}")
        return jsonify({"error": "Invalid ID"}), 404
    
    print(f"Checking chat {chat_id}: ai_response length = {len(chat.ai_response) if chat.ai_response else 0}")
    print(f"AI Response preview: {chat.ai_response[:50] if chat.ai_response else 'None'}...")
    
    if chat.ai_response is None or chat.ai_response == "":
        print(f"Chat {chat_id} still processing...")
        return jsonify({"status": "processing"}), 202
    
    AI_response = chat.ai_response
    transcript = chat.user_message
    
    if "</think>" in AI_response:
        AI_response = AI_response.split("</think>")[1]
        #default behaviour is to include the think para where the AI thinks to itself before sending to client.We remove this before sending to frontend
    
    print(f"Returning response for chat {chat_id}: {AI_response[:50]}...")
    return jsonify({
        "transcript": transcript,
        "ai_response": AI_response
    })

@voiceassistant.route("/history", methods=["GET"])
@jwt_required()
def get_chat_history():
    '''Function to get chat history'''
    user_id = get_jwt_identity()
    history = VoiceAssistantChat.query.filter_by(user_id=user_id).order_by(VoiceAssistantChat.created_at.desc()).all()
    return jsonify([chat.as_dict() for chat in history])

@voiceassistant.route("/conversations", methods=["GET"])
@jwt_required()
def get_conversations():
    '''Get conversations grouped by date for better organization'''
    user_id = get_jwt_identity()
    from sqlalchemy import func, desc
    from datetime import datetime, timedelta
    
    # Get conversations grouped by date
    conversations = db.session.query(
        func.date(VoiceAssistantChat.created_at).label('date'),
        func.count(VoiceAssistantChat.id).label('count'),
        func.max(VoiceAssistantChat.created_at).label('latest')
    ).filter_by(user_id=user_id)\
    .group_by(func.date(VoiceAssistantChat.created_at))\
    .order_by(desc('latest')).all()
    
    result = []
    for conv in conversations:
        # Handle both date object and string cases
        if isinstance(conv.date, str):
            # If it's already a string, parse it
            from datetime import datetime
            conv_date = datetime.strptime(conv.date, '%Y-%m-%d').date()
            date_str = conv.date
        else:
            # If it's a date object, format it
            conv_date = conv.date
            date_str = conv.date.strftime('%Y-%m-%d')
            
        today = datetime.now().date()
        
        if conv_date == today:
            display_date = "Today"
        elif conv_date == today - timedelta(days=1):
            display_date = "Yesterday"
        else:
            display_date = conv_date.strftime('%B %d, %Y')
            
        result.append({
            'date': date_str,
            'display_date': display_date,
            'count': conv.count,
            'latest': conv.latest.isoformat()
        })
    
    return jsonify(result)

@voiceassistant.route("/conversation/<date>", methods=["GET"])
@jwt_required()
def get_conversation_by_date(date):
    '''Get all chats for a specific date'''
    user_id = get_jwt_identity()
    from sqlalchemy import func
    
    chats = VoiceAssistantChat.query.filter(
        VoiceAssistantChat.user_id == user_id,
        func.date(VoiceAssistantChat.created_at) == date
    ).order_by(VoiceAssistantChat.created_at.asc()).all()
    
    return jsonify([chat.as_dict() for chat in chats])

@voiceassistant.route("/modify/<int:chat_id>", methods=["POST"])
@jwt_required()
def modify_chat(chat_id):
    '''Function to modify previous chat history and regenerate response'''
    user_id = get_jwt_identity()
    chat = VoiceAssistantChat.query.filter_by(id=chat_id, user_id=user_id).first()
    if not chat:
        return jsonify({"error": "Invalid or unauthorized chat ID"}), 404

    file = request.files.get("audio")
    new_text = request.form.get("text")
    lang = request.form.get("lang")
    transcript_text = None

    if file:
        transcribe_config = _transcription_config(lang)
        filename = f"{uuid.uuid4()}.wav"
        filepath = os.path.join(AUDIO_FOLDER, filename)
        file.save(filepath)
        try:
            transcript = aai.Transcriber(config=transcribe_config).transcribe(filepath)
            if transcript.status == "error":
                return jsonify({"transcript error": transcript.error}), 400
            transcript_text = transcript.text
            chat.audio_filename = filename  # update filename
        finally:
            if os.path.exists(filepath):
                os.remove(filepath)
    # If just text is provided (without audio)
    elif new_text:
        transcript_text = new_text

    if not transcript_text:
        return jsonify({"error": "No new audio or text provided"}), 400

    # Update the chat entry with the new message and reset response
    chat.user_message = transcript_text
    chat.ai_response = None
    db.session.commit()

    threading.Thread(target=complete_ai, args=(user_id, chat_id, transcript_text, current_app._get_current_object())).start()

    return jsonify({
        "transcript": transcript_text,
        "chat_id": chat.id,
        "status": "processing"  
    })

@voiceassistant.route("/health", methods=["GET"])
def health_check():
    '''Simple health check endpoint for voice assistant service'''
    return jsonify({
        "status": "healthy",
        "service": "voice_assistant"
    })

@voiceassistant.route("/public-chat", methods=["POST"])
@rate_limit(20, 60)  # public, no login: keep AI costs bounded
def public_chat():
    '''Function to handle public chatbot messages without authentication'''
    print("=== PUBLIC CHAT FUNCTION CALLED ===")
    
    try:
        data = request.get_json()
        user_message = data.get("message", "").strip()
        
        if not user_message:
            return jsonify({"error": "No message provided"}), 400
        
        print(f"Processing public chat message: {user_message}")
        
        # Check for predefined suggestion responses
        response = get_predefined_response(user_message)
        
        if not response:
            # If no predefined response, use AI
            response = get_ai_response_for_public(user_message)
        
        return jsonify({
            "response": response,
            "timestamp": str(db.func.now())
        }), 200
        
    except Exception as e:
        print(f"Error in public chat: {str(e)}")
        return jsonify({
            "response": "I'm here to help! Feel free to ask me about SAATHI or how I can assist you.",
            "error": "temporary_issue"
        }), 200

def get_predefined_response(message):
    '''Get predefined responses for common questions'''
    message_lower = message.lower().strip()
    
    # Suggestion 1: About the application
    if any(phrase in message_lower for phrase in [
        "tell me about this application", 
        "what is saathi", 
        "about this app",
        "what is this application",
        "tell me about saathi"
    ]):
        return """SAATHI is a comprehensive elderly care platform designed to support senior citizens in their daily lives. 

🏠 **What we offer:**
• **Daily Reminders** - Never miss medications, appointments, or important tasks
• **Family Connection** - Stay connected with your loved ones through our family dashboard
• **Caregiver Support** - Professional caregivers available when you need assistance
• **Health Monitoring** - Track your wellness and get helpful health tips
• **Emergency Support** - Quick access to help when you need it most

SAATHI means "companion" in Hindi, and that's exactly what we aim to be - your trusted digital companion for healthy, independent living."""

    # Suggestion 2: Features available
    elif any(phrase in message_lower for phrase in [
        "what are the features", 
        "what features do you have",
        "what can you do",
        "features available",
        "what services"
    ]):
        return """Here are the key features available in SAATHI:

🔔 **Smart Reminders**
• Medication reminders with customizable schedules
• Appointment notifications
• Daily activity reminders
• Wellness check-ins

👨‍👩‍👧‍👦 **Family Dashboard**
• Real-time updates on your loved one's activities
• Shared calendar for family coordination
• Emergency notifications
• Communication tools

👩‍⚕️ **Caregiver Services**
• Professional caregiver matching
• Service scheduling and management
• Quality monitoring and feedback
• Emergency response coordination

📱 **Health & Wellness**
• Daily health tips and advice
• Medication tracking
• Appointment management
• Emergency contact system

🤖 **AI Assistant (Me!)**
• 24/7 support and conversation
• Answers to health and wellness questions
• Friendly companionship when you need it"""

    # Suggestion 3: How can we help
    elif any(phrase in message_lower for phrase in [
        "how can you help", 
        "how can we help you",
        "what help do you provide",
        "how do you help",
        "what assistance"
    ]):
        return """I'm here to help you in many ways! 🤗

💬 **Daily Conversation**
• Friendly chat when you feel lonely
• Answer your questions about health, technology, or daily life
• Provide encouragement and motivation

🏥 **Health & Wellness Support**
• Share daily health tips
• Remind you about the importance of medications
• Provide general wellness advice (not medical diagnosis)
• Encourage healthy habits

📱 **Technology Assistance**
• Help you understand how to use SAATHI
• Guide you through features and settings
• Answer questions about our services

👂 **Emotional Support**
• Listen when you need someone to talk to
• Provide encouragement during difficult times
• Share uplifting quotes and positive thoughts

🚨 **Information & Guidance**
• Explain how to contact family or caregivers
• Help you understand your care plan
• Provide information about available services

Remember, I'm available 24/7 whenever you need a friendly conversation or assistance! What would you like to talk about today?"""

    # Greetings
    elif any(phrase in message_lower for phrase in [
        "hello", "hi", "hey", "good morning", "good afternoon", "good evening"
    ]):
        return """Hello! 👋 Welcome to SAATHI! I'm your friendly AI assistant.

I'm here to help you learn about our platform and answer any questions you might have. 

🤔 **You might want to ask me:**
1️⃣ "Tell me about this application"
2️⃣ "What features do you have?"
3️⃣ "How can you help me?"

Or feel free to ask me anything else! I'm here to help make your experience with SAATHI as smooth as possible. What would you like to know?"""

    # Thank you
    elif any(phrase in message_lower for phrase in ["thank you", "thanks", "thank"]):
        return """You're very welcome! 😊 I'm so glad I could help.

If you have any more questions about SAATHI or if there's anything else you'd like to know, please don't hesitate to ask. I'm here whenever you need assistance or just want to have a friendly chat!

Take care, and I hope you have a wonderful day! 🌟"""

    return None

def get_ai_response_for_public(message):
    '''Get AI response for public users (without authentication)'''
    try:
        # Create system prompt for public chatbot
        system_prompt = """You are a helpful, caring AI assistant for the SAATHI elderly care platform. 
        You are speaking with someone who is visiting our website and learning about our services.
        
        Be warm, friendly, and informative. Focus on:
        - Explaining SAATHI's features and benefits
        - Providing general health and wellness tips
        - Being supportive and encouraging
        - Directing users to sign up or learn more about our services
        
        Keep responses concise but helpful. Don't ask for personal information.
        Always maintain a positive, caring tone like a helpful friend."""
        
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": message}
        ]
        
        response = client.chat.completions.create(
            model=Config.AI_MODEL,
            messages=messages,
            max_tokens=200,
            temperature=0.7
        )
        
        return response.choices[0].message.content.strip()
        
    except Exception as e:
        print(f"Error in AI response: {str(e)}")
        # Fallback responses
        fallback_responses = [
            "Thank you for your interest in SAATHI! I'm here to help answer any questions about our elderly care platform. What would you like to know?",
            "I'm happy to help you learn more about SAATHI! Feel free to ask me about our features, services, or how we can support you and your loved ones.",
            "Welcome! I'm here to assist you with information about SAATHI. Whether you want to know about our features or how we can help, I'm ready to answer your questions!"
        ]
        import random
        return random.choice(fallback_responses)
