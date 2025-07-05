from flask import Blueprint, request, jsonify
import uuid
import os
import wave
import assemblyai as aai
from openai import OpenAI
import threading


VoiceAssistant = Blueprint("VoiceAssistant", __name__, url_prefix="/voice_assistant")
AI_response_dict={}
AUDIO_FOLDER = "static/voice_assistant_files/Audio"
aai.settings.api_key ="1fe5bd20a1be4a3db417f24463c66be5" #get from env
OPEN_AI_API_KEY="REMOVED_OPENROUTER_KEY" #get from env
transcribe_config = aai.TranscriptionConfig(speech_model=aai.SpeechModel.universal)
client = OpenAI(
  base_url="https://openrouter.ai/api/v1",
  api_key=OPEN_AI_API_KEY,
)

@VoiceAssistant.route("/", methods=["POST"])
def transcribe():
    file = request.files.get("audio")
    lang=request.form.get("lang")
    languages=['en','hi','bn','gu','kn','ml','mr','pa','ta','te']
    print(lang)
    if lang and lang in languages:
        transcribe_config.language_code=lang
    if not file:
        return jsonify({"error": "No audio file uploaded"}), 400
    try:
        filename = f"{uuid.uuid4()}.wav"
        filepath = os.path.join(AUDIO_FOLDER, filename)
        file.save(filepath)
        transcript = aai.Transcriber(config=transcribe_config).transcribe(filepath)
        print(transcribe_config)
        if transcript.status == "error":
            return jsonify({"transcript error": transcript.error})
        request_id = str(uuid.uuid4())
        transcript_text=transcript.text
        print(repr(transcript_text))
        AI_response_dict[request_id] = {"transcript": transcript_text, "response": None}
        threading.Thread(target=response, args=(request_id, transcript_text)).start()
        return jsonify({"transcript": transcript_text,"request_id":request_id})
    finally:
            if os.path.exists(filepath):
                os.remove(filepath)
@VoiceAssistant.route("/response", methods=["POST"])
def response(request_id,prompt):
    try:
        completion = client.chat.completions.create(
  model="sarvamai/sarvam-m:free",
  messages=[
    {
      "role": "user",
      "content": prompt
    }
  ]
)
        reply = completion.choices[0].message.content
    except Exception as e:
        reply = f"[ERROR]: {str(e)}"
    AI_response_dict[request_id]["response"] = reply

@VoiceAssistant.route("/response/<request_id>", methods=["GET"])
def get_response(request_id):
    data = AI_response_dict.get(request_id)
    if not data:
        return jsonify({"error": "Invalid ID"}), 404
    if data["response"] is None:
        return jsonify({"status": "processing"}), 202
    AI_response= data["response"]
    print(repr(AI_response))
    user_transcript=data["transcript"]
    if "</think>" in AI_response:
        AI_response = AI_response.split("</think>")[1]
    return jsonify({
        "transcript": user_transcript,
        "ai_response": AI_response
    })