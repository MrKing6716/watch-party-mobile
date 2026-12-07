const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('every app text exists in Kyrgyz, Russian and English, with the same placeholders', async () => {
  const { ru, ky, en } = require('../src/i18nStrings.js');
  const keys = Object.keys(ru);
  assert.ok(keys.length > 200);
  for (const dict of [ky, en]) {
    assert.deepEqual(Object.keys(dict).sort(), [...keys].sort());
    for (const key of keys) {
      assert.ok(dict[key].trim(), key);
      const holes = (text) => (text.match(/\{[a-z]+\}/g) || []).sort().join();
      assert.equal(holes(dict[key]), holes(ru[key]), key);
    }
  }
});

test('every t() key used in the app exists in the dictionary', async () => {
  const { ru } = require('../src/i18nStrings.js');
  const files = [];
  const walk = (dir) => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); if (entry.isDirectory()) walk(full); else if (/\.jsx?$/.test(entry.name)) files.push(full); } };
  walk(path.join(__dirname, '../src'));
  files.push(path.join(__dirname, '../App.jsx'));
  const missing = [];
  for (const file of files) for (const m of fs.readFileSync(file, 'utf8').matchAll(/\bt\('([a-zA-Z0-9_.]+)'/g)) if (!(m[1] in ru)) missing.push(path.basename(file) + ': ' + m[1]);
  assert.deepEqual(missing, []);
});
