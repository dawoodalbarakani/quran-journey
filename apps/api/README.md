# Quran Journey API

NestJS API backed exclusively by SQLite using better-sqlite3 and Drizzle ORM.

## Reading API

Reading data is scoped by the `x-profile-id` request header (defaults to `default` for local single-profile use).

- `GET /v1/reading/bookmarks` — list saved ayah references.
- `POST /v1/reading/bookmarks` — create `{ "editionId": "hafs-kfgqpc-1441", "surah": 2, "ayah": 255 }`. Repeated requests return the existing bookmark.
- `DELETE /v1/reading/bookmarks/:id` — delete only a bookmark owned by the active profile.
- `GET /v1/reading/progress/:editionId` — retrieve the last position for an edition.
- `PUT /v1/reading/progress/:editionId` — save `{ "pageNumber": 12, "surah": 2, "ayah": 20 }`.

The API persists edition-aware references and reading positions only; it does not duplicate Quran text. The page range is bounded to the 604-page pinned Madinah Mushaf.

### Reading sessions and daily statistics

Session mutations are scoped to the same `x-profile-id` header:

- `POST /v1/reading/sessions` — start with `{ "editionId": "hafs-kfgqpc-1441", "pageNumber": 1 }`.
- `POST /v1/reading/sessions/:id/pages` — record a visited page with `{ "pageNumber": 2 }`. Each session counts each page once.
- `POST /v1/reading/sessions/:id/finish` — finish an active session.
- `GET /v1/reading/sessions/daily` — return today's completed session count, distinct pages visited per session, and elapsed duration in milliseconds. An optional `?date=YYYY-MM-DD` selects another day.

The mobile app records sessions locally first and queues lifecycle events for background synchronization when `EXPO_PUBLIC_API_URL` is configured.

### Daily reading goals

- GET /v1/reading/goals — retrieve the profile targets (defaults to 5 pages and 15 minutes).
- PUT /v1/reading/goals — save { targetPages: 10, targetMinutes: 20 }.
- Goals are scoped by x-profile-id; pages are limited to 1–604 and minutes to 1–1440.

The mobile app stores goals locally in SQLite and queues goal changes for the same idempotent sync endpoint. Goal progress and reading streaks are calculated on-device from completed local reading sessions.

## Database

The API creates its SQLite database at `DATABASE_PATH` (default `./data/quran-journey.sqlite`). Startup migrations are transactional and idempotent. Use `:memory:` only for isolated tests.

### Offline synchronization

- `POST /v1/reading/sync/batch` accepts 1–100 ordered operations under the `x-profile-id` partition.
- `GET /v1/reading/sync/changes?after=0&limit=100` returns the next ordered page of accepted changes and a stable `nextCursor`. The cursor is profile-scoped; pass it back unchanged on the next request.
- Supported operations: `bookmark.upsert`, `bookmark.remove`, `progress.save`, `goals.save`, `session.start`, `session.page`, and `session.finish`.
- Every operation includes a stable `operationId`; the API stores a per-profile receipt so retries are idempotent.
- Progress uses last-write-wins based on the client's ISO-8601 `updatedAt` timestamp. Bookmark removals use the natural key (edition, surah, ayah), so they work across devices with different local IDs.
- Each item is validated independently. The response separates `applied`, `duplicates`, and `rejected` operation IDs.
- Configure `EXPO_PUBLIC_API_URL` in the mobile build environment with the API origin (for example, `https://api.example.com`). The mobile worker retries pending operations on app resume and periodically while active.
- The mobile client applies pulled changes in a SQLite transaction and persists the cursor in `app_metadata`; cursor advancement and data application commit atomically. It pulls additional pages until fewer than 100 changes are returned.
- The mobile app generates and persists a distinct `x-profile-id` per installation so unauthenticated installations do not all write into the shared `local` profile. This identifier remains a partition key only, not authentication or proof of ownership.
- The change feed currently contains operations accepted through `/sync/batch`; direct legacy CRUD endpoints do not publish change-feed events. The mobile client uses the batch endpoint for its offline-first writes. Do not expose this sync API to untrusted clients as an authenticated multi-user service until account authentication and authorization are implemented.
