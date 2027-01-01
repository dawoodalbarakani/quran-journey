# Quran Content Integrity Policy

## Purpose

Protect the correctness, provenance, and traceability of Quranic text displayed by the product.

## Non-negotiable rules

1. Do not generate Quranic text with an LLM or other generative system.
2. Do not reconstruct missing verses from memory or search snippets.
3. Do not silently normalize, rewrite, auto-correct, or re-diacritize source text.
4. Do not use sample or placeholder Arabic as if it were Quranic text.
5. Do not release Quran text until source and redistribution rights are reviewed and the data passes verification.

## Required source metadata

Before importing a Quran text corpus, document:
- Publisher/provider and canonical source URL or distribution package.
- Dataset version and retrieval date.
- Riwaya and edition.
- Uthmani or other orthographic convention.
- Diacritics and special glyph handling.
- Surah and ayah numbering convention.
- Licensing and redistribution terms.
- File checksums and per-record integrity strategy.
- Review/approval evidence.

## Validation pipeline

The import pipeline should:
- Verify expected surah and ayah counts against the chosen authoritative specification.
- Detect missing, duplicated, reordered, or unexpected records.
- Verify stable identifiers and numbering.
- Preserve source text bytes/code points according to the source's documented encoding.
- Produce reproducible checksums.
- Fail closed when integrity checks fail.
- Retain source/version provenance for every release.

## UI and development fixtures

Use synthetic labels such as «نص تجريبي غير قرآني» for UI fixtures. Do not place invented Arabic passages in Quran text components. Screenshots and prototypes must not imply that unverified content is authentic.

## Release gate

A release containing Quranic text requires documented approval of source provenance, rights, automated validation, and independent human review. This gate is separate from ordinary application test coverage.
