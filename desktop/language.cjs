const fs = require('node:fs/promises');
const path = require('node:path');

const LANGUAGES = new Set(['ky', 'ru', 'en']);

function createDesktopLanguage(directory) {
  const file = path.join(directory, 'language.txt');
  let queue = Promise.resolve();
  const run = (fn) => { const next = queue.then(fn); queue = next.catch(() => {}); return next; };
  return {
    read: () => run(async () => {
      try { const value = (await fs.readFile(file, 'utf8')).trim(); return LANGUAGES.has(value) ? value : null; }
      catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    }),
    write(value) {
      if (!LANGUAGES.has(value)) throw new Error('Invalid language');
      return run(async () => {
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(file + '.tmp', value);
        await fs.rename(file + '.tmp', file);
      });
    },
  };
}

module.exports = { createDesktopLanguage };
