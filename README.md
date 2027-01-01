# رِحلة — Quran Journey

> الاسم «رِحلة» اسم عمل مؤقت، قابل للتغيير بعد اعتماد العلامة التجارية.

منصة قرآنية عربية أولاً، تجمع القراءة والحفظ والمراجعة والتفسير والتدبر في تجربة واحدة على Android وiOS.

## التقنية المعتمدة

- **Mobile:** Expo + React Native + TypeScript
- **API:** NestJS + TypeScript
- **Database:** SQLite فقط
- **ORM / migrations:** Drizzle ORM
- **Mobile navigation:** Expo Router
- **Server state:** TanStack Query
- **Local app state:** Zustand
- **On-device persistence:** expo-sqlite
- **Secure device storage:** expo-secure-store

لا PostgreSQL ولا Supabase ولا Flutter ضمن هذا المشروع.

## بنية المستودع

```text
apps/
  mobile/       Expo application for Android and iOS
  api/          NestJS REST API
packages/
  contracts/    Shared API contracts and DTO schemas
  shared/       Shared TypeScript types and domain utilities
  validation/   Shared validation schemas
docs/
  architecture/
  decisions/
  product/
  security/
```

## مبادئ المنتج

1. القراءة والحفظ والتدبر مسارات مترابطة وليست ميزات منفصلة.
2. دعم العربية وRTL أساس في التصميم والهندسة، مع قابلية إضافة لغات أخرى.
3. Offline-first على الهاتف، مع مزامنة واضحة وقابلة للاستعادة.
4. سلامة النص القرآني ومصدره المعتمد شرط إطلاق، وليست تفصيلاً تنفيذياً.
5. كل مرحلة تنفيذية تشمل التطبيق وAPI وقاعدة البيانات والاختبارات والتوثيق عند الحاجة.

## سلامة المحتوى القرآني

لن يُنشأ نص قرآني أو يُصحّح أو يُعاد تشكيله آلياً. يجب اعتماد مصدر موثوق، وتوثيق الإصدار والرواية والرسم والضبط والترقيم، ثم التحقق آلياً ومراجعته قبل تضمينه في إصدار إنتاجي. أي نص تجريبي في النماذج يجب أن يكون موسوماً بوضوح بأنه غير صالح للقراءة التعبدية.

## حالة المشروع

- [x] إنشاء مستودع GitHub عام.
- [x] تثبيت القرارات التقنية الأولية وتوثيقها.
- [ ] استكمال Phase 0: workspace, app/API skeleton, quality gates and CI.
- [ ] Phase 1: SQLite schemas, migrations and persistence.
- [ ] Phase 2: Quran core and verified content pipeline.
- [ ] Phase 3: reading, hifz, tafsir and reflection workflows.
- [~] Phase 4: installation-scoped offline push/pull synchronization and basic conflict handling; account-level multi-device identity remains pending.
- [ ] Phase 5: release readiness for Android and iOS.

## Development

سيتم تثبيت إصدارات SDK والحزم بعد إنشاء الهيكل وتشغيل فحوص التوافق الرسمية، بدلاً من تخمين أرقام الإصدارات في ملفات التأسيس.

راجع [نظرة المعمارية](docs/architecture/overview.md) و[قرارات التقنية](docs/decisions/ADR-0001-technology-stack.md).


## Reading goals, calendar and history

تُحفظ جلسات القراءة محلياً أولاً على الهاتف، ويُحتسب الإنجاز من الجلسات المكتملة فقط. يعتمد التقويم في التطبيق على التاريخ المحلي للجهاز، بينما تقبل واجهة API فارق التوقيت المرسل من العميل حتى تتطابق حدود اليوم مع تقويم المستخدم.

### Reading sessions API

All endpoints accept the optional `x-profile-id` header (default: `default`). This is a profile partition key, **not authentication**.

- `POST /v1/reading/sessions` — start a session with `editionId` and `pageNumber`.
- `POST /v1/reading/sessions/:id/pages` — record a visited page.
- `POST /v1/reading/sessions/:id/finish` — complete a session.
- `GET /v1/reading/sessions/daily?date=YYYY-MM-DD&timezoneOffsetMinutes=N` — daily totals.
- `GET /v1/reading/sessions/history?from=YYYY-MM-DD&to=YYYY-MM-DD&timezoneOffsetMinutes=N&limit=50` — completed session history with unique visited pages.
- `GET /v1/reading/sessions/summary?from=YYYY-MM-DD&to=YYYY-MM-DD&timezoneOffsetMinutes=N` — per-day and aggregate totals.
- `GET /v1/reading/sessions/:id` — profile-scoped session detail and visited pages.

`timezoneOffsetMinutes` uses the JavaScript `Date.getTimezoneOffset()` convention (UTC minus local time), bounded to ±840 minutes. History limits are bounded to 1–100 sessions. The mobile app's calendar and history are currently read from on-device SQLite and remain available offline; The mobile app now queues bookmarks, progress, daily goals and session lifecycle changes in a durable SQLite outbox. It retries on app resume and periodically while active when `EXPO_PUBLIC_API_URL` is configured. The API batch endpoint is idempotent per profile and operation ID. Account authentication is still not implemented; `x-profile-id` is only a partition key.


## Offline sync status

The mobile app maintains an ordered SQLite outbox, pushes bookmarks, progress, goals and session lifecycle changes, then pulls the profile-scoped server change feed using a durable cursor. Pulled records and cursor advancement are committed atomically. The home screen links to a sync status page showing pending and rejected operations, last successful sync, and manual retry controls.

Each installation currently receives its own persisted profile partition. This avoids all anonymous installations sharing the same default profile, but it does **not** provide account-level multi-device synchronization or authentication. Account identity, authorization, and cross-device linking remain prerequisites before production multi-device sync.
