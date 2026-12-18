var MOVIE_NOISE_RE = /(?:^|[^а-яёa-z0-9])(?:piano|пианино|фортепиано|soundtrack|саундтрек|cover|кавер|lofi|lo-fi|relax|релакс|asmr|асмр|ambience|музыка\s+из|музыка\s+для|концерт|concert|symphony|оркестр|audiobook|аудиокнига|подкаст|podcast|стрим|stream|прохождение|walkthrough|gameplay)(?=$|[^а-яёa-z0-9])/i;

function matchesMeta(r, meta, runtime) {
  if (isNoiseSeriesTitle(r.title)) return false;
  var rawTitle = String(r.title || '');
  if (!meta.tv && MOVIE_NOISE_RE.test(rawTitle)) return false;
  var names = [meta.title, meta.orig].map(normalizeSeriesBase).filter(Boolean);
  var info = parseSeriesInfo(rawTitle);
  if (meta.tv) return Boolean(info) && info.season === 1 && info.episode === 1 && names.indexOf(movieBase(info.baseTitle)) !== -1;
  if (info) return false;
  var t = ' ' + normalizeSeriesBase(rawTitle) + ' ';
  var seqWords = /^([2-9]|ii|iii|iv|часть|возрождение|возвращение|перезагрузка|революция|начало|финал|rises|returns|begins|reloaded|revolutions|forever|part)$/;
  var hasMetaColon = String(meta.title || '').indexOf(':') !== -1 || String(meta.orig || '').indexOf(':') !== -1;
  var named = names.some(function (n) {
    var i = t.indexOf(' ' + n + ' ');
    if (i === -1) return false;
    if (seqWords.test(t.slice(i + n.length + 2).split(' ')[0])) return false;
    if (!hasMetaColon) {
      var nWords = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[^а-яёa-z0-9]+');
      var colonRe = new RegExp(nWords + '\\s*:\\s*([^|/(\\[]+)', 'i');
      var cm = rawTitle.replace(/ё/gi, 'е').match(colonRe);
      if (cm && cm[1]) {
        var afterColon = normalizeSeriesBase(cm[1]).split(' ')[0];
        if (afterColon && !/^(фильм|мультфильм|смотреть|онлайн|hd|fhd|4k|1080p?|720p?|480p?|озвучка|дубляж|\d{4})$/.test(afterColon)) {
          return false;
        }
      }
    }
    return true;
  });
  var years = (rawTitle.match(/(19|20)\d\d/g) || []).filter(function (y) { return names.join(' ').indexOf(y) === -1; });
  if (!named || (years.length && meta.year && !years.some(function (y) { return Math.abs(y - meta.year) <= 1; }))) return false;
  if (runtime) return Math.abs((r.duration || 0) - runtime) / runtime < 0.12;
  var isDoc = (meta.genre_ids || []).indexOf(99) >= 0;
  return (r.duration || 0) >= (isDoc ? 900 : 1200);
}

function searchManually(title) {
  if (isKidsMode()) {
    showToast('Ручной поиск отключён в Детском режиме');
    return;
  }
  var pw = document.getElementById('tr-player-wrap');
  if (state.cineCtx || (pw && pw.classList.contains('visible'))) {
    closePlayer(true);
  }
  state.fromStart = false;
  closeCard();
  hideCine();
  state.searchQuery = title;
  state.kbCollapsed = true;
  loadCategory('search', 1, true);
  state.focusZone = 'grid';
  renderSidebar();
  renderKeyboard();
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

  state.markAt = 0;
  var delta = 15;
  if (state.seekAccelCount >= 5) delta = 60;
  else if (state.seekAccelCount >= 2) delta = 30;

  v.currentTime = Math.max(0, Math.min(v.duration || 999999, v.currentTime + dir * delta));
  showToast((dir > 0 ? '+' : '-') + delta + ' сек');
  onVideoTimeUpdate();
  showOsd();
}

