import { CINEMA_URL } from '../utils/roomLinks';
import { fetchWithTimeout } from './fetchWithTimeout';
export function createClientIdentity(store) {
  let pending = null;
  async function identity() {
    if (!pending) pending = (async () => {
      const saved = await store.get();
      if (saved) { const parsed = JSON.parse(saved); if (parsed.clientId && parsed.secret) return parsed; throw new Error('Данные установки повреждены. Обратитесь к владельцу.'); }
      const response = await fetchWithTimeout(CINEMA_URL + '/api/client/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }, 20000);
      const data = await response.json();
      if (!response.ok || !data.secret || !data.clientId) throw new Error(data.error || 'Не удалось зарегистрировать подключение.');
      const value = { clientId: data.clientId, secret: data.secret }; await store.set(JSON.stringify(value)); return value;
    })().catch(problem => { pending = null; throw problem; });
    return pending;
  }
  return async () => {
    const { secret } = await identity();
    const response = await fetchWithTimeout(CINEMA_URL + '/api/client/access', { method: 'POST', headers: { Authorization: 'Bearer ' + secret } }, 20000);
    const data = await response.json();
    if (!response.ok || !data.token) throw new Error(data.error || 'Доступ к кинотеатру не подтверждён.');
    return data.token;
  };
}
