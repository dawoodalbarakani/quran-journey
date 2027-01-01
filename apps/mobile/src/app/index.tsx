import { StyleSheet, Text, View } from 'react-native';
import { colors, layout, spacing } from '../theme/tokens';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>QURAN JOURNEY</Text>
      <Text style={styles.title}>رِحلة</Text>
      <Text style={styles.subtitle}>رحلتك مع القرآن، خطوةً بعد خطوة.</Text>
      <Text style={styles.note}>نسخة تأسيسية — ستضاف القراءة والحفظ والتدبر في المراحل التالية.</Text>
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
  note: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: spacing.lg, lineHeight: 22 },
});
