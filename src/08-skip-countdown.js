function skipKey() {
  var v = state.currentVideo;
  if (!v || state.currentIsLive) return '';
  var c = state.cineCtx;
  if (c && c.meta && c.videoId === v.id) return c.meta.tv ? 'c' + c.meta.id + '|' + c.s : '';
  var i = parseSeriesInfo(v.title);
  return i ? movieBase(i.baseTitle) + '|' + i.season : '';
}

function skipMap() {
  return safeParseObj(readPref('tr_skip'));
}

function setSkip(patch) {
  var key = skipKey();
  if (!key) return;
  var m = skipMap();
  var cfg = null;
  if (patch) {
    cfg = {};
    var prev = m[key] || state.skip || {};
    var k;
    for (k in prev) {
      if (Object.prototype.hasOwnProperty.call(prev, k)) cfg[k] = prev[k];
    }
    for (k in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) cfg[k] = patch[k];
    }
    m[key] = cfg;
    if (patch.ed) state.edDone = true;
    else state.opDone = true;
  } else {
    delete m[key];
  }
  writePrefTrimmedMap('tr_skip', m, 100);
  state.skip = cfg;
  hideOpPrompt();
  renderOsdActions();
  showToast(patch ? 'Запомнил для всего сезона' : 'Метки сброшены');
}

function openSkipMenu() {
  var v = document.getElementById('tr-video');
  if (!skipKey() || !v || !v.duration) {
    showToast('Метки работают только в сериалах');
    return;
  }
  var t = Math.floor(Date.now() - state.markAt < 15000 ? state.markTime : v.currentTime);
  var left = Math.floor(v.duration - t);
  var cfg = state.skip || {};
  var at = ' (' + formatDuration(t) + ')';
  openPick('✂ Заставки', [
    { label: 'Опенинг закончился тут' + at, sub: cfg.opEnd ? 'Сейчас: ' + formatDuration(cfg.opEnd) : 'Без «начала» пропустит 90 сек до этой точки', run: function () { setSkip({ opEnd: t }); } },
    { label: 'Опенинг начался тут' + at, sub: cfg.opStart !== undefined ? 'Сейчас: ' + formatDuration(cfg.opStart) : 'Необязательно', run: function () { setSkip({ opStart: t }); } },
    { label: 'Эндинг начался тут' + at, sub: cfg.ed ? 'Сейчас: за ' + formatDuration(cfg.ed) + ' до конца' : 'Дальше сразу следующая серия', run: function () { setSkip({ ed: left }); } },
    { label: 'Сбросить метки', run: function () { setSkip(null); } },
    { label: 'Отмена', run: function () {} }
  ]);
}

function showOpPrompt(opEnd) {
  if (state.cd) { hideOpPrompt(); return; }
  if (state.opPrompt) {
    state.opPrompt.opEnd = opEnd;
    return;
  }
  var root = document.getElementById('tr-root');
  if (!root) return;
  var box = document.createElement('div');
  box.id = 'tr-op-prompt';
  box.style.cssText = 'position:fixed;right:3rem;bottom:7rem;padding:.95rem 1.5rem;border-radius:.8rem;background:rgba(9,13,22,.92);border:2px solid #38bdf8;color:#fff;font-size:1.35rem;font-weight:700;z-index:1000000;box-shadow:0 .4rem 1.6rem rgba(0,0,0,.55)';
  box.textContent = '⏭ Пропустить опенинг · OK — да · Назад — скрыть';
  root.appendChild(box);
  state.opPrompt = { box: box, opEnd: opEnd };
}

function hideOpPrompt() {
  var pr = state.opPrompt;
  if (!pr) return;
  state.opPrompt = null;
  if (pr.box && pr.box.parentNode) pr.box.parentNode.removeChild(pr.box);
}

