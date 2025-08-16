from backend import create_app
from backend.models import VoiceAssistantChat, User, db
from backend.routes.AI_Voice_Assistant import complete_ai

app = create_app()

with app.app_context():
    print("=== DIRECT AI FUNCTION TEST ===")
    
    # Get an existing user
    user = User.query.first()
    if not user:
        print("No users found")
        exit()
    
    print(f"Using user: {user.username} (ID: {user.id})")
    
    # Create a test chat
    test_message = "Hello, how are you today?"
    chat = VoiceAssistantChat(
        user_id=user.id,
        user_message=test_message,
        ai_response=None,
        audio_filename=None
    )
    db.session.add(chat)
    db.session.commit()
    
    print(f"Created chat ID: {chat.id} with message: {test_message}")
    
    # Call complete_ai directly (without threading)
    print("Calling complete_ai function directly...")
    try:
        result = complete_ai(user.id, chat.id, test_message, app)
        print(f"Function returned: {result}")
        
        # Check if the response was saved using fresh session
        db.session.expire_all()  # Clear session cache
        updated_chat = db.session.query(VoiceAssistantChat).filter_by(id=chat.id).first()
        if updated_chat.ai_response:
            print(f"✅ SUCCESS! AI Response: {updated_chat.ai_response[:100]}...")
        else:
            print("❌ FAILED: No AI response saved")
            
    except Exception as e:
        print(f"❌ ERROR in complete_ai: {e}")
        import traceback
        traceback.print_exc()
