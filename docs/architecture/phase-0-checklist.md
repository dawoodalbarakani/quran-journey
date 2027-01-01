# Phase 0 — Foundation & Architecture Checklist

## Repository foundation
- [x] Create public GitHub repository on `main`.
- [x] Add project overview and working agreements.
- [x] Record the mandatory technology stack in an ADR.
- [x] Document system boundaries and SQLite constraints.
- [x] Define Quran content integrity policy.
- [x] Add monorepo workspace and repository hygiene configuration.

## Runtime foundation — pending
- [ ] Select and pin a supported Expo SDK and matching React Native version using official compatibility guidance.
- [ ] Scaffold `apps/mobile` with Expo Router and TypeScript.
- [ ] Scaffold `apps/api` with NestJS and TypeScript.
- [ ] Add shared `contracts`, `shared`, and `validation` packages.
- [ ] Add root scripts for format, lint, typecheck, and test.
- [ ] Add environment templates with no secrets.
- [ ] Add CI workflow for install, lint, typecheck, and tests.
- [ ] Add health endpoint and API OpenAPI bootstrap.
- [ ] Add mobile app bootstrap, RTL foundation, theme tokens, and navigation shell.
- [ ] Add initial SQLite connection/migration infrastructure in API and mobile.
- [ ] Verify clean install and CI on GitHub Actions.

## Exit criteria
Phase 0 is complete only when the monorepo can be installed reproducibly, both applications boot, database migrations run in isolated test environments, and CI passes. Documentation-only commits do not satisfy the runtime exit criteria.
