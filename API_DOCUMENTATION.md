# Rakt Setu — API Documentation

Base URL (local): `http://127.0.0.1:8000`
Interactive OpenAPI / Swagger docs: `http://127.0.0.1:8000/docs`
Authentication: `Authorization: Bearer <JWT>`

## Health & System
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Service metadata & version |
| `GET` | `/health` | Public | Liveness & DB status |
| `GET` | `/ready` | Public | Readiness probe (`200` / `503`) |
| `GET` | `/health/ollama` | Public | Local Ollama availability check |

## Authentication (`/api/v1/auth`)
- `POST /register` — Public signup (`donor` or `organizer` only; rate limited).
- `POST /login` — Email/password login returning JWT + user profile (rate limited).
- `GET /me` — Current authenticated user profile.
- `PUT /profile` — Update own profile fields.
- `POST /update-password` — Change password (validates current password & min length 6).
- `GET /admin/users` — Admin only: list all users.
- `PUT /admin/users/{user_id}/role?role=` — Admin only: validated against `admin`, `organizer`, `donor`, `volunteer`.

## Campaigns (`/api/v1/campaigns`)
- `GET /` — Public list of `live` / `approved` campaigns (supports `search` and `status`).
- `GET /admin/all` — Admin only: all campaigns.
- `GET /organizer/mine` — Organizer only: own campaigns.
- `GET /{campaign_id}` — Campaign detail with computed slot occupancy.
- `POST /` — Organizer only: create campaign (validates `target_count >= 1`, `HH:MM` format, `end_time > start_time`).
- `PUT /{campaign_id}` — Organizer owner only: update campaign.
- `POST /{campaign_id}/approve` — Admin only: mark `live`.
- `POST /{campaign_id}/reject` — Admin only: mark `rejected` with reason.

## Registrations & Queue (`/api/v1/registrations`, `/api/v1/queue`)
- `POST /registrations` — Book a slot with explicit 2-tier consent; auto-waitlists if full.
- `PATCH /registrations/{id}/confirm` — Confirm attendance (re-scores ML probability).
- `PATCH /registrations/{id}/cancel` — Cancel slot & trigger dynamic waitlist promotion.
- `GET /registrations/my` — Donor's registrations & single-use QR tokens.
- `GET /registrations/campaign/{campaign_id}` — Organizer owner only.

## Attendance & QR (`/api/v1/attendance`)
- `POST /check-in` — Volunteer / Organizer: single-use QR verification (rejects duplicates & logs audit event).
- `GET /campaign/{campaign_id}` — Volunteer / Organizer: checked-in records.
- `GET /qr-image/{qr_token}` — Base64 PNG QR image.

## Analytics, Audit, Consent, Telegram, AI Assistant
- `GET /analytics/campaign/{campaign_id}` — Turnout funnel & slot occupancy.
- `GET /analytics/platform/overview` — Admin only platform summary.
- `GET /consent/my`, `POST /consent/update` — Explicit 2-tier consent management.
- `GET /audit`, `GET /audit/activity-feed` — Audit trail inspection.
- `GET /telegram/bot-status`, `POST /telegram/webhook`, `POST /telegram/send-reminder/{reg_id}`, `GET /telegram/logs`.
- `POST /ai-assistant/query` — Organizer campaign assistant (Ollama with rule-based fallback).

## Web Push (`/api/v1/push`)
- `GET /status` — Check whether VAPID keys are configured.
- `GET /vapid-public-key` — Public VAPID key (returns `null` if unconfigured).
- `POST /subscribe` — Authenticated: save/update browser push subscription.
- `POST /unsubscribe` — Authenticated: deactivate subscription.
- `GET /my-subscriptions` — Authenticated: active subscription count (no raw keys returned).
