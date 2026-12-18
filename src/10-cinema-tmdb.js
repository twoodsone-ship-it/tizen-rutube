function getVisibleCineTabs() {
  if (!isKidsMode()) return CINE_TABS;
  return CINE_TABS.filter(function (t) { return t.kidsSafe; });
}

function initCineState() {
  if (!state.cine) {
    state.cine = {
      open: false,
      tab: 'home',
      tabIdx: 0,
      focusRow: 'content',
      onboardIdx: 0,
      stack: [],
      genres: { movie: null, tv: null },
      cache: {},
      home: null,
      browse: {},
      search: {
        query: '',
        lang: 'RU',
        kbRow: 0,
        kbCol: 0,
        focusSide: 'kb',
        resIdx: 0,
        recentIdx: 0,
        results: [],
        loading: false,
        timer: null,
        reqId: 0
      },
      mylistIdx: 0
    };
  }
  return state.cine;
}

function getCineTop() {
  var c = initCineState();
  return c.stack.length ? c.stack[c.stack.length - 1] : null;
}

function tmdbGet(path, params) {
  var key = getTmdbKey();
  if (!key) {
    state.tmdbLastError = 'no_key';
    return Promise.resolve(null);
  }
  var c = initCineState();
  var qs = 'api_key=' + encodeURIComponent(key) + '&language=ru-RU';
  if (params) {
    Object.keys(params).forEach(function (k) {
      if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
        qs += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
      }
    });
  }
  var url = 'https://api.themoviedb.org/3' + path + '?' + qs;
  if (c.cache[url]) {
    state.tmdbLastError = '';
    return Promise.resolve(c.cache[url]);
  }
  return fetchWithTimeout(url, null, 10000)
    .then(function (r) {
      if (r.status === 401 || r.status === 403) { state.tmdbLastError = 'auth'; return null; }
      if (r.status === 429) { state.tmdbLastError = 'rate'; return null; }
      if (!r.ok) { state.tmdbLastError = 'http'; return null; }
      return r.json();
    })
    .then(function (d) {
      if (d) {
        state.tmdbLastError = '';
        cacheSet(c.cache, url, d, 120);
      }
      return d;
    })
    .catch(function () {
      state.tmdbLastError = 'network';
      return null;
    });
}

function toMeta(r, forceType) {
  var isTv = forceType ? (forceType === 'tv') : (r.media_type === 'tv' || (!r.title && Boolean(r.name)));
  var pPath = safeTmdbPath(r.poster_path);
  var bPath = safeTmdbPath(r.backdrop_path);
  return {
    id: r.id,
    tv: isTv,
    title: r.title || r.name || '',
    orig: r.original_title || r.original_name || '',
    year: String(r.release_date || r.first_air_date || '').slice(0, 4),
    art: pPath ? ('https://image.tmdb.org/t/p/w342' + pPath) : '',
    backdrop: bPath ? ('https://image.tmdb.org/t/p/w1280' + bPath) : '',
    desc: r.overview || '',
    score: r.vote_average || 0,
    rating: r.vote_average ? ('★ ' + r.vote_average.toFixed(1)) : '',
    genre_ids: r.genre_ids || []
  };
}

function cloneMeta(m) {
  return {
    id: m.id,
    tv: Boolean(m.tv),
    title: m.title || '',
    orig: m.orig || '',
    year: m.year || '',
    art: m.art || '',
    backdrop: m.backdrop || '',
    desc: m.desc || '',
    score: m.score || 0,
    rating: m.rating || '',
    genre_ids: (m.genre_ids || []).slice()
  };
}

function getCineList() {
  if (!state.cineListCache) {
    state.cineListCache = safeParseArray(readPref('tr_cine_list')).filter(function (x) {
      return x && typeof x === 'object' && x.id;
    });
  }
  return state.cineListCache;
}

function getVisibleCineList() {
  var list = getCineList();
  return isKidsMode() ? list.filter(function (m) { return m && !isKidsBlocked(m); }) : list;
}

function isInCineList(id) {
  return getCineList().some(function (x) { return x && x.id === id; });
}

function toggleCineList(meta) {
  if (!meta || !meta.id) return false;
  var list = getCineList().slice();
  var idx = -1;
  for (var i = 0; i < list.length; i++) {
    if (list[i] && list[i].id === meta.id) { idx = i; break; }
  }
  if (idx !== -1) {
    list.splice(idx, 1);
    state.cineListCache = list;
    writePref('tr_cine_list', JSON.stringify(list));
    showToast('Удалено из «Моего списка»');
    return false;
  }
  list.unshift(cloneMeta(meta));
  list = list.slice(0, 100);
  state.cineListCache = list;
  writePref('tr_cine_list', JSON.stringify(list));
  showToast('Добавлено в «Мой список» ⭐');
  return true;
}

function getCineProgMap() {
  if (!state.cineProgCache) {
    state.cineProgCache = safeParseObj(readPref('tr_cine_prog'));
  }
  return state.cineProgCache;
}

function getCineProg(id) {
  var map = getCineProgMap();
  return Object.prototype.hasOwnProperty.call(map, String(id)) ? map[String(id)] : null;
}

function saveCineProg(meta, s, e) {
  if (!meta || !meta.id) return;
  var map = getCineProgMap();
  var key = String(meta.id);
  var prev = (Object.prototype.hasOwnProperty.call(map, key) && map[key]) ? map[key] : { watched: {} };
  var watched = prev.watched || {};
  watched[s + '_' + e] = true;
  map[key] = {
    meta: cloneMeta(meta),
    s: s,
    e: e,
    ts: Date.now(),
    watched: watched
  };
  var ne = state.newEp && state.newEp[meta.id];
  if (ne && (s > ne.s || (s === ne.s && e >= ne.e))) {
    delete state.newEp[meta.id];
  }
  var pKeys = Object.keys(map);
  if (pKeys.length > 80) {
    pKeys.sort(function (a, b) { return ((map[b] && map[b].ts) || 0) - ((map[a] && map[a].ts) || 0); });
    var trimmed = {};
    for (var ti = 0; ti < 80; ti++) trimmed[pKeys[ti]] = map[pKeys[ti]];
    map = trimmed;
  }
  state.cineProgCache = map;
  writePref('tr_cine_prog', JSON.stringify(map));
}

function removeCineProg(id) {
  var map = getCineProgMap();
  if (Object.prototype.hasOwnProperty.call(map, String(id))) {
    delete map[String(id)];
    state.cineProgCache = map;
    writePref('tr_cine_prog', JSON.stringify(map));
  }
}

function openCineHomeItemMenu(row, it) {
  if (!row || !it) return;
  var items = [{
    label: '▶ Открыть',
    run: function () {
      if (it.video) openCard(it.video);
      else openTitle(it);
    }
  }];
  if (row.name === 'Продолжить просмотр') {
    items.push({
      label: '🗑 Убрать из «Продолжить просмотр»',
      run: function () {
        if (it.video) clearSavedPosition(it.video.id);
        else removeCineProg(it.id);
        showToast('Удалено с полки «Продолжить»');
        renderCine();
      }
    });
  }
  if (!it.video && it.id) {
    var inL = isInCineList(it.id);
    items.push({
      label: inL ? '★ Убрать из «Моего списка»' : '☆ Добавить в «Мой список»',
      run: function () { toggleCineList(it); renderCine(); }
    });
  }
  items.push({ label: 'Отмена', run: function () {} });
  openPick(it.title || 'Действия', items);
}

function getCineRecent() {
  if (isKidsMode()) return [];
  return safeParseArray(readPref('tr_cine_recent')).filter(function (x) {
    return typeof x === 'string' && x.trim().length > 0;
  });
}

function addCineRecent(q) {
  if (isKidsMode()) return;
  q = String(q || '').trim();
  if (q.length < 2) return;
  var list = getCineRecent().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); });
  list.unshift(q);
  writePref('tr_cine_recent', JSON.stringify(list.slice(0, 8)));
}

function openCine(tabId) {
  var c = initCineState();
  var tabs = getVisibleCineTabs();
  c.open = true;
  state.focusZone = 'cine';
  if (tabId) {
    var allowed = tabs.some(function (t) { return t.id === tabId; });
    if (!allowed) tabId = isKidsMode() ? 'cartoons' : 'home';
    c.tab = tabId;
    c.tabIdx = 0;
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].id === tabId) { c.tabIdx = i; break; }
    }
    c.focusRow = 'content';
  }
  ensureHomeShelves();
  if (c.tab === 'movies' || c.tab === 'tv' || c.tab === 'cartoons' || c.tab === 'anime') {
    initBrowseTab(c.tab);
  }
  renderCine();
}

function hideCine() {
  var c = initCineState();
  c.open = false;
  state.cinePlayReq = (state.cinePlayReq || 0) + 1;
  var box = document.getElementById('tr-cine');
  if (box) {
    box.style.display = 'none';
    box.innerHTML = '';
  }
  if (c.home && c.home.shelves && !c.home.pending && !c.home.shelves.some(function (x) { return x.items.length; })) {
    c.home.shelves = null;
  }
}

function exitToClassicRutube() {
  hideCine();
  state.focusZone = 'sidebar';
  if (!state.videos.length && !state.loading) {
    loadCategory(isKidsMode() ? 'cartoons' : 'top', 1, true);
  } else {
    renderSidebar();
    renderGrid();
  }
}

function ensureHomeShelves() {
  var c = initCineState();
  var h = c.home = c.home || { row: 0, cols: {}, shelves: null, pending: 0, reqId: 0 };
  if (getTmdbKey() && !h.shelves) {
    var kids = isKidsMode();
    var srcShelves = kids
      ? [
          { name: 'Мультфильмы', path: '/discover/movie', params: { with_genres: 16, sort_by: 'popularity.desc', include_adult: 'false', without_genres: '27,53,80', certification_country: 'RU', 'certification.lte': '12+' }, forceType: 'movie' },
          { name: 'Мультсериалы', path: '/discover/tv', params: { with_genres: 16, sort_by: 'popularity.desc', include_adult: 'false', without_genres: '27,53,80' }, forceType: 'tv' },
          { name: 'Семейное кино', path: '/discover/movie', params: { with_genres: 10751, sort_by: 'popularity.desc', include_adult: 'false', without_genres: '27,53,80', certification_country: 'RU', 'certification.lte': '12+' }, forceType: 'movie' },
          { name: 'Детские сериалы', path: '/discover/tv', params: { with_genres: 10762, sort_by: 'popularity.desc', include_adult: 'false', without_genres: '27,53,80' }, forceType: 'tv' }
        ]
      : CINE_SHELVES;
    var reqId = h.reqId = (h.reqId || 0) + 1;
    var shelves = h.shelves = srcShelves.map(function (sh) { return { name: sh.name, items: [] }; });
    h.pending = srcShelves.length;
    var today = new Date();
    var todayStr = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
    srcShelves.forEach(function (sh, idx) {
      var shParams = sh.params;
      if (sh.path === '/discover/movie' && (!shParams || !shParams['primary_release_date.lte'])) {
        shParams = {};
        if (sh.params) Object.keys(sh.params).forEach(function (pk) { shParams[pk] = sh.params[pk]; });
        shParams['primary_release_date.lte'] = todayStr;
      }
      tmdbGet(sh.path, shParams).then(function (d) {
        if (reqId !== h.reqId || h.shelves !== shelves || !shelves[idx]) return;
        shelves[idx].items = ((d && d.results) || []).filter(function (r) {
          if (!r || !safeTmdbPath(r.poster_path) || (r.media_type && r.media_type !== 'movie' && r.media_type !== 'tv')) return false;
          if (kids && isKidsBlocked(r)) return false;
          return true;
        }).map(function (r) { return toMeta(r, sh.forceType); });
        h.pending = Math.max(0, h.pending - 1);
        if (c.open && c.tab === 'home' && !c.stack.length) renderCine();
      });
    });
  }
}

function homeRows() {
  var rows = [];
  var progMap = getCineProgMap();
  var progArr = Object.keys(progMap).map(function (k) { return progMap[k]; }).filter(function (p) { return p && p.meta && !isKidsBlocked(p.meta); });
  progArr.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
  var contItems = progArr.slice(0, 12).map(function (p) {
    var m = cloneMeta(p.meta);
    m.progLabel = 'S' + p.s + '·E' + p.e;
    return m;
  });
  var seenHist = filterKidsVideos(state.history).filter(function (v) { return getSavedPosition(v.id); }).slice(0, 12);
  seenHist.forEach(function (v) {
    contItems.push({ video: v, title: v.title, art: v.thumbnail_url, wide: true });
  });
  if (contItems.length) rows.push({ name: 'Продолжить просмотр', items: contItems });

  var myList = getVisibleCineList();
  if (myList.length) {
    if (getAppSettings().bgNewEps && getTmdbKey()) scanNewEps();
    rows.push({ name: 'Мой список', items: myList.slice(0, 20).map(function (m) {
      if (!state.newEp || !state.newEp[m.id]) return m;
      var c2 = cloneMeta(m);
      c2.progLabel = state.newEp[m.id].label;
      return c2;
    }) });
  }

  var c = initCineState();
  var shelves = (c.home && c.home.shelves) || [];
  for (var i = 0; i < shelves.length; i++) {
    if (shelves[i].items.length) rows.push(shelves[i]);
  }
  return rows;
}

