from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database.database import engine, Base
from database import models # Import models to register them before create_all

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Zeronix Data Scraper API", version="1.0.0")

# Enable CORS for the frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict to your frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from api.scheduler_service import start_scheduler

@app.on_event("startup")
def on_startup():
    start_scheduler()

@app.get("/")
def read_root():
    return {"message": "Welcome to Zeronix Data Scraper API"}

from api.routes import router as api_router
from api.email_routes import router as email_router
from api.business_routes import router as business_router
from api.settings_routes import router as settings_router
from api.campaign_routes import router as campaign_router

app.include_router(api_router, prefix="/api")
app.include_router(email_router, prefix="/api/email")
app.include_router(business_router, prefix="/api/business")
app.include_router(settings_router, prefix="/api")
app.include_router(campaign_router, prefix="/api/campaigns")
