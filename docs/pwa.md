# PWA

The frontend PWA configuration is in `frontend/public/manifest.json` and `frontend/public/sw.js`. The service worker is registered from `frontend/src/main.tsx` in production builds.

## Offline behavior

- The app shell and offline page are cached for navigation fallback.
- Static assets use a cache-first/revalidation strategy.
- API requests and non-GET requests are not cached or queued. Actions taken offline are not reported as successful.
- When a new service worker is available, the app presents an update prompt.

## Install and push

- Supported browsers can install the app; iOS Safari shows Add to Home Screen guidance.
- Push subscription routes are under `/api/v1/push`. The API reports VAPID configuration and stores subscriptions; push delivery is not implemented.
