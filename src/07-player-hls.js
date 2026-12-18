function destroyActiveHls() {
  if (state.hls) {
    try { state.hls.destroy(); } catch (e) { void e; }
    state.hls = null;
  }
}

function playVideo(video, opts) {
  var vid = video && safeId(video.id);
  if (!vid || keepDub(video, opts)) return;
  if (!opts || !opts.isFallback) {
    state.bad = {};
    state.badTries = 0;
  }
  if (!opts || !opts.cine) {
    state.cineCtx = null;
    state.cinePlayReq = (state.cinePlayReq || 0) + 1;
  } else if (state.cineCtx) {
    state.cineCtx.videoId = video.id;
  }
  var req = state.playReq = (state.playReq || 0) + 1;
  stopCountdown();
  hideOpPrompt();
  var fromStart = Boolean(state.fromStart);
  var resumeAt = (opts && opts.resumeAt > 0) ? Number(opts.resumeAt) : 0;
  state.fromStart = false;
  state.resumeAt = resumeAt;
  storePosition();
  state.loadedId = null;
  destroyActiveHls();

  var oldEl = document.getElementById('tr-video');
  if (oldEl && state.currentVideo) {
    try { oldEl.pause(); } catch (e) { void e; }
  }
  state.currentVideo = video;
  state.currentIsLive = Boolean(video.is_livestream);
  showToast('Загрузка потока...');

  var existingEpIdx = -1;
  if (opts && opts.keepEpisodes && opts.replaceId) {
    for (var ri = 0; ri < state.episodes.length; ri++) {
      if (state.episodes[ri] && state.episodes[ri].id === opts.replaceId) {
        state.episodes[ri] = video;
        existingEpIdx = ri;
        break;
      }
    }
  }
  if (existingEpIdx === -1) {
    for (var ei = 0; ei < state.episodes.length; ei++) {
      if (state.episodes[ei] && state.episodes[ei].id === video.id) {
        existingEpIdx = ei;
        break;
      }
    }
  }
  if (existingEpIdx !== -1) {
    state.currentEpIndex = existingEpIdx;
  } else if (!opts || (!opts.cine && !opts.keepEpisodes)) {
    state.episodes = [video];
    state.currentEpIndex = 0;
    state.seriesTitle = '';
    state.availableSeasons = [];
    state.activeSeason = null;
    state.episodeRanges = [];
    state.activeRangeStart = 1;
  }

  fetchWithTimeout('https://rutube.ru/api/play/options/' + vid + '/?no_404=true&referer=https://rutube.ru', null, 10000)
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (data) {
      if (req !== state.playReq) return;
      var vodUrl = (data && data.video_balancer && data.video_balancer.m3u8) ? safeUrl(data.video_balancer.m3u8) : '';
      var liveUrl = (data && data.live_streams && data.live_streams.hls && data.live_streams.hls.length > 0 && data.live_streams.hls[0].url)
        ? safeUrl(data.live_streams.hls[0].url)
        : '';
      var m3u8 = vodUrl || liveUrl;
      if (!m3u8) {
        tryAnother(video, fromStart, req);
        return;
      }
      if (!vodUrl && liveUrl) state.currentIsLive = true;
      openPlayer(video, m3u8, fromStart, req, resumeAt);
      setupCaptions(data);

      if (!state.currentIsLive && (!opts || !opts.cine) && (state.episodes.length <= 1 || existingEpIdx === -1)) {
        discoverSeries(video, data, null, null, function (res) {
          if (req !== state.playReq || !state.currentVideo || state.currentVideo.id !== video.id) return;
          state.episodes = res.episodes;
          state.currentEpIndex = res.epIndex;
          state.seriesTitle = res.title;
          state.availableSeasons = res.seasons || [];
          state.activeSeason = res.activeSeason || 1;
          state.episodeRanges = res.ranges || [];
          state.activeRangeStart = res.activeRangeStart || 1;
          syncRangeBarIndex();
          if (state.focusZone === 'epDrawer' && (!state.drawerEpisodes || !state.drawerEpisodes.length)) {
            state.drawerEpisodes = res.episodes.slice();
            state.drawerSeason = state.activeSeason;
          }
          renderOsdActions();
          if (state.focusZone === 'epDrawer') renderEpDrawer(true);
        });
      }
    })
    .catch(function () {
      if (req !== state.playReq) return;
      tryAnother(video, fromStart, req);
    });
}

