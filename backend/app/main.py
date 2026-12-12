import asyncio
import logging
import time
from collections import defaultdict, deque
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.seeds.seed_data import seed_database
from app.services.telegram_service import telegram_service
from app.services.worker_service import production_worker

logger = logging.getLogger(__name__)

# In-memory sliding-window rate limiter for authentication endpoints
_AUTH_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_AUTH_RATE_LIMIT = 30  # requests per window
_AUTH_RATE_WINDOW = 60.0  # seconds

# Routers
from app.api.auth import router as auth_router
from app.api.campaigns import router as campaigns_router
from app.api.registrations import router as registrations_router
from app.api.consent import router as consent_router
from app.api.predictions import router as predictions_router
from app.api.queue import router as queue_router
from app.api.telegram import router as telegram_router
from app.api.attendance import router as attendance_router
from app.api.analytics import router as analytics_router
from app.api.audit import router as audit_router
from app.api.ai_assistant import router as ai_assistant_router
from app.api.push import router as push_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB schema
    Base.metadata.create_all(bind=engine)
    
    # Auto-seed initial baseline fixtures if not initialized
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

    # Start live Telegram Bot Polling Worker & Background Automation Worker
    polling_task = asyncio.create_task(telegram_service.start_polling_loop())
    worker_task = asyncio.create_task(production_worker.start())
        
    yield

    # Cleanup
    telegram_service.stop_polling()
    production_worker.stop()
    polling_task.cancel()
    worker_task.cancel()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Rakt Setu: Connecting Lives, One Drop at a Time — Intelligent Blood Donation Mobilisation & Turnout Platform API",
    lifespan=lifespan
)

# CORS Middleware supporting custom domains and netlify preview apps
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"^https?://([a-zA-Z0-9_-]+\.)?netlify\.app$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Include API Routers under /api/v1
app.include_router(auth_router, prefix=settings.API_V1_STR)
app.include_router(campaigns_router, prefix=settings.API_V1_STR)
app.include_router(registrations_router, prefix=settings.API_V1_STR)
app.include_router(consent_router, prefix=settings.API_V1_STR)
app.include_router(predictions_router, prefix=settings.API_V1_STR)
app.include_router(queue_router, prefix=settings.API_V1_STR)
app.include_router(telegram_router, prefix=settings.API_V1_STR)
app.include_router(attendance_router, prefix=settings.API_V1_STR)
app.include_router(analytics_router, prefix=settings.API_V1_STR)
app.include_router(audit_router, prefix=settings.API_V1_STR)
app.include_router(ai_assistant_router, prefix=settings.API_V1_STR)
app.include_router(push_router, prefix=settings.API_V1_STR)


@app.middleware("http")
async def security_headers_and_rate_limit(request: Request, call_next):
    # Rate limit auth login/register endpoints
    if request.url.path in (
        f"{settings.API_V1_STR}/auth/login",
        f"{settings.API_V1_STR}/auth/register",
    ):
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        bucket = _AUTH_RATE_BUCKETS[client_ip]
        while bucket and now - bucket[0] > _AUTH_RATE_WINDOW:
            bucket.popleft()
        if len(bucket) >= _AUTH_RATE_LIMIT:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many authentication attempts. Please try again shortly."},
                headers={"Retry-After": "60"},
            )
        bucket.append(now)

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(), geolocation=()"
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred. Please try again later."},
    )

@app.get("/")
def root():
    return {
        "app": "Rakt Setu",
        "tagline": "Connecting Lives, One Drop at a Time",
        "status": "online",
        "version": settings.VERSION,
        "docs_url": "/docs"
    }

@app.get("/health")
def health_check():
    db_status = "disconnected"
    try:
        db = SessionLocal()
        db.execute(Base.metadata.tables["profiles"].select().limit(1))
        db_status = "connected"
        db.close()
    except Exception:
        db_status = "error"
    return {"status": "ok", "database": db_status}

@app.get("/ready")
def readiness_check():
    try:
        db = SessionLocal()
        db.execute(Base.metadata.tables["profiles"].select().limit(1))
        db.close()
        return {"ready": True, "database": "connected"}
    except Exception:
        return JSONResponse(status_code=503, content={"ready": False, "database": "unavailable"})

@app.get("/health/ollama")
async def health_ollama():
    from app.services.ollama_service import ollama_service
    import httpx
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            res = await client.get(f"{ollama_service.base_url}/api/tags")
            if res.status_code == 200:
                models = [m["name"] for m in res.json().get("models", [])]
                if any(ollama_service.model in m for m in models) or f"{ollama_service.model}:latest" in models:
                    return {"available": True, "model": ollama_service.model}
                else:
                    return {"available": False, "model": ollama_service.model, "error": "Configured Qwen model is unavailable."}
            return {"available": False, "model": ollama_service.model, "error": f"Ollama returned HTTP {res.status_code}"}
    except Exception as e:
        return {"available": False, "model": ollama_service.model, "error": "Backend cannot reach Ollama server."}
