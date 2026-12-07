const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { PLAYER_FOCUS_SCRIPT } = require('../src/video/playerFocusScript.js');

function fixture() {
  let now = 0;
  let interval = null;
  const messages = [];
  const playbackEvents = [];
  const nodes = [];
  const listeners = new Map();
  function element(tag, options = {}) {
    const attrs = new Map(Object.entries(options.attributes || {}));
    return {
      tagName: tag, parentElement: null, isConnected: true, controls: false, readyState: 1,
      playCount: 0, scrolled: false, ...options,
      setAttribute(name, value) { attrs.set(name, value); },
      getAttribute(name) { return attrs.get(name) ?? null; },
      hasAttribute(name) { return attrs.has(name); },
      removeAttribute(name) { attrs.delete(name); },
      appendChild() {},
      contains(node) { while (node) { if (node === this) return true; node = node.parentElement; } return false; },
      querySelectorAll(selector) { return selector === 'video' ? nodes.filter(node => node.tagName === 'VIDEO' && this.contains(node)) : (this.menus || []); },
      getBoundingClientRect() { return { width: options.width ?? 640, height: options.height ?? 360 }; },
      closest(selector) {
        if (selector.includes('captcha')) return options.blocked ? this : null;
        if (selector.includes('.plyr')) return options.recognized ? this : null;
        return options.inPlayer ? this : null;
      },
      scrollIntoView() { this.scrolled = true; },
      play() { this.playCount += 1; return options.playRejected ? Promise.reject(new Error('gesture required')) : Promise.resolve(); },
    };
  }
  const html = element('HTML');
  const body = element('BODY');
  body.parentElement = html;
  const context = {
    document: {
      documentElement: html, head: element('HEAD'),
      createElement: element,
      querySelectorAll() { return nodes; },
      addEventListener(name, callback) { const callbacks = listeners.get(name) || []; callbacks.push(callback); listeners.set(name, callbacks); },
    },
    window: {
      ReactNativeWebView: { postMessage(message) { const data = JSON.parse(message); if (data.type === 'watch-party-playback') playbackEvents.push(data); else messages.push(data.status); } },
      getComputedStyle(node) { return { display: 'block', visibility: node.hidden ? 'hidden' : 'visible', opacity: '1' }; },
      addEventListener() {},
    },
    Date: { now: () => now },
    setInterval(callback) { interval = callback; return 1; },
    clearInterval() { interval = null; },
  };
  return {
    html, messages, playbackEvents, nodes, context,
    add(tag, options) { const node = element(tag, options); node.parentElement = body; nodes.push(node); return node; },
    run() { vm.runInNewContext(PLAYER_FOCUS_SCRIPT, context); },
    tick(ms = 1000) { now += ms; if (interval) interval(); },
    fire(type, target) { for (const callback of listeners.get(type) || []) callback({ type, target }); },
  };
}

test('focuses a visible video, requests playback once and restores the page', () => {
  const f = fixture();
  const video = f.add('VIDEO');
  f.run();
  assert.equal(video.playCount, 1);
  assert.equal(video.controls, true);
  assert.equal(f.html.getAttribute('data-wp-mode'), 'player');
  assert.equal(video.scrolled, true);
  f.tick();
  assert.equal(video.playCount, 1, 'does not repeatedly force play after a user pauses');
  f.context.window.__watchPartyPlayer.setMode(false);
  assert.equal(f.html.hasAttribute('data-wp-mode'), false);
  assert.equal(video.hasAttribute('data-wp-player'), false);
  f.context.window.__watchPartyPlayer.setMode(true);
  assert.equal(f.html.getAttribute('data-wp-mode'), 'player');
});

test('finds a lazily inserted iframe without replacing its URL', () => {
  const f = fixture();
  f.run();
  assert.equal(f.html.hasAttribute('data-wp-mode'), false);
  const frame = f.add('IFRAME', { inPlayer: true, attributes: { src: 'https://player.example/embed/film' } });
  f.tick();
  assert.equal(frame.getAttribute('src'), 'https://player.example/embed/film');
  assert.equal(frame.getAttribute('loading'), 'eager');
  assert.equal(frame.hasAttribute('data-wp-player'), true);
  assert.equal(f.messages.at(-1), 'manual');
});

test('leaves challenges, advertisements, hidden players and unrelated frames visible as a page', () => {
  const f = fixture();
  f.add('IFRAME', { inPlayer: true, attributes: { src: 'https://challenges.cloudflare.com/check' } });
  f.add('IFRAME', { attributes: { src: 'https://example.org/banner' } });
  f.add('VIDEO', { hidden: true });
  f.add('VIDEO', { blocked: true });
  f.run();
  f.tick(31000);
  assert.equal(f.html.hasAttribute('data-wp-mode'), false);
  assert.equal(f.messages.at(-1), 'not-found');
});

test('handles blocked autoplay and cross-origin iframe access gracefully', async () => {
  const f = fixture();
  f.add('VIDEO', { playRejected: true });
  f.run();
  await Promise.resolve();
  assert.equal(f.messages.at(-1), 'manual');
  const g = fixture();
  const frame = g.add('IFRAME', { attributes: { allowfullscreen: '', src: 'https://player.example/embed' } });
  Object.defineProperty(frame, 'contentDocument', { get() { throw new Error('cross-origin'); } });
  assert.doesNotThrow(() => g.run());
  assert.equal(g.messages.at(-1), 'manual');
});

