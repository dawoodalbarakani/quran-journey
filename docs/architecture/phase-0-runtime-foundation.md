# Phase 0 Runtime Foundation

## Mobile application
- Expo SDK 59, React Native 0.89.1, React 19.3.0, TypeScript 6.0.3.
- Expo Router route tree under `apps/mobile/src/app`.
- Root SQLite provider initializes a device-local database.
- The initial local bootstrap enables WAL and foreign keys and creates only an app metadata table.
- RTL is enabled at the platform level and the initial theme tokens default to RTL.
- No Quran passage or generated placeholder scripture is included.

## API application
- NestJS 11 REST application with a versioned `/v1` prefix.
- `GET /v1/health` returns a service health response.
- Drizzle ORM with SQLite via `better-sqlite3`.
- Initial connection provider creates the database directory, enables foreign keys, WAL, and a busy timeout.
- API tests cover the health response and SQLite connection pragmas.

## Shared workspace
- `@quran-journey/contracts`: transport contracts.
- `@quran-journey/shared`: platform-neutral types and utilities.
- `@quran-journey/validation`: shared Zod schemas.

## CI
- GitHub Actions installs the pnpm workspace.
- API and shared packages run TypeScript checks.
- API unit/integration tests run on GitHub-hosted Linux.
- Mobile checks Expo SDK dependency compatibility and TypeScript.

## Known follow-up work
- Pin a generated `pnpm-lock.yaml` after the first successful clean install.
- Complete OpenAPI/Swagger setup and API environment configuration.
- Add full versioned migrations and lifecycle management for both SQLite connections.
- Add a device-level Android build and validate the first-launch experience.
- Finish repository-wide lint/format gates.
