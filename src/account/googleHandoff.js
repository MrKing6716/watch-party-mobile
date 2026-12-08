export const GOOGLE_HANDOFF_URL = 'https://smotrim-vmeste-b0b2c.web.app/auth/google';

export function randomState(random = Math.random) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const bytes = new Uint8Array(32);
  if (typeof globalThis.crypto?.getRandomValues === 'function') globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(random() * 256);
  return Array.from(bytes, value => chars[value % 64]).join('');
}

export function handoffUrl(returnTo, state) {
  return GOOGLE_HANDOFF_URL + '?return=' + encodeURIComponent(returnTo) + '&state=' + encodeURIComponent(state);
}

export function readHandoffReply(url, expectedReturn, expectedState) {
  if (typeof url !== 'string' || !expectedState || !url.startsWith(expectedReturn + '?')) return null;
  const params = {};
  for (const part of url.slice(expectedReturn.length + 1).split('&')) {
    const at = part.indexOf('=');
    if (at <= 0) continue;
    try { params[decodeURIComponent(part.slice(0, at))] = decodeURIComponent(part.slice(at + 1).replace(/\+/g, ' ')); } catch { return null; }
  }
  if (params.state !== expectedState) return null;
  const token = params.id_token || '';
  return token && token.length <= 8192 ? token : null;
}