function activateOsdButton() {
  var v = document.getElementById('tr-video');
  var act = state.osdActions && state.osdActions[state.osdBtnIndex];
  if (!act) return;
  if (act.id === 'prevEp') {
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
  } else if (act.id === 'marks') {
    openSkipMenu();
  } else if (act.id === 'epList') {
    openEpDrawer();
  } else if (act.id === 'fav') {
    var added = toggleFavorite(state.currentVideo);
    showToast(added ? 'Добавлено в избранное ⭐' : 'Удалено из избранного');
    renderOsdActions();
    renderGrid(true);
    showOsd();
  } else if (act.id === 'restart') {
    if (v) {
      v.currentTime = 0;
      showToast('С начала');
      showOsd();
    }
  } else if (act.id === 'voice') {
    openVoiceMenu();
  } else if (act.id === 'subs') {
    openSubMenu();
  } else if (act.id === 'quality') {
    openQualityMenu();
  } else if (act.id === 'speed') {
    openSpeedMenu();
  } else if (act.id === 'sleep') {
    toggleSleepAtEnd();
  } else if (act.id === 'channel') {
    openAuthorChannel(state.currentVideo);
  }
}

function switchLiveChannel(dir) {
  if (!state.videos || state.videos.length <= 1) return false;
  var n = state.videos.length;
  for (var step = 1; step <= n; step++) {
    var idx = (state.gridIndex + dir * step + n * 2) % n;
    var cand = state.videos[idx];
    if (cand && !cand._isChannelCard && cand.is_livestream) {
      state.gridIndex = idx;
      showToast('📡 ' + (cand.title || (dir > 0 ? 'Следующий канал' : 'Предыдущий канал')));
      playVideo(cand);
      return true;
    }
  }
  return false;
}

