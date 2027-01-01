# Quran Journey API

NestJS API backed exclusively by SQLite using better-sqlite3 and Drizzle ORM.

## Reading API

Reading data is currently partitioned by the `x-profile-id` request header (defaults to `default`). This is a compatibility partition, **not authentication or authorization**. Do not expose these endpoints as a multi-user service until bearer authentication and account ownership are implemented.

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

- `POST /v1/reading/sync/batch` accepts 1–100 ordered operations under the `x-profile-id` partition.
- `GET /v1/reading/sync/changes?after=0&limit=100` returns the next ordered page of accepted changes and a stable profile-scoped cursor.
- Supported operation types: `bookmark.upsert`, `bookmark.remove`, `progress.save`, `goals.save`, `session.start`, `session.page`, and `session.finish`.
- Batch operations use stable operation IDs and per-profile receipts for idempotent retries.
- Progress uses last-write-wins timestamps; bookmark removals use the natural key (edition, surah, ayah).
- Changes created through the direct bookmark and progress CRUD endpoints are now published to the same change feed in the **same SQLite transaction** as the data mutation. A failed feed insert rolls back the mutation.
- Direct goals and session CRUD event publication remains a follow-up task; the mobile client currently uses the batch endpoint for those offline-first mutations.
- The mobile client applies pulled changes in a SQLite transaction and persists its cursor atomically with the data.
- Each anonymous installation has a distinct profile partition. This value is not a credential and does not enable secure multi-device account synchronization.
- Configure `EXPO_PUBLIC_API_URL` in the mobile environment with the API origin. No APK build workflow is part of this project.


## Accounts and authentication (initial backend foundation)

- `POST /v1/auth/register` accepts `{ "email", "password", "displayName?" }`. Passwords must be 12–256 characters.
- `POST /v1/auth/login` accepts email and password.
- `POST /v1/auth/refresh` accepts the current refresh token and rotates it. Refresh tokens are stored only as SHA-256 hashes; replay of a revoked token revokes the user's active refresh sessions.
- `POST /v1/auth/logout` revokes the submitted refresh token.
- `GET /v1/auth/me` validates a short-lived bearer access token.
- Passwords are stored using scrypt with a per-password random salt. Access tokens use HS256 and expire after 15 minutes; refresh tokens expire after 30 days.
- Set `JWT_ACCESS_SECRET` to a random secret of at least 32 characters before using account endpoints.
- Migration `0006_accounts_and_devices` creates account, refresh-token and device registry tables.

**Security boundary:** this is the initial account/authentication foundation only. Existing reading and sync endpoints still accept the legacy `x-profile-id` partition header and have not yet been migrated to authenticated account ownership. Do not treat account registration as enabling secure multi-device synchronization until the next authorization and device-linking phase is complete. Device registry schema exists, but device registration/revocation APIs are not yet exposed.
