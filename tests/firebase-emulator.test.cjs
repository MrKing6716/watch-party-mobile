const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createFirebaseAccount } = require('../src/account/firebaseAccount.js');

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST, firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const skip = !authHost || !firestoreHost ? 'Firebase emulators are not running' : false;
const projectId = process.env.GCLOUD_PROJECT || 'demo-watch-party', apiKey = 'emulator-key';
const endpoints = {
  auth: 'http://' + authHost + '/identitytoolkit.googleapis.com/v1',
  token: 'http://' + authHost + '/securetoken.googleapis.com/v1',
  firestore: 'http://' + firestoreHost + '/v1',
};
function memoryStore() { let value = null; return { get: async () => value, set: async v => { value = v; }, clear: async () => { value = null; } }; }
const make = (store = memoryStore()) => createFirebaseAccount({ apiKey, projectId, endpoints, store, fetch });
const unique = name => name + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '@example.org';

async function oobCodes(email, type) {
  const response = await fetch('http://' + authHost + '/emulator/v1/projects/' + projectId + '/oobCodes');
  return (await response.json()).oobCodes.filter(code => code.email === email && code.requestType === type);
}
async function confirmEmail(email) {
  const [code] = await oobCodes(email, 'VERIFY_EMAIL');
  assert.ok(code, 'verification letter was sent');
  const response = await fetch(endpoints.auth + '/accounts:update?key=' + apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oobCode: code.oobCode }) });
  assert.equal(response.status, 200);
}
async function rawSignIn(email, password) {
  const response = await fetch(endpoints.auth + '/accounts:signInWithPassword?key=' + apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) });
  return response.json();
}
function historyUrl(uid, query = '') { return endpoints.firestore + '/projects/' + projectId + '/databases/(default)/documents/users/' + uid + '/history' + query; }
const fields = (overrides = {}) => ({ fields: { title: { stringValue: 'Фильм' }, url: { stringValue: 'https://example.org/a.mp4' }, kind: { stringValue: 'direct' }, room: { stringValue: 'ROOM01' }, watched_at: { integerValue: '1000' }, ...overrides } });
const entry = (id, t, title = 'Пираты Карибского моря') => ({ id, title, url: 'https://example.org/' + id + '.mp4', kind: 'direct', room: 'ROOM01', watched_at: t });

test('full email registration: letter, confirmation, login, history across devices, reset, deletion', { skip }, async () => {
  const email = unique('anna'), password = 'kino-2026!';
  const phone = make();
  assert.deepEqual(await phone.register(email, password, password, 'Анна Kino'), { status: 'verify-email', email });
  assert.equal((await oobCodes(email, 'VERIFY_EMAIL')).length, 1);

  await assert.rejects(phone.confirmVerification(), { code: 'EMAIL_NOT_VERIFIED' });
  assert.equal(await phone.current(), null);
  const unverified = await rawSignIn(email, password);
  const denied = await fetch(historyUrl(unverified.localId, '?documentId=x1'), { method: 'POST', headers: { Authorization: 'Bearer ' + unverified.idToken, 'Content-Type': 'application/json' }, body: JSON.stringify(fields()) });
  assert.equal(denied.status, 403);

  await phone.resendVerification();
  await confirmEmail(email);
  const account = await phone.confirmVerification();
  assert.equal(account.email, email);
  assert.equal(account.nickname, 'Анна Kino');

  await phone.history.add(entry('w1', 1_763_700_000_000));
  await phone.history.add(entry('w2', 1_763_800_000_000, 'Интерстеллар'));
  await phone.history.add(entry('w1', 1_763_700_000_000));
  assert.deepEqual((await phone.history.list()).map(e => [e.id, e.title]), [['w2', 'Интерстеллар'], ['w1', 'Пираты Карибского моря']]);

  const computer = make();
  const onComputer = await computer.login(email, password);
  assert.equal(onComputer.status, 'signed-in');
  assert.equal(onComputer.account.nickname, 'Анна Kino');
  assert.equal(await computer.setNickname('Anna 2'), 'Anna 2');
  assert.equal((await phone.refreshProfile()).nickname, 'Anna 2');
  assert.equal((await phone.current()).nickname, 'Anna 2');
  assert.deepEqual((await computer.history.list()).map(e => e.id), ['w2', 'w1']);

  const store = memoryStore(); const before = make(store); await before.login(email, password);
  assert.deepEqual((await make(store).history.list()).map(e => e.id), ['w2', 'w1']);

  await assert.rejects(make().login(email, 'wrong-password'), error => /Неверная почта или пароль/.test(error.message));
  await phone.resetPassword(email);
  assert.equal((await oobCodes(email, 'PASSWORD_RESET')).length, 1);

  await computer.history.clear();
  assert.deepEqual(await phone.history.list(), []);
  await phone.history.add(entry('w3', 1_763_900_000_000));

  await assert.rejects(phone.deleteAccount('wrong-password'));
  await phone.deleteAccount(password);
  assert.equal(await phone.current(), null);
  await assert.rejects(make().login(email, password), error => /Неверная почта или пароль/.test(error.message));
});