function handlePlayerKey(code) {
  var v = document.getElementById('tr-video');
  if (code === KEY.STOP) {
    closePlayer(false);
    return;
  }
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    if (state.osdFocused) {
      state.osdFocused = false;
      renderOsdActions();
      showOsd();
    } else if (state.opPrompt) {
      state.opDone = true;
      hideOpPrompt();
    } else {
      closePlayer(false);
    }
    return;
  }
  var dg = getDigitFromKeyCode(code);
  if (dg !== null && v && v.duration && !state.currentIsLive) {
    v.currentTime = v.duration * Number(dg) / 10;
    state.markAt = 0;
    showToast('⏩ ' + (dg * 10) + '%');
    showOsd();
    return;
  }
  if (code === KEY.PLAY_PAUSE || code === KEY.PLAY || code === KEY.PAUSE || code === KEY.SPACE) {
    if (v) {
      if (code === KEY.PLAY) safePlay(v);
      else if (code === KEY.PAUSE) v.pause();
      else if (v.paused) safePlay(v);
      else v.pause();
    }
    renderOsdActions();
    showOsd();
    return;
  }
  if (code === KEY.PREV) {
    playPrevVideo();
    return;
  }
  if (code === KEY.NEXT) {
    playNextVideo();
    return;
  }
  if ((code === KEY.CH_UP || code === KEY.PG_UP) && state.currentIsLive) {
    if (switchLiveChannel(1)) return;
  }
  if ((code === KEY.CH_DOWN || code === KEY.PG_DOWN) && state.currentIsLive) {
    if (switchLiveChannel(-1)) return;
  }
  if (code === KEY.REW) {
    seekWithAcceleration(-1);
    return;
  }
  if (code === KEY.FF) {
    seekWithAcceleration(1);
    return;
  }

  if (state.osdFocused) {
    var len = (state.osdActions && state.osdActions.length) ? state.osdActions.length : 1;
    if (code === KEY.LEFT) {
      state.osdBtnIndex = (state.osdBtnIndex + len - 1) % len;
      renderOsdActions();
      showOsd();
    } else if (code === KEY.RIGHT) {
      state.osdBtnIndex = (state.osdBtnIndex + 1) % len;
      renderOsdActions();
      showOsd();
    } else if (code === KEY.DOWN) {
      state.osdFocused = false;
      renderOsdActions();
      showOsd();
    } else if (code === KEY.OK) {
      activateOsdButton();
    }
    return;
  }

  if (code === KEY.UP) {
    if (v) state.markTime = v.currentTime;
    state.markAt = Date.now();
    state.osdFocused = true;
    renderOsdActions();
    showOsd();
    return;
  }
  if (code === KEY.LEFT) {
    seekWithAcceleration(-1);
    return;
  }
  if (code === KEY.RIGHT) {
    seekWithAcceleration(1);
    return;
  }
  if (code === KEY.OK) {
    if (state.opPrompt && v) {
      var targetEnd = state.opPrompt.opEnd;
      state.opDone = true;
      hideOpPrompt();
      if (targetEnd && (!v.duration || targetEnd < v.duration - 1)) {
        v.currentTime = targetEnd;
        showToast('Опенинг пропущен');
        onVideoTimeUpdate();
      }
      return;
    }
    if (v) {
      if (v.paused) safePlay(v);
      else v.pause();
    }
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
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    state.focusZone = 'sidebar';
    renderSidebar();
    renderKeyboard();
    return;
  }
  if (code === KEY.UP) {
    if (state.kbRow > 0) {
      state.kbRow--;
      state.kbCol = Math.min(state.kbCol, getKbRowLength(state.kbRow) - 1);
    }
  } else if (code === KEY.DOWN) {
    if (state.kbRow < totalRows - 1) {
      state.kbRow++;
      state.kbCol = Math.min(state.kbCol, getKbRowLength(state.kbRow) - 1);
    } else if (state.videos.length > 0) {
      state.kbCollapsed = true;
      state.focusZone = 'grid';
    }
  } else if (code === KEY.LEFT) {
    if (state.kbCol > 0) state.kbCol--;
  } else if (code === KEY.RIGHT) {
    if (state.kbCol < getKbRowLength(state.kbRow) - 1) state.kbCol++;
  } else if (code === KEY.OK) {
    if (state.kbRow === 0) {
      var chips = getChipsList();
      state.searchQuery = chips[state.kbCol] || '';
      if (state.searchQuery.trim()) {
        clearTimeout(state.acTimer);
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
          clearTimeout(state.acTimer);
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
  } catch (e) { void e; }
  try { window.close(); } catch (e2) { void e2; }
  try { window.history.back(); } catch (e3) { void e3; }
}

function openExitModal() {
  state.prevFocusZone = state.focusZone;
  state.focusZone = 'exitModal';
  state.exitModalIndex = 0;
  renderExitModal();
}

function handleExitModalKey(code) {
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    state.focusZone = state.prevFocusZone || 'sidebar';
    renderExitModal();
    renderSidebar();
    renderGrid();
    return;
  }
  if (code === KEY.UP) {
    state.exitModalIndex = (state.exitModalIndex + EXIT_OPTIONS.length - 1) % EXIT_OPTIONS.length;
    renderExitModal();
  } else if (code === KEY.DOWN) {
    state.exitModalIndex = (state.exitModalIndex + 1) % EXIT_OPTIONS.length;
    renderExitModal();
  } else if (code === KEY.OK) {
    var opt = EXIT_OPTIONS[state.exitModalIndex];
    if (opt.id === 'tizenbrew') {
      storePosition();
      if (window.history.length > 1) window.history.back();
      else exitTizenApp();
    } else if (opt.id === 'close') {
      storePosition();
      exitTizenApp();
    } else {
      state.focusZone = state.prevFocusZone || 'sidebar';
      renderExitModal();
      renderSidebar();
      renderGrid();
    }
  }
}

