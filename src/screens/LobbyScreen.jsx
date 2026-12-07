import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { account } from '../account/AccountApi';
import { RelayClient } from '../net/RelayClient';
import { parseRoomCode } from '../utils/roomLinks';
import { errorText, t, useLang } from '../i18n';

const NAME_KEY = 'wp:name';

export default function LobbyScreen({ onEnter }) {
  useLang();
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lockedNick, setLockedNick] = useState('');
  const nameTouched = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const applyNickname = (found) => {
      if (!mounted.current) return false;
      setLockedNick(found?.nickname || '');
      if (found?.nickname) setName(found.nickname);
      return !!found?.nickname;
    };
    (async () => {
      const found = await account.current().catch(() => null);
      if (!applyNickname(found)) {
        const savedName = await AsyncStorage.getItem(NAME_KEY);
        if (mounted.current && savedName && !nameTouched.current) setName(savedName);
      }
      if (found) applyNickname(await account.refreshProfile().catch(() => account.current().catch(() => null)));
    })();
    return () => { mounted.current = false; };
  }, []);

  async function persist() {
    if (!lockedNick) await AsyncStorage.setItem(NAME_KEY, name.trim());
  }

  async function nameIsFree() {
    if (lockedNick || !name.trim()) return true;
    setBusy(true);
    let taken = false;
    try { taken = await account.isNameTaken(name); } catch { taken = false; }
    if (!mounted.current) return false;
    if (taken) { setBusy(false); setError(t('lobby.nameTaken')); return false; }
    return true;
  }

  async function handleCreate() {
    setError('');
    if (!await nameIsFree()) return;
    const finalName = lockedNick || name.trim() || t('role.host');
    setBusy(true);
    await persist();
    const relay = new RelayClient();
    try {
      await relay.connect();
    } catch (problem) {
      setBusy(false);
      setError(errorText(problem, 'app.errConnect'));
      return;
    }
    const unsubscribe = relay.onMessage((msg) => {
      if (msg.type === 'created') {
        unsubscribe();
        setBusy(false);
        onEnter(relay, {
          roomCode: msg.room,
          isHost: true,
          myName: finalName,
          initialNames: msg.names,
          initialState: { url: '', kind: null, playing: false, time: 0 },
        });
      } else if (msg.type === 'error') {
        unsubscribe();
        setBusy(false);
        setError(msg.message);
      }
    });
    relay.send({ type: 'create', name: finalName });
  }

  async function handleJoin() {
    setError('');
    let code;
    try { code = parseRoomCode(roomCode); }
    catch (problem) { setError(errorText(problem, 'app.checkCode')); return; }
    if (!await nameIsFree()) return;
    const finalName = lockedNick || name.trim() || t('role.guest');
    setBusy(true);
    await persist();
    const relay = new RelayClient();
    try {
      await relay.connect();
    } catch (problem) {
      setBusy(false);
      setError(errorText(problem, 'app.errConnect'));
      return;
    }
    const unsubscribe = relay.onMessage((msg) => {
      if (msg.type === 'joined') {
        unsubscribe();
        setBusy(false);
        onEnter(relay, {
          roomCode: msg.room,
          isHost: false,
          myName: finalName,
          initialNames: msg.names,
          initialState: msg.state,
        });
      } else if (msg.type === 'error') {
        unsubscribe();
        setBusy(false);
        relay.close();
        setError(msg.message);
      }
    });
    relay.send({ type: 'join', room: code, name: finalName });
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>🎬 {t('brand')}</Text>
        <Text style={styles.subtitle}>{t('app.subtitle')}</Text>

        <Text style={styles.label}>{t('lobby.name')}</Text>
        <TextInput
          style={[styles.input, !!lockedNick && styles.inputLocked]}
          placeholder={t('app.namePlaceholder')}
          placeholderTextColor="#6b7280"
          value={name}
          onChangeText={(text) => { nameTouched.current = true; setName(text); }}
          maxLength={24}
          editable={!busy && !lockedNick}
          accessibilityHint={lockedNick ? t('lobby.nameLocked') : undefined}
        />
        {!!lockedNick && <Text style={styles.nameHint}>{t('lobby.nameLocked')}</Text>}

        <View style={styles.block}>
          <Text style={styles.blockTitle}>{t('app.createTitle')}</Text>
          <Text style={styles.hint}>{t('app.createHint')}</Text>
          <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={handleCreate} disabled={busy}>
            <Text style={styles.btnPrimaryText}>{t('app.createTitle')}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.divider}>{t('app.or')}</Text>

        <View style={styles.block}>
          <Text style={styles.blockTitle}>{t('app.joinTitle')}</Text>
          <Text style={styles.label}>{t('app.codeLabel')}</Text>
          <TextInput
            style={styles.input}
            placeholder={t('app.codePlaceholder')}
            placeholderTextColor="#6b7280"
            value={roomCode}
            onChangeText={setRoomCode}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={512}
          />
          <TouchableOpacity style={[styles.btn, styles.btnSecondary]} onPress={handleJoin} disabled={busy}>
            <Text style={styles.btnSecondaryText}>{t('app.join')}</Text>
          </TouchableOpacity>
        </View>

        {busy && (
          <View style={{ marginTop: 12, alignItems: 'center' }}>
            <ActivityIndicator color="#5b8cff" />
            <Text style={styles.busyHint}>
              {t('app.connecting')}
            </Text>
          </View>
        )}
        {!!error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#0f1115' },
  container: { padding: 24, paddingTop: 24, paddingBottom: 48 },
  title: { fontSize: 26, fontWeight: '700', color: '#e8eaed', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#9aa2b1', marginBottom: 24 },
  label: { fontSize: 12.5, color: '#9aa2b1', marginBottom: 6, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#2c3140',
    backgroundColor: '#0f1218',
    color: '#e8eaed',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 14,
  },
  block: { backgroundColor: '#171a21', borderWidth: 1, borderColor: '#262b36', borderRadius: 16, padding: 18, marginTop: 8 },
  blockTitle: { fontSize: 16, fontWeight: '600', color: '#e8eaed', marginBottom: 6 },
  hint: { fontSize: 12.5, color: '#9aa2b1', marginBottom: 12, lineHeight: 17 },
  inputLocked: { opacity: 0.75 },
  nameHint: { fontSize: 12, color: '#8fb0ff', marginTop: 6, lineHeight: 17 },
  divider: { textAlign: 'center', color: '#616a7a', fontSize: 12, marginVertical: 18 },
  btn: { borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  btnPrimary: { backgroundColor: '#5b8cff' },
  btnPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  btnSecondary: { backgroundColor: '#262b36' },
  btnSecondaryText: { color: '#e8eaed', fontWeight: '700', fontSize: 14 },
  error: { color: '#ff6b6b', fontSize: 13, marginTop: 12 },
  busyHint: { color: '#9aa2b1', fontSize: 12, marginTop: 8, textAlign: 'center' },
});
