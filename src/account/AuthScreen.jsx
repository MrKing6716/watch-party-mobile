import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { startGoogleSignIn } from './googleSignIn';
import { accountErrorText, t, useLang } from '../i18n';

export default function AuthScreen({ scheme, google, onGoogleState, onGoogleToken, onEmail }) {
  useLang();
  const busy = !!google?.busy;

  async function startGoogle() {
    if (busy) return;
    onGoogleState({ waiting: true });
    try {
      const token = await startGoogleSignIn(scheme);
      if (token) await onGoogleToken(token);
    } catch (problem) { onGoogleState({ error: problem }); }
  }

  return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Text style={s.brand}>🎬 {t('brand')}</Text>
    <View style={s.card}>
      <Text style={s.title}>{t('auth.title')}</Text>
      <Text style={s.text}>{t('auth.text')}</Text>
      {!!google?.error && <Text accessibilityRole="alert" style={s.error}>{accountErrorText(google.error)}</Text>}
      {(google?.waiting || busy) && !google?.error && <Text accessibilityLiveRegion="polite" style={s.info}>{t('auth.googleWaiting')}</Text>}
      <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => void startGoogle()} style={[s.google, busy && s.disabled]}>
        <Text style={s.googleMark}>G</Text>
        <Text style={s.googleText}>{t('auth.google')}</Text>
      </TouchableOpacity>
      <Text style={s.or}>{t('auth.or')}</Text>
      <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={onEmail} style={[s.email, busy && s.disabled]}>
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
  error: { color: '#ff8a8a', fontSize: 13.5, lineHeight: 19, marginBottom: 12 },
  info: { color: '#b5c7ff', fontSize: 13.5, lineHeight: 19, marginBottom: 12 },
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#ffffff', borderRadius: 8, paddingVertical: 12 },
  googleMark: { color: '#4285f4', fontSize: 18, fontWeight: '800' },
  googleText: { color: '#1f2430', fontSize: 15, fontWeight: '700' },
  or: { textAlign: 'center', color: '#7d8798', fontSize: 13, marginVertical: 14 },
  email: { backgroundColor: '#262b36', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  emailText: { color: '#e8eaed', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.55 },
});
