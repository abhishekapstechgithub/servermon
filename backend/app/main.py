from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.config import settings
from app.database import init_db
from app.auth.auth import hash_password
from app.routes import auth, users, servers, monitoring, settings as settings_router
from app.routes.templates import router as templates_router, assign_router
from app.routes.alerts import router as alerts_router
from app.routes.tags import router as tags_router
from app.routes.system import router as system_router
from app.routes.websocket import router as ws_router
from app.scheduler.scheduler import start_scheduler, stop_scheduler
from app.utils.logger import get_logger

logger = get_logger("main")

# Feature 14 — Rate limiting (graceful fallback if slowapi not installed)
try:
    from slowapi import Limiter, _rate_limit_exceeded_handler
    from slowapi.util import get_remote_address
    from slowapi.errors import RateLimitExceeded
    limiter = Limiter(key_func=get_remote_address)
    RATE_LIMIT_ENABLED = True
except ImportError:
    limiter = None
    RATE_LIMIT_ENABLED = False
    logger.warning("slowapi not installed — rate limiting disabled")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    _create_default_admin()
    start_scheduler()
    logger.info("ServerMon v2.0 started ✓")
    yield
    stop_scheduler()
    logger.info("ServerMon stopped")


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
            logger.info("Default admin created (admin / admin123)")
    finally:
        db.close()


app = FastAPI(
    title="ServerMon API",
    description="Production-ready server monitoring platform",
    version="2.0.0",
    lifespan=lifespan,
    redirect_slashes=False,
)

if RATE_LIMIT_ENABLED:
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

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
app.include_router(alerts_router)
app.include_router(tags_router)
app.include_router(system_router)
app.include_router(ws_router)


@app.get("/health")
def health():
    return {"status": "ok", "version": "2.0.0"}
