import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { account } from './AccountApi';
import { accountErrorText, t, useLang } from '../i18n';

export default function AccountScreen({ onOpenHistory }) {
  useLang();
  const [mode, setMode] = useState('loading');
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [repeat, setRepeat] = useState('');
  const [nickname, setNickname] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(null);

  useEffect(() => {
    void account.current().then(found => {
      if (found) {
        setUser(found); setNickname(found.nickname || ''); setMode('profile');
        account.refreshProfile().then(fresh => { if (fresh) { setUser(fresh); setNickname(fresh.nickname || ''); } }).catch(() => {});
      }
      else if (account.pendingEmail()) { setEmail(account.pendingEmail()); setMode('verify'); }
      else setMode('login');
    }).catch(() => setMode('login'));
  }, []);

  function go(next, message = null) { setMode(next); setNotice(message); setPassword(''); setRepeat(''); setShowPassword(false); }
  async function run(action) {
    if (busy) return;
    setBusy(true); setNotice(null);
    try { await action(); }
    catch (e) { setNotice({ kind: 'error', error: e }); }
    finally { setBusy(false); }
  }
  function signedIn(found) { setUser(found); setNickname(found.nickname || ''); go('profile', { kind: 'info', key: 'acc.signedIn' }); }

  const button = (label, action, variant = 'primary') => (
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={action} style={[s.button, variant === 'plain' && s.plain, variant === 'danger' && s.danger, busy && s.disabled]}>
      <Text style={[s.buttonText, variant === 'plain' && s.plainText]}>{label}</Text>
    </TouchableOpacity>
  );
  const field = (label, value, onChange, kind) => <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} style={s.input} value={value} onChangeText={onChange} editable={!busy}
      autoCapitalize="none" autoCorrect={false} secureTextEntry={kind !== 'email' && !showPassword}
      keyboardType={kind === 'email' ? 'email-address' : 'default'}
      autoComplete={kind === 'email' ? 'email' : kind === 'new-password' ? 'new-password' : 'current-password'}
      textContentType={kind === 'email' ? 'emailAddress' : kind === 'new-password' ? 'newPassword' : 'password'}
      placeholder={kind === 'email' ? 'name@example.com' : ''} placeholderTextColor="#6f7a8e" />
  </View>;
  const nicknameField = (label) => <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} style={s.input} value={nickname} onChangeText={setNickname} editable={!busy}
      autoCorrect={false} autoComplete="nickname" textContentType="nickname" maxLength={24}
      placeholder={t('acc.nicknamePlaceholder')} placeholderTextColor="#6f7a8e" />
  </View>;
  const togglePassword = <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: showPassword }} onPress={() => setShowPassword(!showPassword)} style={s.toggle}>
    <Text style={s.toggleText}>{showPassword ? '☑' : '☐'} {t('acc.showPassword')}</Text>
  </TouchableOpacity>;

  return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Text style={s.title}>{t(('acc.title.' + mode))}</Text>
    {!!notice && <Text accessibilityRole={notice.kind === 'error' ? 'alert' : 'text'} accessibilityLiveRegion="polite" style={notice.kind === 'error' ? s.error : s.info}>{notice.kind === 'error' ? accountErrorText(notice.error) : t(notice.key)}</Text>}
    {busy && <ActivityIndicator color="#b5c7ff" />}

    {mode === 'login' && <>
      <Text style={s.small}>{t('acc.loginIntro')}</Text>
      {field(t('acc.email'), email, setEmail, 'email')}
      {field(t('acc.password'), password, setPassword, 'password')}
      {togglePassword}
      {button(t('acc.login'), () => void run(async () => {
        const result = await account.login(email, password);
        if (result.status === 'signed-in') signedIn(result.account);
        else { setEmail(result.email); go('verify', { kind: 'info', key: 'acc.unverified' }); }
      }))}
      {button(t('acc.toRegister'), () => go('register'), 'plain')}
      {button(t('acc.forgot'), () => void run(async () => {
        await account.resetPassword(email);
        setNotice({ kind: 'info', key: 'acc.resetSent' });
      }), 'plain')}
    </>}

    {mode === 'register' && <>
      <Text style={s.small}>{t('acc.registerIntro')}</Text>
      {field(t('acc.email'), email, setEmail, 'email')}
      {field(t('acc.password'), password, setPassword, 'new-password')}
      {field(t('acc.repeat'), repeat, setRepeat, 'new-password')}
      {nicknameField(t('acc.nicknameOptional'))}
      {togglePassword}
      {button(t('acc.register'), () => void run(async () => {
        const result = await account.register(email, password, repeat, nickname);
        setEmail(result.email); go('verify');
      }))}
      {button(t('acc.toLogin'), () => go('login'), 'plain')}
    </>}

    {mode === 'verify' && <>
      <View style={s.card}>
        <Text style={s.text}>{t('acc.sentTo')}</Text>
        <Text selectable style={s.heading}>{email}</Text>
        <Text style={s.small}>{t('acc.verifyStep1')}{'\n'}{t('acc.verifyStep2')}{'\n'}{t('acc.verifyStep3')}</Text>
      </View>
      {button(t('acc.confirmed'), () => void run(async () => signedIn(await account.confirmVerification())))}
      {button(t('acc.resend'), () => void run(async () => {
        await account.resendVerification();
        setNotice({ kind: 'info', key: 'acc.resent' });
      }), 'plain')}
      {button(t('acc.otherEmail'), () => { account.cancelVerification(); go('login'); }, 'plain')}
    </>}

    {mode === 'profile' && user && <>
      <View style={s.card}>
        <Text style={s.small}>{t('acc.signedInAs')}</Text>
        <Text selectable style={s.heading}>{user.email}</Text>
        <Text style={s.small}>{t('acc.nickname')}: {user.nickname || t('acc.noNickname')}</Text>
        <Text style={s.small}>{t('acc.profileText')}</Text>
      </View>
      <View style={s.card}>
        {nicknameField(t('acc.nickname'))}
        <Text style={s.small}>{t('acc.nicknameHint')}</Text>
        {button(t('acc.saveNickname'), () => void run(async () => {
          const saved = await account.setNickname(nickname);
          setNickname(saved); setUser({ ...user, nickname: saved });
          setNotice({ kind: 'info', key: saved ? 'acc.nicknameSaved' : 'acc.nicknameCleared' });
        }))}
      </View>
      {!!onOpenHistory && button(t('acc.openHistory'), onOpenHistory)}
      {button(t('acc.logout'), () => void run(async () => { await account.logout(); setUser(null); setNickname(''); go('login', { kind: 'info', key: 'acc.loggedOut' }); }), 'plain')}
      {button(t('acc.delete'), () => go('delete'), 'plain')}
    </>}

    {mode === 'delete' && user && <>
      <Text style={s.text}>{t('acc.deleteWarning', { email: user.email })}</Text>
      {field(t('acc.confirmPassword'), password, setPassword, 'password')}
      {togglePassword}
      {button(t('acc.deleteForever'), () => void run(async () => {
        await account.deleteAccount(password);
        setUser(null); setNickname(''); go('login', { kind: 'info', key: 'acc.deleted' });
      }), 'danger')}
      {button(t('acc.cancel'), () => go('profile'), 'plain')}
    </>}
  </ScrollView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0f1115' },
  content: { padding: 22, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center', paddingBottom: 50 },
  title: { color: '#fff', fontSize: 28, fontWeight: '700' },
  heading: { color: '#fff', fontSize: 18, fontWeight: '600' },
  text: { color: '#dce2ef', fontSize: 16, lineHeight: 23 },
  small: { color: '#a9b5c9', fontSize: 14, lineHeight: 21 },
  error: { color: '#ffcaad', backgroundColor: '#332923', padding: 14, borderRadius: 12, fontSize: 15, lineHeight: 21 },
  info: { color: '#cfe8d4', backgroundColor: '#1d3126', padding: 14, borderRadius: 12, fontSize: 15, lineHeight: 21 },
  field: { gap: 6 },
  label: { color: '#dce2ef', fontSize: 15 },
  input: { color: '#fff', backgroundColor: '#1b2130', borderRadius: 10, padding: 15, fontSize: 16, borderWidth: 1, borderColor: '#2b3346' },
  toggle: { paddingVertical: 4 },
  toggleText: { color: '#a9b5c9', fontSize: 15 },
  button: { backgroundColor: '#315cca', padding: 15, borderRadius: 10 },
  plain: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#2f3a52' },
  danger: { backgroundColor: '#8a2f3f' },
  disabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontWeight: '600', textAlign: 'center', fontSize: 15 },
  plainText: { color: '#b5c7ff' },
  card: { backgroundColor: '#1b2130', padding: 16, borderRadius: 14, gap: 8 },
});
