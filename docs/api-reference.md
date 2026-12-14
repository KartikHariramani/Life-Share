# API Reference

Local API base URL: `http://127.0.0.1:8000/api/v1`. Include `Authorization: Bearer <token>` on authenticated requests. `/docs` provides API service information.

## System

| Method | Path | Access |
| --- | --- | --- |
| GET | `/` | Public service metadata |
| GET | `/health` | Public liveness and database status |
| GET | `/ready` | Public readiness |
| GET | `/health/ollama` | Public Ollama status |

## Routes

| Method | Path | Access / purpose |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/login` | Public signup and login |
| GET | `/auth/me` | Current profile |
| PUT | `/auth/profile` | Update current profile |
| POST | `/auth/update-password` | Change current password |
| GET | `/auth/admin/users` | Admin: list users |
| PUT | `/auth/admin/users/{user_id}/role?role=` | Admin: change a role |
| GET | `/campaigns` | Public campaign discovery; supports `search` and `status` |
| GET | `/campaigns/{campaign_id}` | Campaign details and slot counts |
| GET | `/campaigns/admin/all` | Admin: all campaigns |
| GET | `/campaigns/organizer/mine` | Organizer: own campaigns |
| POST, PUT | `/campaigns`, `/campaigns/{campaign_id}` | Organizer: create or edit campaigns |
| POST | `/campaigns/{campaign_id}/approve`, `/campaigns/{campaign_id}/reject` | Admin: review campaigns |
| POST | `/registrations` | Donor: register for a slot |
| GET | `/registrations/my` | Current donor: registrations |
| GET | `/registrations/campaign/{campaign_id}` | Organizer: campaign registrations |
| PATCH | `/registrations/{id}/confirm`, `/registrations/{id}/cancel` | Confirm or cancel a registration |
| GET | `/consent/my` | Read current user's consent records |
| POST | `/consent/update` | Update current user's communication consent |
| POST | `/predictions/score/{registration_id}` | Recalculate an attendance score |
| POST | `/queue/rebalance/{campaign_id}` | Promote a waitlisted registration; optional `slot_time` query |
| POST | `/attendance/check-in` | Volunteer or organizer: validate a QR pass |
| GET | `/attendance/campaign/{campaign_id}` | Volunteer or organizer: attendance list |
| GET | `/attendance/qr-image/{qr_token}` | Authenticated: QR image data URL |
| GET | `/analytics/campaign/{campaign_id}` | Admin or campaign owner: campaign metrics |
| GET | `/analytics/platform/overview` | Admin: platform metrics |
| GET | `/audit`, `/audit/activity-feed` | Admin logs; admin or organizer activity feed |
| GET | `/telegram/bot-status`, `/telegram/logs` | Bot status and message logs |
| POST | `/telegram/webhook` | Telegram update webhook |
| POST | `/telegram/send-reminder/{registration_id}` | Organizer: send a reminder |
| POST | `/ai-assistant/query` | Organizer: campaign assistant |
| GET | `/push/status`, `/push/vapid-public-key`, `/push/my-subscriptions` | Push status and current subscriptions |
| POST | `/push/subscribe`, `/push/unsubscribe` | Save or deactivate a push subscription |

Request and response bodies are JSON. The frontend client is in `frontend/src/services/api.ts`.