function renderPosterCardHtml(it, focused, extraClass) {
  var cls = extraClass || 'cine-poster';
  if (it.wide) cls += ' wide';
  if (focused) cls += ' focus';
  var artUrl = safeUrl(it.art);
  var img = artUrl
    ? '<img class="cine-poster-img" src="' + escHtml(artUrl) + '">'
    : '<div class="cine-poster-fallback">' + escHtml(it.title) + '</div>';
  return '<div class="' + cls + '">' +
    '<div class="cine-poster-box">' + img +
    (it.rating ? '<div class="cine-tag-rate">' + escHtml(it.rating) + '</div>' : '') +
    (it.year ? '<div class="cine-tag-year">' + escHtml(it.year) + '</div>' : '') +
    (it.progLabel ? '<div class="cine-tag-prog">' + escHtml(it.progLabel) + '</div>' : '') +
    '</div>' +
    '<div class="cine-poster-title">' + escHtml(it.title) + '</div>' +
    '</div>';
}

function buildHeroMetaHtml(hero) {
  if (!hero) return '';
  var heroMeta = [];
  if (hero.rating) heroMeta.push('<span class="cine-badge-score' + (hero.score < 7 ? ' mid' : '') + '">' + escHtml(hero.rating) + '</span>');
  if (hero.year) heroMeta.push('<span class="cine-badge-pill">' + escHtml(hero.year) + '</span>');
  if (hero.video) heroMeta.push('<span class="cine-badge-pill accent">Продолжить просмотр (RuTube)</span>');
  else {
    heroMeta.push('<span class="cine-badge-pill">' + (hero.tv ? 'Сериал' : 'Фильм') + '</span>');
    if (hero.progLabel) heroMeta.push('<span class="cine-badge-pill accent">Остановились: ' + escHtml(hero.progLabel) + '</span>');
  }
  return heroMeta.join('');
}

function getTmdbErrorText() {
  if (state.tmdbLastError === 'auth') return 'Ключ TMDB отклонён (401/403). Проверьте ключ в Настройках.';
  if (state.tmdbLastError === 'rate') return 'TMDB временно ограничил число запросов (429). Повторите позже.';
  return 'Не удалось загрузить каталог TMDB. Проверьте интернет-соединение и нажмите Назад → Выбрать вкладку заново.';
}

function renderHomeBody() {
  var c = initCineState();
  var h = c.home;
  var rows = homeRows();
  if (h.row >= rows.length) h.row = Math.max(0, rows.length - 1);

  if (!getTmdbKey() && !rows.length) {
    var b0 = c.onboardIdx === 0 ? ' focus' : '';
    var b1 = c.onboardIdx === 1 ? ' focus' : '';
    return '<div class="cine-home-wrap"><div class="cine-onboard">' +
      '<div class="cine-onboard-h">🍿 Добро пожаловать в Кинотеатр</div>' +
      '<div class="cine-onboard-p">Для каталога фильмов с постерами, описаниями и рейтингом нужен бесплатный API-ключ v3 с <b>themoviedb.org</b>.<br>Ключ сохраняется локально на телевизоре. Обычные разделы RuTube работают сразу без ключа.</div>' +
      '<div class="cine-btn-row">' +
      '<div class="cine-btn primary' + b0 + '">🔑 Ввести API-ключ TMDB</div>' +
      '<div class="cine-btn' + b1 + '">📺 Перейти в RuTube</div>' +
      '</div>' +
      '</div></div>';
  }

  var msg = '';
  if (!getTmdbKey() && !h.shelves) msg = 'Ключ TMDB не задан — доступны локальные списки. Добавить ключ можно в ⚙️ Настройках.';
  else if (h.pending && !rows.length) msg = '⏳ Загружаю каталог...';
  else if (!h.pending && (!h.shelves || !h.shelves.some(function (x) { return x.items.length; })) && !rows.length) {
    msg = getTmdbErrorText();
  }

  var curRow = rows[h.row];
  var curCol = curRow ? Math.min(h.cols[curRow.name] || 0, curRow.items.length - 1) : 0;
  var hero = curRow ? curRow.items[curCol] : null;
  var heroBg = hero ? safeUrl(hero.backdrop || hero.art) : '';

  var shelvesHtml = rows.slice(h.row, h.row + 2).map(function (row, ri) {
    var col = Math.min(h.cols[row.name] || 0, row.items.length - 1);
    var from = Math.max(0, col - 2);
    var inFocusRow = c.focusRow === 'content' && ri === 0;
    return '<div class="cine-shelf" data-from="' + from + '">' +
      '<div class="cine-shelf-head">' +
      '  <div class="cine-shelf-name' + (ri === 0 ? '' : ' dim') + '">' + escHtml(row.name) + '</div>' +
      '  <div class="cine-shelf-count">' + (col + 1) + ' / ' + row.items.length + '</div>' +
      '</div>' +
      '<div class="cine-row">' +
      row.items.slice(from, from + 9).map(function (it, i) {
        return renderPosterCardHtml(it, inFocusRow && (from + i === col), 'cine-poster');
      }).join('') +
      '</div></div>';
  }).join('');

  return (heroBg ? '<img class="cine-home-bg" src="' + escHtml(heroBg) + '">' : '<img class="cine-home-bg" style="display:none">') +
    '<div class="cine-home-grad"></div>' +
    '<div class="cine-home-wrap">' +
    '  <div class="cine-hero">' +
    (msg && !hero ? '<div style="font-size:1.3rem;color:#fbbf24">' + escHtml(msg) + '</div>' :
      (hero ? '<div class="cine-hero-title">' + escHtml(hero.title) + '</div>' +
        '<div class="cine-hero-meta">' + buildHeroMetaHtml(hero) + '</div>' +
        (hero.desc ? '<div class="cine-hero-desc">' + escHtml(hero.desc) + '</div>' : '') : '')) +
    '  </div>' +
    '  <div class="cine-shelves">' + shelvesHtml + '</div>' +
    '</div>';
}

function getBrowseConfig(tabId) {
  if (tabId === 'movies') return { id: 'movies', media: 'movie', fixedGenre: null, lang: null };
  if (tabId === 'tv') return { id: 'tv', media: 'tv', fixedGenre: null, lang: null };
  if (tabId === 'cartoons') return { id: 'cartoons', media: 'movie', canSwitchMedia: true, fixedGenre: 16, lang: null };
  return { id: 'anime', media: 'tv', canSwitchMedia: true, fixedGenre: 16, lang: 'ja', excludeKidsGenre: true };
}

function ensureGenres(media) {
  var c = initCineState();
  if (c.genres[media]) return Promise.resolve(c.genres[media]);
  return tmdbGet('/genre/' + media + '/list').then(function (d) {
    var list = (d && d.genres && d.genres.length) ? d.genres : (media === 'tv' ? CINE_FALLBACK_GENRES_TV : CINE_FALLBACK_GENRES_MOVIE);
    c.genres[media] = list;
    return list;
  });
}

function initBrowseTab(tabId) {
  var c = initCineState();
  var cfg = getBrowseConfig(tabId);
  if (!c.browse[tabId]) {
    c.browse[tabId] = {
      media: cfg.media,
      genreId: null,
      sortId: 'pop',
      yearId: 'all',
      rowZone: 'genres',
      genreIdx: 0,
      filterIdx: 0,
      gridIdx: 0,
      items: [],
      page: 0,
      totalPages: 1,
      totalResults: 0,
      loading: false,
      error: '',
      reqId: 0
    };
  }
  var b = c.browse[tabId];
  ensureGenres(b.media).then(function () {
    if (c.open && c.tab === tabId && !c.stack.length) renderCine();
  });
  if (!b.items.length && !b.loading) loadBrowsePage(tabId, true);
}

function getGenreChips(tabId) {
  var c = initCineState();
  var cfg = getBrowseConfig(tabId);
  var b = c.browse[tabId];
  var raw = c.genres[b.media] || (b.media === 'tv' ? CINE_FALLBACK_GENRES_TV : CINE_FALLBACK_GENRES_MOVIE);
  var kids = isKidsMode();
  var chips = [];
  if (cfg.canSwitchMedia) {
    chips.push({ kind: 'media', val: 'movie', label: 'Фильмы', active: b.media === 'movie' });
    chips.push({ kind: 'media', val: 'tv', label: 'Сериалы', active: b.media === 'tv' });
    chips.push({ kind: 'sep' });
  }
  chips.push({ kind: 'genre', val: null, label: 'Все жанры', active: b.genreId === null });
  raw.forEach(function (g) {
    if (cfg.fixedGenre && g.id === cfg.fixedGenre) return;
    if (kids && (g.id === 27 || g.id === 53 || g.id === 80)) return;
    chips.push({ kind: 'genre', val: g.id, label: g.name, active: b.genreId === g.id });
  });
  return chips;
}

function getFilterChips(tabId) {
  var b = initCineState().browse[tabId];
  var chips = [];
  CINE_SORTS.forEach(function (s) {
    chips.push({ kind: 'sort', val: s.id, label: s.label, active: b.sortId === s.id });
  });
  chips.push({ kind: 'sep' });
  CINE_YEARS.forEach(function (y) {
    chips.push({ kind: 'year', val: y.id, label: y.label, active: b.yearId === y.id });
  });
  return chips;
}

function loadBrowsePage(tabId, reset) {
  var c = initCineState();
  var cfg = getBrowseConfig(tabId);
  var b = c.browse[tabId];
  if (!b) return;
  if (!reset && (b.loading || b.page >= b.totalPages || b.items.length >= 240)) return;

  var nextPage = reset ? 1 : (b.page + 1);
  b.loading = true;
  b.error = '';
  if (reset) {
    b.items = [];
    b.page = 0;
    b.totalPages = 1;
    b.totalResults = 0;
    b.gridIdx = 0;
  }
  var reqId = ++b.reqId;

  var sortObj = CINE_SORTS.filter(function (s) { return s.id === b.sortId; })[0] || CINE_SORTS[0];
  var yearObj = CINE_YEARS.filter(function (y) { return y.id === b.yearId; })[0] || CINE_YEARS[0];
  var datePrefix = b.media === 'tv' ? 'first_air_date' : 'primary_release_date';
  var today = new Date();
  var todayStr = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);

  var params = {
    page: nextPage,
    sort_by: sortObj.val === 'DATE_DESC' ? (datePrefix + '.desc') : sortObj.val
  };
  if (sortObj.minVotes) params['vote_count.gte'] = sortObj.minVotes;
  else if (tabId === 'anime' && sortObj.id === 'pop' && !b.genreId && yearObj.id === 'all') params['vote_count.gte'] = 100;
  if (!yearObj.lte) params[datePrefix + '.lte'] = todayStr;
  if (yearObj.gte) params[datePrefix + '.gte'] = yearObj.gte;
  if (yearObj.lte) params[datePrefix + '.lte'] = yearObj.lte;

  var genres = [];
  if (cfg.fixedGenre) genres.push(cfg.fixedGenre);
  if (b.genreId) genres.push(b.genreId);
  if (genres.length) params.with_genres = genres.join(',');
  if (cfg.lang) params.with_original_language = cfg.lang;
  if (cfg.excludeKidsGenre && !isKidsMode() && b.media === 'tv') {
    params.without_genres = '10762';
  }
  if (isKidsMode()) {
    params.include_adult = 'false';
    params.without_genres = '27,53,80';
    if (b.media === 'movie') {
      params.certification_country = 'RU';
      params['certification.lte'] = '12+';
    } else if (!genres.length) {
      params.with_genres = '16,10762';
    }
  }

  tmdbGet('/discover/' + b.media, params).then(function (d) {
    if (reqId !== b.reqId) return;
    b.loading = false;
    if (d) {
      b.error = '';
      b.page = nextPage;
      b.totalPages = d.total_pages || 1;
      b.totalResults = d.total_results || 0;
      var added = (d.results || []).filter(function (r) {
        return r && safeTmdbPath(r.poster_path) && !isKidsBlocked(r);
      }).map(function (r) {
        return toMeta(r, b.media);
      });
      b.items = b.items.concat(added).slice(0, 240);
    } else {
      b.error = state.tmdbLastError || 'network';
    }
    if (c.open && c.tab === tabId && !c.stack.length) renderCine();
  });
}

function renderChipsRowHtml(chips, rowFocused, focusIdx) {
  return chips.map(function (ch, idx) {
    if (ch.kind === 'sep') return '<div class="cine-chip-sep"></div>';
    var cls = 'cine-chip';
    if (ch.active) cls += ' on';
    if (rowFocused && idx === focusIdx) cls += ' focus';
    return '<div class="' + cls + '">' + escHtml(ch.label) + '</div>';
  }).join('');
}