function openPlayer(video, m3u8Url, fromStart, req, resumeAt) {
  closePick();
  // Выгружаем тяжелое дерево Кинотеатра на время воспроизведения для экономии RAM/GPU на ТВ
  var cineBox = document.getElementById('tr-cine');
  if (cineBox && state.cine && state.cine.open) {
    cineBox.style.display = 'none';
    cineBox.innerHTML = '';
  }

  state.loadedId = null;
  state.skip = null;
  state.opDone = false;
  hideOpPrompt();
  state.edDone = false;
  state.autoSkipAskedId = null;
  state.lastT = 0;
  state.markAt = 0;
  state.focusZone = 'player';
  state.osdFocused = false;
  state.osdBtnIndex = 0;
  state.qualityList = [];
  state.currentLevel = -1;
  state.speedIndex = 1;
  state.hlsErrCount = 0;
  state.hlsMediaErrCount = 0;
  state.lastPosSaveTs = Date.now();

  var wrap = document.getElementById('tr-player-wrap');
  var videoEl = document.getElementById('tr-video');
  document.getElementById('tr-osd-title').textContent = video.title || '';
  document.getElementById('tr-progress-fill').style.width = '0%';
  var osdTime = document.getElementById('tr-osd-time');
  if (osdTime) osdTime.textContent = state.currentIsLive ? '● ПРЯМОЙ ЭФИР' : '0:00 / --:--';
  wrap.classList.add('visible');
  setSpinner(true);
  renderOsdActions();
  showOsd();

  var saved = (!state.currentIsLive && !fromStart && !(resumeAt > 0)) ? getSavedPosition(video.id) : null;
  var resumeApplied = false;
  state.resumePending = Boolean((saved && saved.pos >= 15) || resumeAt > 0);

  function applyResumeIfReady() {
    if (resumeApplied || state.currentIsLive) {
      state.resumePending = false;
      return;
    }
    var dur = videoEl.duration;
    if (!dur || isNaN(dur)) return;
    if (resumeAt > 0) {
      resumeApplied = true;
      state.resumePending = false;
      try {
        videoEl.currentTime = Math.max(0, Math.min(dur - 1, resumeAt));
        showToast('Продолжение с ' + formatDuration(resumeAt));
      } catch (e) { void e; }
      return;
    }
    if (saved && saved.pos >= 15 && dur >= 60 && saved.pos <= dur - 25) {
      resumeApplied = true;
      try {
        videoEl.currentTime = saved.pos;
        showToast('Продолжение с ' + formatDuration(saved.pos));
      } catch (e) { void e; }
    }
    state.resumePending = false;
  }

  function initSkipForCurrentVideo() {
    if (state.currentIsLive || !state.currentVideo || state.currentVideo.id !== video.id) return;
    var dur = videoEl.duration;
    if (!dur || isNaN(dur) || !isFinite(dur) || dur <= 60) return;

    state.loadedId = state.loadedId || video.id;
    var manual = skipMap()[skipKey()];
    if (manual) {
      if (!state.skip) {
        state.skip = manual;
        renderOsdActions();
      }
      state.autoSkipAskedId = video.id;
      autoSkip(videoEl);
      return;
    }
    if (state.autoSkipAskedId === video.id) return;
    state.autoSkipAskedId = video.id;
    autoDetectSkip(video, dur);
  }

  function onMeta() {
    videoEl.removeEventListener('loadedmetadata', onMeta);
    if (state.onMeta === onMeta) state.onMeta = null;
    if (req !== state.playReq || !state.currentVideo || state.currentVideo.id !== video.id) return;
    applyResumeIfReady();
    state.loadedId = video.id;
    state.lastPosSaveTs = Date.now();
    state.badTries = 0;
    saveHistory(video);
    if (state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv && state.cineCtx.videoId === video.id) {
      saveCineProg(state.cineCtx.meta, state.cineCtx.s, state.cineCtx.e);
    }
    initSkipForCurrentVideo();
  }
  state.initSkipCheck = initSkipForCurrentVideo;
  if (state.onMeta) videoEl.removeEventListener('loadedmetadata', state.onMeta);
  state.onMeta = onMeta;

  loadHlsScript(function () {
    if (req !== state.playReq || !state.currentVideo || state.currentVideo.id !== video.id) return;
    destroyActiveHls();
    if (window.Hls && window.Hls.isSupported()) {
      var hls = new window.Hls({
        maxBufferLength: 15,
        maxMaxBufferLength: 30,
        maxBufferSize: 30 * 1000 * 1000,
        backBufferLength: 10
      });
      hls.loadSource(m3u8Url);
      hls.attachMedia(videoEl);
      hls.on(window.Hls.Events.MANIFEST_PARSED, function (ev, data) {
        if (req !== state.playReq) return;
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
        var prefAudio = getAppSettings().hlsAudio;
        if (prefAudio && hls.audioTracks && hls.audioTracks.length > 1) {
          for (var ai = 0; ai < hls.audioTracks.length; ai++) {
            var tr = hls.audioTracks[ai];
            if (tr && (tr.name === prefAudio || tr.lang === prefAudio)) {
              hls.audioTrack = ai;
              break;
            }
          }
        }
        renderOsdActions();
        videoEl.playbackRate = SPEEDS[state.speedIndex];
        safePlay(videoEl);
      });
      videoEl.addEventListener('loadedmetadata', onMeta);
      hls.on(window.Hls.Events.ERROR, function (ev, data) {
        if (req !== state.playReq) return;
        if (data && data.fatal) {
          if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) {
            if (state.loadedId !== video.id) {
              destroyActiveHls();
              tryAnother(video, fromStart, req);
            } else if (state.hlsErrCount < 3) {
              state.hlsErrCount++;
              hls.startLoad();
            } else {
              destroyActiveHls();
              setSpinner(false);
              showToast('Сбой сети при загрузке потока');
            }
          } else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && state.hlsMediaErrCount < 3) {
            state.hlsMediaErrCount++;
            hls.recoverMediaError();
          } else {
            destroyActiveHls();
            setSpinner(false);
            showToast('Сбой воспроизведения видео');
          }
        }
      });
      state.hls = hls;
    } else {
      videoEl.src = m3u8Url;
      videoEl.playbackRate = SPEEDS[state.speedIndex];
      videoEl.addEventListener('loadedmetadata', onMeta);
      safePlay(videoEl);
    }
  });
}

