from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from sqlalchemy.orm import Session
from datetime import datetime, timezone
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from database import models
from database.database import SessionLocal
from ai.email_optimizer import generate_personalized_email

def get_bp_data(db: Session):
    business_profile = db.query(models.BusinessProfile).first()
    if not business_profile:
        return None
    return {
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

def process_campaign_emails():
    print("Running Campaign Dispatcher...")
    db = SessionLocal()
    try:
        # 1. Find all active campaigns
        active_campaigns = db.query(models.Campaign).filter(models.Campaign.status == "active").all()
        
        if len(active_campaigns) == 0:
            print("No active campaigns found. Pausing dispatcher.")
            try:
                scheduler.pause_job('campaign_dispatcher')
            except Exception:
                pass
            return
            
        bp_data = get_bp_data(db)
        
        for campaign in active_campaigns:
            mailbox = db.query(models.Mailbox).filter(models.Mailbox.id == campaign.mailbox_id).first()
            if not mailbox or mailbox.status != "active":
                continue
                
            # Rate limiting logic
            today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
            
            sent_today = db.query(models.EmailTracking).join(
                models.CampaignRecipient, models.EmailTracking.recipient_id == models.CampaignRecipient.id
            ).join(
                models.Campaign, models.CampaignRecipient.campaign_id == models.Campaign.id
            ).filter(
                models.Campaign.mailbox_id == mailbox.id,
                models.EmailTracking.sent_at >= today
            ).count()
            
            if sent_today >= mailbox.daily_limit:
                print(f"Mailbox {mailbox.email} reached daily limit ({sent_today}/{mailbox.daily_limit})")
                continue
                
            # Cool off logic
            latest_email = db.query(models.EmailTracking).join(
                models.CampaignRecipient, models.EmailTracking.recipient_id == models.CampaignRecipient.id
            ).join(
                models.Campaign, models.CampaignRecipient.campaign_id == models.Campaign.id
            ).filter(
                models.Campaign.mailbox_id == mailbox.id
            ).order_by(models.EmailTracking.sent_at.desc()).first()
            
            if latest_email and latest_email.sent_at:
                sent_at = latest_email.sent_at
                if sent_at.tzinfo is None:
                    sent_at = sent_at.replace(tzinfo=timezone.utc)
                    
                time_diff = (datetime.now(timezone.utc) - sent_at).total_seconds()
                if time_diff < mailbox.cool_off_seconds:
                    print(f"Mailbox {mailbox.email} cooling off... ({int(time_diff)}s / {mailbox.cool_off_seconds}s)")
                    continue
            
            # Ready to send an email!
            recipient = db.query(models.CampaignRecipient).filter(
                models.CampaignRecipient.campaign_id == campaign.id,
                models.CampaignRecipient.status == "pending"
            ).first()
            
            if not recipient:
                # No more pending recipients, check if we should mark campaign completed
                remaining = db.query(models.CampaignRecipient).filter(
                    models.CampaignRecipient.campaign_id == campaign.id,
                    models.CampaignRecipient.status == "pending"
                ).count()
                if remaining == 0:
                    campaign.status = "completed"
                    db.commit()
                continue
                
            step = db.query(models.CampaignStep).filter(models.CampaignStep.id == recipient.current_step_id).first()
            if not step:
                continue
                
            template = db.query(models.EmailTemplate).filter(models.EmailTemplate.id == step.template_id).first()
            lead = db.query(models.MapsListing).filter(models.MapsListing.id == recipient.listing_id).first()
            
            if not template or not lead or not lead.email:
                recipient.status = "failed"
                db.commit()
                continue
            
            lead_data = {
                "name": lead.name,
                "company_name": lead.name,
                "category": lead.category,
                "address": lead.address,
                "website": lead.website,
                "description": lead.description
            }
            
            try:
                if template.is_ai_prompt == 1:
                    email_body = generate_personalized_email(template.body, lead_data, business_profile=bp_data)
                    subject = f"{lead.name} - Partnership Opportunity" 
                else:
                    email_body = template.body
                    for k, v in lead_data.items():
                        if v: email_body = email_body.replace(f"{{{{{k}}}}}", str(v))
                    subject = template.subject
                    for k, v in lead_data.items():
                        if v: subject = subject.replace(f"{{{{{k}}}}}", str(v))
                
                # Send via SMTP
                msg = MIMEMultipart()
                msg['From'] = f"{bp_data.get('owner_name', '')} <{mailbox.email}>" if bp_data and bp_data.get('owner_name') else mailbox.email
                msg['To'] = lead.email
                msg['Subject'] = subject
                
                import os
                backend_url = os.getenv("BACKEND_URL", "http://localhost:8000")
                pixel_url = f"{backend_url}/api/campaigns/track/open/{recipient.id}.gif"
                
                # Convert plain text newlines to HTML breaks and append pixel
                html_body = email_body.replace('\n', '<br>')
                html_body += f'<img src="{pixel_url}" width="1" height="1" style="display:none;" />'
                
                msg.attach(MIMEText(html_body, 'html'))
                
                if mailbox.smtp_port in [465]:
                    server = smtplib.SMTP_SSL(mailbox.smtp_host, mailbox.smtp_port)
                else:
                    server = smtplib.SMTP(mailbox.smtp_host, mailbox.smtp_port)
                    server.starttls()
                
                server.login(mailbox.smtp_user, mailbox.smtp_pass)
                server.send_message(msg)
                server.quit()
                
                # Success!
                recipient.status = "sent"
                tracking = models.EmailTracking(
                    recipient_id=recipient.id,
                    sent_at=datetime.now(timezone.utc)
                )
                db.add(tracking)
                db.commit()
                print(f"✅ Sent email to {lead.email} via {mailbox.email}")
                
            except Exception as e:
                print(f"❌ Failed to send email to {lead.email}: {e}")
                recipient.status = "failed"
                db.commit()
                
    except Exception as e:
        print(f"Error in dispatcher: {e}")
    finally:
        db.close()

scheduler = BackgroundScheduler()

def start_scheduler():
    if not scheduler.running:
        scheduler.add_job(
            process_campaign_emails,
            trigger=IntervalTrigger(seconds=30), # Run every 30 seconds to check queue
            id='campaign_dispatcher',
            name='Dispatch pending emails',
            replace_existing=True
        )
        scheduler.start()
        print("Background scheduler started. Checking queue every 30s.")

def resume_scheduler():
    if scheduler.running:
        try:
            scheduler.resume_job('campaign_dispatcher')
            print("Background dispatcher resumed.")
        except Exception:
            pass
