# ADR-0001: Technology Stack

- **Status:** Accepted
- **Date:** 2027-01-01
- **Decision owners:** Product owner

## Context

The product requires native mobile delivery on Android and iOS, a typed backend API, offline-capable mobile workflows, and a relational persistence model with a deliberately constrained database choice.

## Decision

Adopt the following stack:

| Layer | Decision |
|---|---|
| Mobile | Expo + React Native + TypeScript |
| Navigation | Expo Router |
| Backend | NestJS + TypeScript |
| Database engine | SQLite only |
| ORM and migrations | Drizzle ORM |
| Mobile local persistence | expo-sqlite |
| Secure device storage | expo-secure-store |
| Remote/server state | TanStack Query |
| Local transient state | Zustand |
| API description | OpenAPI / Swagger |

Use a pnpm monorepo with `apps/mobile`, `apps/api`, and shared packages for contracts, types, and validation.

## Consequences

### Positive
- One primary language across mobile and backend.
- Shared contracts and validation can reduce API drift.
- Expo supports Android and iOS from one React Native codebase.
- SQLite enables local-first persistence and a compact server deployment model.

### Trade-offs and constraints
- Mobile and server databases are separate SQLite files and require a synchronization protocol.
- Server SQLite requires deliberate single-writer deployment, backup, restore, and migration practices.
- SQLite concurrency and file-locking behavior must be tested in the target hosting environment.
- Native capabilities may require development builds and platform-specific configuration.

## Explicit exclusions

PostgreSQL, Supabase, Flutter, and alternative database engines are out of scope unless the product owner explicitly changes this ADR.

## Follow-up decisions

- ADR for authentication/session lifecycle.
- ADR for Quran text source, edition, and content verification.
- ADR for offline synchronization and conflict resolution.
- ADR for backup, restore, and server deployment topology.
