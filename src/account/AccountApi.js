import storage from './AccountStorage';
import { createFirebaseAccount } from './firebaseAccount';
import { FIREBASE_ENDPOINTS, FIREBASE_PROJECT } from './firebaseConfig';
import { fetchWithTimeout } from '../net/fetchWithTimeout';
import { localHistory } from '../history/LocalHistory';
import { titleFromUrl } from '../history/historyModel';
import { getLang } from '../i18n';
export { titleFromUrl } from '../history/historyModel';

const listeners = new Set();
const notify = () => listeners.forEach(listener => listener());

const store = {
  get: () => storage.get(),
  async set(value) { await storage.set(value); notify(); },
  async clear() { await storage.clear(); notify(); },
};

export const account = createFirebaseAccount({
  ...FIREBASE_PROJECT,
  endpoints: FIREBASE_ENDPOINTS,
  store,
  fetch: (url, init) => fetchWithTimeout(url, init, 20000),
  locale: () => getLang() === 'en' ? 'en' : 'ru',
});

export function onAccountChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function recordWatch(eventId, room, url, kind, name) {
  const entry = { id: eventId, title: name?.trim().slice(0, 200) || titleFromUrl(url), room, url, kind, watched_at: Date.now() };
  if (await account.current()) await account.history.add(entry);
  else await localHistory.add(entry);
}
