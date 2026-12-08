import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AccountScreen from './account/AccountScreen';
import AuthScreen from './account/AuthScreen';
import NicknameSetup from './account/NicknameSetup';
import { account, onAccountChange } from './account/AccountApi';
import { watchGoogleReplies } from './account/googleSignIn';
import HistoryScreen from './history/HistoryScreen';
import LobbyScreen from './screens/LobbyScreen';
import RoomScreen from './screens/RoomScreen';
import LanguageSwitcher from './LanguageSwitcher';
import { loadLang, t, useLang } from './i18n';

const tabStyle = (selected) => ({ flex: 1, paddingVertical: 16, borderBottomWidth: 2, borderBottomColor: selected ? '#5b8cff' : 'transparent' });
const tabText = (selected) => ({ color: selected ? '#b5c7ff' : '#9aa2b1', textAlign: 'center', fontSize: 15, fontWeight: '600' });

export default function MainApp({ scheme }) {
  useLang();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(undefined);
  const [page, setPage] = useState('cinema');
  const [active, setActive] = useState(null);
  const [google, setGoogle] = useState(null);

  useEffect(() => { void loadLang().finally(() => setReady(true)); }, []);

  useEffect(() => {
    let alive = true;
    const load = () => { account.current().then(found => { if (alive) setUser(found || null); }).catch(() => { if (alive) setUser(null); }); };
    load();
    const off = onAccountChange(load);
    return () => { alive = false; off(); };
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    setPage(current => current === 'account' ? 'cinema' : current);
    void account.refreshProfile().catch(() => {});
  }, [uid]);

  const finishGoogle = useCallback(async (token) => {
    setGoogle({ busy: true });
    try { await account.signInWithGoogle(token); setGoogle(null); setPage('cinema'); }
    catch (problem) { setGoogle({ error: problem }); }
  }, []);
  useEffect(() => watchGoogleReplies(scheme, token => { void finishGoogle(token); }), [scheme, finishGoogle]);

  useEffect(() => {
    if (user === null && active) { active.relay.close(); setActive(null); }
  }, [user, active]);

  const enterRoom = useCallback((relay, session) => setActive({ relay, session }), []);
  const leaveRoom = useCallback(() => setActive(null), []);

  const tabs = [['cinema', t('nav.cinema')], ['history', t('nav.history')], ['account', t('nav.account')]];

  let body = null, header = null;
  if (!ready || user === undefined) {
    body = <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#5b8cff" /></View>;
  } else if (!user) {
    header = <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, minHeight: 52, borderBottomWidth: 1, borderBottomColor: '#262b36' }}>
      {page === 'account'
        ? <TouchableOpacity accessibilityRole="button" onPress={() => setPage('cinema')} style={{ padding: 12 }}><Text style={{ color: '#b5c7ff', fontSize: 15, fontWeight: '600' }}>← {t('desktop.back')}</Text></TouchableOpacity>
        : <View />}
      <LanguageSwitcher />
    </View>;
    body = page === 'account'
      ? <AccountScreen onOpenHistory={() => setPage('history')} />
      : <AuthScreen scheme={scheme} google={google} onGoogleState={setGoogle} onGoogleToken={finishGoogle} onEmail={() => { setGoogle(null); setPage('account'); }} />;
  } else if (!user.nickname) {
    header = <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 8, minHeight: 52, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#262b36' }}><LanguageSwitcher /></View>;
    body = <NicknameSetup />;
  } else if (active) {
    body = <RoomScreen relay={active.relay} session={active.session} onLeave={leaveRoom} />;
  } else {
    header = <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#262b36', paddingRight: 8 }}>
      {tabs.map(([key, label]) => <TouchableOpacity key={key} accessibilityRole="tab" accessibilityState={{ selected: page === key }} onPress={() => setPage(key)} style={tabStyle(page === key)}><Text numberOfLines={1} style={tabText(page === key)}>{label}</Text></TouchableOpacity>)}
      <LanguageSwitcher />
    </View>;
    body = page === 'history' ? <HistoryScreen onOpenAccount={() => setPage('account')} />
      : page === 'account' ? <AccountScreen onOpenHistory={() => setPage('history')} />
      : <LobbyScreen nickname={user.nickname} onEnter={enterRoom} />;
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0f1115' }} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        {header}
        {body}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
