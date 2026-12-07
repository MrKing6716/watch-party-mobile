function webUrl(value) {
  if (typeof value !== 'string' || value.length > 16384) throw new Error('Invalid URL');
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Only web URLs are supported');
  return url.href;
}

function playerId(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(value)) throw new Error('Invalid player ID');
  return value;
}

function clampBounds(rect, size) {
  if (!rect || !['x', 'y', 'width', 'height'].every((key) => Number.isFinite(rect[key]))) throw new Error('Invalid bounds');
  const x = Math.max(0, Math.min(size[0], Math.round(rect.x)));
  const y = Math.max(0, Math.min(size[1], Math.round(rect.y)));
  return {
    x, y,
    width: Math.max(0, Math.min(size[0] - x, Math.round(rect.width + Math.min(0, rect.x)))),
    height: Math.max(0, Math.min(size[1] - y, Math.round(rect.height + Math.min(0, rect.y)))),
  };
}

function mediaState(value) {
  if (!value || !Number.isFinite(value.time) || value.time < 0 || typeof value.playing !== 'boolean') throw new Error('Invalid playback state');
  return { time: value.time, playing: value.playing };
}

function accountLoginUrl(value) {
  try { const url = new URL(value); return url.origin === 'https://smotrim-vmeste-cinema.aglowwood10.chatgpt.site' && url.pathname === '/account/google' && !url.username && !url.password && !url.hash && /^\?code=[A-F0-9]{12}$/.test(url.search) ? url.href : null; } catch { return null; }
}
module.exports = { webUrl, playerId, clampBounds, mediaState, accountLoginUrl };