function handleSeasonBarKey(code) {
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    state.focusZone = 'sidebar';
    renderSidebar();
    renderSeasonBar();
    return;
  }
  if (code === KEY.DOWN) {
    if (state.episodeRanges && state.episodeRanges.length > 1) {
      state.focusZone = 'rangeBar';
    } else {
      state.focusZone = 'grid';
    }
    renderSeasonBar();
    renderRangeBar();
    renderGrid();
  } else if (code === KEY.LEFT) {
    if (state.seasonBarIndex > 0) {
      state.seasonBarIndex--;
      renderSeasonBar();
    } else {
      state.focusZone = 'sidebar';
      renderSidebar();
      renderSeasonBar();
    }
  } else if (code === KEY.RIGHT) {
    if (state.seasonBarIndex + 1 < state.availableSeasons.length) {
      state.seasonBarIndex++;
      renderSeasonBar();
    }
  } else if (code === KEY.OK) {
    var pickedSeason = state.availableSeasons[state.seasonBarIndex];
    if (pickedSeason) switchSeason(pickedSeason, false);
  }
}

function handleRangeBarKey(code) {
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    state.focusZone = 'sidebar';
    renderSidebar();
    renderRangeBar();
    return;
  }
  if (code === KEY.UP) {
    if (state.availableSeasons && state.availableSeasons.length > 1) {
      state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
      state.focusZone = 'seasonBar';
    } else {
      state.focusZone = 'sidebar';
    }
    renderSidebar();
    renderSeasonBar();
    renderRangeBar();
  } else if (code === KEY.DOWN) {
    state.focusZone = 'grid';
    renderRangeBar();
    renderGrid();
  } else if (code === KEY.LEFT) {
    if (state.rangeBarIndex > 0) {
      state.rangeBarIndex--;
      renderRangeBar();
    } else {
      state.focusZone = 'sidebar';
      renderSidebar();
      renderRangeBar();
    }
  } else if (code === KEY.RIGHT) {
    if (state.rangeBarIndex + 1 < state.episodeRanges.length) {
      state.rangeBarIndex++;
      renderRangeBar();
    }
  } else if (code === KEY.OK) {
    var pickedRange = state.episodeRanges[state.rangeBarIndex];
    if (pickedRange) switchRange(pickedRange.start);
  }
}

function handleSidebarKey(code) {
  var cats = getVisibleCategories();
  if (state.sidebarIndex >= cats.length) state.sidebarIndex = Math.max(0, cats.length - 1);
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    openExitModal();
    return;
  }
  if (code === KEY.UP) {
    if (state.sidebarIndex > 0) state.sidebarIndex--;
  } else if (code === KEY.DOWN) {
    if (state.sidebarIndex < cats.length - 1) state.sidebarIndex++;
  } else if (code === KEY.RIGHT) {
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
  } else if (code === KEY.OK) {
    var cat = cats[state.sidebarIndex];
    if (!cat) return;
    if (cat.id === 'settings') {
      openSettingsMenu();
      return;
    }
    if (cat.id === 'exit') {
      openExitModal();
      return;
    }
    if (cat.id === 'more_cats') {
      openMoreCategoriesMenu();
      return;
    }
    if (cat.id === 'search') {
      state.kbCollapsed = false;
      state.kbRow = 0;
      state.kbCol = 0;
    }
    if (cat.id === 'cinema') { openCine(isKidsMode() ? 'cartoons' : 'home'); return; }
    loadCategory(cat.id, 1, true);
    if (cat.id === 'search') state.focusZone = 'keyboard';
    else if (state.videos.length > 0 || state.loading) state.focusZone = 'grid';
  }
  renderSidebar();
  renderSeasonBar();
  renderRangeBar();
  renderKeyboard();
  renderGrid();
}

