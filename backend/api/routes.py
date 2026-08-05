import csv
import io
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, or_
from pydantic import BaseModel
from typing import List, Optional

from database import models, database
from scraper.scraper import scrape_website

router = APIRouter()


# ── Pydantic Schemas ──────────────────────────────────────────────────────────




class MapsListingIn(BaseModel):
    name: str
    category: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    email: Optional[str] = None
    rating: Optional[float] = None
    reviews_count: Optional[int] = None
    maps_url: Optional[str] = None
    source_query: Optional[str] = None
    opening_hours: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = "raw"


class BulkMapsRequest(BaseModel):
    listings: List[MapsListingIn]
    source_query: Optional[str] = None


class StatusUpdate(BaseModel):
    status: str  # raw, qualified, rejected


class DeepCheckRequest(BaseModel):
    url: str





# ── Dashboard Stats ───────────────────────────────────────────────────────────

@router.get("/dashboard/stats")
def get_dashboard_stats(db: Session = Depends(database.get_db)):
    total_maps = db.query(models.MapsListing).count()
    qualified_maps = db.query(models.MapsListing).filter(models.MapsListing.status == "qualified").count()
    raw_maps = db.query(models.MapsListing).filter(models.MapsListing.status == "raw").count()
    rejected_maps = db.query(models.MapsListing).filter(models.MapsListing.status == "rejected").count()

    with_email = db.query(models.MapsListing).filter(models.MapsListing.email.isnot(None), models.MapsListing.email != "").count()
    with_phone = db.query(models.MapsListing).filter(models.MapsListing.phone.isnot(None), models.MapsListing.phone != "").count()
    with_website = db.query(models.MapsListing).filter(models.MapsListing.website.isnot(None), models.MapsListing.website != "").count()

    return {
        "total_maps_listings": total_maps,
        "qualified_maps": qualified_maps,
        "raw_maps": raw_maps,
        "rejected_maps": rejected_maps,
        "with_email": with_email,
        "with_phone": with_phone,
        "with_website": with_website,
    }


# ── Maps Listings ─────────────────────────────────────────────────────────────

@router.post("/maps/listings")
def bulk_create_maps_listings(
    req: BulkMapsRequest, db: Session = Depends(database.get_db)
):
    created = 0
    skipped = 0
    updated = 0
    for item in req.listings:
        # Deduplicate by name + address
        existing = db.query(models.MapsListing).filter(
            models.MapsListing.name == item.name,
            models.MapsListing.address == item.address,
        ).first()
        
        if existing:
            # Update fields if new data is present (like after an extension deep check)
            needs_update = False
            if item.email and item.email != existing.email:
                existing.email = item.email
                needs_update = True
            if item.phone and item.phone != existing.phone:
                existing.phone = item.phone
                needs_update = True
            if item.website and not existing.website:
                existing.website = item.website
                needs_update = True
                
            if needs_update:
                updated += 1
            else:
                skipped += 1
            continue

        listing = models.MapsListing(
            name=item.name,
            category=item.category,
            address=item.address,
            phone=item.phone,
            website=item.website,
            email=item.email,
            rating=item.rating,
            reviews_count=item.reviews_count,
            maps_url=item.maps_url,
            source_query=req.source_query or item.source_query,
            opening_hours=item.opening_hours,
            description=item.description,
            status="raw",
        )
        db.add(listing)
        created += 1

    db.commit()
    return {"created": created, "updated": updated, "skipped": skipped, "total": len(req.listings)}


# NOTE: /maps/listings/export must be defined BEFORE /maps/listings/{listing_id}
# to prevent "export" being matched as a listing_id path parameter.

