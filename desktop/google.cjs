const http = require('node:http');
const crypto = require('node:crypto');

const HANDOFF_URL = 'https://smotrim-vmeste-b0b2c.web.app/auth/google';

const PAGE = '<!doctype html><html><head><meta charset="utf-8"><title>Смотрим вместе</title></head>'
  + '<body style="font-family:system-ui,sans-serif;background:#0f1115;color:#e8eaed;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center">'
  + '<div><h2>✔ Готово</h2><p>Вернитесь в приложение «Смотрим вместе». Эту вкладку можно закрыть.</p>'
  + '<p style="color:#9aa2b1">Даяр. «Бирге көрөбүз» тиркемесине кайтыңыз.<br>Done. Return to the Watch Party app.</p></div></body></html>';

function createGoogleLoopback({ openExternal, handoffUrl = HANDOFF_URL, timeoutMs = 300000 }) {
  let pending = null;
  return function signIn() {
    if (pending) pending.cancel();
    return new Promise((resolve, reject) => {
      const state = crypto.randomBytes(24).toString('base64url');
      let done = false;
      const server = http.createServer((req, res) => {
        let url;
        try { url = new URL(req.url, 'http://127.0.0.1'); } catch { res.writeHead(400); res.end(); return; }
        if (req.method !== 'GET' || url.pathname !== '/google') { res.writeHead(404, { Connection: 'close' }); res.end(); return; }
        const token = url.searchParams.get('id_token') || '';
        if (url.searchParams.get('state') !== state || !token || token.length > 8192) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' }); res.end('Invalid sign-in link'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', Connection: 'close' });
        res.end(PAGE);
        finish(null, token);
      });
      const timer = setTimeout(() => finish(new Error('Google sign-in timed out')), timeoutMs);
      const finish = (error, token) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        server.close();
        if (pending?.state === state) pending = null;
        if (error) reject(error); else resolve(token);
      };
      pending = { state, cancel: () => finish(null, null) };
      server.on('error', error => finish(error));
      server.listen(0, '127.0.0.1', () => {
        const target = handoffUrl + '?return=' + encodeURIComponent('http://127.0.0.1:' + server.address().port + '/google') + '&state=' + state;
        Promise.resolve().then(() => openExternal(target)).catch(error => finish(error));
      });
    });
  };
}

module.exports = { createGoogleLoopback, HANDOFF_URL };