function handleGridKey(code) {
  var cols = 3;
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    state.focusZone = 'sidebar';
    renderSidebar();
    renderGrid();
    return;
  }
  if (code === KEY.LEFT) {
    if (state.gridIndex % cols === 0) {
      state.focusZone = 'sidebar';
    } else {
      state.gridIndex--;
    }
  } else if (code === KEY.RIGHT) {
    if (state.gridIndex + 1 < state.videos.length) state.gridIndex++;
  } else if (code === KEY.UP) {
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
    }
  } else if (code === KEY.DOWN) {
    if (state.gridIndex + cols < state.videos.length) {
      state.gridIndex += cols;
    } else if (state.videos.length && state.gridIndex < state.videos.length - 1) {
      state.gridIndex = state.videos.length - 1;
    }
    if (state.hasNext && state.gridIndex >= state.videos.length - 6) {
      loadCategory(state.activeCategory, state.page + 1, false);
    } else if (state.activeCategory === 'series' && state.gridIndex >= state.videos.length - 6) {
      expandSeriesNextChunk(false);
    }
  } else if (code === KEY.OK) {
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
  if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    closeEpDrawer();
    return;
  }
  var epsToShow = state.drawerCineMode
    ? (state.drawerEpisodes || [])
    : ((state.drawerEpisodes && state.drawerEpisodes.length) ? state.drawerEpisodes : state.episodes);

  if (code === KEY.LEFT) {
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
  if (code === KEY.RIGHT) {
    if (state.availableSeasons && state.availableSeasons.length > 1) {
      var sIdxR = state.availableSeasons.indexOf(state.drawerSeason || state.activeSeason || 1);
      if (sIdxR !== -1 && sIdxR + 1 < state.availableSeasons.length) {
        switchSeason(state.availableSeasons[sIdxR + 1], true);
      }
    }
    return;
  }
  if (state.drawerLoading) return;
  if (!epsToShow || !epsToShow.length) {
    closeEpDrawer();
    return;
  }
  if (code === KEY.UP) {
    if (state.epDrawerIndex > 0) state.epDrawerIndex--;
    renderEpDrawer(false);
  } else if (code === KEY.DOWN) {
    if (state.epDrawerIndex + 1 < epsToShow.length) state.epDrawerIndex++;
    if (!state.drawerCineMode && state.epDrawerIndex >= epsToShow.length - 3) {
      expandSeriesNextChunk(true);
    }
    renderEpDrawer(false);
  } else if (code === KEY.OK) {
    var targetIdx = state.epDrawerIndex;
    if (state.drawerCineMode && state.cineCtx && state.cineCtx.meta) {
      var epObj = epsToShow[targetIdx];
      if (!epObj) return;
      state.focusZone = 'player';
      renderEpDrawer(true);
      playCineEpisode(state.cineCtx.meta, state.drawerSeason || 1, epObj.episode_number, state.availableSeasons, epMax(epsToShow), {
        continuous: Boolean(state.cineCtx.continuous),
        absEp: epObj.absEp || 0,
        runtime: epObj.runtime ? epObj.runtime * 60 : 0
      });
      return;
    }
    if (state.drawerEpisodes && state.drawerEpisodes.length) {
      state.episodes = state.drawerEpisodes.slice();
      state.activeSeason = state.drawerSeason || state.activeSeason;
      if (state.availableSeasons && state.availableSeasons.length > 1) {
        var meta = getSeriesKeyAndBase(state.episodes[0], null);
        state.seriesTitle = meta.baseTitle + ' (' + state.activeSeason + ' сезон)';
      }
      if (state.activeCategory === 'series') {
        state.videos = state.episodes;
        renderSeasonBar();
        renderGrid(true);
      }
    }
    state.focusZone = 'player';
    renderEpDrawer(true);
    playEpisodeAt(targetIdx);
  }
}

function handleColorHotkeys(code) {
  if (state.focusZone === 'player' || state.focusZone === 'exitModal' || state.focusZone === 'epDrawer' || state.focusZone === 'cine' || state.focusZone === 'card') {
    return false;
  }
  if (code === KEY.RED) {
    if (state.videos && state.videos[state.gridIndex] && !state.videos[state.gridIndex]._isChannelCard) {
      openSeriesInGrid(state.videos[state.gridIndex]);
    } else {
      showToast('Сначала выберите видео');
    }
    return true;
  }
  if (code === KEY.GREEN) {
    loadCategory(state.activeCategory, 1, true);
    showToast('Обновлено');
    return true;
  }
  if (code === KEY.YELLOW) {
    if (state.videos[state.gridIndex]) {
      openAuthorChannel(state.videos[state.gridIndex]);
    }
    return true;
  }
  if (code === KEY.BLUE) {
    if (isKidsMode()) {
      showToast('Поиск отключён в Детском режиме');
      return true;
    }
    var cats = getVisibleCategories();
    var searchIdx = 0;
    for (var ci = 0; ci < cats.length; ci++) {
      if (cats[ci].id === 'search') { searchIdx = ci; break; }
    }
    state.sidebarIndex = searchIdx;
    state.kbCollapsed = false;
    state.kbRow = 0;
    state.kbCol = 0;
    state.focusZone = 'keyboard';
    loadCategory('search', 1, true);
    renderSidebar();
    renderKeyboard();
    renderGrid(true);
    return true;
  }
  return false;
}

