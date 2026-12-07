const fs = require('node:fs/promises');
const path = require('node:path');
const { webUrl } = require('./policy.cjs');

function validateHistory(raw) {
  if (typeof raw !== 'string' || raw.length > 4_000_000) throw new Error('Invalid history');
  const items = JSON.parse(raw);
  if (!Array.isArray(items) || items.length > 200) throw new Error('Invalid history');
  return JSON.stringify(items.map(item => {
    if (!item || !['id', 'title', 'room', 'kind'].every(key => typeof item[key] === 'string' && item[key].length <= 200) ||
        !Number.isFinite(item.watched_at) || item.watched_at <= 0) throw new Error('Invalid history entry');
    return { id: item.id, title: item.title, room: item.room, kind: item.kind, url: webUrl(item.url), watched_at: item.watched_at };
  }));
}

function createDesktopHistory(directory) {
  const file = path.join(directory, 'guest-watch-history.json');
  let queue = Promise.resolve();
  return {
    async read() {
      await queue;
      try { return validateHistory(await fs.readFile(file, 'utf8')); }
      catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    },
    write(raw) {
      const value = validateHistory(raw);
      const next = queue.then(async () => {
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(file + '.tmp', value, 'utf8');
        await fs.rename(file + '.tmp', file);
      });
      queue = next.catch(() => {});
      return next;
    },
  };
}
module.exports = { createDesktopHistory, validateHistory };
