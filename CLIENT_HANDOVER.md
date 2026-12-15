# Rakt Setu — Client Handover Document

## 1. Delivered Product Summary
Rakt Setu (*"Connecting Lives, One Drop at a Time"*) is a blood donation campaign mobilisation and turnout platform built with React/TypeScript/Vite (PWA) and FastAPI/SQLAlchemy.

## 2. Features Delivered & Verified
- Complete rebranding from Life Share to Rakt Setu with deep-red healthcare visual identity.
- Redesigned Landing Page (live DB stats, interactive ABO/Rh compatibility guide, 4-role overview, campaign cards).
- Redesigned Login & Registration pages with validation, password visibility toggle, and loading states.
- Full 4-role RBAC architecture: **Admin**, **Organizer**, **Donor**, **Volunteer**.
- Campaign creation, admin approval/rejection, time-slot booking, waitlist auto-promotion, ML turnout scoring, consent-gated Telegram notifications, single-use QR check-in, and immutable audit logs.
- Progressive Web App (PWA): `manifest.json`, sized PNG/maskable/Apple icons, versioned Service Worker with strict API/privacy cache exclusion, offline fallback page, network status banner, safe update prompt, mobile bottom nav, and native install prompt.
- Backend security hardening: constant-time password verification (plaintext fallback removed), role validation, campaign input validation, security headers middleware, auth rate limiting (`30 req/min/IP`), `/ready` probe, generic global error handler, and removed hardcoded Telegram bot token default.
- Containerized deployment files: `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, and `docker-compose.yml`.

## 3. Existing Demo Accounts (Local SQLite DB)
- **Admin**: `admin@lifeshare.org` / `admin123`
- **Organizer**: `organizer@lifeshare.org` / `organizer123`
- **Volunteer**: `volunteer@lifeshare.org` / `volunteer123`

> Change all demo passwords and rotate `JWT_SECRET`, `SECRET_KEY`, and `TELEGRAM_BOT_TOKEN` before exposing to production traffic.

## 4. Features Outside Original Repo Scope / Not Implemented
- Hospital blood banking, blood unit inventory/expiry management, and emergency hospital blood request workflows are not part of the original R2-P3 codebase and remain unimplemented.
- Forgot/reset password email flow requires an external SMTP/email provider (not configured).
- Live Web Push delivery requires VAPID keys and HTTPS hosting.

## 5. Known Production Blockers to Address Before Go-Live
1. Provision managed **PostgreSQL** (`DATABASE_URL`) instead of local SQLite.
2. Rotate `JWT_SECRET` and `SECRET_KEY` and set explicit production `CORS_ORIGINS`.
3. Configure HTTPS hosting (required for Service Worker & Web Push).
4. Review privacy/data-protection compliance (e.g. DPDP Act 2023 in India) with legal counsel.
5. Configure VAPID keys if browser push notifications are required.
