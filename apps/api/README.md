# Quran Journey API

NestJS API backed exclusively by SQLite using better-sqlite3 and Drizzle ORM.

## Reading API

Reading data is partitioned by the authenticated account ID extracted from a verified Bearer access token. The legacy `x-profile-id` header is ignored for authorization.

- `GET /v1/reading/bookmarks` — list saved ayah references.
- `POST /v1/reading/bookmarks` — create `{ "editionId": "hafs-kfgqpc-1441", "surah": 2, "ayah": 255 }`. Repeated requests return the existing bookmark.
- `DELETE /v1/reading/bookmarks/:id` — delete only a bookmark owned by the active profile.
- `GET /v1/reading/progress/:editionId` — retrieve the last position for an edition.
- `PUT /v1/reading/progress/:editionId` — save `{ "pageNumber": 12, "surah": 2, "ayah": 20 }`.

The API persists edition-aware references and reading positions only; it does not duplicate Quran text. The page range is bounded to the 604-page pinned Madinah Mushaf.

## Reading sessions and goals

- `POST /v1/reading/sessions`, `POST /v1/reading/sessions/:id/pages`, and `POST /v1/reading/sessions/:id/finish` manage reading sessions.
- `GET /v1/reading/sessions/daily`, `history`, and `summary` provide local-date reading statistics.
- `GET /v1/reading/goals` and `PUT /v1/reading/goals` manage daily targets (defaults: 5 pages and 15 minutes).

The mobile app records reading activity locally first and queues mutations for offline synchronization.

## Database

The API creates its SQLite database at `DATABASE_PATH` (default `./data/quran-journey.sqlite`). Startup migrations are transactional and idempotent. Use `:memory:` only for isolated tests.

## Offline synchronization

- `POST /v1/reading/sync/batch` accepts 1–100 ordered operations under the authenticated account identity.
- `GET /v1/reading/sync/changes?after=0&limit=100` returns the next ordered page of accepted changes and a stable account-scoped cursor.
- Supported operation types: `bookmark.upsert`, `bookmark.remove`, `progress.save`, `goals.save`, `session.start`, `session.page`, and `session.finish`.
- Batch operations use stable operation IDs and per-account receipts for idempotent retries.
- Progress uses last-write-wins timestamps; bookmark removals use the natural key (edition, surah, ayah).
- Changes created through direct bookmark, progress, goals, and session endpoints are published to the same change feed in the **same SQLite transaction** as each data mutation. A failed feed insert rolls back the mutation.
- The mobile client applies pulled changes in a SQLite transaction and persists its cursor atomically with the data.
- Unauthenticated installations remain local-only. Multi-device synchronization requires an account session and explicit per-installation consent before the local outbox is uploaded.
- Configure `EXPO_PUBLIC_API_URL` in the mobile environment with the API origin. No APK build workflow is part of this project.


## Accounts, device sessions, and authentication

- `POST /v1/auth/register` accepts `{ "email", "password", "displayName?" }`. Passwords must be 12–256 characters.
- `POST /v1/auth/login` accepts email and password.
- `POST /v1/auth/refresh` accepts the current refresh token and rotates it. Refresh tokens are stored only as SHA-256 hashes; replay of a revoked token revokes the user's active refresh sessions.
- `POST /v1/auth/logout` revokes the current device and all refresh sessions bound to it.
- `GET /v1/auth/me` validates a short-lived bearer access token.
- `GET /v1/auth/devices` lists active devices; `DELETE /v1/auth/devices/:id` revokes a device.
- Passwords are stored using scrypt with a per-password random salt. Access tokens use HS256 and expire after 15 minutes; refresh tokens expire after 30 days.
- Set `JWT_ACCESS_SECRET` to a random secret of at least 32 characters before using account endpoints.
- Migrations `0006_accounts_and_devices` and `0007_auth_refresh_device_binding` create account/device tables and bind refresh tokens to their issuing device.

Reading, goals, sessions, and sync endpoints require a Bearer access token and derive their data partition from its authenticated account subject. Each login/register creates or updates a device record; refresh tokens are bound to that device. `GET /v1/auth/devices` lists active devices and `DELETE /v1/auth/devices/:id` revokes a device and its refresh sessions. Access tokens are also rejected after their device is revoked. Configure a strong `JWT_ACCESS_SECRET` and apply API rate limiting at the production ingress before public launch. The Expo client stores tokens in SecureStore, rotates refresh tokens automatically, and sends sync requests only after the user explicitly enables local-data synchronization.
