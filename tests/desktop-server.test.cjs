const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { startUiServer } = require('../desktop/ui-server.cjs');
test('packaged UI server serves local files and rejects directory traversal and writes', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'watch-party-ui-test-'));
  await fs.mkdir(path.join(root, 'ui'));
  await fs.writeFile(path.join(root, 'ui/index.html'), '<h1>cinema</h1>');
  await fs.writeFile(path.join(root, 'private.txt'), 'not public');
  const { server, url } = await startUiServer(path.join(root, 'ui'));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    if (path.dirname(path.resolve(root)) !== path.resolve(os.tmpdir()) || !path.basename(root).startsWith('watch-party-ui-test-')) throw new Error('Unexpected temporary directory');
    await fs.rm(root, { recursive: true, force: true });
  });
  assert.equal(server.address().address, '127.0.0.1');
  const response = await fetch(url); assert.equal(response.status, 200); assert.equal(await response.text(), '<h1>cinema</h1>');
  assert.equal((await fetch(new URL('/..%2fprivate.txt', url))).status, 403);
  assert.equal((await fetch(url, { method: 'POST', body: 'bad' })).status, 405);
  assert.equal((await fetch(new URL('/missing', url))).status, 404);
});