function renderBrowseBody(tabId) {
  var c = initCineState();
  var b = c.browse[tabId];
  if (!b) return '';
  var inContent = c.focusRow === 'content';
  var gChips = getGenreChips(tabId);
  var fChips = getFilterChips(tabId);
  var statusTxt = b.loading && !b.items.length
    ? '⏳ Загружаю...'
    : (b.error && !b.items.length ? 'Ошибка TMDB' : ('Найдено: ' + (b.totalResults || b.items.length) + (b.loading ? ' (подгружаю...)' : '')));

  var emptyMsg = b.loading
    ? '⏳ Загружаю каталог...'
    : (b.error ? getTmdbErrorText() : 'По выбранным фильтрам ничего не найдено.');
  var gridHtml = b.items.length
    ? '<div class="cine-grid">' + b.items.map(function (it, i) {
        return renderPosterCardHtml(it, inContent && b.rowZone === 'grid' && i === b.gridIdx, 'cine-grid-item');
      }).join('') + '</div>'
    : '<div class="cine-empty">' + escHtml(emptyMsg) + '</div>';

  return '<div class="cine-browse">' +
    '<div class="cine-chips-row" id="tr-cine-genres">' + renderChipsRowHtml(gChips, inContent && b.rowZone === 'genres', b.genreIdx) + '</div>' +
    '<div class="cine-chips-row" id="tr-cine-filters">' + renderChipsRowHtml(fChips, inContent && b.rowZone === 'filters', b.filterIdx) + '</div>' +
    '<div class="cine-browse-meta"><span>' + escHtml(statusTxt) + '</span><span>◀▶▲▼: Выбор • OK: Применить / Открыть</span></div>' +
    '<div class="cine-grid-scroll" id="tr-cine-grid-scroll">' + gridHtml + '</div>' +
    '</div>';
}

function getCineKbRows() {
  var s = initCineState().search;
  var base = s.lang === 'EN' ? KB_EN : KB_RU;
  var rows = base.slice(0, 4);
  rows.push([s.lang === 'EN' ? 'RU' : 'EN', 'ПРОБЕЛ', 'ОЧИСТИТЬ']);
  return rows;
}

function runCineSearch() {
  var c = initCineState();
  var s = c.search;
  var q = s.query.trim();
  clearTimeout(s.timer);
  var reqId = ++s.reqId;
  if (!q) {
    s.results = [];
    s.loading = false;
    s.resIdx = 0;
    if (c.open && c.tab === 'search' && !c.stack.length) renderCine();
    return;
  }
  s.loading = true;
  s.timer = setTimeout(function () {
    var sParams = { query: q, page: 1, include_adult: 'false' };
    tmdbGet('/search/multi', sParams).then(function (d) {
      if (reqId !== s.reqId) return;
      s.loading = false;
      s.results = ((d && d.results) || []).filter(function (r) {
        return r && (r.media_type === 'movie' || r.media_type === 'tv') && safeTmdbPath(r.poster_path) && !isKidsBlocked(r);
      }).map(function (r) { return toMeta(r); });
      s.resIdx = s.results.length ? 1 : 0;
      if (c.open && c.tab === 'search' && !c.stack.length) renderCine();
    });
  }, 400);
}

function renderSearchBody() {
  var c = initCineState();
  var s = c.search;
  var inContent = c.focusRow === 'content';
  var kbRows = getCineKbRows();

  var kbHtml = kbRows.map(function (row, rIdx) {
    return '<div class="cine-kb-row">' + row.map(function (k, kIdx) {
      var cls = 'cine-kb-key';
      if (rIdx === 0 && k !== '⌫') cls += ' num';
      if (k === 'ПРОБЕЛ') cls += ' wide';
      else if (k === 'ОЧИСТИТЬ') cls += ' med';
      if (inContent && s.focusSide === 'kb' && s.kbRow === rIdx && s.kbCol === kIdx) cls += ' focus';
      return '<div class="' + cls + '">' + escHtml(k) + '</div>';
    }).join('') + '</div>';
  }).join('');

  var rightHtml = '';
  var qTrim = s.query.trim();
  if (!qTrim) {
    var recent = getCineRecent();
    rightHtml = '<div style="font-size:1.25rem;font-weight:700;margin-bottom:.6rem;color:#cbd5e1">Недавние запросы</div>' +
      (recent.length
        ? '<div class="cine-recent-list">' + recent.map(function (r, i) {
            var on = inContent && s.focusSide === 'res' && s.recentIdx === i;
            return '<div class="cine-recent-chip' + (on ? ' focus' : '') + '">' + escHtml(r) + '</div>';
          }).join('') + '</div>'
        : '<div class="cine-empty" style="padding:1rem 0">Начните вводить название с экранной или обычной клавиатуры</div>');
  } else if (s.loading) {
    rightHtml = '<div class="cine-empty">⏳ Ищу «' + escHtml(qTrim) + '» в TMDB...</div>';
  } else {
    var fbOn = inContent && s.focusSide === 'res' && s.resIdx === 0;
    var emptyResMsg = state.tmdbLastError ? getTmdbErrorText() : 'В TMDB ничего не нашлось.';
    var cards = s.results.length
      ? '<div class="cine-search-grid">' + s.results.map(function (it, i) {
          return renderPosterCardHtml(it, inContent && s.focusSide === 'res' && (i + 1) === s.resIdx, 'cine-search-item');
        }).join('') + '</div>'
      : '<div class="cine-empty" style="padding:1rem 0">' + escHtml(emptyResMsg) + '</div>';
    rightHtml = '<div style="font-size:1.1rem;color:#94a3b8;margin-bottom:.55rem;flex-shrink:0">Результаты TMDB: ' + s.results.length + '</div>' +
      '<div class="cine-grid-scroll" id="tr-cine-search-scroll" style="padding-top:.2rem">' +
      '<div class="cine-rt-fallback' + (fbOn ? ' focus' : '') + '" style="margin:0 0 1rem 0">🔍 Искать «' + escHtml(qTrim) + '» на RuTube</div>' +
      cards +
      '</div>';
  }

  return '<div class="cine-search-wrap">' +
    '<div class="cine-search-left">' +
    '  <div class="cine-search-input' + (inContent && s.focusSide === 'kb' ? ' active' : '') + '">' +
    (s.query ? escHtml(s.query) : '<span style="color:#64748b">Введите название фильма или сериала...</span>') +
    '  </div>' +
    '  <div id="tr-cine-kb-grid">' + kbHtml + '</div>' +
    '</div>' +
    '<div class="cine-search-right">' + rightHtml + '</div>' +
    '</div>';
}

function renderMyListBody() {
  var c = initCineState();
  var list = getVisibleCineList();
  if (c.mylistIdx >= list.length) c.mylistIdx = Math.max(0, list.length - 1);
  var inContent = c.focusRow === 'content';
  var gridHtml = list.length
    ? '<div class="cine-grid">' + list.map(function (it, i) {
        var cardItem = it;
        if (state.newEp && state.newEp[it.id]) {
          cardItem = cloneMeta(it);
          cardItem.progLabel = state.newEp[it.id].label;
        }
        return renderPosterCardHtml(cardItem, inContent && i === c.mylistIdx, 'cine-grid-item');
      }).join('') + '</div>'
    : '<div class="cine-empty">Ваш список пока пуст. Откройте любой фильм или сериал и нажмите «☆ В мой список».</div>';
  return '<div class="cine-browse">' +
    '<div class="cine-browse-meta"><span>⭐ Избранное кинотеатра: ' + list.length + '</span><span>OK: Открыть • Назад: В меню вкладок</span></div>' +
    '<div class="cine-grid-scroll" id="tr-cine-mylist-scroll">' + gridHtml + '</div>' +
    '</div>';
}

function scanNewEps() {
  if (state.newEpScan) return;
  state.newEpScan = true;
  state.newEp = {};
  getVisibleCineList().filter(function (m) { return m && m.tv; }).slice(0, 15).forEach(function (m) {
    var tmdbId = safeNumId(m.id);
    if (!tmdbId) return;
    tmdbGet('/tv/' + tmdbId).then(function (d) {
      var l = d && d.last_episode_to_air;
      if (!l || !l.air_date || Date.now() - Date.parse(l.air_date) > 21 * 864e5) return;
      var pr = getCineProg(m.id);
      if (pr && (pr.s > l.season_number || (pr.s === l.season_number && pr.e >= l.episode_number))) return;
      searchCineEpisodeHits(m, l.season_number, l.episode_number).then(function (h) {
        if (!h || !h.length) return;
        state.newEp[m.id] = {
          label: '🆕 S' + l.season_number + '·E' + l.episode_number,
          s: l.season_number,
          e: l.episode_number
        };
        if (state.focusZone === 'cine') renderCine();
      });
    });
  });
}

function epMax(eps) {
  return eps.reduce(function (m, e) { return Math.max(m, e.episode_number || 0); }, 0);
}

function applyAvail(page) {
  var a = page.avail || {}, raw = page.epsRaw || {}, keys = Object.keys(a);
  if (!keys.length) {
    Object.keys(raw).forEach(function (sn) { page.episodes[sn] = raw[sn]; });
    return;
  }
  var nums = keys.map(function (k) { return parseInt(k.split(':')[1], 10); });
  var uniqNums = nums.filter(function (n, i) { return n > 0 && nums.indexOf(n) === i; }).sort(function (x, y) { return x - y; });
  var aboveS1 = page.s1Count ? uniqNums.filter(function (n) { return n > page.s1Count; }).length : 0;
  var all = page.seasonsAll || [1];
  if (all.length > 1 && !page.sawSeason && page.s1Count && aboveS1 >= 2 && (!raw[1] || raw[1].length < uniqNums.length)) {
    page.abs = true;
    page.seasons = [1];
    page.episodes[1] = uniqNums.map(function (n) {
      return { episode_number: n, name: 'Серия ' + n };
    });
  } else {
    page.abs = false;
    page.seasons = all.slice();
    Object.keys(raw).forEach(function (sn) {
      page.episodes[sn] = raw[sn].map(function (ep) {
        if (!ep) return ep;
        var has = Boolean(a[sn + ':' + ep.episode_number]);
        if (ep._onRutube === has) return ep;
        var copyEp = {};
        Object.keys(ep).forEach(function (ek) { copyEp[ek] = ep[ek]; });
        copyEp._onRutube = has;
        return copyEp;
      });
    });
  }
  var si = page.seasons.indexOf(page.activeSeason);
  if (si === -1) {
    if (page.scanComplete) {
      page.activeSeason = page.seasons[0];
      page.seasonIdx = 0;
      if (!page.episodes[page.activeSeason]) loadSeasonEpisodes(page, page.activeSeason);
    }
  } else {
    page.seasonIdx = si;
  }
  var list = page.episodes[page.activeSeason] || [];
  if (!page.epSet && list.length) {
    var pr = getCineProg(page.meta.id), ix = -1;
    list.forEach(function (e, i) { if (pr && e.episode_number === pr.e) ix = i; });
    if (ix >= 0) {
      page.epIdx = ix;
      page.epSet = true;
    } else if (page.scanComplete) {
      page.epIdx = 0;
      page.epSet = true;
    }
  }
  page.epIdx = Math.min(page.epIdx, Math.max(0, list.length - 1));
}

function openSimilar(m) {
  var tmdbId = m && safeNumId(m.id);
  if (!tmdbId) return;
  var kind = m.tv ? 'tv' : 'movie';
  var sReq = ++state.simReq;
  tmdbGet('/' + kind + '/' + tmdbId + '/recommendations').then(function (d) {
    if (sReq !== state.simReq || state.focusZone !== 'cine') return;
    var rs = ((d && d.results) || []).filter(function (r) { return r && !isKidsBlocked(r); }).slice(0, 10);
    if (!rs.length) { showToast('Похожего не нашёл'); return; }
    openPick('🎯 Похожее', rs.map(function (r) {
      var x = toMeta(r, kind);
      return { label: x.title + (x.year ? ' (' + x.year + ')' : ''), sub: x.rating, run: function () { openTitle(x); } };
    }));
  });
}

function openRandomPick() {
  var G = isKidsMode()
    ? [['✨ Любой (детский)', ''], ['🧸 Мультфильмы', 16], ['👪 Семейный', 10751], ['😂 Комедия', 35], ['🧭 Приключения', 12]]
    : [['✨ Любой', ''], ['😂 Комедия', 35], ['💥 Боевик', 28], ['🔪 Триллер', 53], ['🚀 Фантастика', 878], ['👻 Ужасы', 27], ['❤️ Мелодрама', 10749], ['🎭 Драма', 18]];
  openPick('🎲 Случайный фильм', G.map(function (g) {
    return { label: g[0], run: function () { rollRandom(g[1]); } };
  }));
}

function rollRandom(genre) {
  showToast('Кручу барабан...');
  var sReq = ++state.simReq;
  var params = { with_genres: genre, 'vote_average.gte': 7, 'vote_count.gte': 1000, sort_by: 'popularity.desc', page: 1 + Math.floor(Math.random() * 8) };
  if (isKidsMode()) {
    params.include_adult = 'false';
    params.without_genres = '27,53,80';
    params.certification_country = 'RU';
    params['certification.lte'] = '12+';
    if (!genre) params.with_genres = '16,10751';
  }
  tmdbGet('/discover/movie', params).then(function (d) {
    if (sReq !== state.simReq || state.focusZone !== 'cine') return;
    var rs = ((d && d.results) || []).filter(function (r) { return r && !isKidsBlocked(r); });
    if (!rs.length) { showToast('Не вышло, попробуй ещё'); return; }
    openTitle(toMeta(rs[Math.floor(Math.random() * rs.length)], 'movie'));
  });
}

function splitTmdbEpisodesByGap(epsList) {
  var chunks = [[]];
  for (var i = 0; i < epsList.length; i++) {
    if (i > 0 && epsList[i].air_date && epsList[i - 1].air_date) {
      var gapDays = (Date.parse(epsList[i].air_date) - Date.parse(epsList[i - 1].air_date)) / 864e5;
      if (gapDays > 75 && chunks[chunks.length - 1].length >= 4) {
        chunks.push([]);
      }
    }
    chunks[chunks.length - 1].push(epsList[i]);
  }
  if (chunks.length > 1 && chunks[chunks.length - 1].length < 4) {
    var tail = chunks.pop();
    chunks[chunks.length - 1] = chunks[chunks.length - 1].concat(tail);
  }
  return chunks;
}

