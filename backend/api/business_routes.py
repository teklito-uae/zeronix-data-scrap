from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional

from database import models
from database.database import get_db
from scraper.scraper import scrape_website
from ai.gemini import get_gemini_model

router = APIRouter(tags=["Business Profile"])

class BusinessProfileUpdate(BaseModel):
    company_name: str
    website: Optional[str] = None
    industry: Optional[str] = None
    target_audience: Optional[str] = None
    services_list: Optional[str] = None
    value_proposition: Optional[str] = None
    additional_context: Optional[str] = None
    owner_name: Optional[str] = None
    owner_designation: Optional[str] = None
    phone_number: Optional[str] = None
    landline_number: Optional[str] = None

@router.get("")
def get_business_profile(db: Session = Depends(get_db)):
    profile = db.query(models.BusinessProfile).first()
    if not profile:
        # Return a blank structure so the frontend doesn't crash
        return {
            "company_name": "",
            "website": "",
            "industry": "",
            "target_audience": "",
            "services_list": "",
            "value_proposition": "",
            "additional_context": "",
            "owner_name": "",
            "owner_designation": "",
            "phone_number": "",
            "landline_number": ""
        }
    return profile

@router.put("")
def update_business_profile(data: BusinessProfileUpdate, db: Session = Depends(get_db)):
    profile = db.query(models.BusinessProfile).first()
    if not profile:
        profile = models.BusinessProfile(**data.dict())
        db.add(profile)
    else:
        for k, v in data.dict().items():
            setattr(profile, k, v)
    
    db.commit()
    db.refresh(profile)
    return profile

class ScrapeRequest(BaseModel):
    website: str

@router.post("/scrape")
def scrape_and_extract_business_data(req: ScrapeRequest):
    if not req.website:
        raise HTTPException(status_code=400, detail="Website URL is required")
        
    scrape_data = scrape_website(req.website)
    text_content = scrape_data.get('text_content', '')[:10000] # Limit to 10k chars for prompt
    
    if len(text_content.strip()) < 50:
        raise HTTPException(status_code=400, detail="Could not extract sufficient text from website.")
        
    model = get_gemini_model()
    
    prompt = f"""You are a B2B business analyst. I am providing you with the scraped text from a company's website.
Please extract the following information and return it strictly as a JSON object with the following keys:
"industry", "target_audience", "services_list", "value_proposition".
If you cannot find a piece of information, make an educated guess based on the context.

Website Text:
----------------
{text_content}
----------------
"""
    try:
        import json
        response = model.generate_content(prompt)
        
        # Clean the response text in case it's wrapped in markdown json block
        text = response.text.strip()
        if text.startswith('```json'):
            text = text[7:]
        if text.endswith('```'):
            text = text[:-3]
        text = text.strip()
        
        try:
            result = json.loads(text)
        except Exception as json_e:
            raise Exception(f"Failed to parse JSON from AI: {response.text}")
            
        return {
            "industry": result.get("industry", ""),
            "target_audience": result.get("target_audience", ""),
            "services_list": result.get("services_list", ""),
            "value_proposition": result.get("value_proposition", "")
        }
    except Exception as e:
        print(f"Error extracting business data: {e}")
        raise HTTPException(status_code=500, detail=f"Error using AI to extract data: {str(e)}")
