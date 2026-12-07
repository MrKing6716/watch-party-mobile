import { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import AccountScreen from './src/account/AccountScreen';
import HistoryScreen from './src/history/HistoryScreen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import LobbyScreen from './src/screens/LobbyScreen';
import RoomScreen from './src/screens/RoomScreen';
import LanguageSwitcher from './src/LanguageSwitcher';
import { loadLang, t, useLang } from './src/i18n';

export default function App() {
  useLang();
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState('cinema');
  const [active, setActive] = useState(null);
  useEffect(() => { void loadLang().finally(() => setReady(true)); }, []);

  const tabs = [['cinema', t('nav.cinema')], ['history', t('nav.history')], ['account', t('nav.account')]];
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0f1115' }} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        {ready && !active && <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#262b36', paddingRight: 8 }}>
          {tabs.map(([key, label]) => <TouchableOpacity key={key} accessibilityRole="tab" accessibilityState={{ selected: page === key }} onPress={() => setPage(key)} style={{ flex: 1, paddingVertical: 16, borderBottomWidth: 2, borderBottomColor: page === key ? '#5b8cff' : 'transparent' }}><Text numberOfLines={1} style={{ color: page === key ? '#b5c7ff' : '#9aa2b1', textAlign: 'center', fontSize: 15, fontWeight: '600' }}>{label}</Text></TouchableOpacity>)}
          <LanguageSwitcher />
        </View>}
        {!ready ? null : active ? (
          <RoomScreen relay={active.relay} session={active.session} onLeave={() => setActive(null)} />
        ) : (
          page === 'history' ? <HistoryScreen onOpenAccount={() => setPage('account')} /> : page === 'account' ? <AccountScreen onOpenHistory={() => setPage('history')} /> :<LobbyScreen onEnter={(relay, session) => setActive({ relay, session })} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
