const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createDesktopAccount } = require('../desktop/account.cjs');

const crypto = {
  isEncryptionAvailable: () => true,
  encryptString: value => Buffer.from('enc:' + Buffer.from(value).toString('base64')),
  decryptString: data => { const text = data.toString(); if (!text.startsWith('enc:')) throw new Error('bad'); return Buffer.from(text.slice(4), 'base64').toString(); },
};

test('Windows keeps the sign-in across restarts, encrypted, and forgets it on logout', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'watch-party-account-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const value = JSON.stringify({ uid: 'u1', email: 'a@example.org', refreshToken: 'secret-refresh' });
  await createDesktopAccount(directory, crypto).write(value);
  const raw = await fs.readFile(path.join(directory, 'account-session.bin'), 'utf8');
  assert.ok(!raw.includes('secret-refresh'));
  assert.equal(await createDesktopAccount(directory, crypto).read(), value);
  await createDesktopAccount(directory, crypto).clear();
  assert.equal(await createDesktopAccount(directory, crypto).read(), null);
});

test('Windows account storage refuses oversized data and unencrypted storage; a damaged file reads as signed out', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'watch-party-account-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const store = createDesktopAccount(directory, crypto);
  assert.throws(() => store.write('x'.repeat(9000)));
  assert.throws(() => store.write(42));
  assert.throws(() => createDesktopAccount(directory, { ...crypto, isEncryptionAvailable: () => false }).write('{}'));
  await fs.writeFile(path.join(directory, 'account-session.bin'), 'garbage');
  assert.equal(await store.read(), null);
});
