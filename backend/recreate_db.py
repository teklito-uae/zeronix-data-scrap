from database.database import engine
from database.models import ScrapeJob

print("Dropping scrape_jobs table...")
try:
    ScrapeJob.__table__.drop(engine)
    print("Dropped.")
except Exception as e:
    print(e)

print("Recreating tables...")
ScrapeJob.__table__.create(engine)
print("Done.")
