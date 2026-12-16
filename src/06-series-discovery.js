var SEASON_WORD_RE = /(?:^|[^а-яёa-z0-9])(?:(\d+)[\s\-–—]*(?:й|ой|ый)?[\s\-–—]*(?:сезон[а]?|season)|(?:сезон[а]?|season)[\s\-–—]*(\d+))(?=$|[^а-яёa-z0-9])/i;
var SEASON_WORD_GLOBAL_RE = /(?:^|[^а-яёa-z0-9])(?:(\d+)[\s\-–—]*(?:й|ой|ый)?[\s\-–—]*(?:сезон[а]?|season)|(?:сезон[а]?|season)[\s\-–—]*(\d+))(?=$|[^а-яёa-z0-9])/ig;
var EP_WORD_RE = /(?:^|[^а-яёa-z0-9])(?:(\d+)[\s\-–—]*(?:я|ая|ый|й)?[\s\-–—]*(?:серия|выпуск|эпизод)|(?:серия|выпуск|эпизод|ep\.?)[\s\-–—]*(\d+))(?=$|[^а-яёa-z0-9])/i;
var EP_RANGE_RE = /(?:\b\d+\s*[-–—]\s*\d+\s*(?:сери|выпуск|эпизод)|(?:серия|серии|выпуск|выпуски|эпизод|эпизоды)\s*\d+\s*[-–—]\s*\d+)/i;
var NOISE_TITLE_RE = /(?:^|[^а-яёa-z0-9])(?:реакция|реакции|обзор|обзоры|пересказ|разбор|мнение|трейлер|трейлеры|тизер|тизеры|опенинг|эндинг|песня|ost|amv|opening|ending|compilation|reaction|смешные\s+моменты|лучшие\s+моменты|моменты\s+из|нарезка|подборка|все\s+серии|1\s*час|эдит|edit|shorts|клип|приколы|теория|сравнение|объяснение|гайд|топ\s+\d+)(?=$|[^а-яёa-z0-9])/i;

function stripSeriesPrefix(str) {
  return String(str || '')
    .replace(/^(?:анимационный\s+сериал|аниме[-\s]+сериал|аниме|мультсериал|сериал)\s+/i, '')
    .trim();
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

function isNoiseSeriesTitle(title) {
  return NOISE_TITLE_RE.test(String(title || ''));
}

function extractTitleSegments(rawStr) {
  var parts = String(rawStr || '').split(/[/|]+/);
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var p = stripSeriesPrefix(cleanSeriesBase(parts[i]));
    var norm = normalizeSeriesBase(p);
    if (norm && out.indexOf(norm) === -1) out.push(norm);
    var noBrackets = stripSeriesPrefix(cleanSeriesBase(p.replace(/\s*[[(][^\]()]*[\])]\s*/g, ' ')));
    var normNB = normalizeSeriesBase(noBrackets);
    if (normNB && out.indexOf(normNB) === -1) out.push(normNB);
  }
  return out;
}

