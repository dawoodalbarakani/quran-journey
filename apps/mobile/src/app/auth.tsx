import { useCallback, useState } from 'react';
import { Link, useFocusEffect } from 'expo-router';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, spacing } from '../theme/tokens';
import { getReadingSyncConsent, getStoredAuthSession, isAuthConfigured, setReadingSyncEnabled, signIn, signOut, type AuthSession } from '../auth/auth-service';

export default function AccountScreen() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [syncConsent, setSyncConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([getStoredAuthSession(), getReadingSyncConsent()]).then(([value, consent]) => {
      if (active) { setSession(value); setSyncConsent(consent); }
    });
    return () => { active = false; };
  }, []));

  const submit = useCallback(async () => {
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      const value = await signIn({ email, password, register, displayName });
      await setReadingSyncEnabled(syncConsent);
      setSession(value); setPassword('');
      setMessage(syncConsent
        ? 'تم تسجيل الدخول وتفعيل مزامنة بيانات هذا الجهاز.'
        : 'تم تسجيل الدخول. لن تُرفع بيانات هذا الجهاز حتى توافق على المزامنة.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'تعذر إتمام العملية.');
    } finally { setBusy(false); }
  }, [busy, displayName, email, password, register, syncConsent]);

  const logout = useCallback(async () => {
    setBusy(true);
    try {
      await signOut(); setSession(null); setSyncConsent(false);
      setMessage('تم تسجيل الخروج. بقيت بيانات القراءة المحلية على الجهاز.');
    } finally { setBusy(false); }
  }, []);

  const toggleSync = useCallback(async () => {
    const next = !syncConsent;
    setSyncConsent(next);
    await setReadingSyncEnabled(next);
    setMessage(next
      ? 'وافقت على مزامنة بيانات القراءة المحلية لهذا الجهاز مع الحساب.'
      : 'تم إيقاف المزامنة. ستبقى التغييرات الجديدة محلية.');
  }, [syncConsent]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Link href="/" asChild><Pressable style={styles.back}><Text style={styles.backText}>الرئيسية</Text></Pressable></Link>
        <Text style={styles.eyebrow}>QURAN JOURNEY</Text>
        <Text style={styles.title}>الحساب والمزامنة</Text>
        {session ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>أنت مسجل الدخول</Text>
            <Text style={styles.email}>{session.user.email}</Text>
            <Text style={styles.muted}>الحساب: {session.user.id.slice(0, 8)}…</Text>
            <Pressable onPress={toggleSync} style={styles.consent}>
              <View style={[styles.check, syncConsent && styles.checked]}>{syncConsent ? <Text style={styles.checkmark}>✓</Text> : null}</View>
              <Text style={styles.consentText}>السماح بمزامنة بيانات القراءة المحلية لهذا الجهاز مع حسابي.</Text>
            </Pressable>
            <Text style={styles.muted}>إيقاف المزامنة يمنع إرسال التغييرات الجديدة، ولا يحذف البيانات التي سبق رفعها.</Text>
            <Link href="/devices" asChild><Pressable style={styles.secondary}><Text style={styles.secondaryText}>إدارة الأجهزة المرتبطة</Text></Pressable></Link>
            <Pressable disabled={busy} onPress={logout} style={styles.danger}><Text style={styles.dangerText}>{busy ? 'جارٍ التنفيذ…' : 'تسجيل الخروج'}</Text></Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{register ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}</Text>
            {register && <TextInput value={displayName} onChangeText={setDisplayName} placeholder="الاسم الظاهر (اختياري)" placeholderTextColor={colors.muted} style={styles.input} />}
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="البريد الإلكتروني" placeholderTextColor={colors.muted} style={styles.input} />
            <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="كلمة المرور (12 حرفاً على الأقل)" placeholderTextColor={colors.muted} style={styles.input} />
            <Pressable onPress={() => setSyncConsent((value) => !value)} style={styles.consent}>
              <View style={[styles.check, syncConsent && styles.checked]}>{syncConsent ? <Text style={styles.checkmark}>✓</Text> : null}</View>
              <Text style={styles.consentText}>أوافق على رفع بيانات القراءة المحلية الموجودة في هذا الجهاز إلى حسابي ومزامنتها مع أجهزتي الأخرى، بما فيها الإشارات والتقدم والأهداف وسجل الجلسات.</Text>
            </Pressable>
            <Text style={styles.muted}>هذا الخيار اختياري. إذا لم تفعّله، فلن تُرفع بيانات هذا الجهاز. يمكنك الموافقة لاحقاً من صفحة الحساب.</Text>
            <Pressable disabled={busy || !isAuthConfigured()} onPress={submit} style={[styles.primary, (busy || !isAuthConfigured()) && styles.disabled]}>
              <Text style={styles.primaryText}>{busy ? 'جارٍ التنفيذ…' : register ? 'إنشاء الحساب' : 'تسجيل الدخول'}</Text>
            </Pressable>
            <Pressable onPress={() => { setRegister((value) => !value); setMessage(''); }}><Text style={styles.switchText}>{register ? 'لديك حساب؟ تسجيل الدخول' : 'ليس لديك حساب؟ إنشاء حساب'}</Text></Pressable>
          </View>
        )}
        {!!message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
        <Text style={styles.muted}>{isAuthConfigured() ? 'خادم الحسابات مهيأ.' : 'يلزم ضبط EXPO_PUBLIC_API_URL لتفعيل الحسابات.'}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { color: colors.brand, fontWeight: '700' },
  eyebrow: { color: colors.brand, letterSpacing: 2, textAlign: 'center', marginTop: spacing.lg },
  title: { color: colors.foreground, fontSize: 27, fontWeight: '800', textAlign: 'center', marginBottom: spacing.md },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: spacing.lg, gap: spacing.md },
  cardTitle: { color: colors.foreground, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  email: { color: colors.brand, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 19, textAlign: 'center' },
  input: { minHeight: 50, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, color: colors.foreground, backgroundColor: colors.background, textAlign: 'right' },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 1, borderColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.brand },
  checkmark: { color: '#fff', fontWeight: '800' },
  consentText: { flex: 1, color: colors.foreground, fontSize: 12, lineHeight: 20, textAlign: 'right' },
  primary: { minHeight: 50, borderRadius: 12, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontWeight: '800' },
  secondary: { minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.brand, fontWeight: '700' },
  danger: { minHeight: 46, borderRadius: 10, backgroundColor: '#FCE8E6', alignItems: 'center', justifyContent: 'center' },
  dangerText: { color: '#A12828', fontWeight: '700' },
  disabled: { opacity: 0.5 },
  switchText: { color: colors.brand, textAlign: 'center', fontWeight: '700', padding: spacing.sm },
  message: { color: colors.brand, textAlign: 'center', lineHeight: 22 },
});
