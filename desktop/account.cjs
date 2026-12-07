const fs = require('node:fs/promises');
const path = require('node:path');

function createDesktopAccount(directory, crypto) {
  const file = path.join(directory, 'account-session.bin');
  let queue = Promise.resolve();
  const run = (fn) => { const next = queue.then(fn); queue = next.catch(() => {}); return next; };
  return {
    read: () => run(async () => {
      let data;
      try { data = await fs.readFile(file); }
      catch (error) { if (error.code === 'ENOENT') return null; throw error; }
      try { return crypto.decryptString(data); } catch { return null; }
    }),
    write(value) {
      if (typeof value !== 'string' || value.length === 0 || value.length > 8192) throw new Error('Invalid account data');
      if (!crypto.isEncryptionAvailable()) throw new Error('Windows не может зашифровать данные входа.');
      const data = crypto.encryptString(value);
      return run(async () => {
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(file + '.tmp', data);
        await fs.rename(file + '.tmp', file);
      });
    },
    clear: () => run(async () => { await fs.rm(file, { force: true }); }),
  };
}
module.exports = { createDesktopAccount };