function parseSeriesInfo(title) {
  if (!title) return null;
  var s = String(title).trim();
  if (EP_RANGE_RE.test(s)) return null;

  var prefixRe = /^\s*(?:сезон[\s\-–—]*(\d+)[\s,.\-|/]*)?(\d+)[\s\-–—]*(?:я|ая|ый|й)?[\s\-–—]*(?:серия|выпуск|эпизод|ep\.?)\s*[|:\-–—]+(.+)$/i;
  var pm = s.match(prefixRe);
  if (pm) {
    var pSeason = pm[1] ? parseInt(pm[1], 10) : 1;
    var pEp = parseInt(pm[2], 10);
    var tail = String(pm[3] || '').split(/[|/[(]/)[0];
    var pBase = stripSeriesPrefix(cleanSeriesBase(tail));
    var pNorm = normalizeSeriesBase(pBase);
    var pFull = normalizeSeriesBase(stripSeriesPrefix(String(pm[3] || '')));
    if (pEp > 0 && pNorm.length >= 2) {
      return {
        isSeries: true,
        baseTitle: pBase,
        normBase: pNorm,
        fullCleanNorm: pFull || pNorm,
        segments: extractTitleSegments(pm[3]),
        season: pSeason,
        hasSeason: Boolean(pm[1]),
        episode: pEp
      };
    }
  }

  var sm = s.match(SEASON_WORD_RE);
  var sForEp = sm
    ? (s.slice(0, sm.index) + new Array(sm[0].length + 1).join(' ') + s.slice(sm.index + sm[0].length))
    : s;
  var em = sForEp.match(EP_WORD_RE);
  var sxm = !em ? (s.match(/\b[Ss](\d{1,2})\s*[Ee](\d{1,4})\b/) || s.match(/\b(\d{1,2})\s*[xх](\d{1,4})\b/i)) : null;
  if (!em && !sxm) return null;

  var epNum = em ? parseInt(em[1] || em[2], 10) : parseInt(sxm[2], 10);
  if (!epNum || epNum <= 0) return null;

  var hasSeason = Boolean(sm || sxm);
  var seasonNum = sm ? parseInt(sm[1] || sm[2], 10) : (sxm ? parseInt(sxm[1], 10) : 1);
  var cutIdx = em ? em.index : sxm.index;
  if (sm && sm.index < cutIdx) cutIdx = sm.index;

  var base = stripSeriesPrefix(cleanSeriesBase(s.slice(0, cutIdx)));
  var norm = normalizeSeriesBase(base);
  if (norm.length < 2) return null;

  var spans = [];
  if (sm) spans.push([sm.index, sm.index + sm[0].length]);
  if (em) spans.push([em.index, em.index + em[0].length]);
  else if (sxm) spans.push([sxm.index, sxm.index + sxm[0].length]);
  spans.sort(function (a, b) { return b[0] - a[0]; });
  var strippedFull = s;
  for (var si = 0; si < spans.length; si++) {
    strippedFull = strippedFull.slice(0, spans[si][0]) + ' ' + strippedFull.slice(spans[si][1]);
  }
  var fullCleanNorm = normalizeSeriesBase(stripSeriesPrefix(strippedFull)) || norm;

  return {
    isSeries: true,
    baseTitle: base,
    normBase: norm,
    fullCleanNorm: fullCleanNorm,
    segments: extractTitleSegments(strippedFull),
    season: seasonNum,
    hasSeason: hasSeason,
    episode: epNum
  };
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
  var sm = s.match(SEASON_WORD_RE);
  var plSeason = sm ? parseInt(sm[1] || sm[2], 10) : null;
  var isAll = /все\s*серии/i.test(s);
  var clean = s
    .replace(SEASON_WORD_GLOBAL_RE, ' ')
    .replace(/все\s*серии/ig, ' ')
    .replace(/\([^)]*\)/g, ' ');
  return {
    normBase: normalizeSeriesBase(cleanSeriesBase(clean)),
    season: plSeason,
    isAll: isAll
  };
}

function runLimited(urls, limit, fn) {
  if (!urls || !urls.length) return Promise.resolve([]);
  var results = new Array(urls.length);
  var nextIdx = 0;
  var workers = Math.min(limit || 4, urls.length);
  function worker() {
    if (nextIdx >= urls.length) return Promise.resolve();
    var myIdx = nextIdx++;
    return fn(urls[myIdx]).then(function (res) {
      results[myIdx] = res;
      return worker();
    }).catch(function () {
      results[myIdx] = null;
      return worker();
    });
  }
  var pool = [];
  for (var w = 0; w < workers; w++) pool.push(worker());
  return Promise.all(pool).then(function () { return results; });
}

function fetchAuthorPlaylistsCached(authorId) {
  var aid = safeNumId(authorId);
  if (!aid) return Promise.resolve([]);
  if (state.authorPlaylistsCache[aid]) {
    return Promise.resolve(state.authorPlaylistsCache[aid]);
  }
  var urls = [1, 2, 3, 4].map(function (pg) {
    return 'https://rutube.ru/api/playlist/user/' + aid + '/?page=' + pg + '&limit=20';
  });
  return runLimited(urls, 4, safeFetchJson).then(function (arr) {
    var list = [];
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && arr[i].results && arr[i].results.length) {
        for (var j = 0; j < arr[i].results.length; j++) {
          list.push(arr[i].results[j]);
        }
      }
    }
    cacheSet(state.authorPlaylistsCache, aid, list, 40);
    return list;
  }).catch(function () {
    return [];
  });
}

