import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { handoffUrl, randomState, readHandoffReply } from './googleHandoff';

const STATE_KEY = 'wp:google-state';
const returnUrl = (scheme) => scheme + '://auth';

export async function startGoogleSignIn(scheme) {
  const state = randomState();
  await AsyncStorage.setItem(STATE_KEY, state);
  await Linking.openURL(handoffUrl(returnUrl(scheme), state));
  return null;
}

export async function googleTokenFromUrl(url, scheme) {
  if (typeof url !== 'string' || !url.startsWith(returnUrl(scheme) + '?')) return null;
  const state = await AsyncStorage.getItem(STATE_KEY);
  const token = readHandoffReply(url, returnUrl(scheme), state);
  if (token) await AsyncStorage.removeItem(STATE_KEY);
  return token;
}

export function watchGoogleReplies(scheme, onToken) {
  const handle = (url) => { void googleTokenFromUrl(url, scheme).then(token => { if (token) onToken(token); }).catch(() => {}); };
  void Linking.getInitialURL().then(handle).catch(() => {});
  const subscription = Linking.addEventListener('url', event => handle(event.url));
  return () => subscription.remove();
}
