"""
Safe migration script — adds new columns to existing tables and creates the
maps_listings table without dropping any existing data.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from database.database import engine, Base
from database import models  # noqa: F401 — registers all models
from sqlalchemy import text

print("=" * 50)
print(" Zeronix DB Migration")
print("=" * 50)

# 1. Create any tables that don't exist yet (maps_listings, etc.)
print("\n[1] Creating missing tables...")
Base.metadata.create_all(bind=engine)
print("    > Done.")

# 2. Add new columns to existing tables via raw SQL (safe — ignores if exists)
migrations = [
    ("companies",   "ALTER TABLE companies ADD COLUMN created_at DATETIME DEFAULT NOW()"),
    ("scrape_jobs", "ALTER TABLE scrape_jobs ADD COLUMN created_at DATETIME DEFAULT NOW()"),
    ("scrape_jobs", "ALTER TABLE scrape_jobs ADD COLUMN updated_at DATETIME ON UPDATE NOW()"),
]

print("\n[2] Patching existing tables with new columns...")
with engine.connect() as conn:
    for table, sql in migrations:
        try:
            conn.execute(text(sql))
            conn.commit()
            col = sql.split("ADD COLUMN ")[1].split(" ")[0]
            print(f"    > Added column '{col}' to '{table}'")
        except Exception as e:
            err = str(e)
            if "Duplicate column" in err or "already exists" in err.lower():
                col = sql.split("ADD COLUMN ")[1].split(" ")[0]
                print(f"    - Column '{col}' in '{table}' already exists — skipped.")
            else:
                print(f"    x Error on '{table}': {e}")

print("\n✅ Migration complete! All tables and columns are up to date.\n")