function autoSkip(v) {
  var prev = state.lastT;
  var t = v.currentTime;
  state.lastT = t;
  var cfg = state.skip;
  var cur = state.currentVideo;
  if (!cfg || !cur || state.loadedId !== cur.id) return;

  var skipMode = getAppSettings().skipIntroMode || 'prompt';
  if (cfg.opEnd && !state.opDone && skipMode !== 'off') {
    var from = (typeof cfg.opStart === 'number' && cfg.opStart < cfg.opEnd) ? cfg.opStart : Math.max(0, cfg.opEnd - 90);
    if (t >= from && t < cfg.opEnd - 2 && cfg.opEnd < v.duration - 1) {
      if (skipMode === 'auto') {
        hideOpPrompt();
        state.opDone = true;
        v.currentTime = cfg.opEnd;
        showToast('Опенинг пропущен');
        return;
      }
      showOpPrompt(cfg.opEnd);
    } else {
      hideOpPrompt();
    }
  } else {
    hideOpPrompt();
  }

  var isCineSeries = Boolean(state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv && state.cineCtx.videoId === cur.id);
  var isSeries = isCineSeries || state.episodes.length > 1;
  if (cfg.ed && !state.edDone && isSeries) {
    var edAt = v.duration - cfg.ed;
    if (prev < edAt && t >= edAt && t - prev < 5) {
      state.edDone = true;
      if (state.sleepAtEnd) {
        state.sleepAtEnd = false;
        showToast('🌙 Таймер сна: серия закончилась');
        closePlayer(false);
      } else if (hasNextEpisodeReady()) {
        countdownNext(5);
      }
    }
  }
}