function loadSeasonEpisodes(page, seasonNum) {
  if (!page || !page.meta || !page.meta.tv) return;
  var sNum = safeNumId(seasonNum);
  var tmdbId = safeNumId(page.meta.id);
  if (!tmdbId || !sNum) return;
  page.activeSeason = seasonNum;
  if (page.episodes[seasonNum]) {
    page.epLoading = false;
    renderCine();
    return;
  }
  page.epLoading = true;
  renderCine();
  tmdbGet('/tv/' + tmdbId + '/season/' + sNum).then(function (d) {
    if (!d || !Array.isArray(d.episodes)) {
      if (page.activeSeason === seasonNum) page.epLoading = false;
      if (getCineTop() === page) renderCine();
      return;
    }
    var today = new Date();
    var todayStr = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
    var aired = d.episodes.filter(function (ep) {
      return ep && (!ep.air_date || ep.air_date <= todayStr);
    });
    var epsList = aired.length ? aired : d.episodes;

    if (Number(sNum) > 1 && epsList.length && epsList[0] && epsList[0].episode_number > 1) {
      page.continuous = true;
    }

    var isSingleAnime = page.seasonsAll && page.seasonsAll.length === 1 && Number(sNum) === 1 &&
      (page.meta.genre_ids || []).indexOf(16) >= 0 && epsList.length >= 16;
    if (isSingleAnime) {
      var chunks = splitTmdbEpisodesByGap(epsList);
      if (chunks.length > 1) {
        page.virtualSeasons = true;
        page.epsRaw = {};
        page.episodes = {};
        page.seasons = [];
        chunks.forEach(function (chunk, ci) {
          var sn = ci + 1;
          page.seasons.push(sn);
          var mapped = chunk.map(function (origEp, ei) {
            var copyEp = {};
            Object.keys(origEp).forEach(function (k) { copyEp[k] = origEp[k]; });
            copyEp.absEp = origEp.episode_number;
            copyEp.episode_number = ei + 1;
            return copyEp;
          });
          page.epsRaw[sn] = mapped;
          page.episodes[sn] = mapped;
        });
        page.seasonsAll = page.seasons.slice();
        var prog = getCineProg(page.meta.id);
        var targetS = (prog && prog.s && page.episodes[prog.s]) ? prog.s : 1;
        page.activeSeason = targetS;
        page.seasonIdx = page.showingMovies ? page.seasons.length : Math.max(0, page.seasons.indexOf(targetS));
        var tList = page.episodes[targetS] || [];
        if (prog && prog.s === targetS && prog.e) {
          for (var pi = 0; pi < tList.length; pi++) {
            if (tList[pi].episode_number === prog.e) { page.epIdx = pi; break; }
          }
          page.epIdx = Math.min(page.epIdx, Math.max(0, tList.length - 1));
        } else {
          page.epIdx = 0;
        }
        page.epLoading = false;
        if (getCineTop() === page) renderCine();
        return;
      }
    }

    page.epsRaw = page.epsRaw || {};
    page.epsRaw[seasonNum] = epsList;
    page.episodes[seasonNum] = epsList;
    if (page.activeSeason === seasonNum) {
      page.epLoading = false;
    }
    if (page.scanned) applyAvail(page);
    if (getCineTop() === page) renderCine();
  });
}

function setTitleFilmVideo(page, video) {
  var vid = video && safeId(video.id);
  if (!vid) return;
  video._dubOk = true;
  page.filmVideo = video;
  page.captions = [];
  state.captions = [];
  if (getCineTop() === page) renderCine();
  safeFetchJson('https://rutube.ru/api/play/options/' + vid + '/?no_404=true&referer=https://rutube.ru').then(function (d) {
    if (page.filmVideo !== video) return;
    page.captions = captionsOf(d);
    if (getCineTop() === page) {
      state.captions = page.captions;
      renderCine();
    }
  });
}

