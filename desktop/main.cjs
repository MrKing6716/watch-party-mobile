const { app, BrowserWindow, WebContentsView, ipcMain, session, webFrameMain, shell, safeStorage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { webUrl, playerId, clampBounds, mediaState } = require('./policy.cjs');
const { createGoogleLoopback } = require('./google.cjs');
const { startUiServer } = require('./ui-server.cjs');
const { createDesktopHistory } = require('./history.cjs');
const { createDesktopAccount } = require('./account.cjs');
const { createDesktopLanguage } = require('./language.cjs');

const uiArgument = process.argv.find((arg) => arg.startsWith('--ui='))?.slice(5);
let uiUrl = uiArgument ? new URL(uiArgument) : app.isPackaged ? null : new URL('http://localhost:8081/');
if (uiUrl && (uiUrl.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(uiUrl.hostname))) throw new Error('The app UI must be local');
let uiServer;
app.setName('Смотрим вместе');
app.setPath('userData', path.join(app.getPath('appData'), 'WatchPartyDesktop'));
const googleSignIn = createGoogleLoopback({ openExternal: url => shell.openExternal(url) });
const historyStore = createDesktopHistory(app.getPath('userData'));
const accountStore = createDesktopAccount(app.getPath('userData'), safeStorage);
const languageStore = createDesktopLanguage(app.getPath('userData'));

function readFocusScript() {
  const source = fs.readFileSync(path.join(__dirname, '../src/video/playerFocusScript.js'), 'utf8');
  const script = source.match(/String\.raw`([\s\S]*)`;/)?.[1];
  if (!script) throw new Error('Player script not found');
  return script;
}
let window;
let active;

function trusted(event) {
  try {
    return window && !window.isDestroyed() && event.sender === window.webContents &&
      event.senderFrame === window.webContents.mainFrame && new URL(event.senderFrame.url).origin === uiUrl.origin;
  } catch { return false; }
}

function emit(player, data) {
  if (active === player && window && !window.isDestroyed()) window.webContents.send('watch-party:event', { id: player.id, ...data });
}

function closePlayer() {
  const player = active;
  active = null;
  if (!player) return;
  clearInterval(player.timer);
  if (window && !window.isDestroyed()) window.contentView.removeChildView(player.view);
  if (!player.view.webContents.isDestroyed()) player.view.webContents.close();
}

function frames(player) {
  try { return player.view.webContents.mainFrame.framesInSubtree; }
  catch { return []; }
}

async function focusFrame(player, frame) {
  if (!frame || active !== player) return;
  try {
    await frame.executeJavaScript('window.__watchPartyAutoplay = ' + player.isHost + ';\n' + player.focusScript);
    if (!player.focused) await frame.executeJavaScript('window.__watchPartyPlayer && window.__watchPartyPlayer.setMode(false);');
  } catch { }
}

const sampleScript = `(() => {
  const videos = Array.from(document.querySelectorAll('video')).filter(v => {
    const r = v.getBoundingClientRect();
    const s = getComputedStyle(v);
    return v.readyState > 0 && r.width >= 160 && r.height >= 80 && s.display !== 'none' && s.visibility !== 'hidden';
  }).sort((a,b) => b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight);
  const v = videos[0];
  if (!v) return null;
  return {time:v.currentTime, playing:!v.paused && !v.ended, area:v.clientWidth*v.clientHeight};
})()`;

async function syncFrame(player, frame, state) {
  const script = `(() => {
    const state = ${JSON.stringify(state)};
    const v = Array.from(document.querySelectorAll('video')).filter(v => {
      const r=v.getBoundingClientRect(); const s=getComputedStyle(v);
      return v.readyState>0 && r.width>=160 && r.height>=80 && s.display!=='none' && s.visibility!=='hidden';
    }).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];
    if (!v) return;
    if (Math.abs(v.currentTime-state.time)>1.5) v.currentTime=state.time;
    if(state.playing) v.play().catch(()=>{}); else v.pause();
  })()`;
  try { await frame.executeJavaScript(script); } catch { }
}

async function tick(player) {
  if (active !== player || player.polling) return;
  player.polling = true;
  try {
    const results = await Promise.allSettled(frames(player).map(async (frame) => {
      let timeout;
      try {
        const state = await Promise.race([
          frame.executeJavaScript(sampleScript),
          new Promise((resolve) => { timeout = setTimeout(() => resolve(null), 700); }),
        ]);
        return { frame, state };
      } finally { clearTimeout(timeout); }
    }));
    const found = results.filter((r) => r.status === 'fulfilled' && r.value.state && Number.isFinite(r.value.state.time));
    found.sort((a,b) => b.value.state.area - a.value.state.area);
    const video = found[0]?.value;
    if (active !== player) return;
    if (video) {
      emit(player, { type: 'media', ...mediaState(video.state) });
      if (!player.isHost && player.pendingSync) {
        const state = player.pendingSync;
        await syncFrame(player, video.frame, {
          time: state.time + (state.playing ? Math.max(0, Date.now() - state.receivedAt) / 1000 : 0),
          playing: state.playing,
        });
      }
    }
  } finally { player.polling = false; }
}

ipcMain.handle('watch-party:history-read', event => {
  if (!trusted(event)) throw new Error('Untrusted history request');
  return historyStore.read();
});
ipcMain.handle('watch-party:history-write', (event, value) => {
  if (!trusted(event)) throw new Error('Untrusted history request');
  return historyStore.write(value);
});
ipcMain.handle('watch-party:account-read', event => {
  if (!trusted(event)) throw new Error('Untrusted account request');
  return accountStore.read();
});
ipcMain.handle('watch-party:account-write', (event, value) => {
  if (!trusted(event)) throw new Error('Untrusted account request');
  return accountStore.write(value);
});
ipcMain.handle('watch-party:account-clear', event => {
  if (!trusted(event)) throw new Error('Untrusted account request');
  return accountStore.clear();
});

ipcMain.handle('watch-party:google-sign-in', async event => {
  if (!trusted(event)) throw new Error('Untrusted sign-in request');
  const token = await googleSignIn();
  if (token && window && !window.isDestroyed()) { if (window.isMinimized()) window.restore(); window.focus(); }
  return token;
});

ipcMain.handle('watch-party:language-read', event => {
  if (!trusted(event)) throw new Error('Untrusted language request');
  return languageStore.read();
});
ipcMain.handle('watch-party:language-write', (event, value) => {
  if (!trusted(event)) throw new Error('Untrusted language request');
  return languageStore.write(value);
});
ipcMain.handle('watch-party:open', (event, options) => {
  if (!trusted(event)) throw new Error('Untrusted caller');
  const id = playerId(options?.id);
  const url = webUrl(options?.url);
  closePlayer();
  const view = new WebContentsView({ webPreferences: {
    partition: 'persist:watch-party-sites', nodeIntegration: false, contextIsolation: true,
    sandbox: true, webSecurity: true, autoplayPolicy: 'no-user-gesture-required',
  } });
  const player = { id, view, isHost: options.isHost === true, focused: true, polling: false, pendingSync: null, focusScript: readFocusScript() };
  active = player;
  window.contentView.addChildView(view);
  view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
  view.setVisible(false);
  const contents = view.webContents;
  contents.setUserAgent(contents.getUserAgent().replace(/ Electron\/\S+/g, ''));
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event, target) => {
    try { webUrl(target); } catch { event.preventDefault(); }
  });
  contents.on('will-redirect', (event, target) => {
    try { webUrl(target); } catch { event.preventDefault(); }
  });
  contents.on('did-start-navigation', (_event, _url, inPlace, main) => {
    if (main && !inPlace) emit(player, { type: 'status', status: 'loading' });
  });
  contents.on('dom-ready', () => {
    emit(player, { type: 'status', status: 'ready' });
    for (const frame of frames(player)) void focusFrame(player, frame);
  });
  contents.on('did-frame-finish-load', (_event, _main, processId, routingId) => {
    void focusFrame(player, webFrameMain.fromId(processId, routingId));
  });
  contents.on('did-fail-load', (_event, code, description, _url, isMainFrame) => {
    if (isMainFrame && code !== -3) emit(player, { type: 'status', status: 'error', message: description });
  });
  contents.on('render-process-gone', () => emit(player, { type: 'status', status: 'error', message: 'Перезагрузите страницу фильма.' }));
  player.timer = setInterval(() => void tick(player).catch(() => {}), 1500);
  void contents.loadURL(url).catch((error) => emit(player, { type: 'status', status: 'error', message: error.message }));
  return { id };
});