function autoDetectSkip(video, dur) {
  if (!getAppSettings().autoSkip) return;
  if (!video || !dur || isNaN(dur) || !isFinite(dur) || state.currentIsLive) return;
  var c = (state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv && state.cineCtx.videoId === video.id) ? state.cineCtx : null;
  var info = c ? null : parseSeriesInfo(video.title);
  var sn = safeNumId(c ? c.s : (info && info.season));
  var ep = safeNumId(c ? c.e : (info && info.episode));
  if (!sn || !ep) return;
  var cacheId = c ? c.meta.id : movieBase(info.baseTitle);
  var key = cacheId + '|' + sn + '|' + ep + '|' + Math.round(dur / 10);
  state.auto = state.auto || {};

  function apply(cfg) {
    cacheSet(state.auto, key, cfg || null, 150);
    if (!cfg || !state.currentVideo || state.currentVideo.id !== video.id) return;
    if (skipMap()[skipKey()]) return;
    var cur = state.skip || {};
    var changed = false;
    var merged = {};
    if (cur.opEnd) { merged.opStart = cur.opStart; merged.opEnd = cur.opEnd; }
    else if (cfg.opEnd) { merged.opStart = cfg.opStart || 0; merged.opEnd = cfg.opEnd; changed = true; }
    if (cur.ed) { merged.ed = cur.ed; }
    else if (cfg.ed) { merged.ed = cfg.ed; changed = true; }
    if (!changed) return;
    state.skip = merged;
    renderOsdActions();
    var ve = document.getElementById('tr-video');
    if (ve && ve.duration && !isNaN(ve.duration)) autoSkip(ve);
  }

  if (state.auto[key] !== undefined) { apply(state.auto[key]); return; }

  function parseTidb(d) {
    var o = {}, i = d && d.intro && d.intro[0], cr = d && d.credits && d.credits[0];
    if (i && i.end_ms) {
      var st = (i.start_ms || 0) / 1000;
      var en = i.end_ms / 1000;
      if (en > st && (en - st) >= 15 && (en - st) <= 150 && en < dur * 0.45) {
        o.opStart = Math.max(0, st);
        o.opEnd = Math.max(st + 10, en - 2);
      }
    }
    if (cr && cr.start_ms && cr.start_ms / 1000 > dur * 0.55 && cr.start_ms / 1000 < dur - 5) {
      o.ed = dur - cr.start_ms / 1000;
    }
    return o;
  }

  function fetchAniSkipByMal(malId) {
    var sMal = safeNumId(malId);
    if (!sMal) return Promise.resolve({});
    return getJson('https://api.aniskip.com/v2/skip-times/' + sMal + '/' + ep + '?types[]=op&types[]=ed&episodeLength=' + Math.round(dur))
      .then(function (a) {
        var r = {};
        ((a && a.results) || []).forEach(function (x) {
          if (!x || !x.interval) return;
          var st = Math.max(0, x.interval.startTime || 0);
          var en = x.interval.endTime || 0;
          if (x.skipType === 'op' && en > st && (en - st) >= 15 && (en - st) <= 150 && en < dur * 0.45) {
            r.opStart = st;
            r.opEnd = Math.max(st + 10, en - 2);
          }
          if (x.skipType === 'ed' && st > dur * 0.55 && st < dur - 5) {
            r.ed = dur - st;
          }
        });
        return r;
      });
  }

  var snNum = Number(sn);
  var tidbSn = (c && c.absEp) ? 1 : sn;
  var tidbEp = (c && c.absEp) ? c.absEp : ep;
  var infoP;
  if (c) {
    infoP = Promise.resolve({
      tmdbId: safeNumId(c.meta.id),
      isAnime: (c.meta.genre_ids || []).indexOf(16) >= 0
    });
  } else {
    infoP = tmdbGet('/search/tv', { query: info.baseTitle }).then(function (d) {
      var r = d && d.results && d.results[0];
      return {
        tmdbId: r ? safeNumId(r.id) : '',
        isAnime: Boolean(r && (r.genre_ids || []).indexOf(16) >= 0)
      };
    });
  }

  infoP.then(function (metaInfo) {
    var tidbP = metaInfo.tmdbId
      ? getJson('https://api.theintrodb.org/v4/media?tmdb_id=' + metaInfo.tmdbId + '&season=' + tidbSn + '&episode=' + tidbEp + '&duration_ms=' + Math.round(dur * 1000)).then(parseTidb)
      : Promise.resolve({});

    var aniP = (metaInfo.tmdbId && metaInfo.isAnime)
      ? getJson('https://arm.haglund.dev/api/v2/themoviedb?id=' + metaInfo.tmdbId + '&include=myanimelist').then(function (arm) {
          var arr = Array.isArray(arm) ? arm : (arm ? [arm] : []);
          var valid = arr.filter(function (x) { return x && safeNumId(x.myanimelist); });
          if (!valid.length) return {};
          var idx = Math.max(0, Math.min(valid.length - 1, snNum - 1));
          return fetchAniSkipByMal(valid[idx].myanimelist);
        })
      : Promise.resolve({});

    Promise.all([tidbP, aniP]).then(function (pair) {
      var tCfg = pair[0] || {};
      var aCfg = pair[1] || {};
      var out = {};
      if (tCfg.opEnd) { out.opStart = tCfg.opStart || 0; out.opEnd = tCfg.opEnd; }
      else if (aCfg.opEnd) { out.opStart = aCfg.opStart || 0; out.opEnd = aCfg.opEnd; }
      if (tCfg.ed) { out.ed = tCfg.ed; }
      else if (aCfg.ed) { out.ed = aCfg.ed; }
      apply((out.opEnd || out.ed) ? out : null);
    });
  });
}

function countdownNext(n) {
  if (state.cd) return;
  closePick();
  hideOpPrompt();
  if (state.focusZone === 'epDrawer') closeEpDrawer();
  var box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:3rem;bottom:7rem;padding:1rem 1.6rem;border-radius:.8rem;background:rgba(9,13,22,.92);border:1px solid #38bdf8;color:#fff;font-size:1.4rem;z-index:1000000';
  document.getElementById('tr-root').appendChild(box);
  state.cd = { box: box, back: state.focusZone };
  state.focusZone = 'countdown';
  (function tick() {
    if (!state.cd) return;
    if (n <= 0) { stopCountdown(); playNextVideo(); return; }
    box.textContent = 'Следующая серия через ' + n + ' · OK — сразу · ◀ — назад · Назад — отмена';
    n--;
    state.cd.t = setTimeout(tick, 1000);
  })();
}