function buildSeasonView(cached, targetSeason, viewStart, viewEndLimit, seedVideo, strictBlock) {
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
    for (var i = 0; i < epNums.length; i++) {
      var epItem = itemsByEp[epNums[i]];
      if (!strictBlock || epNums[i] >= viewStart) filtered.push(epItem);
    }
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
    if (!filtered.length && !strictBlock && viewStart <= 1) {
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
  var strictBlock = Boolean(requestedStartEp && requestedStartEp > 1);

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
    return cb(buildSeasonView(cached, targetSeason, strictBlock ? winStart : bStart, maxEnd, (!requestedStartEp && targetSeason === videoSeason) ? video : null, strictBlock));
  }

  var urls = [];
  var needSeasonScan = !cached || !cached.seasonsChecked;
  var needOverview = !existingSData || !existingSData.overviewFetched;

  var safeTvId = safeNumId(tvShowId);
  if (needSeasonScan) {
    if (safeTvId) {
      urls.push('https://rutube.ru/api/metainfo/tv/' + safeTvId + '/season/');
    }
    if (info && info.baseTitle) {
      urls.push('https://rutube.ru/api/search/video/?query=' + encodeURIComponent(info.baseTitle + ' сезон 1 серия') + '&page=1&limit=100');
    }
  }

  if (needOverview) {
    if (safeTvId) {
      var tvUrl = 'https://rutube.ru/api/metainfo/tv/' + safeTvId + '/video/?show_hidden_videos=False&page=1&limit=100';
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
        var safeList = filterKidsVideos(res.results);
        for (var j = 0; j < safeList.length; j++) {
          candidates.push(safeList[j]);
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

  runLimited(urls, 4, safeFetchJson).then(function (responses) {
    var anyOk = responses.some(function (x) { return x !== null; });
    if (!anyOk && urls.length > 0) {
      cb({
        episodes: (!requestedSeason && !requestedStartEp) ? [video] : [],
        epIndex: 0,
        seasons: cached ? cached.seasons.slice() : [targetSeason],
        activeSeason: targetSeason,
        baseTitle: meta.baseTitle,
        title: meta.baseTitle,
        seriesKey: meta.seriesKey,
        ranges: [],
        activeRangeStart: 1,
        maxDiscoveredEp: 0,
        reachedEnd: false
      });
      return;
    }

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
    cacheSet(state.seriesCache, meta.seriesKey, cached, 30);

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
      var foundInWin = 0;
      for (var we = winStart; we <= winEnd; we++) {
        if (sData.itemsByEp[we]) foundInWin++;
      }
      if (strictBlock && foundInWin === 0 && sData.maxEpSeen < winStart) {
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
      cb(buildSeasonView(cached, targetSeason, strictBlock ? winStart : bSt, bMaxEnd, (!requestedStartEp && targetSeason === videoSeason) ? video : null, strictBlock));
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
        var gapUrls = remGaps.map(function (epM) {
          return 'https://rutube.ru/api/search/video/?query=' + encodeURIComponent(gapPrefix + epM + ' серия') + '&page=1&limit=25';
        });
        runLimited(gapUrls, 4, safeFetchJson).then(function (gapRes) {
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
        var safePlId = matchedPl ? safeNumId(matchedPl.id) : '';
        if (!safePlId) {
          runGapSearch();
          return;
        }
        var totalPages = Math.min(16, Math.ceil(matchedPl.videos_count / 20));
        var plUrls = [];
        for (var pp = 1; pp <= totalPages; pp++) {
          plUrls.push('https://rutube.ru/api/playlist/custom/' + safePlId + '/videos/?page=' + pp + '&limit=20');
        }
        runLimited(plUrls, 4, safeFetchJson).then(function (plRes) {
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
      reachedEnd: false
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

function syncRangeBarIndex() {
  state.rangeBarIndex = 0;
  for (var ri = 0; ri < state.episodeRanges.length; ri++) {
    if (state.episodeRanges[ri].start === state.activeRangeStart) {
      state.rangeBarIndex = ri;
      break;
    }
  }
}

function switchRange(rangeStart) {
  var st = parseInt(rangeStart, 10);
  if (!st || st <= 0) return;
  var seed = state.currentVideo || (state.episodes && state.episodes[0]) || (state.videos && state.videos[0]);
  if (!seed) return;
  var targetSeason = state.activeSeason || 1;
  var sReq = ++state.seriesReq;
  showToast('Загрузка серий с ' + st + '...');
  setStatus('Загрузка серий с ' + st + '...');
  discoverSeries(seed, null, targetSeason, st, function (res) {
    if (sReq !== state.seriesReq) return;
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
    syncRangeBarIndex();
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
    renderGrid(true);
    renderInfoBar();
  });
}

function expandSeriesNextChunk(inDrawer) {
  if (state.loadingMoreSeries || state.drawerCineMode) return;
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

  var sReq = ++state.seriesReq;
  state.loadingMoreSeries = true;
  discoverSeries(seed, null, targetSeason, nextStart, function (res) {
    state.loadingMoreSeries = false;
    if (sReq !== state.seriesReq) return;
    if (!res.episodes || !res.episodes.length) return;
    if (inDrawer) {
      if (state.focusZone === 'epDrawer' && (state.drawerSeason || state.activeSeason || 1) === targetSeason) {
        state.drawerEpisodes = res.episodes;
        state.epDrawerIndex = 0;
        renderEpDrawer(true);
      }
    } else if (state.activeCategory === 'series' && (state.activeSeason || 1) === targetSeason) {
      state.videos = res.episodes;
      state.episodes = res.episodes;
      state.episodeRanges = res.ranges || state.episodeRanges;
      state.activeRangeStart = res.activeRangeStart || state.activeRangeStart;
      syncRangeBarIndex();
      state.gridIndex = 0;
      setStatus('Серий: ' + res.episodes.length + (res.maxDiscoveredEp ? (' (из ~' + res.maxDiscoveredEp + ')') : '') + ' • Без рекламы');
      renderRangeBar();
      renderGrid(true);
    }
  });
}

function switchSeason(targetSeason, inDrawer) {
  var sNum = parseInt(targetSeason, 10);
  if (!sNum || sNum <= 0) return;

  if (inDrawer && state.drawerCineMode && state.cineCtx && state.cineCtx.meta) {
    var topPage = getCineTop();
    if (!topPage || topPage.type !== 'title' || topPage.meta.id !== state.cineCtx.meta.id) return;
    state.drawerSeason = sNum;
    state.drawerLoading = true;
    state.drawerEpisodes = [];
    state.epDrawerIndex = 0;
    renderEpDrawer(true);
    var tId = safeNumId(topPage.meta.id);
    var sStr = safeNumId(sNum);
    if (!tId || !sStr) return;
    var sReqC = ++state.seriesReq;
    var cachedEps = topPage.episodes[sNum];
    var pEps = (cachedEps && cachedEps.length)
      ? Promise.resolve(cachedEps)
      : tmdbGet('/tv/' + tId + '/season/' + sStr).then(function (d) {
          var arr = (d && Array.isArray(d.episodes)) ? d.episodes : [];
          topPage.epsRaw = topPage.epsRaw || {};
          topPage.epsRaw[sNum] = arr;
          topPage.episodes[sNum] = arr;
          if (topPage.scanned) applyAvail(topPage);
          return topPage.episodes[sNum] || arr;
        });
    pEps.then(function (list) {
      if (sReqC !== state.seriesReq || state.focusZone !== 'epDrawer' || state.drawerSeason !== sNum) return;
      state.drawerLoading = false;
      state.drawerEpisodes = (list || []).slice();
      state.epDrawerIndex = 0;
      if (state.cineCtx && state.cineCtx.s === sNum) {
        for (var i = 0; i < state.drawerEpisodes.length; i++) {
          if (state.drawerEpisodes[i].episode_number === state.cineCtx.e) {
            state.epDrawerIndex = i;
            break;
          }
        }
      }
      renderEpDrawer(true);
    });
    return;
  }

  var seed = state.currentVideo || (state.episodes && state.episodes[0]) || (state.videos && state.videos[0]);
  if (!seed) return;
  var sReq = ++state.seriesReq;

  if (inDrawer) {
    state.drawerSeason = sNum;
    state.drawerLoading = true;
    state.drawerEpisodes = [];
    state.epDrawerIndex = 0;
    renderEpDrawer(true);
    discoverSeries(seed, null, sNum, 1, function (res) {
      state.drawerLoading = false;
      if (sReq !== state.seriesReq || state.focusZone !== 'epDrawer' || state.drawerSeason !== sNum) return;
      if (res.episodes && res.episodes.length > 0) {
        state.drawerEpisodes = res.episodes;
        state.availableSeasons = res.seasons.length ? res.seasons : state.availableSeasons;
        state.epDrawerIndex = 0;
        if (state.currentVideo) {
          for (var i = 0; i < res.episodes.length; i++) {
            if (res.episodes[i].id === state.currentVideo.id) { state.epDrawerIndex = i; break; }
          }
        }
        renderEpDrawer(true);
      } else {
        showToast(sNum + ' сезон не найден');
        renderEpDrawer(true);
      }
    });
    return;
  }

  showToast('Загрузка ' + sNum + ' сезона...');
  setStatus('Загрузка ' + sNum + ' сезона...');
  discoverSeries(seed, null, sNum, 1, function (res) {
    if (sReq !== state.seriesReq) return;
    if (!res.episodes || !res.episodes.length) {
      showToast(sNum + ' сезон не найден');
      return;
    }
    state.activeCategory = 'series';
    state.seriesTitle = res.title;
    state.availableSeasons = res.seasons;
    state.activeSeason = res.activeSeason;
    state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
    state.episodeRanges = res.ranges || [];
    state.activeRangeStart = res.activeRangeStart || 1;
    syncRangeBarIndex();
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
    renderGrid(true);
    renderInfoBar();
  });
}

function openSeriesInGrid(video) {
  if (!video) return;
  var sReq = ++state.seriesReq;
  showToast('Поиск серий и сезонов...');
  setStatus('Поиск серий и сезонов...');
  discoverSeries(video, null, null, null, function (res) {
    if (sReq !== state.seriesReq) return;
    var eps = res.episodes || [];
    if (eps.length <= 1 && (!res.seasons || res.seasons.length <= 1)) {
      setStatus('Видео: ' + state.videos.length + ' • Без рекламы');
      showToast('Серии для этого видео не найдены');
      return;
    }
    hideCine();
    state.activeCategory = 'series';
    state.seriesTitle = res.title;
    state.availableSeasons = res.seasons || [];
    state.activeSeason = res.activeSeason || 1;
    state.seasonBarIndex = Math.max(0, state.availableSeasons.indexOf(state.activeSeason));
    state.episodeRanges = res.ranges || [];
    state.activeRangeStart = res.activeRangeStart || 1;
    syncRangeBarIndex();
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
    renderGrid(true);
    renderInfoBar();
  });
}

function openAuthorChannel(video) {
  if (!video || !video.author || !video.author.id) {
    showToast('У этого видео нет канала автора');
    return;
  }
  state.sleepAtEnd = false;
  if (state.focusZone === 'player' || state.focusZone === 'epDrawer' || state.focusZone === 'countdown') closePlayer(true);
  state.channelId = video.author.id;
  state.channelName = video.author.name || 'Автор';
  state.focusZone = 'grid';
  loadCategory('channel', 1, true);
}
