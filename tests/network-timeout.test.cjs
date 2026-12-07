const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadEsm } = require('./load-esm.cjs');
test('network timeouts work with the React Native AbortController polyfill', async () => {
  const controller = require('abort-controller');
  assert.equal(controller.AbortSignal.timeout, undefined);
  const context = { AbortController: controller.AbortController, setTimeout, clearTimeout, fetch: (url, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))) };
  const exports = loadEsm(require.resolve('../src/net/fetchWithTimeout.js'), context);
  await assert.rejects(exports.fetchWithTimeout('https://example.test', {}, 10), /aborted/);
  let signal; context.fetch = async (url, options) => { signal = options.signal; return { ok: true }; };
  assert.equal((await exports.fetchWithTimeout('https://example.test', {}, 10)).ok, true);
  await new Promise(resolve => setTimeout(resolve, 30)); assert.equal(signal.aborted, false);
});