function stopCountdown() {
  var cd = state.cd;
  if (!cd) return;
  state.cd = null;
  clearTimeout(cd.t);
  if (cd.box.parentNode) cd.box.parentNode.removeChild(cd.box);
  if (state.focusZone === 'countdown') state.focusZone = 'player';
}

function handleCountdownKey(code) {
  var v = document.getElementById('tr-video');
  if (code === KEY.OK) {
    stopCountdown();
    playNextVideo();
  } else if (code === KEY.PLAY_PAUSE || code === KEY.PLAY || code === KEY.PAUSE || code === KEY.SPACE) {
    stopCountdown();
    if (v) {
      if (v.ended) {
        if (code === KEY.PLAY) safePlay(v);
      } else {
        if (v.paused) safePlay(v);
        else v.pause();
      }
    }
    renderOsdActions();
    showOsd();
  } else if (code === KEY.LEFT || code === KEY.REW) {
    var wasEnded = Boolean(v && v.ended);
    stopCountdown();
    seekWithAcceleration(-1);
    if (wasEnded && v && v.paused) safePlay(v);
  } else if (code === KEY.STOP) {
    stopCountdown();
    closePlayer(false);
  } else if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS) {
    stopCountdown();
    if (v && v.ended) closePlayer(false);
  }
}

function tryAnother(video, fromStart, req) {
  if (req !== undefined && req !== state.playReq) return;
  state.bad = state.bad || {};
  var failOut = function (msg) {
    state.badTries = 0;
    setSpinner(false);
    showToast(msg);
    if ((state.focusZone === 'player' || state.focusZone === 'countdown') && !state.loadedId) closePlayer(false);
  };
  if (state.bad[video.id]) {
    failOut('Видео недоступно или требует подписки');
    return;
  }
  state.bad[video.id] = true;
  state.badTries = (state.badTries || 0) + 1;
  if (state.badTries > 3) {
    failOut('Видео недоступно или требует подписки');
    return;
  }
  showToast('Видео не грузится, ищу другую загрузку...');
  var activeReq = state.playReq;
  findVersions(video).then(function (list) {
    if (activeReq !== state.playReq) return;
    var alt = list.filter(function (x) { return !state.bad[x.video.id]; })[0];
    if (!alt) {
      failOut('Другой загрузки не нашлось');
      return;
    }
    var nv = alt.video;
    nv._dubOk = true;
    var cine = Boolean(state.cineCtx && state.cineCtx.videoId === video.id);
    if (cine) state.cineCtx.videoId = nv.id;
    state.episodes = (state.episodes || []).map(function (e) { return e.id === video.id ? nv : e; });
    state.fromStart = Boolean(fromStart);
    playVideo(nv, { cine: cine, isFallback: true });
  }).catch(function () {
    if (activeReq === state.playReq) failOut('Не удалось найти другую загрузку');
  });
}

function hasNextEpisodeReady() {
  if (state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv && state.currentVideo && state.cineCtx.videoId === state.currentVideo.id) {
    var ctx = state.cineCtx;
    var av = state.availBy && state.availBy[ctx.meta.id];
    var seasons = ctx.seasons || [];
    var sIdx = seasons.indexOf(ctx.s);
    if (!ctx.epCount || ctx.e < ctx.epCount) return true;
    if (av && Object.keys(av).some(function (k) {
      var pts = k.split(':');
      return Number(pts[0]) === ctx.s && Number(pts[1]) > ctx.e;
    })) return true;
    return sIdx !== -1 && sIdx + 1 < seasons.length;
  }
  if (state.episodes && state.episodes.length > 0) {
    if (state.currentEpIndex + 1 < state.episodes.length) return true;
    var seed = state.currentVideo || state.episodes[state.episodes.length - 1];
    var curInfo = parseSeriesInfo(seed && seed.title);
    if (curInfo && curInfo.episode > 0) {
      var meta = getSeriesKeyAndBase(seed, null);
      var cached = state.seriesCache[meta.seriesKey];
      var sData = cached && cached.bySeasonData && cached.bySeasonData[state.activeSeason || 1];
      if (!sData || !sData.reachedEnd) return true;
    }
    if (state.availableSeasons && state.availableSeasons.length > 1 && state.activeSeason) {
      var asIdx = state.availableSeasons.indexOf(state.activeSeason);
      if (asIdx !== -1 && asIdx + 1 < state.availableSeasons.length) return true;
    }
  }
  return false;
}