test('detects a replacement player and does not duplicate initialization', () => {
  const f = fixture();
  const first = f.add('VIDEO');
  f.run();
  f.run();
  assert.equal(first.playCount, 1);
  first.isConnected = false;
  f.nodes.length = 0;
  const next = f.add('VIDEO');
  f.tick();
  assert.equal(next.playCount, 1);
  assert.equal(first.hasAttribute('data-wp-player'), false);
});

test('a desktop guest waits for the host instead of forcing autoplay', () => {
  const f = fixture();
  const video = f.add('VIDEO');
  f.context.window.__watchPartyAutoplay = false;
  f.run();
  assert.equal(video.playCount, 0);
  assert.equal(video.controls, true);
});

test('ignores empty helper frames and upgrades an iframe to a video added later', () => {
  const f = fixture();
  const empty = f.add('IFRAME', { inPlayer: true, attributes: { src: 'about:blank', allowfullscreen: '' } });
  const player = f.add('IFRAME', { inPlayer: true, attributes: { src: 'https://player.example/embed' } });
  f.run();
  assert.equal(empty.hasAttribute('data-wp-player'), false);
  assert.equal(player.hasAttribute('data-wp-player'), true);
  const video = f.add('VIDEO');
  f.tick();
  assert.equal(video.hasAttribute('data-wp-player'), true);
  assert.equal(player.hasAttribute('data-wp-player'), false);
  assert.equal(video.playCount, 1);
});

test('preserves a custom player start button until video metadata is available', () => {
  const f = fixture();
  const video = f.add('VIDEO', { readyState: 0 });
  f.run();
  assert.equal(f.html.hasAttribute('data-wp-mode'), false);
  assert.equal(video.playCount, 0);
  video.readyState = 1;
  f.tick();
  assert.equal(video.hasAttribute('data-wp-player'), true);
  assert.equal(video.playCount, 1);
});

test('history observes actual selected video playback, not opening a page or paused media', () => {
  const f = fixture();
  const video = f.add('VIDEO', { paused: true, currentTime: 0, ended: false });
  f.run(); f.tick();
  assert.equal(f.playbackEvents.length, 0);
  video.currentTime = 10; f.tick();
  assert.equal(f.playbackEvents.length, 0);
  video.paused = false; f.tick();
  assert.equal(f.playbackEvents.length, 1);
  video.ended = true; f.tick();
  assert.equal(f.playbackEvents.length, 1);
});

test('playing video hides controls after three idle seconds and tapping restores them', () => {
  const f = fixture();
  const video = f.add('VIDEO', { readyState: 4, paused: false, ended: false, currentTime: 10 });
  f.run(); f.tick(2000);
  assert.equal(video.controls, true);
  f.tick(1000); assert.equal(video.controls, false);
  f.fire('pointerdown', video); assert.equal(video.controls, true);
  f.tick(5000); assert.equal(video.controls, true, 'do not hide while dragging a seek bar');
  f.fire('pointerup', video); f.tick(3000); assert.equal(video.controls, false);
  f.context.window.__watchPartyPlayer.setMode(false);
  assert.equal(video.controls, false, 'restore the original site setting');
  assert.equal(video.hasAttribute('data-wp-idle'), false);
});

test('pause, buffering, seeking and keyboard navigation keep controls visible', () => {
  const f = fixture();
  const video = f.add('VIDEO', { readyState: 4, paused: false, ended: false, currentTime: 10, controls: true });
  f.run(); f.tick(3000); assert.equal(video.controls, false);
  video.paused = true; f.fire('pause', video); assert.equal(video.controls, true);
  f.tick(5000); assert.equal(video.controls, true);
  video.paused = false; video.readyState = 2; f.tick(5000); assert.equal(video.controls, true);
  video.readyState = 4; video.seeking = true; f.tick(5000); assert.equal(video.controls, true);
  video.seeking = false; f.context.document.activeElement = video; f.fire('keydown', video);
  f.tick(5000); assert.equal(video.controls, true);
  f.context.window.__watchPartyPlayer.setMode(false); assert.equal(video.controls, true);
});

test('recognized custom player keeps its audio menu and does not get a second native toolbar', () => {
  const f = fixture();
  const root = f.add('DIV', { recognized: true });
  const video = f.add('VIDEO', { readyState: 4, paused: false, ended: false, currentTime: 10 });
  video.parentElement = root;
  const menu = f.add('DIV'); menu.parentElement = root; root.menus = [menu];
  f.run();
  assert.equal(root.hasAttribute('data-wp-player'), true);
  assert.equal(video.controls, false, 'keep the site toolbar instead of forcing duplicate native controls');
  f.tick(5000); assert.equal(root.hasAttribute('data-wp-idle'), false, 'audio menu stays open while choosing a track');
  menu.hidden = true; f.tick(3000); assert.equal(root.hasAttribute('data-wp-idle'), true);
  f.fire('pointermove', video); assert.equal(root.hasAttribute('data-wp-idle'), false);
  f.context.window.__watchPartyPlayer.setMode(false);
  assert.equal(root.hasAttribute('data-wp-player'), false); assert.equal(video.hasAttribute('data-wp-video'), false);
});

test('focus stylesheet never forces the site hidden controls visible', () => {
  assert.doesNotMatch(PLAYER_FOCUS_SCRIPT, /visibility:visible!important/);
  assert.match(PLAYER_FOCUS_SCRIPT, /:not\(\[data-wp-player\] \*\)/);
});
