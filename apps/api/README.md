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

## Database

The API creates its SQLite database at `DATABASE_PATH` (default `./data/quran-journey.sqlite`). Startup migrations are transactional and idempotent. Use `:memory:` only for isolated tests.
