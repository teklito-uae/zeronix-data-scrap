from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional

from database import models
from database.database import get_db

router = APIRouter(prefix="/settings", tags=["Settings"])

class SettingsUpdate(BaseModel):
    gemini_api_key: Optional[str] = None
    gemini_model_name: Optional[str] = None

@router.get("/")
def get_settings(db: Session = Depends(get_db)):
    keys = ["GEMINI_API_KEY", "GEMINI_MODEL_NAME"]
    settings = db.query(models.AppSettings).filter(models.AppSettings.key.in_(keys)).all()
    
    result = {
        "gemini_api_key": "",
        "gemini_model_name": "gemini-flash-latest"
    }
    
    for s in settings:
        if s.key == "GEMINI_API_KEY":
            result["gemini_api_key"] = s.value
        elif s.key == "GEMINI_MODEL_NAME":
            result["gemini_model_name"] = s.value
            
    return result

@router.put("/")
def update_settings(data: SettingsUpdate, db: Session = Depends(get_db)):
    if data.gemini_api_key is not None:
        s = db.query(models.AppSettings).filter(models.AppSettings.key == "GEMINI_API_KEY").first()
        if not s:
            s = models.AppSettings(key="GEMINI_API_KEY", value=data.gemini_api_key)
            db.add(s)
        else:
            s.value = data.gemini_api_key
            
    if data.gemini_model_name is not None:
        s = db.query(models.AppSettings).filter(models.AppSettings.key == "GEMINI_MODEL_NAME").first()
        if not s:
            s = models.AppSettings(key="GEMINI_MODEL_NAME", value=data.gemini_model_name)
            db.add(s)
        else:
            s.value = data.gemini_model_name
            
    db.commit()
    return {"success": True}
