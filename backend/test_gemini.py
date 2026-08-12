import os
import sys

# Add current dir to path to import database and ai
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from database.database import SessionLocal
from database.models import AppSettings
import google.generativeai as genai

def test_api():
    db = SessionLocal()
    try:
        api_key_setting = db.query(AppSettings).filter(AppSettings.key == "GEMINI_API_KEY").first()
        model_name_setting = db.query(AppSettings).filter(AppSettings.key == "GEMINI_MODEL_NAME").first()
        
        api_key = api_key_setting.value if api_key_setting else None
        model_name = model_name_setting.value if model_name_setting else "gemini-pro"
        
        print(f"Testing with Model: {model_name}")
        
        if not api_key:
            print("No API Key found in DB!")
            return
            
        genai.configure(api_key=api_key)
        
        # Test 1: List models
        print("\n--- Available Models ---")
        try:
            for m in genai.list_models():
                if 'generateContent' in m.supported_generation_methods:
                    print(m.name)
        except Exception as e:
            print(f"Error listing models: {e}")
            
        # Test 2: Generate Content
        print("\n--- Testing Generation ---")
        try:
            model = genai.GenerativeModel(model_name)
            response = model.generate_content("Say 'Hello, World!'")
            print(f"Response: {response.text}")
        except Exception as e:
            print(f"Error generating content: {e}")
            
    finally:
        db.close()

if __name__ == "__main__":
    test_api()
