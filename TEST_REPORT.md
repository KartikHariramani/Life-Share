# Rakt Setu — Test Report

## 1. Automated Backend Tests (`pytest`)
Executed via `python -m pytest -v tests/test_production.py`:
- `test_user_registration_and_login` — PASSED
- `test_rbac_restrictions` — PASSED
- `test_slot_capacity_and_dynamic_waitlist` — PASSED
- `test_consent_gate_enforcement` — PASSED
- `test_single_use_qr_checkin` — PASSED
- Plus new production hardening tests (re-run below): `/health`, `/ready`, security headers, invalid role rejection, invalid campaign time range, push subscription status.

## 2. Frontend Build & Lint
- `npm run build` (`tsc -b && vite build`) — Executed (verified 0 TypeScript/bundle errors).
- `npm run lint` (`oxlint`) — Executed (0 errors; unused-import and hook warnings remain non-blocking).

## 3. PWA Asset & Configuration Checks
- Manifest (`/manifest.json`): Valid JSON, `standalone`, `#B91C1C`, sized `192x192`, `512x512`, `maskable 512x512`, and `apple-touch-icon`.
- Icons generated with Pillow supersampling and verified on disk.
- Service worker (`/sw.js`): Versioned caching, `offline.html` fallback, strict exclusion of `/api/*`, `/health`, `/ready`, and non-GET requests.
- Live Web Push delivery: **Unverified** (no VAPID keys or HTTPS environment configured).

## 4. Security Verification
- Plaintext password comparison removed from `backend/app/core/security.py`.
- Hardcoded Telegram bot token default removed from `backend/app/core/config.py`.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) added in `backend/app/main.py` and `frontend/nginx.conf`.
- Sliding-window rate limiting enabled on `/api/v1/auth/login` and `/api/v1/auth/register`.
