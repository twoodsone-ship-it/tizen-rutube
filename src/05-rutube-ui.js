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

function updateClock() {
  var wrap = document.getElementById('tr-player-wrap');
  if (wrap && wrap.classList.contains('visible')) return;
  var d = new Date();
  var hh = d.getHours() < 10 ? '0' + d.getHours() : '' + d.getHours();
  var mm = d.getMinutes() < 10 ? '0' + d.getMinutes() : '' + d.getMinutes();
  var txt = hh + ':' + mm;
  var el = document.getElementById('tr-clock');
  if (el) el.textContent = txt;
  var cel = document.getElementById('tr-cine-clock');
  if (cel) cel.textContent = txt;
}

function buildUI() {
  loadStorage();
  buildIdleChips();

  document.head.innerHTML = '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"><title>TizenRuTube</title>';
  document.body.innerHTML = '';
  applyRootScale();
  injectStyles();
  injectCinemaStyles();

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
    '    <span>OK: Карточка (удерж. OK: Меню)</span>',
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
    '<div id="tr-toast"></div>'
  ].join('');

  document.body.appendChild(root);

  // Делегированный скрыватель битых картинок без inline onerror
  root.addEventListener('error', function (ev) {
    var tgt = ev && ev.target;
    if (tgt && tgt.tagName === 'IMG') {
      tgt.style.display = 'none';
    }
  }, true);

  updateClock();
  if (state.clockTimer) clearInterval(state.clockTimer);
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
    if (!videoEl.getAttribute('src') && !state.hls) return;
    setSpinner(false);
    if (state.currentVideo && !state.hls) {
      tryAnother(state.currentVideo, state.fromStart, state.playReq);
    } else {
      showToast('Ошибка воспроизведения потока');
    }
  });

  renderSidebar();
  renderKeyboard();
  renderInfoBar();
}

function getChipsList() {
  if (state.dynamicChips && state.dynamicChips.length > 0) return state.dynamicChips;
  return QUICK_CHIPS;
}

