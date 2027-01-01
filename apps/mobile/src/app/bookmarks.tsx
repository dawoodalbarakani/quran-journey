import { useCallback, useState } from 'react';
import { Link, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { colors, spacing } from '../theme/tokens';
import { listReadingBookmarks, removeReadingBookmark, type LocalReadingBookmark } from '../database/reading-repository';

export default function BookmarksScreen() {
  const database = useSQLiteContext();
  const [bookmarks, setBookmarks] = useState<LocalReadingBookmark[]>([]);
  const [error, setError] = useState('');

  const refresh = useCallback(() => {
    let active = true;
    listReadingBookmarks(database)
      .then((items) => { if (active) setBookmarks(items); })
      .catch(() => { if (active) setError('تعذر تحميل الإشارات المرجعية.'); });
    return () => { active = false; };
  }, [database]);

  useFocusEffect(refresh);

  const remove = useCallback(async (id: string) => {
    try {
      await removeReadingBookmark(database, id);
      setBookmarks((current) => current.filter((item) => item.id !== id));
    } catch {
      setError('تعذر حذف الإشارة المرجعية.');
    }
  }, [database]);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Link href="/quran" asChild>
          <Pressable accessibilityRole="button" style={styles.backButton}>
            <Text style={styles.backText}>العودة للمصحف</Text>
          </Pressable>
        </Link>
        <Text style={styles.title}>الإشارات المرجعية</Text>
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {bookmarks.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>لا توجد إشارات محفوظة بعد</Text>
          <Text style={styles.emptyText}>حدد آية من المصحف ثم اختر «حفظ الإشارة المرجعية» لتظهر هنا.</Text>
          <Link href="/quran" asChild>
            <Pressable style={styles.primaryButton}>
              <Text style={styles.primaryText}>افتح المصحف</Text>
            </Pressable>
          </Link>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {bookmarks.map((bookmark) => (
            <View key={bookmark.id} style={styles.item}>
              <View style={styles.reference}>
                <Text style={styles.ayah}>السورة {bookmark.surah} · الآية {bookmark.ayah}</Text>
                <Text style={styles.edition}>{bookmark.editionId}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => remove(bookmark.id)} style={styles.deleteButton}>
                <Text style={styles.deleteText}>حذف</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 64, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  title: { color: colors.foreground, fontSize: 18, fontWeight: '700' },
  backButton: { minHeight: 44, justifyContent: 'center' },
  backText: { color: colors.brand, fontSize: 13, fontWeight: '600' },
  list: { padding: spacing.lg, gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: spacing.md },
  reference: { gap: 5 },
  ayah: { color: colors.foreground, fontSize: 15, fontWeight: '700' },
  edition: { color: colors.muted, fontSize: 11 },
  deleteButton: { minWidth: 48, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: '#a12828', fontSize: 13, fontWeight: '600' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  emptyTitle: { color: colors.foreground, fontSize: 18, fontWeight: '700' },
  emptyText: { color: colors.muted, textAlign: 'center', lineHeight: 22 },
  primaryButton: { backgroundColor: colors.brand, borderRadius: 10, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  primaryText: { color: '#fff', fontWeight: '700' },
  error: { color: '#a12828', padding: spacing.md, textAlign: 'center' },
});
