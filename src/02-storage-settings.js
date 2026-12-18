function serializeVideo(video) {
  return {
    id: video.id,
    title: video.title,
    thumbnail_url: video.thumbnail_url,
    duration: video.duration,
    hits: video.hits,
    created_ts: video.created_ts,
    publication_ts: video.publication_ts,
    is_livestream: Boolean(video.is_livestream),
    pg_rating: video.pg_rating || null,
    author: video.author || null,
    tv_show: video.tv_show || null
  };
}

function safeParseArray(raw) {
  try {
    var v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v : [];
  } catch (e) {
    void e;
    return [];
  }
}

function safeParseObj(raw) {
  try {
    var v = raw ? JSON.parse(raw) : {};
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  } catch (e) {
    void e;
    return {};
  }
}

function cacheSet(map, key, val, maxKeys) {
  if (!map) return;
  if (!Object.prototype.hasOwnProperty.call(map, '__order')) {
    try {
      Object.defineProperty(map, '__order', { enumerable: false, writable: true, value: [] });
    } catch (e) {
      void e;
    }
  }
  var order = map.__order;
  if (!Object.prototype.hasOwnProperty.call(map, key)) {
    if (order) {
      while (order.length >= maxKeys) {
        var oldK = order.shift();
        delete map[oldK];
      }
      order.push(key);
    } else {
      var keys = Object.keys(map);
      while (keys.length >= maxKeys) {
        delete map[keys.shift()];
      }
    }
  }
  map[key] = val;
}

function readPref(k) {
  try {
    return localStorage.getItem(k) || '';
  } catch (e) {
    void e;
    return '';
  }
}

function writePref(k, v) {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch (e) {
    if (e && (e.name === 'QuotaExceededError' || e.code === 22)) {
      if (typeof showToast === 'function') showToast('Память устройства заполнена: не удалось сохранить данные');
    }
    return false;
  }
}

function writePrefTrimmedMap(k, map, maxEntries) {
  var keys = Object.keys(map || {});
  if (keys.length > maxEntries) {
    keys = keys.slice(keys.length - maxEntries);
    var next = {};
    for (var i = 0; i < keys.length; i++) {
      next[keys[i]] = map[keys[i]];
    }
    map = next;
  }
  writePref(k, JSON.stringify(map));
  return map;
}

