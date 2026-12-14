# Rakt Setu

Rakt Setu helps organizers run blood donation campaigns and helps donors register, confirm attendance, and check in with a QR pass. It does not provide medical screening or blood bank services.

## Run with Docker

Requirements: Docker and Docker Compose.

```bash
docker compose up --build
```

- Frontend: <http://127.0.0.1:8080>
- API: <http://127.0.0.1:8000>
- API reference: <http://127.0.0.1:8000/docs>

Stop with `Ctrl+C`. `docker compose down` removes the containers and keeps the SQLite volume.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@lifeshare.org` | `admin123` |
| Organizer | `organizer@lifeshare.org` | `organizer123` |
| Donor | `aarav@gmail.com` | `donor123` |
| Volunteer | `volunteer@lifeshare.org` | `volunteer123` |

The API seeds these accounts on first database creation. Change demo passwords and set a private `JWT_SECRET` before exposing a deployment publicly.

## Local development

Run the API from `backend` with Node.js 22 or newer:

```bash
cd backend
npm ci
npm start
```

In another terminal, run the frontend:

```bash
cd frontend
npm ci
npm run dev
```

The frontend dev server is at <http://127.0.0.1:5173>. Local SQLite data is stored at `backend/lifeshare.db` by default.

## Documentation

- [API reference](docs/api-reference.md)
- [Deployment](docs/deployment.md)
- [Progressive web app](docs/pwa.md)
- [Migration verification](docs/verification.md)
