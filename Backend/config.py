import os

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "abcd")
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "sqlite:///app.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False


    UPLOAD_FOLDER = os.path.join('static', 'tts_files')
