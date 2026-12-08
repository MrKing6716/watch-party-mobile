const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GOOGLE_HANDOFF_URL, handoffUrl, randomState, readHandoffReply } = require('../src/account/googleHandoff.js');
const { createGoogleLoopback, HANDOFF_URL } = require('../desktop/google.cjs');

test('the phone app accepts a Google reply only for its own return address and state', () => {
  const state = randomState();
  assert.match(state, /^[A-Za-z0-9_-]{32}$/);
  assert.notEqual(randomState(), state);
  const url = handoffUrl('watchparty://auth', state);
  assert.equal(url, GOOGLE_HANDOFF_URL + '?return=watchparty%3A%2F%2Fauth&state=' + state);
  const reply = 'watchparty://auth?state=' + state + '&id_token=' + encodeURIComponent('eyJ.a+b/c=');
  assert.equal(readHandoffReply(reply, 'watchparty://auth', state), 'eyJ.a+b/c=');
  assert.equal(readHandoffReply(reply, 'watchparty://auth', randomState()), null);
  assert.equal(readHandoffReply(reply, 'watchparty://auth', ''), null);
  assert.equal(readHandoffReply('watchparty://auth?state=' + state, 'watchparty://auth', state), null);
  assert.equal(readHandoffReply('watchparty://auth?state=' + state + '&id_token=' + 'x'.repeat(9000), 'watchparty://auth', state), null);
  assert.equal(readHandoffReply('watchparty://authx?state=' + state + '&id_token=t', 'watchparty://auth', state), null);
});

test('the Windows app receives the Google token on a one-time local address with a matching state', async () => {
  assert.equal(HANDOFF_URL, GOOGLE_HANDOFF_URL);
  const opened = [];
  const signIn = createGoogleLoopback({ openExternal: url => { opened.push(url); }, handoffUrl: 'https://example.test/auth/google', timeoutMs: 5000 });
  const first = signIn();
  await new Promise(resolve => setTimeout(resolve, 50));
  const target = new URL(opened[0]);
  assert.equal(target.origin + target.pathname, 'https://example.test/auth/google');
  const returnTo = new URL(target.searchParams.get('return'));
  assert.equal(returnTo.hostname, '127.0.0.1');
  assert.equal(returnTo.pathname, '/google');
  const state = target.searchParams.get('state');
  assert.match(state, /^[A-Za-z0-9_-]{32}$/);
  const bad = await fetch(returnTo.href + '?state=wrong-state-value-123&id_token=t');
  assert.equal(bad.status, 400);
  const good = await fetch(returnTo.href + '?state=' + state + '&id_token=google-id-token');
  assert.equal(good.status, 200);
  assert.match(await good.text(), /Готово/);
  assert.equal(await first, 'google-id-token');
  await assert.rejects(fetch(returnTo.href + '?state=' + state + '&id_token=again'));
});

test('starting Google sign-in again on Windows cancels the previous attempt', async () => {
  const opened = [];
  const signIn = createGoogleLoopback({ openExternal: url => { opened.push(url); }, timeoutMs: 5000 });
  const first = signIn();
  await new Promise(resolve => setTimeout(resolve, 30));
  const second = signIn();
  assert.equal(await first, null);
  await new Promise(resolve => setTimeout(resolve, 30));
  const target = new URL(opened[1]);
  const reply = await fetch(target.searchParams.get('return') + '?state=' + target.searchParams.get('state') + '&id_token=second');
  assert.equal(reply.status, 200);
  assert.equal(await second, 'second');
  await assert.rejects(createGoogleLoopback({ openExternal: () => { throw new Error('no browser'); } })(), /no browser/);
});
