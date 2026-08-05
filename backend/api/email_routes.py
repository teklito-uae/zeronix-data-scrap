from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
from database import models, database

router = APIRouter()

def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()

class MailboxIn(BaseModel):
    email: str
    provider: str = "smtp"
    smtp_host: Optional[str] = None
    smtp_port: Optional[int] = None
    smtp_user: Optional[str] = None
    smtp_pass: Optional[str] = None
    imap_host: Optional[str] = None
    imap_port: Optional[int] = None
    daily_limit: int = 100
    cool_off_seconds: int = 300
    status: str = "active"

class MailboxOut(MailboxIn):
    id: int
    class Config:
        from_attributes = True

class TemplateIn(BaseModel):
    name: str
    subject: str
    body: str
    is_ai_prompt: int = 0

class TemplateOut(TemplateIn):
    id: int
    class Config:
        from_attributes = True

# --- Mailboxes ---
@router.get("/mailboxes", response_model=List[MailboxOut])
def get_mailboxes(db: Session = Depends(get_db)):
    return db.query(models.Mailbox).all()

import smtplib
from email.mime.text import MIMEText
import imaplib

def verify_mailbox_credentials(mailbox: MailboxIn):
    if mailbox.provider != "smtp":
        return True, "OAuth not verified yet"
        
    # Verify IMAP
    if mailbox.imap_host and mailbox.imap_port:
        try:
            if mailbox.imap_port == 993:
                mail = imaplib.IMAP4_SSL(mailbox.imap_host, mailbox.imap_port)
            else:
                mail = imaplib.IMAP4(mailbox.imap_host, mailbox.imap_port)
            mail.login(mailbox.smtp_user, mailbox.smtp_pass)
            mail.logout()
        except Exception as e:
            return False, f"IMAP Error: {str(e)}"
            
    # Verify SMTP & Send Test Email
    if mailbox.smtp_host and mailbox.smtp_port:
        try:
            if mailbox.smtp_port in [465]:
                server = smtplib.SMTP_SSL(mailbox.smtp_host, mailbox.smtp_port)
            else:
                server = smtplib.SMTP(mailbox.smtp_host, mailbox.smtp_port)
                server.starttls()
            
            server.login(mailbox.smtp_user, mailbox.smtp_pass)
            
            # Send Test Email
            msg = MIMEText("This is an automated test email from Zeronix Portal to verify your mailbox connection. If you are seeing this, your SMTP connection is successfully configured!")
            msg['Subject'] = 'Zeronix Portal - Mailbox Verification'
            msg['From'] = mailbox.smtp_user
            msg['To'] = mailbox.email
            
            server.send_message(msg)
            server.quit()
        except Exception as e:
            return False, f"SMTP Error: {str(e)}"
            
    return True, "Success"

@router.post("/mailboxes", response_model=MailboxOut)
def create_mailbox(mailbox: MailboxIn, db: Session = Depends(get_db)):
    success, msg = verify_mailbox_credentials(mailbox)
    mailbox.status = "active" if success else "error"
    
    db_mailbox = models.Mailbox(**mailbox.model_dump())
    db.add(db_mailbox)
    db.commit()
    db.refresh(db_mailbox)
    
    if not success:
        # We save it but return 400 so the UI knows it failed and can show the error
        raise HTTPException(status_code=400, detail=msg)
        
    return db_mailbox

@router.put("/mailboxes/{mailbox_id}", response_model=MailboxOut)
def update_mailbox(mailbox_id: int, mailbox: MailboxIn, db: Session = Depends(get_db)):
    db_mailbox = db.query(models.Mailbox).filter(models.Mailbox.id == mailbox_id).first()
    if not db_mailbox:
        raise HTTPException(status_code=404, detail="Mailbox not found")
    for key, value in mailbox.model_dump().items():
        setattr(db_mailbox, key, value)
    db.commit()
    db.refresh(db_mailbox)
    return db_mailbox

@router.delete("/mailboxes/{mailbox_id}")
def delete_mailbox(mailbox_id: int, db: Session = Depends(get_db)):
    db_mailbox = db.query(models.Mailbox).filter(models.Mailbox.id == mailbox_id).first()
    if not db_mailbox:
        raise HTTPException(status_code=404, detail="Mailbox not found")
    db.delete(db_mailbox)
    db.commit()
    return {"success": True}

# --- Templates ---
@router.get("/templates", response_model=List[TemplateOut])
def get_templates(db: Session = Depends(get_db)):
    return db.query(models.EmailTemplate).all()

