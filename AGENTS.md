# Repository Engineering Guide

## Product and language
- Product working name: Rihla / Quran Journey. The Arabic brand name is provisional.
- The product is Arabic-first and RTL-first. Keep user-facing strings localizable.
- The target platforms are Android and iOS.

## Mandatory stack
- Mobile: Expo + React Native + TypeScript.
- Backend: NestJS + TypeScript.
- Database: SQLite only, using Drizzle ORM and versioned migrations.
- Do not introduce PostgreSQL, Supabase, Flutter, or another database engine.

## Architecture
- Keep mobile and API as separate applications in a pnpm monorepo.
- Share stable contracts, validation schemas, and domain types through packages.
- Keep business rules out of route components and transport controllers.
- Use explicit module boundaries and dependency injection in NestJS.
- Mobile persistence is local SQLite via expo-sqlite; server persistence is a separate SQLite database. They are distinct stores with explicit synchronization contracts.

## Quality
- Use test-driven development for behavior changes: write a failing test, implement the smallest fix, then refactor.
- Add unit tests for domain logic and integration tests for API/database behavior.
- Run formatting, lint, typecheck, and tests before claiming a change is verified.
- Never claim a command or test ran unless execution evidence exists.

## Quran content integrity
- Never fabricate, paraphrase, auto-correct, or synthesize Quranic text.
- Do not use generated placeholder Arabic as Quran text.
- Every Quran content source must have provenance, version, riwaya, script/orthography, diacritics, numbering, and integrity checks documented.
- Do not ship Quran text until the source is approved and verified.

## Security and privacy
- Never commit secrets, tokens, credentials, production user data, or local database files.
- Validate all external input at API boundaries.
- Store device secrets using platform-secure storage, not plain SQLite preferences.
- Keep logs free of sensitive user content.

## Repository workflow
- Keep commits focused and descriptive.
- Prefer small, reviewable changes.
- Update architecture docs and ADRs when decisions change.
- Preserve backwards compatibility for persisted data and API contracts; use migrations for schema changes.
