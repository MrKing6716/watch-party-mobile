import { DEFAULT_RELAY_URL } from './config';
import { getClientToken } from './ClientIdentity';
export class RelayClient {
  ws = null;
  messageListeners = new Set();
  closeListeners = new Set();
  stopped = false;
  renewal = null;
  refreshing = false;
  async connect(options = {}) {
    this.stopped = false;
    const provider = options.tokenProvider || getClientToken;
    for (let attempt = 0; attempt < 6; attempt++) {
      if (this.stopped) throw Object.assign(new Error('Подключение отменено.'), { code: 'net.cancelled' });
      try { await this.open(provider); return; }
      catch (problem) {
        if (this.stopped || (problem instanceof Error && problem.message !== 'connect-failed') || attempt === 5) throw problem;
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
  }
  open(provider) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(DEFAULT_RELAY_URL); this.ws = ws;
      let settled = false, modern = false;
      let legacyTimer;
      let timer = setTimeout(() => fail(new Error('connect-failed')), 8000);
      const fail = (problem) => { if (settled) return; settled = true; clearTimeout(timer); clearTimeout(legacyTimer); ws.close(); reject(problem); };
      const ready = () => {
        if (settled || this.stopped) return; settled = true; clearTimeout(timer); clearTimeout(legacyTimer);
        if (modern) this.renewal = setInterval(() => { void authorize(); }, 25000);
        resolve();
      };
      const authorize = async () => {
        if (this.refreshing || this.stopped || ws.readyState !== WebSocket.OPEN) return;
        this.refreshing = true;
        try { const token = await provider(); if (!this.stopped && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'authorize', token })); }
        catch (problem) {
          const error = new Error(problem instanceof Error ? problem.message : 'Подключение не подтверждено.');
          if (!settled) fail(error); else { this.messageListeners.forEach(listener => listener({ type: 'error', message: error.message })); ws.close(); }
        } finally { this.refreshing = false; }
      };
      ws.onopen = () => {
        clearTimeout(timer); timer = setTimeout(() => fail(Object.assign(new Error('Сервер не подтвердил подключение.'), { code: 'net.serverNotConfirmed' })), 25000);
        legacyTimer = setTimeout(ready, 1500);
      };
      ws.onmessage = event => {
        let message;
        try { message = JSON.parse(event.data); } catch { return; }
        if (message.type === 'hello') { modern = true; clearTimeout(legacyTimer); void authorize(); return; }
        if (message.type === 'authorized') { ready(); return; }
        if (!settled && message.type === 'error') { fail(new Error(message.message)); return; }
        this.messageListeners.forEach(listener => listener(message));
      };
      ws.onerror = () => fail(new Error('connect-failed'));
      ws.onclose = () => {
        clearTimeout(timer); clearTimeout(legacyTimer); if (this.renewal) clearInterval(this.renewal); this.renewal = null;
        if (!settled) { settled = true; reject(new Error('connect-failed')); }
        else this.closeListeners.forEach(listener => listener());
      };
    });
  }
  onMessage(listener) { this.messageListeners.add(listener); return () => this.messageListeners.delete(listener); }
  onClose(listener) { this.closeListeners.add(listener); return () => this.closeListeners.delete(listener); }
  send(message) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message)); }
  close() { this.stopped = true; if (this.renewal) clearInterval(this.renewal); this.renewal = null; this.ws?.close(); this.ws = null; }
}
