import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { account } from '../account/AccountApi';
import { localHistory } from './LocalHistory';
import { accountErrorText, formatClock, formatDay, t, useLang } from '../i18n';

export default function HistoryScreen({ onOpenAccount }) {
  useLang();
  const [entries, setEntries] = useState([]);
  const [user, setUser] = useState(null);
  const [scope, setScope] = useState('loading');
  const [deviceCount, setDeviceCount] = useState(0);
  const [busy, setBusy] = useState(false), [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null), [info, setInfo] = useState(false), [confirmClear, setConfirmClear] = useState(false);

  async function refresh() {
    setBusy(true); setError(null); setConfirmClear(false);
    try {
      const found = await account.current();
      setUser(found); setScope(found ? 'account' : 'device');
      const device = await localHistory.list();
      setDeviceCount(found ? device.length : 0);
      setEntries(found ? await account.history.list() : device);
      setLoaded(true);
    } catch (e) {
      setError(e);
      if (!await account.current().catch(() => null)) { setUser(null); setScope('device'); }
    } finally { setBusy(false); }
  }
  useEffect(() => { void refresh(); }, []);

  async function clear() {
    setBusy(true); setError(null); setInfo(false);
    try {
      if (scope === 'account') await account.history.clear();
      else await localHistory.clear();
      setEntries([]); setConfirmClear(false);
    } catch (e) { setError(e); }
    finally { setBusy(false); }
  }

  async function moveDeviceHistory() {
    setBusy(true); setError(null); setInfo(false);
    try {
      const device = await localHistory.list();
      for (const item of device) await account.history.add(item);
      await localHistory.clear();
      setDeviceCount(0); setInfo(true);
      setEntries(await account.history.list());
    } catch (e) { setError(e); }
    finally { setBusy(false); }
  }

  const button = (label, action, danger = false) => (
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={action} style={[s.button, danger && s.danger, busy && s.disabled]}>
      <Text style={s.buttonText}>{label}</Text>
    </TouchableOpacity>
  );
  return <View style={s.page}><FlatList
    data={entries} keyExtractor={item => item.id} contentContainerStyle={s.content}
    refreshing={busy} onRefresh={() => void refresh()}
    ListHeaderComponent={<View style={s.header}>
      <Text style={s.title}>{t('hist.title')}</Text>
      <Text style={s.description}>{scope === 'account' && user ? t('hist.scopeAccount', { email: user.email }) : scope === 'device' ? t('hist.scopeDevice') : t('hist.loading')}</Text>
      {scope === 'device' && !!onOpenAccount && <TouchableOpacity accessibilityRole="link" onPress={onOpenAccount}><Text style={s.link}>{t('hist.signInLink')}</Text></TouchableOpacity>}
      <Text style={s.description}>{t('hist.about')}</Text>
      {!!error && <Text accessibilityRole="alert" style={s.error}>{accountErrorText(error)}</Text>}
      {info && <Text accessibilityLiveRegion="polite" style={s.info}>{t('hist.moved')}</Text>}
      {scope === 'account' && deviceCount > 0 && <View style={s.confirm}>
        <Text style={s.text}>{t('hist.moveText', { count: deviceCount })}</Text>
        <View style={s.actions}>{button(t('hist.move'), () => void moveDeviceHistory())}</View>
      </View>}
      <View style={s.actions}>{button(t('hist.refresh'), () => void refresh())}{entries.length > 0 && button(t('hist.clear'), () => setConfirmClear(true), true)}</View>
      {confirmClear && <View style={s.confirm}><Text style={s.text}>{scope === 'account' ? t('hist.confirmAccount') : t('hist.confirmDevice')}</Text><View style={s.actions}>{button(t('hist.delete'), () => void clear(), true)}{button(t('acc.cancel'), () => setConfirmClear(false))}</View></View>}
    </View>}
    ListEmptyComponent={loaded && !busy && !error ? <Text style={s.empty}>{t('hist.empty')}</Text> : null}
    renderItem={({ item }) => <View style={s.card}>
      <Text style={s.film}>{item.title || t('hist.untitled')}</Text>
      <Text style={s.date}>{formatDay(new Date(item.watched_at))}</Text>
      <Text style={s.text}>{t('hist.startedAt', { time: formatClock(new Date(item.watched_at)) })}</Text>
      <Text selectable numberOfLines={2} style={s.url}>{item.url}</Text>
    </View>}
  /></View>;
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0f1115' }, content: { padding: 20, paddingBottom: 40, gap: 14, maxWidth: 700, width: '100%', alignSelf: 'center' },
  header: { gap: 14, marginBottom: 6 }, title: { fontSize: 28, fontWeight: '700', color: '#fff' }, description: { fontSize: 14, lineHeight: 21, color: '#a9b5c9' },
  link: { fontSize: 15, lineHeight: 22, color: '#8fb0ff', fontWeight: '600' },
  card: { backgroundColor: '#1b2130', borderRadius: 14, padding: 18, gap: 7 }, film: { color: '#fff', fontSize: 19, fontWeight: '600' }, date: { color: '#a9c2ff', fontSize: 16, marginTop: 4 },
  text: { fontSize: 15, color: '#dce2ef', lineHeight: 21 }, url: { fontSize: 13, color: '#98a4bb', marginTop: 5 }, empty: { color: '#a9b5c9', fontSize: 16, lineHeight: 24, paddingVertical: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, button: { padding: 13, backgroundColor: '#315cca', borderRadius: 10 }, buttonText: { color: '#fff', fontSize: 14, fontWeight: '600' }, danger: { backgroundColor: '#55323b' }, disabled: { opacity: 0.5 },
  error: { color: '#ffcaad', backgroundColor: '#332923', borderRadius: 10, padding: 14 }, info: { color: '#cfe8d4', backgroundColor: '#1d3126', borderRadius: 10, padding: 14 },
  confirm: { padding: 14, gap: 12, backgroundColor: '#252b38', borderRadius: 12 },
});
