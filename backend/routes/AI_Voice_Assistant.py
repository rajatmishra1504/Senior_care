from flask import Blueprint, request, jsonify, current_app
import uuid
import os
import assemblyai as aai
from openai import OpenAI
import threading
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, VoiceAssistantChat, User

voiceassistant = Blueprint("VoiceAssistant", __name__, url_prefix="/api/v1/voice_assistant")
AUDIO_FOLDER = "backend/static/voice_assistant_files"
#Important note: We have included the API key to help project reviewers to check whether the Voice assistant feature works.

aai.settings.api_key ="1fe5bd20a1be4a3db417f24463c66be5"
OPEN_AI_API_KEY="REMOVED_OPENROUTER_KEY"

transcribe_config = aai.TranscriptionConfig(speech_model=aai.SpeechModel.universal)
client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPEN_AI_API_KEY,
)

languages = ['en', 'hi', 'bn', 'gu', 'kn', 'ml', 'mr', 'pa', 'ta', 'te']

def complete_ai(user_id, chat_id, transcript_text,app):
    '''Function to get Gen AI response for the transcribe text'''
    try:
        completion = client.chat.completions.create(
            model="sarvamai/sarvam-m:free",
            messages=[
                {"role": "user", "content": transcript_text}
            ]
        )#API call to Sarvam AI. We have chosen this because it is an Made in India LLM which supports many Indian languages
        reply = completion.choices[0].message.content #Most appropriate response
    except Exception as e:
        reply = f"[ERROR]: {str(e)}"
    with app.app_context():
        #Since there is a commit to db
        chat = VoiceAssistantChat.query.get(chat_id)
        if chat:
            chat.ai_response = reply
            db.session.commit()

@voiceassistant.route("/", methods=["POST"])
@jwt_required()
def transcribe():
    '''Function to transcribe audio sent from front end'''
    file = request.files.get("audio")
    lang = request.form.get("lang")
    user_id = get_jwt_identity()
    if not file:
        return jsonify({"error": "No audio file uploaded"}), 400
    if lang and lang in languages:
        transcribe_config.language_code = lang
        #if no lang is selected, language is automatically selected by Assembly AI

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
    chat = VoiceAssistantChat.query.filter_by(id=chat_id, user_id=user_id).first()
    if not chat:
        return jsonify({"error": "Invalid ID"}), 404
    if chat.ai_response is None:
        return jsonify({"status": "processing"}), 202
    AI_response = chat.ai_response
    transcript = chat.user_message
    if "</think>" in AI_response:
        AI_response = AI_response.split("</think>")[1]
        #default behaviour is to include the think para where the AI thinks to itself before sending to client.We remove this before sending to frontend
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
        if lang and lang in languages:
            transcribe_config.language_code = lang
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
