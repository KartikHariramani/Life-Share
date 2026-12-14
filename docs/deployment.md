# Deployment

## Docker Compose

From the repository root:

```bash
docker compose up --build -d
```

This builds and starts the Node.js API and Nginx-served frontend. The frontend is exposed on port `8080`, the API on `8000`, and SQLite is stored in the `raktsetu_db` volume. Stop the containers with `docker compose down`; this keeps the database volume.

To delete the database volume as well, run `docker compose down -v`.

## Configuration

Copy `.env.example` to `backend/.env` and set backend values. Compose loads this file when present. For a custom frontend API URL, set `VITE_API_URL` in the repository-root `.env` or in the shell before building.

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Secret used to sign authentication tokens. Set a unique, strong value in production. |
| `DATABASE_PATH` | SQLite file path. Compose sets `/app/data/lifeshare.db`; local default is `./lifeshare.db`. |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins. Local ports and Netlify previews are allowed by default. |
| `TELEGRAM_BOT_TOKEN` | Optional Telegram Bot API token; without one, delivery is simulated. |
| `TELEGRAM_BOT_USERNAME` | Optional bot username for links and status. |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Optional Ollama endpoint and model for campaign assistance. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Optional Web Push configuration. |
| `VITE_API_URL` | Frontend build argument for the API base URL, including `/api/v1`. |

The current Node API uses SQLite. Hosting it outside Compose requires persistent storage for the database file. The included Render configuration uses a local path; configure a persistent disk there to retain data across instances or redeploys. PostgreSQL support is not implemented in this backend.

## HTTPS

Use HTTPS when hosting the PWA publicly. Service worker installation and browser push require a secure context.