test('rules: nobody can read or forge another person\'s history, and records must be well-formed', { skip }, async () => {
  const password = 'kino-2026!';
  const owner = make(), ownerEmail = unique('owner');
  await owner.register(ownerEmail, password, password, 'Own ' + Math.random().toString(36).slice(2, 7)); await confirmEmail(ownerEmail); const ownerAccount = await owner.confirmVerification();
  await owner.history.add(entry('private', 5000));

  const otherEmail = unique('other'), other = make();
  await other.register(otherEmail, password, password, 'Oth ' + Math.random().toString(36).slice(2, 7)); await confirmEmail(otherEmail); await other.confirmVerification();
  const stranger = await rawSignIn(otherEmail, password);
  const auth = { Authorization: 'Bearer ' + stranger.idToken, 'Content-Type': 'application/json' };
  assert.equal((await fetch(historyUrl(ownerAccount.uid), { headers: auth })).status, 403);
  assert.equal((await fetch(historyUrl(ownerAccount.uid, '?documentId=forged'), { method: 'POST', headers: auth, body: JSON.stringify(fields()) })).status, 403);
  assert.equal((await fetch(historyUrl(ownerAccount.uid) + '/private', { method: 'DELETE', headers: auth })).status, 403);
  assert.deepEqual(await other.history.list(), []);

  const own = (query, body) => fetch(historyUrl(stranger.localId, query), { method: 'POST', headers: auth, body: JSON.stringify(body) });
  assert.equal((await own('?documentId=ok', fields())).status, 200);
  assert.equal((await own('?documentId=bad1', fields({ url: { stringValue: 'javascript:alert(1)' } }))).status, 403);
  assert.equal((await own('?documentId=bad2', fields({ extra: { stringValue: 'x' } }))).status, 403);
  assert.equal((await own('?documentId=bad3', fields({ watched_at: { stringValue: 'yesterday' } }))).status, 403);
  const update = await fetch(historyUrl(stranger.localId) + '/ok', { method: 'PATCH', headers: auth, body: JSON.stringify(fields({ title: { stringValue: 'changed' } })) });
  assert.equal(update.status, 403);
  assert.equal((await owner.history.list()).length, 1);
});

test('nicknames are unique across accounts and protected by the rules', { skip }, async () => {
  const tag = Math.random().toString(36).slice(2, 7);
  const nick = 'Kino ' + tag, password = 'kino-2026!';
  const nickUrl = (name) => endpoints.firestore + '/projects/' + projectId + '/databases/(default)/documents/nicknames/' + encodeURIComponent(name.toLowerCase());
  const reserve = (user, name, uid = user.localId) => fetch(endpoints.firestore + '/projects/' + projectId + '/databases/(default)/documents:commit', { method: 'POST', headers: { Authorization: 'Bearer ' + user.idToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [{ update: { name: 'projects/' + projectId + '/databases/(default)/documents/nicknames/' + name.toLowerCase(), fields: { uid: { stringValue: uid }, nickname: { stringValue: name } } }, currentDocument: { exists: false } }] }) });

  const anna = make(), annaEmail = unique('anna-nick');
  await anna.register(annaEmail, password, password, nick);
  await confirmEmail(annaEmail);
  assert.equal((await anna.confirmVerification()).nickname, nick);
  assert.equal((await fetch(nickUrl(nick))).status, 200);

  const guest = make();
  assert.equal(await guest.isNameTaken(nick.toUpperCase()), true);
  assert.equal(await guest.isNameTaken('Someone free ' + tag), false);
  assert.equal(await anna.isNameTaken(nick), false);

  const boris = make(), borisEmail = unique('boris-nick');
  await assert.rejects(boris.register(borisEmail, password, password, nick.toLowerCase()), { code: 'NICKNAME_TAKEN' });
  await boris.register(borisEmail, password, password, 'Bor ' + tag);
  await confirmEmail(borisEmail);
  await boris.confirmVerification();
  await assert.rejects(boris.setNickname(nick), { code: 'NICKNAME_TAKEN' });

  const unverifiedEmail = unique('carl-nick');
  await make().register(unverifiedEmail, password, password, 'Carl ' + tag);
  const carl = await rawSignIn(unverifiedEmail, password);
  assert.equal((await reserve(carl, 'Carl ' + tag)).status, 403);

  const borisRaw = await rawSignIn(borisEmail, password);
  assert.equal((await reserve(borisRaw, 'Fake ' + tag, 'someone-else')).status, 403);
  const stolen = await fetch(nickUrl(nick), { method: 'DELETE', headers: { Authorization: 'Bearer ' + borisRaw.idToken } });
  assert.equal(stolen.status, 403);
  assert.equal((await fetch(nickUrl(nick))).status, 200);
  const listing = await fetch(endpoints.firestore + '/projects/' + projectId + '/databases/(default)/documents/nicknames', { headers: { Authorization: 'Bearer ' + borisRaw.idToken } });
  assert.equal(listing.status, 403);

  assert.equal(await anna.setNickname('Anna ' + tag), 'Anna ' + tag);
  assert.equal((await fetch(nickUrl(nick))).status, 404);
  assert.equal(await boris.setNickname(nick), nick);
  assert.equal(await anna.isNameTaken(nick), true);

  await boris.deleteAccount(password);
  assert.equal((await fetch(nickUrl(nick))).status, 404);
});

