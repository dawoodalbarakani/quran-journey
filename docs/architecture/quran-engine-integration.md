# Quran.ws Engine Integration

## Pinned components

- React Native wrapper: `@quran.ws/qvp-react-native@1.0.1`
- Engine core: `1.0.1`
- Page data: `1.1.0`
- Mushaf: `hafs-kfgqpc-1441` (KFGQPC Madinah Mushaf, Hafs, 604 pages)
- CDN root: `https://cdn.quran.ws/qvp`

Engine code and page data have independent versions. Do not update one without checking the compatibility notes and page-data format. The 1.0 engine expects QVP format 2; 0.x page files must not be used with it.

## React Native integration

The app uses the official native React Native wrapper. It renders native vector page views on Android and iOS, with native word hit-testing, selection, zoom and page swipe events. It is not a web Canvas embedded in a WebView.

The wrapper is a native dependency. Expo Go cannot load it; use a custom development build or a native EAS build. Expo autolinking discovers the Android library and iOS CocoaPods pod during prebuild.

Platform requirements:
- Android minSdk 24 (Expo SDK 59 baseline is API 24 or newer).
- iOS engine minimum 15.1; Expo SDK 59 app baseline is iOS 16.4.
- React Native >= 0.76; this project is on the Expo SDK 59 React Native line.
- iOS builds require Xcode and CocoaPods.

## Page data and offline cache

The app downloads a requested `NNN.qvp` page from the immutable versioned Quran.ws CDN and stores it under the app's persistent document directory. The native view reads the resulting `file://` URI. A page already cached is rendered without a network request. The initial integration fetches pages on demand, not all 604 pages at install time.

## Quran text integrity

- Never synthesize, paraphrase, reorder, omit or truncate Quranic text.
- Do not manually reconstruct glyphs or page layout. Render the canonical QVP page bytes through the engine.
- Do not mix engine and page-data versions, mushafs, or letter-layer builds.
- Any future QVL letter layer must match the exact page and data release.
- Store every ayah reference with its edition/numbering-system identifier, surah and ayah; an ayah number alone is not a complete location.\n- Before production, verify every rendered page against an authorised printed Mushaf and establish a correction-reporting process.\n- The initial downloader checks successful, non-empty transfers and uses atomic temporary-file promotion. Manifest SHA-256 verification is still required before production.
- Keep source provenance and applicable data terms in the product's credits.

## Upstream references

- Engine: https://github.com/quran-ws/quran-engine
- React Native guide: https://github.com/quran-ws/quran-engine/blob/main/docs/guides/react-native.md
- Page data and terms: https://github.com/quran-ws/quran-engine/blob/main/docs/guides/data.md
- Publisher profile: https://skillmd.com/u/quran-ws