function getDigitFromKeyCode(code) {
  if (code >= 48 && code <= 57) return String(code - 48);
  if (code >= 96 && code <= 105) return String(code - 96);
  return null;
}

function isMediaKey(code) {
  return code === KEY.PLAY_PAUSE || code === KEY.PLAY || code === KEY.PAUSE ||
    code === KEY.STOP || code === KEY.REW || code === KEY.FF ||
    code === KEY.PREV || code === KEY.NEXT;
}

function dispatchKey(code, rawKey) {
  if (code === KEY.EXIT) {
    storePosition();
    closePlayer(true);
    exitTizenApp();
    return;
  }
  var isBack = (code === KEY.BACK || code === KEY.ESC || code === KEY.BS);
  if (isBack) {
    var now = Date.now();
    if (now - state.lastBackTs < 200) return;
    state.lastBackTs = now;
  }

  if (state.focusZone === 'textInput') { handleTextInputKey(code, rawKey); return; }
  if (state.focusZone === 'pinModal') { handlePinKey(code); return; }
  if (state.focusZone === 'backupModal') { handleBackupModalKey(code); return; }

  // Проброс медиаклавиш при открытом списке серий или оверлейном меню плеера
  if (isMediaKey(code) && (state.focusZone === 'epDrawer' || (state.focusZone === 'pickMenu' && state.pick && (state.pick.back === 'player' || state.pick.back === 'epDrawer')))) {
    if (state.focusZone === 'pickMenu') closePick();
    if (state.focusZone === 'epDrawer') closeEpDrawer();
    handlePlayerKey(code);
    return;
  }

  if (state.focusZone === 'pickMenu') { handlePickKey(code); return; }
  if (state.focusZone === 'countdown') { handleCountdownKey(code); return; }
  if (state.focusZone === 'card') { handleCardKey(code); return; }
  if (state.focusZone === 'cine') { handleCineKey(code, rawKey); return; }

  if (state.activeCategory === 'search' && !isKidsMode() && state.focusZone !== 'player' && state.focusZone !== 'exitModal' && state.focusZone !== 'epDrawer') {
    var digit = getDigitFromKeyCode(code);
    if (digit !== null) {
      state.searchQuery += digit;
      state.kbCollapsed = false;
      state.focusZone = 'keyboard';
      scheduleAutocomplete();
      renderSidebar();
      renderKeyboard();
      return;
    }
  }

  if (handleColorHotkeys(code)) return;

  if (state.focusZone === 'exitModal') handleExitModalKey(code);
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
  var isCineSearch = state.focusZone === 'cine' && state.cine && state.cine.tab === 'search' && !getCineTop();
  var isTextInput = state.focusZone === 'textInput';
  var isDigit = getDigitFromKeyCode(code) !== null;
  var rawKey = (e.ctrlKey || e.altKey || e.metaKey) ? '' : (e.key || '');
  var isCinePrintable = (isCineSearch || isTextInput) && (isDigit || (rawKey.length === 1 && code !== KEY.OK));
  var isDigitInSearch = (state.activeCategory === 'search' && isDigit &&
    state.focusZone !== 'player' && state.focusZone !== 'exitModal' && state.focusZone !== 'epDrawer');

  state._cineCharHandled = false;

  if (code === KEY.LEFT || code === KEY.UP || code === KEY.RIGHT || code === KEY.DOWN || code === KEY.OK ||
      code === KEY.BACK || code === KEY.ESC || code === KEY.BS || code === KEY.EXIT ||
      code === KEY.RED || code === KEY.GREEN || code === KEY.YELLOW || code === KEY.BLUE ||
      code === KEY.CH_UP || code === KEY.CH_DOWN || code === KEY.SPACE || isMediaKey(code) ||
      isDigitInSearch || isCinePrintable || (state.focusZone === 'pinModal' && isDigit)) {
    e.preventDefault();
  }

  if (isCinePrintable) {
    state._cineCharHandled = true;
  }

  if (code === KEY.OK && (e.repeat || state.okHoldTriggered)) {
    return;
  }

  var isCineHomeCard = state.focusZone === 'cine' && state.cine && !getCineTop() && state.cine.tab === 'home' && state.cine.focusRow === 'content' && (!state.cine.home || (state.cine.home.shelves && state.cine.home.shelves.length) || homeRows().length);
  if (code === KEY.OK && (state.focusZone === 'grid' || isCineHomeCard)) {
    state.okHoldArmed = true;
    state.okHoldTriggered = false;
    state.okHoldZone = state.focusZone;
    clearTimeout(state.okHoldTimer);
    state.okHoldTimer = setTimeout(function () {
      if (state.focusZone !== state.okHoldZone) return;
      state.okHoldTriggered = true;
      if (state.focusZone === 'grid' && state.videos[state.gridIndex]) {
        openCardContextMenu(state.videos[state.gridIndex]);
      } else if (state.focusZone === 'cine' && state.cine && !getCineTop() && state.cine.tab === 'home' && state.cine.focusRow === 'content') {
        var rows = homeRows();
        var r = rows[state.cine.home.row];
        if (r && r.items && r.items.length) {
          var col = Math.min(state.cine.home.cols[r.name] || 0, r.items.length - 1);
          openCineHomeItemMenu(r, r.items[col]);
        }
      }
    }, 550);
    return;
  }

  clearTimeout(state.okHoldTimer);
  state.okHoldArmed = false;
  state.okHoldTriggered = false;
  dispatchKey(code, rawKey);
}, true);

