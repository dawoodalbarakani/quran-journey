# Architecture Overview

## 1. Scope

Quran Journey is a mobile-first product for Quran reading, memorization/revision, reflection, and learning. The initial client platforms are Android and iOS. The product is Arabic-first and RTL-first.

The working brand name «رِحلة» is provisional.

## 2. System context

```text
                  ┌──────────────────────────┐
                  │   Expo Mobile Client     │
                  │ Android / iOS            │
                  │                          │
                  │ UI + local domain state  │
                  │ expo-sqlite              │
                  └────────────┬─────────────┘
                               │ HTTPS / JSON
                               ▼
                  ┌──────────────────────────┐
                  │      NestJS API          │
                  │ Auth / domain modules    │
                  │ validation / OpenAPI     │
                  └────────────┬─────────────┘
                               │
                               ▼
                  ┌──────────────────────────┐
                  │      SQLite Server DB    │
                  │ Drizzle ORM + migrations │
                  └──────────────────────────┘
```

The mobile SQLite database and server SQLite database are separate databases. The mobile database supports offline reading and user workflows. The server database stores synchronized account data and shared application records. Synchronization must be explicit; the two databases are not a shared file.

## 3. Monorepo layout

```text
apps/
  mobile/                 Expo Router application
    src/
      app/                Route files only
      components/         Reusable UI
      features/           Feature-oriented modules
      screens/            Screen bodies
      data/               Client repositories and data access
      hooks/
      theme/
  api/                    NestJS application
    src/
      modules/
      database/
      common/
      main.ts
packages/
  contracts/              API contracts and shared DTO definitions
  shared/                 Platform-neutral domain types/utilities
  validation/             Shared runtime validation schemas
docs/
  architecture/
  decisions/
  product/
  security/
```

Use Expo's `src/app` directory for route files only. Keep reusable components, hooks, and feature logic outside the route directory.

## 4. Mobile application

- Expo + React Native + TypeScript.
- Expo Router for file-based navigation.
- TanStack Query for remote/server state, caching, retries, and synchronization triggers.
- Zustand only for appropriate transient client state.
- expo-sqlite for durable on-device application data.
- expo-secure-store for credentials and small secrets.
- A dedicated design-token layer for color, typography, spacing, radius, and semantic states.
- RTL and accessibility are baseline requirements.

## 5. Backend

NestJS REST API with feature modules. Initial bounded contexts:
- Identity and sessions.
- Quran catalog and verified content metadata.
- Reading progress and bookmarks.
- Memorization plans and revision events.
- Reflection notes.
- Library and user preferences.
- Synchronization.

Use OpenAPI/Swagger for API documentation. Validate request payloads at boundaries. Keep domain logic independent of controllers and persistence details.

## 6. Database strategy

SQLite is the only database engine in scope.

- Server: SQLite + Drizzle ORM.
- Mobile: SQLite through expo-sqlite.
- Use explicit migrations and migration tests.
- Enable foreign-key enforcement and use transactions for multi-step writes.
- Evaluate WAL and backup behavior against the actual deployment/storage environment.
- Keep the first server deployment single-writer/single-instance unless a tested SQLite deployment design proves otherwise.
- Never mount one SQLite file as a multi-replica shared write database.
- Define backup, restore, integrity-check, and migration rollback/recovery procedures before production.

## 7. Offline and synchronization principles

- Reads of downloaded/available Quran content must work offline.
- User changes are stored locally first where the feature is designed for offline use.
- Sync operations need stable IDs, idempotency keys, timestamps, and explicit conflict policies.
- Never silently overwrite conflicting user notes or progress.
- Expose pending, synced, failed, and conflict states in the UX.
- The Quran text content pipeline is versioned separately from user-generated data.

## 8. Content integrity

Quran text is safety-critical product content. No generated or guessed text may be treated as authoritative. Before release, record the source, edition/version, riwaya, orthography, diacritics, verse numbering, licensing/redistribution terms, checksums, and independent review evidence. Automated integrity tests must detect missing, duplicated, reordered, or altered verses.

## 9. Quality gates

Every feature should include relevant:
- Unit tests for domain rules.
- API integration tests, including SQLite behavior.
- Mobile component or feature tests.
- Contract validation tests.
- Typecheck, lint, and formatting checks.
- Migration and backup/restore checks where persistence changes.
- Accessibility, RTL, and offline-state checks for UI features.

## 10. Architecture constraints

- No PostgreSQL, Supabase, Flutter, or second database engine.
- No web deployment target in the initial delivery scope; Android and iOS are the product targets.
- Do not introduce a cloud dependency for core offline reading.
- Avoid premature microservices. Start with one modular NestJS API.