function playPrevVideo() {
  if (state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv && state.currentVideo && state.cineCtx.videoId === state.currentVideo.id) {
    var pCtx = state.cineCtx;
    var seasons = pCtx.seasons || [];
    var sPos = seasons.indexOf(pCtx.s);
    var prevE = pCtx.e - 1;
    var prevAbs = pCtx.absEp ? (pCtx.absEp - 1) : 0;

    if (pCtx.continuous && prevE >= 1) {
      var pContId = safeNumId(pCtx.meta.id);
      var curSNum = safeNumId(pCtx.s);
      if (pContId && curSNum && sPos > 0) {
        var cReq = state.cinePlayReq = (state.cinePlayReq || 0) + 1;
        tmdbGet('/tv/' + pContId + '/season/' + curSNum).then(function (d) {
          if (cReq !== state.cinePlayReq) return;
          var eps = (d && d.episodes) || [];
          var firstEp = eps.length ? (eps[0].episode_number || 1) : 1;
          var targetS = pCtx.s;
          var targetCount = pCtx.epCount;
          if (prevE < firstEp) {
            targetS = seasons[sPos - 1];
            targetCount = prevE;
          }
          playCineEpisode(pCtx.meta, targetS, prevE, seasons, targetCount, { continuous: true });
        });
        return;
      }
      playCineEpisode(pCtx.meta, pCtx.s, prevE, seasons, pCtx.epCount, { continuous: true });
      return;
    }

    if (prevE >= 1) {
      playCineEpisode(pCtx.meta, pCtx.s, prevE, seasons, pCtx.epCount, { continuous: false, absEp: prevAbs });
      return;
    }
    if (sPos > 0) {
      var prevS = seasons[sPos - 1];
      showToast('Переход к ' + prevS + ' сезону...');
      var pTmdbId = safeNumId(pCtx.meta.id);
      var pSNum = safeNumId(prevS);
      if (pTmdbId && pSNum) {
        var pReq = state.cinePlayReq = (state.cinePlayReq || 0) + 1;
        var qS = pCtx.absEp ? 1 : pSNum;
        tmdbGet('/tv/' + pTmdbId + '/season/' + qS).then(function (d) {
          if (pReq !== state.cinePlayReq) return;
          if (pCtx.absEp && d && Array.isArray(d.episodes)) {
            var chunks = splitTmdbEpisodesByGap(d.episodes);
            var chunk = chunks[prevS - 1] || [];
            var lastV = chunk.length || 1;
            var absNum = chunk.length ? chunk[chunk.length - 1].episode_number : prevAbs;
            playCineEpisode(pCtx.meta, prevS, lastV, seasons, lastV, { absEp: absNum });
            return;
          }
          var eps = (d && d.episodes) || [];
          var lastNum = epMax(eps) || 1;
          playCineEpisode(pCtx.meta, prevS, lastNum, seasons, lastNum);
        });
        return;
      }
    }
    showToast('Это первая серия');
    return;
  }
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
        var req = state.playReq;
        showToast('Переход к ' + prevSeason + ' сезону...');
        discoverSeries(seed, null, prevSeason, 1, function (res) {
          if (req !== state.playReq) return;
          if (!res.episodes || !res.episodes.length) {
            showToast('Предыдущий сезон недоступен');
            return;
          }
          var applyPrevRes = function (finalRes) {
            if (req !== state.playReq) return;
            state.episodes = finalRes.episodes;
            state.activeSeason = finalRes.activeSeason;
            state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
            state.seriesTitle = finalRes.title;
            state.availableSeasons = finalRes.seasons || state.availableSeasons;
            state.episodeRanges = finalRes.ranges || [];
            state.activeRangeStart = finalRes.activeRangeStart || 1;
            syncRangeBarIndex();
            if (state.activeCategory === 'series') {
              state.videos = finalRes.episodes;
              var titleEl = document.getElementById('tr-title');
              if (titleEl) titleEl.textContent = 'Серии: ' + finalRes.title;
              renderSeasonBar();
              renderRangeBar();
              renderGrid(true);
            }
            playEpisodeAt(finalRes.episodes.length - 1);
          };
          if (res.ranges && res.ranges.length > 1) {
            var lastStart = res.ranges[res.ranges.length - 1].start;
            discoverSeries(seed, null, prevSeason, lastStart, function (resLast) {
              if (req !== state.playReq) return;
              applyPrevRes((resLast.episodes && resLast.episodes.length) ? resLast : res);
            });
          } else {
            applyPrevRes(res);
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

function advanceToNextSeason(seed, req) {
  if (state.availableSeasons && state.availableSeasons.length > 1 && state.activeSeason) {
    var sIdx = state.availableSeasons.indexOf(state.activeSeason);
    if (sIdx !== -1 && sIdx + 1 < state.availableSeasons.length) {
      var nextSeason = state.availableSeasons[sIdx + 1];
      showToast('Переход к ' + nextSeason + ' сезону...');
      discoverSeries(seed, null, nextSeason, 1, function (res) {
        if (req !== undefined && req !== state.playReq) return;
        if (res.episodes && res.episodes.length > 0) {
          state.episodes = res.episodes;
          state.activeSeason = res.activeSeason;
          state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
          state.seriesTitle = res.title;
          state.availableSeasons = res.seasons || state.availableSeasons;
          state.episodeRanges = res.ranges || [];
          state.activeRangeStart = res.activeRangeStart || 1;
          syncRangeBarIndex();
          if (state.activeCategory === 'series') {
            state.videos = res.episodes;
            var titleEl = document.getElementById('tr-title');
            if (titleEl) titleEl.textContent = 'Серии: ' + res.title;
            renderSeasonBar();
            renderRangeBar();
            renderGrid(true);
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
  state.fromStart = true;
  if (state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv && state.currentVideo && state.cineCtx.videoId === state.currentVideo.id) {
    playNextCineEpisode();
    return;
  }
  var req = state.playReq;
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
          if (req !== state.playReq) return;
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
            syncRangeBarIndex();
            if (state.activeCategory === 'series') {
              state.videos = res.episodes;
              renderRangeBar();
              renderGrid(true);
            }
            playEpisodeAt(nextIdx);
          } else if (!advanceToNextSeason(seed, req)) {
            showToast('Это последняя доступная серия');
            closePlayer(false);
          }
        });
        return;
      }
    }
    if (advanceToNextSeason(seed, req)) return;
    if (state.episodes.length > 1 || (curInfo && curInfo.episode > 0)) {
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
  if (state.sleepAtEnd) {
    state.sleepAtEnd = false;
    showToast('🌙 Таймер сна: серия закончилась');
    closePlayer(false);
    return;
  }
  if (!state.currentIsLive && state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.tv && state.currentVideo && state.cineCtx.videoId === state.currentVideo.id) {
    if (hasNextEpisodeReady()) countdownNext(10);
    else {
      showToast('Это последняя серия');
      closePlayer(false);
    }
    return;
  }
  if (!state.currentIsLive && state.episodes && state.episodes.length > 0 && !(state.cineCtx && state.cineCtx.meta && !state.cineCtx.meta.tv)) {
    var curInfo = parseSeriesInfo(state.currentVideo && state.currentVideo.title);
    if (state.episodes.length > 1 || (curInfo && curInfo.episode > 0)) {
      if (hasNextEpisodeReady()) countdownNext(10);
      else {
        showToast('Это последняя серия');
        closePlayer(false);
      }
      return;
    }
  }
  if (!state.currentIsLive && !(state.cineCtx && state.cineCtx.meta && !state.cineCtx.meta.tv) && state.gridIndex + 1 < state.videos.length) {
    showToast('Следующее видео...');
    playNextVideo();
  } else {
    closePlayer(false);
  }
}
