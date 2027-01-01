import { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getDailyReadingStats, type DailyReadingStats } from '../database/reading-repository';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, layout, spacing } from '../theme/tokens';

export default function HomeScreen() {
  const database = useSQLiteContext();
  const [stats, setStats] = useState<DailyReadingStats | null>(null);
  useEffect(() => {
    let active = true;
    getDailyReadingStats(database).then((value) => { if (active) setStats(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [database]);
  const minutes = Math.floor((stats?.durationMs ?? 0) / 60000);
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>QURAN JOURNEY</Text>
      <Text style={styles.title}>رِحلة</Text>
      <Text style={styles.subtitle}>رحلتك مع القرآن، خطوةً بعد خطوة.</Text>
      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statValue}>{stats?.pagesRead ?? '—'}</Text><Text style={styles.statLabel}>صفحات اليوم</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{stats?.sessions ?? '—'}</Text><Text style={styles.statLabel}>جلسات القراءة</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{stats ? minutes : '—'}</Text><Text style={styles.statLabel}>دقائق القراءة</Text></View>
      </View>
      <Link href="/quran" asChild>
        <Pressable accessibilityRole="button" style={styles.readerButton}>
          <Text style={styles.readerButtonText}>ابدأ القراءة</Text>
        </Pressable>
      </Link>
      <Text style={styles.note}>يعرض المصحف من مصدره المعتمد عبر محرك Quran.ws، مع حفظ الصفحات التي تفتحها للقراءة دون اتصال.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
    direction: layout.direction,
  },
  eyebrow: { color: colors.brand, fontSize: 12, letterSpacing: 2, marginBottom: spacing.md },
  title: { color: colors.foreground, fontSize: 42, fontWeight: '700', marginBottom: spacing.sm },
  subtitle: { color: colors.foreground, fontSize: 18, textAlign: 'center' },
  readerButton: { marginTop: spacing.xl, minHeight: 52, minWidth: 180, borderRadius: 14, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  readerButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl, marginBottom: spacing.sm },
  stat: { minWidth: 82, alignItems: 'center', padding: spacing.sm, borderRadius: 12, backgroundColor: colors.surface },
  statValue: { color: colors.foreground, fontSize: 20, fontWeight: '700' },
  statLabel: { color: colors.muted, fontSize: 11, marginTop: 3 },
  note: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: spacing.lg, lineHeight: 22 },
});
