import { StyleSheet, Text, View } from 'react-native';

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
    padding: 28,
    backgroundColor: '#F5F1E8',
  },
  eyebrow: { color: '#176B48', fontSize: 12, letterSpacing: 2, marginBottom: 12 },
  title: { color: '#202923', fontSize: 42, fontWeight: '700', marginBottom: 10 },
  subtitle: { color: '#202923', fontSize: 18, textAlign: 'center' },
  note: { color: '#5B655E', fontSize: 13, textAlign: 'center', marginTop: 28, lineHeight: 22 },
});
