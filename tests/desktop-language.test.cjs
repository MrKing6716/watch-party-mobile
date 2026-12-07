const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createDesktopLanguage } = require('../desktop/language.cjs');

test('the Windows app remembers the chosen language between launches and rejects anything else', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-lang-'));
  try {
    assert.equal(await createDesktopLanguage(directory).read(), null);
    await createDesktopLanguage(directory).write('ky');
    assert.equal(await createDesktopLanguage(directory).read(), 'ky');
    await createDesktopLanguage(directory).write('en');
    assert.equal(await createDesktopLanguage(directory).read(), 'en');
    assert.throws(() => createDesktopLanguage(directory).write('de'));
    assert.throws(() => createDesktopLanguage(directory).write('<script>'));
    fs.writeFileSync(path.join(directory, 'language.txt'), 'garbage');
    assert.equal(await createDesktopLanguage(directory).read(), null);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
