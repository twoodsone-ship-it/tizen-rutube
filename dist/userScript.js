(function () {
  'use strict';

  if (window.__TIZEN_RUTUBE_LOADED__) return;
  window.__TIZEN_RUTUBE_LOADED__ = true;

  var CATEGORIES = [
    { id: 'search', name: 'Поиск', icon: '🔍' },
    { id: 'history', name: 'История', icon: '🕒' },
    { id: '4', name: 'Фильмы', icon: '🎬' },
    { id: '5', name: 'Сериалы', icon: '📺' },
    { id: '7', name: 'Мультфильмы', icon: '🧸' },
    { id: '42', name: 'Детям', icon: '🎈' },
    { id: '57', name: 'Развлечения', icon: '✨' },
    { id: '43', name: 'Телепередачи', icon: '📡' },
    { id: '19', name: 'Юмор', icon: '😂' },
    { id: '6', name: 'Музыка', icon: '🎵' },
    { id: '16', name: 'Спорт', icon: '⚽' },
    { id: '8', name: 'Новости', icon: '📰' },
    { id: '22', name: 'Видеоигры', icon: '🎮' },
    { id: 'exit', name: 'Выход', icon: '🚪' }
  ];

  var KB_RU = [
    ['а','б','в','г','д','е','ё','ж','з','и','й'],
    ['к','л','м','н','о','п','р','с','т','у','ф'],
    ['х','ц','ч','ш','щ','ъ','ы','ь','э','ю','я'],
    ['1','2','3','4','5','6','7','8','9','0','⌫'],
    ['EN','ПРОБЕЛ','ОЧИСТИТЬ','ИСКАТЬ']
  ];

  var KB_EN = [
    ['a','b','c','d','e','f','g','h','i','j','k'],
    ['l','m','n','o','p','q','r','s','t','u','v'],
    ['w','x','y','z','0','1','2','3','4','5','6'],
    ['7','8','9','-','_','.',',','!','?','/','⌫'],
    ['RU','ПРОБЕЛ','ОЧИСТИТЬ','ИСКАТЬ']
  ];

  var state = {
    focusZone: 'grid', // 'sidebar' | 'grid' | 'keyboard' | 'player'
    sidebarIndex: 2,
    activeCategory: '4',
    gridIndex: 0,
    videos: [],
    page: 1,
    hasNext: false,
    loading: false,
    searchQuery: '',
    kbLang: 'RU',
    kbRow: 0,
    kbCol: 0,
    hls: null,
    currentVideo: null,
    osdTimer: null,
    qualityList: [],
    currentLevel: -1,
    history: []
  };

  try {
    var savedHist = localStorage.getItem('tizen_rutube_history');
    if (savedHist) state.history = JSON.parse(savedHist);
  } catch (e) {}

  function saveHistory(video) {
    try {
      var list = state.history.filter(function (v) { return v.id !== video.id; });
      list.unshift({
        id: video.id,
        title: video.title,
        thumbnail_url: video.thumbnail_url,
        duration: video.duration,
        author: video.author
      });
      if (list.length > 40) list = list.slice(0, 40);
      state.history = list;
      localStorage.setItem('tizen_rutube_history', JSON.stringify(list));
    } catch (e) {}
  }

  function formatDuration(sec) {
    sec = parseInt(sec, 10) || 0;
    if (sec <= 0) return '';
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    var mm = m < 10 && h > 0 ? '0' + m : '' + m;
    var ss = s < 10 ? '0' + s : '' + s;
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  function escHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadHlsScript(cb) {
    if (window.Hls) return cb();
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.4.12/dist/hls.min.js';
    s.onload = cb;
    s.onerror = cb;
    document.head.appendChild(s);
  }

  function injectStyles() {
    var css = [
      '* { box-sizing: border-box; margin: 0; padding: 0; }',
      'html, body { width: 100%; height: 100%; background: #0b0e14 !important; color: #f8fafc !important; font-family: Arial, Helvetica, sans-serif !important; overflow: hidden !important; font-size: 16px !important; }',
      '#tr-root { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100%; height: 100%; z-index: 999990; display: flex; flex-direction: row; background: #0b0e14; }',
      '#tr-sidebar { width: 310px; min-width: 310px; height: 100%; background: #121722; border-right: 2px solid #232b3d; display: flex; flex-direction: column; padding: 26px 16px; overflow-y: auto; flex-shrink: 0; }',
      '#tr-logo { font-size: 30px; font-weight: 800; color: #38bdf8; padding: 4px 14px 24px; letter-spacing: 0.5px; flex-shrink: 0; }',
      '#tr-logo span { color: #ffffff; }',
      '#tr-nav { display: flex; flex-direction: column; flex: 1; }',
      '.tr-nav-item { display: flex; flex-direction: row; align-items: center; padding: 14px 18px; margin-bottom: 8px; border-radius: 12px; font-size: 23px; color: #cbd5e1; border: 3px solid transparent; flex-shrink: 0; }',
      '.tr-nav-item .tr-nav-ico { margin-right: 14px; font-size: 24px; width: 32px; text-align: center; }',
      '.tr-nav-item.active { background: #1e293b; color: #ffffff; font-weight: 700; }',
      '.tr-nav-item.focused { border-color: #38bdf8; background: #0284c7; color: #ffffff; font-weight: 700; }',
      '#tr-main { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; padding: 26px 34px 16px; overflow: hidden; }',
      '#tr-header { display: flex; flex-direction: row; align-items: center; justify-content: space-between; margin-bottom: 20px; flex-shrink: 0; }',
      '#tr-title { font-size: 34px; font-weight: 800; color: #ffffff; }',
      '#tr-status { font-size: 21px; color: #94a3b8; font-weight: 600; }',
      '#tr-search-panel { display: none; flex-direction: column; margin-bottom: 20px; background: #121722; padding: 18px; border-radius: 14px; border: 2px solid #232b3d; flex-shrink: 0; }',
      '#tr-search-panel.visible { display: flex; }',
      '#tr-search-box { font-size: 26px; padding: 12px 18px; background: #0b0e14; border: 2px solid #334155; border-radius: 10px; color: #fff; min-height: 54px; margin-bottom: 14px; }',
      '#tr-kb { display: flex; flex-direction: column; }',
      '.tr-kb-row { display: flex; flex-direction: row; margin-bottom: 8px; }',
      '.tr-kb-row:last-child { margin-bottom: 0; }',
      '.tr-kb-key { flex: 1; text-align: center; padding: 11px 4px; margin-right: 8px; background: #1e293b; border-radius: 8px; font-size: 22px; color: #f1f5f9; border: 3px solid transparent; }',
      '.tr-kb-key:last-child { margin-right: 0; }',
      '.tr-kb-key.wide { flex: 2.5; }',
      '.tr-kb-key.focused { border-color: #ffffff; background: #0284c7; color: #fff; font-weight: 800; }',
      '#tr-grid { flex: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-gap: 24px; overflow-y: auto; padding: 8px 8px 40px; align-content: start; }',
      '.tr-card { background: #151b28; border-radius: 14px; overflow: hidden; border: 4px solid #1e2638; display: flex; flex-direction: column; flex-shrink: 0; }',
      '.tr-card.focused { border-color: #38bdf8; background: #1e293b; box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.35); }',
      '.tr-thumb-wrap { position: relative; width: 100%; height: 0; padding-bottom: 56.25%; background: #05070a; flex-shrink: 0; overflow: hidden; }',
      '.tr-thumb { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; display: block; }',
      '.tr-dur { position: absolute; right: 10px; bottom: 10px; background: rgba(0, 0, 0, 0.88); color: #ffffff; padding: 4px 10px; border-radius: 6px; font-size: 18px; font-weight: 800; letter-spacing: 0.4px; border: 1px solid rgba(255,255,255,0.2); }',
      '.tr-card-body { padding: 14px 16px 16px; display: flex; flex-direction: column; flex-shrink: 0; background: #151b28; }',
      '.tr-card.focused .tr-card-body { background: #1e293b; }',
      '.tr-card-title { font-size: 21px; line-height: 1.32; font-weight: 700; color: #ffffff; height: 56px; overflow: hidden; margin-bottom: 8px; }',
      '.tr-card-meta { font-size: 17px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '#tr-footer { padding-top: 10px; border-top: 1px solid #1e2638; font-size: 18px; color: #94a3b8; display: flex; justify-content: space-between; flex-shrink: 0; }',
      '#tr-player-wrap { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100%; height: 100%; background: #000; z-index: 999999; display: none; }',
      '#tr-player-wrap.visible { display: block; }',
      '#tr-video { width: 100%; height: 100%; background: #000; display: block; }',
      '#tr-osd { position: absolute; left: 0; right: 0; bottom: 0; padding: 34px 48px; background: linear-gradient(transparent, rgba(0,0,0,0.92)); color: #fff; opacity: 0; transition: opacity 0.2s; }',
      '#tr-osd.visible { opacity: 1; }',
      '#tr-osd-title { font-size: 30px; font-weight: 800; margin-bottom: 16px; }',
      '#tr-progress-bg { width: 100%; height: 10px; background: rgba(255,255,255,0.25); border-radius: 5px; overflow: hidden; margin-bottom: 14px; }',
      '#tr-progress-fill { height: 100%; width: 0%; background: #38bdf8; }',
      '#tr-osd-row { display: flex; flex-direction: row; justify-content: space-between; font-size: 22px; color: #e2e8f0; }',
      '#tr-toast { position: fixed; top: 30px; right: 40px; background: rgba(15, 23, 42, 0.96); border: 3px solid #38bdf8; color: #fff; padding: 14px 24px; border-radius: 12px; font-size: 22px; font-weight: 700; z-index: 1000000; display: none; }'
    ].join('\n');

    var style = document.createElement('style');
    style.id = 'tr-styles';
    style.textContent = css;
    document.head.appendChild(style);
  }

  function keepRootClean() {
    var obs = new MutationObserver(function () {
      var children = document.body ? document.body.children : [];
      for (var i = children.length - 1; i >= 0; i--) {
        var el = children[i];
        if (el.id !== 'tr-root') {
          try { el.parentNode.removeChild(el); } catch (e) {}
        }
      }
    });
    if (document.body) {
      obs.observe(document.body, { childList: true });
      setTimeout(function () { obs.disconnect(); }, 8000);
    }
  }

  function buildUI() {
    try { window.stop(); } catch (e) {}

    document.head.innerHTML = '<meta charset="utf-8"><meta name="viewport" content="width=1920, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"><title>TizenRuTube</title>';
    document.body.innerHTML = '';
    injectStyles();

    var root = document.createElement('div');
    root.id = 'tr-root';
    root.innerHTML = [
      '<div id="tr-sidebar">',
      '  <div id="tr-logo">Tizen<span>RuTube</span></div>',
      '  <div id="tr-nav"></div>',
      '</div>',
      '<div id="tr-main">',
      '  <div id="tr-header">',
      '    <div id="tr-title">Фильмы</div>',
      '    <div id="tr-status">Без рекламы</div>',
      '  </div>',
      '  <div id="tr-search-panel">',
      '    <div id="tr-search-box">Введите запрос...</div>',
      '    <div id="tr-kb"></div>',
      '  </div>',
      '  <div id="tr-grid"></div>',
      '  <div id="tr-footer">',
      '    <span>◀ Меню / Назад</span>',
      '    <span>OK: Смотреть видео</span>',
      '    <span>▲▼◀▶ Навигация</span>',
      '  </div>',
      '</div>',
      '<div id="tr-player-wrap">',
      '  <video id="tr-video" autoplay playsinline></video>',
      '  <div id="tr-osd">',
      '    <div id="tr-osd-title"></div>',
      '    <div id="tr-progress-bg"><div id="tr-progress-fill"></div></div>',
      '    <div id="tr-osd-row">',
      '      <span id="tr-osd-time">0:00 / 0:00</span>',
      '      <span id="tr-osd-hint">OK: Пауза | ◀▶: ±15с | ▲▼: Качество | Назад: Выход</span>',
      '    </div>',
      '  </div>',
      '</div>',
      '<div id="tr-toast"></div>'
    ].join('');

    document.body.appendChild(root);
    keepRootClean();

    var videoEl = document.getElementById('tr-video');
    videoEl.addEventListener('timeupdate', updateOsdProgress);
    videoEl.addEventListener('ended', closePlayer);
    videoEl.addEventListener('error', function () {
      showToast('Ошибка воспроизведения потока');
    });

    renderSidebar();
    renderKeyboard();
    loadCategory('4', 1, true);
  }

  function showToast(msg) {
    var el = document.getElementById('tr-toast');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el.__t);
    el.__t = setTimeout(function () { el.style.display = 'none'; }, 3000);
  }

  function renderSidebar() {
    var nav = document.getElementById('tr-nav');
    if (!nav) return;
    nav.innerHTML = '';
    for (var i = 0; i < CATEGORIES.length; i++) {
      var c = CATEGORIES[i];
      var item = document.createElement('div');
      item.className = 'tr-nav-item' +
        (state.activeCategory === c.id ? ' active' : '') +
        (state.focusZone === 'sidebar' && state.sidebarIndex === i ? ' focused' : '');
      item.innerHTML = '<span class="tr-nav-ico">' + c.icon + '</span><span>' + escHtml(c.name) + '</span>';
      nav.appendChild(item);
      if (state.focusZone === 'sidebar' && state.sidebarIndex === i) {
        item.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function renderKeyboard() {
    var kb = document.getElementById('tr-kb');
    if (!kb) return;
    var layout = state.kbLang === 'RU' ? KB_RU : KB_EN;
    kb.innerHTML = '';
    for (var r = 0; r < layout.length; r++) {
      var rowEl = document.createElement('div');
      rowEl.className = 'tr-kb-row';
      for (var c = 0; c < layout[r].length; c++) {
        var key = layout[r][c];
        var keyEl = document.createElement('div');
        var isWide = key.length > 2;
        keyEl.className = 'tr-kb-key' +
          (isWide ? ' wide' : '') +
          (state.focusZone === 'keyboard' && state.kbRow === r && state.kbCol === c ? ' focused' : '');
        keyEl.textContent = key;
        rowEl.appendChild(keyEl);
      }
      kb.appendChild(rowEl);
    }
    var box = document.getElementById('tr-search-box');
    if (box) {
      box.textContent = state.searchQuery ? state.searchQuery : 'Введите запрос...';
      box.style.color = state.searchQuery ? '#ffffff' : '#64748b';
    }
  }

  function renderGrid() {
    var grid = document.getElementById('tr-grid');
    if (!grid) return;
    grid.innerHTML = '';
    if (!state.videos.length && !state.loading) {
      grid.innerHTML = '<div style="grid-column:1/-1;font-size:24px;color:#94a3b8;padding:20px;">Ничего не найдено</div>';
      return;
    }
    for (var i = 0; i < state.videos.length; i++) {
      var v = state.videos[i];
      var card = document.createElement('div');
      card.className = 'tr-card' + (state.focusZone === 'grid' && state.gridIndex === i ? ' focused' : '');
      var authorName = v.author && v.author.name ? v.author.name : 'RuTube';
      var durText = formatDuration(v.duration);
      var metaLine = durText ? authorName + '  •  ' + durText : authorName;
      var thumb = v.thumbnail_url || '';
      card.innerHTML = [
        '<div class="tr-thumb-wrap">',
        '  <img class="tr-thumb" src="' + escHtml(thumb) + '" alt="">',
        (durText ? '  <div class="tr-dur">' + durText + '</div>' : ''),
        '</div>',
        '<div class="tr-card-body">',
        '  <div class="tr-card-title">' + escHtml(v.title || 'Без названия') + '</div>',
        '  <div class="tr-card-meta">' + escHtml(metaLine) + '</div>',
        '</div>'
      ].join('');
      grid.appendChild(card);
      if (state.focusZone === 'grid' && state.gridIndex === i) {
        card.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function setStatus(text) {
    var el = document.getElementById('tr-status');
    if (el) el.textContent = text;
  }

  function loadCategory(catId, page, reset) {
    state.activeCategory = catId;
    var catObj = CATEGORIES.filter(function (c) { return c.id === catId; })[0];
    var titleEl = document.getElementById('tr-title');
    if (titleEl) titleEl.textContent = catObj ? catObj.name : 'RuTube';

    var sp = document.getElementById('tr-search-panel');
    if (sp) {
      if (catId === 'search') sp.classList.add('visible');
      else sp.classList.remove('visible');
    }

    if (catId === 'history') {
      state.videos = state.history.slice();
      state.hasNext = false;
      state.gridIndex = 0;
      setStatus('Просмотрено: ' + state.videos.length);
      renderSidebar();
      renderGrid();
      return;
    }

    if (catId === 'search' && !state.searchQuery.trim()) {
      state.videos = [];
      state.hasNext = false;
      setStatus('Введите запрос на клавиатуре');
      renderSidebar();
      renderGrid();
      return;
    }

    if (state.loading) return;
    state.loading = true;
    setStatus('Загрузка...');

    var url = catId === 'search'
      ? 'https://rutube.ru/api/search/video/?query=' + encodeURIComponent(state.searchQuery.trim()) + '&page=' + page + '&limit=24'
      : 'https://rutube.ru/api/video/category/' + catId + '/?page=' + page + '&limit=24';

    fetch(url, { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        state.loading = false;
        var items = (data && data.results) ? data.results : [];
        if (reset) {
          state.videos = items;
          state.gridIndex = 0;
          state.page = 1;
        } else {
          state.videos = state.videos.concat(items);
          state.page = page;
        }
        state.hasNext = Boolean(data && data.has_next);
        setStatus('Видео: ' + state.videos.length + ' • Без рекламы');
        renderSidebar();
        renderGrid();
      })
      .catch(function () {
        state.loading = false;
        setStatus('Ошибка загрузки');
        showToast('Не удалось загрузить список видео');
      });
  }

  function playVideo(video) {
    if (!video || !video.id) return;
    state.currentVideo = video;
    saveHistory(video);
    showToast('Загрузка потока...');

    fetch('https://rutube.ru/api/play/options/' + video.id + '/?no_404=true&referer=https://rutube.ru', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var m3u8 = data && data.video_balancer && data.video_balancer.m3u8;
        if (!m3u8) {
          showToast('Видео недоступно или требует подписки');
          return;
        }
        openPlayer(video.title || '', m3u8);
      })
      .catch(function () {
        showToast('Ошибка получения видеопотока');
      });
  }

  function openPlayer(title, m3u8Url) {
    state.focusZone = 'player';
    state.qualityList = [];
    state.currentLevel = -1;

    var wrap = document.getElementById('tr-player-wrap');
    var videoEl = document.getElementById('tr-video');
    document.getElementById('tr-osd-title').textContent = title;
    wrap.classList.add('visible');
    showOsd();

    loadHlsScript(function () {
      if (state.hls) {
        try { state.hls.destroy(); } catch (e) {}
        state.hls = null;
      }
      if (window.Hls && window.Hls.isSupported()) {
        var hls = new window.Hls({ maxBufferLength: 30, maxMaxBufferLength: 60 });
        hls.loadSource(m3u8Url);
        hls.attachMedia(videoEl);
        hls.on(window.Hls.Events.MANIFEST_PARSED, function (ev, data) {
          state.qualityList = (data && data.levels) ? data.levels : [];
          videoEl.play();
        });
        hls.on(window.Hls.Events.ERROR, function (ev, data) {
          if (data && data.fatal) {
            if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
            else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
          }
        });
        state.hls = hls;
      } else {
        videoEl.src = m3u8Url;
        videoEl.play();
      }
    });
  }

  function closePlayer() {
    var videoEl = document.getElementById('tr-video');
    try { videoEl.pause(); } catch (e) {}
    videoEl.removeAttribute('src');
    if (state.hls) {
      try { state.hls.destroy(); } catch (e) {}
      state.hls = null;
    }
    document.getElementById('tr-player-wrap').classList.remove('visible');
    state.focusZone = 'grid';
    renderGrid();
  }

  function showOsd() {
    var osd = document.getElementById('tr-osd');
    osd.classList.add('visible');
    clearTimeout(state.osdTimer);
    state.osdTimer = setTimeout(function () {
      osd.classList.remove('visible');
    }, 4000);
  }

  function updateOsdProgress() {
    var v = document.getElementById('tr-video');
    var fill = document.getElementById('tr-progress-fill');
    var timeEl = document.getElementById('tr-osd-time');
    if (!v || !v.duration || isNaN(v.duration)) return;
    var pct = Math.min(100, Math.max(0, (v.currentTime / v.duration) * 100));
    fill.style.width = pct + '%';
    var qText = state.currentLevel === -1
      ? 'Авто'
      : (state.qualityList[state.currentLevel] ? state.qualityList[state.currentLevel].height + 'p' : 'Авто');
    timeEl.textContent = formatDuration(v.currentTime) + ' / ' + formatDuration(v.duration) + '  |  Качество: ' + qText;
  }

  function cycleQuality(dir) {
    if (!state.hls || !state.qualityList.length) {
      showToast('Качество: Авто');
      return;
    }
    var next = state.currentLevel + dir;
    if (next < -1) next = state.qualityList.length - 1;
    if (next >= state.qualityList.length) next = -1;
    state.currentLevel = next;
    state.hls.currentLevel = next;
    var label = next === -1 ? 'Авто' : state.qualityList[next].height + 'p';
    showToast('Качество: ' + label);
    updateOsdProgress();
    showOsd();
  }

  function handlePlayerKey(code) {
    var v = document.getElementById('tr-video');
    if (code === 10009 || code === 27 || code === 8 || code === 413) {
      closePlayer();
      return;
    }
    if (code === 13 || code === 10252 || code === 415 || code === 19 || code === 32) {
      if (v.paused) v.play();
      else v.pause();
      showOsd();
      return;
    }
    if (code === 37 || code === 412) {
      v.currentTime = Math.max(0, v.currentTime - 15);
      showOsd();
      return;
    }
    if (code === 39 || code === 417) {
      v.currentTime = Math.min(v.duration || 999999, v.currentTime + 15);
      showOsd();
      return;
    }
    if (code === 38) {
      cycleQuality(1);
      return;
    }
    if (code === 40) {
      cycleQuality(-1);
      return;
    }
    showOsd();
  }

  function handleKeyboardKey(code) {
    var layout = state.kbLang === 'RU' ? KB_RU : KB_EN;
    if (code === 10009 || code === 27 || code === 8) {
      state.focusZone = 'sidebar';
      renderSidebar();
      renderKeyboard();
      return;
    }
    if (code === 38) {
      if (state.kbRow > 0) {
        state.kbRow--;
        state.kbCol = Math.min(state.kbCol, layout[state.kbRow].length - 1);
      }
    } else if (code === 40) {
      if (state.kbRow < layout.length - 1) {
        state.kbRow++;
        state.kbCol = Math.min(state.kbCol, layout[state.kbRow].length - 1);
      } else if (state.videos.length > 0) {
        state.focusZone = 'grid';
      }
    } else if (code === 37) {
      if (state.kbCol > 0) state.kbCol--;
      else state.focusZone = 'sidebar';
    } else if (code === 39) {
      if (state.kbCol < layout[state.kbRow].length - 1) state.kbCol++;
    } else if (code === 13) {
      var key = layout[state.kbRow][state.kbCol];
      if (key === '⌫') {
        state.searchQuery = state.searchQuery.slice(0, -1);
      } else if (key === 'ПРОБЕЛ') {
        state.searchQuery += ' ';
      } else if (key === 'ОЧИСТИТЬ') {
        state.searchQuery = '';
      } else if (key === 'EN' || key === 'RU') {
        state.kbLang = key;
        state.kbCol = 0;
      } else if (key === 'ИСКАТЬ') {
        loadCategory('search', 1, true);
        state.focusZone = 'grid';
      } else {
        state.searchQuery += key;
      }
    }
    renderSidebar();
    renderKeyboard();
    renderGrid();
  }

  function exitApp() {
    try {
      if (window.tizen && window.tizen.application) {
        window.tizen.application.getCurrentApplication().exit();
        return;
      }
    } catch (e) {}
    try { window.close(); } catch (e) {}
    try { window.history.back(); } catch (e) {}
  }

  function handleSidebarKey(code) {
    if (code === 10009 || code === 27 || code === 8) {
      exitApp();
      return;
    }
    if (code === 38) {
      if (state.sidebarIndex > 0) state.sidebarIndex--;
    } else if (code === 40) {
      if (state.sidebarIndex < CATEGORIES.length - 1) state.sidebarIndex++;
    } else if (code === 39) {
      if (state.activeCategory === 'search') state.focusZone = 'keyboard';
      else if (state.videos.length > 0) state.focusZone = 'grid';
    } else if (code === 13) {
      var cat = CATEGORIES[state.sidebarIndex];
      if (cat.id === 'exit') {
        exitApp();
        return;
      }
      loadCategory(cat.id, 1, true);
      if (cat.id === 'search') state.focusZone = 'keyboard';
      else if (state.videos.length > 0) state.focusZone = 'grid';
    }
    renderSidebar();
    renderKeyboard();
    renderGrid();
  }

  function handleGridKey(code) {
    var cols = 3;
    if (code === 10009 || code === 27 || code === 8) {
      state.focusZone = 'sidebar';
      renderSidebar();
      renderGrid();
      return;
    }
    if (code === 37) {
      if (state.gridIndex % cols === 0) {
        state.focusZone = 'sidebar';
      } else {
        state.gridIndex--;
      }
    } else if (code === 39) {
      if (state.gridIndex + 1 < state.videos.length) state.gridIndex++;
    } else if (code === 38) {
      if (state.gridIndex - cols >= 0) {
        state.gridIndex -= cols;
      } else if (state.activeCategory === 'search') {
        state.focusZone = 'keyboard';
      }
    } else if (code === 40) {
      if (state.gridIndex + cols < state.videos.length) {
        state.gridIndex += cols;
        if (state.hasNext && state.gridIndex >= state.videos.length - 6) {
          loadCategory(state.activeCategory, state.page + 1, false);
        }
      } else if (state.hasNext) {
        loadCategory(state.activeCategory, state.page + 1, false);
      }
    } else if (code === 13) {
      playVideo(state.videos[state.gridIndex]);
      return;
    }
    renderSidebar();
    renderKeyboard();
    renderGrid();
  }

  document.addEventListener('keydown', function (e) {
    var code = e.keyCode;
    var isBack = (code === 10009 || code === 27 || code === 8);
    if (code === 37 || code === 38 || code === 39 || code === 40 || code === 13) {
      e.preventDefault();
    } else if (isBack && state.focusZone !== 'sidebar') {
      e.preventDefault();
    }
    if (state.focusZone === 'player') handlePlayerKey(code);
    else if (state.focusZone === 'keyboard') handleKeyboardKey(code);
    else if (state.focusZone === 'sidebar') handleSidebarKey(code);
    else if (state.focusZone === 'grid') handleGridKey(code);
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildUI);
  } else {
    buildUI();
  }
})();