@router.get("/maps/listings/export")
def export_maps_listings_csv(
    status: Optional[str] = None,
    db: Session = Depends(database.get_db),
):
    query = db.query(models.MapsListing)
    if status:
        query = query.filter(models.MapsListing.status == status)
    listings = query.order_by(desc(models.MapsListing.id)).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "ID", "Name", "Category", "Address", "Phone", "Website", "Email",
        "Rating", "Reviews", "Status", "Source Query", "Maps URL", "Scraped At",
    ])
    for l in listings:
        writer.writerow([
            l.id, l.name, l.category or "", l.address or "",
            l.phone or "", l.website or "", l.email or "", l.rating or "",
            l.reviews_count or "", l.status, l.source_query or "",
            l.maps_url or "", l.scraped_at.isoformat() if l.scraped_at else "",
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=maps_listings.csv"},
    )


@router.get("/maps/listings")
def get_maps_listings(
    search: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    min_rating: Optional[float] = None,
    has_email: Optional[bool] = None,
    has_phone: Optional[bool] = None,
    has_website: Optional[bool] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(database.get_db),
):
    query = db.query(models.MapsListing)

    if search:
        query = query.filter(
            or_(
                models.MapsListing.name.ilike(f"%{search}%"),
                models.MapsListing.address.ilike(f"%{search}%"),
                models.MapsListing.category.ilike(f"%{search}%"),
            )
        )
    if category:
        query = query.filter(models.MapsListing.category.ilike(f"%{category}%"))
    if status:
        query = query.filter(models.MapsListing.status == status)
    if min_rating is not None:
        query = query.filter(models.MapsListing.rating >= min_rating)
    if has_email:
        query = query.filter(models.MapsListing.email.isnot(None), models.MapsListing.email != "")
    if has_phone:
        query = query.filter(models.MapsListing.phone.isnot(None), models.MapsListing.phone != "")
    if has_website:
        query = query.filter(models.MapsListing.website.isnot(None), models.MapsListing.website != "")

    total = query.count()
    listings = query.order_by(desc(models.MapsListing.id)).offset(skip).limit(limit).all()

    return {
        "total": total,
        "listings": [
            {
                "id": l.id,
                "name": l.name,
                "category": l.category,
                "address": l.address,
                "phone": l.phone,
                "website": l.website,
                "email": l.email,
                "rating": l.rating,
                "reviews_count": l.reviews_count,
                "maps_url": l.maps_url,
                "source_query": l.source_query,
                "status": l.status,
                "scraped_at": l.scraped_at.isoformat() if l.scraped_at else None,
            }
            for l in listings
        ],
    }


@router.delete("/maps/listings/{listing_id}")
def delete_maps_listing(listing_id: int, db: Session = Depends(database.get_db)):
    listing = (
        db.query(models.MapsListing)
        .filter(models.MapsListing.id == listing_id)
        .first()
    )
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    db.delete(listing)
    db.commit()
    return {"message": "Deleted successfully"}


@router.put("/maps/listings/{listing_id}/status")
def update_maps_listing_status(
    listing_id: int, req: StatusUpdate, db: Session = Depends(database.get_db)
):
    listing = (
        db.query(models.MapsListing)
        .filter(models.MapsListing.id == listing_id)
        .first()
    )
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    if req.status not in ("raw", "qualified", "rejected"):
        raise HTTPException(status_code=400, detail="Invalid status. Use: raw, qualified, rejected")
    listing.status = req.status
    db.commit()
    return {"message": "Status updated", "status": req.status}


@router.post("/maps/listings/deep-check")
def deep_check_listing_url(req: DeepCheckRequest):
    try:
        data = scrape_website(req.url)
        emails = data.get("emails", [])
        phones = data.get("phones", [])
        return {
            "email": ", ".join(emails) if emails else None,
            "phone": ", ".join(phones) if phones else None
        }
    except Exception as e:
        return {"email": None, "phone": None, "error": str(e)}

@router.post("/maps/listings/{listing_id}/deep-check")
def deep_check_listing(listing_id: int, db: Session = Depends(database.get_db)):
    listing = db.query(models.MapsListing).filter(models.MapsListing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
        
    if not listing.website:
        raise HTTPException(status_code=400, detail="Listing has no website to deep check")

    try:
        data = scrape_website(listing.website)
        emails = data.get("emails", [])
        phones = data.get("phones", [])
        
        email_str = ", ".join(emails) if emails else None
        phone_str = ", ".join(phones) if phones else None
        
        if email_str:
            listing.email = email_str
        if phone_str:
            listing.phone = phone_str
            
        db.commit()
        db.refresh(listing)
        
        return {
            "email": listing.email,
            "phone": listing.phone,
            "message": "Deep check completed"
        }
    except Exception as e:
        return {"email": None, "phone": None, "error": str(e)}
