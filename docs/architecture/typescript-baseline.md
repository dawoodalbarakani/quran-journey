# TypeScript 6 Baseline

The workspace uses TypeScript 6.0.3 for the Expo SDK 59 mobile application and API/shared package type checks.

Do not add `baseUrl` to tsconfig files: TypeScript 6 deprecates it. Keep module aliases in `paths`, which are resolved relative to the tsconfig when `baseUrl` is omitted.

CI is the source of truth for the compiler version and diagnostics. Update this note when the TypeScript major version changes.
