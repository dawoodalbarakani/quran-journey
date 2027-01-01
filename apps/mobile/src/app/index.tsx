import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, layout, spacing } from '../theme/tokens';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>QURAN JOURNEY</Text>
      <Text style={styles.title}>رِحلة</Text>
      <Text style={styles.subtitle}>رحلتك مع القرآن، خطوةً بعد خطوة.</Text>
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
  note: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: spacing.lg, lineHeight: 22 },
});
