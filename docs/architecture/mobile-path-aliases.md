# Mobile TypeScript Path Aliases

The Expo app uses `@/*` as an alias for `apps/mobile/src/*`.

With TypeScript 6 and no deprecated `baseUrl`, keep the `paths` target explicitly relative to the tsconfig file: `"./src/*"`. The mobile CI typecheck verifies this mapping.