function closePlayer(silent) {
  stopCountdown();
  hideOpPrompt();
  clearTimeout(state.osdTimer);
  state.playReq = (state.playReq || 0) + 1;
  state.cinePlayReq = (state.cinePlayReq || 0) + 1;
  if (!silent) state.sleepAtEnd = false;
  closePick();
  selectCaption(null);
  var videoEl = document.getElementById('tr-video');
  storePosition();
  state.loadedId = null;
  state.fromStart = false;
  state.resumeAt = 0;
  state.resumePending = false;
  state.drawerEpisodes = [];
  state.drawerCineMode = false;
  state.drawerLoading = false;
  if (videoEl && state.onMeta) {
    videoEl.removeEventListener('loadedmetadata', state.onMeta);
    state.onMeta = null;
  }
  destroyActiveHls();
  if (videoEl) {
    try { videoEl.pause(); } catch (e) { void e; }
    videoEl.removeAttribute('src');
    try { videoEl.load(); } catch (e2) { void e2; }
  }
  setSpinner(false);
  var drawer = document.getElementById('tr-ep-drawer');
  if (drawer) drawer.classList.remove('visible');
  document.getElementById('tr-player-wrap').classList.remove('visible');
  if (!silent) {
    if (state.cine && state.cine.open) {
      state.focusZone = 'cine';
      renderCine();
    } else {
      state.focusZone = 'grid';
      renderGrid(true);
    }
  }
}

