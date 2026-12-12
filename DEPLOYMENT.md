# Rakt Setu — Deployment Guide

## 1. Recommended Production Architecture
- **Frontend (PWA)**: Netlify, Vercel, or Docker + Nginx served strictly over **HTTPS**.
- **Backend (API)**: Render, Railway, Fly.io, or Docker container running Uvicorn (`app.main:app`).
- **Database**: Managed PostgreSQL (Supabase or Render Postgres). SQLite (`lifeshare.db`) is intended for local development only.

## 2. Environment Variables

### Backend (`backend/.env` or hosting secret store)
| Variable | Required | Purpose |
| --- | --- | --- |
| `ENVIRONMENT` | Yes | `production` or `development` |
| `DATABASE_URL` | Yes | PostgreSQL connection string (or `sqlite:///./lifeshare.db` locally) |
| `JWT_SECRET` | Yes | Strong random secret (min 32 bytes) used to sign JWTs |
| `SECRET_KEY` | Yes | Strong random secret used to sign QR tokens |
| `CORS_ORIGINS` | Yes | Comma-separated allowed frontend origins (e.g. `https://raktsetu.example.com`) |
| `TELEGRAM_BOT_TOKEN` | Optional | BotFather token; falls back to simulated mode if empty |
| `TELEGRAM_BOT_USERNAME` | Optional | Telegram bot handle without `@` |
| `VAPID_PUBLIC_KEY` | Optional | Required for live Web Push delivery |
| `VAPID_PRIVATE_KEY` | Optional | Required for live Web Push delivery |
| `VAPID_SUBJECT` | Optional | `mailto:support@your-domain.com` |
| `OLLAMA_BASE_URL` | Optional | Local Ollama URL; falls back to templates when unreachable |
| `OLLAMA_MODEL` | Optional | Default `qwen2.5:latest` |

### Frontend (`frontend/.env` or Netlify/Vercel env)
| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Full backend API base URL ending in `/api/v1` |
| `VITE_TELEGRAM_BOT_USERNAME` | Optional | Telegram bot handle for deep links |

## 3. Docker Compose Deployment
```bash
docker compose up --build -d
```
- Backend listens on `:8000` with health check `/health` and readiness probe `/ready`.
- Frontend listens on `:8080` behind Nginx with SPA fallback, security headers, and `no-cache` headers on `sw.js`, `manifest.json`, and `offline.html`.

## 4. Database Migrations & Backups
- Schema SQL for Supabase/PostgreSQL is located at `supabase/migrations/001_initial_schema.sql`.
- FastAPI creates missing tables automatically via SQLAlchemy `Base.metadata.create_all(bind=engine)` on startup.
- For production PostgreSQL, schedule daily `pg_dump` backups and verify restores quarterly.

## 5. PWA HTTPS Requirement
Service workers, installability prompts, and Web Push require **HTTPS** in production (`localhost` / `127.0.0.1` are exempt for local development).
