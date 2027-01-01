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
- [ ] Phase 4: offline synchronization and conflict handling.
- [ ] Phase 5: release readiness for Android and iOS.

## Development

سيتم تثبيت إصدارات SDK والحزم بعد إنشاء الهيكل وتشغيل فحوص التوافق الرسمية، بدلاً من تخمين أرقام الإصدارات في ملفات التأسيس.

راجع [نظرة المعمارية](docs/architecture/overview.md) و[قرارات التقنية](docs/decisions/ADR-0001-technology-stack.md).
