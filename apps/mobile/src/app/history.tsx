import { useEffect, useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  getReadingCalendarSummary,
  getReadingSessionHistory,
  type ReadingCalendarSummary,
  type ReadingSessionRecord,
} from '../database/reading-repository';
import { colors, spacing } from '../theme/tokens';

const dateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const monthRange = (date: Date) => ({
  from: dateKey(new Date(date.getFullYear(), date.getMonth(), 1)),
  to: dateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
});
const formatDuration = (durationMs: number) => {
  const minutes = Math.floor(durationMs / 60000);
  const seconds = Math.floor((durationMs % 60000) / 1000);
  return minutes > 0 ? `${minutes} د` : `${seconds} ث`;
};
const formatTime = (value: string) => new Date(value).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });

export default function ReadingHistoryScreen() {
  const database = useSQLiteContext();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(dateKey(new Date()));
  const [summary, setSummary] = useState<ReadingCalendarSummary | null>(null);
  const [weeklySummary, setWeeklySummary] = useState<ReadingCalendarSummary | null>(null);
  const [sessions, setSessions] = useState<ReadingSessionRecord[]>([]);
  const [selectedSession, setSelectedSession] = useState<ReadingSessionRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const range = useMemo(() => monthRange(month), [month]);
  const days = useMemo(() => {
    const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return Array.from({ length: 42 }, (_, index) => {
      const day = index - firstWeekday + 1;
      return day < 1 || day > count ? null : new Date(month.getFullYear(), month.getMonth(), day);
    });
  }, [month]);
  const activity = useMemo(() => new Map((summary?.days ?? []).map((day) => [day.date, day])), [summary]);
  const monthLabel = month.toLocaleDateString('ar', { month: 'long', year: 'numeric' });
  const selectedStats = activity.get(selectedDate);
  const selectedWeekRange = useMemo(() => {
    const selected = new Date(`${selectedDate}T12:00:00`);
    const weekday = selected.getDay();
    return {
      from: dateKey(new Date(selected.getFullYear(), selected.getMonth(), selected.getDate() - weekday)),
      to: dateKey(new Date(selected.getFullYear(), selected.getMonth(), selected.getDate() - weekday + 6)),
    };
  }, [selectedDate]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    getReadingCalendarSummary(database, range.from, range.to)
      .then((value) => { if (mounted) setSummary(value); })
      .catch(() => { if (mounted) setSummary(null); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [database, range.from, range.to]);

  useEffect(() => {
    let mounted = true;
    getReadingCalendarSummary(database, selectedWeekRange.from, selectedWeekRange.to)
      .then((value) => { if (mounted) setWeeklySummary(value); })
      .catch(() => { if (mounted) setWeeklySummary(null); });
    return () => { mounted = false; };
  }, [database, selectedWeekRange.from, selectedWeekRange.to]);

  useEffect(() => {
    let mounted = true;
    setSelectedSession(null);
    getReadingSessionHistory(database, selectedDate, selectedDate)
      .then((value) => { if (mounted) setSessions(value); })
      .catch(() => { if (mounted) setSessions([]); });
    return () => { mounted = false; };
  }, [database, selectedDate]);

  const changeMonth = (amount: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(next);
    setSelectedDate(dateKey(next));
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topBar}>
        <Link href="/" style={styles.back}>الرئيسية</Link>
        <Text style={styles.eyebrow}>رحلتك القرآنية</Text>
      </View>
      <Text style={styles.title}>سجل القراءة</Text>
      <Text style={styles.subtitle}>تابع أيام إنجازك وجلسات القراءة السابقة.</Text>

      <View style={styles.monthCard}>
        <View style={styles.monthHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="الشهر التالي" onPress={() => changeMonth(1)} style={styles.monthArrow}>
            <Text style={styles.monthArrowText}>‹</Text>
          </Pressable>
          <Text style={styles.monthTitle}>{monthLabel}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="الشهر السابق" onPress={() => changeMonth(-1)} style={styles.monthArrow}>
            <Text style={styles.monthArrowText}>›</Text>
          </Pressable>
        </View>
        <View style={styles.calendarGrid}>
          {['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'].map((label) => (
            <Text key={label} style={styles.weekday}>{label}</Text>
          ))}
          {days.map((date, index) => {
            if (!date) return <View key={`empty-${index}`} style={styles.dayCell} />;
            const key = dateKey(date);
            const stats = activity.get(key);
            const selected = selectedDate === key;
            return (
              <Pressable key={key} accessibilityRole="button" accessibilityLabel={key} onPress={() => setSelectedDate(key)}
                style={[styles.dayCell, selected && styles.daySelected, Boolean(stats?.sessions) && styles.dayActive]}>
                <Text style={[styles.dayText, selected && styles.dayTextSelected]}>{date.getDate()}</Text>
                {Boolean(stats?.sessions) && <View style={[styles.activityDot, selected && styles.activityDotSelected]} />}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.legend}><View style={styles.activityDot} /><Text style={styles.legendText}>يوم يحتوي على جلسة قراءة مكتملة</Text></View>
      </View>

      <View style={styles.monthStats}>
        <View style={styles.statCard}><Text style={styles.statValue}>{summary?.pagesRead ?? 0}</Text><Text style={styles.statLabel}>صفحة هذا الشهر</Text></View>
        <View style={styles.statCard}><Text style={styles.statValue}>{summary?.sessions ?? 0}</Text><Text style={styles.statLabel}>جلسة مكتملة</Text></View>
        <View style={styles.statCard}><Text style={styles.statValue}>{Math.floor((summary?.durationMs ?? 0) / 60000)}</Text><Text style={styles.statLabel}>دقيقة قراءة</Text></View>
      </View>
      <View style={styles.weeklyCard}>
        <Text style={styles.weeklyTitle}>ملخص الأسبوع</Text>
        <Text style={styles.weeklyText}>الصفحات: {weeklySummary?.pagesRead ?? 0} · الجلسات: {weeklySummary?.sessions ?? 0} · دقائق القراءة: {Math.floor((weeklySummary?.durationMs ?? 0) / 60000)}</Text>
      </View>
            <Text style={styles.sectionTitle}>إنجاز {new Date(`${selectedDate}T12:00:00`).toLocaleDateString('ar', { day: 'numeric', month: 'long' })}</Text>
      <View style={styles.selectedDayCard}>
        <Text style={styles.selectedDayText}>الصفحات: {selectedStats?.pagesRead ?? 0} · الجلسات: {selectedStats?.sessions ?? 0} · الوقت: {formatDuration(selectedStats?.durationMs ?? 0)}</Text>
      </View>

      <Text style={styles.sectionTitle}>جلسات هذا اليوم</Text>
      {loading ? <Text style={styles.emptyText}>جارٍ تحميل التقويم...</Text> : sessions.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.emptyText}>لا توجد جلسات مكتملة في هذا اليوم.</Text></View>
      ) : sessions.map((session) => (
        <Pressable key={session.id} accessibilityRole="button" onPress={() => setSelectedSession(session)} style={styles.sessionCard}>
          <View style={styles.sessionHeader}>
            <Text style={styles.sessionTime}>{formatTime(session.startedAt)}</Text>
            <Text style={styles.sessionDuration}>{formatDuration(session.durationMs)}</Text>
          </View>
          <Text style={styles.sessionMeta}>{session.pagesRead} صفحات · من الصفحة {session.startPage} إلى {session.endPage}</Text>
          <Text style={styles.sessionLink}>عرض التفاصيل</Text>
        </Pressable>
      ))}

      {selectedSession && (
        <View style={styles.detailCard}>
          <View style={styles.detailHeader}>
            <Text style={styles.sectionTitle}>تفاصيل الجلسة</Text>
            <Pressable accessibilityRole="button" onPress={() => setSelectedSession(null)}><Text style={styles.closeText}>إغلاق</Text></Pressable>
          </View>
          <Text style={styles.detailText}>البداية: {formatTime(selectedSession.startedAt)} · النهاية: {formatTime(selectedSession.endedAt)}</Text>
          <Text style={styles.detailText}>المدة: {formatDuration(selectedSession.durationMs)} · الصفحات الفريدة: {selectedSession.pagesRead}</Text>
          <Text style={styles.detailText}>الصفحات المقروءة: {selectedSession.pages.join('، ')}</Text>
        </View>
      )}
      <Text style={styles.footerNote}>يُحتفظ بالسجل على هذا الجهاز، ويمكن استعراضه دون اتصال بالإنترنت.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: spacing.lg, paddingBottom: spacing.xl * 2, backgroundColor: colors.background, gap: spacing.md, direction: 'rtl' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  back: { color: colors.brand, fontSize: 13, fontWeight: '700' },
  eyebrow: { color: colors.muted, fontSize: 12 },
  title: { color: colors.foreground, fontSize: 28, fontWeight: '800', textAlign: 'right' },
  subtitle: { color: colors.muted, fontSize: 14, textAlign: 'right' },
  monthCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 18, padding: spacing.md, gap: spacing.md },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { color: colors.foreground, fontSize: 17, fontWeight: '700' },
  monthArrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.background },
  monthArrowText: { color: colors.foreground, fontSize: 25, lineHeight: 28 },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.2857%', textAlign: 'center', color: colors.muted, fontSize: 11, paddingVertical: spacing.sm },
  dayCell: { width: '14.2857%', height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 10, marginVertical: 2 },
  daySelected: { backgroundColor: colors.brand },
  dayActive: { borderWidth: 1, borderColor: colors.brand },
  dayText: { color: colors.foreground, fontSize: 13, fontWeight: '600' },
  dayTextSelected: { color: '#ffffff' },
  activityDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.brand, marginTop: 2 },
  activityDotSelected: { backgroundColor: '#ffffff' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendText: { color: colors.muted, fontSize: 11 },
  monthStats: { flexDirection: 'row', gap: spacing.sm },
  statCard: { flex: 1, alignItems: 'center', padding: spacing.sm, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  statValue: { color: colors.foreground, fontSize: 20, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: 10, marginTop: 3 },
  weeklyCard: { padding: spacing.md, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.xs },
  weeklyTitle: { color: colors.foreground, fontSize: 14, fontWeight: '800', textAlign: 'right' },
  weeklyText: { color: colors.muted, fontSize: 12, textAlign: 'right' },
    sectionTitle: { color: colors.foreground, fontSize: 16, fontWeight: '800', textAlign: 'right' },
  selectedDayCard: { padding: spacing.md, borderRadius: 12, backgroundColor: colors.surface },
  selectedDayText: { color: colors.foreground, fontSize: 13, textAlign: 'right' },
  emptyCard: { padding: spacing.lg, borderRadius: 12, backgroundColor: colors.surface },
  emptyText: { color: colors.muted, textAlign: 'center', fontSize: 13 },
  sessionCard: { padding: spacing.md, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.xs },
  sessionHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  sessionTime: { color: colors.foreground, fontSize: 14, fontWeight: '700' },
  sessionDuration: { color: colors.brand, fontSize: 12, fontWeight: '700' },
  sessionMeta: { color: colors.muted, fontSize: 12, textAlign: 'right' },
  sessionLink: { color: colors.brand, fontSize: 11, fontWeight: '700', textAlign: 'right' },
  detailCard: { padding: spacing.md, borderRadius: 14, backgroundColor: colors.surface, borderColor: colors.brand, borderWidth: 1, gap: spacing.sm },
  detailHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeText: { color: colors.brand, fontSize: 12, fontWeight: '700' },
  detailText: { color: colors.foreground, fontSize: 12, textAlign: 'right', lineHeight: 20 },
  footerNote: { color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: spacing.md },
});