test('Google sign-in through the Auth emulator: new account, nickname, then the same account again', { skip }, async () => {
  const tag = Math.random().toString(36).slice(2, 7);
  const googleToken = JSON.stringify({ sub: 'google-' + tag, email: 'g-' + tag + '@gmail.com', email_verified: true, name: 'Real Person' });
  const first = make();
  const result = await first.signInWithGoogle(googleToken);
  assert.equal(result.status, 'signed-in');
  assert.equal(result.account.nickname, '');
  assert.equal(await first.setNickname('Gugl ' + tag), 'Gugl ' + tag);
  assert.ok((await first.getIdToken()).length > 20);
  const again = make();
  assert.equal((await again.signInWithGoogle(googleToken)).account.nickname, 'Gugl ' + tag);
});

test('rules: only the configured admin can ban, nobody can make themselves admin, bans are readable for the room server', { skip }, async () => {
  const tag = Math.random().toString(36).slice(2, 7), password = 'kino-2026!';
  const docs = endpoints.firestore + '/projects/' + projectId + '/databases/(default)/documents';
  const signUp = async (name) => { const email = unique(name.toLowerCase()); const account = make(); await account.register(email, password, password, name + ' ' + tag); await confirmEmail(email); await account.confirmVerification(); return rawSignIn(email, password); };
  const admin = await signUp('Boss'), user = await signUp('User');
  const asUser = (who, method, path, body) => fetch(docs + path, { method, headers: { Authorization: 'Bearer ' + who.idToken, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const adminsDoc = { fields: { uids: { arrayValue: { values: [{ stringValue: admin.localId }] } } } };
  assert.equal((await asUser(user, 'PATCH', '/config/admins', { fields: { uids: { arrayValue: { values: [{ stringValue: user.localId }] } } } })).status, 403);
  const setup = await fetch(docs + '/config/admins', { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify(adminsDoc) });
  assert.equal(setup.status, 200);
  assert.equal((await fetch(docs + '/config/admins')).status, 200);
  const ban = { fields: { name: { stringValue: 'User' }, at: { integerValue: '1' } } };
  assert.equal((await asUser(user, 'PATCH', '/bans/' + admin.localId, ban)).status, 403);
  assert.equal((await asUser(admin, 'PATCH', '/bans/' + user.localId, ban)).status, 200);
  assert.equal((await fetch(docs + '/bans/' + user.localId)).status, 200);
  assert.equal((await asUser(user, 'GET', '/bans')).status, 403);
  assert.equal((await asUser(admin, 'GET', '/bans')).status, 200);
  assert.equal((await asUser(admin, 'PATCH', '/bans/' + user.localId, { fields: { name: { stringValue: 'x' }, at: { integerValue: '1' }, extra: { stringValue: 'y' } } })).status, 403);
  assert.equal((await asUser(user, 'DELETE', '/bans/' + user.localId)).status, 403);
  assert.equal((await asUser(admin, 'DELETE', '/bans/' + user.localId)).status, 200);
  assert.equal((await fetch(docs + '/bans/' + user.localId)).status, 404);
});
