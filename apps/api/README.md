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

The mobile app currently records sessions locally in SQLite for offline use. These API endpoints are available for a future sync layer; local sessions are not automatically uploaded.

### Daily reading goals

- GET /v1/reading/goals — retrieve the profile targets (defaults to 5 pages and 15 minutes).
- PUT /v1/reading/goals — save { targetPages: 10, targetMinutes: 20 }.
- Goals are scoped by x-profile-id; pages are limited to 1–604 and minutes to 1–1440.

The mobile app stores goals locally in SQLite. Goal progress and reading streaks are calculated on-device from completed local reading sessions; they are not synced to the API yet.

## Database

The API creates its SQLite database at `DATABASE_PATH` (default `./data/quran-journey.sqlite`). Startup migrations are transactional and idempotent. Use `:memory:` only for isolated tests.
