export const PLAYER_FOCUS_SCRIPT = String.raw`
(function () {
  if (window.__watchPartyPlayer) return;
  var active = true;
  var selected = null;
  var surface = null;
  var nativeControls = null;
  var originalControls = false;
  var lastActivity = 0;
  var holding = false;
  var keyboard = false;
  var ancestors = [];
  var timer = null;
  var deadline = 0;
  var lastStatus = '';
  var style = document.createElement('style');
  style.textContent =
    'html[data-wp-mode="player"],html[data-wp-mode="player"] body{overflow:hidden!important;background:#000!important;}' +
    'html[data-wp-mode="player"] body *:not([data-wp-player]):not([data-wp-parent]):not([data-wp-player] *){visibility:hidden!important;}' +
    'html[data-wp-mode="player"] [data-wp-parent]{transform:none!important;filter:none!important;perspective:none!important;contain:none!important;overflow:visible!important;position:static!important;z-index:auto!important;}' +
    'html[data-wp-mode="player"] [data-wp-video]{width:100%!important;height:100%!important;object-fit:contain!important;}' +
    'html[data-wp-mode="player"] [data-wp-idle]{cursor:none!important;}' +
    'html[data-wp-mode="player"] [data-wp-idle] :is(.plyr__controls,.jw-controlbar,.jw-display,.vjs-control-bar,.vjs-big-play-button,.fp-controls,[data-player-controls]){opacity:0!important;visibility:hidden!important;pointer-events:none!important;}' +
    'html[data-wp-mode="player"] [data-wp-player]{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;z-index:2147483647!important;background:#000!important;}';
  (document.head || document.documentElement).appendChild(style);

  function report(status) {
    if (status === lastStatus) return;
    lastStatus = status;
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'watch-party-player', status: status }));
    }
  }

  function clearSelection() {
    document.documentElement.removeAttribute('data-wp-mode');
    if (surface) { surface.removeAttribute('data-wp-player'); surface.removeAttribute('data-wp-idle'); }
    if (selected) selected.removeAttribute('data-wp-video');
    if (nativeControls) nativeControls.controls = originalControls;
    nativeControls = null;
    surface = null;
    holding = false;
    keyboard = false;
    ancestors.forEach(function (node) { node.removeAttribute('data-wp-parent'); });
    ancestors = [];
    selected = null;
  }

  function showControls() {
    lastActivity = Date.now();
    if (surface) surface.removeAttribute('data-wp-idle');
    if (nativeControls) nativeControls.controls = true;
  }

  function hasOpenMenu() {
    if (!surface || surface === selected) return false;
    var menus = surface.querySelectorAll('[aria-expanded="true"],[role="menu"],[role="dialog"],.jw-settings-menu.jw-open,.plyr__menu__container:not([hidden]),.vjs-lock-showing');
    return Array.prototype.some.call(menus, function (node) {
      var rect = node.getBoundingClientRect();
      var css = window.getComputedStyle(node);
      return rect.width > 0 && rect.height > 0 && css.display !== 'none' && css.visibility !== 'hidden' && css.opacity !== '0';
    });
  }

  function updateControls() {
    if (!selected || selected.tagName !== 'VIDEO' || !surface) return;
    if (selected.paused !== false || selected.ended || selected.seeking || selected.readyState < 3 ||
        holding || hasOpenMenu() || (keyboard && surface.contains(document.activeElement))) {
      showControls();
      return;
    }
    if (Date.now() - lastActivity >= 3000) {
      surface.setAttribute('data-wp-idle', '');
      if (nativeControls) nativeControls.controls = false;
    }
  }

  function activity(event) {
    if (!active || !surface || !surface.contains(event.target)) return;
    if (event.type === 'keydown') keyboard = true;
    else if (event.type === 'pointerdown' || event.type === 'touchstart') { holding = true; keyboard = false; }
    showControls();
  }
  ['pointermove', 'pointerdown', 'touchstart', 'keydown'].forEach(function (name) { document.addEventListener(name, activity, true); });
  ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach(function (name) {
    document.addEventListener(name, function () { if (holding) { holding = false; showControls(); } }, true);
  });
  document.addEventListener('pause', function (event) { if (event.target === selected) showControls(); }, true);
  document.addEventListener('waiting', function (event) { if (event.target === selected) showControls(); }, true);

  function playerSurface(video) {
    var root = video.parentElement && video.parentElement.closest('.plyr,.jwplayer,.video-js,.fp-player,[data-player-controls-root]');
    if (!root || root.tagName === 'BODY' || root.tagName === 'HTML') return video;
    var rect = root.getBoundingClientRect(), mediaRect = video.getBoundingClientRect();
    if (rect.width < 180 || rect.height < 90 || rect.width > mediaRect.width * 1.5 || rect.height > mediaRect.height * 1.8 || root.querySelectorAll('video').length !== 1) return video;
    return root;
  }

  function findPlayer() {
    var candidates = Array.prototype.slice.call(document.querySelectorAll('video, iframe'));
    return candidates.map(function (node) {
      var rect = node.getBoundingClientRect();
      var css = window.getComputedStyle(node);
      if (rect.width < 180 || rect.height < 90 || css.display === 'none' || css.visibility === 'hidden') return null;
      if (node.tagName === 'VIDEO' && node.readyState === 0) return null;
      if (node.closest('[hidden], [aria-hidden="true"], [id*="captcha" i], [class*="captcha" i], [id*="advert" i], [class*="advert" i]')) return null;
      var inPlayer = node.closest('[id*="player" i], [class*="player" i], [class*="video" i], [id*="video" i]');
      if (node.tagName === 'IFRAME') {
        var src = node.getAttribute('src') || node.getAttribute('data-src') || '';
        if (/challenges\.cloudflare|recaptcha|hcaptcha|doubleclick|googlesyndication/i.test(src)) return null;
        if (!src || /^(about:blank|javascript:)/i.test(src)) {
          try {
            if (!node.contentDocument || !node.contentDocument.querySelector('video')) return null;
          } catch (_) { return null; }
        }
        if (!inPlayer && !node.hasAttribute('allowfullscreen') && !/fullscreen/i.test(node.getAttribute('allow') || '')) return null;
      }
      return { node: node, score: rect.width * rect.height + (inPlayer ? 1000000 : 0) + (node.tagName === 'VIDEO' ? 10000000 : 0) };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; })[0];
  }

  function playVideo(video) {
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    if (window.__watchPartyAutoplay === false) return;
    try {
      var promise = video.play();
      if (promise && promise.catch) promise.catch(function () { if (active) report('manual'); });
    } catch (_) {
      report('manual');
    }
  }

  function select(node) {
    clearSelection();
    selected = node;
    surface = node.tagName === 'VIDEO' ? playerSurface(node) : node;
    if (node.tagName === 'VIDEO') {
      if (surface === node) {
        nativeControls = node;
        originalControls = node.controls;
        node.controls = true;
      } else node.setAttribute('data-wp-video', '');
    }
    lastActivity = Date.now();
    node.scrollIntoView({ block: 'center' });
    surface.setAttribute('data-wp-player', '');
    var parent = surface.parentElement;
    while (parent) {
      parent.setAttribute('data-wp-parent', '');
      ancestors.push(parent);
      parent = parent.parentElement;
    }
    document.documentElement.setAttribute('data-wp-mode', 'player');
    report('player');
    if (node.tagName === 'VIDEO') playVideo(node);
    else {
      node.setAttribute('loading', 'eager');
      try {
        var video = node.contentDocument && node.contentDocument.querySelector('video');
        if (video) playVideo(video);
        else report('manual');
      } catch (_) {
        report('manual');
      }
    }
  }

  function scan() {
    if (!active) return;
    updateControls();
    try {
      var watchedVideo = selected && (selected.tagName === 'VIDEO' ? selected : selected.contentDocument && selected.contentDocument.querySelector('video'));
      if (watchedVideo && watchedVideo.paused === false && !watchedVideo.ended && watchedVideo.currentTime > 0 && window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'watch-party-playback' }));
      }
    } catch (_) { /* Cross-origin players can be saved manually by the viewer. */ }
    if (selected && selected.isConnected) {
      if (selected.tagName === 'VIDEO') return;
      document.documentElement.removeAttribute('data-wp-mode');
      var replacement = findPlayer();
      if (replacement && replacement.node !== selected) select(replacement.node);
      else document.documentElement.setAttribute('data-wp-mode', 'player');
      return;
    }
    clearSelection();
    var candidate = findPlayer();
    if (candidate) {
      select(candidate.node);
    } else if (Date.now() > deadline) {
      clearInterval(timer);
      timer = null;
      report('not-found');
    }
  }

  function start() {
    clearInterval(timer);
    deadline = Date.now() + 30000;
    report('searching');
    clearSelection();
    scan();
    timer = setInterval(scan, 1000);
  }

  window.__watchPartyPlayer = {
    setMode: function (enabled) {
      active = enabled;
      if (active) start();
      else {
        clearInterval(timer);
        timer = null;
        clearSelection();
        report('page');
      }
    }
  };
  window.addEventListener('pagehide', function () { clearInterval(timer); });
  document.addEventListener('loadedmetadata', scan, true);
  start();
})();
true;
`;
