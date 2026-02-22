from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from app.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False},
    echo=False,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all tables (new installs) then run safe migrations (upgrades)."""
    from app.models import user, server, template, monitoring, settings as settings_model  # noqa
    # Create any brand-new tables
    Base.metadata.create_all(bind=engine)
    # Safely add missing columns/tables to existing DBs
    from app.utils.migrate import run_migrations
    run_migrations(engine)