ipcMain.on('watch-party:bounds', (event, options) => {
  if (!trusted(event) || options?.id !== active?.id) return;
  try {
    const bounds = clampBounds(options.rect, window.getContentSize());
    active.view.setBounds(bounds);
    active.view.setVisible(bounds.width > 0 && bounds.height > 0);
  } catch { }
});
ipcMain.on('watch-party:close', (event, options) => {
  if (trusted(event) && options?.id === active?.id) closePlayer();
});
ipcMain.on('watch-party:sync', (event, options) => {
  if (!trusted(event) || !active || options?.id !== active.id || active.isHost) return;
  try {
    active.pendingSync = { ...mediaState(options.state), receivedAt: Date.now() };
    void tick(active).catch(() => {});
  } catch { }
});
ipcMain.handle('watch-party:command', async (event, options) => {
  if (!trusted(event) || options?.id !== active?.id) return;
  const player = active;
  if (options.command === 'reload') player.view.webContents.reload();
  else if (options.command === 'back' && player.view.webContents.navigationHistory.canGoBack()) player.view.webContents.navigationHistory.goBack();
  else if (options.command === 'page' || options.command === 'player') {
    player.focused = options.command === 'player';
    await Promise.allSettled(frames(player).map((frame) => frame.executeJavaScript('window.__watchPartyPlayer && window.__watchPartyPlayer.setMode(' + player.focused + ');')));
  }
});

app.whenReady().then(async () => {
  if (!uiUrl) {
    const local = await startUiServer(path.join(__dirname, '../ui'));
    uiServer = local.server; uiUrl = local.url;
  }
  const siteSession = session.fromPartition('persist:watch-party-sites');
  const allowedPermissions = new Set(['fullscreen', 'mediaKeySystem']);
  siteSession.setPermissionRequestHandler((_contents, permission, callback) => callback(allowedPermissions.has(permission)));
  siteSession.setPermissionCheckHandler((_contents, permission) => allowedPermissions.has(permission));
  siteSession.on('will-download', (event) => event.preventDefault());
  window = new BrowserWindow({ width: 1280, height: 850, minWidth: 850, minHeight: 620,
    title: 'Смотрим вместе — кинотеатр', backgroundColor: '#0f1115', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, target) => { if (new URL(target).origin !== uiUrl.origin) event.preventDefault(); });
  window.webContents.on('did-start-navigation', (_event, _url, inPlace, main) => { if (main && !inPlace) closePlayer(); });
  window.on('close', closePlayer);
  await window.loadURL(uiUrl.href);
  window.show();
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => uiServer?.close());
