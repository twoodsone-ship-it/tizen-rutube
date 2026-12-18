var DUBS = [
  ['Red Head Sound', /red\s*head\s*sound|\brhs\b/i], ['TVShows', /tv\s*shows/i],
  ['Flarrow Films', /flarrow/i], ['ColdFilm', /cold\s*film/i], ['RuDub', /ru\s*dub/i],
  ['LostFilm', /lost\s?film|лостфильм/i], ['Кубик в Кубе', /кубик\s*в\s*кубе/i],
  ['NewStudio', /new\s?studio/i], ['HDrezka', /hd\s?rezka|резка/i], ['Jaskier', /jaskier/i],
  ['AlexFilm', /alex\s?film/i], ['Кураж-Бамбей', /кураж.?бамбей/i],
  ['AniLibria', /ani\s?libria|анилибри/i], ['AniDub', /ani\s?dub|анидаб/i],
  ['AniStar', /ani\s?star/i], ['Jam Club', /jam\s*club/i],
  ['Kansai', /kansai/i], ['Crunchyroll', /crunchyroll/i],
  ['Amazing Dubbing', /amazing\s*dubbing/i], ['AniMedia', /ani\s*media/i],
  ['Студийная Банда', /студийная\s*банда/i], ['SHIZA', /shiza/i], ['Dream Cast', /dream\s?cast/i],
  ['Дубляж', /дубл(яж|ир)/i], ['Оригинал / субтитры', /оригинал|original|субтитр|\beng\b/i]
];

function detectDub(v) {
  var t = ((v && v.title) || '') + ' ' + ((v && v.author && v.author.name) || '');
  for (var i = 0; i < DUBS.length; i++) if (DUBS[i][1].test(t)) return DUBS[i][0];
  return 'Озвучка не указана';
}

