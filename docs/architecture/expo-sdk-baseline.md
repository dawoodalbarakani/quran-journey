# Expo SDK Baseline

- Expo SDK: 59
- React Native: 0.89.1
- React: 19.3.0
- React DOM: 19.3.0 (peer compatibility only; web is not a delivery target)
- TypeScript: 6.0.3
- Expo Router: `~59.0.7`
- expo-sqlite: `~59.0.0`
- expo-secure-store: `~59.0.1`

The SDK / React Native / React pairing follows the official Expo SDK 59 compatibility table. Expo-managed native modules are pinned to their SDK 59-compatible package versions. The GitHub Actions workflow runs `expo install --check` to detect future drift.

References:
- https://docs.expo.dev/versions/v59.0.0/
- https://docs.expo.dev/versions/v59.0.0/sdk/router/
- https://docs.expo.dev/versions/v59.0.0/sdk/sqlite/
- https://docs.expo.dev/versions/v59.0.0/sdk/securestore/

SDK versions must be upgraded through a dedicated Expo SDK upgrade task, not by independently changing React Native or native module versions.
