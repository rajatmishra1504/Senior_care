#!/usr/bin/env python3
"""
Test OpenAI API directly to see if it's working
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from openai import OpenAI

# Same settings as in the main app
OPEN_AI_API_KEY = "REMOVED_OPENROUTER_KEY"

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPEN_AI_API_KEY,
)

def test_openai_api():
    print("🧪 Testing OpenAI API Connection...")
    print("=" * 50)
    
    try:
        # Test a simple completion
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a helpful assistant."},
                {"role": "user", "content": "What is 2 + 2?"}
            ],
            max_tokens=50,
            temperature=0.7
        )
        
        reply = response.choices[0].message.content.strip()
        print(f"✅ OpenAI API is working!")
        print(f"📝 Response: {reply}")
        return True
        
    except Exception as e:
        print(f"❌ OpenAI API failed: {str(e)}")
        print(f"🔍 Error type: {type(e).__name__}")
        return False

if __name__ == "__main__":
    test_openai_api()
