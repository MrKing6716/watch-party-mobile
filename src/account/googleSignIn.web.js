import { AccountError } from './firebaseAccount';

export async function startGoogleSignIn() {
  const bridge = typeof window === 'undefined' ? undefined : window.watchPartyDesktop;
  if (!bridge?.googleSignIn) throw new AccountError('GOOGLE_UNAVAILABLE', 'Google sign-in is not available here.');
  let token;
  try { token = await bridge.googleSignIn(); }
  catch { throw new AccountError('GOOGLE_FAILED', 'Google sign-in failed.'); }
  return typeof token === 'string' && token ? token : null;
}

export function watchGoogleReplies() {
  return () => {};
}
