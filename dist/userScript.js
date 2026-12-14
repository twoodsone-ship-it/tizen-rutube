(function () {
  'use strict';

  // Бесплатный ключ с themoviedb.org: постеры, описания и рейтинг (можно оставить пустым)
  var TMDB_KEY = 'e4921397c601ba9c4cbc34e70e4e9d76';

  if (window !== window.top) return;
  if (window.__TIZEN_RUTUBE_LOADED__) return;
  window.__TIZEN_RUTUBE_LOADED__ = true;

  var CATEGORIES = [
    { id: 'top', name: 'В топе', icon: '🔥', url: 'https://rutube.ru/api/tags/video/6716/?sort=tagged_d&show_hidden_videos=False' },
    { id: 'cinema', name: 'Кинотеатр', icon: '🍿', url: null },
    { id: 'search', name: 'Поиск', icon: '🔍', url: null },
    { id: 'history', name: 'История', icon: '🕒', url: null },
    { id: 'favorites', name: 'Избранное', icon: '⭐', url: null },
    { id: 'subs', name: 'Подписки', icon: '📌', url: null },
    { id: 'live', name: 'Прямой эфир (ТВ)', icon: '📡', url: 'https://rutube.ru/api/tags/video/5979/?sort=tagged_d&show_hidden_videos=False' },
    { id: 'movies', name: 'Фильмы', icon: '🎬', url: 'https://rutube.ru/api/tags/video/7487/?sort=tagged_d&show_hidden_videos=False' },
    { id: 'serials', name: 'Сериалы', icon: '🎞️', url: 'https://rutube.ru/api/video/category/5/?show_hidden_videos=False' },
    { id: 'anime', name: 'Аниме', icon: '⛩️', url: 'https://rutube.ru/api/v2/video/recommendation/main/top_anime?type=tag&show_hidden_videos=False', useOffset: true },
    { id: 'cartoons', name: 'Мультфильмы', icon: '🧸', url: 'https://rutube.ru/api/tags/video/1365296/?sort=tagged_d&show_hidden_videos=False' },
    { id: 'kids', name: 'Детям', icon: '🎈', url: 'https://rutube.ru/api/tags/video/7397/?show_hidden_videos=False' },
    { id: 'tvshows', name: 'Телешоу', icon: '📺', url: 'https://rutube.ru/api/tags/video/6051/?show_hidden_videos=False' },
    { id: 'humor', name: 'Юмор', icon: '😂', url: 'https://rutube.ru/api/video/category/19/?show_hidden_videos=False' },
    { id: 'music', name: 'Музыка', icon: '🎵', url: 'https://rutube.ru/api/tags/video/84/?show_hidden_videos=False' },
    { id: 'sport', name: 'Спорт', icon: '⚽', url: 'https://rutube.ru/api/tags/video/6148/?show_hidden_videos=False' },
    { id: 'news', name: 'Новости', icon: '📰', url: 'https://rutube.ru/api/tags/video/6740/?show_hidden_videos=False' },
    { id: 'games', name: 'Видеоигры', icon: '🎮', url: 'https://rutube.ru/api/tags/video/6043/?show_hidden_videos=False' },
    { id: 'exit', name: 'Выход', icon: '🚪', url: null }
  ];

  var QUICK_CHIPS = [
    'Аниме',
    'Маша и Медведь',
    'Три кота',
    'Сериалы',
    'Комедии'
  ];

  var KB_RU = [
    ['1','2','3','4','5','6','7','8','9','0','⌫'],
    ['а','б','в','г','д','е','ё','ж','з','и','й'],
    ['к','л','м','н','о','п','р','с','т','у','ф'],
    ['х','ц','ч','ш','щ','ъ','ы','ь','э','ю','я'],
    ['EN','ПРОБЕЛ','сезон','серия','ОЧИСТИТЬ','ИСКАТЬ']
  ];

  var KB_EN = [
    ['1','2','3','4','5','6','7','8','9','0','⌫'],
    ['q','w','e','r','t','y','u','i','o','p','-'],
    ['a','s','d','f','g','h','j','k','l',':','.'],
    ['z','x','c','v','b','n','m','!','?','/','_'],
    ['RU','ПРОБЕЛ','сезон','серия','ОЧИСТИТЬ','ИСКАТЬ']
  ];

  var SPEEDS = [1, 1.25, 1.5, 2];

  var EXIT_OPTIONS = [
    { id: 'tizenbrew', label: 'В меню TizenBrew' },
    { id: 'close', label: 'Закрыть приложение' },
    { id: 'cancel', label: 'Отмена' }
  ];

  var state = {
    focusZone: 'grid', // 'sidebar' | 'seasonBar' | 'grid' | 'keyboard' | 'player' | 'epDrawer' | 'cardMenu' | 'exitModal'
    prevFocusZone: 'sidebar',
    sidebarIndex: 0,
    activeCategory: 'top',
    channelId: null,
    channelName: '',
    seriesTitle: '',
    availableSeasons: [],
    activeSeason: null,
    seasonBarIndex: 0,
    episodeRanges: [],
    activeRangeStart: 1,
    rangeBarIndex: 0,
    loadingMoreSeries: false,
    gridIndex: 0,
    videos: [],
    page: 1,
    hasNext: false,
    loading: false,
    searchQuery: '',
    kbLang: 'RU',
    kbRow: 0, // 0 = quick/autocomplete chips, 1..5 = KB rows
    kbCol: 0,
    kbCollapsed: false,
    dynamicChips: QUICK_CHIPS.slice(),
    recentSearches: [],
    acTimer: null,
    hls: null,
    currentVideo: null,
    currentIsLive: false,
    osdTimer: null,
    osdFocused: false,
    osdBtnIndex: 0,
    osdActions: [],
    episodes: [],
    currentEpIndex: -1,
    epDrawerIndex: 0,
    seriesCache: {},
    authorPlaylistsCache: {},
    qualityList: [],
    currentLevel: -1,
    prefQuality: 0,
    speedIndex: 0,
    sleepMinutes: 0,
    sleepTimer: null,
    seekStepTs: 0,
    seekAccelCount: 0,
    lastPosSaveTs: 0,
    lastBackTs: 0,
    okHoldTimer: null,
    okHoldArmed: false,
    okHoldTriggered: false,
    cardMenuIndex: 0,
    cardMenuOptions: [],
    cardMenuVideo: null,
    exitModalIndex: 0,
    history: [],
    favorites: [],
    subs: [],
    positions: {},
    clockTimer: null
  };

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

  function loadStorage() {
    try {
      var h = localStorage.getItem('tizen_rutube_history');
      if (h) state.history = JSON.parse(h) || [];
    } catch (e) {}
    try {
      var p = localStorage.getItem('tizen_rutube_positions');
      if (p) state.positions = JSON.parse(p) || {};
    } catch (e2) {}
    try {
      var f = localStorage.getItem('tizen_rutube_favorites');
      if (f) state.favorites = JSON.parse(f) || [];
    } catch (e3) {}
    try {
      var s = localStorage.getItem('tizen_rutube_subs');
      if (s) state.subs = JSON.parse(s) || [];
    } catch (e4) {}
    try {
      var q = localStorage.getItem('tizen_rutube_searches');
      if (q) state.recentSearches = JSON.parse(q) || [];
    } catch (e5) {}
    try {
      var pq = localStorage.getItem('tizen_rutube_pref_quality');
      if (pq) state.prefQuality = parseInt(pq, 10) || 0;
    } catch (e6) {}
  }

  function isFavorite(videoId) {
    if (!videoId) return false;
    for (var i = 0; i < state.favorites.length; i++) {
      if (state.favorites[i] && state.favorites[i].id === videoId) return true;
    }
    return false;
  }

  function isSeriesFavorite(video) {
    if (!video) return false;
    if (isFavorite(video.id)) return true;
    var info = typeof parseSeriesInfo === 'function' ? parseSeriesInfo(video.title) : null;
    if (!info || !info.isSeries || !info.normBase) return false;
    for (var i = 0; i < state.favorites.length; i++) {
      var fav = state.favorites[i];
      if (!fav) continue;
      if (video.tv_show && fav.tv_show && video.tv_show.id && video.tv_show.id === fav.tv_show.id) return true;
      var favInfo = parseSeriesInfo(fav.title);
      if (favInfo.isSeries && favInfo.normBase && favInfo.normBase === info.normBase) return true;
    }
    return false;
  }

  function syncSeriesProgressInFavorites(video) {
    if (!video || !state.favorites.length) return;
    var info = typeof parseSeriesInfo === 'function' ? parseSeriesInfo(video.title) : null;
    var changed = false;
    var nextFavs = [];
    for (var i = 0; i < state.favorites.length; i++) {
      var fav = state.favorites[i];
      if (!fav) continue;
      var sameId = fav.id === video.id;
      var sameTvShow = Boolean(video.tv_show && fav.tv_show && video.tv_show.id && video.tv_show.id === fav.tv_show.id);
      var sameSeries = false;
      if (info && info.isSeries && info.normBase) {
        var favInfo = parseSeriesInfo(fav.title);
        if (favInfo.isSeries && favInfo.normBase === info.normBase) sameSeries = true;
      }
      if (sameId || sameTvShow || sameSeries) {
        nextFavs.push(serializeVideo(video));
        changed = true;
      } else {
        nextFavs.push(fav);
      }
    }
    if (changed) {
      state.favorites = nextFavs;
      try { localStorage.setItem('tizen_rutube_favorites', JSON.stringify(nextFavs)); } catch (e) {}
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
          if (fi.isSeries && fi.normBase === info.normBase) continue;
        }
        next.push(fav);
      }
      state.favorites = next;
      try { localStorage.setItem('tizen_rutube_favorites', JSON.stringify(next)); } catch (e) {}
      return false;
    }
    next = [serializeVideo(video)].concat(state.favorites.slice(0, 59));
    state.favorites = next;
    try { localStorage.setItem('tizen_rutube_favorites', JSON.stringify(next)); } catch (e2) {}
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
      try { localStorage.setItem('tizen_rutube_subs', JSON.stringify(state.subs)); } catch (e) {}
      return false;
    }
    var item = {
      id: author.id,
      name: author.name || 'Канал #' + author.id,
      avatar_url: author.avatar_url || ''
    };
    state.subs = [item].concat(state.subs.filter(function (s) { return s && s.id !== author.id; }));
    if (state.subs.length > 50) state.subs = state.subs.slice(0, 50);
    try { localStorage.setItem('tizen_rutube_subs', JSON.stringify(state.subs)); } catch (e2) {}
    return true;
  }

  function removeFromHistory(videoId) {
    if (!videoId) return;
    state.history = state.history.filter(function (v) { return v && v.id !== videoId; });
    try { localStorage.setItem('tizen_rutube_history', JSON.stringify(state.history)); } catch (e) {}
  }

  function saveRecentSearch(q) {
    var clean = String(q || '').replace(/^\s+|\s+$/g, '');
    if (!clean) return;
    var list = state.recentSearches.filter(function (x) {
      return String(x).toLowerCase() !== clean.toLowerCase();
    });
    list.unshift(clean);
    if (list.length > 10) list = list.slice(0, 10);
    state.recentSearches = list;
    try { localStorage.setItem('tizen_rutube_searches', JSON.stringify(list)); } catch (e) {}
  }

  function savePrefQuality(height) {
    state.prefQuality = height ? parseInt(height, 10) || 0 : 0;
    try { localStorage.setItem('tizen_rutube_pref_quality', String(state.prefQuality)); } catch (e) {}
  }

  function saveHistory(video) {
    try {
      var list = state.history.filter(function (v) { return v.id !== video.id; });
      list.unshift(serializeVideo(video));
      if (list.length > 60) list = list.slice(0, 60);
      state.history = list;
      localStorage.setItem('tizen_rutube_history', JSON.stringify(list));
      syncSeriesProgressInFavorites(video);
    } catch (e) {}
  }

  function getSavedPosition(videoId) {
    if (!videoId || !state.positions) return null;
    return state.positions[videoId] || null;
  }

  function setSavedPosition(videoId, pos, dur) {
    if (!videoId || !dur || isNaN(dur) || dur < 60) return;
    try {
      if (pos > dur - 20 || pos < 5) {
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
          return (state.positions[a].ts || 0) - (state.positions[b].ts || 0);
        });
        while (keys.length > 100) {
          var oldest = keys.shift();
          delete state.positions[oldest];
        }
      }
      localStorage.setItem('tizen_rutube_positions', JSON.stringify(state.positions));
    } catch (e) {}
  }

  function applyRootScale() {
    var w = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 1920;
    if (w < 640) w = 1920;
    var rootPx = w / 120;
    try {
      document.documentElement.style.setProperty('font-size', rootPx + 'px', 'important');
    } catch (e) {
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
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildPageUrl(baseUrl, page, useOffset) {
    var sep = baseUrl.indexOf('?') !== -1 ? '&' : '?';
    if (useOffset) {
      var offset = (page - 1) * 24;
      return baseUrl + sep + 'limit=24&offset=' + offset;
    }
    return baseUrl + sep + 'page=' + page + '&limit=24';
  }

  function findCategory(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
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

  function loadHlsScript(cb) {
    if (window.Hls) return cb();
    var existing = document.getElementById('tr-hls-script');
    if (existing) {
      existing.addEventListener('load', cb);
      existing.addEventListener('error', cb);
      return;
    }
    var s = document.createElement('script');
    s.id = 'tr-hls-script';
    s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.4.12/dist/hls.min.js';
    s.onload = cb;
    s.onerror = cb;
    document.head.appendChild(s);
  }

  function injectStyles() {
    var css = [
      '* { box-sizing: border-box; margin: 0; padding: 0; }',
      'html, body { width: 100%; height: 100%; background: #090d16 !important; color: #f8fafc !important; font-family: Arial, Helvetica, sans-serif !important; overflow: hidden !important; }',
      '#tr-root { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100%; height: 100%; z-index: 999990; display: flex; flex-direction: row; background: #090d16; }',
      '#tr-sidebar { width: 19.5rem; min-width: 19.5rem; height: 100%; background: #101624; border-right: 0.125rem solid #1e293b; display: flex; flex-direction: column; padding: 1.4rem 1rem; flex-shrink: 0; overflow: hidden; }',
      '#tr-brand { display: flex; flex-direction: row; align-items: center; justify-content: space-between; padding: 0.2rem 0.75rem 1.1rem; flex-shrink: 0; }',
      '#tr-logo { font-size: 1.85rem; font-weight: 800; color: #38bdf8; letter-spacing: 0.02rem; }',
      '#tr-logo span { color: #ffffff; }',
      '#tr-clock { font-size: 1.15rem; font-weight: 700; color: #94a3b8; }',
      '#tr-nav { display: flex; flex-direction: column; flex: 1; overflow-y: auto; padding-right: 0.25rem; }',
      '.tr-nav-item { display: flex; flex-direction: row; align-items: center; padding: 0.72rem 0.95rem; margin-bottom: 0.35rem; border-radius: 0.7rem; font-size: 1.3rem; color: #cbd5e1; border: 0.2rem solid transparent; flex-shrink: 0; }',
      '.tr-nav-ico { margin-right: 0.8rem; font-size: 1.35rem; width: 1.9rem; text-align: center; flex-shrink: 0; }',
      '.tr-nav-item.active { background: #1e293b; color: #ffffff; font-weight: 700; }',
      '.tr-nav-item.focused { border-color: #38bdf8; background: #0284c7; color: #ffffff; font-weight: 800; }',
      '#tr-main { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; padding: 1.4rem 2rem 0.9rem; overflow: hidden; }',
      '#tr-header { display: flex; flex-direction: row; align-items: center; justify-content: space-between; margin-bottom: 0.85rem; flex-shrink: 0; }',
      '#tr-title { font-size: 2.1rem; font-weight: 800; color: #ffffff; }',
      '#tr-status { font-size: 1.2rem; color: #94a3b8; font-weight: 600; }',
      '#tr-info-bar { background: #111827; border: 0.125rem solid #1f2937; border-left: 0.35rem solid #38bdf8; border-radius: 0.75rem; padding: 0.8rem 1.15rem; margin-bottom: 0.95rem; flex-shrink: 0; min-height: 5.2rem; display: flex; flex-direction: column; justify-content: center; }',
      '#tr-info-bar.hidden { display: none; }',
      '#tr-info-title { font-size: 1.45rem; font-weight: 800; color: #ffffff; line-height: 1.28; margin-bottom: 0.35rem; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }',
      '#tr-info-meta { font-size: 1.1rem; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '#tr-search-panel { display: none; flex-direction: column; margin-bottom: 0.95rem; background: #101624; padding: 0.9rem 1.05rem; border-radius: 0.85rem; border: 0.125rem solid #1e293b; flex-shrink: 0; }',
      '#tr-search-panel.visible { display: flex; }',
      '#tr-search-top { display: flex; flex-direction: row; align-items: center; justify-content: space-between; }',
      '#tr-search-box { flex: 1; font-size: 1.5rem; padding: 0.6rem 1rem; background: #090d16; border: 0.125rem solid #334155; border-radius: 0.6rem; color: #ffffff; min-height: 3.1rem; }',
      '#tr-kb-toggle-hint { font-size: 1.05rem; color: #38bdf8; margin-left: 1rem; font-weight: 700; display: none; flex-shrink: 0; }',
      '#tr-kb-wrap { margin-top: 0.75rem; display: flex; flex-direction: column; }',
      '#tr-kb-wrap.collapsed { display: none; }',
      '.tr-chips-row { display: flex; flex-direction: row; margin-bottom: 0.55rem; }',
      '.tr-chip { flex: 1; text-align: center; padding: 0.55rem 0.4rem; margin-right: 0.5rem; background: #172033; border-radius: 0.55rem; font-size: 1.12rem; color: #e2e8f0; border: 0.18rem solid #26334d; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.tr-chip:last-child { margin-right: 0; }',
      '.tr-chip.focused { border-color: #ffffff; background: #0284c7; color: #ffffff; font-weight: 800; }',
      '.tr-kb-row { display: flex; flex-direction: row; margin-bottom: 0.45rem; }',
      '.tr-kb-row:last-child { margin-bottom: 0; }',
      '.tr-kb-key { flex: 1; text-align: center; padding: 0.58rem 0.25rem; margin-right: 0.45rem; background: #1e293b; border-radius: 0.5rem; font-size: 1.3rem; color: #f8fafc; border: 0.18rem solid transparent; }',
      '.tr-kb-key.num { background: #24324a; border-color: #334155; color: #38bdf8; font-weight: 800; }',
      '.tr-kb-key:last-child { margin-right: 0; }',
      '.tr-kb-key.wide { flex: 2.1; }',
      '.tr-kb-key.med { flex: 1.45; }',
      '.tr-kb-key.focused { border-color: #ffffff; background: #0284c7; color: #ffffff; font-weight: 800; }',
      '#tr-season-bar { display: none; flex-direction: row; flex-wrap: wrap; align-items: center; margin-bottom: 0.7rem; flex-shrink: 0; }',
      '#tr-season-bar.visible { display: flex; }',
      '.tr-season-pill { padding: 0.45rem 1.05rem; margin-right: 0.55rem; margin-bottom: 0.3rem; background: #151e30; border: 0.18rem solid #26334d; border-radius: 0.55rem; font-size: 1.15rem; font-weight: 700; color: #cbd5e1; white-space: nowrap; }',
      '.tr-season-pill.active { border-color: #22c55e; background: #142a25; color: #4ade80; }',
      '.tr-season-pill.focused { border-color: #ffffff; background: #0284c7; color: #ffffff; font-weight: 800; }',
      '#tr-range-bar { display: none; flex-direction: row; flex-wrap: wrap; align-items: center; margin-bottom: 0.7rem; flex-shrink: 0; }',
      '#tr-range-bar.visible { display: flex; }',
      '.tr-range-pill { padding: 0.36rem 0.85rem; margin-right: 0.45rem; margin-bottom: 0.28rem; background: #151e30; border: 0.16rem solid #26334d; border-radius: 0.5rem; font-size: 1.05rem; font-weight: 700; color: #94a3b8; white-space: nowrap; }',
      '.tr-range-pill.active { border-color: #38bdf8; background: #17253d; color: #38bdf8; }',
      '.tr-range-pill.focused { border-color: #ffffff; background: #0284c7; color: #ffffff; font-weight: 800; }',
      '#tr-grid { flex: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: 24.6rem; grid-gap: 1.35rem; overflow-y: auto; padding: 0.35rem 0.45rem 2rem; }',
      '.tr-card { background: #131b2b; border-radius: 0.85rem; overflow: hidden; border: 0.25rem solid #1e293b; display: block; height: 24.6rem; }',
      '.tr-card.focused { border-color: #38bdf8; background: #1e293b; box-shadow: 0 0 0 0.2rem rgba(56, 189, 248, 0.35); }',
      '.tr-thumb-wrap { position: relative; width: 100%; height: 17.1rem; background: #0a0f1d; overflow: hidden; }',
      '.tr-thumb { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; display: block; }',
      '.tr-dur { position: absolute; right: 0.6rem; bottom: 0.6rem; background: rgba(0, 0, 0, 0.92); color: #ffffff; padding: 0.22rem 0.6rem; border-radius: 0.38rem; font-size: 1.12rem; font-weight: 800; border: 1px solid rgba(255,255,255,0.28); }',
      '.tr-dur.live { background: #dc2626; border-color: rgba(255,255,255,0.45); }',
      '.tr-card-prog { position: absolute; left: 0; bottom: 0; height: 0.3rem; background: #38bdf8; z-index: 2; }',
      '.tr-card-body { height: 7rem; padding: 0.85rem 1rem 0.9rem; display: flex; flex-direction: column; justify-content: space-between; background: #131b2b; }',
      '.tr-card.focused .tr-card-body { background: #1e293b; }',
      '.tr-card-title { font-size: 1.22rem; line-height: 1.32; font-weight: 700; color: #ffffff; height: 3.25rem; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin-bottom: 0.35rem; }',
      '.tr-card-meta { display: flex; flex-direction: row; justify-content: space-between; align-items: center; font-size: 1rem; color: #cbd5e1; }',
      '.tr-card-author { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-right: 0.6rem; }',
      '.tr-card-stat { white-space: nowrap; color: #94a3b8; flex-shrink: 0; }',
      '.tr-ch-thumb-box { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; background: linear-gradient(135deg, #0f172a, #1e293b); }',
      '.tr-ch-avatar { width: 6.8rem; height: 6.8rem; border-radius: 50%; object-fit: cover; border: 0.22rem solid #38bdf8; margin-bottom: 0.65rem; background: #090d16; }',
      '.tr-ch-initial { width: 6.8rem; height: 6.8rem; border-radius: 50%; border: 0.22rem solid #38bdf8; background: #0284c7; color: #ffffff; font-size: 2.7rem; font-weight: 800; display: flex; align-items: center; justify-content: center; margin-bottom: 0.65rem; }',
      '.tr-ch-badge { font-size: 1rem; color: #38bdf8; font-weight: 800; letter-spacing: 0.06rem; }',
      '#tr-footer { padding-top: 0.6rem; border-top: 0.08rem solid #1e293b; font-size: 1.05rem; color: #94a3b8; display: flex; flex-direction: row; justify-content: space-between; flex-shrink: 0; }',
      '#tr-footer span { margin-right: 0.8rem; }',
      '#tr-footer span:last-child { margin-right: 0; }',
      '#tr-player-wrap { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100%; height: 100%; background: #000000; z-index: 999999; display: none; }',
      '#tr-player-wrap.visible { display: block; }',
      '#tr-video { width: 100%; height: 100%; background: #000000; display: block; }',
      '#tr-spinner { position: absolute; top: 50%; left: 50%; width: 5.5rem; height: 5.5rem; margin-top: -2.75rem; margin-left: -2.75rem; border: 0.45rem solid rgba(255,255,255,0.22); border-top-color: #38bdf8; border-radius: 50%; animation: trSpin 0.9s linear infinite; display: none; z-index: 5; }',
      '#tr-spinner.visible { display: block; }',
      '@keyframes trSpin { to { transform: rotate(360deg); } }',
      '#tr-osd { position: absolute; left: 0; right: 0; bottom: 0; padding: 2.2rem 3rem 1.8rem; background: linear-gradient(transparent, rgba(0,0,0,0.94)); color: #ffffff; opacity: 0; transition: opacity 0.2s; z-index: 10; }',
      '#tr-osd.visible { opacity: 1; }',
      '#tr-osd-title { font-size: 1.9rem; font-weight: 800; margin-bottom: 1rem; color: #ffffff; }',
      '#tr-progress-bg { width: 100%; height: 0.65rem; background: rgba(255,255,255,0.25); border-radius: 0.35rem; overflow: hidden; margin-bottom: 0.9rem; }',
      '#tr-progress-fill { height: 100%; width: 0%; background: #38bdf8; }',
      '#tr-osd-row { display: flex; flex-direction: row; justify-content: space-between; align-items: center; font-size: 1.35rem; color: #e2e8f0; margin-bottom: 0.9rem; }',
      '#tr-osd-actions { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; }',
      '.tr-osd-btn { padding: 0.58rem 0.9rem; margin-right: 0.55rem; margin-bottom: 0.4rem; background: rgba(30, 41, 59, 0.9); border: 0.18rem solid #334155; border-radius: 0.6rem; font-size: 1.1rem; color: #e2e8f0; font-weight: 700; white-space: nowrap; }',
      '.tr-osd-btn:last-child { margin-right: 0; }',
      '.tr-osd-btn.focused { border-color: #ffffff; background: #0284c7; color: #ffffff; }',
      '#tr-ep-drawer { position: fixed; top: 0; right: 0; bottom: 0; width: 34rem; background: rgba(11, 15, 25, 0.96); border-left: 0.2rem solid #38bdf8; z-index: 20; display: none; flex-direction: column; padding: 1.6rem 1.4rem; }',
      '#tr-ep-drawer.visible { display: flex; }',
      '#tr-ep-header { padding-bottom: 0.9rem; border-bottom: 0.1rem solid #1e293b; margin-bottom: 0.9rem; flex-shrink: 0; }',
      '#tr-ep-heading { font-size: 1.8rem; font-weight: 800; color: #ffffff; margin-bottom: 0.25rem; }',
      '#tr-ep-sub { font-size: 1.15rem; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '#tr-ep-seasons { display: none; flex-direction: row; flex-wrap: wrap; margin-top: 0.7rem; }',
      '#tr-ep-seasons.visible { display: flex; }',
      '.tr-ep-sp { padding: 0.35rem 0.75rem; margin-right: 0.45rem; margin-bottom: 0.3rem; background: #151e30; border: 0.16rem solid #26334d; border-radius: 0.45rem; font-size: 1.02rem; font-weight: 700; color: #94a3b8; }',
      '.tr-ep-sp.active { border-color: #ffffff; background: #0284c7; color: #ffffff; }',
      '#tr-ep-hint { font-size: 0.95rem; color: #64748b; margin-top: 0.35rem; }',
      '#tr-ep-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; padding-right: 0.25rem; }',
      '.tr-ep-item { padding: 0.85rem 1rem; margin-bottom: 0.55rem; background: #151e30; border: 0.18rem solid transparent; border-radius: 0.7rem; display: flex; flex-direction: column; flex-shrink: 0; }',
      '.tr-ep-item.active { border-color: #22c55e; background: #142a25; }',
      '.tr-ep-item.focused { border-color: #ffffff; background: #0284c7; }',
      '.tr-ep-top { display: flex; flex-direction: row; justify-content: space-between; align-items: center; margin-bottom: 0.3rem; font-size: 1.15rem; font-weight: 800; color: #38bdf8; }',
      '.tr-ep-item.focused .tr-ep-top { color: #ffffff; }',
      '.tr-ep-badge { font-size: 1rem; color: #cbd5e1; font-weight: 700; }',
      '.tr-ep-item.active .tr-ep-badge { color: #4ade80; }',
      '.tr-ep-item.focused .tr-ep-badge { color: #ffffff; }',
      '.tr-ep-title { font-size: 1.12rem; line-height: 1.3; color: #f8fafc; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }',
      '#tr-exit-modal { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(5, 8, 15, 0.86); z-index: 1000001; display: none; align-items: center; justify-content: center; }',
      '#tr-exit-modal.visible { display: flex; }',
      '#tr-exit-card { width: 38rem; background: #121a2b; border: 0.2rem solid #38bdf8; border-radius: 1.1rem; padding: 2rem 2.2rem; display: flex; flex-direction: column; }',
      '#tr-exit-title { font-size: 1.9rem; font-weight: 800; color: #ffffff; margin-bottom: 0.6rem; text-align: center; }',
      '#tr-exit-sub { font-size: 1.2rem; color: #94a3b8; margin-bottom: 1.5rem; text-align: center; }',
      '.tr-exit-btn { padding: 0.95rem 1.2rem; margin-bottom: 0.75rem; background: #1e293b; border: 0.2rem solid transparent; border-radius: 0.75rem; font-size: 1.4rem; font-weight: 700; color: #f8fafc; text-align: center; }',
      '.tr-exit-btn:last-child { margin-bottom: 0; }',
      '.tr-exit-btn.focused { border-color: #ffffff; background: #0284c7; color: #ffffff; }',
      '#tr-card-menu { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(5, 8, 15, 0.86); z-index: 1000001; display: none; align-items: center; justify-content: center; }',
      '#tr-card-menu.visible { display: flex; }',
      '#tr-card-menu-card { width: 42rem; background: #121a2b; border: 0.2rem solid #38bdf8; border-radius: 1.1rem; padding: 1.8rem 2rem; display: flex; flex-direction: column; }',
      '#tr-cm-title { font-size: 1.65rem; font-weight: 800; color: #ffffff; margin-bottom: 0.45rem; text-align: center; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }',
      '#tr-cm-sub { font-size: 1.1rem; color: #94a3b8; margin-bottom: 1.25rem; text-align: center; }',
      '.tr-cm-btn { padding: 0.85rem 1.2rem; margin-bottom: 0.6rem; background: #1e293b; border: 0.2rem solid transparent; border-radius: 0.7rem; font-size: 1.32rem; font-weight: 700; color: #f8fafc; text-align: center; }',
      '.tr-cm-btn:last-child { margin-bottom: 0; }',
      '.tr-cm-btn.focused { border-color: #ffffff; background: #0284c7; color: #ffffff; }',
      '#tr-toast { position: fixed; top: 1.8rem; right: 2.2rem; background: rgba(15, 23, 42, 0.96); border: 0.18rem solid #38bdf8; color: #ffffff; padding: 0.85rem 1.5rem; border-radius: 0.75rem; font-size: 1.35rem; font-weight: 700; z-index: 1000002; display: none; }'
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

  function updateClock() {
    var el = document.getElementById('tr-clock');
    if (!el) return;
    var d = new Date();
    var hh = d.getHours() < 10 ? '0' + d.getHours() : '' + d.getHours();
    var mm = d.getMinutes() < 10 ? '0' + d.getMinutes() : '' + d.getMinutes();
    el.textContent = hh + ':' + mm;
  }

  function buildUI() {
    try { window.stop(); } catch (e) {}
    loadStorage();
    buildIdleChips();

    document.head.innerHTML = '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"><title>TizenRuTube</title>';
    document.body.innerHTML = '';
    applyRootScale();
    injectStyles();

    var root = document.createElement('div');
    root.id = 'tr-root';
    root.innerHTML = [
      '<div id="tr-sidebar">',
      '  <div id="tr-brand">',
      '    <div id="tr-logo">Tizen<span>RuTube</span></div>',
      '    <div id="tr-clock">00:00</div>',
      '  </div>',
      '  <div id="tr-nav"></div>',
      '</div>',
      '<div id="tr-main">',
      '  <div id="tr-header">',
      '    <div id="tr-title">В топе</div>',
      '    <div id="tr-status">Загрузка...</div>',
      '  </div>',
      '  <div id="tr-info-bar">',
      '    <div id="tr-info-title">Загрузка списка видео...</div>',
      '    <div id="tr-info-meta">RuTube без рекламы</div>',
      '  </div>',
      '  <div id="tr-search-panel">',
      '    <div id="tr-search-top">',
      '      <div id="tr-search-box">Введите запрос...</div>',
      '      <div id="tr-kb-toggle-hint">▲ Открыть клавиатуру</div>',
      '    </div>',
      '    <div id="tr-kb-wrap"></div>',
      '  </div>',
      '  <div id="tr-season-bar"></div>',
      '  <div id="tr-range-bar"></div>',
      '  <div id="tr-grid"></div>',
      '  <div id="tr-footer">',
      '    <span>OK: Смотреть (удерж. OK: Меню)</span>',
      '    <span>◀ / Назад: Меню</span>',
      '    <span>🔴 Все серии  🟢 Обновить  🟡 Канал автора  🔵 Поиск</span>',
      '  </div>',
      '</div>',
      '<div id="tr-player-wrap">',
      '  <video id="tr-video" autoplay playsinline></video>',
      '  <div id="tr-spinner"></div>',
      '  <div id="tr-osd">',
      '    <div id="tr-osd-title"></div>',
      '    <div id="tr-progress-bg"><div id="tr-progress-fill"></div></div>',
      '    <div id="tr-osd-row">',
      '      <span id="tr-osd-time">0:00 / 0:00</span>',
      '      <span id="tr-osd-hint">◀▶: Перемотка | ▲: Панель / Серии | OK: Пауза | Назад: Выход</span>',
      '    </div>',
      '    <div id="tr-osd-actions"></div>',
      '  </div>',
      '  <div id="tr-ep-drawer">',
      '    <div id="tr-ep-header">',
      '      <div id="tr-ep-heading">Серии</div>',
      '      <div id="tr-ep-sub"></div>',
      '      <div id="tr-ep-seasons"></div>',
      '      <div id="tr-ep-hint">▲▼: Серия | ◀▶: Сезон | OK: Смотреть | Назад: Закрыть</div>',
      '    </div>',
      '    <div id="tr-ep-list"></div>',
      '  </div>',
      '</div>',
      '<div id="tr-exit-modal">',
      '  <div id="tr-exit-card">',
      '    <div id="tr-exit-title">Выйти из TizenRuTube?</div>',
      '    <div id="tr-exit-sub">Выберите действие кнопками ▲ ▼ и OK</div>',
      '    <div id="tr-exit-btns"></div>',
      '  </div>',
      '</div>',
      '<div id="tr-card-menu">',
      '  <div id="tr-card-menu-card">',
      '    <div id="tr-cm-title"></div>',
      '    <div id="tr-cm-sub">Выберите действие кнопками ▲ ▼ и OK</div>',
      '    <div id="tr-cm-btns"></div>',
      '  </div>',
      '</div>',
      '<div id="tr-toast"></div>'
    ].join('');

    document.body.appendChild(root);
    keepRootClean();

    updateClock();
    state.clockTimer = setInterval(updateClock, 15000);
    window.addEventListener('resize', applyRootScale);

    var videoEl = document.getElementById('tr-video');
    videoEl.addEventListener('timeupdate', onVideoTimeUpdate);
    videoEl.addEventListener('play', renderOsdActions);
    videoEl.addEventListener('pause', renderOsdActions);
    videoEl.addEventListener('waiting', function () { setSpinner(true); });
    videoEl.addEventListener('playing', function () { setSpinner(false); renderOsdActions(); });
    videoEl.addEventListener('canplay', function () { setSpinner(false); });
    videoEl.addEventListener('ended', onVideoEnded);
    videoEl.addEventListener('error', function () {
      setSpinner(false);
      showToast('Ошибка воспроизведения потока');
    });

    renderSidebar();
    renderKeyboard();
    renderInfoBar();
    loadCategory('top', 1, true);
  }

  function showToast(msg) {
    var el = document.getElementById('tr-toast');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el.__t);
    el.__t = setTimeout(function () { el.style.display = 'none'; }, 3000);
  }

  function setSpinner(visible) {
    var el = document.getElementById('tr-spinner');
    if (!el) return;
    if (visible) el.classList.add('visible');
    else el.classList.remove('visible');
  }

  function setStatus(text) {
    var el = document.getElementById('tr-status');
    if (el) el.textContent = text;
  }

  function getChipsList() {
    if (state.dynamicChips && state.dynamicChips.length > 0) return state.dynamicChips;
    return QUICK_CHIPS;
  }

  function buildIdleChips() {
    var out = [];
    var seen = {};
    var i;
    for (i = 0; i < state.recentSearches.length && out.length < 5; i++) {
      var r = String(state.recentSearches[i] || '').trim();
      var rl = r.toLowerCase();
      if (r && !seen[rl]) {
        seen[rl] = true;
        out.push(r);
      }
    }
    for (i = 0; i < QUICK_CHIPS.length && out.length < 5; i++) {
      var q = QUICK_CHIPS[i];
      var ql = q.toLowerCase();
      if (!seen[ql]) {
        seen[ql] = true;
        out.push(q);
      }
    }
    state.dynamicChips = out.length ? out : QUICK_CHIPS.slice();
  }

  function scheduleAutocomplete() {
    clearTimeout(state.acTimer);
    var q = state.searchQuery ? state.searchQuery.trim() : '';
    if (q.length < 2) {
      buildIdleChips();
      if (state.kbRow === 0 && state.kbCol >= getChipsList().length) {
        state.kbCol = Math.max(0, getChipsList().length - 1);
      }
      renderKeyboard();
      return;
    }
    state.acTimer = setTimeout(function () {
      var sentQ = q;
      safeFetchJson('https://rutube.ru/api/search/autocomplete/?query=' + encodeURIComponent(sentQ))
        .then(function (data) {
          if (!state.searchQuery || state.searchQuery.trim() !== sentQ) return;
          if (!data) return;
          var list = [];
          var seen = {};
          var pushItem = function (raw) {
            if (!raw || list.length >= 5) return;
            var txt = String(raw).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
            var low = txt.toLowerCase();
            if (txt && !seen[low]) {
              seen[low] = true;
              list.push(txt);
            }
          };
          var i;
          if (data.tv && data.tv.length) {
            for (i = 0; i < data.tv.length; i++) {
              pushItem(data.tv[i].name || data.tv[i].title || data.tv[i].value);
            }
          }
          if (data.video && data.video.length) {
            for (i = 0; i < data.video.length; i++) {
              pushItem(data.video[i].value || data.video[i].name || data.video[i].title);
            }
          }
          if (list.length > 0) {
            state.dynamicChips = list;
            if (state.kbRow === 0 && state.kbCol >= list.length) {
              state.kbCol = Math.max(0, list.length - 1);
            }
            if (state.activeCategory === 'search') renderKeyboard();
          }
        });
    }, 280);
  }

  function renderInfoBar() {
    var titleEl = document.getElementById('tr-info-title');
    var metaEl = document.getElementById('tr-info-meta');
    if (!titleEl || !metaEl) return;

    if (!state.videos.length) {
      if (state.activeCategory === 'search') {
        titleEl.textContent = 'Поиск по RuTube';
        metaEl.textContent = 'Выберите готовый тег или наберите запрос на клавиатуре';
      } else if (state.activeCategory === 'favorites') {
        titleEl.textContent = 'Избранное пусто';
        metaEl.textContent = 'Удерживайте OK на любой карточке или нажмите «В избр.» в плеере';
      } else if (state.activeCategory === 'subs') {
        titleEl.textContent = 'Нет подписок';
        metaEl.textContent = 'Удерживайте OK на видео -> «Подписаться на автора»';
      } else if (state.loading) {
        titleEl.textContent = 'Загрузка...';
        metaEl.textContent = 'Получаем список видео без рекламы';
      } else {
        titleEl.textContent = 'Нет видео';
        metaEl.textContent = 'Выберите другую категорию в левом меню';
      }
      return;
    }

    var idx = Math.max(0, Math.min(state.gridIndex, state.videos.length - 1));
    var v = state.videos[idx];
    if (!v) return;

    if (v._isChannelCard) {
      titleEl.textContent = v.title || 'Канал';
      metaEl.textContent = 'Подписка на канал  •  OK: открыть видео канала  •  Удерж. OK: меню';
      return;
    }

    titleEl.textContent = v.title || 'Без названия';
    var parts = [];
    parts.push((v.author && v.author.name) ? v.author.name : 'RuTube');
    if (isSeriesFavorite(v)) parts.push('⭐ В избранном');
    if (v.is_livestream) {
      parts.push('● ПРЯМОЙ ЭФИР');
    } else if (v.duration) {
      parts.push(formatDurationVerbose(v.duration));
    }
    var views = formatViews(v.hits);
    if (views) parts.push(views);
    var dt = formatDate(v.publication_ts || v.created_ts);
    if (dt) parts.push(dt);
    if (v.pg_rating && v.pg_rating.age) parts.push(v.pg_rating.age + '+');
    var saved = getSavedPosition(v.id);
    if (saved && saved.pos > 15) {
      parts.push('Просмотрено до ' + formatDuration(saved.pos));
    }
    metaEl.textContent = parts.join('  •  ');
  }

  function renderSidebar() {
    var nav = document.getElementById('tr-nav');
    if (!nav) return;
    nav.innerHTML = '';
    var activeItem = null;
    for (var i = 0; i < CATEGORIES.length; i++) {
      var c = CATEGORIES[i];
      var item = document.createElement('div');
      var isFocused = (state.focusZone === 'sidebar' && state.sidebarIndex === i);
      item.className = 'tr-nav-item' +
        (state.activeCategory === c.id ? ' active' : '') +
        (isFocused ? ' focused' : '');
      item.innerHTML = '<span class="tr-nav-ico">' + c.icon + '</span><span>' + escHtml(c.name) + '</span>';
      nav.appendChild(item);
      if (isFocused) activeItem = item;
    }
    if (activeItem) ensureVisible(nav, activeItem);
  }

  function updateInfoBarVisibility() {
    var infoBar = document.getElementById('tr-info-bar');
    if (!infoBar) return;
    if (state.activeCategory === 'search' && !state.kbCollapsed) {
      infoBar.classList.add('hidden');
    } else {
      infoBar.classList.remove('hidden');
    }
  }

  function renderKeyboard() {
    var wrap = document.getElementById('tr-kb-wrap');
    var hint = document.getElementById('tr-kb-toggle-hint');
    var box = document.getElementById('tr-search-box');
    updateInfoBarVisibility();
    if (!wrap || !box) return;

    if (state.kbCollapsed) {
      wrap.classList.add('collapsed');
      if (hint) hint.style.display = 'block';
    } else {
      wrap.classList.remove('collapsed');
      if (hint) hint.style.display = 'none';
    }

    wrap.innerHTML = '';

    var chips = getChipsList();
    var chipsRow = document.createElement('div');
    chipsRow.className = 'tr-chips-row';
    for (var i = 0; i < chips.length; i++) {
      var chipEl = document.createElement('div');
      chipEl.className = 'tr-chip' +
        (state.focusZone === 'keyboard' && state.kbRow === 0 && state.kbCol === i ? ' focused' : '');
      chipEl.textContent = chips[i];
      chipsRow.appendChild(chipEl);
    }
    wrap.appendChild(chipsRow);

    var layout = state.kbLang === 'RU' ? KB_RU : KB_EN;
    for (var r = 0; r < layout.length; r++) {
      var rowEl = document.createElement('div');
      rowEl.className = 'tr-kb-row';
      for (var c = 0; c < layout[r].length; c++) {
        var key = layout[r][c];
        var keyEl = document.createElement('div');
        var isNum = /^[0-9]$/.test(key);
        var isWide = (key === 'ПРОБЕЛ' || key === 'ОЧИСТИТЬ' || key === 'ИСКАТЬ');
        var isMed = (key === 'сезон' || key === 'серия' || key === 'EN' || key === 'RU');
        keyEl.className = 'tr-kb-key' +
          (isNum ? ' num' : '') +
          (isWide ? ' wide' : (isMed ? ' med' : '')) +
          (state.focusZone === 'keyboard' && state.kbRow === (r + 1) && state.kbCol === c ? ' focused' : '');
        keyEl.textContent = key;
        rowEl.appendChild(keyEl);
      }
      wrap.appendChild(rowEl);
    }

    box.textContent = state.searchQuery ? state.searchQuery : 'Введите запрос...';
    box.style.color = state.searchQuery ? '#ffffff' : '#64748b';
  }

  function renderGrid() {
    var grid = document.getElementById('tr-grid');
    if (!grid) return;
    grid.innerHTML = '';
    if (!state.videos.length && !state.loading) {
      grid.innerHTML = '<div style="grid-column:1/-1;font-size:1.5rem;color:#94a3b8;padding:1.2rem;">Ничего не найдено</div>';
      renderInfoBar();
      return;
    }

    var focusedCard = null;
    for (var i = 0; i < state.videos.length; i++) {
      var v = state.videos[i];
      var card = document.createElement('div');
      var isFocused = (state.focusZone === 'grid' && state.gridIndex === i);
      card.className = 'tr-card' + (isFocused ? ' focused' : '');

      if (v._isChannelCard) {
        var avUrl = (v.author && v.author.avatar_url) ? v.author.avatar_url : '';
        var initial = (v.title || 'К').charAt(0).toUpperCase();
        var avHtml = avUrl
          ? '<img class="tr-ch-avatar" src="' + escHtml(avUrl) + '" alt="" onerror="this.style.display=\'none\'">'
          : '<div class="tr-ch-initial">' + escHtml(initial) + '</div>';
        card.innerHTML = [
          '<div class="tr-thumb-wrap">',
          '  <div class="tr-ch-thumb-box">',
          '    ' + avHtml,
          '    <div class="tr-ch-badge">КАНАЛ</div>',
          '  </div>',
          '</div>',
          '<div class="tr-card-body">',
          '  <div class="tr-card-title">' + escHtml(v.title || 'Канал') + '</div>',
          '  <div class="tr-card-meta">',
          '    <span class="tr-card-author">Подписка</span>',
          '    <span class="tr-card-stat">OK: Открыть</span>',
          '  </div>',
          '</div>'
        ].join('');
        grid.appendChild(card);
        if (isFocused) focusedCard = card;
        continue;
      }

      var authorName = (v.author && v.author.name) ? v.author.name : 'RuTube';
      var isLive = Boolean(v.is_livestream);
      var durText = isLive ? '● В ЭФИРЕ' : formatDuration(v.duration);
      var viewsText = formatViews(v.hits);
      var favPrefix = isSeriesFavorite(v) ? '⭐ ' : '';
      var thumb = v.thumbnail_url || '';

      var saved = getSavedPosition(v.id);
      var progHtml = '';
      if (!isLive && saved && saved.dur > 0 && saved.pos > 15) {
        var pct = Math.min(100, Math.max(4, Math.round((saved.pos / saved.dur) * 100)));
        progHtml = '<div class="tr-card-prog" style="width:' + pct + '%;"></div>';
      }

      card.innerHTML = [
        '<div class="tr-thumb-wrap">',
        (thumb ? '  <img class="tr-thumb" src="' + escHtml(thumb) + '" alt="" onerror="this.style.display=\'none\'">' : ''),
        (durText ? '  <div class="tr-dur' + (isLive ? ' live' : '') + '">' + durText + '</div>' : ''),
        progHtml,
        '</div>',
        '<div class="tr-card-body">',
        '  <div class="tr-card-title">' + escHtml(v.title || 'Без названия') + '</div>',
        '  <div class="tr-card-meta">',
        '    <span class="tr-card-author">' + escHtml(favPrefix + authorName) + '</span>',
        '    <span class="tr-card-stat">' + escHtml(viewsText || (isLive ? 'Эфир' : durText)) + '</span>',
        '  </div>',
        '</div>'
      ].join('');

      grid.appendChild(card);
      if (isFocused) focusedCard = card;
    }

    if (focusedCard) ensureVisible(grid, focusedCard);
    renderInfoBar();
  }

  function renderExitModal() {
    var modal = document.getElementById('tr-exit-modal');
    var btnsWrap = document.getElementById('tr-exit-btns');
    if (!modal || !btnsWrap) return;

    if (state.focusZone === 'exitModal') modal.classList.add('visible');
    else {
      modal.classList.remove('visible');
      return;
    }

    btnsWrap.innerHTML = '';
    for (var i = 0; i < EXIT_OPTIONS.length; i++) {
      var opt = EXIT_OPTIONS[i];
      var btn = document.createElement('div');
      btn.className = 'tr-exit-btn' + (state.exitModalIndex === i ? ' focused' : '');
      btn.textContent = opt.label;
      btnsWrap.appendChild(btn);
    }
  }

  function loadCategory(catId, page, reset) {
    hideHome();
    state.activeCategory = catId;
    var catObj = findCategory(catId);
    var titleEl = document.getElementById('tr-title');
    if (titleEl) {
      if (catId === 'channel') titleEl.textContent = 'Канал: ' + (state.channelName || 'Автор');
      else if (catId === 'series') titleEl.textContent = 'Серии: ' + (state.seriesTitle || 'Подборка');
      else titleEl.textContent = catObj ? catObj.name : 'RuTube';
    }

    var sp = document.getElementById('tr-search-panel');
    if (sp) {
      if (catId === 'search') sp.classList.add('visible');
      else sp.classList.remove('visible');
    }
    if (catId !== 'series') {
      state.availableSeasons = [];
      state.activeSeason = null;
      state.episodeRanges = [];
      state.activeRangeStart = 1;
      renderSeasonBar();
      renderRangeBar();
    }
    updateInfoBarVisibility();

    if (catId === 'history') {
      state.videos = state.history.slice();
      state.hasNext = false;
      state.gridIndex = 0;
      setStatus('Просмотрено: ' + state.videos.length);
      renderSidebar();
      renderGrid();
      return;
    }

    if (catId === 'favorites') {
      state.videos = state.favorites.slice();
      state.hasNext = false;
      state.gridIndex = 0;
      setStatus('Избранное: ' + state.videos.length);
      renderSidebar();
      renderGrid();
      return;
    }

    if (catId === 'subs') {
      state.videos = state.subs.map(function (s) {
        return {
          _isChannelCard: true,
          id: 'ch:' + s.id,
          title: s.name || ('Канал #' + s.id),
          author: { id: s.id, name: s.name || ('Канал #' + s.id), avatar_url: s.avatar_url || '' }
        };
      });
      state.hasNext = false;
      state.gridIndex = 0;
      setStatus('Подписки: ' + state.videos.length);
      renderSidebar();
      renderGrid();
      return;
    }

    if (catId === 'search' && !state.searchQuery.trim()) {
      buildIdleChips();
      state.videos = [];
      state.hasNext = false;
      setStatus('Введите запрос или выберите тег');
      renderSidebar();
      renderKeyboard();
      renderGrid();
      return;
    }

    if (state.loading) return;
    state.loading = true;
    setStatus('Загрузка...');
    if (reset) renderInfoBar();

    var url = '';
    if (catId === 'search') {
      url = 'https://rutube.ru/api/search/video/?query=' + encodeURIComponent(state.searchQuery.trim()) + '&page=' + page + '&limit=24';
    } else if (catId === 'channel' && state.channelId) {
      url = buildPageUrl('https://rutube.ru/api/video/person/' + state.channelId + '/?show_hidden_videos=False', page, false);
    } else if (catObj && catObj.url) {
      url = buildPageUrl(catObj.url, page, Boolean(catObj.useOffset));
    } else {
      state.loading = false;
      return;
    }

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
        renderInfoBar();
        showToast('Не удалось загрузить список видео');
      });
  }

  function cleanSeriesBase(str) {
    if (!str) return '';
    return String(str)
      .replace(/[\s\-–—:,|/•([{"«]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeSeriesBase(str) {
    if (!str) return '';
    return String(str)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^а-яa-z0-9]+/g, ' ')
      .trim();
  }

  var NOISE_TITLE_RE = /(?:^|[^а-яёa-z0-9])(?:реакция\s+на|реакции|обзор|пересказ|трейлер|тизер|опенинг|эндинг|ost|amv|opening|ending|compilation|reaction)(?=$|[^а-яёa-z0-9])/i;

  function isNoiseSeriesTitle(title) {
    return NOISE_TITLE_RE.test(String(title || ''));
  }

  function parseSeriesInfo(title) {
    if (!title) return null;
    var s = String(title).trim();

    // Pattern 3: "1 серия | Провожающая в последний путь Фрирен | ..."
    var prefixRe = /^\s*(?:сезон[\s\-–—]*(\d+)[\s,.\-|/]*)?(\d+)[\s\-–—]*(?:я|ая|ый|й)?[\s\-–—]*(?:серия|выпуск|эпизод|ep\.?)\s*[|:\-–—]+(.+)$/i;
    var pm = s.match(prefixRe);
    if (pm) {
      var pSeason = pm[1] ? parseInt(pm[1], 10) : 1;
      var pEp = parseInt(pm[2], 10);
      var tail = String(pm[3] || '').split(/[|/[(]/)[0];
      var pBase = cleanSeriesBase(tail);
      var pNorm = normalizeSeriesBase(pBase);
      if (pEp > 0 && pNorm.length >= 2) {
        return {
          isSeries: true,
          baseTitle: pBase,
          normBase: pNorm,
          season: pSeason,
          hasSeason: Boolean(pm[1]),
          episode: pEp
        };
      }
    }

    // Pattern 1 & 2: "<Title> 1 сезон 5 серия ..." / "<Title> - сезон 1 серия 5 ..."
    var seasonRe = /(?:^|[^а-яёa-z0-9])(?:(\d+)[\s\-–—]*(?:й|ой|ый)?[\s\-–—]*(?:сезон[а]?|season)|(?:сезон[а]?|season)[\s\-–—]*(\d+))(?=$|[^а-яёa-z0-9])/i;
    var epRe = /(?:^|[^а-яёa-z0-9])(?:(\d+)[\s\-–—]*(?:я|ая|ый|й)?[\s\-–—]*(?:серия|выпуск|эпизод)|(?:серия|выпуск|эпизод|ep\.?)[\s\-–—]*(\d+))(?=$|[^а-яёa-z0-9])/i;
    var sm = s.match(seasonRe);
    // Mask out matched season span so "сезон 1 серия 4" never misreads "1 серия"
    var sForEp = sm
      ? (s.slice(0, sm.index) + new Array(sm[0].length + 1).join(' ') + s.slice(sm.index + sm[0].length))
      : s;
    var em = sForEp.match(epRe);
    if (!em) return null;

    var epNum = parseInt(em[1] || em[2], 10);
    if (!epNum || epNum <= 0) return null;

    var hasSeason = Boolean(sm);
    var seasonNum = sm ? parseInt(sm[1] || sm[2], 10) : 1;
    var cutIdx = em.index;
    if (sm && sm.index < cutIdx) cutIdx = sm.index;

    var base = cleanSeriesBase(s.slice(0, cutIdx));
    var norm = normalizeSeriesBase(base);
    if (norm.length < 2) return null;

    return {
      isSeries: true,
      baseTitle: base,
      normBase: norm,
      season: seasonNum,
      hasSeason: hasSeason,
      episode: epNum
    };
  }

  function safeFetchJson(url) {
    return fetch(url, { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .catch(function () { return null; });
  }

  function formatEpisodeLabel(epVideo, fallbackIndex) {
    var info = parseSeriesInfo(epVideo && epVideo.title);
    if (info && info.episode > 0) {
      return info.hasSeason ? (info.season + ' сезон • ' + info.episode + ' серия') : (info.episode + ' серия');
    }
    return 'Серия ' + (fallbackIndex + 1);
  }

  function getSeriesKeyAndBase(video, playData) {
    var info = parseSeriesInfo(video && video.title);
    var tvShowId = (playData && playData.tv_show_id)
      ? playData.tv_show_id
      : ((video && video.tv_show && video.tv_show.id) ? video.tv_show.id : null);
    var authorId = (video && video.author && video.author.id) ? video.author.id : 0;
    var baseTitle = (info && info.baseTitle)
      || (playData && playData.tv && playData.tv.name)
      || (video && video.tv_show && video.tv_show.name)
      || (video && video.title)
      || 'Серии';
    var normBase = info ? info.normBase : normalizeSeriesBase(baseTitle);
    var seriesKey = tvShowId ? ('tv:' + tvShowId) : ('sr:' + normBase);
    return {
      info: info,
      tvShowId: tvShowId,
      authorId: authorId,
      baseTitle: baseTitle,
      normBase: normBase,
      seriesKey: seriesKey
    };
  }

  function isRangeCovered(sData, start, end) {
    if (!sData || !sData.fetchedRanges) return false;
    for (var i = 0; i < sData.fetchedRanges.length; i++) {
      var r = sData.fetchedRanges[i];
      if (r.start <= start && r.end >= end) return true;
    }
    return false;
  }

  function addFetchedRange(sData, start, end) {
    if (!sData.fetchedRanges) sData.fetchedRanges = [];
    sData.fetchedRanges.push({ start: start, end: end });
  }

  function buildRangesList(maxEp) {
    if (!maxEp || maxEp <= 35) return [];
    var step = maxEp > 240 ? 100 : 30;
    var ranges = [];
    for (var st = 1; st <= maxEp && ranges.length < 20; st += step) {
      var en = Math.min(st + step - 1, maxEp);
      ranges.push({ start: st, end: en, label: st + '–' + en });
    }
    return ranges;
  }

  function parseAuthorPlaylistTitle(plTitle) {
    var s = String(plTitle || '').split('/')[0];
    var seasonRe = /(?:^|[^а-яёa-z0-9])(?:(\d+)[\s\-–—]*(?:й|ой|ый)?[\s\-–—]*(?:сезон[а]?|season)|(?:сезон[а]?|season)[\s\-–—]*(\d+))(?=$|[^а-яёa-z0-9])/i;
    var sm = s.match(seasonRe);
    var plSeason = sm ? parseInt(sm[1] || sm[2], 10) : null;
    var isAll = /все\s*серии/i.test(s);
    var clean = s
      .replace(/(?:^|[^а-яёa-z0-9])(?:(\d+)[\s\-–—]*(?:й|ой|ый)?[\s\-–—]*(?:сезон[а]?|season)|(?:сезон[а]?|season)[\s\-–—]*(\d+))(?=$|[^а-яёa-z0-9])/ig, ' ')
      .replace(/все\s*серии/ig, ' ')
      .replace(/\([^)]*\)/g, ' ');
    return {
      normBase: normalizeSeriesBase(cleanSeriesBase(clean)),
      season: plSeason,
      isAll: isAll
    };
  }

  function fetchAuthorPlaylistsCached(authorId) {
    if (!authorId) return Promise.resolve([]);
    if (state.authorPlaylistsCache[authorId]) {
      return Promise.resolve(state.authorPlaylistsCache[authorId]);
    }
    var reqs = [1, 2, 3, 4].map(function (pg) {
      return safeFetchJson('https://rutube.ru/api/playlist/user/' + authorId + '/?page=' + pg + '&limit=20');
    });
    return Promise.all(reqs).then(function (arr) {
      var list = [];
      for (var i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].results && arr[i].results.length) {
          for (var j = 0; j < arr[i].results.length; j++) {
            list.push(arr[i].results[j]);
          }
        }
      }
      state.authorPlaylistsCache[authorId] = list;
      return list;
    }).catch(function () {
      return [];
    });
  }

  function buildSeasonView(cached, targetSeason, viewStart, viewEndLimit, seedVideo) {
    var sData = cached && cached.bySeasonData && cached.bySeasonData[targetSeason];
    var itemsByEp = sData ? sData.itemsByEp : {};
    var maxEpSeen = sData ? (sData.maxEpSeen || 0) : 0;
    var epNums = Object.keys(itemsByEp).map(function (k) { return parseInt(k, 10); }).filter(function (n) { return n > 0; });
    epNums.sort(function (a, b) { return a - b; });

    var maxFound = epNums.length ? epNums[epNums.length - 1] : 0;
    var spanMax = Math.max(maxEpSeen, maxFound);
    var ranges = buildRangesList(spanMax);
    var activeRangeStart = 1;
    var filtered = [];

    if (!ranges.length) {
      for (var i = 0; i < epNums.length; i++) filtered.push(itemsByEp[epNums[i]]);
    } else {
      var step = spanMax > 240 ? 100 : 30;
      var blockStart = Math.floor((Math.max(1, viewStart) - 1) / step) * step + 1;
      var blockEnd = blockStart + step - 1;
      activeRangeStart = blockStart;
      var minEp = Math.min(viewStart, blockStart);
      var maxAllowed = viewEndLimit ? Math.min(blockEnd, viewEndLimit) : blockEnd;
      for (var j = 0; j < epNums.length; j++) {
        var n = epNums[j];
        if (n >= minEp && n <= maxAllowed) {
          filtered.push(itemsByEp[n]);
        }
      }
      if (!filtered.length) {
        for (var k = 0; k < epNums.length && filtered.length < 30; k++) {
          filtered.push(itemsByEp[epNums[k]]);
        }
      }
    }

    var activeIdx = 0;
    if (seedVideo && filtered.length) {
      for (var fi = 0; fi < filtered.length; fi++) {
        if (filtered[fi].id === seedVideo.id) { activeIdx = fi; break; }
      }
    }

    var seasonNums = cached ? cached.seasons.slice() : [targetSeason];
    var hasMulti = seasonNums.length > 1 || (sData && sData.hasExplicitSeason);
    var label = hasMulti ? (cached.baseTitle + ' (' + targetSeason + ' сезон)') : cached.baseTitle;

    return {
      episodes: filtered,
      epIndex: activeIdx,
      seasons: seasonNums,
      activeSeason: targetSeason,
      baseTitle: cached.baseTitle,
      title: label,
      seriesKey: cached.seriesKey,
      ranges: ranges,
      activeRangeStart: activeRangeStart,
      maxDiscoveredEp: spanMax,
      reachedEnd: Boolean(sData && sData.reachedEnd)
    };
  }

  function discoverSeries(video, playData, requestedSeason, requestedStartEp, cb) {
    if (typeof requestedStartEp === 'function') {
      cb = requestedStartEp;
      requestedStartEp = null;
    }
    if (!video || video.is_livestream) {
      return cb({
        episodes: video ? [video] : [],
        epIndex: 0,
        seasons: [],
        activeSeason: null,
        baseTitle: (video && video.title) || '',
        title: (video && video.title) || '',
        seriesKey: '',
        ranges: [],
        activeRangeStart: 1,
        maxDiscoveredEp: 0,
        reachedEnd: true
      });
    }

    var meta = getSeriesKeyAndBase(video, playData);
    var info = meta.info;
    var tvShowId = meta.tvShowId;
    var authorId = meta.authorId;
    var tvEpisode = (playData && playData.episode) ? parseInt(playData.episode, 10) : 0;
    var tvSeason = (playData && playData.season) ? parseInt(playData.season, 10) : 0;

    if (!tvShowId && !info) {
      return cb({
        episodes: [video],
        epIndex: 0,
        seasons: [],
        activeSeason: null,
        baseTitle: video.title || '',
        title: video.title || '',
        seriesKey: '',
        ranges: [],
        activeRangeStart: 1,
        maxDiscoveredEp: 0,
        reachedEnd: true
      });
    }

    var videoSeason = (tvShowId && tvSeason > 0) ? tvSeason : (info ? info.season : 1);
    var targetSeason = requestedSeason ? parseInt(requestedSeason, 10) : videoSeason;
    if (!targetSeason || targetSeason <= 0) targetSeason = 1;

    var curEp = info ? info.episode : (tvEpisode || 1);
    var winStart = (requestedStartEp && requestedStartEp > 0)
      ? parseInt(requestedStartEp, 10)
      : ((curEp <= 25) ? 1 : Math.max(1, curEp - 10));
    var winEnd = winStart + 29;

    var cached = state.seriesCache[meta.seriesKey];
    var existingSData = (cached && cached.bySeasonData) ? cached.bySeasonData[targetSeason] : null;
    var windowReady = existingSData && existingSData.overviewFetched && (tvShowId || isRangeCovered(existingSData, winStart, winEnd));

    if (cached && cached.seasonsChecked && windowReady) {
      var stepBlock = (existingSData.maxEpSeen || 0) > 240 ? 100 : 30;
      var bStart = Math.floor((winStart - 1) / stepBlock) * stepBlock + 1;
      var maxEnd = winEnd;
      if (existingSData.fetchedRanges) {
        for (var rfi = 0; rfi < existingSData.fetchedRanges.length; rfi++) {
          var fr = existingSData.fetchedRanges[rfi];
          if (fr.start >= bStart && fr.start <= bStart + stepBlock - 1 && fr.end > maxEnd) {
            maxEnd = fr.end;
          }
        }
      }
      return cb(buildSeasonView(cached, targetSeason, bStart, maxEnd, (!requestedStartEp && targetSeason === videoSeason) ? video : null));
    }

    var urls = [];
    var needSeasonScan = !cached || !cached.seasonsChecked;
    var needOverview = !existingSData || !existingSData.overviewFetched;

    if (needSeasonScan) {
      if (tvShowId) {
        urls.push('https://rutube.ru/api/metainfo/tv/' + tvShowId + '/season/');
      }
      if (info && info.baseTitle) {
        urls.push('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(info.baseTitle + ' сезон 1 серия') + '&page=1&limit=100');
      }
    }

    if (needOverview) {
      if (tvShowId) {
        var tvUrl = 'https://rutube.ru/api/metainfo/tv/' + tvShowId + '/video/?show_hidden_videos=False&page=1&limit=100';
        if (targetSeason > 0) tvUrl += '&season=' + targetSeason;
        urls.push(tvUrl);
      }
      if (info) {
        var useSeasonInOverview = Boolean(info.hasSeason || requestedSeason || targetSeason > 1);
        var qOverview = useSeasonInOverview ? (info.baseTitle + ' ' + targetSeason + ' сезон серия') : (info.baseTitle + ' серия');
        urls.push('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(qOverview) + '&page=1&limit=100');
      }
    }

    var useSeasonInWin = Boolean((info && info.hasSeason) || requestedSeason || targetSeason > 1);
    if (info && (!existingSData || !isRangeCovered(existingSData, winStart, winEnd))) {
      var qPrefix = useSeasonInWin ? (info.baseTitle + ' ' + targetSeason + ' сезон ') : (info.baseTitle + ' ');
      for (var w = winStart; w <= winEnd; w += 3) {
        var batchNums = [];
        for (var bk = w; bk < w + 3 && bk <= winEnd; bk++) {
          batchNums.push(bk + ' серия');
        }
        urls.push('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(qPrefix + batchNums.join(' ')) + '&page=1&limit=50');
      }
    }

    function mergeCandidates(responses, sData, seasonsMap, seasonEpCounts, authorSeasonHas, tvSeasonsMap) {
      var candidates = [];
      for (var r = 0; r < responses.length; r++) {
        var res = responses[r];
        if (!res) continue;
        if (Array.isArray(res)) {
          for (var si = 0; si < res.length; si++) {
            var sObj = res[si];
            if (sObj && sObj.number && parseInt(sObj.number, 10) > 0) {
              var sn = parseInt(sObj.number, 10);
              seasonsMap[sn] = true;
              tvSeasonsMap[sn] = true;
            }
          }
        } else if (res.results && res.results.length) {
          for (var j = 0; j < res.results.length; j++) {
            candidates.push(res.results[j]);
          }
        }
      }
      if (!requestedSeason && !requestedStartEp && targetSeason === videoSeason) {
        candidates.push(video);
      }

      var seedIsNoise = isNoiseSeriesTitle(video.title);
      for (var m = 0; m < candidates.length; m++) {
        var item = candidates[m];
        if (!item || !item.id || item.is_livestream) continue;
        if (!seedIsNoise && item.id !== video.id && isNoiseSeriesTitle(item.title)) continue;
        var itemInfo = parseSeriesInfo(item.title);
        if (itemInfo && itemInfo.episode && itemInfo.normBase === meta.normBase && itemInfo.hasSeason && itemInfo.season <= 30) {
          if (!seasonEpCounts[itemInfo.season]) seasonEpCounts[itemInfo.season] = {};
          seasonEpCounts[itemInfo.season][itemInfo.episode] = true;
          if (authorId && item.author && item.author.id === authorId) {
            authorSeasonHas[itemInfo.season] = true;
          }
        }

        if (tvShowId && tvEpisode > 0 && !info) {
          var tEp = itemInfo ? itemInfo.episode : (m + 1);
          if (!sData.itemsByEp[tEp]) sData.itemsByEp[tEp] = item;
          if (tEp > sData.maxEpSeen) sData.maxEpSeen = tEp;
          continue;
        }
        if (!itemInfo || !itemInfo.episode) continue;
        if (itemInfo.normBase !== meta.normBase) continue;
        if (itemInfo.hasSeason && itemInfo.season !== targetSeason) continue;
        if (!itemInfo.hasSeason && targetSeason > 1) continue;

        if (itemInfo.hasSeason) sData.hasExplicitSeason = true;
        var epN = itemInfo.episode;
        if (epN > sData.maxEpSeen) sData.maxEpSeen = epN;
        var prevItem = sData.itemsByEp[epN];
        var prevScore = prevItem ? ((prevItem.id === video.id ? 4 : 0) + ((authorId && prevItem.author && prevItem.author.id === authorId) ? 2 : 0)) : -1;
        var curScore = (item.id === video.id ? 4 : 0) + ((authorId && item.author && item.author.id === authorId) ? 2 : 0);
        if (!prevItem || curScore > prevScore || (curScore === prevScore && (item.hits || 0) > (prevItem.hits || 0))) {
          sData.itemsByEp[epN] = item;
        }
      }
    }

    var promises = urls.map(function (u) { return safeFetchJson(u); });
    Promise.all(promises).then(function (responses) {
      if (!cached) {
        cached = {
          seriesKey: meta.seriesKey,
          baseTitle: meta.baseTitle,
          normBase: meta.normBase,
          authorId: authorId,
          tvShowId: tvShowId,
          seasons: [],
          seasonsChecked: false,
          bySeasonData: {},
          seedVideo: video
        };
      }
      var sData = cached.bySeasonData[targetSeason];
      if (!sData) {
        sData = {
          itemsByEp: {},
          maxEpSeen: 0,
          fetchedRanges: [],
          overviewFetched: false,
          reachedEnd: false,
          hasExplicitSeason: Boolean((info && info.hasSeason) || tvSeason > 0)
        };
        cached.bySeasonData[targetSeason] = sData;
      }

      var seasonsMap = {};
      var tvSeasonsMap = {};
      var seasonEpCounts = {};
      var authorSeasonHas = {};
      for (var es = 0; es < cached.seasons.length; es++) {
        seasonsMap[cached.seasons[es]] = true;
      }
      if ((info && info.hasSeason) || tvSeason > 0 || requestedSeason) {
        seasonsMap[targetSeason] = true;
      }

      mergeCandidates(responses, sData, seasonsMap, seasonEpCounts, authorSeasonHas, tvSeasonsMap);
      sData.overviewFetched = true;
      addFetchedRange(sData, winStart, winEnd);

      var scKeys = Object.keys(seasonEpCounts);
      for (var sk = 0; sk < scKeys.length; sk++) {
        var sNum = parseInt(scKeys[sk], 10);
        var countEps = Object.keys(seasonEpCounts[sNum]).length;
        if (sNum === targetSeason || tvSeasonsMap[sNum] || authorSeasonHas[sNum] || countEps >= 2) {
          seasonsMap[sNum] = true;
        }
      }

      var seasonNums = Object.keys(seasonsMap).map(function (x) { return parseInt(x, 10); }).filter(function (n) { return n > 0 && n <= 30; });
      if (!seasonNums.length) seasonNums = [targetSeason];
      seasonNums.sort(function (a, b) { return a - b; });
      cached.seasons = seasonNums;
      cached.seasonsChecked = true;
      state.seriesCache[meta.seriesKey] = cached;

      // Pass 2: if missing gaps exist, try matching author playlist (if <= 320 videos) and/or individual episode queries
      var missingGaps = [];
      if (info && sData.maxEpSeen > 0) {
        var checkTop = Math.min(winEnd, sData.maxEpSeen);
        for (var ge = winStart; ge <= checkTop; ge++) {
          if (!sData.itemsByEp[ge]) missingGaps.push(ge);
        }
      }

      var finalize = function () {
        if (!Object.keys(sData.itemsByEp).length && !requestedSeason && !requestedStartEp && targetSeason === videoSeason) {
          sData.itemsByEp[curEp] = video;
        }
        var maxInWin = 0;
        for (var we = winStart; we <= winEnd; we++) {
          if (sData.itemsByEp[we] && we > maxInWin) maxInWin = we;
        }
        if (sData.maxEpSeen <= winEnd && maxInWin < winEnd - 2) {
          sData.reachedEnd = true;
        }
        var stepB = sData.maxEpSeen > 240 ? 100 : 30;
        var bSt = Math.floor((winStart - 1) / stepB) * stepB + 1;
        var bMaxEnd = winEnd;
        for (var ri = 0; ri < sData.fetchedRanges.length; ri++) {
          var fr = sData.fetchedRanges[ri];
          if (fr.start >= bSt && fr.start <= bSt + stepB - 1 && fr.end > bMaxEnd) {
            bMaxEnd = fr.end;
          }
        }
        cb(buildSeasonView(cached, targetSeason, bSt, bMaxEnd, (!requestedStartEp && targetSeason === videoSeason) ? video : null));
      };

      var runGapSearch = function () {
        var remGaps = [];
        if (info && sData.maxEpSeen > 0) {
          var cTop = Math.min(winEnd, sData.maxEpSeen);
          for (var g2 = winStart; g2 <= cTop; g2++) {
            if (!sData.itemsByEp[g2]) remGaps.push(g2);
          }
        }
        if (remGaps.length > 0 && remGaps.length <= 12) {
          var gapPrefix = useSeasonInWin ? (info.baseTitle + ' ' + targetSeason + ' сезон ') : (info.baseTitle + ' ');
          var gapPromises = remGaps.map(function (epM) {
            return safeFetchJson('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(gapPrefix + epM + ' серия') + '&page=1&limit=25');
          });
          Promise.all(gapPromises).then(function (gapRes) {
            mergeCandidates(gapRes, sData, seasonsMap, seasonEpCounts, authorSeasonHas, tvSeasonsMap);
            finalize();
          }).catch(finalize);
        } else {
          finalize();
        }
      };

      if (missingGaps.length > 0 && authorId && !sData.playlistChecked) {
        sData.playlistChecked = true;
        fetchAuthorPlaylistsCached(authorId).then(function (pls) {
          var matchedPl = null;
          for (var pi = 0; pi < pls.length; pi++) {
            var pl = pls[pi];
            if (!pl || !pl.id || !pl.videos_count || pl.videos_count > 320) continue;
            var pInfo = parseAuthorPlaylistTitle(pl.title);
            if (!pInfo.normBase || pInfo.normBase !== meta.normBase) continue;
            if (pInfo.season && pInfo.season !== targetSeason && !pInfo.isAll) continue;
            if (!pInfo.season && !pInfo.isAll && targetSeason > 1) continue;
            matchedPl = pl;
            break;
          }
          if (!matchedPl) {
            runGapSearch();
            return;
          }
          var totalPages = Math.min(16, Math.ceil(matchedPl.videos_count / 20));
          var plReqs = [];
          for (var pp = 1; pp <= totalPages; pp++) {
            plReqs.push(safeFetchJson('https://rutube.ru/api/playlist/custom/' + matchedPl.id + '/videos/?page=' + pp + '&limit=20'));
          }
          Promise.all(plReqs).then(function (plRes) {
            mergeCandidates(plRes, sData, seasonsMap, seasonEpCounts, authorSeasonHas, tvSeasonsMap);
            if (sData.maxEpSeen > 0) {
              addFetchedRange(sData, 1, sData.maxEpSeen);
              sData.reachedEnd = true;
            }
            runGapSearch();
          }).catch(runGapSearch);
        }).catch(runGapSearch);
      } else {
        runGapSearch();
      }
    }).catch(function () {
      cb({
        episodes: [video],
        epIndex: 0,
        seasons: [],
        activeSeason: targetSeason,
        baseTitle: (info && info.baseTitle) || video.title || '',
        title: (info && info.baseTitle) || video.title || '',
        seriesKey: '',
        ranges: [],
        activeRangeStart: 1,
        maxDiscoveredEp: 0,
        reachedEnd: true
      });
    });
  }

  function renderSeasonBar() {
    var bar = document.getElementById('tr-season-bar');
    if (!bar) return;
    if (state.activeCategory !== 'series' || !state.availableSeasons || state.availableSeasons.length <= 1) {
      bar.classList.remove('visible');
      bar.innerHTML = '';
      if (state.focusZone === 'seasonBar') state.focusZone = 'grid';
      return;
    }
    bar.classList.add('visible');
    bar.innerHTML = '';
    for (var i = 0; i < state.availableSeasons.length; i++) {
      var sNum = state.availableSeasons[i];
      var isAct = (sNum === state.activeSeason);
      var isFoc = (state.focusZone === 'seasonBar' && state.seasonBarIndex === i);
      var pill = document.createElement('div');
      pill.className = 'tr-season-pill' + (isAct ? ' active' : '') + (isFoc ? ' focused' : '');
      pill.textContent = sNum + ' сезон';
      bar.appendChild(pill);
    }
  }

  function renderRangeBar() {
    var bar = document.getElementById('tr-range-bar');
    if (!bar) return;
    if (state.activeCategory !== 'series' || !state.episodeRanges || state.episodeRanges.length <= 1) {
      bar.classList.remove('visible');
      bar.innerHTML = '';
      if (state.focusZone === 'rangeBar') state.focusZone = 'grid';
      return;
    }
    bar.classList.add('visible');
    bar.innerHTML = '';
    for (var i = 0; i < state.episodeRanges.length; i++) {
      var rg = state.episodeRanges[i];
      var isAct = (rg.start === state.activeRangeStart);
      var isFoc = (state.focusZone === 'rangeBar' && state.rangeBarIndex === i);
      var pill = document.createElement('div');
      pill.className = 'tr-range-pill' + (isAct ? ' active' : '') + (isFoc ? ' focused' : '');
      pill.textContent = rg.label;
      bar.appendChild(pill);
    }
  }

  function switchRange(rangeStart) {
    var st = parseInt(rangeStart, 10);
    if (!st || st <= 0) return;
    var seed = state.currentVideo || (state.episodes && state.episodes[0]) || (state.videos && state.videos[0]);
    if (!seed) return;
    var targetSeason = state.activeSeason || 1;
    showToast('Загрузка серий с ' + st + '...');
    setStatus('Загрузка серий с ' + st + '...');
    discoverSeries(seed, null, targetSeason, st, function (res) {
      if (!res.episodes || !res.episodes.length) {
        showToast('Серии с ' + st + ' не найдены');
        return;
      }
      state.activeCategory = 'series';
      state.seriesTitle = res.title;
      state.availableSeasons = res.seasons;
      state.activeSeason = res.activeSeason;
      state.episodeRanges = res.ranges || [];
      state.activeRangeStart = res.activeRangeStart || st;
      state.videos = res.episodes;
      state.episodes = res.episodes;
      state.hasNext = false;
      state.gridIndex = 0;
      state.currentEpIndex = 0;
      state.focusZone = 'grid';

      var titleEl = document.getElementById('tr-title');
      if (titleEl) titleEl.textContent = 'Серии: ' + res.title;
      setStatus('Серии ' + state.activeRangeStart + '+  •  Показано: ' + res.episodes.length);
      renderSeasonBar();
      renderRangeBar();
      renderGrid();
      renderInfoBar();
    });
  }

  function expandSeriesNextChunk(inDrawer) {
    if (state.loadingMoreSeries) return;
    var eps = inDrawer ? ((state.drawerEpisodes && state.drawerEpisodes.length) ? state.drawerEpisodes : state.episodes) : state.videos;
    if (!eps || !eps.length) return;
    var lastEpObj = eps[eps.length - 1];
    var lastInfo = parseSeriesInfo(lastEpObj && lastEpObj.title);
    var nextStart = (lastInfo && lastInfo.episode > 0) ? (lastInfo.episode + 1) : (eps.length + 1);
    var targetSeason = inDrawer ? (state.drawerSeason || state.activeSeason || 1) : (state.activeSeason || 1);
    var seed = state.currentVideo || eps[0];
    if (!seed) return;

    var meta = getSeriesKeyAndBase(seed, null);
    var cached = state.seriesCache[meta.seriesKey];
    var sData = cached && cached.bySeasonData && cached.bySeasonData[targetSeason];
    if (sData && (sData.reachedEnd || (sData.maxEpSeen > 0 && nextStart > sData.maxEpSeen + 5))) return;

    state.loadingMoreSeries = true;
    discoverSeries(seed, null, targetSeason, nextStart, function (res) {
      state.loadingMoreSeries = false;
      if (!res.episodes || !res.episodes.length) return;
      if (inDrawer) {
        if (state.focusZone === 'epDrawer' && (state.drawerSeason || state.activeSeason || 1) === targetSeason) {
          state.drawerEpisodes = res.episodes;
          renderEpDrawer();
        }
      } else if (state.activeCategory === 'series' && (state.activeSeason || 1) === targetSeason) {
        state.videos = res.episodes;
        state.episodes = res.episodes;
        state.episodeRanges = res.ranges || state.episodeRanges;
        setStatus('Серий: ' + res.episodes.length + (res.maxDiscoveredEp ? (' (из ~' + res.maxDiscoveredEp + ')') : '') + ' • Без рекламы');
        renderRangeBar();
        renderGrid();
      }
    });
  }

  function switchSeason(targetSeason, inDrawer) {
    var sNum = parseInt(targetSeason, 10);
    if (!sNum || sNum <= 0) return;
    var seed = state.currentVideo || (state.episodes && state.episodes[0]) || (state.videos && state.videos[0]);
    if (!seed) return;

    if (inDrawer) {
      state.drawerSeason = sNum;
      var subEl = document.getElementById('tr-ep-sub');
      if (subEl) subEl.textContent = 'Загрузка ' + sNum + ' сезона...';
      renderEpDrawer();
      discoverSeries(seed, null, sNum, 1, function (res) {
        if (state.focusZone !== 'epDrawer' || state.drawerSeason !== sNum) return;
        if (res.episodes && res.episodes.length > 0) {
          state.drawerEpisodes = res.episodes;
          state.availableSeasons = res.seasons.length ? res.seasons : state.availableSeasons;
          state.epDrawerIndex = 0;
          if (state.currentVideo) {
            for (var i = 0; i < res.episodes.length; i++) {
              if (res.episodes[i].id === state.currentVideo.id) { state.epDrawerIndex = i; break; }
            }
          }
          renderEpDrawer();
        } else {
          showToast(sNum + ' сезон не найден');
        }
      });
      return;
    }

    showToast('Загрузка ' + sNum + ' сезона...');
    setStatus('Загрузка ' + sNum + ' сезона...');
    discoverSeries(seed, null, sNum, 1, function (res) {
      if (!res.episodes || !res.episodes.length) {
        showToast(sNum + ' сезон не найден');
        return;
      }
      state.activeCategory = 'series';
      state.seriesTitle = res.title;
      state.availableSeasons = res.seasons;
      state.activeSeason = res.activeSeason;
      state.episodeRanges = res.ranges || [];
      state.activeRangeStart = res.activeRangeStart || 1;
      state.rangeBarIndex = 0;
      state.videos = res.episodes;
      state.episodes = res.episodes;
      state.hasNext = false;
      state.gridIndex = res.epIndex >= 0 ? res.epIndex : 0;
      state.currentEpIndex = state.gridIndex;
      state.focusZone = 'grid';

      var titleEl = document.getElementById('tr-title');
      if (titleEl) titleEl.textContent = 'Серии: ' + res.title;
      setStatus('Сезон ' + sNum + ' • Серий: ' + res.episodes.length + ' • Без рекламы');
      renderSeasonBar();
      renderRangeBar();
      renderGrid();
      renderInfoBar();
    });
  }

  function openSeriesInGrid(video) {
    if (!video) return;
    showToast('Поиск серий и сезонов...');
    setStatus('Поиск серий и сезонов...');
    discoverSeries(video, null, null, null, function (res) {
      var eps = res.episodes || [];
      if (eps.length <= 1 && (!res.seasons || res.seasons.length <= 1)) {
        setStatus('Видео: ' + state.videos.length + ' • Без рекламы');
        showToast('Серии для этого видео не найдены');
        return;
      }
      hideHome();
      state.activeCategory = 'series';
      state.seriesTitle = res.title;
      state.availableSeasons = res.seasons || [];
      state.activeSeason = res.activeSeason || 1;
      state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
      state.episodeRanges = res.ranges || [];
      state.activeRangeStart = res.activeRangeStart || 1;
      state.rangeBarIndex = 0;
      for (var ri = 0; ri < state.episodeRanges.length; ri++) {
        if (state.episodeRanges[ri].start === state.activeRangeStart) { state.rangeBarIndex = ri; break; }
      }
      state.videos = eps;
      state.hasNext = false;
      state.episodes = eps;
      state.gridIndex = res.epIndex >= 0 ? res.epIndex : 0;
      state.currentEpIndex = state.gridIndex;
      state.focusZone = 'grid';

      var titleEl = document.getElementById('tr-title');
      if (titleEl) titleEl.textContent = 'Серии: ' + res.title;
      var sp = document.getElementById('tr-search-panel');
      if (sp) sp.classList.remove('visible');
      updateInfoBarVisibility();
      setStatus((state.availableSeasons.length > 1 ? ('Сезонов: ' + state.availableSeasons.length + ' • ') : '') + 'Серий: ' + eps.length + (res.maxDiscoveredEp > eps.length ? (' (из ~' + res.maxDiscoveredEp + ')') : '') + ' • Без рекламы');
      showToast('Найдено серий: ' + eps.length + (res.maxDiscoveredEp > eps.length ? (' / ~' + res.maxDiscoveredEp) : '') + (state.availableSeasons.length > 1 ? (' (сезонов: ' + state.availableSeasons.length + ')') : ''));
      renderSidebar();
      renderSeasonBar();
      renderRangeBar();
      renderGrid();
      renderInfoBar();
    });
  }

  function openAuthorChannel(video) {
    if (!video || !video.author || !video.author.id) {
      showToast('У этого видео нет канала автора');
      return;
    }
    if (state.focusZone === 'player') closePlayer(true);
    state.channelId = video.author.id;
    state.channelName = video.author.name || 'Автор';
    state.focusZone = 'grid';
    loadCategory('channel', 1, true);
  }

  function playVideo(video) {
    if (!video || !video.id || keepDub(video)) return;
    state.playReq = (state.playReq || 0) + 1;
    state.currentVideo = video;
    state.currentIsLive = Boolean(video.is_livestream);
    saveHistory(video);
    showToast('Загрузка потока...');

    var existingEpIdx = -1;
    for (var ei = 0; ei < state.episodes.length; ei++) {
      if (state.episodes[ei] && state.episodes[ei].id === video.id) {
        existingEpIdx = ei;
        break;
      }
    }
    if (existingEpIdx !== -1) {
      state.currentEpIndex = existingEpIdx;
    } else {
      state.episodes = [video];
      state.currentEpIndex = 0;
      state.seriesTitle = '';
      state.availableSeasons = [];
      state.activeSeason = null;
      state.episodeRanges = [];
      state.activeRangeStart = 1;
    }

    fetch('https://rutube.ru/api/play/options/' + video.id + '/?no_404=true&referer=https://rutube.ru', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var vodUrl = (data && data.video_balancer && data.video_balancer.m3u8) ? data.video_balancer.m3u8 : '';
        var liveUrl = (data && data.live_streams && data.live_streams.hls && data.live_streams.hls.length > 0 && data.live_streams.hls[0].url)
          ? data.live_streams.hls[0].url
          : '';
        var m3u8 = vodUrl || liveUrl;
        if (!m3u8) {
          showToast('Видео недоступно или требует подписки');
          return;
        }
        if (!vodUrl && liveUrl) state.currentIsLive = true;
        openPlayer(video, m3u8);
        setupCaptions(data);

        if (!state.currentIsLive && (state.episodes.length <= 1 || existingEpIdx === -1)) {
          discoverSeries(video, data, null, null, function (res) {
            if (!state.currentVideo || state.currentVideo.id !== video.id) return;
            state.episodes = res.episodes;
            state.currentEpIndex = res.epIndex;
            state.seriesTitle = res.title;
            state.availableSeasons = res.seasons || [];
            state.activeSeason = res.activeSeason || 1;
            state.episodeRanges = res.ranges || [];
            state.activeRangeStart = res.activeRangeStart || 1;
            if (state.focusZone === 'epDrawer' && (!state.drawerEpisodes || !state.drawerEpisodes.length)) {
              state.drawerEpisodes = res.episodes.slice();
              state.drawerSeason = state.activeSeason;
            }
            renderOsdActions();
            if (state.focusZone === 'epDrawer') renderEpDrawer();
          });
        }
      })
      .catch(function () {
        showToast('Ошибка получения видеопотока');
      });
  }

  function openPlayer(video, m3u8Url) {
    state.focusZone = 'player';
    state.osdFocused = false;
    state.osdBtnIndex = 0;
    state.qualityList = [];
    state.currentLevel = -1;
    state.speedIndex = 0;
    state.lastPosSaveTs = 0;

    var wrap = document.getElementById('tr-player-wrap');
    var videoEl = document.getElementById('tr-video');
    document.getElementById('tr-osd-title').textContent = video.title || '';
    document.getElementById('tr-progress-fill').style.width = '0%';
    wrap.classList.add('visible');
    setSpinner(true);
    renderOsdActions();
    showOsd();

    var saved = (!state.currentIsLive) ? getSavedPosition(video.id) : null;
    var resumeApplied = false;

    function applyResumeIfReady() {
      if (resumeApplied || state.currentIsLive || !saved || !saved.pos) return;
      if (videoEl.duration && !isNaN(videoEl.duration) && videoEl.duration > 120 && saved.pos > 15 && saved.pos < videoEl.duration - 30) {
        resumeApplied = true;
        try {
          videoEl.currentTime = saved.pos;
          showToast('Продолжение с ' + formatDuration(saved.pos));
        } catch (e) {}
      }
    }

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
          if (state.prefQuality > 0 && state.qualityList.length > 0) {
            var bestIdx = -1;
            var bestDiff = 99999;
            for (var qi = 0; qi < state.qualityList.length; qi++) {
              var qh = state.qualityList[qi].height || 0;
              var qDiff = Math.abs(qh - state.prefQuality);
              if (qDiff < bestDiff) {
                bestDiff = qDiff;
                bestIdx = qi;
              }
            }
            if (bestIdx !== -1) {
              state.currentLevel = bestIdx;
              hls.currentLevel = bestIdx;
            }
          }
          renderOsdActions();
          videoEl.playbackRate = SPEEDS[state.speedIndex];
          var p = videoEl.play();
          if (p && p.catch) p.catch(function () {});
        });
        videoEl.addEventListener('loadedmetadata', applyResumeIfReady, { once: true });
        hls.on(window.Hls.Events.ERROR, function (ev, data) {
          if (data && data.fatal) {
            if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
            else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
            else {
              setSpinner(false);
              showToast('Сбой воспроизведения видео');
            }
          }
        });
        state.hls = hls;
      } else {
        videoEl.src = m3u8Url;
        videoEl.addEventListener('loadedmetadata', applyResumeIfReady, { once: true });
        var p2 = videoEl.play();
        if (p2 && p2.catch) p2.catch(function () {});
      }
    });
  }

  function closePlayer(silent) {
    state.playReq = (state.playReq || 0) + 1;
    closePick();
    selectCaption(null);
    var videoEl = document.getElementById('tr-video');
    if (state.currentVideo && !state.currentIsLive && videoEl && videoEl.duration) {
      setSavedPosition(state.currentVideo.id, videoEl.currentTime, videoEl.duration);
    }
    try { videoEl.pause(); } catch (e) {}
    videoEl.removeAttribute('src');
    if (state.hls) {
      try { state.hls.destroy(); } catch (e) {}
      state.hls = null;
    }
    setSpinner(false);
    var drawer = document.getElementById('tr-ep-drawer');
    if (drawer) drawer.classList.remove('visible');
    document.getElementById('tr-player-wrap').classList.remove('visible');
    if (!silent) {
      state.focusZone = state.homeOpen ? 'home' : 'grid';
      if (state.homeOpen) renderHome(); else renderGrid();
    }
  }

  function renderEpDrawer() {
    var drawer = document.getElementById('tr-ep-drawer');
    var list = document.getElementById('tr-ep-list');
    var sub = document.getElementById('tr-ep-sub');
    var seasonsEl = document.getElementById('tr-ep-seasons');
    if (!drawer || !list) return;

    if (state.focusZone !== 'epDrawer') {
      drawer.classList.remove('visible');
      return;
    }
    drawer.classList.add('visible');

    var curSeason = state.drawerSeason || state.activeSeason || 1;
    var epsToShow = (state.drawerEpisodes && state.drawerEpisodes.length) ? state.drawerEpisodes : state.episodes;

    if (seasonsEl) {
      if (state.availableSeasons && state.availableSeasons.length > 1) {
        seasonsEl.classList.add('visible');
        seasonsEl.innerHTML = '';
        for (var si = 0; si < state.availableSeasons.length; si++) {
          var sNum = state.availableSeasons[si];
          var sp = document.createElement('div');
          sp.className = 'tr-ep-sp' + (sNum === curSeason ? ' active' : '');
          sp.textContent = sNum + ' сезон';
          seasonsEl.appendChild(sp);
        }
      } else {
        seasonsEl.classList.remove('visible');
        seasonsEl.innerHTML = '';
      }
    }

    if (sub) {
      var seasonTag = (state.availableSeasons && state.availableSeasons.length > 1) ? ('Сезон ' + curSeason + '  •  ') : '';
      sub.textContent = seasonTag + 'Серий: ' + epsToShow.length;
    }

    list.innerHTML = '';
    var focusedItem = null;
    for (var i = 0; i < epsToShow.length; i++) {
      var ep = epsToShow[i];
      var isCurrent = (state.currentVideo && ep.id === state.currentVideo.id);
      var isFocused = (state.epDrawerIndex === i);
      var el = document.createElement('div');
      el.className = 'tr-ep-item' + (isCurrent ? ' active' : '') + (isFocused ? ' focused' : '');

      var epLabel = formatEpisodeLabel(ep, i);
      var badgeText = '';
      if (isCurrent) {
        badgeText = '● Сейчас';
      } else {
        var saved = getSavedPosition(ep.id);
        var dur = formatDuration(ep.duration);
        if (saved && saved.pos > 15) badgeText = '↺ ' + formatDuration(saved.pos) + (dur ? ' / ' + dur : '');
        else if (dur) badgeText = dur;
      }

      el.innerHTML = [
        '<div class="tr-ep-top">',
        '  <span>' + escHtml(epLabel) + '</span>',
        '  <span class="tr-ep-badge">' + escHtml(badgeText) + '</span>',
        '</div>',
        '<div class="tr-ep-title">' + escHtml(ep.title || '') + '</div>'
      ].join('');
      list.appendChild(el);
      if (isFocused) focusedItem = el;
    }
    if (focusedItem) ensureVisible(list, focusedItem);
  }

  function openEpDrawer() {
    if ((!state.episodes || state.episodes.length <= 1) && (!state.availableSeasons || state.availableSeasons.length <= 1)) {
      showToast('Список серий недоступен');
      return;
    }
    state.drawerSeason = state.activeSeason || 1;
    state.drawerEpisodes = state.episodes.slice();
    state.focusZone = 'epDrawer';
    state.epDrawerIndex = state.currentEpIndex >= 0 ? state.currentEpIndex : 0;
    renderEpDrawer();
  }

  function closeEpDrawer() {
    state.focusZone = 'player';
    renderEpDrawer();
    showOsd();
  }

  function playEpisodeAt(index) {
    if (!state.episodes || index < 0 || index >= state.episodes.length) return;
    state.currentEpIndex = index;
    var target = state.episodes[index];
    for (var i = 0; i < state.videos.length; i++) {
      if (state.videos[i].id === target.id) {
        state.gridIndex = i;
        break;
      }
    }
    playVideo(target);
  }

  function showOsd() {
    var osd = document.getElementById('tr-osd');
    if (!osd) return;
    osd.classList.add('visible');
    clearTimeout(state.osdTimer);
    if (!state.osdFocused) {
      state.osdTimer = setTimeout(function () {
        if (!state.osdFocused) osd.classList.remove('visible');
      }, 4500);
    }
  }

  function renderOsdActions() {
    var wrap = document.getElementById('tr-osd-actions');
    var v = document.getElementById('tr-video');
    if (!wrap) return;
    var qLabel = state.currentLevel === -1
      ? 'Авто'
      : (state.qualityList[state.currentLevel] ? state.qualityList[state.currentLevel].height + 'p' : 'Авто');
    var playLabel = (v && v.paused) ? '▶ Плей' : '⏸ Пауза';
    var spdLabel = SPEEDS[state.speedIndex] + 'x';
    var hasSeries = (state.episodes && state.episodes.length > 1) || (state.availableSeasons && state.availableSeasons.length > 1);
    var isFav = isSeriesFavorite(state.currentVideo);
    var sleepLabel = state.sleepMinutes > 0 ? ('🌙 ' + state.sleepMinutes + 'м') : '🌙 Сон';

    var actions = [{ id: 'playPause', label: playLabel }];
    if (hasSeries && (state.currentEpIndex > 0 || (state.availableSeasons && state.availableSeasons.indexOf(state.activeSeason) > 0))) {
      actions.push({ id: 'prevEp', label: '⏮ Пред.' });
    }
    if (hasSeries && (state.currentEpIndex + 1 < state.episodes.length || (state.availableSeasons && state.availableSeasons.indexOf(state.activeSeason) !== -1 && state.availableSeasons.indexOf(state.activeSeason) + 1 < state.availableSeasons.length))) {
      actions.push({ id: 'nextEp', label: '⏭ След.' });
    }
    if (!state.currentIsLive) {
      actions.push({ id: 'skipIntro', label: '⏩ +85с' });
    }
    if (hasSeries) {
      actions.push({ id: 'epList', label: '📋 Серии (' + (state.currentEpIndex + 1) + '/' + state.episodes.length + ')' });
    }
    actions.push({ id: 'fav', label: isFav ? '★ В избр.' : '☆ Избр.' });
    actions.push({ id: 'restart', label: '⏮ С начала' });
    if (!state.currentIsLive) {
      actions.push({ id: 'voice', label: '🎙 Озвучка' });
      actions.push({ id: 'subs', label: '💬 Субтитры' });
    }
    actions.push({ id: 'quality', label: '📺 ' + qLabel });
    actions.push({ id: 'speed', label: '⚡ ' + spdLabel });
    actions.push({ id: 'sleep', label: sleepLabel });
    actions.push({ id: 'channel', label: '👤 Канал' });
    if (!hasSeries) {
      actions.push({ id: 'nextGrid', label: '⏭ Следующее' });
    }

    state.osdActions = actions;
    if (state.osdBtnIndex >= actions.length) {
      state.osdBtnIndex = actions.length - 1;
    }

    wrap.innerHTML = '';
    for (var i = 0; i < actions.length; i++) {
      var b = document.createElement('div');
      b.className = 'tr-osd-btn' + (state.osdFocused && state.osdBtnIndex === i ? ' focused' : '');
      b.textContent = actions[i].label;
      wrap.appendChild(b);
    }
  }

  function onVideoTimeUpdate() {
    var v = document.getElementById('tr-video');
    var fill = document.getElementById('tr-progress-fill');
    var timeEl = document.getElementById('tr-osd-time');
    if (!v || !timeEl) return;

    if (state.currentIsLive) {
      if (fill) fill.style.width = '100%';
      timeEl.textContent = '● ПРЯМОЙ ЭФИР';
      return;
    }

    if (!v.duration || isNaN(v.duration)) return;
    var pct = Math.min(100, Math.max(0, (v.currentTime / v.duration) * 100));
    if (fill) fill.style.width = pct + '%';

    var qText = state.currentLevel === -1
      ? 'Авто'
      : (state.qualityList[state.currentLevel] ? state.qualityList[state.currentLevel].height + 'p' : 'Авто');
    timeEl.textContent = formatDuration(v.currentTime) + ' / ' + formatDuration(v.duration) + '  |  ' + qText + '  |  ' + SPEEDS[state.speedIndex] + 'x';

    var now = Date.now();
    if (state.currentVideo && now - state.lastPosSaveTs > 5000) {
      state.lastPosSaveTs = now;
      setSavedPosition(state.currentVideo.id, v.currentTime, v.duration);
    }
  }

  function playPrevVideo() {
    if (state.episodes && state.episodes.length > 0) {
      if (state.currentEpIndex > 0) {
        var prevEp = state.episodes[state.currentEpIndex - 1];
        showToast('Предыдущая: ' + formatEpisodeLabel(prevEp, state.currentEpIndex - 1));
        playEpisodeAt(state.currentEpIndex - 1);
        return;
      }
      if (state.availableSeasons && state.availableSeasons.length > 1 && state.activeSeason) {
        var sIdx = state.availableSeasons.indexOf(state.activeSeason);
        if (sIdx > 0) {
          var prevSeason = state.availableSeasons[sIdx - 1];
          var seed = state.currentVideo || state.episodes[0];
          showToast('Переход к ' + prevSeason + ' сезону...');
          discoverSeries(seed, null, prevSeason, function (res) {
            if (res.episodes && res.episodes.length > 0) {
              state.episodes = res.episodes;
              state.activeSeason = res.activeSeason;
              state.seriesTitle = res.title;
              state.availableSeasons = res.seasons || state.availableSeasons;
              if (state.activeCategory === 'series') {
                state.videos = res.episodes;
                var titleEl = document.getElementById('tr-title');
                if (titleEl) titleEl.textContent = 'Серии: ' + res.title;
                renderSeasonBar();
                renderGrid();
              }
              playEpisodeAt(res.episodes.length - 1);
            } else {
              showToast('Предыдущий сезон недоступен');
            }
          });
          return;
        }
      }
      if (state.episodes.length > 1) {
        showToast('Это первая серия');
        return;
      }
    }
    if (state.gridIndex > 0 && state.videos.length) {
      state.gridIndex--;
      playVideo(state.videos[state.gridIndex]);
    }
  }

  function advanceToNextSeason(seed) {
    if (state.availableSeasons && state.availableSeasons.length > 1 && state.activeSeason) {
      var sIdx = state.availableSeasons.indexOf(state.activeSeason);
      if (sIdx !== -1 && sIdx + 1 < state.availableSeasons.length) {
        var nextSeason = state.availableSeasons[sIdx + 1];
        showToast('Переход к ' + nextSeason + ' сезону...');
        discoverSeries(seed, null, nextSeason, 1, function (res) {
          if (res.episodes && res.episodes.length > 0) {
            state.episodes = res.episodes;
            state.activeSeason = res.activeSeason;
            state.seriesTitle = res.title;
            state.availableSeasons = res.seasons || state.availableSeasons;
            state.episodeRanges = res.ranges || [];
            state.activeRangeStart = res.activeRangeStart || 1;
            if (state.activeCategory === 'series') {
              state.videos = res.episodes;
              var titleEl = document.getElementById('tr-title');
              if (titleEl) titleEl.textContent = 'Серии: ' + res.title;
              renderSeasonBar();
              renderRangeBar();
              renderGrid();
            }
            playEpisodeAt(0);
          } else {
            showToast('Это последняя серия');
            closePlayer(false);
          }
        });
        return true;
      }
    }
    return false;
  }

  function playNextVideo() {
    if (state.episodes && state.episodes.length > 0) {
      if (state.currentEpIndex + 1 < state.episodes.length) {
        var nextEp = state.episodes[state.currentEpIndex + 1];
        showToast('Следующая: ' + formatEpisodeLabel(nextEp, state.currentEpIndex + 1));
        playEpisodeAt(state.currentEpIndex + 1);
        return;
      }
      var seed = state.currentVideo || state.episodes[state.episodes.length - 1];
      var curInfo = parseSeriesInfo(seed && seed.title);
      if (!state.currentIsLive && curInfo && curInfo.episode > 0) {
        var meta = getSeriesKeyAndBase(seed, null);
        var cached = state.seriesCache[meta.seriesKey];
        var sData = cached && cached.bySeasonData && cached.bySeasonData[state.activeSeason || 1];
        if (!sData || !sData.reachedEnd) {
          var wantEp = curInfo.episode + 1;
          showToast('Загрузка ' + wantEp + ' серии...');
          discoverSeries(seed, null, state.activeSeason || 1, wantEp, function (res) {
            var nextIdx = -1;
            if (res.episodes && res.episodes.length) {
              for (var i = 0; i < res.episodes.length; i++) {
                var ei = parseSeriesInfo(res.episodes[i].title);
                if (ei && ei.episode >= wantEp) { nextIdx = i; break; }
              }
            }
            if (nextIdx !== -1) {
              state.episodes = res.episodes;
              state.episodeRanges = res.ranges || state.episodeRanges;
              state.activeRangeStart = res.activeRangeStart || state.activeRangeStart;
              if (state.activeCategory === 'series') {
                state.videos = res.episodes;
                renderRangeBar();
                renderGrid();
              }
              playEpisodeAt(nextIdx);
            } else if (!advanceToNextSeason(seed)) {
              showToast('Это последняя доступная серия');
              closePlayer(false);
            }
          });
          return;
        }
      }
      if (advanceToNextSeason(seed)) return;
      if (state.episodes.length > 1) {
        showToast('Это последняя доступная серия');
        closePlayer(false);
        return;
      }
    }
    if (!state.videos.length) {
      closePlayer(false);
      return;
    }
    if (state.gridIndex + 1 < state.videos.length) {
      state.gridIndex++;
      playVideo(state.videos[state.gridIndex]);
    } else {
      showToast('Конец списка');
      closePlayer(false);
    }
  }

  function onVideoEnded() {
    if (state.currentVideo && !state.currentIsLive) {
      setSavedPosition(state.currentVideo.id, 99999999, 100);
    }
    if (!state.currentIsLive && state.episodes && state.episodes.length > 0) {
      var curInfo = parseSeriesInfo(state.currentVideo && state.currentVideo.title);
      if (state.episodes.length > 1 || (curInfo && curInfo.episode > 0)) {
        playNextVideo();
        return;
      }
    }
    if (!state.currentIsLive && state.gridIndex + 1 < state.videos.length) {
      showToast('Следующее видео...');
      playNextVideo();
    } else {
      closePlayer(false);
    }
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
    savePrefQuality(next === -1 ? 0 : (state.qualityList[next].height || 0));
    var label = next === -1 ? 'Авто' : state.qualityList[next].height + 'p';
    showToast('Качество: ' + label);
    renderOsdActions();
    onVideoTimeUpdate();
    showOsd();
  }

  function cycleSleepTimer() {
    clearTimeout(state.sleepTimer);
    var opts = [0, 30, 60, 90];
    var idx = opts.indexOf(state.sleepMinutes);
    var nextMin = opts[(idx + 1) % opts.length];
    state.sleepMinutes = nextMin;
    if (nextMin > 0) {
      state.sleepTimer = setTimeout(function () {
        state.sleepMinutes = 0;
        showToast('Таймер сна сработал');
        if (state.focusZone === 'player' || state.focusZone === 'epDrawer' || state.focusZone === 'pickMenu') {
          closePlayer(false);
        }
      }, nextMin * 60 * 1000);
      showToast('Таймер сна: ' + nextMin + ' мин');
    } else {
      showToast('Таймер сна выключен');
    }
    renderOsdActions();
    showOsd();
  }

  function cycleSpeed() {
    var v = document.getElementById('tr-video');
    state.speedIndex = (state.speedIndex + 1) % SPEEDS.length;
    var spd = SPEEDS[state.speedIndex];
    if (v) v.playbackRate = spd;
    showToast('Скорость: ' + spd + 'x');
    renderOsdActions();
    onVideoTimeUpdate();
    showOsd();
  }

  function activateOsdButton() {
    var v = document.getElementById('tr-video');
    var act = state.osdActions && state.osdActions[state.osdBtnIndex];
    if (!act) return;
    if (act.id === 'playPause') {
      if (v.paused) v.play();
      else v.pause();
      renderOsdActions();
      showOsd();
    } else if (act.id === 'prevEp') {
      playPrevVideo();
    } else if (act.id === 'nextEp' || act.id === 'nextGrid') {
      playNextVideo();
    } else if (act.id === 'skipIntro') {
      if (v && !state.currentIsLive) {
        v.currentTime = Math.min((v.duration || 999999) - 2, v.currentTime + 85);
        showToast('Пропуск заставки +85 сек');
        onVideoTimeUpdate();
        showOsd();
      }
    } else if (act.id === 'epList') {
      openEpDrawer();
    } else if (act.id === 'fav') {
      var added = toggleFavorite(state.currentVideo);
      showToast(added ? 'Добавлено в избранное ⭐' : 'Удалено из избранного');
      renderOsdActions();
      renderGrid();
      showOsd();
    } else if (act.id === 'restart') {
      v.currentTime = 0;
      showToast('С начала');
      showOsd();
    } else if (act.id === 'voice') {
      openVoiceMenu();
    } else if (act.id === 'subs') {
      openSubMenu();
    } else if (act.id === 'quality') {
      cycleQuality(1);
    } else if (act.id === 'speed') {
      cycleSpeed();
    } else if (act.id === 'sleep') {
      cycleSleepTimer();
    } else if (act.id === 'channel') {
      openAuthorChannel(state.currentVideo);
    }
  }

  function seekWithAcceleration(dir) {
    var v = document.getElementById('tr-video');
    if (!v || state.currentIsLive) {
      showOsd();
      return;
    }
    var now = Date.now();
    if (now - state.seekStepTs < 900) state.seekAccelCount++;
    else state.seekAccelCount = 0;
    state.seekStepTs = now;

    var delta = 15;
    if (state.seekAccelCount >= 5) delta = 60;
    else if (state.seekAccelCount >= 2) delta = 30;

    v.currentTime = Math.max(0, Math.min(v.duration || 999999, v.currentTime + dir * delta));
    showToast((dir > 0 ? '+' : '-') + delta + ' сек');
    onVideoTimeUpdate();
    showOsd();
  }

  function handlePlayerKey(code) {
    var v = document.getElementById('tr-video');
    if (code === 10009 || code === 27 || code === 8 || code === 413) {
      if (state.osdFocused) {
        state.osdFocused = false;
        renderOsdActions();
        showOsd();
      } else {
        closePlayer(false);
      }
      return;
    }
    if (code === 10252 || code === 415 || code === 19 || code === 32) {
      if (v.paused) v.play();
      else v.pause();
      renderOsdActions();
      showOsd();
      return;
    }
    if (code === 10232) {
      playPrevVideo();
      return;
    }
    if (code === 10233) {
      playNextVideo();
      return;
    }
    if (code === 412) {
      seekWithAcceleration(-1);
      return;
    }
    if (code === 417) {
      seekWithAcceleration(1);
      return;
    }

    if (state.osdFocused) {
      var len = (state.osdActions && state.osdActions.length) ? state.osdActions.length : 1;
      if (code === 37) {
        state.osdBtnIndex = (state.osdBtnIndex + len - 1) % len;
        renderOsdActions();
        showOsd();
      } else if (code === 39) {
        state.osdBtnIndex = (state.osdBtnIndex + 1) % len;
        renderOsdActions();
        showOsd();
      } else if (code === 40) {
        state.osdFocused = false;
        renderOsdActions();
        showOsd();
      } else if (code === 13) {
        activateOsdButton();
      }
      return;
    }

    if (code === 38) {
      state.osdFocused = true;
      renderOsdActions();
      showOsd();
      return;
    }
    if (code === 37) {
      seekWithAcceleration(-1);
      return;
    }
    if (code === 39) {
      seekWithAcceleration(1);
      return;
    }
    if (code === 13) {
      if (v.paused) v.play();
      else v.pause();
      renderOsdActions();
      showOsd();
      return;
    }
    showOsd();
  }

  function getKbRowLength(rowIndex) {
    if (rowIndex === 0) return getChipsList().length;
    var layout = state.kbLang === 'RU' ? KB_RU : KB_EN;
    return layout[rowIndex - 1].length;
  }

  function handleKeyboardKey(code) {
    var layout = state.kbLang === 'RU' ? KB_RU : KB_EN;
    var totalRows = layout.length + 1;
    var queryChanged = false;
    if (code === 10009 || code === 27 || code === 8) {
      state.focusZone = 'sidebar';
      renderSidebar();
      renderKeyboard();
      return;
    }
    if (code === 38) {
      if (state.kbRow > 0) {
        state.kbRow--;
        state.kbCol = Math.min(state.kbCol, getKbRowLength(state.kbRow) - 1);
      }
    } else if (code === 40) {
      if (state.kbRow < totalRows - 1) {
        state.kbRow++;
        state.kbCol = Math.min(state.kbCol, getKbRowLength(state.kbRow) - 1);
      } else if (state.videos.length > 0) {
        state.kbCollapsed = true;
        state.focusZone = 'grid';
      }
    } else if (code === 37) {
      if (state.kbCol > 0) state.kbCol--;
      else state.focusZone = 'sidebar';
    } else if (code === 39) {
      if (state.kbCol < getKbRowLength(state.kbRow) - 1) state.kbCol++;
    } else if (code === 13) {
      if (state.kbRow === 0) {
        var chips = getChipsList();
        state.searchQuery = chips[state.kbCol] || '';
        if (state.searchQuery.trim()) {
          saveRecentSearch(state.searchQuery);
          state.kbCollapsed = true;
          loadCategory('search', 1, true);
          state.focusZone = 'grid';
        }
      } else {
        var key = layout[state.kbRow - 1][state.kbCol];
        if (key === '⌫') {
          state.searchQuery = state.searchQuery.slice(0, -1);
          queryChanged = true;
        } else if (key === 'ПРОБЕЛ') {
          state.searchQuery += ' ';
          queryChanged = true;
        } else if (key === 'сезон' || key === 'серия') {
          if (state.searchQuery && !/\s$/.test(state.searchQuery)) {
            state.searchQuery += ' ';
          }
          state.searchQuery += key + ' ';
          queryChanged = true;
        } else if (key === 'ОЧИСТИТЬ') {
          state.searchQuery = '';
          queryChanged = true;
        } else if (key === 'EN' || key === 'RU') {
          state.kbLang = key;
          state.kbCol = 0;
        } else if (key === 'ИСКАТЬ') {
          if (state.searchQuery.trim()) {
            saveRecentSearch(state.searchQuery);
            state.kbCollapsed = true;
            loadCategory('search', 1, true);
            state.focusZone = 'grid';
          } else {
            showToast('Введите текст для поиска');
          }
        } else {
          state.searchQuery += key;
          queryChanged = true;
        }
      }
    }
    if (queryChanged) scheduleAutocomplete();
    renderSidebar();
    renderKeyboard();
    renderGrid();
  }

  function exitTizenApp() {
    try {
      if (window.tizen && window.tizen.application) {
        window.tizen.application.getCurrentApplication().exit();
        return;
      }
    } catch (e) {}
    try { window.close(); } catch (e2) {}
    try { window.history.back(); } catch (e3) {}
  }

  function openExitModal() {
    state.prevFocusZone = state.focusZone;
    state.focusZone = 'exitModal';
    state.exitModalIndex = 0;
    renderExitModal();
  }

  function handleExitModalKey(code) {
    if (code === 10009 || code === 27 || code === 8) {
      state.focusZone = state.prevFocusZone || 'sidebar';
      renderExitModal();
      renderSidebar();
      renderGrid();
      return;
    }
    if (code === 38) {
      state.exitModalIndex = (state.exitModalIndex + EXIT_OPTIONS.length - 1) % EXIT_OPTIONS.length;
      renderExitModal();
    } else if (code === 40) {
      state.exitModalIndex = (state.exitModalIndex + 1) % EXIT_OPTIONS.length;
      renderExitModal();
    } else if (code === 13) {
      var opt = EXIT_OPTIONS[state.exitModalIndex];
      if (opt.id === 'tizenbrew') {
        if (window.history.length > 1) window.history.back();
        else exitTizenApp();
      } else if (opt.id === 'close') {
        exitTizenApp();
      } else {
        state.focusZone = state.prevFocusZone || 'sidebar';
        renderExitModal();
        renderSidebar();
        renderGrid();
      }
    }
  }

  function renderCardMenu() {
    var modal = document.getElementById('tr-card-menu');
    var titleEl = document.getElementById('tr-cm-title');
    var btnsWrap = document.getElementById('tr-cm-btns');
    if (!modal || !btnsWrap) return;

    if (state.focusZone !== 'cardMenu') {
      modal.classList.remove('visible');
      return;
    }
    modal.classList.add('visible');
    if (titleEl) {
      titleEl.textContent = (state.cardMenuVideo && state.cardMenuVideo.title) ? state.cardMenuVideo.title : 'Действия';
    }
    btnsWrap.innerHTML = '';
    for (var i = 0; i < state.cardMenuOptions.length; i++) {
      var opt = state.cardMenuOptions[i];
      var btn = document.createElement('div');
      btn.className = 'tr-cm-btn' + (state.cardMenuIndex === i ? ' focused' : '');
      btn.textContent = opt.label;
      btnsWrap.appendChild(btn);
    }
  }

  function openCardMenu(video) {
    if (!video) return;
    var opts = [];
    if (video._isChannelCard) {
      opts.push({ id: 'channel', label: '👤 Открыть видео канала' });
      opts.push({
        id: 'sub',
        label: isSubscribed(video.author && video.author.id) ? '✔ Отписаться от канала' : '📌 Подписаться на канал'
      });
      opts.push({ id: 'cancel', label: 'Отмена' });
    } else {
      opts.push({ id: 'play', label: '▶ Смотреть' });
      opts.push({ id: 'series', label: '📺 Все серии и сезоны' });
      opts.push({
        id: 'fav',
        label: isSeriesFavorite(video) ? '★ Убрать из избранного' : '⭐ В избранное'
      });
      if (video.author && video.author.id) {
        opts.push({ id: 'channel', label: '👤 Канал автора' });
        opts.push({
          id: 'sub',
          label: isSubscribed(video.author.id) ? '✔ Отписаться от автора' : '📌 Подписаться на автора'
        });
      }
      if (state.activeCategory === 'history') {
        opts.push({ id: 'delHistory', label: '🗑 Удалить из истории' });
      }
      opts.push({ id: 'cancel', label: 'Отмена' });
    }
    state.cardMenuVideo = video;
    state.cardMenuOptions = opts;
    state.cardMenuIndex = 0;
    state.prevFocusZone = 'grid';
    state.focusZone = 'cardMenu';
    renderCardMenu();
  }

  function closeCardMenu() {
    state.focusZone = state.prevFocusZone || 'grid';
    renderCardMenu();
    renderGrid();
  }

  function handleCardMenuKey(code) {
    if (code === 10009 || code === 27 || code === 8) {
      closeCardMenu();
      return;
    }
    var opts = state.cardMenuOptions || [];
    if (!opts.length) {
      closeCardMenu();
      return;
    }
    if (code === 38) {
      state.cardMenuIndex = (state.cardMenuIndex + opts.length - 1) % opts.length;
      renderCardMenu();
    } else if (code === 40) {
      state.cardMenuIndex = (state.cardMenuIndex + 1) % opts.length;
      renderCardMenu();
    } else if (code === 13) {
      var picked = opts[state.cardMenuIndex];
      var vid = state.cardMenuVideo;
      state.focusZone = 'grid';
      renderCardMenu();
      if (!picked || picked.id === 'cancel' || !vid) {
        renderGrid();
        return;
      }
      if (picked.id === 'play') {
        playVideo(vid);
      } else if (picked.id === 'series') {
        openSeriesInGrid(vid);
      } else if (picked.id === 'channel') {
        openAuthorChannel(vid);
      } else if (picked.id === 'fav') {
        var added = toggleFavorite(vid);
        showToast(added ? 'Добавлено в избранное ⭐' : 'Удалено из избранного');
        if (state.activeCategory === 'favorites') {
          state.videos = state.favorites.slice();
          if (state.gridIndex >= state.videos.length) state.gridIndex = Math.max(0, state.videos.length - 1);
          setStatus('Избранное: ' + state.videos.length);
        }
        renderGrid();
      } else if (picked.id === 'sub') {
        var subAdded = toggleSub(vid.author);
        showToast(subAdded ? 'Подписка оформлена 📌' : 'Подписка отменена');
        if (state.activeCategory === 'subs') {
          loadCategory('subs', 1, true);
        } else {
          renderGrid();
        }
      } else if (picked.id === 'delHistory') {
        removeFromHistory(vid.id);
        state.videos = state.history.slice();
        if (state.gridIndex >= state.videos.length) state.gridIndex = Math.max(0, state.videos.length - 1);
        setStatus('Просмотрено: ' + state.videos.length);
        showToast('Удалено из истории');
        renderGrid();
      }
    }
  }

  function handleSeasonBarKey(code) {
    if (code === 10009 || code === 27 || code === 8) {
      state.focusZone = 'sidebar';
      renderSidebar();
      renderSeasonBar();
      return;
    }
    if (code === 40) {
      if (state.episodeRanges && state.episodeRanges.length > 1) {
        state.focusZone = 'rangeBar';
      } else {
        state.focusZone = 'grid';
      }
      renderSeasonBar();
      renderRangeBar();
      renderGrid();
    } else if (code === 37) {
      if (state.seasonBarIndex > 0) {
        state.seasonBarIndex--;
        renderSeasonBar();
      } else {
        state.focusZone = 'sidebar';
        renderSidebar();
        renderSeasonBar();
      }
    } else if (code === 39) {
      if (state.seasonBarIndex + 1 < state.availableSeasons.length) {
        state.seasonBarIndex++;
        renderSeasonBar();
      }
    } else if (code === 13) {
      var pickedSeason = state.availableSeasons[state.seasonBarIndex];
      if (pickedSeason) switchSeason(pickedSeason, false);
    }
  }

  function handleRangeBarKey(code) {
    if (code === 10009 || code === 27 || code === 8) {
      state.focusZone = 'sidebar';
      renderSidebar();
      renderRangeBar();
      return;
    }
    if (code === 38) {
      if (state.availableSeasons && state.availableSeasons.length > 1) {
        state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
        state.focusZone = 'seasonBar';
      } else {
        state.focusZone = 'sidebar';
      }
      renderSidebar();
      renderSeasonBar();
      renderRangeBar();
    } else if (code === 40) {
      state.focusZone = 'grid';
      renderRangeBar();
      renderGrid();
    } else if (code === 37) {
      if (state.rangeBarIndex > 0) {
        state.rangeBarIndex--;
        renderRangeBar();
      } else {
        state.focusZone = 'sidebar';
        renderSidebar();
        renderRangeBar();
      }
    } else if (code === 39) {
      if (state.rangeBarIndex + 1 < state.episodeRanges.length) {
        state.rangeBarIndex++;
        renderRangeBar();
      }
    } else if (code === 13) {
      var pickedRange = state.episodeRanges[state.rangeBarIndex];
      if (pickedRange) switchRange(pickedRange.start);
    }
  }

  function handleSidebarKey(code) {
    if (code === 10009 || code === 27 || code === 8) {
      openExitModal();
      return;
    }
    if (code === 38) {
      if (state.sidebarIndex > 0) state.sidebarIndex--;
    } else if (code === 40) {
      if (state.sidebarIndex < CATEGORIES.length - 1) state.sidebarIndex++;
    } else if (code === 39) {
      if (state.activeCategory === 'search') {
        state.focusZone = state.kbCollapsed && state.videos.length > 0 ? 'grid' : 'keyboard';
      } else if (state.activeCategory === 'series' && state.availableSeasons.length > 1) {
        state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
        state.focusZone = 'seasonBar';
      } else if (state.activeCategory === 'series' && state.episodeRanges.length > 1) {
        state.focusZone = 'rangeBar';
      } else if (state.videos.length > 0) {
        state.focusZone = 'grid';
      }
    } else if (code === 13) {
      var cat = CATEGORIES[state.sidebarIndex];
      if (cat.id === 'exit') {
        openExitModal();
        return;
      }
      if (cat.id === 'search') {
        state.kbCollapsed = false;
        state.kbRow = 0;
        state.kbCol = 0;
      }
      if (cat.id === 'cinema') { openHome(); return; }
      loadCategory(cat.id, 1, true);
      if (cat.id === 'search') state.focusZone = 'keyboard';
      else state.focusZone = 'grid';
    }
    renderSidebar();
    renderSeasonBar();
    renderRangeBar();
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
      } else if (state.activeCategory === 'series' && state.episodeRanges.length > 1) {
        state.focusZone = 'rangeBar';
      } else if (state.activeCategory === 'series' && state.availableSeasons.length > 1) {
        state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
        state.focusZone = 'seasonBar';
      } else if (state.activeCategory === 'search') {
        state.kbCollapsed = false;
        state.focusZone = 'keyboard';
      } else {
        state.focusZone = 'sidebar';
      }
    } else if (code === 40) {
      if (state.gridIndex + cols < state.videos.length) {
        state.gridIndex += cols;
        if (state.hasNext && state.gridIndex >= state.videos.length - 6) {
          loadCategory(state.activeCategory, state.page + 1, false);
        } else if (state.activeCategory === 'series' && state.gridIndex >= state.videos.length - 6) {
          expandSeriesNextChunk(false);
        }
      } else if (state.hasNext) {
        loadCategory(state.activeCategory, state.page + 1, false);
      } else if (state.activeCategory === 'series') {
        expandSeriesNextChunk(false);
      }
    } else if (code === 13) {
      var item = state.videos[state.gridIndex];
      if (item) {
        if (item._isChannelCard) openAuthorChannel(item);
        else if (item.is_livestream) playVideo(item);
        else openCard(item);
      }
      return;
    }
    renderSidebar();
    renderSeasonBar();
    renderRangeBar();
    renderKeyboard();
    renderGrid();
  }

  function handleEpDrawerKey(code) {
    if (code === 10009 || code === 27 || code === 8) {
      closeEpDrawer();
      return;
    }
    var epsToShow = (state.drawerEpisodes && state.drawerEpisodes.length) ? state.drawerEpisodes : state.episodes;
    if (code === 37) { // Left: previous season or close if on first / single season
      if (state.availableSeasons && state.availableSeasons.length > 1) {
        var sIdx = state.availableSeasons.indexOf(state.drawerSeason || state.activeSeason || 1);
        if (sIdx > 0) {
          switchSeason(state.availableSeasons[sIdx - 1], true);
          return;
        }
      }
      closeEpDrawer();
      return;
    }
    if (code === 39) { // Right: next season
      if (state.availableSeasons && state.availableSeasons.length > 1) {
        var sIdxR = state.availableSeasons.indexOf(state.drawerSeason || state.activeSeason || 1);
        if (sIdxR !== -1 && sIdxR + 1 < state.availableSeasons.length) {
          switchSeason(state.availableSeasons[sIdxR + 1], true);
        }
      }
      return;
    }
    if (!epsToShow || !epsToShow.length) {
      closeEpDrawer();
      return;
    }
    if (code === 38) {
      if (state.epDrawerIndex > 0) state.epDrawerIndex--;
      renderEpDrawer();
    } else if (code === 40) {
      if (state.epDrawerIndex + 1 < epsToShow.length) state.epDrawerIndex++;
      if (state.epDrawerIndex >= epsToShow.length - 3) {
        expandSeriesNextChunk(true);
      }
      renderEpDrawer();
    } else if (code === 13) {
      var targetIdx = state.epDrawerIndex;
      if (state.drawerEpisodes && state.drawerEpisodes.length) {
        state.episodes = state.drawerEpisodes.slice();
        state.activeSeason = state.drawerSeason || state.activeSeason;
        if (state.availableSeasons && state.availableSeasons.length > 1) {
          var meta = getSeriesKeyAndBase(state.episodes[0], null);
          state.seriesTitle = meta.baseTitle + ' (' + state.activeSeason + ' сезон)';
        }
      }
      state.focusZone = 'player';
      renderEpDrawer();
      playEpisodeAt(targetIdx);
    }
  }

  function handleColorHotkeys(code) {
    if (state.focusZone === 'player' || state.focusZone === 'exitModal' || state.focusZone === 'epDrawer' || state.focusZone === 'cardMenu') return false;
    if (code === 403) { // Red -> Все серии
      if (state.videos && state.videos[state.gridIndex]) {
        openSeriesInGrid(state.videos[state.gridIndex]);
      } else {
        showToast('Сначала выберите видео');
      }
      return true;
    }
    if (code === 404) { // Green -> Обновить
      loadCategory(state.activeCategory, 1, true);
      showToast('Обновлено');
      return true;
    }
    if (code === 405) { // Yellow -> Канал автора
      if (state.videos[state.gridIndex]) {
        openAuthorChannel(state.videos[state.gridIndex]);
      }
      return true;
    }
    if (code === 406) { // Blue -> Поиск
      state.sidebarIndex = 1;
      state.kbCollapsed = false;
      state.kbRow = 0;
      state.kbCol = 0;
      state.focusZone = 'keyboard';
      loadCategory('search', 1, true);
      return true;
    }
    return false;
  }

  function getDigitFromKeyCode(code) {
    if (code >= 48 && code <= 57) return String(code - 48);
    if (code >= 96 && code <= 105) return String(code - 96);
    return null;
  }

  // ===== Кинотеатр: озвучки и субтитры =====
  var DUBS = [
    ['LostFilm', /lost\s?film|лостфильм/i], ['Кубик в Кубе', /кубик\s*в\s*кубе/i],
    ['NewStudio', /new\s?studio/i], ['HDrezka', /hd\s?rezka|резка/i], ['Jaskier', /jaskier/i],
    ['AlexFilm', /alex\s?film/i], ['Кураж-Бамбей', /кураж.?бамбей/i],
    ['AniLibria', /ani\s?libria|анилибри/i], ['AniDub', /ani\s?dub|анидаб/i],
    ['Студийная Банда', /студийная\s*банда/i], ['SHIZA', /shiza/i], ['Dream Cast', /dream\s?cast/i],
    ['Дубляж', /дубл(яж|ир)/i], ['Оригинал / субтитры', /оригинал|original|субтитр|\beng\b/i]
  ];
  function detectDub(v) {
    var t = (v.title || '') + ' ' + ((v.author && v.author.name) || '');
    for (var i = 0; i < DUBS.length; i++) if (DUBS[i][1].test(t)) return DUBS[i][0];
    return 'Озвучка не указана';
  }
  function movieBase(title) {
    var n = normalizeSeriesBase(String(title || '').split(/[|(\[\/]/)[0]);
    var junk = /^(фильм|смотреть|онлайн|полностью|hd|fhd|4k|1080p|720p|19\d\d|20\d\d|дубляж|озвучка|lostfilm|hdrezka)$/;
    return n.split(' ').filter(function (w) { return !junk.test(w); }).join(' ') || n;
  }
  function isSameContent(cur, r) {
    if (isNoiseSeriesTitle(r.title)) return false;
    var diff = cur.duration ? Math.abs((r.duration || 0) - cur.duration) / cur.duration : 0;
    var a = parseSeriesInfo(cur.title), b = parseSeriesInfo(r.title);
    if (a) return Boolean(b) && a.episode === b.episode && a.season === b.season && movieBase(a.baseTitle) === movieBase(b.baseTitle) && diff < 0.15;
    if (b) return false;
    var base = movieBase(cur.title);
    if (movieBase(r.title) === base) return diff < 0.12;
    return base.length >= 5 && (' ' + normalizeSeriesBase(r.title) + ' ').indexOf(' ' + base + ' ') !== -1 && diff < 0.03;
  }

  function openPick(title, items) {
    state.pick = { title: title, items: items, index: 0, back: state.focusZone };
    state.focusZone = 'pickMenu';
    renderPick();
  }
  function renderPick() {
    var box = document.getElementById('tr-pick');
    if (!box) {
      box = document.createElement('div');
      box.id = 'tr-pick';
      box.style.cssText = 'position:fixed;top:0;right:0;bottom:0;width:38rem;overflow-y:auto;padding:2rem 1.8rem;background:rgba(9,13,22,.97);border-left:1px solid rgba(148,163,184,.2);box-shadow:-1rem 0 3rem rgba(0,0,0,.6);color:#f8fafc;z-index:1000000;font-size:1.2rem';
      document.getElementById('tr-root').appendChild(box);
    }
    box.style.display = 'block';
    box.innerHTML = '<div style="font-size:1.6rem;font-weight:700;margin-bottom:1.2rem;padding-bottom:.8rem;border-bottom:1px solid rgba(148,163,184,.18)">' + escHtml(state.pick.title) + '</div>' +
      state.pick.items.map(function (it, i) {
        var on = i === state.pick.index;
        return '<div style="padding:.85rem 1rem;margin-bottom:.45rem;border-radius:.6rem;border-left:.3rem solid ' + (on ? '#38bdf8' : 'transparent') + ';background:' + (on ? 'rgba(2,132,199,.35)' : 'rgba(30,41,59,.45)') + '">' +
          '<div style="font-weight:' + (on ? '700' : '500') + ';color:' + (on ? '#fff' : '#e2e8f0') + '">' + escHtml(it.label) + '</div>' +
          (it.sub ? '<div style="opacity:.7;font-size:.95rem;margin-top:.2rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml(it.sub) + '</div>' : '') + '</div>';
      }).join('');
    var el = box.children[state.pick.index + 1];
    if (el) ensureVisible(box, el);
  }
  function closePick() {
    var box = document.getElementById('tr-pick');
    if (box) box.style.display = 'none';
    if (state.focusZone === 'pickMenu') state.focusZone = state.pick.back;
  }
  function handlePickKey(code) {
    var n = state.pick.items.length;
    if (code === 38 || code === 40) {
      state.pick.index = (state.pick.index + (code === 40 ? 1 : n - 1)) % n;
      renderPick();
    } else if (code === 13) {
      var it = state.pick.items[state.pick.index];
      closePick();
      it.run();
      if (state.focusZone === 'player') showOsd();
    } else if (code === 10009 || code === 27 || code === 8 || code === 37) {
      closePick();
      showOsd();
    }
  }

  function switchVersion(video) {
    var v = document.getElementById('tr-video');
    var pos = v.currentTime, dur = v.duration;
    closePlayer(true);
    setSavedPosition(video.id, pos, dur);
    state.episodes = [];
    playVideo(video);
  }
  function seriesKey(v) { var i = parseSeriesInfo(v.title); return i ? movieBase(i.baseTitle) : ''; }
  function dubMap() { try { return JSON.parse(readPref('tr_dubmap') || '{}'); } catch (e) { return {}; } }
  function lockDub(video, dub) {
    var k = seriesKey(video), m = dubMap();
    if (!k || dub === 'Озвучка не указана') return;
    m[k] = dub;
    writePref('tr_dubmap', JSON.stringify(m));
  }
  function findVersions(cur) {
    var info = parseSeriesInfo(cur.title);
    var q = info ? info.baseTitle + ' ' + info.season + ' сезон ' + info.episode + ' серия' : movieBase(cur.title);
    return Promise.all(['', ' озвучка', ' дубляж'].map(function (tail) {
      return safeFetchJson('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(q + tail) + '&page=1&limit=50');
    })).then(function (res) {
      var seen = {}, perDub = {}, found = [];
      seen[cur.id] = true;
      res.forEach(function (d) {
        ((d && d.results) || []).forEach(function (r) {
          if (seen[r.id] || !isSameContent(cur, r)) return;
          seen[r.id] = true;
          var dub = detectDub(r);
          perDub[dub] = (perDub[dub] || 0) + 1;
          if (perDub[dub] <= 3) found.push({ dub: dub, video: serializeVideo(r) });
        });
      });
      var pref = readPref('tr_dub');
      function rank(x) { return x.dub === pref ? 0 : (x.dub === 'Озвучка не указана' ? 2 : 1); }
      return found.sort(function (a, b) { return rank(a) - rank(b) || a.dub.localeCompare(b.dub); });
    });
  }
  // Следующие серии: та же озвучка, что выбрана для сериала
  function keepDub(video) {
    var want = dubMap()[seriesKey(video)];
    var inList = state.episodes.length > 1 && state.episodes.some(function (e) { return e.id === video.id; });
    if (!want || !inList || video._dubOk || detectDub(video) === want) return false;
    var req = state.playReq = (state.playReq || 0) + 1;
    showToast('Ищу серию в озвучке ' + want + '...');
    findVersions(video).then(function (list) {
      if (req !== state.playReq) return;
      var hit = list.filter(function (x) { return x.dub === want; })[0];
      var next = hit ? hit.video : video;
      next._dubOk = true;
      state.episodes = state.episodes.map(function (e) { return e.id === video.id ? next : e; });
      if (!hit) showToast('В этой озвучке серии не нашлось');
      playVideo(next);
    });
    return true;
  }
  function openVoiceMenu() {
    var zone = state.focusZone;
    function current() { return zone === 'card' ? state.card && state.card.video : state.currentVideo; }
    var cur = current();
    if (!cur) return;
    var list = zone === 'card' && state.card.meta ? state.card.versions.filter(function (x) { return x.video.id !== cur.id; }) : null;
    showToast('Ищу другие озвучки...');
    (list ? Promise.resolve(list) : findVersions(cur)).then(function (found) {
      if (state.focusZone !== zone || current() !== cur) return;
      var items = [{ label: '✓ Сейчас: ' + detectDub(cur), sub: cur.title, run: function () {} }];
      var tracks = (zone !== 'card' && state.hls && state.hls.audioTracks) || [];
      if (tracks.length > 1) tracks.forEach(function (t, i) {
        items.push({ label: '🔊 Дорожка: ' + (t.name || t.lang || (i + 1)), run: function () { state.hls.audioTrack = i; } });
      });
      found.forEach(function (x) {
        items.push({
          label: x.dub,
          sub: ((x.video.author && x.video.author.name) || '') + ', ' + formatDuration(x.video.duration) + ', ' + x.video.title,
          run: function () {
            lockDub(x.video, x.dub);
            writePref('tr_dub', x.dub);
            x.video._dubOk = true;
            if (zone !== 'card') switchVersion(x.video); else if (state.card.meta) setCardVideo(state.card, x.video); else openCard(x.video);
          }
        });
      });
      if (items.length === 1) { showToast('Других версий не нашлось'); return; }
      openPick('🎙 Озвучка', items);
    });
  }

  // ===== Главная кинотеатра (каталог TMDB, видео с Rutube) =====
  var SHELVES = [
    ['Популярное', '/trending/movie/week'], ['Новинки', '/movie/now_playing'], ['Сериалы', '/tv/popular'],
    ['Комедии', '/discover/movie', 35], ['Боевики', '/discover/movie', 28],
    ['Фантастика', '/discover/movie', 878], ['Мультфильмы', '/discover/movie', 16]
  ];
  function tmdb(path, genre) {
    return fetch('https://api.themoviedb.org/3' + path + '?language=ru-RU&api_key=' + TMDB_KEY + (genre ? '&with_genres=' + genre : ''))
      .then(function (r) { return r.json(); })
      .catch(function () { return null; });
  }
  function toMeta(r) {
    return {
      id: r.id, tv: !r.title, title: r.title || r.name, orig: r.original_title || r.original_name,
      year: String(r.release_date || r.first_air_date || '').slice(0, 4),
      art: 'https://image.tmdb.org/t/p/w342' + r.poster_path,
      backdrop: r.backdrop_path ? 'https://image.tmdb.org/t/p/w1280' + r.backdrop_path : '',
      desc: r.overview || '',
      rating: r.vote_average ? '★ ' + r.vote_average.toFixed(1) : '',
      score: r.vote_average || 0
    };
  }
  function openHome() {
    var h = state.home = state.home || { row: 0, cols: {}, shelves: null, pending: 0 };
    state.homeOpen = true;
    state.focusZone = 'home';
    if (TMDB_KEY && !h.shelves) {
      h.pending = SHELVES.length;
      h.shelves = SHELVES.map(function (x) { return { name: x[0], items: [] }; });
      SHELVES.forEach(function (x, i) {
        tmdb(x[1], x[2]).then(function (d) {
          h.shelves[i].items = ((d && d.results) || []).filter(function (r) { return r.poster_path; }).map(toMeta);
          h.pending--;
          if (state.homeOpen) renderHome();
        });
      });
    }
    renderHome();
  }
  function hideHome() {
    state.homeOpen = false;
    if (state.focusZone === 'home') state.focusZone = 'grid';
    var box = document.getElementById('tr-home');
    if (box) box.style.display = 'none';
    var h = state.home;
    if (h && h.shelves && !h.pending && !h.shelves.some(function (x) { return x.items.length; })) h.shelves = null;
  }
  function homeRows() {
    var seen = state.history.filter(function (v) { return getSavedPosition(v.id); }).slice(0, 20);
    var rows = seen.length ? [{ name: 'Продолжить просмотр', items: seen.map(function (v) { return { video: v, title: v.title, art: v.thumbnail_url }; }) }] : [];
    return rows.concat(((state.home && state.home.shelves) || []).filter(function (x) { return x.items.length; }));
  }
  function renderHome() {
    var box = document.getElementById('tr-home');
    if (!box) {
      box = document.createElement('div');
      box.id = 'tr-home';
      box.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:998000;background:#090d16;color:#f8fafc;overflow:hidden;display:flex;flex-direction:column';
      document.getElementById('tr-root').appendChild(box);
    }
    box.style.display = 'flex';
    var h = state.home, rows = homeRows();
    h.row = Math.max(0, Math.min(h.row, rows.length - 1));
    var msg = '';
    if (!TMDB_KEY) msg = 'Для каталога впишите ключ themoviedb.org в TMDB_KEY. Обычный RuTube открывается кнопкой «Назад».';
    else if (h.pending && !rows.length) msg = 'Загружаю каталог...';
    else if (!h.pending && !h.shelves.some(function (x) { return x.items.length; })) msg = 'Каталог не загрузился. Проверьте TMDB_KEY и интернет, затем откройте раздел заново.';

    var curRow = rows[h.row];
    var curCol = curRow ? Math.min(h.cols[curRow.name] || 0, curRow.items.length - 1) : 0;
    var hero = curRow ? curRow.items[curCol] : null;
    var heroBg = hero ? (hero.backdrop || hero.art || '') : '';
    var heroMeta = [];
    if (hero) {
      if (hero.rating) heroMeta.push('<span style="background:' + (hero.score >= 7 ? '#16a34a' : '#ca8a04') + ';color:#fff;padding:.2rem .65rem;border-radius:.4rem;font-weight:700">' + escHtml(hero.rating) + '</span>');
      if (hero.year) heroMeta.push('<span>' + escHtml(hero.year) + '</span>');
      if (hero.video) heroMeta.push('<span style="background:rgba(56,189,248,.18);color:#7dd3fc;padding:.2rem .65rem;border-radius:.4rem">Продолжить просмотр</span>');
      else heroMeta.push('<span style="opacity:.75">' + (hero.tv ? 'Сериал' : 'Фильм') + '</span>');
    }

    var shelvesHtml = rows.slice(h.row, h.row + 2).map(function (row, ri) {
      var col = Math.min(h.cols[row.name] || 0, row.items.length - 1), from = Math.max(0, col - 2);
      return '<div style="margin-bottom:1.4rem">' +
        '<div style="display:flex;align-items:baseline;justify-content:space-between;margin-bottom:.65rem">' +
        '<div style="font-size:1.45rem;font-weight:700;color:' + (ri === 0 ? '#fff' : '#94a3b8') + '">' + escHtml(row.name) + '</div>' +
        '<div style="font-size:1rem;color:#64748b">' + (col + 1) + ' / ' + row.items.length + '</div></div>' +
        '<div style="display:flex;align-items:flex-start">' +
        row.items.slice(from, from + 8).map(function (it, i) {
          var on = ri === 0 && from + i === col;
          var isContinue = Boolean(it.video);
          var w = isContinue ? '19rem' : '11.4rem';
          var imgH = isContinue ? '11rem' : '16.5rem';
          return '<div style="width:' + w + ';flex-shrink:0;margin-right:1.35rem;transition:transform .15s;transform:' + (on ? 'scale(1.06)' : 'scale(1)') + ';opacity:' + (on ? 1 : 0.72) + '">' +
            '<div style="position:relative;width:' + w + ';height:' + imgH + ';border-radius:.75rem;overflow:hidden;background:#111827;border:.24rem solid ' + (on ? '#38bdf8' : 'rgba(148,163,184,.18)') + ';box-shadow:' + (on ? '0 0 1.5rem rgba(56,189,248,.45)' : '0 .4rem 1rem rgba(0,0,0,.35)') + '">' +
            '<img src="' + escHtml(it.art || '') + '" style="width:100%;height:100%;object-fit:cover;display:block">' +
            (it.rating ? '<div style="position:absolute;top:.45rem;left:.45rem;background:rgba(9,13,22,.82);color:#facc15;font-size:.85rem;font-weight:700;padding:.15rem .45rem;border-radius:.35rem">' + escHtml(it.rating) + '</div>' : '') +
            (it.year ? '<div style="position:absolute;top:.45rem;right:.45rem;background:rgba(9,13,22,.82);color:#cbd5e1;font-size:.82rem;padding:.15rem .45rem;border-radius:.35rem">' + escHtml(it.year) + '</div>' : '') +
            '</div>' +
            '<div style="margin-top:.5rem;font-size:1.05rem;font-weight:' + (on ? '700' : '500') + ';color:' + (on ? '#fff' : '#cbd5e1') + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml(it.title) + '</div>' +
            '</div>';
        }).join('') + '</div></div>';
    }).join('');

    box.innerHTML =
      (heroBg ? '<img src="' + escHtml(heroBg) + '" style="position:absolute;top:0;right:0;width:72%;height:62%;object-fit:cover;opacity:.38;pointer-events:none">' : '') +
      '<div style="position:absolute;inset:0;background:linear-gradient(90deg,#090d16 28%,rgba(9,13,22,.82) 58%,rgba(9,13,22,.35) 100%),linear-gradient(0deg,#090d16 42%,rgba(9,13,22,.25) 100%);pointer-events:none"></div>' +
      '<div style="position:relative;z-index:2;display:flex;flex-direction:column;height:100%;padding:2rem 3.2rem 1.4rem">' +
      '  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.2rem">' +
      '    <div style="display:flex;align-items:center"><span style="font-size:1.9rem;font-weight:800;letter-spacing:-.02em">🍿 Кинотеатр</span><span style="margin-left:1rem;font-size:.95rem;padding:.2rem .7rem;border-radius:999px;background:rgba(56,189,248,.16);color:#7dd3fc">TMDB × RuTube</span></div>' +
      '    <div style="font-size:1rem;color:#94a3b8">' + (h.pending ? '⏳ Обновляю полки...' : 'Назад — обычный RuTube') + '</div>' +
      '  </div>' +
      '  <div style="min-height:13rem;max-width:56rem;margin-bottom:1.4rem;display:flex;flex-direction:column;justify-content:center">' +
      (msg ? '<div style="font-size:1.35rem;color:#fbbf24">' + escHtml(msg) + '</div>' :
        (hero ? '<div style="font-size:2.5rem;font-weight:800;line-height:1.15;color:#fff;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + escHtml(hero.title) + '</div>' +
          '<div style="display:flex;align-items:center;gap:.9rem;margin:.7rem 0;font-size:1.08rem;color:#cbd5e1">' + heroMeta.join('') + '</div>' +
          (hero.desc ? '<div style="font-size:1.15rem;line-height:1.45;color:#cbd5e1;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">' + escHtml(hero.desc) + '</div>' : '') : '')) +
      '  </div>' +
      '  <div style="flex:1;overflow:hidden">' + shelvesHtml + '</div>' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;padding-top:.7rem;border-top:1px solid rgba(148,163,184,.14);font-size:.95rem;color:#94a3b8">' +
      '    <span>OK: Открыть • ◀▶▲▼: Выбор фильма • Назад: Обычный RuTube</span>' +
      '    <span style="opacity:.6">This product uses the TMDB API but is not endorsed or certified by TMDB.</span>' +
      '  </div>' +
      '</div>';
  }
  function handleHomeKey(code) {
    var h = state.home, rows = homeRows(), row = rows[h.row];
    if (code === 10009 || code === 27 || code === 8) {
      hideHome();
      state.focusZone = 'sidebar';
      renderSidebar();
      renderGrid();
      return;
    }
    if (!row) return;
    var col = Math.min(h.cols[row.name] || 0, row.items.length - 1);
    if (code === 38 || code === 40) h.row = Math.max(0, Math.min(rows.length - 1, h.row + (code === 40 ? 1 : -1)));
    else if (code === 37 || code === 39) h.cols[row.name] = Math.max(0, Math.min(row.items.length - 1, col + (code === 39 ? 1 : -1)));
    else if (code === 13) {
      var it = row.items[col];
      if (it.video) openCard(it.video); else openCatalog(it);
      return;
    }
    renderHome();
  }

  function matchesMeta(r, meta, runtime) {
    if (isNoiseSeriesTitle(r.title)) return false;
    var names = [meta.title, meta.orig].map(normalizeSeriesBase).filter(Boolean);
    var info = parseSeriesInfo(r.title);
    if (meta.tv) return Boolean(info) && info.season === 1 && info.episode === 1 && names.indexOf(movieBase(info.baseTitle)) !== -1;
    if (info) return false;
    var t = ' ' + normalizeSeriesBase(r.title) + ' ';
    var named = names.some(function (n) {
      var i = t.indexOf(' ' + n + ' ');
      return i !== -1 && !/^([2-9]|ii|iii|iv|часть)$/.test(t.slice(i + n.length + 2).split(' ')[0]);
    });
    var years = (String(r.title).match(/(19|20)\d\d/g) || []).filter(function (y) { return names.join(' ').indexOf(y) === -1; });
    if (!named || (years.length && meta.year && !years.some(function (y) { return Math.abs(y - meta.year) <= 1; }))) return false;
    return runtime ? Math.abs((r.duration || 0) - runtime) / runtime < 0.12 : r.duration > 3600;
  }
  function openCatalog(meta) {
    var c = state.card = { video: null, meta: meta, index: 0, desc: meta.desc, art: meta.art, rating: meta.rating, status: 'Ищу на RuTube...', versions: [] };
    state.focusZone = 'card';
    state.captions = [];
    renderCard();
    tmdb((meta.tv ? '/tv/' : '/movie/') + meta.id).then(function (d) {
      var runtime = d && d.runtime ? d.runtime * 60 : 0;
      var queries = meta.tv ? [meta.title + ' 1 сезон 1 серия', meta.title + ' сезон 1'] : [meta.title + ' ' + meta.year, meta.title + ' фильм', meta.title];
      return Promise.all(queries.map(function (q) {
        return safeFetchJson('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(q) + '&page=1&limit=50');
      })).then(function (res) {
        if (state.card !== c) return;
        var seen = {};
        res.forEach(function (x) {
          ((x && x.results) || []).forEach(function (r) {
            if (seen[r.id] || !matchesMeta(r, meta, runtime)) return;
            seen[r.id] = true;
            c.versions.push({ dub: detectDub(r), video: serializeVideo(r) });
          });
        });
        if (!c.versions.length) { c.status = 'На RuTube подходящего видео не нашлось'; renderCard(); return; }
        var pref = readPref('tr_dub');
        var best = c.versions.filter(function (x) { return x.dub === pref; })[0] || c.versions[0];
        setCardVideo(c, best.video);
      });
    });
  }
  function setCardVideo(c, video) {
    video._dubOk = true;
    c.video = video;
    c.index = 0;
    state.captions = [];
    renderCard();
    safeFetchJson('https://rutube.ru/api/play/options/' + video.id + '/?no_404=true&referer=https://rutube.ru').then(function (d) {
      if (state.card !== c || c.video !== video) return;
      state.captions = captionsOf(d);
      renderCard();
    });
  }
  function searchManually(title) {
    closeCard();
    hideHome();
    state.searchQuery = title;
    state.kbCollapsed = true;
    loadCategory('search', 1, true);
    state.focusZone = 'grid';
    renderSidebar();
  }

  function openCard(video) {
    var c = state.card = { video: video, index: 0, desc: '', art: video.thumbnail_url, rating: '' };
    state.focusZone = 'card';
    state.captions = [];
    renderCard();
    safeFetchJson('https://rutube.ru/api/video/' + video.id + '/').then(function (d) {
      if (state.card !== c || !d || !d.description || c.desc) return;
      c.desc = d.description;
      renderCard();
    });
    safeFetchJson('https://rutube.ru/api/play/options/' + video.id + '/?no_404=true&referer=https://rutube.ru').then(function (d) {
      if (state.card !== c) return;
      state.captions = captionsOf(d);
      renderCard();
    });
    if (!TMDB_KEY) return;
    var info = parseSeriesInfo(video.title);
    var q = info ? info.baseTitle : movieBase(video.title);
    fetch('https://api.themoviedb.org/3/search/multi?language=ru-RU&api_key=' + TMDB_KEY + '&query=' + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var hit = ((d && d.results) || []).filter(function (r) { return r.poster_path; })[0];
        if (state.card !== c || !hit) return;
        c.art = 'https://image.tmdb.org/t/p/w500' + hit.poster_path;
        c.desc = hit.overview || c.desc;
        c.rating = hit.vote_average ? '★ ' + hit.vote_average.toFixed(1) + ' TMDB' : '';
        renderCard();
      }).catch(function () {});
  }
  function closeCard() {
    var box = document.getElementById('tr-card');
    if (box) box.style.display = 'none';
    state.card = null;
    state.focusZone = state.homeOpen ? 'home' : 'grid';
    if (state.homeOpen) renderHome();
  }
  function cardButtons() {
    var c = state.card, v = c.video;
    if (!v) return (c.status.indexOf('Ищу') === 0 ? [] : [['🔍 Поискать вручную', function () { searchManually(c.meta.title); }]]).concat([['Назад', closeCard]]);
    var saved = getSavedPosition(v.id);
    function play() { closeCard(); playVideo(v); }
    var sub = (state.captions || []).filter(function (x) { return x.code === readPref('tr_sub'); })[0];
    var list = [[saved ? '▶ Продолжить с ' + formatDuration(saved.pos) : '▶ Смотреть', play]];
    if (saved) list.push(['С начала', function () { delete state.positions[v.id]; play(); }]);
    list.push(['🎙 ' + detectDub(v), openVoiceMenu]);
    list.push(['💬 ' + (sub ? (sub.langTitle || sub.code) : 'Субтитры: выкл'), openSubMenu]);
    if (parseSeriesInfo(v.title) || v.tv_show) list.push(['📋 Все серии', function () { closeCard(); hideHome(); openSeriesInGrid(v); }]);
    list.push([isSeriesFavorite(v) ? '★ В избранном' : '☆ В избранное', function () { toggleFavorite(v); renderCard(); }]);
    if (v.author) list.push(['👤 Канал', function () { closeCard(); hideHome(); openAuthorChannel(v); }]);
    return list;
  }
  function renderCard() {
    var c = state.card, box = document.getElementById('tr-card');
    if (!c) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'tr-card';
      box.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:999000;background:#090d16;color:#f8fafc;overflow:hidden';
      document.getElementById('tr-root').appendChild(box);
    }
    box.style.display = 'block';
    var v = c.video || {}, m = c.meta, art = escHtml(c.art || ''), bg = escHtml((m && m.backdrop) || c.art || '');
    var facts = [c.rating, v.duration ? formatDuration(v.duration) : '',
      v.pg_rating && v.pg_rating.age != null ? v.pg_rating.age + '+' : '', (v.author && v.author.name) || ''];
    var statusBadge = '';
    if (m) {
      if (c.video) statusBadge = '<div style="display:inline-block;margin-top:1.1rem;padding:.45rem .9rem;border-radius:.5rem;background:rgba(22,163,74,.2);border:1px solid rgba(34,197,94,.4);color:#86efac;font-size:1.05rem">✓ RuTube: ' + escHtml(v.title) + '</div>';
      else if (c.status.indexOf('Ищу') === 0) statusBadge = '<div style="display:inline-block;margin-top:1.1rem;padding:.45rem .9rem;border-radius:.5rem;background:rgba(56,189,248,.16);border:1px solid rgba(56,189,248,.35);color:#7dd3fc;font-size:1.05rem">⏳ ' + escHtml(c.status) + '</div>';
      else statusBadge = '<div style="display:inline-block;margin-top:1.1rem;padding:.45rem .9rem;border-radius:.5rem;background:rgba(245,158,11,.16);border:1px solid rgba(245,158,11,.35);color:#fcd34d;font-size:1.05rem">⚠ ' + escHtml(c.status) + '</div>';
    }
    var btns = cardButtons();
    c.index = Math.max(0, Math.min(c.index, btns.length - 1));
    box.innerHTML =
      (bg ? '<img src="' + bg + '" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.28">' : '') +
      '<div style="position:absolute;inset:0;background:linear-gradient(90deg,#090d16 25%,rgba(9,13,22,.88) 65%,rgba(9,13,22,.7) 100%),linear-gradient(0deg,#090d16 15%,transparent 60%)"></div>' +
      '<div style="position:relative;z-index:2;display:flex;align-items:flex-start;padding:3.8rem 4rem">' +
      '<img src="' + art + '" style="width:23rem;height:33rem;object-fit:cover;border-radius:1rem;margin-right:3.2rem;border:1px solid rgba(148,163,184,.25);box-shadow:0 1.2rem 3rem rgba(0,0,0,.65);background:#111827">' +
      '<div style="flex:1;min-width:0">' +
      '<div style="font-size:2.6rem;font-weight:800;line-height:1.18;color:#fff">' + escHtml(m ? m.title + (m.year ? ' (' + m.year + ')' : '') : v.title) + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:.8rem;margin:1rem 0;font-size:1.1rem">' + facts.filter(Boolean).map(function (f) {
        return '<span style="padding:.25rem .75rem;border-radius:.45rem;background:rgba(30,41,59,.85);border:1px solid rgba(148,163,184,.2);color:#93c5fd">' + escHtml(f) + '</span>';
      }).join('') + '</div>' +
      '<div id="tr-card-desc" style="max-height:16.5rem;overflow:hidden;white-space:pre-line;font-size:1.25rem;line-height:1.55;color:#cbd5e1">' + escHtml(c.desc) + '</div>' +
      statusBadge +
      '</div></div>' +
      '<div style="position:absolute;z-index:2;left:4rem;right:4rem;bottom:2.8rem;display:flex;flex-wrap:wrap;align-items:center">' + btns.map(function (b, i) {
        var on = i === c.index;
        return '<div style="margin:.5rem 1rem 0 0;padding:.9rem 1.6rem;border-radius:.65rem;font-size:1.25rem;font-weight:' + (on ? '700' : '500') + ';background:' +
          (on ? '#0284c7' : 'rgba(30,41,59,.9)') + ';border:2px solid ' + (on ? '#38bdf8' : 'rgba(148,163,184,.2)') + ';box-shadow:' + (on ? '0 0 1.2rem rgba(56,189,248,.45)' : 'none') + ';transform:' + (on ? 'scale(1.04)' : 'scale(1)') + '">' + escHtml(b[0]) + '</div>';
      }).join('') + '</div>';
  }
  function handleCardKey(code) {
    var list = cardButtons(), n = list.length;
    if (code === 37 || code === 39) {
      state.card.index = (state.card.index + (code === 39 ? 1 : n - 1)) % n;
      renderCard();
    } else if (code === 38 || code === 40) {
      var d = document.getElementById('tr-card-desc');
      if (d) d.scrollTop += code === 40 ? 80 : -80;
    } else if (code === 13) {
      list[Math.min(state.card.index, n - 1)][1]();
    } else if (code === 10009 || code === 27 || code === 8) {
      closeCard();
      if (!state.homeOpen) renderGrid();
    }
  }

  function readPref(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function writePref(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function parseSubs(text) {
    var cues = [];
    String(text).replace(/\r/g, '').split(/\n\n+/).forEach(function (block) {
      var lines = block.split('\n');
      for (var i = 0; i < lines.length; i++) {
        var m = lines[i].match(/(?:(\d+):)?(\d\d):(\d\d)[,.](\d+)\s*-->\s*(?:(\d+):)?(\d\d):(\d\d)[,.](\d+)/);
        if (!m) continue;
        var t = function (o) { return (+m[o] || 0) * 3600 + (+m[o + 1]) * 60 + (+m[o + 2]) + (+('0.' + m[o + 3])); };
        var body = lines.slice(i + 1).join('\n').replace(/<[^>]*>|\{\\[^}]*\}/g, '').trim();
        if (body) cues.push({ a: t(1), b: t(5), text: body });
        break;
      }
    });
    return cues;
  }
  function paintSub() {
    var v = document.getElementById('tr-video'), box = document.getElementById('tr-subs');
    if (!box) return;
    var t = v.currentTime, txt = '';
    for (var i = 0; i < state.cues.length; i++) {
      if (state.cues[i].a <= t && t < state.cues[i].b) { txt = state.cues[i].text; break; }
    }
    box.firstChild.textContent = txt;
    box.style.display = txt ? 'block' : 'none';
  }
  function selectCaption(c) {
    var req = state.subReq = (state.subReq || 0) + 1;
    state.cues = [];
    state.subCode = c ? c.code : '';
    var box = document.getElementById('tr-subs');
    if (box) box.style.display = 'none';
    if (!c) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'tr-subs';
      box.style.cssText = 'position:fixed;left:8%;right:8%;bottom:9rem;text-align:center;z-index:10;pointer-events:none;display:none';
      box.innerHTML = '<span style="white-space:pre-line;font-size:2rem;color:#fff;background:rgba(0,0,0,.65);padding:.2rem .8rem"></span>';
      document.getElementById('tr-player-wrap').appendChild(box);
      document.getElementById('tr-video').addEventListener('timeupdate', paintSub);
    }
    fetch(c.file).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (text) {
      if (req === state.subReq) state.cues = parseSubs(text);
    }).catch(function () {
      if (req === state.subReq) showToast('Не удалось загрузить субтитры');
    });
  }
  function captionsOf(data) {
    return ((data && data.captions) || []).filter(function (c) { return c && c.file; });
  }
  function setupCaptions(data) {
    state.captions = captionsOf(data);
    var pref = readPref('tr_sub');
    selectCaption(state.captions.filter(function (c) { return c.code === pref; })[0] || null);
  }
  function openSubMenu() {
    if (!state.captions || !state.captions.length) { showToast('У этого видео нет субтитров на Rutube'); return; }
    var items = [{ label: (state.subCode ? '' : '✓ ') + 'Выключены', run: function () { writePref('tr_sub', ''); if (state.focusZone === 'card') renderCard(); else selectCaption(null); } }];
    state.captions.forEach(function (c) {
      items.push({
        label: (state.subCode === c.code ? '✓ ' : '') + (c.langTitle || c.code),
        run: function () { writePref('tr_sub', c.code); if (state.focusZone === 'card') renderCard(); else selectCaption(c); }
      });
    });
    openPick('💬 Субтитры', items);
  }

  function dispatchKey(code) {
    var isBack = (code === 10009 || code === 27 || code === 8);
    if (isBack) {
      var now = Date.now();
      if (now - state.lastBackTs < 200) return;
      state.lastBackTs = now;
    }

    if (state.focusZone === 'pickMenu') { handlePickKey(code); return; }
    if (state.focusZone === 'card') { handleCardKey(code); return; }
    if (state.focusZone === 'home') { handleHomeKey(code); return; }

    if (state.activeCategory === 'search' && state.focusZone !== 'player' && state.focusZone !== 'exitModal' && state.focusZone !== 'epDrawer' && state.focusZone !== 'cardMenu') {
      var digit = getDigitFromKeyCode(code);
      if (digit !== null) {
        state.searchQuery += digit;
        state.kbCollapsed = false;
        scheduleAutocomplete();
        renderKeyboard();
        return;
      }
    }

    if (handleColorHotkeys(code)) return;

    if (state.focusZone === 'exitModal') handleExitModalKey(code);
    else if (state.focusZone === 'cardMenu') handleCardMenuKey(code);
    else if (state.focusZone === 'epDrawer') handleEpDrawerKey(code);
    else if (state.focusZone === 'player') handlePlayerKey(code);
    else if (state.focusZone === 'keyboard') handleKeyboardKey(code);
    else if (state.focusZone === 'seasonBar') handleSeasonBarKey(code);
    else if (state.focusZone === 'rangeBar') handleRangeBarKey(code);
    else if (state.focusZone === 'sidebar') handleSidebarKey(code);
    else if (state.focusZone === 'grid') handleGridKey(code);
  }

  document.addEventListener('keydown', function (e) {
    var code = e.keyCode;
    var isDigitInSearch = (state.activeCategory === 'search' && getDigitFromKeyCode(code) !== null &&
      state.focusZone !== 'player' && state.focusZone !== 'exitModal' && state.focusZone !== 'epDrawer' && state.focusZone !== 'cardMenu');
    if (code === 37 || code === 38 || code === 39 || code === 40 || code === 13 || code === 10009 || code === 27 || code === 8 ||
        code === 403 || code === 404 || code === 405 || code === 406 || isDigitInSearch) {
      e.preventDefault();
    }

    if (code === 13 && state.focusZone === 'grid') {
      if (e.repeat) return;
      state.okHoldArmed = true;
      state.okHoldTriggered = false;
      clearTimeout(state.okHoldTimer);
      state.okHoldTimer = setTimeout(function () {
        state.okHoldTriggered = true;
        if (state.focusZone === 'grid' && state.videos[state.gridIndex]) {
          openCardMenu(state.videos[state.gridIndex]);
        }
      }, 550);
      return;
    }

    clearTimeout(state.okHoldTimer);
    state.okHoldArmed = false;
    state.okHoldTriggered = false;
    dispatchKey(code);
  }, true);

  document.addEventListener('keyup', function (e) {
    if (e.keyCode === 13) {
      clearTimeout(state.okHoldTimer);
      var shouldPlay = state.okHoldArmed && !state.okHoldTriggered && state.focusZone === 'grid';
      state.okHoldArmed = false;
      state.okHoldTriggered = false;
      if (shouldPlay) {
        dispatchKey(13);
      }
    }
  }, true);

  window.addEventListener('tizenhwkey', function (e) {
    if (e && e.keyName === 'back') {
      try { e.preventDefault(); } catch (err) {}
      dispatchKey(10009);
    }
  });

  function start() {
    buildUI();
    if (TMDB_KEY) openHome();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
