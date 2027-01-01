import { useCallback, useState } from 'react';
import { Link, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getDailyReadingOverview, type DailyReadingOverview } from '../database/reading-repository';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, layout, spacing } from '../theme/tokens';

export default function HomeScreen() {
  const database = useSQLiteContext();
  const [overview, setOverview] = useState<DailyReadingOverview | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    getDailyReadingOverview(database).then((value) => { if (active) setOverview(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [database]));
  const minutes = Math.floor((overview?.durationMs ?? 0) / 60000);
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.eyebrow}>QURAN JOURNEY</Text>
      <Text style={styles.title}>رِحلة</Text>
      <Text style={styles.subtitle}>رحلتك مع القرآن، خطوةً بعد خطوة.</Text>
      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statValue}>{overview?.pagesRead ?? '—'}</Text><Text style={styles.statLabel}>صفحات اليوم</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{overview?.sessions ?? '—'}</Text><Text style={styles.statLabel}>جلسات القراءة</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{overview ? minutes : '—'}</Text><Text style={styles.statLabel}>دقائق القراءة</Text></View>
      </View>
      <View style={styles.goalCard}>
        <View style={styles.goalHeader}>
          <Text style={styles.goalTitle}>هدف اليوم</Text>
          <Link href="/goals" asChild><Pressable accessibilityRole="button"><Text style={styles.goalLink}>تعديل الهدف</Text></Pressable></Link>
        </View>
        <Text style={styles.goalText}>الصفحات: {overview?.pagesRead ?? 0} / {overview?.targetPages ?? 5}</Text>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: (overview?.pagesProgress ?? 0) + "%" }]} /></View>
        <Text style={styles.goalText}>الوقت: {minutes} / {overview?.targetMinutes ?? 15} دقيقة</Text>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: (overview?.minutesProgress ?? 0) + "%" }]} /></View>
        <Text style={styles.streakText}>سلسلة القراءة الحالية: {overview?.currentStreak ?? 0} يوم · أفضل سلسلة: {overview?.bestStreak ?? 0} يوم</Text>
      </View>
      <Link href="/auth" asChild>
        <Pressable accessibilityRole="button" style={styles.historyButton}>
          <Text style={styles.historyButtonText}>الحساب والأجهزة</Text>
        </Pressable>
      </Link>
      <Link href="/sync" asChild>
        <Pressable accessibilityRole="button" style={styles.historyButton}>
          <Text style={styles.historyButtonText}>حالة المزامنة</Text>
        </Pressable>
      </Link>
      <Link href="/history" asChild>
        <Pressable accessibilityRole="button" style={styles.historyButton}>
          <Text style={styles.historyButtonText}>تقويم القراءة وسجل الإنجاز</Text>
        </Pressable>
      </Link>
      <Link href="/quran" asChild>
        <Pressable accessibilityRole="button" style={styles.readerButton}>
          <Text style={styles.readerButtonText}>ابدأ القراءة</Text>
        </Pressable>
      </Link>
      <Text style={styles.note}>يعرض المصحف من مصدره المعتمد عبر محرك Quran.ws، مع حفظ الصفحات التي تفتحها للقراءة دون اتصال.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
    direction: layout.direction,
  },
  eyebrow: { color: colors.brand, fontSize: 12, letterSpacing: 2, marginBottom: spacing.md },
  title: { color: colors.foreground, fontSize: 42, fontWeight: '700', marginBottom: spacing.sm },
  subtitle: { color: colors.foreground, fontSize: 18, textAlign: 'center' },
  goalCard: { width: '100%', marginTop: spacing.md, padding: spacing.md, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  goalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalTitle: { color: colors.foreground, fontSize: 15, fontWeight: '700' },
  goalLink: { color: colors.brand, fontSize: 12, fontWeight: '700' },
  goalText: { color: colors.muted, fontSize: 12 },
  progressTrack: { height: 7, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.border },
  progressFill: { height: 7, borderRadius: 8, backgroundColor: colors.brand },
  streakText: { color: colors.foreground, fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: spacing.xs },
  historyButton: { marginTop: spacing.md, minHeight: 46, minWidth: 220, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  historyButtonText: { color: colors.brand, fontSize: 14, fontWeight: '700' },
  readerButton: { marginTop: spacing.xl, minHeight: 52, minWidth: 180, borderRadius: 14, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  readerButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl, marginBottom: spacing.sm },
  stat: { minWidth: 82, alignItems: 'center', padding: spacing.sm, borderRadius: 12, backgroundColor: colors.surface },
  statValue: { color: colors.foreground, fontSize: 20, fontWeight: '700' },
  statLabel: { color: colors.muted, fontSize: 11, marginTop: 3 },
  note: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: spacing.lg, lineHeight: 22 },
});
