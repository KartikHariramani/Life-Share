# Rakt Setu — Progressive Web App (PWA) Guide

## 1. Web App Manifest (`frontend/public/manifest.json`)
- **Name / Short Name**: `Rakt Setu`
- **Display**: `standalone` (`orientation: portrait-primary`)
- **Theme / Background Color**: `#B91C1C` / `#FFFFFF`
- **Icons**:
  - `192x192` PNG (`/icons/icon-192.png`, `purpose: any`)
  - `512x512` PNG (`/icons/icon-512.png`, `purpose: any`)
  - `512x512` maskable PNG (`/icons/icon-maskable-512.png`, `purpose: maskable`)
  - `180x180` Apple touch icon (`/icons/apple-touch-icon.png`)
  - SVG favicon (`/favicon.svg`)

## 2. Service Worker Architecture (`frontend/public/sw.js`)
- **Versioning**: `raktsetu-v1.0.0` (`-shell` and `-static` caches).
- **Pre-caching**: App shell, `offline.html`, manifest, and icon assets.
- **Navigation Strategy**: Network-first, falling back to cached `index.html` or `offline.html`.
- **Static Assets Strategy**: Stale-while-revalidate for JS/CSS/images/icons.
- **Strict Privacy Exclusion**: Requests to `/api/*`, `/health`, `/ready`, `/docs`, cross-origin requests, and non-GET requests are **never** cached by the Service Worker.
- **Safe Updates**: New Service Workers wait until the user clicks **Update Now** in the top update banner (`SKIP_WAITING`). Old caches are deleted automatically on `activate`.
- **Registration Scope**: Registered in production builds (`import.meta.env.PROD`) inside `frontend/src/main.tsx`.

## 3. Offline Experience
- Displays an amber offline banner (`NetworkBanner.tsx`) showing the last online sync time.
- Falls back to `offline.html` when navigating without a cached shell.
- Live campaign registrations and mutations are **never** silently queued or marked successful offline.

## 4. Installation Support (`InstallPrompt.tsx`)
- Captures `beforeinstallprompt` on supported Chromium/Android browsers and renders a working **Install App** button.
- Detects standalone installed state (`display-mode: standalone` / `navigator.standalone`) and hides the prompt when already installed.
- Provides explicit **Share → Add to Home Screen** guidance on iOS Safari.

## 5. Web Push Notifications Status
- Backend subscription storage endpoints exist under `/api/v1/push/*` (`PushSubscription` table).
- Service Worker handles `push` and `notificationclick` events with safe deep linking.
- **Current status**: VAPID keys (`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`) are **not configured** in the local environment, so live browser push delivery is **unverified** until the client supplies VAPID keys and HTTPS hosting.
