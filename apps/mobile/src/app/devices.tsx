import { useCallback, useState } from 'react';
import { Link, useFocusEffect } from 'expo-router';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme/tokens';
import { listRegisteredDevices, revokeRegisteredDevice, type DeviceRecord } from '../auth/auth-service';

export default function DevicesScreen() {
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState('');
  const refresh = useCallback(async () => {
    try { setDevices(await listRegisteredDevices()); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'تعذر تحميل الأجهزة.'); }
  }, []);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  const revoke = useCallback(async (id: string) => {
    setBusyId(id); setMessage('');
    try { await revokeRegisteredDevice(id); await refresh(); setMessage('تم إلغاء وصول الجهاز.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'تعذر إلغاء الجهاز.'); }
    finally { setBusyId(''); }
  }, [refresh]);
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}><Link href="/auth" asChild><Pressable><Text style={styles.back}>الحساب</Text></Pressable></Link><Text style={styles.title}>الأجهزة المرتبطة</Text></View>
      <ScrollView contentContainerStyle={styles.list}>
        <Text style={styles.info}>يمكنك إلغاء وصول أي جهاز. سيُرفض تجديد رموزه، كما تُلغى جلسات التحديث التابعة له.</Text>
        {devices.map((device) => (
          <View key={device.id} style={styles.card}>
            <View style={styles.row}><Text style={styles.name}>{device.deviceName}</Text><Text style={styles.platform}>{device.platform}</Text></View>
            <Text style={styles.meta}>آخر نشاط: {new Date(device.lastSeenAt).toLocaleString()}</Text>
            <Text style={styles.meta}>{device.isCurrent ? 'هذا الجهاز الحالي' : 'جهاز آخر'}</Text>
            <Pressable disabled={busyId === device.id} onPress={() => revoke(device.id)} style={[styles.button, device.isCurrent && styles.currentButton]}>
              <Text style={[styles.buttonText, device.isCurrent && styles.currentText]}>{busyId === device.id ? 'جارٍ الإلغاء…' : device.isCurrent ? 'إلغاء هذا الجهاز' : 'إلغاء الوصول'}</Text>
            </Pressable>
          </View>
        ))}
        {devices.length === 0 && <Text style={styles.info}>لا توجد أجهزة نشطة.</Text>}
        {!!message && <Text style={styles.message}>{message}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 64, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  title: { color: colors.foreground, fontSize: 18, fontWeight: '700' },
  back: { color: colors.brand, fontWeight: '700' },
  list: { padding: spacing.lg, gap: spacing.md },
  info: { color: colors.muted, fontSize: 13, lineHeight: 22, textAlign: 'center' },
  card: { padding: spacing.md, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { color: colors.foreground, fontWeight: '800' },
  platform: { color: colors.brand, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 11 },
  button: { minHeight: 42, borderRadius: 10, backgroundColor: '#FCE8E6', alignItems: 'center', justifyContent: 'center' },
  currentButton: { backgroundColor: colors.brand },
  buttonText: { color: '#A12828', fontWeight: '700' },
  currentText: { color: '#fff' },
  message: { color: colors.brand, textAlign: 'center' },
});