function movieBase(title) {
  var n = normalizeSeriesBase(String(title || '').split(/[|([/]/)[0]);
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

function openPick(title, items, initIdx) {
  var idx = (initIdx >= 0 && initIdx < items.length) ? initIdx : 0;
  var back = (state.focusZone === 'pickMenu' && state.pick) ? state.pick.back : state.focusZone;
  state.pick = { title: title, items: items, index: idx, back: back, sig: '' };
  state.focusZone = 'pickMenu';
  renderPick(true);
}

function renderPick(forceRebuild) {
  var box = document.getElementById('tr-pick');
  if (!box) {
    box = document.createElement('div');
    box.id = 'tr-pick';
    box.style.cssText = 'position:fixed;top:0;right:0;bottom:0;width:38rem;overflow-y:auto;padding:2rem 1.8rem;background:rgba(9,13,22,.97);border-left:1px solid rgba(148,163,184,.2);box-shadow:-1rem 0 3rem rgba(0,0,0,.6);color:#f8fafc;z-index:1000000;font-size:1.2rem';
    document.getElementById('tr-root').appendChild(box);
  }
  if (!state.pick) return;
  box.style.display = 'block';
  var sig = state.pick.title + '|' + state.pick.items.map(function (it) { return it.label; }).join('\u0001');
  if (!forceRebuild && state.pick.sig === sig && box.children.length === state.pick.items.length + 1) {
    for (var i = 0; i < state.pick.items.length; i++) {
      var itemEl = box.children[i + 1];
      var on = i === state.pick.index;
      itemEl.style.borderLeftColor = on ? '#38bdf8' : 'transparent';
      itemEl.style.background = on ? 'rgba(2,132,199,.35)' : 'rgba(30,41,59,.45)';
      if (itemEl.firstChild) {
        itemEl.firstChild.style.fontWeight = on ? '700' : '500';
        itemEl.firstChild.style.color = on ? '#fff' : '#e2e8f0';
      }
    }
    var activeEl = box.children[state.pick.index + 1];
    if (activeEl) ensureVisible(box, activeEl);
    return;
  }

  state.pick.sig = sig;
  box.innerHTML = '<div style="font-size:1.6rem;font-weight:700;margin-bottom:1.2rem;padding-bottom:.8rem;border-bottom:1px solid rgba(148,163,184,.18)">' + escHtml(state.pick.title) + '</div>' +
    state.pick.items.map(function (it, idx) {
      var onF = idx === state.pick.index;
      return '<div style="padding:.85rem 1rem;margin-bottom:.45rem;border-radius:.6rem;border-left:.3rem solid ' + (onF ? '#38bdf8' : 'transparent') + ';background:' + (onF ? 'rgba(2,132,199,.35)' : 'rgba(30,41,59,.45)') + '">' +
        '<div style="font-weight:' + (onF ? '700' : '500') + ';color:' + (onF ? '#fff' : '#e2e8f0') + '">' + escHtml(it.label) + '</div>' +
        (it.sub ? '<div style="opacity:.7;font-size:.95rem;margin-top:.2rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml(it.sub) + '</div>' : '') + '</div>';
    }).join('');
  var el = box.children[state.pick.index + 1];
  if (el) ensureVisible(box, el);
}

function closePick() {
  var box = document.getElementById('tr-pick');
  if (box) {
    box.style.display = 'none';
    box.innerHTML = '';
  }
  var back = (state.pick && state.pick.back) ? state.pick.back : 'sidebar';
  state.pick = null;
  if (state.focusZone === 'pickMenu') state.focusZone = back;
}

function handlePickKey(code) {
  if (!state.pick || !state.pick.items.length) {
    closePick();
    return;
  }
  var n = state.pick.items.length;
  if (code === KEY.UP || code === KEY.DOWN) {
    state.pick.index = (state.pick.index + (code === KEY.DOWN ? 1 : n - 1)) % n;
    renderPick(false);
  } else if (code === KEY.OK) {
    var it = state.pick.items[state.pick.index];
    closePick();
    it.run();
    if (state.focusZone === 'player') showOsd();
    else if (state.focusZone === 'cine') renderCine();
    else if (state.focusZone === 'sidebar') renderSidebar();
  } else if (code === KEY.BACK || code === KEY.ESC || code === KEY.BS || code === KEY.LEFT) {
    closePick();
    if (state.focusZone === 'player') showOsd();
    else if (state.focusZone === 'cine') renderCine();
    else if (state.focusZone === 'sidebar') renderSidebar();
  }
}

function switchVersion(video) {
  if (!video || !safeId(video.id)) {
    showToast('Некорректный идентификатор видео');
    return;
  }
  var v = document.getElementById('tr-video');
  var pos = v ? Math.floor(v.currentTime || 0) : 0;
  var keepCine = Boolean(state.cineCtx);
  var curId = state.currentVideo ? state.currentVideo.id : '';
  var savedEpisodes = keepCine ? null : (state.episodes || []).slice();
  closePlayer(true);
  if (!keepCine && savedEpisodes) state.episodes = savedEpisodes;
  video._dubOk = true;
  playVideo(video, { cine: keepCine, resumeAt: pos, keepEpisodes: !keepCine, replaceId: curId });
}

function seriesKey(v) {
  if (state.cineCtx && state.cineCtx.meta && state.cineCtx.meta.title && state.currentVideo && state.currentVideo.id === v.id) {
    return movieBase(state.cineCtx.meta.title);
  }
  var i = parseSeriesInfo(v && v.title);
  return i ? movieBase(i.baseTitle) : '';
}

function dubMap() {
  return safeParseObj(readPref('tr_dubmap'));
}

function lockDub(video, dub) {
  var k = seriesKey(video), m = dubMap();
  if (!k || dub === 'Озвучка не указана') return;
  m[k] = dub;
  writePrefTrimmedMap('tr_dubmap', m, 100);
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
      var list = filterKidsVideos((d && d.results) || []);
      list.forEach(function (r) {
        if (seen[r.id] || !isSameContent(cur, r)) return;
        seen[r.id] = true;
        var dub = detectDub(r);
        perDub[dub] = (perDub[dub] || 0) + 1;
        if (perDub[dub] <= 5) found.push({ dub: dub, video: serializeVideo(r) });
      });
    });
    var pref = readPref('tr_dub');
    function rank(x) { return x.dub === pref ? 0 : (x.dub === 'Озвучка не указана' ? 2 : 1); }
    return found.sort(function (a, b) { return rank(a) - rank(b) || a.dub.localeCompare(b.dub); });
  });
}

function keepDub(video, opts) {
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
    playVideo(next, opts);
  });
  return true;
}