function renderEpDrawer(forceRebuild) {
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
  var epsToShow = state.drawerCineMode
    ? (state.drawerEpisodes || [])
    : ((state.drawerEpisodes && state.drawerEpisodes.length) ? state.drawerEpisodes : state.episodes);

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
    sub.textContent = state.drawerLoading ? ('Загрузка ' + curSeason + ' сезона...') : (seasonTag + 'Серий: ' + epsToShow.length);
  }

  if (!forceRebuild && !state.drawerLoading && list.children.length === epsToShow.length && epsToShow.length > 0) {
    var prevF = list.querySelector('.tr-ep-item.focused');
    if (prevF) prevF.classList.remove('focused');
    if (state.epDrawerIndex >= 0 && state.epDrawerIndex < list.children.length) {
      var curItem = list.children[state.epDrawerIndex];
      curItem.classList.add('focused');
      ensureVisible(list, curItem);
    }
    return;
  }

  list.innerHTML = '';
  if (state.drawerLoading && !epsToShow.length) {
    var ld = document.createElement('div');
    ld.style.cssText = 'padding:1.2rem;color:#94a3b8;font-size:1.1rem';
    ld.textContent = '⏳ Загружаю серии...';
    list.appendChild(ld);
    return;
  }

  var focusedItem = null;
  var frag = document.createDocumentFragment();
  var prog = (state.drawerCineMode && state.cineCtx && state.cineCtx.meta) ? getCineProg(state.cineCtx.meta.id) : null;
  var watchedMap = (prog && prog.watched) || {};

  for (var i = 0; i < epsToShow.length; i++) {
    var ep = epsToShow[i];
    var isCurrent = state.drawerCineMode
      ? Boolean(state.cineCtx && state.cineCtx.s === curSeason && state.cineCtx.e === ep.episode_number)
      : Boolean(state.currentVideo && ep.id === state.currentVideo.id);
    var isFocused = (state.epDrawerIndex === i);
    var el = document.createElement('div');
    el.className = 'tr-ep-item' + (isCurrent ? ' active' : '') + (isFocused ? ' focused' : '');

    var epLabel = state.drawerCineMode ? ('S' + curSeason + '·E' + safeInt(ep.episode_number)) : formatEpisodeLabel(ep, i);
    var epName = state.drawerCineMode ? (ep.name || ('Серия ' + safeInt(ep.episode_number))) : (ep.title || '');
    var badgeText = '';
    if (isCurrent) {
      badgeText = '● Сейчас';
    } else if (state.drawerCineMode) {
      if (watchedMap[curSeason + '_' + safeInt(ep.episode_number)]) badgeText = '✓ Просм.';
      else if (ep.runtime) badgeText = safeInt(ep.runtime) + ' мин';
    } else {
      var saved = getSavedPosition(ep.id);
      var dur = formatDuration(ep.duration);
      if (saved && saved.pos >= 15) badgeText = '↺ ' + formatDuration(saved.pos) + (dur ? ' / ' + dur : '');
      else if (dur) badgeText = dur;
    }

    el.innerHTML = [
      '<div class="tr-ep-top">',
      '  <span>' + escHtml(epLabel) + '</span>',
      '  <span class="tr-ep-badge">' + escHtml(badgeText) + '</span>',
      '</div>',
      '<div class="tr-ep-title">' + escHtml(epName) + '</div>'
    ].join('');
    frag.appendChild(el);
    if (isFocused) focusedItem = el;
  }
  list.appendChild(frag);
  if (focusedItem) ensureVisible(list, focusedItem);
}

function openEpDrawer() {
  if (state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv) {
    var topPage = getCineTop();
    if (!topPage || topPage.type !== 'title' || topPage.meta.id !== state.cineCtx.meta.id) {
      showToast('Список серий недоступен');
      return;
    }
    var curS = state.cineCtx.s || 1;
    var list = (topPage.episodes && topPage.episodes[curS]) || [];
    state.drawerCineMode = true;
    state.drawerSeason = curS;
    state.availableSeasons = (topPage.seasons || []).slice();
    state.drawerEpisodes = list.slice();
    state.drawerLoading = !list.length;
    state.epDrawerIndex = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].episode_number === state.cineCtx.e) {
        state.epDrawerIndex = i;
        break;
      }
    }
    state.focusZone = 'epDrawer';
    renderEpDrawer(true);
    if (!list.length) switchSeason(curS, true);
    return;
  }
  if ((!state.episodes || state.episodes.length <= 1) && (!state.availableSeasons || state.availableSeasons.length <= 1)) {
    showToast('Список серий недоступен');
    return;
  }
  state.drawerCineMode = false;
  state.drawerLoading = false;
  state.drawerSeason = state.activeSeason || 1;
  state.drawerEpisodes = state.episodes.slice();
  state.focusZone = 'epDrawer';
  state.epDrawerIndex = state.currentEpIndex >= 0 ? state.currentEpIndex : 0;
  renderEpDrawer(true);
}

