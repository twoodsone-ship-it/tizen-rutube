function applyRootScale() {
  var w = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 1920;
  var h = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 1080;
  if (w < 640) w = 1920;
  if (h < 360) h = 1080;
  var rootPx = Math.min(w / 120, h / 67.5);
  try {
    document.documentElement.style.setProperty('font-size', rootPx + 'px', 'important');
  } catch (e) {
    void e;
    document.documentElement.style.fontSize = rootPx + 'px';
  }
}

function formatDuration(sec) {
  sec = parseInt(sec, 10) || 0;
  if (sec <= 0) return '';
  var h = Math.floor(sec / 3600);
  var m = Math.floor((sec % 3600) / 60);
  var s = sec % 60;
  var mm = (h > 0 && m < 10) ? '0' + m : '' + m;
  var ss = s < 10 ? '0' + s : '' + s;
  return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
}

function formatDurationVerbose(sec) {
  sec = parseInt(sec, 10) || 0;
  if (sec <= 0) return '';
  var h = Math.floor(sec / 3600);
  var m = Math.floor((sec % 3600) / 60);
  if (h > 0) return h + ' ч ' + m + ' мин (' + formatDuration(sec) + ')';
  return formatDuration(sec);
}

function formatViews(hits) {
  var n = parseInt(hits, 10) || 0;
  if (n <= 0) return '';
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.0', '') + ' млн просм.';
  if (n >= 1000) return Math.round(n / 1000) + ' тыс. просм.';
  return n + ' просм.';
}

function formatDate(ts) {
  if (!ts) return '';
  var m = String(ts).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  return m[3] + '.' + m[2] + '.' + m[1];
}

function escHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url) {
  var s = String(url || '').trim();
  if (!/^https:\/\//i.test(s)) return '';
  var m = s.match(/^https:\/\/([^/:?#]+)/i);
  if (!m) return '';
  var host = m[1].toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1' || /\.local$/i.test(host) || /\.internal$/i.test(host)) return '';
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return '';
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return '';
  return s;
}

function safeId(id) {
  var s = String(id || '').trim();
  if (!s || s === '__proto__' || s === 'constructor' || s === 'prototype') return '';
  return /^[a-zA-Z0-9_-]{1,64}$/.test(s) ? encodeURIComponent(s) : '';
}

function safeNumId(id) {
  var s = String(id === null || id === undefined ? '' : id).trim();
  var n = parseInt(s, 10);
  return (n > 0 && String(n) === s) ? String(n) : '';
}

function safeTmdbPath(p) {
  var s = String(p || '').trim();
  return /^\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp)$/i.test(s) ? s : '';
}

function safeInt(v) {
  var n = parseInt(v, 10);
  return isNaN(n) ? 0 : n;
}

function buildPageUrl(baseUrl, page, useOffset) {
  var sep = baseUrl.indexOf('?') !== -1 ? '&' : '?';
  if (useOffset) {
    var offset = (page - 1) * 24;
    return baseUrl + sep + 'limit=24&offset=' + offset;
  }
  return baseUrl + sep + 'page=' + page + '&limit=24';
}

function getVisibleCategories() {
  if (!isKidsMode()) return CATEGORIES;
  var all = CATEGORIES.concat(EXTRA_RUTUBE_CATEGORIES);
  var out = [];
  var want = ['cinema', 'kids', 'cartoons', 'history', 'favorites', 'settings', 'exit'];
  for (var w = 0; w < want.length; w++) {
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === want[w]) {
        out.push(all[i]);
        break;
      }
    }
  }
  return out;
}

function findCategory(id) {
  var i;
  for (i = 0; i < CATEGORIES.length; i++) {
    if (CATEGORIES[i].id === id) return CATEGORIES[i];
  }
  for (i = 0; i < EXTRA_RUTUBE_CATEGORIES.length; i++) {
    if (EXTRA_RUTUBE_CATEGORIES[i].id === id) return EXTRA_RUTUBE_CATEGORIES[i];
  }
  return null;
}

function ensureVisible(container, el) {
  if (!container || !el) return;
  var cTop = container.scrollTop;
  var cHeight = container.clientHeight;
  var elTop = el.offsetTop - container.offsetTop;
  var elBottom = elTop + el.offsetHeight;
  var pad = Math.round(cHeight * 0.04);
  if (elTop < cTop + pad) {
    container.scrollTop = Math.max(0, elTop - pad);
  } else if (elBottom > cTop + cHeight - pad) {
    container.scrollTop = elBottom - cHeight + pad;
  }
}

function ensureVisibleX(container, el) {
  if (!container || !el || !container.getBoundingClientRect || !el.getBoundingClientRect) return;
  var cRect = container.getBoundingClientRect();
  var eRect = el.getBoundingClientRect();
  var relLeft = eRect.left - cRect.left + container.scrollLeft;
  var relRight = relLeft + eRect.width;
  var cWidth = container.clientWidth || cRect.width;
  var pad = Math.round(cWidth * 0.05);
  if (relLeft < container.scrollLeft + pad) {
    container.scrollLeft = Math.max(0, relLeft - pad);
  } else if (relRight > container.scrollLeft + cWidth - pad) {
    container.scrollLeft = relRight - cWidth + pad;
  }
}

function fetchWithTimeout(url, opts, timeoutMs) {
  var u = safeUrl(url);
  if (!u) return Promise.reject(new Error('Unsafe URL'));
  var ms = timeoutMs || 10000;
  var reqOpts = {};
  if (opts && typeof opts === 'object') {
    for (var k in opts) {
      if (Object.prototype.hasOwnProperty.call(opts, k)) reqOpts[k] = opts[k];
    }
  }
  if (u.indexOf('https://rutube.ru/') === 0) {
    reqOpts.credentials = 'include';
  }
  var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  if (ctrl) reqOpts.signal = ctrl.signal;

  return new Promise(function (resolve, reject) {
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      if (ctrl) {
        try { ctrl.abort(); } catch (e) { void e; }
      }
      reject(new Error('Timeout'));
    }, ms);

    fetch(u, reqOpts).then(function (r) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(r);
    }).catch(function (err) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

function safeFetchJson(url) {
  return fetchWithTimeout(url, null, 10000)
    .then(function (r) { return r.ok ? r.json() : null; })
    .catch(function () { return null; });
}

function getJson(url) {
  return fetchWithTimeout(url, null, 8000)
    .then(function (r) { return r.ok ? r.json() : null; })
    .catch(function () { return null; });
}

function safePlay(videoEl) {
  if (!videoEl || typeof videoEl.play !== 'function') return;
  try {
    var p = videoEl.play();
    if (p && typeof p.catch === 'function') {
      p.catch(function () {});
    }
  } catch (e) {
    void e;
  }
}

var hlsWaiters = [];

function flushHlsWaiters() {
  var list = hlsWaiters.splice(0, hlsWaiters.length);
  for (var i = 0; i < list.length; i++) {
    try { list[i](); } catch (e) { void e; }
  }
}

function loadHlsScript(cb) {
  if (window.Hls) return cb();
  hlsWaiters.push(cb);
  var existing = document.getElementById('tr-hls-script');
  if (existing) {
    var st = existing.getAttribute('data-state');
    if (st === 'loading') return;
    try { existing.parentNode.removeChild(existing); } catch (e) { void e; }
  }
  var s = document.createElement('script');
  s.id = 'tr-hls-script';
  s.src = HLS_CDN_URL;
  if (HLS_SRI) {
    s.integrity = HLS_SRI;
    s.crossOrigin = 'anonymous';
  }
  s.setAttribute('data-state', 'loading');
  s.onload = function () {
    s.setAttribute('data-state', 'loaded');
    flushHlsWaiters();
  };
  s.onerror = function () {
    s.setAttribute('data-state', 'error');
    flushHlsWaiters();
  };
  document.head.appendChild(s);
}
