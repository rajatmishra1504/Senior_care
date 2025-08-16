import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from backend.routes.AI_Voice_Assistant import complete_ai
from backend.models import VoiceAssistantChat
from backend import create_app
import threading

def test_ai_function():
    print("🔧 Testing AI Function Directly...")
    print("=" * 50)
    
    app = create_app()
    
    with app.app_context():
        # Create a test chat entry
        test_chat = VoiceAssistantChat(
            user_id=1,  # Test user ID
            user_message="Hello, how are you today?",
            ai_response=None,
            audio_filename=None
        )
        
        from backend.models import db
        db.session.add(test_chat)
        db.session.commit()
        
        chat_id = test_chat.id
        print(f"✅ Created test chat with ID: {chat_id}")
        
        # Test the AI function
        print("🤖 Testing AI response generation...")
        complete_ai(1, chat_id, "Hello, how are you today?", app)
        
        # Check the result
        updated_chat = VoiceAssistantChat.query.get(chat_id)
        if updated_chat and updated_chat.ai_response:
            print(f"✅ AI Response generated successfully:")
            print(f"   User: {updated_chat.user_message}")
            print(f"   AI: {updated_chat.ai_response}")
        else:
            print("❌ No AI response generated")
            
        # Cleanup
        db.session.delete(updated_chat)
        db.session.commit()
        print("🧹 Test chat cleaned up")

if __name__ == "__main__":
    test_ai_function()