document.addEventListener('keypress', function (e) {
  var isCineSearch = state.focusZone === 'cine' && state.cine && state.cine.tab === 'search' && !getCineTop();
  var isTextInput = state.focusZone === 'textInput';
  if ((!isCineSearch && !isTextInput) || e.ctrlKey || e.altKey || e.metaKey) return;
  if (state._cineCharHandled) {
    state._cineCharHandled = false;
    e.preventDefault();
    return;
  }
  var ch = e.key || (e.charCode ? String.fromCharCode(e.charCode) : '');
  if (!ch || ch.length !== 1 || ch === '\r' || ch === '\n') return;
  e.preventDefault();
  dispatchKey(0, ch);
}, true);

document.addEventListener('keyup', function (e) {
  if (e.keyCode === KEY.OK) {
    clearTimeout(state.okHoldTimer);
    var shouldPlay = state.okHoldArmed && !state.okHoldTriggered && state.focusZone === state.okHoldZone;
    state.okHoldArmed = false;
    state.okHoldTriggered = false;
    state.okHoldZone = '';
    if (shouldPlay) {
      dispatchKey(KEY.OK);
    }
  }
}, true);

document.addEventListener('paste', function (e) {
  if (state.focusZone !== 'textInput' || !state.textInput) return;
  var txt = (e.clipboardData && e.clipboardData.getData) ? e.clipboardData.getData('text') : '';
  if (txt) {
    e.preventDefault();
    state.textInput.val = (state.textInput.val + txt.trim()).slice(0, 128);
    renderTextInputModal();
  }
});

window.addEventListener('tizenhwkey', function (e) {
  if (e && e.keyName === 'back') {
    try { e.preventDefault(); } catch (err) { void err; }
    dispatchKey(KEY.BACK);
  }
});

function start() {
  buildUI();
  var s = getAppSettings();
  if (s.startScreen !== 'rutube') {
    openCine(s.kidsMode ? 'cartoons' : 'home');
  } else {
    loadCategory(s.kidsMode ? 'cartoons' : 'top', 1, true);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}
