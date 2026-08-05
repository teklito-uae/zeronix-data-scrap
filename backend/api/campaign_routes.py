from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, timezone

from database import models
from database.database import get_db

router = APIRouter(tags=["Campaigns"])

class CampaignCreate(BaseModel):
    name: str
    mailbox_id: int
    template_id: int
    target_category: Optional[str] = None
    target_status: str = "qualified"
    limit: int = 0 # 0 means unlimited

@router.get("/")
def list_campaigns(db: Session = Depends(get_db)):
    campaigns = db.query(models.Campaign).order_by(models.Campaign.id.desc()).all()
    result = []
    for c in campaigns:
        recipients_count = db.query(models.CampaignRecipient).filter(models.CampaignRecipient.campaign_id == c.id).count()
        sent_count = db.query(models.CampaignRecipient).filter(models.CampaignRecipient.campaign_id == c.id, models.CampaignRecipient.status == "sent").count()
        
        result.append({
            "id": c.id,
            "name": c.name,
            "type": c.type,
            "status": c.status,
            "mailbox_id": c.mailbox_id,
            "total_recipients": recipients_count,
            "sent_count": sent_count
        })
    return result

@router.post("/")
def create_campaign(data: CampaignCreate, db: Session = Depends(get_db)):
    # 1. Create Campaign
    campaign = models.Campaign(
        name=data.name,
        type="one-time",
        status="active",
        mailbox_id=data.mailbox_id
    )
    db.add(campaign)
    db.commit()
    db.refresh(campaign)
    
    # 2. Create Step
    step = models.CampaignStep(
        campaign_id=campaign.id,
        template_id=data.template_id,
        step_order=1,
        delay_days=0
    )
    db.add(step)
    db.commit()
    db.refresh(step)
    
    # 3. Find Leads
    query = db.query(models.MapsListing).filter(
        models.MapsListing.status == data.target_status,
        models.MapsListing.email != None,
        models.MapsListing.email != ""
    )
    
    if data.target_category:
        query = query.filter(models.MapsListing.category == data.target_category)
        
    if data.limit > 0:
        query = query.limit(data.limit)
        
    leads = query.all()
    
    # 4. Create Recipients
    for lead in leads:
        recipient = models.CampaignRecipient(
            campaign_id=campaign.id,
            listing_id=lead.id,
            status="pending",
            current_step_id=step.id
        )
        db.add(recipient)
        
    db.commit()
    
    from api.scheduler_service import resume_scheduler
    resume_scheduler()
    
    return {"success": True, "campaign_id": campaign.id, "recipients_queued": len(leads)}

@router.delete("/{id}")
def delete_campaign(id: int, db: Session = Depends(get_db)):
    campaign = db.query(models.Campaign).filter(models.Campaign.id == id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
        
    # Delete tracking, recipients, steps
    recipients = db.query(models.CampaignRecipient).filter(models.CampaignRecipient.campaign_id == id).all()
    for r in recipients:
        db.query(models.EmailTracking).filter(models.EmailTracking.recipient_id == r.id).delete()
        
    db.query(models.CampaignRecipient).filter(models.CampaignRecipient.campaign_id == id).delete()
    db.query(models.CampaignStep).filter(models.CampaignStep.campaign_id == id).delete()
    db.delete(campaign)
    db.commit()
    return {"success": True}

@router.get("/{id}/report")
def get_campaign_report(id: int, db: Session = Depends(get_db)):
    campaign = db.query(models.Campaign).filter(models.Campaign.id == id).first()
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
        
    recipients = db.query(models.CampaignRecipient).filter(models.CampaignRecipient.campaign_id == id).all()
    
    total = len(recipients)
    sent = sum(1 for r in recipients if r.status in ["sent", "opened", "replied"])
    opened = sum(1 for r in recipients if r.status in ["opened", "replied"])
    failed = sum(1 for r in recipients if r.status == "failed")
    pending = sum(1 for r in recipients if r.status == "pending")
    
    recipient_data = []
    for r in recipients:
        tracking = db.query(models.EmailTracking).filter(models.EmailTracking.recipient_id == r.id).first()
        lead = db.query(models.MapsListing).filter(models.MapsListing.id == r.listing_id).first()
        
        recipient_data.append({
            "id": r.id,
            "status": r.status,
            "email": lead.email if lead else "Unknown",
            "name": lead.name if lead else "Unknown",
            "sent_at": tracking.sent_at if tracking else None,
            "opened_at": tracking.opened_at if tracking else None
        })
        
    return {
        "campaign": {
            "id": campaign.id,
            "name": campaign.name,
            "status": campaign.status
        },
        "metrics": {
            "total": total,
            "sent": sent,
            "opened": opened,
            "failed": failed,
            "pending": pending
        },
        "recipients": recipient_data
    }

@router.get("/track/open/{recipient_id}.gif")
def track_email_open(recipient_id: int, db: Session = Depends(get_db)):
    # 1x1 transparent GIF
    transparent_gif = b'GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;'
    
    tracking = db.query(models.EmailTracking).filter(models.EmailTracking.recipient_id == recipient_id).first()
    if tracking and not tracking.opened_at:
        tracking.opened_at = datetime.now(timezone.utc)
        
        recipient = db.query(models.CampaignRecipient).filter(models.CampaignRecipient.id == recipient_id).first()
        if recipient:
            if recipient.status == "sent":
                recipient.status = "opened"
            
            lead = db.query(models.MapsListing).filter(models.MapsListing.id == recipient.listing_id).first()
            if lead:
                lead.score = (lead.score or 0) + 5
                
        db.commit()
        
    return Response(content=transparent_gif, media_type="image/gif")
