#!/usr/bin/env python3

from openai import OpenAI

# Test OpenAI API directly
OPEN_AI_API_KEY = "REMOVED_OPENROUTER_KEY"

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPEN_AI_API_KEY,
)

def test_openai_api():
    try:
        print("Testing OpenAI API connection...")
        print(f"API Key: {OPEN_AI_API_KEY[:20]}...")
        print(f"Base URL: https://openrouter.ai/api/v1")
        
        messages = [
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": "What is 2 + 2?"}
        ]
        
        print("Making API call...")
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=messages,
            max_tokens=150,
            temperature=0.7
        )
        
        reply = response.choices[0].message.content.strip()
        print(f"SUCCESS! Response: {reply}")
        return True
        
    except Exception as e:
        print(f"ERROR: {str(e)}")
        print(f"Error type: {type(e).__name__}")
        return False

if __name__ == "__main__":
    test_openai_api()
