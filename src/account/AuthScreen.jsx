import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { t, useLang } from '../i18n';

export default function AuthScreen({ onEmail }) {
  useLang();
  return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Text style={s.brand}>🎬 {t('brand')}</Text>
    <View style={s.card}>
      <Text style={s.title}>{t('auth.title')}</Text>
      <Text style={s.text}>{t('auth.text')}</Text>
      <TouchableOpacity accessibilityRole="button" onPress={onEmail} style={s.email}>
        <Text style={s.emailText}>{t('auth.email')}</Text>
      </TouchableOpacity>
    </View>
  </ScrollView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0f1115' },
  content: { padding: 24, paddingBottom: 48, width: '100%', maxWidth: 520, alignSelf: 'center' },
  brand: { fontSize: 26, fontWeight: '700', color: '#e8eaed', marginBottom: 20 },
  card: { backgroundColor: '#171a21', borderWidth: 1, borderColor: '#262b36', borderRadius: 16, padding: 20 },
  title: { fontSize: 20, fontWeight: '700', color: '#e8eaed', marginBottom: 8 },
  text: { fontSize: 14, color: '#9aa2b1', lineHeight: 20, marginBottom: 18 },
  email: { backgroundColor: '#5b8cff', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  emailText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
});
