"""Standalone script to initialize schema and seed Chennai demo data for ResQ-Nova."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.database.session import Base, SessionLocal, engine
from app.services.seed_service import seed_database


def main():
    reset = "--reset" in sys.argv
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        result = seed_database(db, force_reset_demo=reset)
        print("ResQ-Nova seed complete:", result)
    finally:
        db.close()


if __name__ == "__main__":
    main()