// Чистая синхронная реализация SHA-256 на ES5 для хеширования солёного PIN-кода
function sha256Hex(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  var utf8 = unescape(encodeURIComponent(String(ascii || '')));
  var mathPow = Math.pow;
  var maxWord = mathPow(2, 32);
  var i, j;
  var result = '';
  var words = [];
  var asciiBitLength = utf8.length * 8;

  var hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  var k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  utf8 += '\x80';
  while (utf8.length % 64 - 56) utf8 += '\x00';
  for (i = 0; i < utf8.length; i++) {
    j = utf8.charCodeAt(i);
    if (j >> 8) return '';
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (j = 0; j < words.length;) {
    var w = words.slice(j, j += 16);
    var oldHash = hash.slice(0);
    for (i = 0; i < 64; i++) {
      var w15 = w[i - 15], w2 = w[i - 2];
      var a = hash[0], e = hash[4];
      var temp1 = hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ ((~e) & hash[6])) +
        k[i] +
        (w[i] = (i < 16) ? w[i] : (
          w[i - 16] +
          (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
          w[i - 7] +
          (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }
  for (i = 0; i < 8; i++) {
    for (j = 3; j + 1; j--) {
      var b = (hash[i] >> (j * 8)) & 255;
      result += ((b < 16) ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

function makeSalt() {
  var rnd = Math.floor(Math.random() * 0xffffffff).toString(16);
  var ts = Date.now().toString(16);
  return (rnd + ts).slice(0, 16);
}

function hashPin(pin, salt) {
  return sha256Hex('tr:' + String(salt || '') + ':' + String(pin || ''));
}

function getDefaultSettings() {
  return {
    startScreen: 'cinema',
    tmdbKey: '',
    subSize: '2rem',
    subBottom: '9rem',
    subOffset: 0,
    kidsMode: false,
    kidsPinHash: '',
    kidsPinSalt: '',
    pinFails: 0,
    pinLockUntil: 0,
    hlsAudio: '',
    autoSkip: true,
    skipIntroMode: 'prompt',
    tmdbCards: true,
    bgNewEps: true
  };
}

function sanitizeSettings(rawObj) {
  var def = getDefaultSettings();
  var out = {};
  var k;
  for (k in def) {
    if (Object.prototype.hasOwnProperty.call(def, k)) out[k] = def[k];
  }
  if (!rawObj || typeof rawObj !== 'object') return out;
  if (rawObj.startScreen === 'rutube' || rawObj.startScreen === 'cinema') out.startScreen = rawObj.startScreen;
  if (typeof rawObj.tmdbKey === 'string') out.tmdbKey = rawObj.tmdbKey.trim().slice(0, 128);
  if (SUB_SIZE_SEQ.indexOf(rawObj.subSize) !== -1) out.subSize = rawObj.subSize;
  if (SUB_POS_SEQ.indexOf(rawObj.subBottom) !== -1) out.subBottom = rawObj.subBottom;
  var offNum = Number(rawObj.subOffset);
  if (!isNaN(offNum) && offNum >= -2 && offNum <= 2) out.subOffset = Math.round(offNum * 10) / 10;
  out.kidsMode = Boolean(rawObj.kidsMode);
  if (typeof rawObj.kidsPinHash === 'string' && /^[0-9a-f]{64}$/i.test(rawObj.kidsPinHash)) {
    out.kidsPinHash = rawObj.kidsPinHash;
  }
  if (typeof rawObj.kidsPinSalt === 'string') out.kidsPinSalt = rawObj.kidsPinSalt.slice(0, 32);
  // Миграция открытого kidsPin из версий <= 3.4.2
  if (!out.kidsPinHash && rawObj.kidsPin !== undefined && rawObj.kidsPin !== null) {
    var legacyPin = String(rawObj.kidsPin).trim();
    if (/^\d{4}$/.test(legacyPin)) {
      out.kidsPinSalt = makeSalt();
      out.kidsPinHash = hashPin(legacyPin, out.kidsPinSalt);
      writePref('tr_settings', JSON.stringify(out));
    }
  }
  out.pinFails = Math.max(0, parseInt(rawObj.pinFails, 10) || 0);
  out.pinLockUntil = Math.max(0, Number(rawObj.pinLockUntil) || 0);
  if (typeof rawObj.hlsAudio === 'string') out.hlsAudio = rawObj.hlsAudio.slice(0, 64);
  if (typeof rawObj.autoSkip === 'boolean') out.autoSkip = rawObj.autoSkip;
  if (rawObj.skipIntroMode === 'prompt' || rawObj.skipIntroMode === 'auto' || rawObj.skipIntroMode === 'off') {
    out.skipIntroMode = rawObj.skipIntroMode;
  }
  if (typeof rawObj.tmdbCards === 'boolean') out.tmdbCards = rawObj.tmdbCards;
  if (typeof rawObj.bgNewEps === 'boolean') out.bgNewEps = rawObj.bgNewEps;
  return out;
}

function getAppSettings() {
  if (!state.settingsCache) {
    state.settingsCache = sanitizeSettings(safeParseObj(readPref('tr_settings')));
  }
  return state.settingsCache;
}

function setAppPref(key, val) {
  var s = getAppSettings();
  s[key] = val;
  state.settingsCache = sanitizeSettings(s);
  writePref('tr_settings', JSON.stringify(state.settingsCache));
  return state.settingsCache;
}

function getTmdbKey() {
  return (getAppSettings().tmdbKey || TMDB_KEY || '').trim();
}

function isKidsMode() {
  return Boolean(getAppSettings().kidsMode);
}

function isKidsBlocked(r) {
  if (!isKidsMode() || !r) return false;
  if (r.adult) return true;
  var g = r.genre_ids || [];
  if (g.indexOf(27) >= 0 || g.indexOf(53) >= 0 || g.indexOf(80) >= 0) return true;
  return false;
}

function filterKidsVideos(list) {
  var arr = Array.isArray(list) ? list : [];
  var clean = [];
  var kids = isKidsMode();
  for (var i = 0; i < arr.length; i++) {
    var v = arr[i];
    if (!v || typeof v !== 'object') continue;
    if (kids && v.pg_rating && v.pg_rating.age >= 16) continue;
    clean.push(v);
  }
  return clean;
}

function applySubStyles() {
  var box = document.getElementById('tr-subs');
  if (!box) return;
  var s = getAppSettings();
  box.style.bottom = s.subBottom || '9rem';
  if (box.firstChild) box.firstChild.style.fontSize = s.subSize || '2rem';
}

function clearAppCaches(silent, reinit) {
  if (state.cine) {
    state.cine.cache = {};
    state.cine.browse = {};
    if (state.cine.home) {
      state.cine.home.shelves = null;
      state.cine.home.reqId = (state.cine.home.reqId || 0) + 1;
    }
  }
  state.availBy = {};
  state.availMeta = {};
  state.seriesCache = {};
  state.authorPlaylistsCache = {};
  state.auto = {};
  state.newEp = {};
  state.newEpScan = false;
  if (!silent && typeof showToast === 'function') showToast('Кэш очищен');
  if (reinit && state.cine && state.cine.open) {
    if (typeof ensureHomeShelves === 'function') ensureHomeShelves();
    var tab = state.cine.tab;
    if ((tab === 'movies' || tab === 'tv' || tab === 'cartoons' || tab === 'anime') && typeof initBrowseTab === 'function') {
      initBrowseTab(tab);
    }
    if (typeof renderCine === 'function') renderCine();
  }
}

function exportAllSettingsJson() {
  var keys = [
    'tizen_rutube_history', 'tizen_rutube_positions', 'tizen_rutube_favorites',
    'tizen_rutube_subs', 'tizen_rutube_searches', 'tizen_rutube_pref_quality',
    'tr_skip', 'tr_dub', 'tr_dubmap', 'tr_sub',
    'tr_cine_list', 'tr_cine_prog', 'tr_cine_recent', 'tr_settings'
  ];
  var out = { v: '3.5.1', ts: Date.now(), data: {} };
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var v = readPref(k);
    if (!v) continue;
    if (k === 'tr_settings') {
      var st = safeParseObj(v);
      delete st.kidsPin;
      delete st.kidsPinHash;
      delete st.kidsPinSalt;
      delete st.kidsMode;
      delete st.pinFails;
      delete st.pinLockUntil;
      delete st.tmdbKey;
      out.data[k] = JSON.stringify(st);
    } else {
      out.data[k] = v;
    }
  }
  return JSON.stringify(out);
}

function openBackupModal() {
  var json = exportAllSettingsJson();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(json).catch(function () {});
  }
  var box = document.getElementById('tr-backup-modal');
  if (!box) {
    box = document.createElement('div');
    box.id = 'tr-backup-modal';
    box.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(5,8,15,.92);z-index:1000001;display:none;align-items:center;justify-content:center';
    document.getElementById('tr-root').appendChild(box);
  }
  state.backupBack = state.focusZone;
  state.focusZone = 'backupModal';
  box.style.display = 'flex';
  box.innerHTML = '<div style="width:58rem;max-width:90%;background:#121a2b;border:.2rem solid #38bdf8;border-radius:1rem;padding:1.8rem 2rem;color:#f8fafc">' +
    '<div style="font-size:1.65rem;font-weight:800;margin-bottom:.6rem">💾 Экспорт настроек и списков</div>' +
    '<div style="font-size:1.05rem;color:#94a3b8;margin-bottom:.9rem">PIN-код, Детский режим и TMDB-ключ исключены. Размер: ' + json.length + ' симв. Нажмите Назад или OK.</div>' +
    '<textarea id="tr-backup-ta" readonly style="width:100%;height:14rem;background:#090d16;color:#7dd3fc;border:1px solid #334155;border-radius:.5rem;padding:.7rem;font-size:.95rem;font-family:monospace;resize:none"></textarea>' +
    '</div>';
  var ta = document.getElementById('tr-backup-ta');
  if (ta) {
    ta.value = json;
    try {
      ta.select();
      document.execCommand('copy');
    } catch (e) {
      void e;
    }
  }
}

function closeBackupModal() {
  var box = document.getElementById('tr-backup-modal');
  if (box) {
    box.style.display = 'none';
    box.innerHTML = '';
  }
  if (state.focusZone === 'backupModal') state.focusZone = state.backupBack || 'sidebar';
}

function handleBackupModalKey(code) {
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS || code === KEY.OK) {
    closeBackupModal();
    if (state.focusZone === 'cine') renderCine();
    else { renderSidebar(); renderGrid(); }
  }
}

function openPinPrompt(title, onComplete) {
  var s = getAppSettings();
  if (s.pinLockUntil && Date.now() < s.pinLockUntil) {
    var leftSec = Math.ceil((s.pinLockUntil - Date.now()) / 1000);
    showToast('Слишком много неверных попыток. Подождите ' + leftSec + ' сек.');
    return;
  }
  state.pin = {
    title: title,
    val: '',
    cursor: 0,
    back: state.focusZone,
    onComplete: onComplete
  };
  state.focusZone = 'pinModal';
  renderPinModal();
}

function verifyKidsPin(enteredPin) {
  var s = getAppSettings();
  if (s.pinLockUntil && Date.now() < s.pinLockUntil) {
    var sec = Math.ceil((s.pinLockUntil - Date.now()) / 1000);
    showToast('Подождите ' + sec + ' сек.');
    return false;
  }
  var ok = Boolean(s.kidsPinHash && hashPin(enteredPin, s.kidsPinSalt) === s.kidsPinHash);
  if (ok) {
    setAppPref('pinFails', 0);
    setAppPref('pinLockUntil', 0);
    return true;
  }
  var fails = (s.pinFails || 0) + 1;
  if (fails >= 5) {
    setAppPref('pinFails', 0);
    setAppPref('pinLockUntil', Date.now() + 30000);
    showToast('5 неверных попыток: блокировка на 30 сек.');
  } else {
    setAppPref('pinFails', fails);
    showToast('Неверный PIN (' + fails + '/5)');
  }
  return false;
}

function renderPinModal() {
  var box = document.getElementById('tr-pin-modal');
  if (!box) {
    box = document.createElement('div');
    box.id = 'tr-pin-modal';
    box.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(5,8,15,.9);z-index:1000001;display:none;align-items:center;justify-content:center';
    document.getElementById('tr-root').appendChild(box);
  }
  if (state.focusZone !== 'pinModal' || !state.pin) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'flex';
  var p = state.pin;
  var dotsEl = document.getElementById('tr-pin-dots');
  var gridEl = document.getElementById('tr-pin-grid');
  var i, d;
  if (dotsEl && gridEl && dotsEl.children.length === 4 && gridEl.children.length === 12) {
    for (d = 0; d < 4; d++) {
      var dot = dotsEl.children[d];
      dot.style.borderColor = d < p.val.length ? '#38bdf8' : '#334155';
      dot.textContent = d < p.val.length ? '●' : '';
    }
    for (i = 0; i < 12; i++) {
      var btn = gridEl.children[i];
      var onF = i === p.cursor;
      btn.style.background = onF ? '#0284c7' : '#1e293b';
      btn.style.borderColor = onF ? '#ffffff' : '#334155';
    }
    return;
  }

  var keys = ['1','2','3','4','5','6','7','8','9','⌫','0','OK'];
  var dots = '';
  for (d = 0; d < 4; d++) {
    dots += '<span style="display:inline-block;width:3.2rem;height:3.2rem;line-height:3.2rem;margin:0 .4rem;border-radius:.6rem;background:#090d16;border:2px solid ' +
      (d < p.val.length ? '#38bdf8' : '#334155') + ';font-size:1.7rem;font-weight:800;text-align:center">' +
      (d < p.val.length ? '●' : '') + '</span>';
  }
  var grid = '<div id="tr-pin-grid" style="display:flex;flex-wrap:wrap;width:21rem;margin:1.2rem auto 0">';
  for (i = 0; i < keys.length; i++) {
    var on = i === p.cursor;
    grid += '<div style="width:6.4rem;margin:.3rem;padding:.75rem 0;text-align:center;border-radius:.6rem;font-size:1.35rem;font-weight:800;background:' +
      (on ? '#0284c7' : '#1e293b') + ';border:2px solid ' + (on ? '#ffffff' : '#334155') + ';color:#fff">' + keys[i] + '</div>';
  }
  grid += '</div>';
  box.innerHTML = '<div style="width:30rem;background:#121a2b;border:.2rem solid #38bdf8;border-radius:1rem;padding:1.8rem;text-align:center;color:#f8fafc">' +
    '<div style="font-size:1.55rem;font-weight:800;margin-bottom:1rem">' + escHtml(p.title) + '</div>' +
    '<div id="tr-pin-dots">' + dots + '</div>' + grid +
    '<div style="margin-top:1rem;font-size:.95rem;color:#94a3b8">Цифры с пульта или стрелки + OK • Назад: Отмена</div></div>';
}

function closePinModal() {
  var box = document.getElementById('tr-pin-modal');
  if (box) {
    box.style.display = 'none';
    box.innerHTML = '';
  }
  var back = state.pin ? state.pin.back : 'sidebar';
  state.pin = null;
  state.focusZone = back;
}

function handlePinKey(code) {
  var p = state.pin;
  if (!p) { closePinModal(); return; }
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    if (code === KEY.BS && p.val.length) {
      p.val = p.val.slice(0, -1);
      renderPinModal();
      return;
    }
    closePinModal();
    if (state.focusZone === 'cine') renderCine();
    return;
  }
  var dg = getDigitFromKeyCode(code);
  if (dg !== null) {
    if (p.val.length < 4) p.val += dg;
    if (p.val.length === 4) {
      var doneVal = p.val, cb = p.onComplete;
      closePinModal();
      cb(doneVal);
    } else {
      renderPinModal();
    }
    return;
  }
  if (code === KEY.LEFT && p.cursor % 3 > 0) p.cursor--;
  else if (code === KEY.RIGHT && p.cursor % 3 < 2) p.cursor++;
  else if (code === KEY.UP && p.cursor >= 3) p.cursor -= 3;
  else if (code === KEY.DOWN && p.cursor < 9) p.cursor += 3;
  else if (code === KEY.OK) {
    var keys = ['1','2','3','4','5','6','7','8','9','⌫','0','OK'];
    var k = keys[p.cursor];
    if (k === '⌫') {
      p.val = p.val.slice(0, -1);
    } else if (k === 'OK') {
      if (p.val.length === 4) {
        var v2 = p.val, cb2 = p.onComplete;
        closePinModal();
        cb2(v2);
        return;
      }
      showToast('Введите 4 цифры');
    } else if (p.val.length < 4) {
      p.val += k;
      if (p.val.length === 4) {
        var v3 = p.val, cb3 = p.onComplete;
        closePinModal();
        cb3(v3);
        return;
      }
    }
  }
  renderPinModal();
}

function openTextInputModal(title, initVal, hint, onSave) {
  state.textInput = {
    title: title,
    val: String(initVal || ''),
    hint: hint || '',
    row: 0,
    col: 0,
    back: state.focusZone,
    onSave: onSave
  };
  state.focusZone = 'textInput';
  renderTextInputModal();
}

function getTextInputRows() {
  return [
    ['1','2','3','4','5','6','7','8','9','0','⌫'],
    ['q','w','e','r','t','y','u','i','o','p','-'],
    ['a','s','d','f','g','h','j','k','l','_','.'],
    ['z','x','c','v','b','n','m','ОЧИСТИТЬ','ОТМЕНА','СОХРАНИТЬ']
  ];
}

function renderTextInputModal() {
  var box = document.getElementById('tr-text-modal');
  if (!box) {
    box = document.createElement('div');
    box.id = 'tr-text-modal';
    box.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(5,8,15,.94);z-index:1000001;display:none;align-items:center;justify-content:center';
    document.getElementById('tr-root').appendChild(box);
  }
  if (state.focusZone !== 'textInput' || !state.textInput) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'flex';
  var ti = state.textInput;
  var rows = getTextInputRows();
  var kbHtml = rows.map(function (row, rIdx) {
    return '<div class="tr-kb-row">' + row.map(function (k, cIdx) {
      var wide = (k === 'ОЧИСТИТЬ' || k === 'СОХРАНИТЬ' || k === 'ОТМЕНА') ? ' wide' : '';
      var foc = (ti.row === rIdx && ti.col === cIdx) ? ' focused' : '';
      return '<div class="tr-kb-key' + wide + foc + '">' + escHtml(k) + '</div>';
    }).join('') + '</div>';
  }).join('');

  box.innerHTML = '<div class="tr-ti-card">' +
    '<div class="tr-ti-title">' + escHtml(ti.title) + '</div>' +
    (ti.hint ? '<div class="tr-ti-hint">' + escHtml(ti.hint) + '</div>' : '') +
    '<div class="tr-ti-val">' + (ti.val ? escHtml(ti.val) : '<span style="color:#64748b">Пусто...</span>') + '</div>' +
    '<div>' + kbHtml + '</div>' +
    '</div>';
}

function closeTextInputModal() {
  var box = document.getElementById('tr-text-modal');
  if (box) {
    box.style.display = 'none';
    box.innerHTML = '';
  }
  var back = state.textInput ? state.textInput.back : 'sidebar';
  state.textInput = null;
  state.focusZone = back;
}

function handleTextInputKey(code, rawKey) {
  var ti = state.textInput;
  if (!ti) { closeTextInputModal(); return; }
  if (code === KEY.BACK || code === KEY.ESC) {
    closeTextInputModal();
    if (state.focusZone === 'cine') renderCine();
    return;
  }
  if (code === KEY.BS) {
    if (ti.val.length) ti.val = ti.val.slice(0, -1);
    else {
      closeTextInputModal();
      if (state.focusZone === 'cine') renderCine();
      return;
    }
    renderTextInputModal();
    return;
  }
  var dg = getDigitFromKeyCode(code);
  if (dg !== null) {
    if (ti.val.length < 128) ti.val += dg;
    renderTextInputModal();
    return;
  }
  if (rawKey && rawKey.length === 1 && code !== KEY.OK && /^[a-zA-Z0-9._-]$/.test(rawKey)) {
    if (ti.val.length < 128) ti.val += rawKey;
    renderTextInputModal();
    return;
  }
  var rows = getTextInputRows();
  if (code === KEY.LEFT && ti.col > 0) ti.col--;
  else if (code === KEY.RIGHT && ti.col + 1 < rows[ti.row].length) ti.col++;
  else if (code === KEY.UP && ti.row > 0) {
    ti.row--;
    ti.col = Math.min(ti.col, rows[ti.row].length - 1);
  } else if (code === KEY.DOWN && ti.row + 1 < rows.length) {
    ti.row++;
    ti.col = Math.min(ti.col, rows[ti.row].length - 1);
  } else if (code === KEY.OK) {
    var key = rows[ti.row][ti.col];
    if (key === '⌫') ti.val = ti.val.slice(0, -1);
    else if (key === 'ОЧИСТИТЬ') ti.val = '';
    else if (key === 'ОТМЕНА') {
      closeTextInputModal();
      if (state.focusZone === 'cine') renderCine();
      return;
    } else if (key === 'СОХРАНИТЬ') {
      var val = ti.val.trim();
      var saveCb = ti.onSave;
      closeTextInputModal();
      saveCb(val);
      return;
    } else if (ti.val.length < 128) {
      ti.val += key;
    }
  }
  renderTextInputModal();
}

function cycleSubPref(kind) {
  var s = getAppSettings();
  if (kind === 'size') {
    var nxtSz = SUB_SIZE_SEQ[(SUB_SIZE_SEQ.indexOf(s.subSize) + 1) % SUB_SIZE_SEQ.length];
    setAppPref('subSize', nxtSz);
    applySubStyles();
    showToast('Размер субтитров: ' + SUB_SIZE_LABELS[nxtSz]);
  } else if (kind === 'pos') {
    var nxtPos = SUB_POS_SEQ[(SUB_POS_SEQ.indexOf(s.subBottom) + 1) % SUB_POS_SEQ.length];
    setAppPref('subBottom', nxtPos);
    applySubStyles();
    showToast('Позиция субтитров: ' + SUB_POS_LABELS[nxtPos]);
  } else if (kind === 'offset') {
    var curIdx = SUB_OFFSET_STEPS.indexOf(Number(s.subOffset || 0));
    var nxtOff = SUB_OFFSET_STEPS[(curIdx + 1) % SUB_OFFSET_STEPS.length];
    setAppPref('subOffset', nxtOff);
    if (typeof paintSub === 'function') paintSub();
    showToast('Сдвиг субтитров: ' + (nxtOff > 0 ? '+' : '') + nxtOff.toFixed(1) + 'с');
  }
}

function withPinGuard(actionName, fn) {
  var s = getAppSettings();
  if (s.kidsMode && s.kidsPinHash) {
    openPinPrompt('PIN: ' + actionName, function (code) {
      if (verifyKidsPin(code)) fn();
    });
  } else {
    fn();
  }
}

function openSettingsMenu(focusIdx) {
  var s = getAppSettings();
  var offLabel = (s.subOffset > 0 ? '+' : '') + Number(s.subOffset || 0).toFixed(1) + 'с';
  var keyMasked = s.tmdbKey ? ('установлен (…' + s.tmdbKey.slice(-4) + ')') : (getTmdbKey() ? 'встроенный' : 'не задан');
  openPick('⚙️ Настройки', [
    {
      label: 'Стартовый экран: ' + (s.startScreen === 'rutube' ? 'RuTube' : 'Кинотеатр'),
      sub: 'Какой раздел открывать при запуске приложения',
      run: function () {
        var next = s.startScreen === 'rutube' ? 'cinema' : 'rutube';
        setAppPref('startScreen', next);
        showToast('Старт: ' + (next === 'rutube' ? 'RuTube' : 'Кинотеатр'));
        openSettingsMenu(0);
      }
    },
    {
      label: '🔑 API-ключ TMDB: ' + keyMasked,
      sub: 'Бесплатный ключ themoviedb.org для постеров и Кинотеатра',
      run: function () {
        withPinGuard('API-ключ TMDB', function () {
          openTextInputModal(
            '🔑 Введите API-ключ TMDB (v3)',
            s.tmdbKey,
            'Получите бесплатно на themoviedb.org (Settings → API). Можно вставить с клавиатуры или пульта.',
            function (val) {
              setAppPref('tmdbKey', val);
              clearAppCaches(true, true);
              showToast(val ? 'Ключ TMDB сохранён' : 'Ключ TMDB очищен');
              if (state.cine && state.cine.open) renderCine();
              else { renderSidebar(); renderGrid(true); }
            }
          );
        });
      }
    },
    {
      label: 'Субтитры — размер: ' + (SUB_SIZE_LABELS[s.subSize] || 'Средний'),
      sub: 'Маленький / Средний / Крупный',
      run: function () { cycleSubPref('size'); openSettingsMenu(2); }
    },
    {
      label: 'Субтитры — позиция: ' + (SUB_POS_LABELS[s.subBottom] || 'Стандарт'),
      sub: 'Высота отображения субтитров над нижним краем',
      run: function () { cycleSubPref('pos'); openSettingsMenu(3); }
    },
    {
      label: 'Субтитры — сдвиг: ' + offLabel,
      sub: 'Коррекция рассинхронизации (-2с .. +2с)',
      run: function () { cycleSubPref('offset'); openSettingsMenu(4); }
    },
    {
      label: 'Детский режим: ' + (s.kidsMode ? 'ВКЛ' + (s.kidsPinHash ? ' 🔒' : '') : 'ВЫКЛ'),
      sub: 'Скрывает 18+, ужасы, криминал и триллеры; защита PIN-кодом',
      run: function () {
        if (s.kidsMode) {
          withPinGuard('выход из Детского режима', function () {
            setAppPref('kidsMode', false);
            clearAppCaches(true, true);
            showToast('Детский режим выключен');
            if (state.cine && state.cine.open) {
              ensureHomeShelves();
              renderCine();
            } else {
              loadCategory(state.activeCategory || 'top', 1, true);
            }
          });
        } else {
          openPick('🎈 Включить детский режим', [
            {
              label: 'Включить без PIN',
              run: function () {
                setAppPref('kidsMode', true);
                setAppPref('kidsPinHash', '');
                setAppPref('kidsPinSalt', '');
                if (state.cine) state.cine.stack = [];
                clearAppCaches(true, false);
                state.sidebarIndex = 0;
                showToast('Детский режим включён');
                if (state.cine && state.cine.open) openCine('cartoons');
                else loadCategory('cartoons', 1, true);
              }
            },
            {
              label: 'Включить и задать 4-значный PIN 🔒',
              run: function () {
                openPinPrompt('Задайте 4-значный PIN', function (pin) {
                  var salt = makeSalt();
                  setAppPref('kidsMode', true);
                  setAppPref('kidsPinSalt', salt);
                  setAppPref('kidsPinHash', hashPin(pin, salt));
                  setAppPref('pinFails', 0);
                  setAppPref('pinLockUntil', 0);
                  if (state.cine) state.cine.stack = [];
                  clearAppCaches(true, false);
                  state.sidebarIndex = 0;
                  showToast('Детский режим включён 🔒');
                  if (state.cine && state.cine.open) openCine('cartoons');
                  else loadCategory('cartoons', 1, true);
                });
              }
            },
            { label: 'Отмена', run: function () {} }
          ]);
        }
      }
    },
    {
      label: 'Пропуск опенинга: ' + (s.skipIntroMode === 'auto' ? 'Авто' : (s.skipIntroMode === 'off' ? 'Выкл' : 'Кнопка (выбор)')),
      sub: 'Кнопка на экране (OK — пропустить) / Автоматически / Выключено',
      run: function () {
        var nextMode = s.skipIntroMode === 'prompt' ? 'auto' : (s.skipIntroMode === 'auto' ? 'off' : 'prompt');
        setAppPref('skipIntroMode', nextMode);
        openSettingsMenu(6);
      }
    },
    {
      label: 'Поиск заставок (IntroDB/AniSkip): ' + (s.autoSkip ? 'ВКЛ' : 'ВЫКЛ'),
      sub: 'Запрашивать тайминги опенингов и эндингов в TheIntroDB / AniSkip',
      run: function () {
        setAppPref('autoSkip', !s.autoSkip);
        openSettingsMenu(7);
      }
    },
    {
      label: 'Постеры TMDB в RuTube: ' + (s.tmdbCards ? 'ВКЛ' : 'ВЫКЛ'),
      sub: 'Подгружать обложки и рейтинг TMDB в карточке обычного RuTube',
      run: function () {
        setAppPref('tmdbCards', !s.tmdbCards);
        openSettingsMenu(8);
      }
    },
    {
      label: 'Фоновая проверка новых серий: ' + (s.bgNewEps ? 'ВКЛ' : 'ВЫКЛ'),
      sub: 'Проверять новые серии в «Моём списке» на Главной',
      run: function () {
        setAppPref('bgNewEps', !s.bgNewEps);
        openSettingsMenu(9);
      }
    },
    {
      label: '💾 Экспорт данных (JSON)',
      sub: 'Избранное, подписки, история и прогресс (без PIN и ключа)',
      run: function () {
        withPinGuard('Экспорт данных', openBackupModal);
      }
    },
    {
      label: '🧹 Очистить кэш каталога',
      sub: 'Сбросить кэш TMDB, поиска серий и заставок',
      run: function () {
        withPinGuard('Очистка кэша', function () {
          clearAppCaches(false, true);
        });
      }
    },
    { label: 'Закрыть', run: function () {} }
  ], focusIdx);
}

function sanitizeVideoArray(arr, maxLen) {
  var out = [];
  for (var i = 0; i < arr.length && out.length < maxLen; i++) {
    var it = arr[i];
    if (it && typeof it === 'object' && it.id) out.push(it);
  }
  return out;
}

function sanitizeSubsArray(arr) {
  var out = [];
  for (var i = 0; i < arr.length && out.length < 50; i++) {
    var it = arr[i];
    if (it && typeof it === 'object' && it.id) out.push(it);
  }
  return out;
}

function sanitizePositionsObj(raw) {
  var clean = Object.create(null);
  var keys = Object.keys(raw || {});
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (!safeId(k)) continue;
    var p = raw[k];
    if (p && typeof p === 'object' && !isNaN(Number(p.pos)) && !isNaN(Number(p.dur))) {
      clean[k] = {
        pos: Math.floor(Number(p.pos)),
        dur: Math.floor(Number(p.dur)),
        ts: Number(p.ts) || 0
      };
    }
  }
  return clean;
}

function rebuildFavIndex() {
  var ids = Object.create(null);
  var tvShowIds = Object.create(null);
  var normBases = Object.create(null);
  for (var i = 0; i < state.favorites.length; i++) {
    var fav = state.favorites[i];
    if (!fav || !fav.id) continue;
    ids[String(fav.id)] = true;
    if (fav.tv_show && fav.tv_show.id) tvShowIds[String(fav.tv_show.id)] = true;
    if (typeof parseSeriesInfo === 'function') {
      var fi = parseSeriesInfo(fav.title);
      if (fi && fi.isSeries && fi.normBase) normBases[fi.normBase] = true;
    }
  }
  state.favIndex = { ids: ids, tvShowIds: tvShowIds, normBases: normBases };
}

function loadStorage() {
  state.settingsCache = null;
  state.cineListCache = null;
  state.cineProgCache = null;
  state.history = sanitizeVideoArray(safeParseArray(readPref('tizen_rutube_history')), 60);
  state.positions = sanitizePositionsObj(safeParseObj(readPref('tizen_rutube_positions')));
  state.favorites = sanitizeVideoArray(safeParseArray(readPref('tizen_rutube_favorites')), 60);
  state.subs = sanitizeSubsArray(safeParseArray(readPref('tizen_rutube_subs')));
  state.recentSearches = safeParseArray(readPref('tizen_rutube_searches')).filter(function (x) {
    return typeof x === 'string' && x.trim().length > 0;
  }).slice(0, 10);
  var pq = readPref('tizen_rutube_pref_quality');
  state.prefQuality = pq ? (parseInt(pq, 10) || 0) : 0;
  rebuildFavIndex();
}

function isFavorite(videoId) {
  if (!videoId) return false;
  if (state.favIndex) return Boolean(state.favIndex.ids[String(videoId)]);
  for (var i = 0; i < state.favorites.length; i++) {
    if (state.favorites[i] && state.favorites[i].id === videoId) return true;
  }
  return false;
}

function isSeriesFavorite(video) {
  if (!video || !video.id) return false;
  if (isFavorite(video.id)) return true;
  if (state.favIndex && video.tv_show && video.tv_show.id && state.favIndex.tvShowIds[String(video.tv_show.id)]) {
    return true;
  }
  var info = typeof parseSeriesInfo === 'function' ? parseSeriesInfo(video.title) : null;
  if (!info || !info.isSeries || !info.normBase) return false;
  if (state.favIndex) return Boolean(state.favIndex.normBases[info.normBase]);
  for (var i = 0; i < state.favorites.length; i++) {
    var fav = state.favorites[i];
    if (!fav) continue;
    if (video.tv_show && fav.tv_show && video.tv_show.id && video.tv_show.id === fav.tv_show.id) return true;
    var favInfo = parseSeriesInfo(fav.title);
    if (favInfo && favInfo.isSeries && favInfo.normBase && favInfo.normBase === info.normBase) return true;
  }
  return false;
}

function syncSeriesProgressInFavorites(video) {
  if (!video || !video.id || !state.favorites.length) return;
  var info = typeof parseSeriesInfo === 'function' ? parseSeriesInfo(video.title) : null;
  var changed = false;
  var nextFavs = [];
  var seenIds = Object.create(null);
  for (var i = 0; i < state.favorites.length; i++) {
    var fav = state.favorites[i];
    if (!fav || !fav.id) continue;
    var sameId = fav.id === video.id;
    var sameTvShow = Boolean(video.tv_show && fav.tv_show && video.tv_show.id && video.tv_show.id === fav.tv_show.id);
    var sameSeries = false;
    if (info && info.isSeries && info.normBase) {
      var favInfo = parseSeriesInfo(fav.title);
      if (favInfo && favInfo.isSeries && favInfo.normBase === info.normBase) sameSeries = true;
    }
    var item = (sameId || sameTvShow || sameSeries) ? serializeVideo(video) : fav;
    if (sameId || sameTvShow || sameSeries) changed = true;
    if (!seenIds[String(item.id)]) {
      seenIds[String(item.id)] = true;
      nextFavs.push(item);
    }
  }
  if (changed) {
    state.favorites = nextFavs;
    rebuildFavIndex();
    writePref('tizen_rutube_favorites', JSON.stringify(nextFavs));
  }
}

function toggleFavorite(video) {
  if (!video || !video.id) return false;
  var info = typeof parseSeriesInfo === 'function' ? parseSeriesInfo(video.title) : null;
  var currentlyFav = isSeriesFavorite(video);
  var next = [];
  if (currentlyFav) {
    for (var i = 0; i < state.favorites.length; i++) {
      var fav = state.favorites[i];
      if (!fav) continue;
      if (fav.id === video.id) continue;
      if (video.tv_show && fav.tv_show && video.tv_show.id && video.tv_show.id === fav.tv_show.id) continue;
      if (info && info.isSeries && info.normBase) {
        var fi = parseSeriesInfo(fav.title);
        if (fi && fi.isSeries && fi.normBase === info.normBase) continue;
      }
      next.push(fav);
    }
    state.favorites = next;
    rebuildFavIndex();
    writePref('tizen_rutube_favorites', JSON.stringify(next));
    return false;
  }
  next = [serializeVideo(video)].concat(state.favorites.slice(0, 59));
  state.favorites = next;
  rebuildFavIndex();
  writePref('tizen_rutube_favorites', JSON.stringify(next));
  return true;
}

function isSubscribed(authorId) {
  if (!authorId) return false;
  for (var i = 0; i < state.subs.length; i++) {
    if (state.subs[i] && state.subs[i].id === authorId) return true;
  }
  return false;
}

function toggleSub(author) {
  if (!author || !author.id) return false;
  var currentlySub = isSubscribed(author.id);
  if (currentlySub) {
    state.subs = state.subs.filter(function (s) { return s && s.id !== author.id; });
    writePref('tizen_rutube_subs', JSON.stringify(state.subs));
    return false;
  }
  var item = {
    id: author.id,
    name: author.name || 'Канал #' + author.id,
    avatar_url: author.avatar_url || ''
  };
  state.subs = [item].concat(state.subs.filter(function (s) { return s && s.id !== author.id; }));
  if (state.subs.length > 50) state.subs = state.subs.slice(0, 50);
  writePref('tizen_rutube_subs', JSON.stringify(state.subs));
  return true;
}

function removeFromHistory(videoId) {
  if (!videoId) return;
  state.history = state.history.filter(function (v) { return v && v.id !== videoId; });
  writePref('tizen_rutube_history', JSON.stringify(state.history));
}

function saveRecentSearch(q) {
  if (isKidsMode()) return;
  var clean = String(q || '').replace(/^\s+|\s+$/g, '');
  if (!clean) return;
  var list = state.recentSearches.filter(function (x) {
    return String(x).toLowerCase() !== clean.toLowerCase();
  });
  list.unshift(clean);
  if (list.length > 10) list = list.slice(0, 10);
  state.recentSearches = list;
  writePref('tizen_rutube_searches', JSON.stringify(list));
}

function savePrefQuality(height) {
  state.prefQuality = height ? parseInt(height, 10) || 0 : 0;
  writePref('tizen_rutube_pref_quality', String(state.prefQuality));
}

function saveHistory(video) {
  if (!video || !video.id) return;
  var list = state.history.filter(function (v) { return v && v.id !== video.id; });
  list.unshift(serializeVideo(video));
  if (list.length > 60) list = list.slice(0, 60);
  state.history = list;
  writePref('tizen_rutube_history', JSON.stringify(list));
  syncSeriesProgressInFavorites(video);
}

function getSavedPosition(videoId) {
  if (!videoId || !state.positions || !safeId(videoId)) return null;
  return Object.prototype.hasOwnProperty.call(state.positions, videoId) ? state.positions[videoId] : null;
}

function clearSavedPosition(videoId) {
  if (!videoId || !state.positions || !safeId(videoId)) return;
  if (Object.prototype.hasOwnProperty.call(state.positions, videoId)) {
    delete state.positions[videoId];
    writePref('tizen_rutube_positions', JSON.stringify(state.positions));
  }
}

function setSavedPosition(videoId, pos, dur) {
  if (!videoId || !safeId(videoId) || !dur || isNaN(dur) || dur < 60) return;
  if (pos > dur - 25 || pos < 15) {
    delete state.positions[videoId];
  } else {
    state.positions[videoId] = {
      pos: Math.floor(pos),
      dur: Math.floor(dur),
      ts: Date.now()
    };
  }
  var keys = Object.keys(state.positions);
  if (keys.length > 100) {
    keys.sort(function (a, b) {
      var pa = state.positions[a], pb = state.positions[b];
      return ((pa && pa.ts) || 0) - ((pb && pb.ts) || 0);
    });
    while (keys.length > 100) {
      var oldest = keys.shift();
      delete state.positions[oldest];
    }
  }
  writePref('tizen_rutube_positions', JSON.stringify(state.positions));
}