function closeEpDrawer() {
  state.focusZone = 'player';
  renderEpDrawer(true);
  showOsd();
}

function playEpisodeAt(index) {
  if (!state.episodes || index < 0 || index >= state.episodes.length) return;
  state.currentEpIndex = index;
  var target = state.episodes[index];
  for (var i = 0; i < state.videos.length; i++) {
    if (state.videos[i] && state.videos[i].id === target.id) {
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
  onVideoTimeUpdate();
  clearTimeout(state.osdTimer);
  if (!state.osdFocused) {
    state.osdTimer = setTimeout(function () {
      if (!state.osdFocused) osd.classList.remove('visible');
    }, 4500);
  }
}

function renderOsdActions() {
  var wrap = document.getElementById('tr-osd-actions');
  if (!wrap) return;
  var qLabel = state.currentLevel === -1
    ? 'Авто'
    : (state.qualityList[state.currentLevel] ? state.qualityList[state.currentLevel].height + 'p' : 'Авто');
  var spdLabel = SPEEDS[state.speedIndex] + 'x';
  var hasCineSeries = Boolean(state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv);
  var hasSeries = hasCineSeries || (state.episodes && state.episodes.length > 1) || (state.availableSeasons && state.availableSeasons.length > 1);
  var isFav = isSeriesFavorite(state.currentVideo);
  var sleepLabel = state.sleepAtEnd ? '🌙 До конца' : '🌙 Сон';

  var hasCinePrev = hasCineSeries && (state.cineCtx.e > 1 || (state.cineCtx.seasons && state.cineCtx.seasons.indexOf(state.cineCtx.s) > 0));
  var actions = [];
  if (hasSeries && (hasCineSeries ? hasCinePrev : (state.currentEpIndex > 0 || (state.availableSeasons && state.availableSeasons.indexOf(state.activeSeason) > 0)))) {
    actions.push({ id: 'prevEp', label: '⏮ Пред.' });
  }
  if (hasSeries && (hasCineSeries || state.currentEpIndex + 1 < state.episodes.length || (state.availableSeasons && state.availableSeasons.indexOf(state.activeSeason) !== -1 && state.availableSeasons.indexOf(state.activeSeason) + 1 < state.availableSeasons.length))) {
    actions.push({ id: 'nextEp', label: '⏭ След.' });
  }
  if (!state.currentIsLive && skipKey()) {
    // Кнопка +85с показывается только если не найдены ни автометки, ни ручные метки
    var hasMarks = Boolean(state.skip && (state.skip.opEnd || state.skip.ed));
    if (!hasMarks) actions.push({ id: 'skipIntro', label: '⏩ +85с' });
    actions.push({ id: 'marks', label: hasMarks ? '✂ Заставки ✓' : '✂ Заставки' });
  }
  if (hasSeries) {
    actions.push({ id: 'epList', label: hasCineSeries ? ('📋 Серии (S' + state.cineCtx.s + '·E' + state.cineCtx.e + ')') : ('📋 Серии (' + (state.currentEpIndex + 1) + '/' + state.episodes.length + ')') });
  }
  actions.push({ id: 'fav', label: isFav ? '★ В избр.' : '☆ Избр.' });
  actions.push({ id: 'restart', label: '⏮ С начала' });
  if (!state.currentIsLive) {
    actions.push({ id: 'voice', label: '🎙 Озвучка' });
    actions.push({ id: 'subs', label: '💬 Субтитры' });
  }
  actions.push({ id: 'quality', label: '📺 ' + qLabel });
  actions.push({ id: 'speed', label: '⚡ ' + spdLabel });
  if (!state.currentIsLive) {
    actions.push({ id: 'sleep', label: sleepLabel });
  }
  actions.push({ id: 'channel', label: '👤 Канал' });
  if (!hasSeries) {
    actions.push({ id: 'nextGrid', label: '⏭ Следующее' });
  }

  state.osdActions = actions;
  if (state.osdBtnIndex >= actions.length) {
    state.osdBtnIndex = Math.max(0, actions.length - 1);
  }

  var sig = actions.map(function (a) { return a.id + ':' + a.label; }).join('|');
  if (sig === state.osdActionsSig && wrap.children.length === actions.length) {
    for (var j = 0; j < wrap.children.length; j++) {
      var btn = wrap.children[j];
      if (state.osdFocused && state.osdBtnIndex === j) btn.classList.add('focused');
      else btn.classList.remove('focused');
    }
    return;
  }

  state.osdActionsSig = sig;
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
  if (!v) return;
  var osd = document.getElementById('tr-osd');
  var osdVisible = Boolean(osd && osd.classList.contains('visible'));

  if (state.currentIsLive) {
    if (osdVisible) {
      var fillLive = document.getElementById('tr-progress-fill');
      var timeLive = document.getElementById('tr-osd-time');
      if (fillLive) fillLive.style.width = '100%';
      if (timeLive) timeLive.textContent = '● ПРЯМОЙ ЭФИР';
    }
    return;
  }

  if (!v.duration || isNaN(v.duration)) return;
  if (osdVisible) {
    var fill = document.getElementById('tr-progress-fill');
    var timeEl = document.getElementById('tr-osd-time');
    var pct = Math.min(100, Math.max(0, (v.currentTime / v.duration) * 100));
    if (fill) fill.style.width = pct + '%';
    var qText = state.currentLevel === -1
      ? 'Авто'
      : (state.qualityList[state.currentLevel] ? state.qualityList[state.currentLevel].height + 'p' : 'Авто');
    if (timeEl) {
      timeEl.textContent = formatDuration(v.currentTime) + ' / ' + formatDuration(v.duration) + '  |  ' + qText + '  |  ' + SPEEDS[state.speedIndex] + 'x';
    }
  }

  var now = Date.now();
  if (!state.resumePending && now - state.lastPosSaveTs > 5000) {
    state.lastPosSaveTs = now;
    storePosition();
  }
  if (state.currentVideo && (!state.autoSkipAskedId || state.autoSkipAskedId !== state.currentVideo.id) && typeof state.initSkipCheck === 'function') {
    state.initSkipCheck();
  }
  autoSkip(v);
}

function storePosition() {
  var v = document.getElementById('tr-video');
  var cur = state.currentVideo;
  if (!v || !cur || state.currentIsLive || state.loadedId !== cur.id || !v.duration || state.resumePending) return;
  var inEnd = state.skip && state.skip.ed && v.currentTime >= v.duration - state.skip.ed;
  setSavedPosition(cur.id, inEnd ? v.duration : v.currentTime, v.duration);
}

function openQualityMenu() {
  if (!state.hls || !state.qualityList.length) {
    showToast('Качество: Авто');
    return;
  }
  var items = [{
    label: (state.currentLevel === -1 ? '✓ ' : '') + 'Авто',
    run: function () {
      state.currentLevel = -1;
      state.hls.currentLevel = -1;
      savePrefQuality(0);
      showToast('Качество: Авто');
      renderOsdActions();
      onVideoTimeUpdate();
    }
  }];
  var idxs = state.qualityList.map(function (lv, i) { return { i: i, h: lv.height || 0, b: lv.bitrate || 0 }; });
  idxs.sort(function (a, b) { return b.h - a.h || b.b - a.b; });
  idxs.forEach(function (q) {
    var lbl = (q.h ? q.h + 'p' : ('Уровень ' + (q.i + 1)));
    items.push({
      label: (state.currentLevel === q.i ? '✓ ' : '') + lbl,
      sub: q.b ? Math.round(q.b / 1000) + ' kbps' : '',
      run: function () {
        state.currentLevel = q.i;
        state.hls.currentLevel = q.i;
        savePrefQuality(q.h);
        showToast('Качество: ' + lbl);
        renderOsdActions();
        onVideoTimeUpdate();
      }
    });
  });
  openPick('📺 Качество', items);
}

function toggleSleepAtEnd() {
  state.sleepAtEnd = !state.sleepAtEnd;
  showToast(state.sleepAtEnd ? '🌙 Остановка в конце текущей серии' : '🌙 Таймер сна выключен');
  renderOsdActions();
}

function openSpeedMenu() {
  var v = document.getElementById('tr-video');
  var items = SPEEDS.map(function (spd, idx) {
    return {
      label: (state.speedIndex === idx ? '✓ ' : '') + spd + 'x',
      run: function () {
        state.speedIndex = idx;
        if (v) v.playbackRate = spd;
        showToast('Скорость: ' + spd + 'x');
        renderOsdActions();
        onVideoTimeUpdate();
      }
    };
  });
  openPick('⚡ Скорость', items);
}