function findTitleFilmVersions(page, runtime) {
  var meta = page.meta;
  var queries = [meta.title + (meta.year ? ' ' + meta.year : ''), meta.title + ' фильм', meta.title];
  Promise.all(queries.map(function (q) {
    return safeFetchJson('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(q) + '&page=1&limit=50');
  })).then(function (res) {
    if (initCineState().stack.indexOf(page) === -1) return;
    var seen = {};
    page.versions = [];
    res.forEach(function (x) {
      var safeList = filterKidsVideos((x && x.results) || []);
      safeList.forEach(function (r) {
        if (seen[r.id] || !matchesMeta(r, meta, runtime)) return;
        seen[r.id] = true;
        page.versions.push({ dub: detectDub(r), video: serializeVideo(r) });
      });
    });
    if (!page.versions.length) {
      page.filmStatus = 'На RuTube подходящего видео не нашлось';
      if (getCineTop() === page) renderCine();
      return;
    }
    var normMetaTitle = normalizeSeriesBase(meta.title);
    page.versions.sort(function (a, b) {
      var ta = normalizeSeriesBase(a.video.title || '');
      var tb = normalizeSeriesBase(b.video.title || '');
      var sa = (normMetaTitle && ta.indexOf(normMetaTitle) === 0 ? 0 : 1) + (meta.year && String(a.video.title || '').indexOf(meta.year) !== -1 ? 0 : 1);
      var sb = (normMetaTitle && tb.indexOf(normMetaTitle) === 0 ? 0 : 1) + (meta.year && String(b.video.title || '').indexOf(meta.year) !== -1 ? 0 : 1);
      if (sa !== sb) return sa - sb;
      return (b.video.duration || 0) - (a.video.duration || 0);
    });
    var pref = readPref('tr_dub');
    var best = page.versions.filter(function (x) { return x.dub === pref; })[0] || page.versions[0];
    page.filmStatus = 'Найдено версий: ' + page.versions.length;
    setTitleFilmVideo(page, best.video);
  });
}

function getTitleSeasonTabCount(page) {
  var sc = (page && page.seasons) ? page.seasons.length : 0;
  var mc = (page && page.relatedMovies && page.relatedMovies.length) ? 1 : 0;
  return sc + mc;
}

function loadRelatedAnimeMovies(page) {
  if (!page || !page.meta || !page.meta.tv || !page.detail) return;
  var genreIds = page.meta.genre_ids || [];
  if (genreIds.indexOf(16) === -1) return;
  var isJa = page.detail.original_language === 'ja' ||
    (Array.isArray(page.detail.origin_country) && page.detail.origin_country.indexOf('JP') !== -1);
  if (!isJa) return;

  var queries = [];
  function addQ(q) {
    var s = String(q || '').replace(/\s+/g, ' ').trim();
    if (s && queries.indexOf(s) === -1) queries.push(s);
  }
  addQ(page.detail.original_name || page.meta.orig);
  addQ(extractTitleVariants(page.meta).primaryRu);
  if (!queries.length) return;

  Promise.all(queries.slice(0, 2).map(function (q) {
    return tmdbGet('/search/movie', { query: q, page: 1, include_adult: 'false' });
  })).then(function (resList) {
    if (initCineState().stack.indexOf(page) === -1) return;
    var today = new Date();
    var todayStr = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
    var seen = {};
    var raw = [];
    resList.forEach(function (d) {
      ((d && d.results) || []).forEach(function (m) {
        if (!m || !m.id || seen[m.id]) return;
        if (!safeTmdbPath(m.poster_path)) return;
        if ((m.genre_ids || []).indexOf(16) === -1) return;
        if (m.original_language !== 'ja') return;
        if ((m.vote_count || 0) < 10) return;
        if (!m.release_date || m.release_date > todayStr) return;
        if (isKidsBlocked(m)) return;
        seen[m.id] = true;
        raw.push(m);
      });
    });
    if (!raw.length) return;
    raw.sort(function (a, b) { return (b.vote_count || 0) - (a.vote_count || 0); });
    var topMovies = raw.slice(0, 20);
    topMovies.sort(function (a, b) { return (a.release_date || '').localeCompare(b.release_date || ''); });
    page.relatedMovies = topMovies.map(function (r) { return toMeta(r, 'movie'); });
    if (page.relatedMovies.length && getCineTop() === page) renderCine();
  });
}

function openTitle(meta) {
  var c = initCineState();
  state.cinePlayReq = (state.cinePlayReq || 0) + 1;
  if (c.stack.length >= 8) c.stack.shift();
  var copy = cloneMeta(meta);
  var prog = copy.tv ? getCineProg(copy.id) : null;
  var initSeason = prog && prog.s ? prog.s : 1;
  var initEpIdx = prog && prog.e ? Math.max(0, prog.e - 1) : 0;

  var page = {
    type: 'title',
    meta: copy,
    detail: null,
    versions: [],
    filmVideo: null,
    captions: [],
    filmStatus: copy.tv ? '' : 'Ищу фильм на RuTube...',
    focusArea: 'buttons',
    btnIdx: 0,
    seasonIdx: 0,
    epIdx: initEpIdx,
    seasons: [],
    episodes: {},
    relatedMovies: [],
    showingMovies: false,
    epLoading: Boolean(copy.tv),
    activeSeason: initSeason,
    continuous: false,
    virtualSeasons: false,
    seasonCounts: {},
    seasonRanges: {}
  };
  c.stack.push(page);
  c.open = true;
  state.focusZone = 'cine';
  state.captions = [];
  renderCine();

  var tmdbId = safeNumId(copy.id);
  if (!tmdbId) {
    page.epLoading = false;
    if (!copy.tv) page.filmStatus = 'Некорректный идентификатор';
    renderCine();
    return;
  }
  tmdbGet((copy.tv ? '/tv/' : '/movie/') + tmdbId).then(function (d) {
    if (!d) {
      page.epLoading = false;
      if (!copy.tv && !page.filmVideo) page.filmStatus = 'Не удалось загрузить детали';
      if (getCineTop() === page) renderCine();
      return;
    }
    page.detail = d;
    if (!copy.desc && d.overview) copy.desc = d.overview;
    if (!copy.year) copy.year = String(d.release_date || d.first_air_date || '').slice(0, 4);
    if (!copy.score && d.vote_average) { copy.score = d.vote_average; copy.rating = '★ ' + d.vote_average.toFixed(1); }
    var bPath = safeTmdbPath(d.backdrop_path);
    var pPath = safeTmdbPath(d.poster_path);
    if (!copy.backdrop && bPath) copy.backdrop = 'https://image.tmdb.org/t/p/w1280' + bPath;
    if (!copy.art && pPath) copy.art = 'https://image.tmdb.org/t/p/w342' + pPath;
    if ((!copy.genre_ids || !copy.genre_ids.length) && d.genres && d.genres.length) {
      copy.genre_ids = d.genres.map(function (g) { return g.id; });
    }

    if (copy.tv) {
      var rawSeasons = (d.seasons || []).filter(function (s) { return s.season_number > 0; });
      if (!rawSeasons.length && d.seasons && d.seasons.length) rawSeasons = d.seasons;
      page.seasons = rawSeasons.map(function (s) { return s.season_number; });
      if (!page.seasons.length) page.seasons = [1];
      page.seasonsAll = page.seasons.slice();
      page.s1Count = (rawSeasons[0] && rawSeasons[0].episode_count) || 0;

      var cumEp = 0;
      page.seasonCounts = {};
      page.seasonRanges = {};
      rawSeasons.forEach(function (rs) {
        var sn = rs.season_number;
        var cnt = rs.episode_count || 0;
        page.seasonCounts[sn] = cnt;
        if (cnt > 0) {
          page.seasonRanges[sn] = (cumEp + 1) + '–' + (cumEp + cnt);
          cumEp += cnt;
        }
      });

      var sIdx = page.seasons.indexOf(initSeason);
      if (sIdx === -1) sIdx = 0;
      page.seasonIdx = sIdx;
      loadSeasonEpisodes(page, page.seasons[sIdx]);
      loadRelatedAnimeMovies(page);
      if (page.seasons.length > 1 && page.seasons[sIdx] !== page.seasons[1]) {
        tmdbGet('/tv/' + tmdbId + '/season/' + page.seasons[1]).then(function (s2d) {
          if (s2d && Array.isArray(s2d.episodes) && s2d.episodes.length && s2d.episodes[0] && s2d.episodes[0].episode_number > 1) {
            page.continuous = true;
            if (getCineTop() === page) renderCine();
          }
        });
      }
    } else {
      var runtime = d.runtime ? d.runtime * 60 : 0;
      findTitleFilmVersions(page, runtime);
    }
    if (getCineTop() === page) renderCine();
  });
}

function getTitleButtons(page) {
  var m = page.meta;
  var btns = [];
  if (m.tv) {
    var prog = getCineProg(m.id);
    var sNum = page.activeSeason || (prog && prog.s) || 1;
    if (page.abs) sNum = 1;
    var epl = page.episodes[sNum] || [];
    var eNum = (prog && prog.s === sNum && prog.e) || (epl[0] ? epl[0].episode_number : 1);
    var labelPlay;
    if (page.continuous) {
      labelPlay = (prog && prog.s === sNum) ? ('▶ Продолжить ' + eNum + ' серию') : ('▶ Смотреть ' + eNum + ' серию');
    } else {
      labelPlay = (prog && prog.s === sNum) ? ('▶ Продолжить S' + sNum + '·E' + eNum) : ('▶ Смотреть S' + sNum + '·E' + eNum);
    }
    btns.push({
      id: 'play',
      primary: true,
      label: labelPlay,
      run: function () {
        var eps = page.episodes[sNum] || [];
        var foundEp = null;
        eps.forEach(function (x) { if (x.episode_number === eNum) foundEp = x; });
        playCineEpisode(m, sNum, eNum, page.seasons, epMax(eps), {
          continuous: Boolean(page.continuous),
          absEp: (foundEp && foundEp.absEp) || 0,
          runtime: (foundEp && foundEp.runtime) ? foundEp.runtime * 60 : 0
        });
      }
    });
    btns.push({ id: 'voice', label: '🎙 Озвучка', run: openVoiceMenu });
  } else {
    var fv = page.filmVideo;
    if (fv) {
      var saved = getSavedPosition(fv.id);
      btns.push({
        id: 'play',
        primary: true,
        label: saved ? ('▶ Продолжить с ' + formatDuration(saved.pos)) : '▶ Смотреть',
        run: function () {
          state.cineCtx = { meta: m, s: 0, e: 0, seasons: [], epCount: 0, videoId: fv.id };
          playVideo(fv, { cine: true });
        }
      });
      if (saved) {
        btns.push({
          id: 'restart',
          label: '⏮ С начала',
          run: function () {
            clearSavedPosition(fv.id);
            state.cineCtx = { meta: m, s: 0, e: 0, seasons: [], epCount: 0, videoId: fv.id };
            playVideo(fv, { cine: true });
          }
        });
      }
      btns.push({
        id: 'voice',
        label: '🎙 Озвучка (' + page.versions.length + ')',
        run: openVoiceMenu
      });
      var sub = (state.captions || []).filter(function (x) { return x.code === readPref('tr_sub'); })[0];
      btns.push({
        id: 'subs',
        label: '💬 ' + (sub ? (sub.langTitle || sub.code) : 'Субтитры'),
        run: openSubMenu
      });
    }
  }

  btns.push({ id: 'similar', label: '🎯 Похожее', run: function () { openSimilar(m); } });
  var inList = isInCineList(m.id);
  btns.push({
    id: 'mylist',
    label: inList ? '★ В моём списке' : '☆ В мой список',
    run: function () { toggleCineList(m); renderCine(); }
  });
  btns.push({
    id: 'manual',
    label: '🔍 Найти на RuTube вручную',
    run: function () {
      searchManually(m.title + (m.tv ? ' 1 сезон 1 серия' : (m.year ? ' ' + m.year : '')));
    }
  });
  return btns;
}

function renderTitleBody(page) {
  var m = page.meta;
  var d = page.detail || {};
  var bg = safeUrl(m.backdrop || m.art);
  var poster = safeUrl(m.art);
  var activeS = safeInt(page.activeSeason);
  var badges = [];
  if (m.rating) badges.push('<span class="cine-badge-score' + (m.score < 7 ? ' mid' : '') + '">' + escHtml(m.rating) + '</span>');
  if (m.year) badges.push('<span class="cine-badge-pill">' + escHtml(m.year) + '</span>');
  if (m.tv) {
    var sc = safeInt(d.number_of_seasons || page.seasons.length);
    if (sc > 0) badges.push('<span class="cine-badge-pill">' + sc + ' сез.</span>');
  } else if (safeInt(d.runtime) > 0) {
    badges.push('<span class="cine-badge-pill">' + safeInt(d.runtime) + ' мин</span>');
  }
  if (d.genres && d.genres.length) {
    badges.push('<span class="cine-badge-pill">' + escHtml(d.genres.slice(0, 3).map(function (g) { return g.name; }).join(', ')) + '</span>');
  }

  var btns = getTitleButtons(page);
  if (page.btnIdx >= btns.length) page.btnIdx = Math.max(0, btns.length - 1);
  var btnsHtml = '<div class="cine-btn-row" id="tr-cine-title-btns">' + btns.map(function (b, i) {
    var cls = 'cine-btn';
    if (b.primary) cls += ' primary';
    if (page.focusArea === 'buttons' && i === page.btnIdx) cls += ' focus';
    return '<div class="' + cls + '">' + escHtml(b.label) + '</div>';
  }).join('') + '</div>';

  var filmStatusHtml = '';
  if (!m.tv) {
    var fSt = page.filmStatus || '';
    var stCls = page.filmVideo ? 'ok' : (fSt.indexOf('Ищу') === 0 ? 'wait' : 'warn');
    var stTxt = page.filmVideo ? ('✓ RuTube: ' + page.filmVideo.title + ' (' + detectDub(page.filmVideo) + ')') : fSt;
    filmStatusHtml = '<div class="cine-film-status ' + stCls + '">' + escHtml(stTxt) + '</div>';
  }

  var seriesHtml = '';
  if (m.tv) {
    var relMovies = page.relatedMovies || [];
    var hasRelMovies = relMovies.length > 0;
    var seasonsHtml = '<div class="cine-seasons-row" id="tr-cine-seasons">' + page.seasons.map(function (sn, idx) {
      var cls = 'cine-chip';
      if (!page.showingMovies && sn === page.activeSeason) cls += ' on';
      if (page.focusArea === 'seasons' && idx === page.seasonIdx) cls += ' focus';
      var chipLabel = (page.continuous && page.seasonRanges && page.seasonRanges[sn])
        ? ('Серии ' + page.seasonRanges[sn])
        : ('Сезон ' + safeInt(sn));
      return '<div class="' + cls + '">' + escHtml(chipLabel) + '</div>';
    }).join('') +
      (hasRelMovies
        ? ('<div class="cine-chip' + (page.showingMovies ? ' on' : '') + (page.focusArea === 'seasons' && page.seasonIdx === page.seasons.length ? ' focus' : '') + '">🎬 Фильмы (' + relMovies.length + ')</div>')
        : '') +
      '</div>';

    var eps = page.episodes[page.activeSeason] || [];
    var epsHtml = '';
    if (page.showingMovies && hasRelMovies) {
      if (page.epIdx >= relMovies.length) page.epIdx = Math.max(0, relMovies.length - 1);
      epsHtml = '<div class="cine-ep-scroll" id="tr-cine-eps-scroll"><div class="cine-ep-grid" id="tr-cine-eps">' + relMovies.map(function (mv, idx) {
        var mvCls = 'cine-ep' + (page.focusArea === 'episodes' && idx === page.epIdx ? ' focus' : '');
        var mvThumb = safeUrl(mv.backdrop || mv.art);
        return '<div class="' + mvCls + '">' +
          '<div class="cine-ep-thumb-box">' +
          (mvThumb ? '<img class="cine-ep-thumb" src="' + escHtml(mvThumb) + '">' : '') +
          '<div class="cine-ep-num">🎬 ' + escHtml(mv.year || 'Фильм') + '</div>' +
          (mv.rating ? '<div class="cine-ep-dur">' + escHtml(mv.rating) + '</div>' : '') +
          '</div>' +
          '<div class="cine-ep-body">' +
          '  <div class="cine-ep-name">' + escHtml(mv.title) + '</div>' +
          '  <div class="cine-ep-sub">' + escHtml(mv.desc || '') + '</div>' +
          '</div></div>';
      }).join('') + '</div></div>';
    } else {
      if (page.epIdx >= eps.length) page.epIdx = Math.max(0, eps.length - 1);
      var prog = getCineProg(m.id);
      var watchedMap = (prog && prog.watched) || {};

      if (page.epLoading) {
        epsHtml = '<div class="cine-empty" style="padding:1.5rem 0">⏳ Загружаю серии ' + activeS + ' сезона...</div>';
      } else if (!eps.length) {
        var noEpMsg = state.tmdbLastError ? getTmdbErrorText() : 'Список серий этого сезона пока пуст на TMDB.';
        epsHtml = '<div class="cine-empty" style="padding:1.5rem 0">' + escHtml(noEpMsg) + '</div>';
      } else {
        epsHtml = '<div class="cine-ep-scroll" id="tr-cine-eps-scroll"><div class="cine-ep-grid" id="tr-cine-eps">' + eps.map(function (ep, idx) {
          var epNum = safeInt(ep.episode_number);
          var epRt = safeInt(ep.runtime);
          var isWatched = Boolean(watchedMap[page.activeSeason + '_' + epNum]);
          var isCur = prog && prog.s === page.activeSeason && prog.e === epNum;
          var cls = 'cine-ep';
          if (isWatched) cls += ' watched';
          if (page.focusArea === 'episodes' && idx === page.epIdx) cls += ' focus';
          var stPath = safeTmdbPath(ep.still_path);
          var thumb = safeUrl(stPath ? ('https://image.tmdb.org/t/p/w300' + stPath) : (m.backdrop || m.art));
          var epTitle = epNum + '. ' + (ep.name || ('Серия ' + epNum));
          var epBadge = page.continuous ? ('E' + epNum) : ('S' + activeS + '·E' + epNum);
          return '<div class="' + cls + '">' +
            '<div class="cine-ep-thumb-box">' +
            (thumb ? '<img class="cine-ep-thumb" src="' + escHtml(thumb) + '">' : '') +
            '<div class="cine-ep-num">' + epBadge + '</div>' +
            (isWatched ? '<div class="cine-ep-check">✓</div>' : '') +
            (epRt > 0 ? '<div class="cine-ep-dur">' + epRt + ' мин</div>' : '') +
            (isCur ? '<div class="cine-ep-prog-bar"></div>' : '') +
            '</div>' +
            '<div class="cine-ep-body">' +
            '  <div class="cine-ep-name">' + escHtml(epTitle) + '</div>' +
            '  <div class="cine-ep-sub">' + escHtml(ep.overview || ep.air_date || '') + '</div>' +
            '</div></div>';
        }).join('') + '</div></div>';
      }
    }
    seriesHtml = (page.abs && !hasRelMovies ? '' : seasonsHtml) + epsHtml;
  }

  return '<div class="cine-title-wrap">' +
    (bg ? '<img class="cine-title-bg" src="' + escHtml(bg) + '">' : '') +
    '<div class="cine-title-grad"></div>' +
    '<div class="cine-title-inner">' +
    '  <div class="cine-title-top">' +
    (poster ? '<img class="cine-title-poster" src="' + escHtml(poster) + '">' : '') +
    '    <div class="cine-title-info">' +
    '      <div class="cine-title-h1">' + escHtml(m.title + (m.year ? ' (' + m.year + ')' : '')) + '</div>' +
    '      <div class="cine-title-badges">' + badges.join('') + '</div>' +
    '      <div class="cine-title-desc">' + escHtml(m.desc || '') + '</div>' +
    btnsHtml + filmStatusHtml +
    '    </div>' +
    '  </div>' +
    seriesHtml +
    '</div></div>';
}

function hasSearchableLetters(str) {
  return /[a-zA-Zа-яА-ЯёЁ]/.test(String(str || ''));
}

function extractTitleVariants(meta) {
  var rawTitle = String((meta && meta.title) || '').replace(/\s*\(\d{4}\)\s*$/, '').trim();
  var rawOrig = String((meta && meta.orig) || '').replace(/\s*\(\d{4}\)\s*$/, '').trim();
  var primaryRu = rawTitle;
  var altFromColon = '';
  var colonMatch = rawTitle.match(/^[A-Za-z0-9\s.'!&+-]+:\s*(.+[а-яА-ЯёЁ].+)$/);
  if (colonMatch) {
    primaryRu = colonMatch[1].trim();
    altFromColon = rawTitle.split(':')[0].trim();
  }
  var cleanOrig = rawOrig.replace(/\u00d7/g, ' x ');
  var normTargets = [primaryRu, rawTitle, rawOrig, cleanOrig, altFromColon]
    .map(function (s) { return normalizeSeriesBase(String(s || '').replace(/\u00d7/g, ' x ')); })
    .filter(function (v, idx, arr) { return v && arr.indexOf(v) === idx; });
  return {
    primaryRu: primaryRu,
    rawTitle: rawTitle,
    cleanOrig: cleanOrig,
    normTargets: normTargets
  };
}

var ALLOWED_META_TAIL_RE = /^(?:19\d\d|20\d\d|hd|fhd|uhd|4k|1080p?|720p?|480p?|360p?|сериал|мультсериал|аниме|фильм|дубляж|озвучка|русская|рус|sub|суб|субтитры|onwave|anilibria|анилибрия|sameband|studio|lostfilm|кубик|в|кубе|newstudio|hdrezka|tv|тв|рутуб|rutube)$/;

function segmentMatchesTarget(seg, n, s) {
  if (!seg || !n) return false;
  if (seg === n) return true;
  if (seg.indexOf(n + ' ') === 0) {
    var rest = seg.slice(n.length + 1).trim();
    if (s > 1 && (rest === String(s) || rest.indexOf(s + ' ') === 0)) return true;
    var restWords = rest.split(' ').filter(Boolean);
    if (restWords.length && restWords.every(function (w) { return ALLOWED_META_TAIL_RE.test(w); })) return true;
  }
  return false;
}

function hasEmbeddedSeasonNum(segs, normTargets) {
  return normTargets.some(function (n) {
    if (!n || n.length < 3) return false;
    return segs.some(function (seg) {
      if (seg.indexOf(n + ' ') !== 0) return false;
      var rest = seg.slice(n.length + 1).trim();
      var m = rest.match(/^(\d+)(?:\s|$)/);
      return Boolean(m && Number(m[1]) >= 2 && Number(m[1]) < 1900);
    });
  });
}

function matchEpisodeCandidate(r, meta, s, e, soft, opts) {
  if (!r || isNoiseSeriesTitle(r.title)) return false;
  var dur = r.duration || 0;
  var expectedRt = (opts && opts.runtime) || 0;
  if (dur > 5400 && expectedRt <= 4200) return false;
  if (dur > 0 && dur < 240) return false;

  var info = parseSeriesInfo(r.title);
  if (!info) return false;
  var isCont = Boolean((opts && opts.continuous) || (s > 1 && e >= 27));
  var absEp = (opts && opts.absEp) || 0;

  var tv = extractTitleVariants(meta);
  var candBase = movieBase(info.baseTitle);
  var candNorm = normalizeSeriesBase(info.baseTitle);
  var segs = [candBase, candNorm].concat(info.segments || []).filter(function (v, idx, arr) {
    return v && arr.indexOf(v) === idx;
  });

  var epOk = false;
  var isAbsMatch = false;
  if (isCont) {
    epOk = info.episode === e;
  } else if (info.episode === e && (info.hasSeason ? info.season === s : s === 1)) {
    epOk = true;
  } else if (s > 1 && !info.hasSeason && info.episode === e) {
    epOk = tv.normTargets.some(function (n) {
      return n.length >= 3 && segs.some(function (seg) {
        return seg === (n + ' ' + s) || seg.indexOf(n + ' ' + s + ' ') === 0;
      });
    });
  } else if (s > 1 && absEp > 0 && absEp !== e && info.episode === absEp && (!info.hasSeason || info.season === 1) && !hasEmbeddedSeasonNum(segs, tv.normTargets)) {
    epOk = true;
    isAbsMatch = true;
  }
  if (!epOk) return false;

  if (!soft) {
    return tv.normTargets.some(function (n) {
      return segs.some(function (seg) { return segmentMatchesTarget(seg, n, isAbsMatch ? 1 : s); });
    });
  }

  if (dur < 540) return false;
  var candWords = candNorm.split(' ');
  return tv.normTargets.some(function (n) {
    var words = n.split(' ').filter(function (w) { return w.length >= 3; });
    if (words.length < 2) return false;
    var hitCount = 0;
    words.forEach(function (w) { if (candWords.indexOf(w) !== -1) hitCount++; });
    if (words.length <= 3) return hitCount === words.length;
    return (hitCount / words.length) >= 0.7;
  });
}

function searchCineEpisodeHits(meta, s, e, opts) {
  var queries = [];
  function addQ(q) {
    var trimmed = String(q || '').replace(/\s+/g, ' ').trim();
    if (trimmed && queries.indexOf(trimmed) === -1) queries.push(trimmed);
  }
  var tv = extractTitleVariants(meta);
  var isCont = Boolean((opts && opts.continuous) || (s > 1 && e >= 27));
  var absEp = (opts && opts.absEp) || 0;

  if (isCont) {
    addQ(tv.primaryRu + ' ' + e + ' серия');
    addQ(tv.primaryRu + ' серия ' + e);
    if (tv.cleanOrig && hasSearchableLetters(tv.cleanOrig) && normalizeSeriesBase(tv.cleanOrig) !== normalizeSeriesBase(tv.primaryRu)) {
      addQ(tv.cleanOrig + ' ' + e + ' серия');
    }
    if (tv.primaryRu !== tv.rawTitle) addQ(tv.rawTitle + ' ' + e + ' серия');
  } else {
    if (s > 1) addQ(tv.primaryRu + ' ' + s + ' сезон ' + e + ' серия');
    addQ(tv.primaryRu + ' ' + e + ' серия');
    if (s > 1 && absEp > 0 && absEp !== e) addQ(tv.primaryRu + ' ' + absEp + ' серия');
    if (tv.cleanOrig && hasSearchableLetters(tv.cleanOrig) && normalizeSeriesBase(tv.cleanOrig) !== normalizeSeriesBase(tv.primaryRu)) {
      addQ(tv.cleanOrig + ' ' + (s > 1 ? (s + ' сезон ') : '') + e + ' серия');
    }
  }

  return Promise.all(queries.slice(0, 4).map(function (q) {
    return safeFetchJson('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(q) + '&page=1&limit=50');
  })).then(function (res) {
    var seen = {};
    var hits = [];
    var allRes = [];
    res.forEach(function (d) {
      filterKidsVideos((d && d.results) || []).forEach(function (r) { allRes.push(r); });
    });
    allRes.forEach(function (r) {
      if (seen[r.id] || !matchEpisodeCandidate(r, meta, s, e, false, opts)) return;
      seen[r.id] = true;
      hits.push(r);
    });
    if (!hits.length) {
      allRes.forEach(function (r) {
        if (seen[r.id] || !matchEpisodeCandidate(r, meta, s, e, true, opts)) return;
        seen[r.id] = true;
        hits.push(r);
      });
    }
    var wantDub = (dubMap()[movieBase(meta.title)] || readPref('tr_dub') || '');
    function getMatchTier(r) {
      if (isCont) return 0;
      var inf = parseSeriesInfo(r && r.title);
      if (!inf) return 2;
      return inf.episode === e ? 0 : 1;
    }
    hits.sort(function (a, b) {
      var da = a.duration || 0, db = b.duration || 0;
      var durOkA = (da >= 600 && da <= 3900) ? 0 : 1;
      var durOkB = (db >= 600 && db <= 3900) ? 0 : 1;
      if (durOkA !== durOkB) return durOkA - durOkB;
      var ta = getMatchTier(a), tb = getMatchTier(b);
      if (ta !== tb) return ta - tb;
      var duba = detectDub(a), dubb = detectDub(b);
      var wa = wantDub && duba === wantDub ? 0 : (duba === 'Озвучка не указана' ? 2 : 1);
      var wb = wantDub && dubb === wantDub ? 0 : (dubb === 'Озвучка не указана' ? 2 : 1);
      if (wa !== wb) return wa - wb;
      return db - da;
    });
    return hits;
  });
}

function playCineEpisode(meta, s, e, seasons, epCount, opts) {
  if (!meta || !meta.title) return;
  var epOpts = opts || {};
  var isCont = Boolean(epOpts.continuous || (s > 1 && e >= 27));
  var absEp = epOpts.absEp || 0;
  var cReq = state.cinePlayReq = (state.cinePlayReq || 0) + 1;
  showToast(isCont ? ('Ищу ' + e + ' серию на RuTube...') : ('Ищу S' + s + '·E' + e + ' на RuTube...'));
  searchCineEpisodeHits(meta, s, e, { continuous: isCont, absEp: absEp, runtime: epOpts.runtime || 0 }).then(function (hits) {
    if (cReq !== state.cinePlayReq) return;
    if (!hits.length) {
      var missMsg = isCont ? ('Серия ' + e + ' не найдена') : ('Серия S' + s + '·E' + e + ' не найдена');
      var manualQ = isCont ? (meta.title + ' ' + e + ' серия') : (meta.title + ' ' + s + ' сезон ' + e + ' серия');
      showToast(missMsg);
      openPick(missMsg, [
        { label: '🔍 Искать вручную на RuTube', run: function () { searchManually(manualQ); } },
        { label: 'Отмена', run: function () { state.fromStart = false; } }
      ]);
      return;
    }
    var chosen = serializeVideo(hits[0]);
    chosen._dubOk = true;
    state.cineCtx = {
      meta: meta,
      s: s,
      e: e,
      seasons: seasons || [],
      epCount: epCount || 0,
      videoId: chosen.id,
      continuous: isCont,
      absEp: absEp
    };
    state.episodes = [];
    playVideo(chosen, { cine: true });
  });
}

function playNextCineEpisode() {
  var ctx = state.cineCtx;
  if (!ctx || !ctx.meta || !ctx.meta.tv) { closePlayer(false); return; }
  var nextE = ctx.e + 1;
  var nextAbs = ctx.absEp ? (ctx.absEp + 1) : 0;
  if (ctx.epCount && nextE <= ctx.epCount) {
    playCineEpisode(ctx.meta, ctx.s, nextE, ctx.seasons, ctx.epCount, { continuous: ctx.continuous, absEp: nextAbs });
    return;
  }
  if (!ctx.epCount) {
    var nextTmdbId = safeNumId(ctx.meta.id);
    var nextSNum = safeNumId(ctx.s);
    if (!nextTmdbId || !nextSNum) { advanceCineSeason(ctx); return; }
    var nReq = state.cinePlayReq = (state.cinePlayReq || 0) + 1;
    var queryS = ctx.absEp ? 1 : nextSNum;
    tmdbGet('/tv/' + nextTmdbId + '/season/' + queryS).then(function (d) {
      if (nReq !== state.cinePlayReq) return;
      if (ctx.absEp && d && Array.isArray(d.episodes)) {
        var chunks = splitTmdbEpisodesByGap(d.episodes);
        var chunk = chunks[ctx.s - 1] || [];
        if (chunk.length && nextE <= chunk.length) {
          playCineEpisode(ctx.meta, ctx.s, nextE, ctx.seasons, chunk.length, { absEp: nextAbs });
          return;
        }
        advanceCineSeason(ctx);
        return;
      }
      var maxEp = epMax((d && d.episodes) || []);
      if (maxEp && nextE <= maxEp) {
        playCineEpisode(ctx.meta, ctx.s, nextE, ctx.seasons, maxEp, { continuous: ctx.continuous });
        return;
      }
      advanceCineSeason(ctx);
    });
    return;
  }
  advanceCineSeason(ctx);
}

function advanceCineSeason(ctx) {
  var seasons = ctx.seasons || [];
  var idx = seasons.indexOf(ctx.s);
  if (idx !== -1 && idx + 1 < seasons.length) {
    var nextS = seasons[idx + 1];
    showToast(ctx.continuous ? ('Переход к ' + (ctx.e + 1) + ' серии...') : ('Переход к ' + nextS + ' сезону...'));
    var startEp = ctx.continuous ? (ctx.e + 1) : 1;
    var nextAbs = ctx.absEp ? (ctx.absEp + 1) : 0;
    playCineEpisode(ctx.meta, nextS, startEp, seasons, 0, { continuous: ctx.continuous, absEp: nextAbs });
    return;
  }
  showToast('Это последняя серия');
  closePlayer(false);
}

function syncCineScrolls() {
  var c = initCineState();
  var top = getCineTop();
  var tabsEl = document.querySelector('#tr-cine .cine-tabs');
  if (tabsEl && c.focusRow === 'tabs' && tabsEl.children[c.tabIdx]) {
    ensureVisibleX(tabsEl, tabsEl.children[c.tabIdx]);
  }
  if (top && top.type === 'title') {
    if (top.focusArea === 'seasons') {
      var sRow = document.getElementById('tr-cine-seasons');
      if (sRow && sRow.children[top.seasonIdx]) ensureVisibleX(sRow, sRow.children[top.seasonIdx]);
    } else if (top.focusArea === 'episodes') {
      var eScroll = document.getElementById('tr-cine-eps-scroll');
      var eGrid = document.getElementById('tr-cine-eps');
      if (eScroll && eGrid && eGrid.children[top.epIdx]) ensureVisible(eScroll, eGrid.children[top.epIdx]);
    }
    return;
  }
  if (c.tab === 'movies' || c.tab === 'tv' || c.tab === 'cartoons' || c.tab === 'anime') {
    var b = c.browse[c.tab];
    if (!b) return;
    if (b.rowZone === 'genres') {
      var gr = document.getElementById('tr-cine-genres');
      if (gr && gr.children[b.genreIdx]) ensureVisibleX(gr, gr.children[b.genreIdx]);
    } else if (b.rowZone === 'filters') {
      var fr = document.getElementById('tr-cine-filters');
      if (fr && fr.children[b.filterIdx]) ensureVisibleX(fr, fr.children[b.filterIdx]);
    } else if (b.rowZone === 'grid') {
      var gs = document.getElementById('tr-cine-grid-scroll');
      var gWrap = gs && gs.firstChild;
      if (gs && gWrap && gWrap.children && gWrap.children[b.gridIdx]) ensureVisible(gs, gWrap.children[b.gridIdx]);
    }
  } else if (c.tab === 'search') {
    var ss = document.getElementById('tr-cine-search-scroll');
    if (ss) {
      var sGrid = ss.querySelector('.cine-search-grid');
      var target = (c.search.resIdx === 0)
        ? ss.querySelector('.cine-rt-fallback')
        : (sGrid && sGrid.children[c.search.resIdx - 1]);
      if (target) ensureVisible(ss, target);
    }
  } else if (c.tab === 'mylist') {
    var ms = document.getElementById('tr-cine-mylist-scroll');
    var mWrap = ms && ms.firstChild;
    if (ms && mWrap && mWrap.children && mWrap.children[c.mylistIdx]) ensureVisible(ms, mWrap.children[c.mylistIdx]);
  }
}

function tryFastCineFocus() {
  var c = initCineState();
  var top = getCineTop();
  var box = document.getElementById('tr-cine');
  if (!box || !box.firstChild) return false;
  var visTabs = getVisibleCineTabs();

  function swapFocus(container, targetIdx) {
    if (!container) return false;
    var cur = container.querySelector('.focus');
    if (cur) cur.classList.remove('focus');
    if (targetIdx >= 0 && targetIdx < container.children.length) {
      container.children[targetIdx].classList.add('focus');
      return true;
    }
    return targetIdx === -1;
  }

  if (top && top.type === 'title') {
    if (top.focusArea === 'buttons') {
      var btnRow = document.getElementById('tr-cine-title-btns');
      var btns = getTitleButtons(top);
      if (btnRow && btnRow.children.length === btns.length) {
        var prevT = box.querySelector('.cine-seasons-row .focus, #tr-cine-eps .focus');
        if (prevT) prevT.classList.remove('focus');
        swapFocus(btnRow, top.btnIdx);
        return true;
      }
    } else if (top.focusArea === 'seasons') {
      var sRow = document.getElementById('tr-cine-seasons');
      if (sRow && sRow.children.length === getTitleSeasonTabCount(top)) {
        var prevS = box.querySelector('#tr-cine-title-btns .focus, #tr-cine-eps .focus');
        if (prevS) prevS.classList.remove('focus');
        swapFocus(sRow, top.seasonIdx);
        syncCineScrolls();
        return true;
      }
    } else if (top.focusArea === 'episodes') {
      var eGrid = document.getElementById('tr-cine-eps');
      var listItems = top.showingMovies ? (top.relatedMovies || []) : (top.episodes[top.activeSeason] || []);
      if (eGrid && eGrid.children.length === listItems.length) {
        var prevFoc = box.querySelector('.cine-btn.focus, .cine-seasons-row .focus');
        if (prevFoc) prevFoc.classList.remove('focus');
        swapFocus(eGrid, top.epIdx);
        syncCineScrolls();
        return true;
      }
    }
    return false;
  }

  if (c.focusRow === 'tabs') {
    var tabsEl = box.querySelector('.cine-tabs');
    if (tabsEl && tabsEl.children.length === visTabs.length) {
      var prevAny = box.querySelector('#tr-cine-body .focus');
      if (prevAny) prevAny.classList.remove('focus');
      swapFocus(tabsEl, c.tabIdx);
      syncCineScrolls();
      return true;
    }
    return false;
  }

  if (c.tab === 'home') {
    var rows = homeRows();
    var h = c.home;
    var curRow = rows[h.row];
    var shelvesWrap = box.querySelector('.cine-shelves');
    var firstShelf = shelvesWrap && shelvesWrap.children[0];
    if (!curRow || !firstShelf) return false;
    var shelfNameEl = firstShelf.querySelector('.cine-shelf-name');
    if (!shelfNameEl || shelfNameEl.textContent !== curRow.name) return false;
    var col = Math.min(h.cols[curRow.name] || 0, curRow.items.length - 1);
    var from = Math.max(0, col - 2);
    if (Number(firstShelf.getAttribute('data-from')) !== from) return false;
    var rowEl = firstShelf.querySelector('.cine-row');
    if (!rowEl || col - from < 0 || col - from >= rowEl.children.length) return false;
    var tTabFoc = box.querySelector('.cine-tabs .focus');
    if (tTabFoc) tTabFoc.classList.remove('focus');
    var otherFoc = box.querySelector('.cine-shelves .focus');
    if (otherFoc) otherFoc.classList.remove('focus');
    rowEl.children[col - from].classList.add('focus');
    var cntEl = firstShelf.querySelector('.cine-shelf-count');
    if (cntEl) cntEl.textContent = (col + 1) + ' / ' + curRow.items.length;
    var hero = curRow.items[col];
    if (hero) {
      var hTitle = box.querySelector('.cine-hero-title');
      var hMeta = box.querySelector('.cine-hero-meta');
      var hDesc = box.querySelector('.cine-hero-desc');
      var hBg = box.querySelector('.cine-home-bg');
      if (hTitle) hTitle.textContent = hero.title || '';
      if (hMeta) hMeta.innerHTML = buildHeroMetaHtml(hero);
      if (hDesc) hDesc.textContent = hero.desc || '';
      if (hBg) {
        var bgU = safeUrl(hero.backdrop || hero.art);
        if (bgU) { hBg.src = bgU; hBg.style.display = 'block'; }
        else { hBg.style.display = 'none'; }
      }
    }
    return true;
  }

  if (c.tab === 'search') {
    var sr = c.search;
    var kbWrap = document.getElementById('tr-cine-kb-grid');
    var inputEl = box.querySelector('.cine-search-input');
    var qTrim = sr.query.trim();
    if (!kbWrap) return false;
    var prevKbFoc = box.querySelector('#tr-cine-body .focus');
    if (prevKbFoc) prevKbFoc.classList.remove('focus');
    var tFocS = box.querySelector('.cine-tabs .focus');
    if (tFocS) tFocS.classList.remove('focus');
    if (inputEl) {
      if (sr.focusSide === 'kb') inputEl.classList.add('active');
      else inputEl.classList.remove('active');
    }
    if (sr.focusSide === 'kb') {
      var kbRowEl = kbWrap.children[sr.kbRow];
      if (kbRowEl && kbRowEl.children[sr.kbCol]) {
        kbRowEl.children[sr.kbCol].classList.add('focus');
        return true;
      }
      return false;
    }
    if (!qTrim) {
      var rList = box.querySelector('.cine-recent-list');
      if (rList && rList.children[sr.recentIdx]) {
        rList.children[sr.recentIdx].classList.add('focus');
        return true;
      }
      return false;
    }
    var ss = document.getElementById('tr-cine-search-scroll');
    if (!ss || sr.loading) return false;
    if (sr.resIdx === 0) {
      var fbBtn = ss.querySelector('.cine-rt-fallback');
      if (fbBtn) { fbBtn.classList.add('focus'); syncCineScrolls(); return true; }
    } else {
      var sGrid = ss.querySelector('.cine-search-grid');
      if (sGrid && sGrid.children[sr.resIdx - 1]) {
        sGrid.children[sr.resIdx - 1].classList.add('focus');
        syncCineScrolls();
        return true;
      }
    }
    return false;
  }

  if (c.tab === 'mylist') {
    var ms = document.getElementById('tr-cine-mylist-scroll');
    var mGrid = ms && ms.firstChild;
    var list = getVisibleCineList();
    if (mGrid && mGrid.children.length === list.length && list.length > 0) {
      var tFoc = box.querySelector('.cine-tabs .focus');
      if (tFoc) tFoc.classList.remove('focus');
      swapFocus(mGrid, c.mylistIdx);
      syncCineScrolls();
      return true;
    }
    return false;
  }

  if (c.tab === 'movies' || c.tab === 'tv' || c.tab === 'cartoons' || c.tab === 'anime') {
    var b = c.browse[c.tab];
    if (!b) return false;
    var oldF = box.querySelector('.cine-tabs .focus, #tr-cine-genres .focus, #tr-cine-filters .focus, #tr-cine-grid-scroll .focus');
    if (b.rowZone === 'genres') {
      var gr = document.getElementById('tr-cine-genres');
      if (gr && gr.children[b.genreIdx]) {
        if (oldF) oldF.classList.remove('focus');
        gr.children[b.genreIdx].classList.add('focus');
        syncCineScrolls();
        return true;
      }
      return false;
    }
    if (b.rowZone === 'filters') {
      var fr = document.getElementById('tr-cine-filters');
      if (fr && fr.children[b.filterIdx]) {
        if (oldF) oldF.classList.remove('focus');
        fr.children[b.filterIdx].classList.add('focus');
        syncCineScrolls();
        return true;
      }
      return false;
    }
    var gs = document.getElementById('tr-cine-grid-scroll');
    var gWrap = gs && gs.firstChild;
    if (gWrap && gWrap.children.length === b.items.length && b.items.length > 0) {
      if (oldF) oldF.classList.remove('focus');
      swapFocus(gWrap, b.gridIdx);
      syncCineScrolls();
      return true;
    }
  }
  return false;
}

function renderCine(focusOnly) {
  var c = initCineState();
  var box = document.getElementById('tr-cine');
  if (!box) {
    box = document.createElement('div');
    box.id = 'tr-cine';
    document.getElementById('tr-root').appendChild(box);
  }
  box.style.display = c.open ? 'flex' : 'none';
  if (!c.open) return;
  if (focusOnly && tryFastCineFocus()) return;

  var visTabs = getVisibleCineTabs();
  if (c.tabIdx >= visTabs.length) c.tabIdx = 0;

  var top = getCineTop();
  var tabsHtml = visTabs.map(function (t, i) {
    var cls = 'cine-tab';
    if (!top && t.id === c.tab) cls += ' active';
    if (!top && c.focusRow === 'tabs' && i === c.tabIdx) cls += ' focus';
    return '<div class="' + cls + '">' + escHtml(t.label) + '</div>';
  }).join('');

  var bodyHtml = '';
  if (top && top.type === 'title') bodyHtml = renderTitleBody(top);
  else if (c.tab === 'home') bodyHtml = renderHomeBody();
  else if (c.tab === 'search') bodyHtml = renderSearchBody();
  else if (c.tab === 'mylist') bodyHtml = renderMyListBody();
  else bodyHtml = renderBrowseBody(c.tab);

  var footerHint = top
    ? 'OK: Выбрать • ▲▼◀▶: Навигация • Назад: Назад к каталогу'
    : (c.tab === 'home'
        ? 'OK: Открыть • Удерж. OK: Меню полки • ▲▼◀▶: Навигация • Назад: Вкладки'
        : 'OK: Открыть • ▲▼◀▶: Навигация • Назад: В меню вкладок / RuTube');

  var savedScrolls = {};
  ['tr-cine-seasons', 'tr-cine-genres', 'tr-cine-filters', 'tr-cine-eps-scroll', 'tr-cine-grid-scroll', 'tr-cine-search-scroll', 'tr-cine-mylist-scroll'].forEach(function (sid) {
    var sel = document.getElementById(sid);
    if (sel) savedScrolls[sid] = { l: sel.scrollLeft, t: sel.scrollTop };
  });

  box.innerHTML =
    '<div class="cine-top">' +
    '  <div class="cine-top-left">' +
    '    <div class="cine-logo">🍿 <span>Кинотеатр</span></div>' +
    '    <div class="cine-tabs">' + tabsHtml + '</div>' +
    '  </div>' +
    '  <div id="tr-cine-clock">00:00</div>' +
    '</div>' +
    '<div id="tr-cine-body">' + bodyHtml + '</div>' +
    '<div class="cine-footer">' +
    '  <span>' + escHtml(footerHint) + '</span>' +
    '  <span style="opacity:.6">This product uses the TMDB API but is not endorsed or certified by TMDB.</span>' +
    '</div>';

  Object.keys(savedScrolls).forEach(function (sid) {
    var sel = document.getElementById(sid);
    if (sel) { sel.scrollLeft = savedScrolls[sid].l; sel.scrollTop = savedScrolls[sid].t; }
  });

  updateClock();
  syncCineScrolls();
}

function stepChipIndex(chips, curIdx, dir) {
  var i = curIdx + dir;
  while (i >= 0 && i < chips.length && chips[i].kind === 'sep') i += dir;
  return (i >= 0 && i < chips.length) ? i : curIdx;
}

function handleBrowseKey(code, tabId) {
  var c = initCineState();
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    c.focusRow = 'tabs';
    renderCine();
    return;
  }
  var b = c.browse[tabId];
  if (!b) {
    initBrowseTab(tabId);
    return;
  }
  var gChips = getGenreChips(tabId);
  var fChips = getFilterChips(tabId);
  var cols = 7;

  if (b.rowZone === 'genres') {
    if (code === KEY.LEFT || code === KEY.RIGHT) {
      b.genreIdx = stepChipIndex(gChips, b.genreIdx, code === KEY.RIGHT ? 1 : -1);
      renderCine(true);
      return;
    } else if (code === KEY.UP) {
      c.focusRow = 'tabs';
      renderCine(true);
      return;
    } else if (code === KEY.DOWN) {
      b.rowZone = 'filters';
      renderCine(true);
      return;
    } else if (code === KEY.OK) {
      var gch = gChips[b.genreIdx];
      if (gch && gch.kind === 'media' && b.media !== gch.val) {
        b.media = gch.val;
        b.genreId = null;
        b.genreIdx = gch.val === 'tv' ? 1 : 0;
        ensureGenres(b.media).then(function () {
          if (c.open && c.tab === tabId && !c.stack.length) renderCine();
        });
        loadBrowsePage(tabId, true);
      } else if (gch && gch.kind === 'genre') {
        b.genreId = gch.val;
        loadBrowsePage(tabId, true);
      }
    }
  } else if (b.rowZone === 'filters') {
    if (code === KEY.LEFT || code === KEY.RIGHT) {
      b.filterIdx = stepChipIndex(fChips, b.filterIdx, code === KEY.RIGHT ? 1 : -1);
      renderCine(true);
      return;
    } else if (code === KEY.UP) {
      b.rowZone = 'genres';
      renderCine(true);
      return;
    } else if (code === KEY.DOWN && b.items.length) {
      b.rowZone = 'grid';
      renderCine(true);
      return;
    } else if (code === KEY.OK) {
      var fch = fChips[b.filterIdx];
      if (fch && fch.kind === 'sort') { b.sortId = fch.val; loadBrowsePage(tabId, true); }
      else if (fch && fch.kind === 'year') { b.yearId = fch.val; loadBrowsePage(tabId, true); }
    }
  } else if (b.rowZone === 'grid') {
    if (code === KEY.LEFT && b.gridIdx > 0) b.gridIdx--;
    else if (code === KEY.RIGHT && b.gridIdx + 1 < b.items.length) b.gridIdx++;
    else if (code === KEY.UP) {
      if (b.gridIdx - cols >= 0) b.gridIdx -= cols;
      else b.rowZone = 'filters';
    } else if (code === KEY.DOWN) {
      if (b.gridIdx + cols < b.items.length) b.gridIdx += cols;
      else if (b.items.length && b.gridIdx < b.items.length - 1) b.gridIdx = b.items.length - 1;
    } else if (code === KEY.OK && b.items[b.gridIdx]) {
      openTitle(b.items[b.gridIdx]);
      return;
    }
    if (b.gridIdx >= b.items.length - 14 && b.page < b.totalPages && !b.error) {
      loadBrowsePage(tabId, false);
    }
    renderCine(true);
    return;
  }
  renderCine();
}

function handleCineSearchKey(code, rawKey) {
  var c = initCineState();
  var s = c.search;
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    if (code === KEY.BS && s.focusSide === 'kb' && s.query.length) {
      s.query = s.query.slice(0, -1);
      runCineSearch();
      renderCine();
      return;
    }
    c.focusRow = 'tabs';
    renderCine(true);
    return;
  }

  var digit = getDigitFromKeyCode(code);
  if (digit !== null) {
    s.query += digit;
    runCineSearch();
    renderCine();
    return;
  }
  if (rawKey && rawKey.length === 1 && code !== KEY.OK) {
    s.query += rawKey;
    runCineSearch();
    renderCine();
    return;
  }

  var kbRows = getCineKbRows();
  var qTrim = s.query.trim();
  var recent = getCineRecent();

  if (s.focusSide === 'kb') {
    var curLen = kbRows[s.kbRow].length;
    if (code === KEY.LEFT) {
      if (s.kbCol > 0) s.kbCol--;
      renderCine(true);
      return;
    } else if (code === KEY.RIGHT) {
      if (s.kbCol + 1 < curLen) s.kbCol++;
      else if (qTrim || recent.length) s.focusSide = 'res';
      renderCine(true);
      return;
    } else if (code === KEY.UP) {
      if (s.kbRow > 0) {
        s.kbRow--;
        s.kbCol = Math.min(s.kbCol, kbRows[s.kbRow].length - 1);
      } else {
        c.focusRow = 'tabs';
      }
      renderCine(true);
      return;
    } else if (code === KEY.DOWN) {
      if (s.kbRow + 1 < kbRows.length) {
        s.kbRow++;
        s.kbCol = Math.min(s.kbCol, kbRows[s.kbRow].length - 1);
      }
      renderCine(true);
      return;
    } else if (code === KEY.OK) {
      var key = kbRows[s.kbRow][s.kbCol];
      if (key === 'EN' || key === 'RU') {
        s.lang = key;
      } else if (key === 'ПРОБЕЛ') {
        s.query += ' ';
        runCineSearch();
      } else if (key === 'ОЧИСТИТЬ') {
        s.query = '';
        runCineSearch();
      } else if (key === '⌫') {
        s.query = s.query.slice(0, -1);
        runCineSearch();
      } else {
        s.query += key;
        runCineSearch();
      }
    }
  } else {
    if (!qTrim) {
      if (code === KEY.LEFT) {
        if (s.recentIdx > 0) s.recentIdx--;
        else s.focusSide = 'kb';
        renderCine(true);
        return;
      } else if (code === KEY.RIGHT && s.recentIdx + 1 < recent.length) {
        s.recentIdx++;
        renderCine(true);
        return;
      } else if (code === KEY.UP) {
        c.focusRow = 'tabs';
        renderCine(true);
        return;
      } else if (code === KEY.OK && recent[s.recentIdx]) {
        s.query = recent[s.recentIdx];
        runCineSearch();
      }
    } else {
      var maxIdx = s.results.length;
      var rCols = 4;
      if (code === KEY.LEFT) {
        if (s.resIdx === 0 || (s.resIdx - 1) % rCols === 0) s.focusSide = 'kb';
        else s.resIdx--;
        renderCine(true);
        return;
      } else if (code === KEY.RIGHT) {
        if (s.resIdx > 0 && s.resIdx < maxIdx) s.resIdx++;
        renderCine(true);
        return;
      } else if (code === KEY.UP) {
        if (s.resIdx === 0) c.focusRow = 'tabs';
        else if (s.resIdx - rCols >= 1) s.resIdx -= rCols;
        else s.resIdx = 0;
        renderCine(true);
        return;
      } else if (code === KEY.DOWN) {
        if (s.resIdx === 0 && s.results.length) s.resIdx = 1;
        else if (s.resIdx > 0 && s.resIdx + rCols <= maxIdx) s.resIdx += rCols;
        else if (s.resIdx > 0 && s.resIdx < maxIdx) s.resIdx = maxIdx;
        renderCine(true);
        return;
      } else if (code === KEY.OK) {
        if (s.resIdx === 0) {
          addCineRecent(qTrim);
          searchManually(qTrim);
          return;
        }
        if (s.results[s.resIdx - 1]) {
          addCineRecent(qTrim);
          openTitle(s.results[s.resIdx - 1]);
          return;
        }
      }
    }
  }
  renderCine();
}

function handleTitleKey(code, page) {
  var c = initCineState();
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    state.cinePlayReq = (state.cinePlayReq || 0) + 1;
    c.stack.pop();
    var prevTop = getCineTop();
    state.captions = (prevTop && prevTop.captions) ? prevTop.captions : [];
    renderCine();
    return;
  }
  var btns = getTitleButtons(page);
  var totalChips = getTitleSeasonTabCount(page);
  var hasRelMovies = Boolean(page.relatedMovies && page.relatedMovies.length);
  var activeItems = page.showingMovies ? (page.relatedMovies || []) : (page.episodes[page.activeSeason] || []);

  if (page.focusArea === 'buttons') {
    if (code === KEY.LEFT) { page.btnIdx = Math.max(0, page.btnIdx - 1); renderCine(true); return; }
    else if (code === KEY.RIGHT) { page.btnIdx = Math.min(btns.length - 1, page.btnIdx + 1); renderCine(true); return; }
    else if (code === KEY.DOWN && page.meta.tv) {
      page.focusArea = (page.abs && !hasRelMovies) ? 'episodes' : 'seasons';
      renderCine(true);
      return;
    } else if (code === KEY.OK && btns[page.btnIdx]) { btns[page.btnIdx].run(); return; }
  } else if (page.focusArea === 'seasons') {
    if (code === KEY.LEFT && page.seasonIdx > 0) {
      page.seasonIdx--;
      page.epIdx = 0;
      page.showingMovies = false;
      loadSeasonEpisodes(page, page.seasons[page.seasonIdx]);
      return;
    } else if (code === KEY.RIGHT && page.seasonIdx + 1 < totalChips) {
      page.seasonIdx++;
      page.epIdx = 0;
      if (hasRelMovies && page.seasonIdx === page.seasons.length) {
        page.showingMovies = true;
        page.epLoading = false;
        renderCine();
      } else {
        page.showingMovies = false;
        loadSeasonEpisodes(page, page.seasons[page.seasonIdx]);
      }
      return;
    } else if (code === KEY.UP) {
      page.focusArea = 'buttons';
      renderCine(true);
      return;
    } else if (code === KEY.DOWN && activeItems.length) {
      page.focusArea = 'episodes';
      renderCine(true);
      return;
    } else if (code === KEY.OK) {
      if (hasRelMovies && page.seasonIdx === page.seasons.length) {
        page.showingMovies = true;
        page.epLoading = false;
        if (page.relatedMovies.length) page.focusArea = 'episodes';
        renderCine();
        return;
      }
      page.showingMovies = false;
      loadSeasonEpisodes(page, page.seasons[page.seasonIdx]);
      if ((page.episodes[page.activeSeason] || []).length) page.focusArea = 'episodes';
    }
  } else if (page.focusArea === 'episodes') {
    var epCols = 5;
    if (code === KEY.LEFT && page.epIdx > 0) page.epIdx--;
    else if (code === KEY.RIGHT && page.epIdx + 1 < activeItems.length) page.epIdx++;
    else if (code === KEY.UP) {
      if (page.epIdx - epCols >= 0) page.epIdx -= epCols;
      else page.focusArea = (page.abs && !hasRelMovies) ? 'buttons' : 'seasons';
    } else if (code === KEY.DOWN) {
      if (page.epIdx + epCols < activeItems.length) page.epIdx += epCols;
      else if (activeItems.length && page.epIdx < activeItems.length - 1) page.epIdx = activeItems.length - 1;
    } else if (code === KEY.OK && activeItems[page.epIdx]) {
      if (page.showingMovies) {
        openTitle(activeItems[page.epIdx]);
        return;
      }
      var pickedEp = activeItems[page.epIdx];
      playCineEpisode(page.meta, page.activeSeason, pickedEp.episode_number, page.seasons, epMax(activeItems), {
        continuous: Boolean(page.continuous),
        absEp: pickedEp.absEp || 0,
        runtime: pickedEp.runtime ? pickedEp.runtime * 60 : 0
      });
      return;
    }
    renderCine(true);
    return;
  }
  renderCine();
}

function handleCineKey(code, rawKey) {
  var c = initCineState();
  var visTabs = getVisibleCineTabs();
  if (c.tabIdx >= visTabs.length) c.tabIdx = 0;
  var top = getCineTop();
  if (top && top.type === 'title') {
    handleTitleKey(code, top);
    return;
  }

  if (c.focusRow === 'tabs') {
    if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
      exitToClassicRutube();
      return;
    }
    if (code === KEY.LEFT) {
      c.tabIdx = (c.tabIdx + visTabs.length - 1) % visTabs.length;
      renderCine(true);
      return;
    } else if (code === KEY.RIGHT) {
      c.tabIdx = (c.tabIdx + 1) % visTabs.length;
      renderCine(true);
      return;
    } else if (code === KEY.OK || code === KEY.DOWN) {
      var tab = visTabs[c.tabIdx];
      if (tab.id === 'random') {
        if (code === KEY.OK) openRandomPick();
      } else if (tab.id === 'settings') {
        if (code === KEY.OK) { openSettingsMenu(); return; }
      } else if (tab.id === 'exit_rutube') {
        if (code === KEY.OK) { exitToClassicRutube(); return; }
      } else {
        c.tab = tab.id;
        c.focusRow = 'content';
        if (c.tab === 'movies' || c.tab === 'tv' || c.tab === 'cartoons' || c.tab === 'anime') initBrowseTab(c.tab);
      }
    }
    renderCine();
    return;
  }

  if (c.tab === 'home') {
    if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
      c.focusRow = 'tabs';
      renderCine(true);
      return;
    }
    var h = c.home, rows = homeRows();
    if (!getTmdbKey() && !rows.length) {
      if (code === KEY.UP) { c.focusRow = 'tabs'; renderCine(true); return; }
      if (code === KEY.LEFT) { c.onboardIdx = 0; renderCine(); return; }
      if (code === KEY.RIGHT) { c.onboardIdx = 1; renderCine(); return; }
      if (code === KEY.OK) {
        if (c.onboardIdx === 0) {
          openTextInputModal('🔑 Введите API-ключ TMDB (v3)', getAppSettings().tmdbKey, 'Ключ с themoviedb.org (Settings → API).', function (val) {
            setAppPref('tmdbKey', val);
            clearAppCaches(true, true);
            renderCine();
          });
        } else {
          exitToClassicRutube();
        }
      }
      return;
    }
    var row = rows[h.row];
    if (!row) {
      if (code === KEY.UP) { c.focusRow = 'tabs'; renderCine(true); }
      return;
    }
    var col = Math.min(h.cols[row.name] || 0, row.items.length - 1);
    if (code === KEY.UP) {
      if (h.row === 0) { c.focusRow = 'tabs'; renderCine(true); return; }
      else h.row--;
    } else if (code === KEY.DOWN) {
      if (h.row + 1 < rows.length) h.row++;
    } else if (code === KEY.LEFT || code === KEY.RIGHT) {
      h.cols[row.name] = Math.max(0, Math.min(row.items.length - 1, col + (code === KEY.RIGHT ? 1 : -1)));
      renderCine(true);
      return;
    } else if (code === KEY.OK) {
      var it = row.items[col];
      if (it.video) openCard(it.video);
      else openTitle(it);
      return;
    }
    renderCine();
    return;
  }

  if (c.tab === 'search') { handleCineSearchKey(code, rawKey); return; }

  if (c.tab === 'mylist') {
    if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) { c.focusRow = 'tabs'; renderCine(true); return; }
    var list = getVisibleCineList();
    var cols = 7;
    if (code === KEY.LEFT && c.mylistIdx > 0) c.mylistIdx--;
    else if (code === KEY.RIGHT && c.mylistIdx + 1 < list.length) c.mylistIdx++;
    else if (code === KEY.UP) {
      if (c.mylistIdx - cols >= 0) c.mylistIdx -= cols;
      else c.focusRow = 'tabs';
    } else if (code === KEY.DOWN) {
      if (c.mylistIdx + cols < list.length) c.mylistIdx += cols;
      else if (list.length && c.mylistIdx < list.length - 1) c.mylistIdx = list.length - 1;
    } else if (code === KEY.OK && list[c.mylistIdx]) {
      openTitle(list[c.mylistIdx]);
      return;
    }
    renderCine(true);
    return;
  }

  handleBrowseKey(code, c.tab);
}
