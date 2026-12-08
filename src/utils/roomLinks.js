export const CINEMA_URL = 'https://smotrim-vmeste-b0b2c.web.app';
const KNOWN_ORIGINS = [CINEMA_URL, 'https://smotrim-vmeste-b0b2c.firebaseapp.com', 'https://smotrim-vmeste-cinema.aglowwood10.chatgpt.site'];

export function parseRoomCode(input) {
  let value = input.trim();
  if (value.includes('://')) {
    let link;
    try { link = new URL(value); } catch { throw Object.assign(new Error('Проверьте ссылку на комнату.'), { code: 'link.roomInvalid' }); }
    if (!KNOWN_ORIGINS.includes(link.origin) || link.username || link.password || link.pathname !== '/') {
      throw Object.assign(new Error('Вставьте ссылку-приглашение «Смотрим вместе» или код комнаты.'), { code: 'link.roomForeign' });
    }
    value = link.searchParams.get('room') || '';
  }
  value = value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(value)) throw Object.assign(new Error('Код комнаты должен содержать 6 букв или цифр.'), { code: 'link.roomCode' });
  return value;
}

export function roomInviteUrl(code) {
  return `${CINEMA_URL}/?room=${parseRoomCode(code)}`;
}