function buildIdleChips() {
  if (isKidsMode()) {
    state.dynamicChips = ['Маша и Медведь', 'Три кота', 'Фиксики', 'Смешарики', 'Мультфильмы'];
    return;
  }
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
  if (isKidsMode()) {
    buildIdleChips();
    renderKeyboard();
    return;
  }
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
        if (data && data.tv && data.tv.length) {
          for (i = 0; i < data.tv.length; i++) {
            pushItem(data.tv[i].name || data.tv[i].title || data.tv[i].value);
          }
        }
        if (data && data.video && data.video.length) {
          for (i = 0; i < data.video.length; i++) {
            pushItem(data.video[i].value || data.video[i].name || data.video[i].title);
          }
        }
        if (list.length > 0) {
          state.dynamicChips = list;
        } else {
          buildIdleChips();
        }
        var curChips = getChipsList();
        if (state.kbRow === 0 && state.kbCol >= curChips.length) {
          state.kbCol = Math.max(0, curChips.length - 1);
        }
        if (state.activeCategory === 'search') renderKeyboard();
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
    } else if (state.activeCategory === 'history') {
      titleEl.textContent = 'История пуста';
      metaEl.textContent = 'Здесь появятся просмотренные видео';
    } else if (state.loading) {
      titleEl.textContent = 'Загрузка...';
      metaEl.textContent = 'Получаем список видео без рекламы';
    } else {
      titleEl.textContent = 'Нет видео';
      metaEl.textContent = 'Выберите другую категорию в левом меню или нажмите 🟢 Обновить';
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
  var cats = getVisibleCategories();
  if (state.sidebarIndex >= cats.length) state.sidebarIndex = Math.max(0, cats.length - 1);
  var kidsFlag = isKidsMode() ? '1' : '0';
  var activeItem = null;
  if (nav.children.length === cats.length && nav.getAttribute('data-kids') === kidsFlag) {
    for (var j = 0; j < cats.length; j++) {
      var el = nav.children[j];
      var isFoc = (state.focusZone === 'sidebar' && state.sidebarIndex === j);
      el.className = 'tr-nav-item' +
        (state.activeCategory === cats[j].id ? ' active' : '') +
        (isFoc ? ' focused' : '');
      if (isFoc) activeItem = el;
    }
    if (activeItem) ensureVisible(nav, activeItem);
    return;
  }
  nav.setAttribute('data-kids', kidsFlag);
  nav.innerHTML = '';
  for (var i = 0; i < cats.length; i++) {
    var c = cats[i];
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
  updateInfoBarVisibility();
  if (state.activeCategory !== 'search') return;
  var wrap = document.getElementById('tr-kb-wrap');
  var hint = document.getElementById('tr-kb-toggle-hint');
  var box = document.getElementById('tr-search-box');
  if (!wrap || !box) return;

  if (state.kbCollapsed) {
    wrap.classList.add('collapsed');
    if (hint) hint.style.display = 'block';
  } else {
    wrap.classList.remove('collapsed');
    if (hint) hint.style.display = 'none';
  }

  box.textContent = state.searchQuery ? state.searchQuery : 'Введите запрос...';
  box.style.color = state.searchQuery ? '#ffffff' : '#64748b';

  var chips = getChipsList();
  var sig = state.kbLang + '|' + chips.join('\u0001');
  if (sig === state.kbRenderSig && wrap.children.length > 0) {
    var prevFoc = wrap.querySelector('.focused');
    if (prevFoc) prevFoc.classList.remove('focused');
    if (state.focusZone === 'keyboard') {
      var targetRow = wrap.children[state.kbRow];
      if (targetRow && targetRow.children[state.kbCol]) {
        targetRow.children[state.kbCol].classList.add('focused');
      }
    }
    return;
  }

  state.kbRenderSig = sig;
  wrap.innerHTML = '';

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
}

function renderGrid(forceRebuild) {
  var grid = document.getElementById('tr-grid');
  if (!grid) return;
  var firstId = state.videos.length && state.videos[0] ? state.videos[0].id : '';
  var lastId = state.videos.length && state.videos[state.videos.length - 1] ? state.videos[state.videos.length - 1].id : '';
  var sig = state.activeCategory + '|' + state.videos.length + '|' + firstId + '|' + lastId + '|' + (state.loading ? 1 : 0);

  if (!forceRebuild && grid.__sig === sig && grid.children.length === state.videos.length && state.videos.length > 0) {
    var prevFocused = grid.querySelector('.tr-card.focused');
    if (prevFocused) prevFocused.classList.remove('focused');
    if (state.focusZone === 'grid' && state.gridIndex >= 0 && state.gridIndex < grid.children.length) {
      var curCard = grid.children[state.gridIndex];
      curCard.classList.add('focused');
      ensureVisible(grid, curCard);
    }
    renderInfoBar();
    return;
  }

  grid.__sig = sig;
  grid.innerHTML = '';
  if (!state.videos.length) {
    var empty = document.createElement('div');
    empty.className = 'tr-empty-box';
    if (state.loading) empty.textContent = '⏳ Загрузка списка видео...';
    else if (state.activeCategory === 'history') empty.textContent = 'История просмотров пуста.';
    else if (state.activeCategory === 'favorites') empty.textContent = 'В Избранном пока ничего нет. Удерживайте OK на любой карточке, чтобы добавить.';
    else if (state.activeCategory === 'subs') empty.textContent = 'Нет подписок. Откройте карточку автора и нажмите «Подписаться».';
    else if (state.activeCategory === 'search' && !state.searchQuery.trim()) empty.textContent = 'Выберите популярный тег выше или введите запрос на клавиатуре.';
    else empty.textContent = 'Ничего не найдено.';
    grid.appendChild(empty);
    renderInfoBar();
    return;
  }

  var frag = document.createDocumentFragment();
  var focusedCard = null;
  for (var i = 0; i < state.videos.length; i++) {
    var v = state.videos[i];
    if (!v || typeof v !== 'object') continue;
    var card = document.createElement('div');
    var isFocused = (state.focusZone === 'grid' && state.gridIndex === i);
    card.className = 'tr-card' + (isFocused ? ' focused' : '');

    if (v._isChannelCard) {
      var avUrl = safeUrl(v.author && v.author.avatar_url);
      var chInitial = escHtml((v.title || 'K').charAt(0).toUpperCase());
      var avHtml = avUrl
        ? '<img class="tr-ch-avatar" src="' + escHtml(avUrl) + '" alt="">'
        : '<div class="tr-ch-initial">' + chInitial + '</div>';
      card.innerHTML = [
        '<div class="tr-thumb-wrap"><div class="tr-ch-thumb-box">',
        avHtml,
        '<div class="tr-ch-badge">КАНАЛ АВТОРА</div>',
        '</div></div>',
        '<div class="tr-card-body">',
        '  <div class="tr-card-title">' + escHtml(v.title || 'Канал') + '</div>',
        '  <div class="tr-card-meta">',
        '    <span class="tr-card-author">Подписка</span>',
        '    <span class="tr-card-stat">Открыть ▶</span>',
        '  </div>',
        '</div>'
      ].join('');
      frag.appendChild(card);
      if (isFocused) focusedCard = card;
      continue;
    }

    var authorName = (v.author && v.author.name) ? v.author.name : 'RuTube';
    var isLive = Boolean(v.is_livestream);
    var durText = isLive ? '● В ЭФИРЕ' : formatDuration(v.duration);
    var viewsText = formatViews(v.hits);
    var favPrefix = isSeriesFavorite(v) ? '⭐ ' : '';
    var thumb = safeUrl(v.thumbnail_url);

    var saved = getSavedPosition(v.id);
    var progHtml = '';
    if (!isLive && saved && saved.dur > 0 && saved.pos >= 15) {
      var pct = Math.min(100, Math.max(4, Math.round((saved.pos / saved.dur) * 100)));
      progHtml = '<div class="tr-card-prog" style="width:' + pct + '%;"></div>';
    }

    card.innerHTML = [
      '<div class="tr-thumb-wrap">',
      (thumb ? '  <img class="tr-thumb" src="' + escHtml(thumb) + '" alt="">' : ''),
      (durText ? '  <div class="tr-dur' + (isLive ? ' live' : '') + '">' + escHtml(durText) + '</div>' : ''),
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

    frag.appendChild(card);
    if (isFocused) focusedCard = card;
  }

  grid.appendChild(frag);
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

function openMoreCategoriesMenu() {
  var kids = isKidsMode();
  var list = EXTRA_RUTUBE_CATEGORIES.filter(function (c) {
    return !kids || c.kidsSafe;
  });
  var items = list.map(function (c) {
    return {
      label: c.icon + ' ' + c.name,
      sub: state.activeCategory === c.id ? 'Текущий раздел' : '',
      run: function () {
        loadCategory(c.id, 1, true);
      }
    };
  });
  items.push({ label: 'Закрыть', run: function () {} });
  openPick('📂 Категории RuTube', items);
}

function loadCategory(catId, page, reset) {
  if (!reset && state.loading) return;
  if (!reset && state.videos.length >= 240) {
    state.hasNext = false;
    return;
  }
  if (catId === 'more_cats') {
    openMoreCategoriesMenu();
    return;
  }
  var req = state.catReq = (state.catReq || 0) + 1;

  hideCine();
  state.activeCategory = catId;
  var catObj = findCategory(catId);
  if (isKidsMode() && catObj && !catObj.kidsSafe && catId !== 'channel' && catId !== 'series') {
    catId = 'cartoons';
    state.activeCategory = catId;
    catObj = findCategory(catId);
  }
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
    state.loading = false;
    state.videos = filterKidsVideos(state.history);
    state.hasNext = false;
    state.gridIndex = 0;
    setStatus('Просмотрено: ' + state.videos.length);
    renderSidebar();
    renderGrid(true);
    return;
  }

  if (catId === 'favorites') {
    state.loading = false;
    state.videos = filterKidsVideos(state.favorites);
    state.hasNext = false;
    state.gridIndex = 0;
    setStatus('Избранное: ' + state.videos.length);
    renderSidebar();
    renderGrid(true);
    return;
  }

  if (catId === 'subs') {
    state.loading = false;
    state.videos = (state.subs || []).filter(function (s) { return s && s.id; }).map(function (s) {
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
    renderGrid(true);
    return;
  }

  if (catId === 'search' && !state.searchQuery.trim()) {
    state.loading = false;
    buildIdleChips();
    state.videos = [];
    state.hasNext = false;
    state.gridIndex = 0;
    setStatus('Введите запрос или выберите тег');
    renderSidebar();
    renderKeyboard();
    renderGrid(true);
    return;
  }

  if (catId === 'series') {
    state.loading = false;
    if (state.videos && state.videos[0]) openSeriesInGrid(state.videos[0]);
    return;
  }

  var url = '';
  if (catId === 'search') {
    url = 'https://rutube.ru/api/search/video/?query=' + encodeURIComponent(state.searchQuery.trim()) + '&page=' + safeInt(page) + '&limit=24';
  } else if (catId === 'channel') {
    var chId = safeNumId(state.channelId);
    if (!chId) { state.loading = false; return; }
    url = buildPageUrl('https://rutube.ru/api/video/person/' + chId + '/?show_hidden_videos=False', page, false);
  } else if (catObj && catObj.url) {
    url = buildPageUrl(catObj.url, page, Boolean(catObj.useOffset));
  } else {
    state.loading = false;
    return;
  }

  if (reset) {
    state.videos = [];
    state.hasNext = false;
    state.page = 1;
    state.gridIndex = 0;
  }
  state.loading = true;
  setStatus('Загрузка...');
  renderSidebar();
  if (reset) renderGrid(true);
  else renderInfoBar();

  fetchWithTimeout(url, null, 10000)
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (data) {
      if (req !== state.catReq) return;
      state.loading = false;
      var items = filterKidsVideos((data && data.results) ? data.results : []);
      if (reset) {
        state.videos = items;
        state.gridIndex = 0;
        state.page = 1;
      } else {
        state.videos = state.videos.concat(items).slice(0, 240);
        state.page = page;
      }
      state.hasNext = Boolean(data && data.has_next) && state.videos.length < 240;
      if (!state.videos.length && state.focusZone === 'grid') {
        state.focusZone = 'sidebar';
      }
      setStatus('Видео: ' + state.videos.length + ' • Без рекламы');
      renderSidebar();
      renderGrid(true);
    })
    .catch(function () {
      if (req !== state.catReq) return;
      state.loading = false;
      if (!state.videos.length && state.focusZone === 'grid') {
        state.focusZone = 'sidebar';
      }
      setStatus('Ошибка загрузки');
      renderSidebar();
      renderGrid(true);
      showToast('Не удалось загрузить список видео');
    });
}

function openCardContextMenu(video) {
  if (!video) return;
  var items = [];
  if (video._isChannelCard) {
    items.push({ label: '👤 Открыть видео канала', run: function () { openAuthorChannel(video); } });
    items.push({
      label: isSubscribed(video.author && video.author.id) ? '✔ Отписаться от канала' : '📌 Подписаться на канал',
      run: function () {
        var subAdded = toggleSub(video.author);
        showToast(subAdded ? 'Подписка оформлена 📌' : 'Подписка отменена');
        if (state.activeCategory === 'subs') loadCategory('subs', 1, true);
        else renderGrid();
      }
    });
  } else {
    items.push({ label: '▶ Смотреть', run: function () { playVideo(video); } });
    items.push({ label: '📄 Открыть карточку', run: function () { openCard(video); } });
    items.push({ label: '📺 Все серии и сезоны', run: function () { openSeriesInGrid(video); } });
    items.push({
      label: isSeriesFavorite(video) ? '★ Убрать из избранного' : '⭐ В избранное',
      run: function () {
        var added = toggleFavorite(video);
        showToast(added ? 'Добавлено в избранное ⭐' : 'Удалено из избранного');
        if (state.activeCategory === 'favorites') {
          state.videos = filterKidsVideos(state.favorites);
          if (state.gridIndex >= state.videos.length) state.gridIndex = Math.max(0, state.videos.length - 1);
          setStatus('Избранное: ' + state.videos.length);
        }
        renderGrid(true);
      }
    });
    if (video.author && video.author.id) {
      items.push({ label: '👤 Канал автора', run: function () { openAuthorChannel(video); } });
      items.push({
        label: isSubscribed(video.author.id) ? '✔ Отписаться от автора' : '📌 Подписаться на автора',
        run: function () {
          var subAdded2 = toggleSub(video.author);
          showToast(subAdded2 ? 'Подписка оформлена 📌' : 'Подписка отменена');
          if (state.activeCategory === 'subs') loadCategory('subs', 1, true);
          else renderGrid();
        }
      });
    }
    if (state.activeCategory === 'history') {
      items.push({
        label: '🗑 Удалить из истории',
        run: function () {
          removeFromHistory(video.id);
          state.videos = filterKidsVideos(state.history);
          if (state.gridIndex >= state.videos.length) state.gridIndex = Math.max(0, state.videos.length - 1);
          setStatus('Просмотрено: ' + state.videos.length);
          showToast('Удалено из истории');
          renderGrid(true);
        }
      });
    }
  }
  items.push({ label: 'Отмена', run: function () {} });
  openPick(video.title || 'Действия', items);
}

function openCard(video) {
  var vid = video && safeId(video.id);
  if (!vid) return;
  var c = state.card = { video: video, index: 0, desc: '', art: safeUrl(video.thumbnail_url), rating: '' };
  state.focusZone = 'card';
  state.captions = [];
  renderCard();
  safeFetchJson('https://rutube.ru/api/video/' + vid + '/').then(function (d) {
    if (state.card !== c || !d || !d.description || c.desc) return;
    c.desc = d.description;
    renderCard();
  });
  safeFetchJson('https://rutube.ru/api/play/options/' + vid + '/?no_404=true&referer=https://rutube.ru').then(function (d) {
    if (state.card !== c) return;
    state.captions = captionsOf(d);
    renderCard();
  });
  var st = getAppSettings();
  if (!st.tmdbCards || !getTmdbKey()) return;
  var info = parseSeriesInfo(video.title);
  var q = info ? info.baseTitle : movieBase(video.title);
  tmdbGet('/search/multi', { query: q, include_adult: 'false' }).then(function (d) {
    var hit = ((d && d.results) || []).filter(function (r) {
      return r && safeTmdbPath(r.poster_path) && !isKidsBlocked(r);
    })[0];
    if (state.card !== c || !hit) return;
    var pPath = safeTmdbPath(hit.poster_path);
    if (pPath) c.art = 'https://image.tmdb.org/t/p/w500' + pPath;
    c.desc = hit.overview || c.desc;
    c.rating = hit.vote_average ? '★ ' + hit.vote_average.toFixed(1) + ' TMDB' : '';
    renderCard();
  });
}

function closeCard() {
  var box = document.getElementById('tr-card');
  if (box) {
    box.style.display = 'none';
    box.innerHTML = '';
  }
  state.card = null;
  state.focusZone = (state.cine && state.cine.open) ? 'cine' : 'grid';
  if (state.cine && state.cine.open) renderCine();
}

function cardButtons() {
  var c = state.card, v = c.video;
  if (!v) return [['Назад', closeCard]];
  var saved = getSavedPosition(v.id);
  function play() { closeCard(); playVideo(v); }
  var sub = (state.captions || []).filter(function (x) { return x.code === readPref('tr_sub'); })[0];
  var list = [[saved ? '▶ Продолжить с ' + formatDuration(saved.pos) : '▶ Смотреть', play]];
  if (saved) list.push(['⏮ С начала', function () { clearSavedPosition(v.id); play(); }]);
  list.push(['🎙 ' + detectDub(v), openVoiceMenu]);
  list.push(['💬 ' + (sub ? (sub.langTitle || sub.code) : 'Субтитры: выкл'), openSubMenu]);
  if (parseSeriesInfo(v.title) || v.tv_show) list.push(['📋 Все серии', function () { closeCard(); hideCine(); openSeriesInGrid(v); }]);
  list.push([isSeriesFavorite(v) ? '★ В избранном' : '☆ В избранное', function () { toggleFavorite(v); renderCard(); }]);
  if (v.author) {
    list.push(['👤 Канал', function () { closeCard(); hideCine(); openAuthorChannel(v); }]);
    if (v.author.id) {
      list.push([isSubscribed(v.author.id) ? '✔ Подписка' : '📌 Подписаться', function () {
        var added = toggleSub(v.author);
        showToast(added ? 'Подписка оформлена 📌' : 'Подписка отменена');
        renderCard();
      }]);
    }
  }
  if (state.activeCategory === 'history') {
    list.push(['🗑 Убрать из истории', function () {
      removeFromHistory(v.id);
      state.videos = filterKidsVideos(state.history);
      closeCard();
      renderGrid(true);
    }]);
  }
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
  var v = c.video || {}, art = escHtml(safeUrl(c.art));
  var facts = [c.rating, v.duration ? formatDuration(v.duration) : '',
    (v.pg_rating && v.pg_rating.age !== null && v.pg_rating.age !== undefined) ? v.pg_rating.age + '+' : '', (v.author && v.author.name) || ''];
  var btns = cardButtons();
  c.index = Math.max(0, Math.min(c.index, btns.length - 1));
  var posterHtml = art
    ? '<img src="' + art + '" style="width:23rem;height:33rem;object-fit:cover;border-radius:1rem;margin-right:3.2rem;border:1px solid rgba(148,163,184,.25);box-shadow:0 1.2rem 3rem rgba(0,0,0,.65);background:#111827">'
    : '<div style="width:23rem;height:33rem;border-radius:1rem;margin-right:3.2rem;border:1px solid rgba(148,163,184,.25);background:#111827;display:flex;align-items:center;justify-content:center;font-size:4rem;color:#38bdf8">🎬</div>';

  box.innerHTML =
    (art ? '<img src="' + art + '" style="position:absolute;top:0;left:0;right:0;bottom:0;width:100%;height:100%;object-fit:cover;opacity:.28">' : '') +
    '<div style="position:absolute;top:0;left:0;right:0;bottom:0;background:linear-gradient(90deg,#090d16 25%,rgba(9,13,22,.88) 65%,rgba(9,13,22,.7) 100%),linear-gradient(0deg,#090d16 15%,transparent 60%)"></div>' +
    '<div style="position:relative;z-index:2;display:flex;align-items:flex-start;padding:3.8rem 4rem">' +
    posterHtml +
    '<div style="flex:1;min-width:0">' +
    '<div style="font-size:2.6rem;font-weight:800;line-height:1.18;color:#fff">' + escHtml(v.title || 'Без названия') + '</div>' +
    '<div style="display:flex;flex-wrap:wrap;margin:1rem 0;font-size:1.1rem">' + facts.filter(Boolean).map(function (f) {
      return '<span style="margin-right:.8rem;margin-bottom:.4rem;padding:.25rem .75rem;border-radius:.45rem;background:rgba(30,41,59,.85);border:1px solid rgba(148,163,184,.2);color:#93c5fd">' + escHtml(f) + '</span>';
    }).join('') + '</div>' +
    '<div id="tr-card-desc" style="max-height:16.5rem;overflow:hidden;white-space:pre-line;font-size:1.25rem;line-height:1.55;color:#cbd5e1">' + escHtml(c.desc) + '</div>' +
    '</div></div>' +
    '<div style="position:absolute;z-index:2;left:4rem;right:4rem;bottom:2.8rem;display:flex;flex-wrap:wrap;align-items:center">' + btns.map(function (b, i) {
      var on = i === c.index;
      return '<div style="margin:.5rem 1rem 0 0;padding:.9rem 1.6rem;border-radius:.65rem;font-size:1.25rem;font-weight:' + (on ? '700' : '500') + ';background:' +
        (on ? '#0284c7' : 'rgba(30,41,59,.9)') + ';border:2px solid ' + (on ? '#38bdf8' : 'rgba(148,163,184,.2)') + ';box-shadow:' + (on ? '0 0 1.2rem rgba(56,189,248,.45)' : 'none') + ';transform:' + (on ? 'scale(1.04)' : 'scale(1)') + '">' + escHtml(b[0]) + '</div>';
    }).join('') + '</div>';
}

function handleCardKey(code) {
  var list = cardButtons(), n = list.length;
  if (code === KEY.LEFT || code === KEY.RIGHT) {
    state.card.index = (state.card.index + (code === KEY.RIGHT ? 1 : n - 1)) % n;
    renderCard();
  } else if (code === KEY.UP || code === KEY.DOWN) {
    var d = document.getElementById('tr-card-desc');
    if (d) d.scrollTop += code === KEY.DOWN ? 80 : -80;
  } else if (code === KEY.OK) {
    list[Math.min(state.card.index, n - 1)][1]();
  } else if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    closeCard();
    if (!state.cine || !state.cine.open) renderGrid(true);
  }
}
