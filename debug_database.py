from backend import create_app
from backend.models import VoiceAssistantChat, User, db
import sys

app = create_app()

with app.app_context():
    print("=== Database Debug ===")
    
    # Check recent voice assistant chats
    recent_chats = VoiceAssistantChat.query.order_by(VoiceAssistantChat.created_at.desc()).limit(5).all()
    
    print(f"Found {len(recent_chats)} recent chats:")
    for chat in recent_chats:
        print(f"Chat ID: {chat.id}")
        print(f"User ID: {chat.user_id}")
        print(f"User Message: {chat.user_message}")
        print(f"AI Response: {chat.ai_response[:100] if chat.ai_response else 'None'}")
        print(f"Created: {chat.created_at}")
        print("---")
    
    # Test a simple update
    if recent_chats:
        test_chat = recent_chats[0]
        print(f"\nTesting update on chat {test_chat.id}")
        
        # Save original response
        original_response = test_chat.ai_response
        
        # Update with test response
        test_response = "This is a test response from debug script"
        test_chat.ai_response = test_response
        db.session.commit()
        
        # Verify the update
        fresh_chat = VoiceAssistantChat.query.get(test_chat.id)
        print(f"Updated response: {fresh_chat.ai_response}")
        
        if fresh_chat.ai_response == test_response:
            print("✅ Database update WORKS!")
        else:
            print("❌ Database update FAILED!")
        
        # Restore original
        fresh_chat.ai_response = original_response
        db.session.commit()
        print("Original response restored")
