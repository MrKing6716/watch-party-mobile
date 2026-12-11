const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadEsm } = require('./load-esm.cjs');

function makeClient(getIdToken, onOpen) {
  const sockets = [];
  class FakeSocket {
    static OPEN = 1;
    constructor() {
      this.readyState = 0; this.sent = []; sockets.push(this);
      setTimeout(() => { this.readyState = 1; this.onopen(); onOpen?.(this); }, 5);
    }
    send(text) { const message = JSON.parse(text); this.sent.push(message); this.onSend?.(message); }
    receive(message) { this.onmessage({ data: JSON.stringify(message) }); }
    close() { if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.onclose(), 0); }
  }
  const context = {
    Error, WebSocket: FakeSocket, clearTimeout, clearInterval, setInterval,
    setTimeout: (callback, ms) => setTimeout(callback, ms === 2500 ? 60 : ms),
    require: (name) => name === './config' ? { DEFAULT_RELAY_URL: 'ws://relay.test' } : { account: { getIdToken } },
  };
  const { RelayClient } = loadEsm(path.join(__dirname, '../src/net/RelayClient.js'), context);
  return { client: new RelayClient(), sockets };
}

test('the current server gets the account token before anything else', async () => {
  const { client, sockets } = makeClient(async () => 'token-1', socket => {
    socket.onSend = message => { if (message.type === 'authorize') socket.receive({ type: 'authorized', isAdmin: true }); };
    socket.receive({ type: 'hello', protocol: 4 });
  });
  await client.connect();
  assert.deepEqual(sockets[0].sent, [{ type: 'authorize', token: 'token-1' }]);
  assert.equal(client.isAdmin, true);
  assert.equal(client.legacy, false);
  client.close();
});

test('the server refusal reaches the screen as a translated code', async () => {
  const { client } = makeClient(async () => 'token-1', socket => {
    socket.onSend = () => socket.receive({ type: 'moderation', action: 'banned', message: 'x' });
    socket.receive({ type: 'hello', protocol: 4 });
  });
  await assert.rejects(client.connect(), { code: 'mod.banned' });
});

test('the old server works only for a signed-in account and never grants admin rights', async () => {
  const signedIn = makeClient(async () => 'token-1');
  await signedIn.client.connect();
  assert.equal(signedIn.client.legacy, true);
  assert.equal(signedIn.client.isAdmin, false);
  assert.deepEqual(signedIn.sockets[0].sent, []);
  signedIn.client.close();

  const signedOut = makeClient(async () => { throw Object.assign(new Error('signed out'), { code: 'SIGNED_OUT' }); });
  await assert.rejects(signedOut.client.connect(), { code: 'SIGNED_OUT' });
  assert.equal(signedOut.sockets.length, 1);
  assert.equal(signedOut.sockets[0].readyState, 3);
});
