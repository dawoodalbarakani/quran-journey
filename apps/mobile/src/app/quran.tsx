import { useCallback, useEffect, useState } from 'react';
import { Link, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { QvpPageView } from '@quran.ws/qvp-react-native';
import { colors, spacing } from '../theme/tokens';
import { QURAN_ENGINE } from '../quran/engine-config';
import { getLocalQuranPageUri } from '../quran/page-storage';
import { addReadingBookmark, finishReadingSession, getReadingProgress, recordSessionPage, saveReadingProgress, startReadingSession } from '../database/reading-repository';

type SelectedAyah = { editionId: typeof QURAN_ENGINE.mushafId; surah: number; ayah: number } | null;

export default function QuranScreen() {
  const database = useSQLiteContext();
  const [pageNumber, setPageNumber] = useState(1);
  const [pageUri, setPageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAyah, setSelectedAyah] = useState<SelectedAyah>(null);
  const [restored, setRestored] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getReadingProgress(database, QURAN_ENGINE.mushafId)
      .then((progress) => {
        if (active && progress) setPageNumber(progress.pageNumber);
      })
      .catch(() => {
        if (active) setBookmarkMessage('تعذر استعادة موضع القراءة المحفوظ.');
      })
      .finally(() => {
        if (active) setRestored(true);
      });
    return () => { active = false; };
  }, [database]);

  useFocusEffect(useCallback(() => {
    if (!restored) return undefined;
    let active = true;
    let createdSessionId: string | null = null;
    setSessionId(null);
    startReadingSession(database, QURAN_ENGINE.mushafId, pageNumber)
      .then((id) => {
        createdSessionId = id;
        if (active) setSessionId(id);
        else void finishReadingSession(database, id);
      })
      .catch(() => setBookmarkMessage('تعذر تسجيل جلسة القراءة على هذا الجهاز.'));
    return () => {
      active = false;
      setSessionId(null);
      if (createdSessionId) void finishReadingSession(database, createdSessionId);
    };
  }, [database, restored]));

  useEffect(() => {
    if (!sessionId) return;
    recordSessionPage(database, sessionId, pageNumber)
      .catch(() => setBookmarkMessage('تعذر تحديث إحصائيات جلسة القراءة.'));
  }, [database, pageNumber, sessionId]);

  useEffect(() => {
    if (!restored) return;
    saveReadingProgress(database, { editionId: QURAN_ENGINE.mushafId, pageNumber })
      .catch(() => setBookmarkMessage('تعذر حفظ موضع القراءة على هذا الجهاز.'));
  }, [database, pageNumber, restored]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPageUri(null);

    getLocalQuranPageUri(pageNumber)
      .then((uri) => { if (active) setPageUri(uri); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'تعذر تحميل صفحة المصحف.');
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [pageNumber]);

  const movePage = useCallback((delta: number) => {
    setPageNumber((current) => Math.min(QURAN_ENGINE.pageCount, Math.max(1, current + delta)));
    setSelectedAyah(null);
    setBookmarkMessage('');
  }, []);

  const saveBookmark = useCallback(async () => {
    if (!selectedAyah) return;
    try {
      await addReadingBookmark(database, selectedAyah);
      setBookmarkMessage('تم حفظ الإشارة المرجعية على هذا الجهاز.');
    } catch {
      setBookmarkMessage('تعذر حفظ الإشارة المرجعية.');
    }
  }, [database, selectedAyah]);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="الصفحة السابقة" onPress={() => movePage(-1)} disabled={pageNumber === 1} style={styles.navButton}>
          <Text style={styles.navButtonText}>السابق</Text>
        </Pressable>
        <View style={styles.heading}>
          <Text style={styles.title}>المصحف الشريف</Text>
          <Text style={styles.subtitle}>صفحة {pageNumber} من {QURAN_ENGINE.pageCount}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="الصفحة التالية" onPress={() => movePage(1)} disabled={pageNumber === QURAN_ENGINE.pageCount} style={styles.navButton}>
          <Text style={styles.navButtonText}>التالي</Text>
        </Pressable>
      </View>

      <View style={styles.reader}>
        {loading && (
          <View style={styles.state}>
            <ActivityIndicator size="large" color={colors.brand} />
            <Text style={styles.stateText}>جارٍ تجهيز صفحة المصحف…</Text>
          </View>
        )}
        {!loading && error && (
          <View style={styles.state}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => movePage(0)}>
              <Text style={styles.retryText}>إعادة المحاولة</Text>
            </Pressable>
          </View>
        )}
        {!loading && !error && pageUri && (
          <QvpPageView
            key={pageNumber}
            style={styles.page}
            pageUri={pageUri}
            paperColor="#fffdf7"
            defaultInk="#231f20"
            labelLanguage="ar"
            selectionEnabled
            zoomEnabled
            onWordTap={({ word }) => setSelectedAyah({ editionId: QURAN_ENGINE.mushafId, surah: word.surah, ayah: word.ayah })}
            onSwipe={({ pages }) => movePage(pages)}
            onError={({ message }) => setError(message)}
          />
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.selection} numberOfLines={1}>
          {selectedAyah ? `السورة ${selectedAyah.surah} · الآية ${selectedAyah.ayah}` : 'المس كلمة من المصحف لتحديد موضع الآية'}
        </Text>
        {selectedAyah && (
          <Pressable accessibilityRole="button" onPress={saveBookmark} style={styles.bookmarkButton}>
            <Text style={styles.bookmarkText}>حفظ الإشارة المرجعية</Text>
          </Pressable>
        )}
        {!!bookmarkMessage && <Text style={styles.message}>{bookmarkMessage}</Text>}
        <Link href="/bookmarks" style={styles.bookmarksLink}>عرض الإشارات المرجعية</Link>
        <Text style={styles.source}>رسم مصحف المدينة · رواية حفص · Quran.ws</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    minHeight: 64,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  heading: { alignItems: 'center', gap: 3 },
  title: { color: colors.foreground, fontSize: 17, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 12 },
  navButton: { minWidth: 58, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  navButtonText: { color: colors.brand, fontSize: 13, fontWeight: '600' },
  reader: { flex: 1, margin: spacing.sm, overflow: 'hidden', borderRadius: 12, backgroundColor: '#fffdf7' },
  page: { flex: 1, backgroundColor: '#fffdf7' },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  stateText: { color: colors.muted, fontSize: 14 },
  errorText: { color: '#a12828', fontSize: 14, textAlign: 'center' },
  retryButton: { backgroundColor: colors.brand, borderRadius: 10, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  retryText: { color: '#ffffff', fontWeight: '600' },
  footer: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, alignItems: 'center', gap: 4 },
  selection: { color: colors.foreground, fontSize: 13, minHeight: 18 },
  bookmarkButton: { backgroundColor: colors.brand, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  bookmarkText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  message: { color: colors.muted, fontSize: 11 },
  source: { color: colors.muted, fontSize: 11 },
  bookmarksLink: { color: colors.brand, fontSize: 12, fontWeight: '600', paddingVertical: spacing.xs },
});
