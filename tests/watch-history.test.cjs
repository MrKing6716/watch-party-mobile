const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHistoryStore, createWatchRecorder, titleFromUrl } = require('../src/history/historyModel.js');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createDesktopHistory, validateHistory } = require('../desktop/history.cjs');
const entry = (id, time = 1000) => ({ id: String(id), title: 'Пираты Карибского моря', url: 'https://example.org/movie.mp4', kind: 'direct', room: 'ROOM01', watched_at: time });
function storage() {
  const values = new Map();
  return { async getItem(key) { return values.get(key) ?? null; }, async setItem(key, value) { await Promise.resolve(); values.set(key, value); } };
}

test('history survives reopening, keeps the film and date, and sorts newest first', async () => {
  const disk = storage(), history = createHistoryStore(disk);
  await history.add(entry('first', 1763721060000));
  await history.add(entry('second', 1763721120000));
  assert.deepEqual(await createHistoryStore(disk).list(), [entry('second', 1763721120000), entry('first', 1763721060000)]);
});
test('concurrent playback writes lose no films; only the latest 200 remain', async () => {
  const history = createHistoryStore(storage());
  await Promise.all(Array.from({ length: 205 }, (_, i) => history.add(entry(i, i + 1))));
  const items = await history.list();
  assert.equal(items.length, 200); assert.equal(items[0].id, '204'); assert.equal(items.at(-1).id, '5');
});
test('retries do not duplicate a watch; clearing survives reopening', async () => {
  const disk = storage(), history = createHistoryStore(disk);
  await Promise.all([history.add(entry('same')), history.add(entry('same'))]);
  assert.equal((await history.list()).length, 1);
  await history.clear(); assert.deepEqual(await createHistoryStore(disk).list(), []);
});
test('a watch is not created by constructing the recorder; pause/resume does not duplicate it', async () => {
  const writes = [];
  const record = createWatchRecorder(async (...args) => { writes.push(args); });
  assert.equal(writes.length, 0);
  await Promise.all([record('https://example.org/a.mp4', 'direct'), record('https://example.org/a.mp4', 'direct')]);
  await record('https://example.org/a.mp4', 'direct');
  assert.equal(writes.length, 1);
  await record('https://example.org/b.mp4', 'direct');
  assert.equal(writes.length, 2);
});
test('failed saves can be retried with the same ID, but a new room visit creates a new watch', async () => {
  const ids = []; let fail = true;
  const save = async (id) => { ids.push(id); if (fail) throw new Error('network'); };
  const record = createWatchRecorder(save);
  await assert.rejects(record('https://example.org/a', 'other'));
  fail = false; await record('https://example.org/a', 'other');
  assert.equal(ids[0], ids[1]);
  await createWatchRecorder(save)('https://example.org/a', 'other');
  assert.notEqual(ids[1], ids[2]);
});
test('film names use readable filenames and retain an explicit Unicode title', () => {
  assert.equal(titleFromUrl('https://example.org/15--my-film.html'), 'my film');
  assert.equal(titleFromUrl('https://example.org/master.m3u8?title=' + encodeURIComponent('Пираты Карибского моря')), 'Пираты Карибского моря');
  assert.equal(titleFromUrl('https://example.org/master.m3u8'), 'example.org');
  assert.equal(titleFromUrl('https://example.org/my-master-film.mp4'), 'my master film');
});
test('Windows history persists across app restarts without depending on the UI port', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'watch-party-history-'));
  t.after(async () => {
    if (path.dirname(path.resolve(directory)) !== path.resolve(os.tmpdir()) || !path.basename(directory).startsWith('watch-party-history-')) throw new Error('Unexpected directory');
    await fs.rm(directory, { recursive: true, force: true });
  });
  await createDesktopHistory(directory).write(JSON.stringify([entry('first')]));
  assert.deepEqual(JSON.parse(await createDesktopHistory(directory).read()), [entry('first')]);
  await createDesktopHistory(directory).write('[]');
  assert.equal(await createDesktopHistory(directory).read(), '[]');
});
test('Windows history accepts only bounded movie records, never paths or arbitrary writes', () => {
  for (const raw of ['{}', 'bad', JSON.stringify([entry('x'), { url: 'file:///C:/Windows/win.ini' }]), JSON.stringify([{ ...entry('x'), url: 'javascript:alert(1)' }]), JSON.stringify(Array(201).fill(entry('x')))]) assert.throws(() => validateHistory(raw));
});

test('guest history works without a server; account watches never leak into guest history', async () => {
  const { loadEsm } = require('./load-esm.cjs');
  const guest = [], remote = []; let signedIn = null;
  const api = loadEsm(path.join(__dirname, '../src/account/AccountApi.js'), { Date, require(name) {
    if (name === './AccountStorage') return { __esModule: true, default: {} };
    if (name === './firebaseConfig') return { FIREBASE_ENDPOINTS: {}, FIREBASE_PROJECT: { apiKey: 'k', projectId: 'p' } };
    if (name === './firebaseAccount') return { createFirebaseAccount: () => ({ current: async () => signedIn, history: { add: async value => remote.push(value) } }) };
    if (name === '../history/LocalHistory') return { localHistory: { add: async value => guest.push(value) } };
    if (name === '../history/historyModel') return { titleFromUrl };
    if (name === '../i18n') return { getLang: () => 'ru' };
    if (name === '../net/fetchWithTimeout') return { fetchWithTimeout: async () => { throw new Error('no network in this test'); } };
    throw new Error(name);
  } });
  await api.recordWatch('guest', 'ROOM01', 'https://example.org/movie.mp4', 'direct', 'Фильм');
  assert.equal(guest.length, 1); assert.equal(guest[0].title, 'Фильм'); assert.equal(remote.length, 0);
  signedIn = { uid: 'u1', email: 'a@example.org' };
  await api.recordWatch('account', 'ROOM01', 'https://example.org/movie.mp4', 'direct');
  assert.equal(guest.length, 1); assert.equal(remote.length, 1);
  assert.equal(remote[0].id, 'account'); assert.equal(remote[0].title, 'movie');
});
