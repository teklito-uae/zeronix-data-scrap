from sqlalchemy import Column, Integer, String, Text, Float, ForeignKey, JSON, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from .database import Base

class MapsListing(Base):
    __tablename__ = "maps_listings"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    category = Column(String(191), nullable=True, index=True)
    address = Column(Text, nullable=True)
    phone = Column(String(100), nullable=True)
    website = Column(String(500), nullable=True)
    rating = Column(Float, nullable=True)
    reviews_count = Column(Integer, nullable=True)
    maps_url = Column(String(1000), nullable=True)
    source_query = Column(String(500), nullable=True)
    opening_hours = Column(Text, nullable=True)
    email = Column(String(255), nullable=True)
    description = Column(Text, nullable=True)
    status = Column(String(50), default="raw", index=True)  # raw, qualified, rejected
    score = Column(Integer, default=0) # Lead score based on engagement
    scraped_at = Column(DateTime(timezone=True), server_default=func.now())

class Mailbox(Base):
    __tablename__ = "mailboxes"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True)
    provider = Column(String(50), default="smtp") # smtp, oauth_gmail, oauth_outlook
    # SMTP / IMAP fields
    smtp_host = Column(String(255), nullable=True)
    smtp_port = Column(Integer, nullable=True)
    smtp_user = Column(String(255), nullable=True)
    smtp_pass = Column(String(255), nullable=True)
    imap_host = Column(String(255), nullable=True)
    imap_port = Column(Integer, nullable=True)
    # Settings
    daily_limit = Column(Integer, default=100)
    cool_off_seconds = Column(Integer, default=300) # wait between emails
    status = Column(String(50), default="active") # active, error

class EmailTemplate(Base):
    __tablename__ = "email_templates"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    subject = Column(String(500), nullable=False)
    body = Column(Text, nullable=False)
    is_ai_prompt = Column(Integer, default=0) # 1 if used as a prompt template

class Campaign(Base):
    __tablename__ = "campaigns"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    type = Column(String(50), default="one-time") # one-time, drip, follow-up
    status = Column(String(50), default="draft") # draft, active, paused, completed
    mailbox_id = Column(Integer, ForeignKey("mailboxes.id"), nullable=True)

class CampaignStep(Base):
    __tablename__ = "campaign_steps"
    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"))
    template_id = Column(Integer, ForeignKey("email_templates.id"))
    step_order = Column(Integer, default=1)
    delay_days = Column(Integer, default=0)

class CampaignRecipient(Base):
    __tablename__ = "campaign_recipients"
    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"))
    listing_id = Column(Integer, ForeignKey("maps_listings.id"))
    status = Column(String(50), default="pending") # pending, sent, failed, replied, bounced
    current_step_id = Column(Integer, ForeignKey("campaign_steps.id"), nullable=True)

class EmailTracking(Base):
    __tablename__ = "email_tracking"
    id = Column(Integer, primary_key=True, index=True)
    recipient_id = Column(Integer, ForeignKey("campaign_recipients.id"))
    message_id = Column(String(255), nullable=True) # SMTP message-id
    sent_at = Column(DateTime(timezone=True), server_default=func.now())
    opened_at = Column(DateTime(timezone=True), nullable=True)
    clicked_at = Column(DateTime(timezone=True), nullable=True)
    replied_at = Column(DateTime(timezone=True), nullable=True)

class BusinessProfile(Base):
    __tablename__ = "business_profile"
    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(255), nullable=False)
    website = Column(String(500), nullable=True)
    industry = Column(String(255), nullable=True)
    target_audience = Column(String(500), nullable=True)
    services_list = Column(Text, nullable=True)
    value_proposition = Column(Text, nullable=True)
    additional_context = Column(Text, nullable=True)
    owner_name = Column(String(255), nullable=True)
    owner_designation = Column(String(255), nullable=True)
    phone_number = Column(String(100), nullable=True)
    landline_number = Column(String(100), nullable=True)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class AppSettings(Base):
    __tablename__ = "app_settings"
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(100), unique=True, index=True)
    value = Column(String(1000), nullable=True)
