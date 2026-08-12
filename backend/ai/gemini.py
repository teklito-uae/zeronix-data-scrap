import os
import google.generativeai as genai
from database.database import SessionLocal
from database.models import AppSettings

def get_gemini_model():
    """
    Initializes and returns the Gemini model using settings from the database.
    Falls back to environment variables if not set in DB.
    """
    db = SessionLocal()
    try:
        api_key_setting = db.query(AppSettings).filter(AppSettings.key == "GEMINI_API_KEY").first()
        model_name_setting = db.query(AppSettings).filter(AppSettings.key == "GEMINI_MODEL_NAME").first()
        
        api_key = api_key_setting.value if api_key_setting and api_key_setting.value else os.getenv("GEMINI_API_KEY")
        model_name = model_name_setting.value if model_name_setting and model_name_setting.value else "gemini-flash-latest"
        
        if not api_key:
            raise ValueError("GEMINI_API_KEY is not set in Settings or Environment.")
            
        genai.configure(api_key=api_key)
        return genai.GenerativeModel(model_name)
    finally:
        db.close()
