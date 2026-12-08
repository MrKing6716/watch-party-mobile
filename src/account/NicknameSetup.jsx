import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { account } from './AccountApi';
import { AccountError } from './firebaseAccount';
import { accountErrorText, t, useLang } from '../i18n';

export default function NicknameSetup() {
  useLang();
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function save() {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      if (!nickname.trim()) throw new AccountError('NICKNAME_REQUIRED', 'Choose a nickname.');
      await account.setNickname(nickname);
    } catch (problem) { setError(problem); setBusy(false); }
  }

  return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Text style={s.brand}>🎬 {t('brand')}</Text>
    <View style={s.card}>
      <Text style={s.title}>{t('nick.title')}</Text>
      <Text style={s.text}>{t('nick.text')}</Text>
      {!!error && <Text accessibilityRole="alert" style={s.error}>{accountErrorText(error)}</Text>}
      <Text style={s.label}>{t('acc.nickname')}</Text>
      <TextInput accessibilityLabel={t('acc.nickname')} style={s.input} value={nickname} onChangeText={setNickname} editable={!busy}
        autoCorrect={false} autoComplete="nickname" textContentType="nickname" maxLength={24} autoFocus
        placeholder={t('acc.nicknamePlaceholder')} placeholderTextColor="#6f7a8e" onSubmitEditing={() => void save()} returnKeyType="done" />
      {busy && <ActivityIndicator color="#b5c7ff" style={{ marginBottom: 10 }} />}
      <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => void save()} style={[s.button, busy && s.disabled]}>
        <Text style={s.buttonText}>{t('nick.continue')}</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => void account.logout()} style={s.plain}>
        <Text style={s.plainText}>{t('acc.logout')}</Text>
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
  text: { fontSize: 14, color: '#9aa2b1', lineHeight: 20, marginBottom: 16 },
  error: { color: '#ff8a8a', fontSize: 13.5, lineHeight: 19, marginBottom: 12 },
  label: { fontSize: 12.5, color: '#9aa2b1', marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#2c3140', backgroundColor: '#0f1218', color: '#e8eaed', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 14 },
  button: { backgroundColor: '#5b8cff', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  plain: { paddingVertical: 12, alignItems: 'center', marginTop: 6 },
  plainText: { color: '#b5c7ff', fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.55 },
});
