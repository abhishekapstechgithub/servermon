from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.config import settings
from app.database import init_db
from app.auth.auth import hash_password
from app.routes import auth, users, servers, monitoring, settings as settings_router
from app.routes.templates import router as templates_router, assign_router
from app.scheduler.scheduler import start_scheduler, stop_scheduler
from app.utils.logger import get_logger

logger = get_logger("main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    init_db()
    _create_default_admin()
    start_scheduler()
    logger.info("ServerMon started successfully")
    yield
    # Shutdown
    stop_scheduler()
    logger.info("ServerMon shut down")


def _create_default_admin():
    from app.database import SessionLocal
    from app.models.user import User
    db = SessionLocal()
    try:
        if not db.query(User).filter(User.username == "admin").first():
            admin = User(
                username="admin",
                password_hash=hash_password("admin123"),
                role="admin",
                is_active=True,
            )
            db.add(admin)
            db.commit()
            logger.info("Default admin created (username: admin, password: admin123)")
    finally:
        db.close()


app = FastAPI(
    title="ServerMon API",
    description="Production-ready server monitoring application",
    version="1.0.0",
    lifespan=lifespan,
    # Disable automatic trailing-slash redirects (307s break nginx proxy)
    redirect_slashes=False,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(servers.router)
app.include_router(templates_router)
app.include_router(assign_router)
app.include_router(monitoring.router)
app.include_router(settings_router.router)


@app.get("/health")
def health():
    return {"status": "ok", "version": "1.0.0"}
