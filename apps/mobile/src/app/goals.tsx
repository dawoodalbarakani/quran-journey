import { useCallback, useState } from 'react';
import { Link, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { getReadingGoals, saveReadingGoals } from '../database/reading-repository';
import { colors, spacing } from '../theme/tokens';

export default function GoalsScreen() {
  const database = useSQLiteContext();
  const [pages, setPages] = useState('5');
  const [minutes, setMinutes] = useState('15');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    getReadingGoals(database).then((value) => {
      if (active) { setPages(String(value.targetPages)); setMinutes(String(value.targetMinutes)); }
    }).catch(() => { if (active) setMessage('تعذر تحميل أهداف القراءة.'); });
    return () => { active = false; };
  }, [database]));

  const save = useCallback(async () => {
    const targetPages = Number(pages);
    const targetMinutes = Number(minutes);
    if (!Number.isInteger(targetPages) || targetPages < 1 || targetPages > 604) {
      setMessage('أدخل هدفاً صحيحاً للصفحات من 1 إلى 604.');
      return;
    }
    if (!Number.isInteger(targetMinutes) || targetMinutes < 1 || targetMinutes > 1440) {
      setMessage('أدخل هدفاً صحيحاً للدقائق من 1 إلى 1440.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      await saveReadingGoals(database, { targetPages, targetMinutes });
      setMessage('تم حفظ أهدافك على هذا الجهاز.');
    } catch {
      setMessage('تعذر حفظ الأهداف. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  }, [database, pages, minutes]);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Link href="/" asChild><Pressable style={styles.backButton}><Text style={styles.backText}>الرئيسية</Text></Pressable></Link>
        <Text style={styles.title}>أهداف القراءة</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>اجعل لرحلتك مع القرآن هدفاً يومياً يناسب وقتك، ويمكنك تغييره متى شئت.</Text>
        <View style={styles.field}>
          <Text style={styles.label}>الصفحات يومياً</Text>
          <TextInput accessibilityLabel="هدف الصفحات اليومي" keyboardType="number-pad" value={pages} onChangeText={setPages} style={styles.input} maxLength={3} />
          <Text style={styles.hint}>من صفحة واحدة إلى 604 صفحات.</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>دقائق القراءة يومياً</Text>
          <TextInput accessibilityLabel="هدف دقائق القراءة اليومي" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} style={styles.input} maxLength={4} />
          <Text style={styles.hint}>من دقيقة واحدة إلى 24 ساعة.</Text>
        </View>
        {!!message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
        <Pressable accessibilityRole="button" disabled={saving} onPress={save} style={[styles.saveButton, saving && styles.disabled]}>
          <Text style={styles.saveText}>{saving ? 'جارٍ الحفظ…' : 'حفظ الأهداف'}</Text>
        </Pressable>
        <Text style={styles.footnote}>تُحفظ الأهداف محلياً في SQLite وتبقى متاحة دون اتصال بالإنترنت.</Text>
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
  content: { padding: spacing.lg, gap: spacing.lg },
  intro: { color: colors.muted, lineHeight: 24, textAlign: 'right' },
  field: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: spacing.sm },
  label: { color: colors.foreground, fontSize: 15, fontWeight: '700' },
  input: { minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: spacing.md, color: colors.foreground, fontSize: 20, textAlign: 'right' },
  hint: { color: colors.muted, fontSize: 12 },
  message: { color: colors.brand, textAlign: 'center' },
  saveButton: { minHeight: 52, borderRadius: 12, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  footnote: { color: colors.muted, fontSize: 12, lineHeight: 20, textAlign: 'center' },
});