function openVoiceMenu() {
  var zone = state.focusZone;
  var cineTop = zone === 'cine' ? getCineTop() : null;
  var cineTitlePage = cineTop && cineTop.type === 'title' ? cineTop : null;
  var vReq = ++state.voiceReq;

  if (cineTitlePage && cineTitlePage.meta && cineTitlePage.meta.tv) {
    var m = cineTitlePage.meta;
    var s = cineTitlePage.activeSeason || 1;
    var eps = cineTitlePage.episodes[s] || [];
    var prog = getCineProg(m.id);
    var firstEpNum = (eps.length && eps[0] && eps[0].episode_number) ? eps[0].episode_number : 1;
    var e = (cineTitlePage.focusArea === 'episodes' && eps[cineTitlePage.epIdx])
      ? eps[cineTitlePage.epIdx].episode_number
      : ((prog && prog.s === s && prog.e) ? prog.e : firstEpNum);
    var epObj = null;
    eps.forEach(function (x) { if (x && x.episode_number === e) epObj = x; });
    var epOpts = {
      continuous: Boolean(cineTitlePage.continuous),
      absEp: (epObj && epObj.absEp) || 0,
      runtime: (epObj && epObj.runtime) ? epObj.runtime * 60 : 0
    };
    showToast('Ищу доступные озвучки для S' + s + '·E' + e + '...');
    searchCineEpisodeHits(m, s, e, epOpts).then(function (hits) {
      if (vReq !== state.voiceReq || state.focusZone !== 'cine' || getCineTop() !== cineTitlePage) return;
      if (!hits.length) {
        showToast('На RuTube озвучек для S' + s + '·E' + e + ' не нашлось');
        return;
      }
      var curPref = (movieBase(m.title) && dubMap()[movieBase(m.title)]) || readPref('tr_dub') || '';
      var items = hits.map(function (r) {
        var dub = detectDub(r);
        var v = serializeVideo(r);
        return {
          label: (curPref && dub === curPref ? '✓ ' : '') + dub,
          sub: ((v.author && v.author.name) || '') + ', ' + formatDuration(v.duration) + ', ' + v.title,
          run: function () {
            writePref('tr_dub', dub);
            var k = movieBase(m.title);
            if (k && dub !== 'Озвучка не указана') {
              var dm = dubMap();
              dm[k] = dub;
              writePrefTrimmedMap('tr_dubmap', dm, 100);
            }
            v._dubOk = true;
            state.cineCtx = {
              meta: m,
              s: s,
              e: e,
              seasons: cineTitlePage.seasons || [],
              epCount: epMax(eps),
              videoId: v.id,
              continuous: epOpts.continuous,
              absEp: epOpts.absEp
            };
            state.episodes = [];
            playVideo(v, { cine: true });
          }
        };
      });
      openPick('🎙 Озвучка S' + s + '·E' + e, items);
    });
    return;
  }

  function current() {
    if (cineTitlePage) return cineTitlePage.filmVideo;
    return zone === 'card' ? state.card && state.card.video : state.currentVideo;
  }
  var cur = current();
  if (!cur) return;
  var list = null;
  if (cineTitlePage) list = cineTitlePage.versions.filter(function (x) { return x.video.id !== cur.id; });
  showToast('Ищу другие озвучки...');
  (list ? Promise.resolve(list) : findVersions(cur)).then(function (found) {
    if (vReq !== state.voiceReq || state.focusZone !== zone || current() !== cur) return;
    var items = [{ label: '✓ Сейчас: ' + detectDub(cur), sub: cur.title, run: function () {} }];
    var tracks = (zone === 'player' && state.hls && state.hls.audioTracks) || [];
    if (tracks.length > 1) tracks.forEach(function (t, i) {
      var trLabel = t.name || t.lang || (i + 1);
      items.push({
        label: (state.hls.audioTrack === i ? '✓ ' : '') + '🔊 Дорожка: ' + trLabel,
        run: function () {
          state.hls.audioTrack = i;
          setAppPref('hlsAudio', String(trLabel));
        }
      });
    });
    found.forEach(function (x) {
      items.push({
        label: x.dub,
        sub: ((x.video.author && x.video.author.name) || '') + ', ' + formatDuration(x.video.duration) + ', ' + x.video.title,
        run: function () {
          lockDub(x.video, x.dub);
          writePref('tr_dub', x.dub);
          x.video._dubOk = true;
          if (cineTitlePage) setTitleFilmVideo(cineTitlePage, x.video);
          else if (zone !== 'card') switchVersion(x.video);
          else openCard(x.video);
        }
      });
    });
    if (items.length === 1) { showToast('Других версий не нашлось'); return; }
    openPick('🎙 Озвучка', items);
  });
}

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
  if (!state.cues || !state.cues.length) return;
  var v = document.getElementById('tr-video'), box = document.getElementById('tr-subs');
  if (!box || !v) return;
  var off = Number(getAppSettings().subOffset || 0);
  var t = v.currentTime + off, lines = [];
  for (var i = 0; i < state.cues.length; i++) {
    if (state.cues[i].a <= t && t < state.cues[i].b) lines.push(state.cues[i].text);
  }
  var txt = lines.join('\n');
  box.firstChild.textContent = txt;
  box.style.display = txt ? 'block' : 'none';
}

