import { useCallback, useState } from 'react';
import { Link, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getReadingSyncStatus,
  isReadingSyncConfigured,
  retryFailedReadingChanges,
  syncPendingReadingChanges,
  type ReadingSyncStatus,
} from '../database/sync-service';
import { colors, spacing } from '../theme/tokens';
import { isReadingSyncEnabled } from '../auth/auth-service';

export default function SyncScreen() {
  const database = useSQLiteContext();
  const [status, setStatus] = useState<ReadingSyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncEnabled, setSyncEnabled] = useState(false);
  const [message, setMessage] = useState('');

  const refresh = useCallback(async () => {
    const [value, enabled] = await Promise.all([getReadingSyncStatus(database), isReadingSyncEnabled()]);
    setStatus(value);
    setSyncEnabled(enabled);
  }, [database]);

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([getReadingSyncStatus(database), isReadingSyncEnabled()]).then(([value, enabled]) => {
      if (active) { setStatus(value); setSyncEnabled(enabled); }
    })
      .catch(() => { if (active) setMessage('تعذر قراءة حالة المزامنة المحلية.'); });
    return () => { active = false; };
  }, [database]));

  const syncNow = useCallback(async () => {
    if (!isReadingSyncConfigured || !syncEnabled || syncing) return;
    setSyncing(true);
    setMessage('');
    try {
      const result = await syncPendingReadingChanges(database);
      await refresh();
      setMessage(`اكتملت المزامنة: أُرسل ${result.synced}، واستُقبل ${result.pulled}، والمتبقي ${result.pending}.`);
    } catch {
      await refresh().catch(() => undefined);
      setMessage('تعذرت المزامنة. ستبقى التغييرات محفوظة على الجهاز، ويمكن إعادة المحاولة.');
    } finally {
      setSyncing(false);
    }
  }, [database, refresh, syncEnabled, syncing]);

  const retryFailed = useCallback(async () => {
    if (!syncEnabled || syncing) return;
    setSyncing(true);
    setMessage('');
    try {
      const count = await retryFailedReadingChanges(database);
      const result = await syncPendingReadingChanges(database);
      await refresh();
      setMessage(count === 0
        ? 'لا توجد عمليات مرفوضة لإعادة المحاولة.'
        : `أعيدت محاولة ${count} عملية. نجح إرسال ${result.synced}، ورُفض ${result.rejected}.`);
    } catch {
      await refresh().catch(() => undefined);
      setMessage('تعذرت إعادة المحاولة. بقيت العمليات محفوظة محلياً.');
    } finally {
      setSyncing(false);
    }
  }, [database, refresh, syncEnabled, syncing]);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Link href="/" asChild><Pressable style={styles.backButton}><Text style={styles.backText}>الرئيسية</Text></Pressable></Link>
        <Text style={styles.title}>مزامنة البيانات</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>حالة الاتصال</Text>
          <Text style={styles.value}>{!isReadingSyncConfigured ? 'عنوان API غير مضبوط' : syncEnabled ? 'المزامنة مفعّلة لهذا الحساب' : 'يلزم تسجيل الدخول والموافقة على المزامنة'}</Text>
          <Text style={styles.description}>{isReadingSyncConfigured
            ? 'تُرسل التغييرات المحلية وتُسحب بيانات الحساب بعد تسجيل الدخول والموافقة الصريحة على مزامنة هذا الجهاز.'
            : 'أضف EXPO_PUBLIC_API_URL إلى بيئة التطبيق، ثم سجّل الدخول ووافق على المزامنة من صفحة الحساب.'}</Text>
        </View>
        <View style={styles.metrics}>
          <View style={styles.metric}><Text style={styles.metricValue}>{status?.pending ?? '—'}</Text><Text style={styles.metricLabel}>بانتظار الإرسال</Text></View>
          <View style={styles.metric}><Text style={styles.metricValue}>{status?.failed ?? '—'}</Text><Text style={styles.metricLabel}>عمليات مرفوضة</Text></View>
          <View style={styles.metric}><Text style={styles.metricValue}>{status?.cursor ?? '—'}</Text><Text style={styles.metricLabel}>مؤشر الاستقبال</Text></View>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>آخر مزامنة ناجحة</Text>
          <Text style={styles.value}>{status?.lastSuccessAt ? new Date(status.lastSuccessAt).toLocaleString() : 'لم تتم المزامنة بعد'}</Text>
        </View>
        {!syncEnabled ? <Link href="/auth" asChild><Pressable style={styles.secondaryButton}><Text style={styles.secondaryText}>فتح الحساب وتفعيل المزامنة</Text></Pressable></Link> : null}
        <Pressable accessibilityRole="button" disabled={!isReadingSyncConfigured || !syncEnabled || syncing} onPress={syncNow} style={[styles.primaryButton, (!isReadingSyncConfigured || !syncEnabled || syncing) && styles.disabled]}>
          <Text style={styles.primaryText}>{syncing ? 'جارٍ المزامنة…' : 'مزامنة الآن'}</Text>
        </Pressable>
        {status?.failed ? (
          <Pressable accessibilityRole="button" disabled={!isReadingSyncConfigured || !syncEnabled || syncing} onPress={retryFailed} style={[styles.secondaryButton, (!isReadingSyncConfigured || !syncEnabled || syncing) && styles.disabled]}>
            <Text style={styles.secondaryText}>إعادة محاولة العمليات المرفوضة ({status.failed})</Text>
          </Pressable>
        ) : null}
        {!!message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
        {status?.failedOperations.map((item) => (
          <View key={item.id} style={styles.errorCard}>
            <Text style={styles.errorTitle}>{item.operationType}</Text>
            <Text style={styles.errorText}>{item.lastError ?? 'لم يحدد الخادم سبب الرفض.'}</Text>
            <Text style={styles.errorMeta}>عدد المحاولات: {item.attempts}</Text>
          </View>
        ))}
        <Text style={styles.notice}>تُحفظ القراءة محلياً أولاً. لا تُرفع بيانات هذا الجهاز إلا بعد تسجيل الدخول وتفعيل الموافقة الصريحة من صفحة الحساب. عند تفعيلها، تُربط التغييرات بهوية الحساب وتصبح متاحة للأجهزة الأخرى المسجلة في الحساب.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 64, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  title: { color: colors.foreground, fontSize: 18, fontWeight: '700' },
  backButton: { minHeight: 44, justifyContent: 'center' },
  backText: { color: colors.brand, fontSize: 13, fontWeight: '600' },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { padding: spacing.md, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.xs },
  cardTitle: { color: colors.foreground, fontWeight: '700', fontSize: 14 },
  value: { color: colors.brand, fontWeight: '700', fontSize: 15 },
  description: { color: colors.muted, fontSize: 12, lineHeight: 20 },
  metrics: { flexDirection: 'row', gap: spacing.sm },
  metric: { flex: 1, alignItems: 'center', padding: spacing.sm, borderRadius: 12, backgroundColor: colors.surface },
  metricValue: { color: colors.foreground, fontSize: 20, fontWeight: '700' },
  metricLabel: { color: colors.muted, fontSize: 10, textAlign: 'center' },
  primaryButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.brand },
  primaryText: { color: '#fff', fontWeight: '700' },
  secondaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  secondaryText: { color: colors.brand, fontWeight: '700' },
  disabled: { opacity: 0.55 },
  message: { color: colors.brand, textAlign: 'center', lineHeight: 22 },
  errorCard: { padding: spacing.md, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 5 },
  errorTitle: { color: colors.foreground, fontWeight: '700' },
  errorText: { color: '#a12828', fontSize: 12, lineHeight: 18 },
  errorMeta: { color: colors.muted, fontSize: 11 },
  notice: { color: colors.muted, fontSize: 12, lineHeight: 21, textAlign: 'center', marginTop: spacing.sm },
});
