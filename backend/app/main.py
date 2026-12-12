import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.seeds.seed_data import seed_database
from app.services.telegram_service import telegram_service
from app.services.worker_service import production_worker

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
