# Phase 0 — Foundation & Architecture Checklist

## Repository foundation
- [x] Create public GitHub repository on `main`.
- [x] Add project overview and working agreements.
- [x] Record the mandatory technology stack in an ADR.
- [x] Document system boundaries and SQLite constraints.
- [x] Define Quran content integrity policy.
- [x] Add monorepo workspace and repository hygiene configuration.

## Runtime foundation — in progress
- [x] Select Expo SDK 59 and matching React Native 0.89 / React 19.3 baseline using the official Expo SDK compatibility matrix.
- [x] Scaffold `apps/mobile` with Expo Router and TypeScript.
- [x] Scaffold `apps/api` with NestJS and TypeScript.
- [x] Add shared `contracts`, `shared`, and `validation` packages.
- [ ] Add root scripts and repository-wide formatting/lint configuration.
- [x] Add environment template without secrets.
- [x] Add GitHub Actions CI workflow for install, typecheck, SDK compatibility, and API tests.
- [x] Add API health endpoint.
- [ ] Add API OpenAPI/Swagger bootstrap.
- [x] Add initial mobile RTL support, theme tokens, and Expo Router navigation shell.
- [x] Add initial server SQLite connection provider with foreign keys, WAL, and busy timeout.
- [x] Add mobile SQLite initialization for local metadata and database pragmas; versioned domain migrations remain in Phase 1.
- [ ] Verify clean install, both app boot paths, and CI on GitHub Actions.

## Exit criteria
Phase 0 is complete only when the monorepo can be installed reproducibly, both applications boot, database migrations run in isolated test environments, and CI passes. Documentation-only commits do not satisfy the runtime exit criteria.