@router.post("/templates", response_model=TemplateOut)
def create_template(template: TemplateIn, db: Session = Depends(get_db)):
    db_template = models.EmailTemplate(**template.model_dump())
    db.add(db_template)
    db.commit()
    db.refresh(db_template)
    return db_template

@router.put("/templates/{template_id}", response_model=TemplateOut)
def update_template(template_id: int, template: TemplateIn, db: Session = Depends(get_db)):
    db_template = db.query(models.EmailTemplate).filter(models.EmailTemplate.id == template_id).first()
    if not db_template:
        raise HTTPException(status_code=404, detail="Template not found")
    for key, value in template.model_dump().items():
        setattr(db_template, key, value)
    db.commit()
    db.refresh(db_template)
    return db_template

@router.delete("/templates/{template_id}")
def delete_template(template_id: int, db: Session = Depends(get_db)):
    db_template = db.query(models.EmailTemplate).filter(models.EmailTemplate.id == template_id).first()
    if not db_template:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(db_template)
    db.commit()
    return {"success": True}

# --- AI Optimization ---
from ai.email_optimizer import optimize_email_draft, generate_personalized_email, generate_sample_templates

@router.post("/templates/generate-samples")
def auto_generate_templates(db: Session = Depends(get_db)):
    # Fetch Business Profile
    profile = db.query(models.BusinessProfile).first()
    if not profile or not profile.company_name:
        raise HTTPException(status_code=400, detail="Business Profile must be completed first.")
        
    bp_data = {
        "company_name": profile.company_name,
        "industry": profile.industry,
        "target_audience": profile.target_audience,
        "services_list": profile.services_list,
        "value_proposition": profile.value_proposition,
        "additional_context": profile.additional_context,
        "owner_name": profile.owner_name,
        "owner_designation": profile.owner_designation,
        "phone_number": profile.phone_number,
        "landline_number": profile.landline_number
    }
    
    samples = generate_sample_templates(bp_data)
    if not samples or len(samples) == 0:
        raise HTTPException(status_code=500, detail="Failed to generate templates via AI.")
        
    # Limit to exactly 3 or what was returned
    created = []
    for s in samples[:3]:
        db_template = models.EmailTemplate(
            name=s.get("name", "Sample Template"),
            subject=s.get("subject", "Hello!"),
            body=s.get("body", "Sample body."),
            is_ai_prompt=0
        )
        db.add(db_template)
        db.commit()
        db.refresh(db_template)
        created.append(db_template.id)
        
    return {"success": True, "created_ids": created}

class EnhanceRequest(BaseModel):
    text: str

@router.post("/enhance")
def enhance_template_text(req: EnhanceRequest):
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")
    optimized = optimize_email_draft(req.text)
    return {"optimized_text": optimized}

class GeneratePreviewRequest(BaseModel):
    listing_id: int
    template_id: int

@router.post("/preview")
def generate_email_preview(req: GeneratePreviewRequest, db: Session = Depends(get_db)):
    listing = db.query(models.MapsListing).filter(models.MapsListing.id == req.listing_id).first()
    template = db.query(models.EmailTemplate).filter(models.EmailTemplate.id == req.template_id).first()
    
    if not listing or not template:
        raise HTTPException(status_code=404, detail="Listing or Template not found")
        
    lead_data = {
        "name": listing.name,
        "company_name": listing.name, # Usually the same for MapsData
        "category": listing.category,
        "address": listing.address,
        "website": listing.website,
        "description": listing.description
    }

    # Fetch Business Profile for Context
    business_profile = db.query(models.BusinessProfile).first()
    bp_data = None
    if business_profile:
        bp_data = {
            "company_name": business_profile.company_name,
            "industry": business_profile.industry,
            "target_audience": business_profile.target_audience,
            "services_list": business_profile.services_list,
            "value_proposition": business_profile.value_proposition,
            "additional_context": business_profile.additional_context,
            "owner_name": business_profile.owner_name,
            "owner_designation": business_profile.owner_designation,
            "phone_number": business_profile.phone_number,
            "landline_number": business_profile.landline_number
        }

    # If it's an AI prompt, we use the generate function
    if template.is_ai_prompt == 1:
        email_text = generate_personalized_email(template.body, lead_data, business_profile=bp_data)
    else:
        # Standard template replace
        email_text = template.body
        for k, v in lead_data.items():
            if v:
                email_text = email_text.replace(f"{{{{{k}}}}}", str(v))

    return {"email_body": email_text}