function selectCaption(c) {
  var req = state.subReq = (state.subReq || 0) + 1;
  state.cues = [];
  state.subCode = c ? c.code : '';
  var box = document.getElementById('tr-subs');
  if (box) box.style.display = 'none';
  var capUrl = c ? safeUrl(c.file) : '';
  if (!capUrl) return;
  if (!box) {
    box = document.createElement('div');
    box.id = 'tr-subs';
    box.style.cssText = 'position:fixed;left:8%;right:8%;bottom:9rem;text-align:center;z-index:10;pointer-events:none;display:none';
    box.innerHTML = '<span style="white-space:pre-line;font-size:2rem;color:#fff;background:rgba(0,0,0,.65);padding:.2rem .8rem"></span>';
    document.getElementById('tr-player-wrap').appendChild(box);
    document.getElementById('tr-video').addEventListener('timeupdate', paintSub);
  }
  applySubStyles();
  fetchWithTimeout(capUrl, null, 8000).then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.text();
  }).then(function (text) {
    if (req === state.subReq) {
      state.cues = parseSubs(text);
      paintSub();
    }
  }).catch(function () {
    if (req === state.subReq) showToast('Не удалось загрузить субтитры');
  });
}

function captionsOf(data) {
  return ((data && data.captions) || []).filter(function (c) { return c && safeUrl(c.file); });
}

function setupCaptions(data) {
  state.captions = captionsOf(data);
  var pref = readPref('tr_sub');
  selectCaption(state.captions.filter(function (c) { return c.code === pref; })[0] || null);
}

function openSubMenu(focusIdx) {
  if (!state.captions || !state.captions.length) { showToast('У этого видео нет субтитров на Rutube'); return; }
  var activeCode = (state.focusZone === 'card' || state.focusZone === 'cine') ? readPref('tr_sub') : state.subCode;
  var items = [{ label: (activeCode ? '' : '✓ ') + 'Выключены', run: function () {
    writePref('tr_sub', '');
    if (state.focusZone === 'card') renderCard();
    else if (state.focusZone === 'cine') renderCine();
    else selectCaption(null);
  } }];
  state.captions.forEach(function (c) {
    items.push({
      label: (activeCode === c.code ? '✓ ' : '') + (c.langTitle || c.code),
      run: function () {
        writePref('tr_sub', c.code);
        if (state.focusZone === 'card') renderCard();
        else if (state.focusZone === 'cine') renderCine();
        else selectCaption(c);
      }
    });
  });
  var st = getAppSettings();
  var szIdx = items.length;
  items.push({
    label: '🔤 Размер: ' + (SUB_SIZE_LABELS[st.subSize] || 'Средний'),
    run: function () { cycleSubPref('size'); openSubMenu(szIdx); }
  });
  var posIdx = items.length;
  items.push({
    label: '↕ Позиция: ' + (SUB_POS_LABELS[st.subBottom] || 'Стандарт'),
    run: function () { cycleSubPref('pos'); openSubMenu(posIdx); }
  });
  var offIdx = items.length;
  var curOff = Number(st.subOffset || 0);
  items.push({
    label: '⏱ Сдвиг: ' + (curOff > 0 ? '+' : '') + curOff.toFixed(1) + 'с (нажмите для +0.5с)',
    run: function () { cycleSubPref('offset'); openSubMenu(offIdx); }
  });
  openPick('💬 Субтитры', items, focusIdx);
}
