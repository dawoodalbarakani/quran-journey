import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { QvpPageView } from '@quran.ws/qvp-react-native';
import { colors, spacing } from '../theme/tokens';
import { QURAN_ENGINE } from '../quran/engine-config';
import { getLocalQuranPageUri } from '../quran/page-storage';

type SelectedAyah = { editionId: typeof QURAN_ENGINE.mushafId; surah: number; ayah: number } | null;

export default function QuranScreen() {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageUri, setPageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAyah, setSelectedAyah] = useState<SelectedAyah>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPageUri(null);

    getLocalQuranPageUri(pageNumber)
      .then((uri) => {
        if (active) setPageUri(uri);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'تعذر تحميل صفحة المصحف.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pageNumber]);

  const movePage = useCallback((delta: number) => {
    setPageNumber((current) => Math.min(QURAN_ENGINE.pageCount, Math.max(1, current + delta)));
    setSelectedAyah(null);
  }, []);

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
  source: { color: colors.muted, fontSize: 11 },
});
