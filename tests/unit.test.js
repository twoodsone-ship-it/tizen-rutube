'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const MIN_BUNDLE = fs.readFileSync(path.join(ROOT, 'dist', 'userScript.js'), 'utf8');
const DEV_BUNDLE = fs.readFileSync(path.join(ROOT, 'dist', 'userScript.dev.js'), 'utf8');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

function makeEnv(t, opts) {
  const options = opts || {};
  const fetchCalls = [];
  const logs = [];
  const errors = [];
  let playCalls = 0;
  let pauseCalls = 0;
  let exitCalled = 0;

  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', {
    url: 'https://rutube.ru/robots.txt',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  t.after(function () {
    dom.window.close();
  });

  const { window } = dom;
  if (options.storage) {
    Object.keys(options.storage).forEach(function (k) {
      window.localStorage.setItem(k, options.storage[k]);
    });
  }

  window.addEventListener('error', function (ev) {
    errors.push(ev.error ? ev.error.message : ev.message);
  });
  window.addEventListener('unhandledrejection', function (ev) {
    errors.push(ev.reason ? String(ev.reason) : 'unhandledrejection');
  });

  window.fetch = function (url, fetchOpts) {
    const u = String(url);
    fetchCalls.push({ url: u, opts: fetchOpts || {} });
    if (options.fetchHandler) {
      return options.fetchHandler(u, fetchOpts);
    }
    const body = { results: [], has_next: false };
    return Promise.resolve({
      ok: true,
      status: 200,
      json: function () { return Promise.resolve(body); },
      text: function () { return Promise.resolve(''); }
    });
  };

  window.tizen = {
    tvinputdevice: {
      registerKey: function () {},
      getSupportedKeys: function () { return []; }
    },
    application: {
      getCurrentApplication: function () {
        return { exit: function () { exitCalled++; } };
      }
    }
  };

  window.Hls = class MockHls {
    static isSupported() { return true; }
    static get Events() {
      return { MANIFEST_PARSED: 'hlsManifestParsed', ERROR: 'hlsError' };
    }
    static get ErrorTypes() {
      return { NETWORK_ERROR: 'networkError', MEDIA_ERROR: 'mediaError' };
    }
    constructor() {
      this.handlers = {};
      this.audioTracks = [];
      this.levels = [];
    }
    on(ev, fn) { this.handlers[ev] = fn; }
    loadSource(u) { logs.push('hls.loadSource:' + u); }
    attachMedia() {}
    destroy() { logs.push('hls.destroy'); }
    startLoad() {}
    recoverMediaError() {}
  };

  window.HTMLMediaElement.prototype.play = function () {
    playCalls++;
    return Promise.resolve();
  };
  window.HTMLMediaElement.prototype.pause = function () {
    pauseCalls++;
  };
  window.HTMLMediaElement.prototype.load = function () {};

  let codeToRun = options.useMin ? MIN_BUNDLE : DEV_BUNDLE;
  if (!options.useMin) {
    const exportNames = [
      'state', 'KEY', 'HLS_CDN_URL', 'HLS_SRI', 'getVisibleCategories', 'getVisibleCineTabs',
      'parseSeriesInfo', 'matchesMeta', 'parseSubs', 'sha256Hex', 'hashPin', 'verifyKidsPin',
      'safeUrl', 'safeId', 'safeNumId', 'safeTmdbPath', 'isKidsBlocked', 'filterKidsVideos',
      'isNoiseSeriesTitle', 'extractTitleVariants', 'applyAvail', 'matchEpisodeCandidate',
      'searchCineEpisodeHits', 'playCineEpisode', 'advanceCineSeason', 'openTitle', 'renderTitleBody',
      'runCineSearch', 'handleCineSearchKey', 'handleTitleKey', 'autoDetectSkip', 'autoSkip', 'skipKey', 'hideOpPrompt', 'onVideoTimeUpdate',
      'getAppSettings', 'setAppPref', 'loadStorage', 'isSeriesFavorite', 'toggleFavorite',
      'syncSeriesProgressInFavorites', 'exportAllSettingsJson', 'clearAppCaches',
      'ensureHomeShelves', 'openCine', 'initCineState', 'renderCine', 'renderGrid',
      'loadCategory', 'switchVersion', 'playVideo', 'openPlayer', 'closePlayer',
      'onVideoEnded', 'countdownNext', 'handleCountdownKey', 'handleBrowseKey',
      'dispatchKey', 'openSettingsMenu', 'setSavedPosition', 'getSavedPosition'
    ];
    const bridge = '\nwindow.__TR__ = {' + exportNames.map(function (n) {
      return n + ': typeof ' + n + ' !== "undefined" ? ' + n + ' : undefined';
    }).join(',') + '};\n';
    const tailIdx = codeToRun.lastIndexOf('})();');
    codeToRun = codeToRun.slice(0, tailIdx) + bridge + codeToRun.slice(tailIdx);
  }

  window.eval(codeToRun);

  return {
    dom: dom,
    window: window,
    tr: window.__TR__,
    fetchCalls: fetchCalls,
    logs: logs,
    errors: errors,
    getPlayCalls: function () { return playCalls; },
    getPauseCalls: function () { return pauseCalls; },
    getExitCalled: function () { return exitCalled; },
    sendKey: function (keyCode, repeat, type) {
      const ev = new window.KeyboardEvent(type || 'keydown', {
        keyCode: keyCode,
        which: keyCode,
        repeat: Boolean(repeat),
        bubbles: true,
        cancelable: true
      });
      Object.defineProperty(ev, 'keyCode', { get: function () { return keyCode; } });
      Object.defineProperty(ev, 'which', { get: function () { return keyCode; } });
      Object.defineProperty(ev, 'repeat', { get: function () { return Boolean(repeat); } });
      window.document.dispatchEvent(ev);
    }
  };
}

function tick(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms || 20); });
}

test('package.json contains digits 0-9 in keys and v3.5.1', function () {
  assert.equal(PKG.version, '3.5.1');
  for (let d = 0; d <= 9; d++) {
    assert.ok(PKG.keys.includes(String(d)), 'Missing digit key ' + d);
  }
  assert.ok(MIN_BUNDLE.includes('e4921397c601ba9c4cbc34e70e4e9d76'), 'Default TMDB_KEY must be present');
});

test('minified dist/userScript.js boots cleanly in JSDOM and handles cinema + exit', async function (t) {
  const env = makeEnv(t, { useMin: true });
  await tick(40);
  assert.equal(env.errors.length, 0);
  const tmdbCalls = env.fetchCalls.filter(function (c) { return c.url.includes('themoviedb.org'); });
  assert.ok(tmdbCalls.length > 0, 'Default TMDB_KEY opens Cinema shelves');
  const cine = env.window.document.getElementById('tr-cine');
  assert.ok(cine && cine.style.display === 'flex');

  env.sendKey(10182);
  assert.equal(env.getExitCalled(), 1);
});

test('startScreen=rutube makes zero TMDB requests at startup', async function (t) {
  const env = makeEnv(t, {
    storage: {
      tr_settings: JSON.stringify({ startScreen: 'rutube', tmdbKey: 'abc123456' })
    }
  });
  await tick(30);
  const tmdbCalls = env.fetchCalls.filter(function (c) { return c.url.includes('themoviedb.org'); });
  assert.equal(tmdbCalls.length, 0);
  assert.equal(env.errors.length, 0);
});

test('parseSeriesInfo, matchesMeta, parseSubs and sha256Hex accuracy', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;

  const s1 = tr.parseSeriesInfo('Магическая битва 2 сезон 14 серия (AniLibria)');
  assert.equal(s1.isSeries, true);
  assert.equal(s1.season, 2);
  assert.equal(s1.episode, 14);
  assert.equal(s1.normBase, 'магическая битва');

  const s2 = tr.parseSeriesInfo('1 серия | Провожающая в последний путь Фрирен | Дубляж');
  assert.equal(s2.episode, 1);
  assert.equal(s2.normBase, 'провожающая в последний путь фрирен');

  assert.equal(tr.parseSeriesInfo('Обычный обзор фильма'), null);

  assert.equal(tr.matchesMeta({ title: 'Матрица 1999 HD', duration: 8160 }, { title: 'Матрица', orig: 'The Matrix', year: '1999', tv: false }, 8160), true);
  assert.equal(tr.matchesMeta({ title: 'Матрица 2 2003', duration: 8160 }, { title: 'Матрица', orig: 'The Matrix', year: '1999', tv: false }, 8160), false);

  const cues = tr.parseSubs('1\n00:00:01,500 --> 00:00:04,000\n<i>Привет</i>\nМир');
  assert.equal(cues.length, 1);
  assert.equal(cues[0].a, 1.5);
  assert.equal(cues[0].b, 4);
  assert.equal(cues[0].text, 'Привет\nМир');

  for (const sample of ['tr:salt1:1234', 'Привет мир 2026!', '']) {
    const expected = crypto.createHash('sha256').update(sample, 'utf8').digest('hex');
    assert.equal(tr.sha256Hex(sample), expected);
  }
});

test('non-series video in favorites does not crash renderGrid / isSeriesFavorite / toggleFavorite', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;
  const nonSeries = { id: 'vid_1', title: 'Просто обзор техники без номера', duration: 300, author: { id: 1, name: 'Tech' } };
  const seriesEp = { id: 'vid_2', title: 'Наруто 1 сезон 5 серия', duration: 1400, author: { id: 2, name: 'Ani' } };

  assert.equal(tr.toggleFavorite(nonSeries), true);
  assert.doesNotThrow(function () {
    assert.equal(tr.isSeriesFavorite(seriesEp), false);
    tr.syncSeriesProgressInFavorites(seriesEp);
    tr.state.videos = [seriesEp, nonSeries];
    tr.state.activeCategory = 'top';
    tr.renderGrid(true);
    assert.equal(tr.toggleFavorite(seriesEp), true);
    assert.equal(tr.toggleFavorite(seriesEp), false);
  });
  assert.equal(env.errors.length, 0);
});

test('Cinema browse tab is not soft-locked after clearAppCaches and Back works', async function (t) {
  const env = makeEnv(t, {
    storage: {
      tr_settings: JSON.stringify({ startScreen: 'cinema', tmdbKey: 'dummykey' })
    }
  });
  const tr = env.tr;
  tr.openCine('movies');
  await tick(20);
  assert.ok(tr.state.cine.browse.movies);

  tr.clearAppCaches(true, true);
  assert.ok(tr.state.cine.browse.movies, 'browse tab must re-initialize');

  delete tr.state.cine.browse.movies;
  tr.state.cine.focusRow = 'content';
  tr.handleBrowseKey(tr.KEY.BACK, 'movies');
  assert.equal(tr.state.cine.focusRow, 'tabs');
});

test('long OK hold + key repeat opens menu without activating first menu item', async function (t) {
  const env = makeEnv(t, {
    storage: {
      tr_settings: JSON.stringify({ startScreen: 'rutube' })
    }
  });
  await tick(30);
  const tr = env.tr;
  tr.state.focusZone = 'grid';
  tr.state.gridIndex = 0;
  tr.state.videos = [{ id: 'v100', title: 'Тестовое видео', duration: 200 }];
  tr.renderGrid(true);

  env.sendKey(13, false, 'keydown');
  await tick(600);
  assert.equal(tr.state.focusZone, 'pickMenu', 'Hold timer must open pickMenu');

  env.sendKey(13, true, 'keydown');
  env.sendKey(13, true, 'keydown');
  assert.equal(tr.state.focusZone, 'pickMenu', 'Repeat OK must not trigger first item');
  env.sendKey(13, false, 'keyup');
  assert.equal(tr.state.focusZone, 'pickMenu', 'Keyup after hold must not play');
});

test('Kids mode: PIN hashing, migration, brute-force lockout, export protection and category isolation', function (t) {
  const env = makeEnv(t, {
    storage: {
      tr_settings: JSON.stringify({ kidsMode: true, kidsPin: '4321', tmdbKey: 'secret_tmdb' })
    }
  });
  const tr = env.tr;

  const s = tr.getAppSettings();
  assert.equal(s.kidsPin, undefined);
  assert.match(s.kidsPinHash, /^[0-9a-f]{64}$/);
  assert.ok(s.kidsPinSalt.length > 0);

  const catIds = tr.getVisibleCategories().map(function (c) { return c.id; });
  assert.ok(!catIds.includes('top') && !catIds.includes('search'));
  assert.ok(catIds.includes('kids') && catIds.includes('cartoons'));
  const tabIds = Array.from(tr.getVisibleCineTabs()).map(function (tb) { return tb.id; });
  assert.deepEqual(tabIds, ['home', 'cartoons', 'mylist', 'settings', 'exit_rutube']);

  const exp = JSON.parse(tr.exportAllSettingsJson());
  const expSettings = JSON.parse(exp.data.tr_settings);
  assert.equal(expSettings.kidsPinHash, undefined);
  assert.equal(expSettings.kidsMode, undefined);
  assert.equal(expSettings.tmdbKey, undefined);

  tr.openSettingsMenu();
  const expItem = tr.state.pick.items.find(function (x) { return x.label.includes('Экспорт данных'); });
  expItem.run();
  assert.equal(tr.state.focusZone, 'pinModal', 'Export in kids mode must ask PIN');

  for (let i = 0; i < 5; i++) {
    assert.equal(tr.verifyKidsPin('0000'), false);
  }
  assert.ok(tr.getAppSettings().pinLockUntil > Date.now());
  assert.equal(tr.verifyKidsPin('4321'), false, 'Correct PIN blocked during cooldown');

  tr.setAppPref('pinLockUntil', 0);
  assert.equal(tr.verifyKidsPin('4321'), true);
});

test('security validators: safeUrl, safeId, safeTmdbPath and HLS_SRI format', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;

  assert.match(tr.HLS_SRI, /^sha384-[A-Za-z0-9+/=]{64}$/);
  assert.equal(tr.safeUrl('http://rutube.ru/a.m3u8'), '');
  assert.equal(tr.safeUrl('https://localhost:8080/a.m3u8'), '');
  assert.equal(tr.safeUrl('https://127.0.0.1/a.m3u8'), '');
  assert.equal(tr.safeUrl('https://192.168.1.10/a.m3u8'), '');
  assert.equal(tr.safeUrl('javascript:alert(1)'), '');
  assert.equal(tr.safeUrl('https://rutube.ru/api/video/1/'), 'https://rutube.ru/api/video/1/');

  assert.equal(tr.safeId('__proto__'), '');
  assert.equal(tr.safeId('constructor'), '');
  assert.equal(tr.safeId('prototype'), '');
  assert.equal(tr.safeId('abc_123-xyz'), 'abc_123-xyz');

  assert.equal(tr.safeTmdbPath('/abc123.jpg'), '/abc123.jpg');
  assert.equal(tr.safeTmdbPath('/../etc/passwd'), '');
  assert.equal(tr.safeTmdbPath('/abc.jpg?x=1'), '');
});

test('Cinema movie (tv=false) does not trigger next-episode countdown on ended', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;
  tr.state.cineCtx = { meta: { id: 10, tv: false, title: 'Фильм' }, s: 0, e: 0, seasons: [], epCount: 0, videoId: 'm1' };
  tr.state.currentVideo = { id: 'm1', title: 'Фильм' };
  tr.state.currentIsLive = false;
  tr.state.focusZone = 'player';

  tr.onVideoEnded();
  assert.equal(tr.state.cd, null);
  assert.notEqual(tr.state.focusZone, 'countdown');
});

test('Pause key on countdown at ended video does not call v.play()', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;
  const v = env.window.document.getElementById('tr-video');
  Object.defineProperty(v, 'ended', { get: function () { return true; } });
  Object.defineProperty(v, 'paused', { get: function () { return true; } });
  tr.state.currentVideo = { id: 'ep1', title: 'Сериал 1 серия' };
  tr.state.episodes = [{ id: 'ep1', title: 'Сериал 1 серия' }, { id: 'ep2', title: 'Сериал 2 серия' }];
  tr.state.currentEpIndex = 0;

  tr.countdownNext(10);
  assert.equal(tr.state.focusZone, 'countdown');
  const beforePlay = env.getPlayCalls();
  tr.handleCountdownKey(tr.KEY.PAUSE);
  assert.equal(env.getPlayCalls(), beforePlay, 'Pause on ended countdown must not restart playback');
  assert.equal(tr.state.cd, null);
});

test('switchVersion preserves position at 8s and in short clips via resumeAt', async function (t) {
  let requestedUrl = '';
  const env = makeEnv(t, {
    fetchHandler: function (url) {
      requestedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: function () {
          return Promise.resolve({ video_balancer: { m3u8: 'https://rutube.ru/stream.m3u8' } });
        },
        text: function () { return Promise.resolve(''); }
      });
    }
  });
  const tr = env.tr;
  const v = env.window.document.getElementById('tr-video');
  Object.defineProperty(v, 'currentTime', { value: 8, writable: true });
  Object.defineProperty(v, 'duration', { value: 90, writable: true });
  tr.state.currentVideo = { id: 'v1', title: 'Шоу 1 серия' };
  tr.state.episodes = [{ id: 'v1', title: 'Шоу 1 серия' }, { id: 'v2', title: 'Шоу 2 серия' }];

  tr.switchVersion({ id: 'v_alt', title: 'Шоу 1 серия (Озвучка B)', duration: 90 });
  assert.equal(tr.state.resumeAt, 8);
  assert.equal(tr.state.episodes.length, 2, 'Episodes list preserved on switchVersion');
  assert.ok(requestedUrl.includes('v_alt'));
  await tick(30);
});

test('ensureHomeShelves race with clearAppCaches drops stale 9-shelf responses without TypeError', async function (t) {
  const resolvers = [];
  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'rutube', tmdbKey: 'k123' }) },
    fetchHandler: function (url) {
      if (url.includes('themoviedb.org')) {
        return new Promise(function (resolve) {
          resolvers.push(resolve);
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ results: [] }); } });
    }
  });
  const tr = env.tr;
  tr.openCine('home');
  assert.equal(tr.state.cine.home.shelves.length, 9);

  tr.setAppPref('kidsMode', true);
  tr.clearAppCaches(true, true);
  assert.equal(tr.state.cine.home.shelves.length, 4);

  for (let i = 0; i < 9; i++) {
    resolvers[i]({
      ok: true,
      status: 200,
      json: function () { return Promise.resolve({ results: [{ id: 100 + i, title: 'Old', poster_path: '/p.jpg' }] }); }
    });
  }
  await tick(30);
  assert.equal(env.errors.length, 0);
  assert.equal(tr.state.cine.home.shelves[0].items.length, 0, 'Stale shelves must be ignored');
});

test('loadCategory clears old category videos immediately on network error', async function (t) {
  let failNext = false;
  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'rutube' }) },
    fetchHandler: function () {
      if (failNext) return Promise.reject(new Error('Network down'));
      return Promise.resolve({
        ok: true,
        status: 200,
        json: function () {
          return Promise.resolve({ results: [{ id: 'top1', title: 'Top Video', duration: 100 }], has_next: true });
        }
      });
    }
  });
  const tr = env.tr;
  await tick(30);
  assert.equal(tr.state.videos.length, 1);

  failNext = true;
  tr.loadCategory('live', 1, true);
  assert.equal(tr.state.videos.length, 0, 'Videos cleared before fetch on reset');
  await tick(30);
  assert.equal(tr.state.videos.length, 0, 'Old videos must not linger after error');
});

test('CH+/CH- skips VOD items and switches only to livestream items', function (t) {
  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'rutube' }) }
  });
  const tr = env.tr;
  tr.state.focusZone = 'player';
  tr.state.currentIsLive = true;
  tr.state.gridIndex = 0;
  tr.state.videos = [
    { id: 'live1', title: 'Первый ТВ', is_livestream: true },
    { id: 'vod1', title: 'Обычный ролик', is_livestream: false },
    { id: 'live2', title: 'Второй ТВ', is_livestream: true }
  ];

  tr.dispatchKey(tr.KEY.CH_UP);
  assert.equal(tr.state.gridIndex, 2, 'Must skip vod1 and jump to live2');
  assert.equal(tr.state.currentVideo.id, 'live2');
});

test('parseSeriesInfo strips anime prefixes and supports SxxExx format', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;

  const fr = tr.parseSeriesInfo('Анимационный сериал Провожающая в последний путь Фрирен — 1 сезон 1 серия / Sousou no Frieren');
  assert.ok(fr);
  assert.equal(fr.season, 1);
  assert.equal(fr.episode, 1);
  assert.equal(fr.normBase, 'провожающая в последний путь фрирен');

  const sx = tr.parseSeriesInfo('Поднятие уровня в одиночку S02E05 1080p');
  assert.ok(sx);
  assert.equal(sx.season, 2);
  assert.equal(sx.episode, 5);
  assert.equal(sx.hasSeason, true);
  assert.equal(sx.normBase, 'поднятие уровня в одиночку');

  const hxh = tr.parseSeriesInfo('Охотник х Охотник - серия 1 / Hunter x Hunter');
  assert.ok(hxh);
  assert.equal(hxh.episode, 1);
  assert.equal(hxh.normBase, 'охотник х охотник');
  assert.equal(hxh.fullCleanNorm, 'охотник х охотник hunter x hunter');

  assert.equal(tr.parseSeriesInfo('НАРУТО УРАГАННЫЕ ХРОНИКИ 1-500 СЕРИЙ'), null);
  assert.equal(tr.parseSeriesInfo('Реакция Наруто: Ураганные хроники Серия 498-500'), null);
  assert.equal(tr.isNoiseSeriesTitle('Наруто Шиппуден 500 серия | Реакция'), true);
  assert.equal(tr.isNoiseSeriesTitle('НАРУТО СМЕШНЫЕ МОМЕНТЫ ИЗ АНИМЕ 2 СЕЗОН'), true);
  assert.equal(tr.isNoiseSeriesTitle('Обзор сериала Вторжение титанов 4 сезон 1 серия'), true);
});

test('continuous TMDB anime detects ep ranges, searches without season, and advances across arcs', async function (t) {
  const searchedQueries = [];
  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'cinema', tmdbKey: 'k123' }) },
    fetchHandler: function (url) {
      if (url.includes('/tv/46298/season/1')) {
        const eps1 = [];
        for (let i = 1; i <= 62; i++) eps1.push({ episode_number: i, name: 'Эпизод ' + i, runtime: 24 });
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ episodes: eps1 }); } });
      }
      if (url.includes('/tv/46298/season/2')) {
        const eps2 = [];
        for (let i = 63; i <= 136; i++) eps2.push({ episode_number: i, name: 'Эпизод ' + i, runtime: 24 });
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ episodes: eps2 }); } });
      }
      if (url.includes('/tv/46298')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({
              id: 46298,
              name: 'Охотник х Охотник',
              original_name: 'HUNTER×HUNTER',
              seasons: [
                { season_number: 1, episode_count: 62 },
                { season_number: 2, episode_count: 74 },
                { season_number: 3, episode_count: 12 }
              ]
            });
          }
        });
      }
      if (url.includes('rutube.ru/api/search/video')) {
        const mQ = url.match(/query=([^&]+)/);
        if (mQ) searchedQueries.push(decodeURIComponent(mQ[1]));
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({
              results: [
                { id: 'rev63', title: 'Обзор Охотник х Охотник 63 серия', duration: 900 },
                { id: 'hxh63', title: 'Охотник х Охотник - серия 63 / Hunter x Hunter', duration: 1415 },
                { id: 'n500_noise', title: 'НАРУТО УРАГАННЫЕ ХРОНИКИ СМЕШНЫЕ МОМЕНТЫ 2 СЕЗОН 1-500 СЕРИЙ', duration: 9208 },
                { id: 'n500_ok', title: 'Наруто Ураганные хроники 500 серия', duration: 1380 }
              ]
            });
          }
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ results: [] }); } });
    }
  });
  const tr = env.tr;
  await tick(30);

  tr.openTitle({ id: 46298, tv: true, title: 'Охотник х Охотник', orig: 'HUNTER×HUNTER', genre_ids: [16] });
  await tick(40);

  const page = tr.state.cine.stack[tr.state.cine.stack.length - 1];
  assert.equal(page.continuous, true, 'Must detect continuous numbering from season 2 starting at 63');
  assert.equal(page.seasonRanges[1], '1–62');
  assert.equal(page.seasonRanges[2], '63–136');
  const html = tr.renderTitleBody(page);
  assert.ok(html.includes('Серии 1–62') && html.includes('Серии 63–136'), 'Should show episode ranges in season chips');

  const hits63 = await tr.searchCineEpisodeHits(page.meta, 2, 63, { continuous: true });
  assert.equal(hits63.length, 1);
  assert.equal(hits63[0].id, 'hxh63');
  assert.ok(searchedQueries.every(function (q) { return !q.includes('2 сезон'); }), 'Must NOT include 2 сезон for continuous anime');

  searchedQueries.length = 0;
  const hitsN500 = await tr.searchCineEpisodeHits({ id: 31910, tv: true, title: 'Наруто: Ураганные хроники', orig: 'ナルト 疾風伝' }, 20, 500, { continuous: true });
  assert.equal(hitsN500.length, 1);
  assert.equal(hitsN500[0].id, 'n500_ok');
  assert.ok(searchedQueries.every(function (q) { return !q.includes('20 сезон') && !/[\u3040-\u30ff]/.test(q); }), 'Must skip 20 сезон and kanji orig');

  searchedQueries.length = 0;
  tr.advanceCineSeason({ meta: page.meta, s: 1, e: 62, seasons: [1, 2, 3], epCount: 62, continuous: true });
  await tick(40);
  assert.equal(tr.state.cineCtx.s, 2);
  assert.equal(tr.state.cineCtx.e, 63, 'Must advance continuously from ep 62 to 63, not reset to 1');
});

test('single-season TMDB anime splits on air_date gap and extracts Russian colon title', async function (t) {
  const searchedQueries = [];
  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'rutube', tmdbKey: 'k123' }) },
    fetchHandler: function (url) {
      if (url.includes('/tv/127532/season/1')) {
        const eps = [];
        for (let i = 1; i <= 12; i++) eps.push({ episode_number: i, name: 'S1E' + i, air_date: '2024-01-' + ('0' + i).slice(-2), runtime: 24 });
        for (let j = 13; j <= 25; j++) eps.push({ episode_number: j, name: 'S2E' + (j - 12), air_date: '2025-01-' + ('0' + (j - 12)).slice(-2), runtime: 24 });
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ episodes: eps }); } });
      }
      if (url.includes('/tv/127532')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({
              id: 127532,
              name: 'Solo Leveling: Поднятие уровня в одиночку',
              original_name: '俺だけレベルアップな件',
              genres: [{ id: 16, name: 'Мультфильм' }],
              seasons: [{ season_number: 1, episode_count: 25 }]
            });
          }
        });
      }
      if (url.includes('rutube.ru/api/search/video')) {
        const mQ = url.match(/query=([^&]+)/);
        if (mQ) searchedQueries.push(decodeURIComponent(mQ[1]));
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({
              results: [
                { id: 'solo_s1_e1', title: 'Поднятие уровня в одиночку 1 серия', duration: 1420 },
                { id: 'solo_s2_e1', title: 'Поднятие уровня в одиночку 2: Восстаньте из тени 1 серия (AniLibria)', duration: 1420 },
                { id: 'jjk_s2_e1', title: 'Магическая битва 2 сезон - 1 Серия [OnWave]', duration: 1430 }
              ]
            });
          }
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ results: [] }); } });
    }
  });
  const tr = env.tr;
  await tick(30);

  const tv = tr.extractTitleVariants({ title: 'Solo Leveling: Поднятие уровня в одиночку', orig: '俺だけレベルアップな件' });
  assert.equal(tv.primaryRu, 'Поднятие уровня в одиночку');
  const tvNar = tr.extractTitleVariants({ title: 'Наруто: Ураганные хроники', orig: 'ナルト 疾風伝' });
  assert.equal(tvNar.primaryRu, 'Наруто: Ураганные хроники');

  tr.openTitle({ id: 127532, tv: true, title: 'Solo Leveling: Поднятие уровня в одиночку', orig: '俺だけレベルアップな件', genre_ids: [16] });
  await tick(40);
  const page = tr.state.cine.stack[tr.state.cine.stack.length - 1];
  assert.equal(page.virtualSeasons, true);
  assert.deepEqual(Array.from(page.seasons), [1, 2]);
  assert.equal(page.episodes[1].length, 12);
  assert.equal(page.episodes[2].length, 13);
  assert.equal(page.episodes[2][0].episode_number, 1);
  assert.equal(page.episodes[2][0].absEp, 13);

  const hitsSoloS2E1 = await tr.searchCineEpisodeHits(page.meta, 2, 1, { absEp: 13 });
  assert.equal(hitsSoloS2E1.length, 1);
  assert.equal(hitsSoloS2E1[0].id, 'solo_s2_e1', 'Must match Solo Leveling S2 E1 sequel and exclude S1 E1');
  assert.ok(searchedQueries.some(function (q) { return q === 'Поднятие уровня в одиночку 2 сезон 1 серия'; }));

  const hitsJjk = await tr.searchCineEpisodeHits({ id: 95479, tv: true, title: 'МАГИЧЕСКАЯ БИТВА', orig: '呪術廻戦' }, 2, 1, { absEp: 25 });
  assert.equal(hitsJjk[0].id, 'jjk_s2_e1');
});

test('duration filtering rejects compilations and prefers normal episode length', async function (t) {
  const env = makeEnv(t, {
    fetchHandler: function (url) {
      if (url.includes('rutube.ru/api/search/video')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({
              results: [
                { id: 'short_clip', title: 'Блич - сезон 1 серия 10 / Bleach', duration: 120 },
                { id: 'comp_long', title: 'Блич - сезон 1 серия 10 / Bleach', duration: 9200 },
                { id: 'ep_450', title: 'Блич - сезон 1 серия 10 / Bleach', duration: 450 },
                { id: 'ep_normal', title: 'Блич - сезон 1 серия 10 / Bleach [AniLibria]', duration: 1440 }
              ]
            });
          }
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ results: [] }); } });
    }
  });
  const tr = env.tr;
  const hits = await tr.searchCineEpisodeHits({ id: 30984, tv: true, title: 'Блич', orig: 'BLEACH' }, 1, 10);
  assert.equal(hits.length, 2, 'Must filter out <240s clip and >5400s compilation');
  assert.equal(hits[0].id, 'ep_normal', 'Must prefer normal 24-min episode over 450s short');
});

test('applyAvail preserves all TMDB episodes when quick scan finds subset', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;
  const page = {
    meta: { id: 123, tv: true, title: 'Тест аниме' },
    seasonsAll: [1, 2],
    seasons: [1, 2],
    s1Count: 12,
    sawSeason: true,
    scanComplete: true,
    activeSeason: 1,
    seasonIdx: 0,
    epIdx: 0,
    avail: { '1:1': true, '1:5': true },
    epsRaw: {
      1: [
        { episode_number: 1, name: 'S1' },
        { episode_number: 2, name: 'S2' },
        { episode_number: 3, name: 'S3' },
        { episode_number: 4, name: 'S4' },
        { episode_number: 5, name: 'S5' }
      ],
      2: [{ episode_number: 1, name: 'S2E1' }]
    },
    episodes: {}
  };
  tr.applyAvail(page);
  assert.equal(page.episodes[1].length, 5, 'All 5 TMDB episodes must remain visible');
  assert.equal(page.episodes[1][0]._onRutube, true);
  assert.equal(page.episodes[1][1]._onRutube, false);
  assert.deepEqual(Array.from(page.seasons), [1, 2], 'All seasons preserved');
});

test('Opening skip retries when HLS duration starts as NaN, prompts by default, supports auto mode and TheIntroDB priority', async function (t) {
  let tidbUrlSeen = '';
  let bothTidb = false;
  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'rutube', autoSkip: true }) },
    fetchHandler: function (url) {
      if (url.includes('arm.haglund.dev/api/v2/themoviedb')) {
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve([{ myanimelist: 52991 }, { myanimelist: 59978 }]); } });
      }
      if (url.includes('api.aniskip.com/v2/skip-times/59978/')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            const st = bothTidb ? 103.38 : 70;
            const en = bothTidb ? 192.92 : 160;
            return Promise.resolve({ results: [{ skipType: 'op', interval: { startTime: st, endTime: en } }] });
          }
        });
      }
      if (url.includes('api.theintrodb.org')) {
        tidbUrlSeen = url;
        if (bothTidb) {
          return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ intro: [{ start_ms: 91654, end_ms: 181494 }] }); } });
        }
        return Promise.resolve({ ok: false, status: 404, json: function () { return Promise.resolve(null); } });
      }
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ results: [] }); } });
    }
  });
  const tr = env.tr;
  await tick(30);
  const v = env.window.document.getElementById('tr-video');
  let curT = 75;
  let durVal = NaN;
  Object.defineProperty(v, 'currentTime', {
    configurable: true,
    get: function () { return curT; },
    set: function (val) { curT = val; }
  });
  Object.defineProperty(v, 'duration', {
    configurable: true,
    get: function () { return durVal; }
  });

  // 1. Prompt mode (default): shows #tr-op-prompt without auto-skipping, OK jumps to end-2s (158)
  tr.state.cineCtx = {
    meta: { id: 209867, tv: true, title: 'Фрирен', genre_ids: [16] },
    s: 2,
    e: 1,
    absEp: 29,
    seasons: [1, 2],
    epCount: 10,
    videoId: 'ep_nan'
  };
  tr.state.currentVideo = { id: 'ep_nan', title: 'Фрирен 2 сезон 1 серия' };
  tr.state.currentIsLive = false;
  tr.openPlayer(tr.state.currentVideo, 'https://rutube.ru/s.m3u8', true, tr.state.playReq);
  tr.state.onMeta();
  assert.equal(tr.state.autoSkipAskedId, null, 'Must not mark asked while duration is NaN');

  durVal = 1440;
  tr.onVideoTimeUpdate();
  await tick(40);
  assert.equal(curT, 75, 'Default prompt mode must NOT auto-jump away from opening');
  assert.ok(env.window.document.getElementById('tr-op-prompt'), 'Must show interactive opening prompt');
  assert.ok(tidbUrlSeen.includes('season=1&episode=29'), 'TheIntroDB should receive virtual season mapped to TMDB season 1 absEp');

  tr.dispatchKey(tr.KEY.OK);
  assert.equal(curT, 158, 'Pressing OK on prompt seeks to opEnd with -2s safety cushion (160 - 2)');
  assert.equal(tr.state.opDone, true);
  assert.equal(env.window.document.getElementById('tr-op-prompt'), null, 'Prompt hides after confirming skip');

  // 2. Pressing Back while prompt is visible dismisses prompt without closing player
  tr.state.opDone = false;
  curT = 80;
  tr.onVideoTimeUpdate();
  assert.ok(env.window.document.getElementById('tr-op-prompt'));
  tr.dispatchKey(tr.KEY.BACK);
  assert.equal(tr.state.opDone, true);
  assert.equal(env.window.document.getElementById('tr-op-prompt'), null);
  assert.ok(env.window.document.getElementById('tr-player-wrap').classList.contains('visible'), 'Back dismisses prompt without closing player');

  // 3. Auto mode + TheIntroDB priority over AniSkip when both return valid intervals
  bothTidb = true;
  tr.setAppPref('skipIntroMode', 'auto');
  tr.state.cineCtx = {
    meta: { id: 209867, tv: true, title: 'Фрирен', genre_ids: [16] },
    s: 2,
    e: 2,
    absEp: 30,
    seasons: [1, 2],
    epCount: 10,
    videoId: 'ep_auto'
  };
  tr.state.currentVideo = { id: 'ep_auto', title: 'Фрирен 2 сезон 2 серия' };
  curT = 95;
  tr.openPlayer(tr.state.currentVideo, 'https://rutube.ru/s2.m3u8', true, tr.state.playReq);
  tr.state.onMeta();
  await tick(40);
  assert.ok(Math.abs(curT - 179.494) < 0.05, 'Auto mode must jump and prefer TheIntroDB (181.494 - 2) over AniSkip (192.92 - 2)');
  assert.equal(env.window.document.getElementById('tr-op-prompt'), null);
});

test('matchesMeta rejects piano/cover compilations and sequel subtitles', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;

  const spirited = { title: 'Унесённые призраками', orig: 'Sen to Chihiro no Kamikakushi', year: '2001', tv: false };
  assert.equal(tr.matchesMeta({ title: 'Ghibli & Piano ❄ Унесенные призраками, Служба доставки Кики', duration: 7500 }, spirited, 7500), false);
  assert.equal(tr.matchesMeta({ title: 'Унесённые призраками (2001) HD', duration: 7500 }, spirited, 7500), true);

  const darkKnight = { title: 'Тёмный рыцарь', orig: 'The Dark Knight', year: '2008', tv: false };
  assert.equal(tr.matchesMeta({ title: 'Тёмный рыцарь: Возрождение легенды (2012)', duration: 9130 }, darkKnight, 9130), false);
  assert.equal(tr.matchesMeta({ title: 'Тёмный рыцарь: Возрождение легенды', duration: 9130 }, darkKnight, 0), false);
  assert.equal(tr.matchesMeta({ title: 'Тёмный рыцарь (фильм, 2008)', duration: 9130 }, darkKnight, 9130), true);
  assert.equal(tr.matchesMeta({ title: 'Тёмный рыцарь: Фильм (2008)', duration: 9130 }, darkKnight, 9130), true);
});

test('matchEpisodeCandidate rejects TV spin-offs while keeping anime and Simpsons matches', function (t) {
  const env = makeEnv(t);
  const tr = env.tr;
  const ncisMeta = { id: 4614, tv: true, title: 'Морская полиция: Спецотдел', orig: 'NCIS' };

  assert.equal(tr.matchEpisodeCandidate({
    id: 'spinoff1',
    title: 'Сериал Морская полиция: Тони и Зива – 1 сезон 1 серия / NCIS: Tony & Ziva',
    duration: 3000
  }, ncisMeta, 1, 1, false), false, 'Strict must reject NCIS spin-off 1');
  assert.equal(tr.matchEpisodeCandidate({
    id: 'spinoff1_soft',
    title: 'Сериал Морская полиция: Тони и Зива – 1 сезон 1 серия / NCIS: Tony & Ziva',
    duration: 3000
  }, ncisMeta, 1, 1, true), false, 'Soft fallback must reject NCIS spin-off 1');
  assert.equal(tr.matchEpisodeCandidate({
    id: 'spinoff2',
    title: 'Сериал Морская полиция: Начало - 1 сезон 2 серия / NCIS: Origins',
    duration: 2600
  }, ncisMeta, 1, 2, false), false, 'Strict must reject NCIS: Origins');
  assert.equal(tr.matchEpisodeCandidate({
    id: 'ncis_ok',
    title: 'Морская полиция: Спецотдел 1 сезон 1 серия / NCIS',
    duration: 2600
  }, ncisMeta, 1, 1, false), true);

  assert.equal(tr.matchEpisodeCandidate({
    id: 'hxh63',
    title: 'Охотник х Охотник (2011) - 63 серия / Hunter x Hunter (2011)',
    duration: 1415
  }, { id: 46298, tv: true, title: 'Охотник х Охотник', orig: 'HUNTER×HUNTER' }, 2, 63, false, { continuous: true }), true);
  assert.equal(tr.matchEpisodeCandidate({
    id: 'simpsons1',
    title: 'Симпсоны 1 сезон 1 серия «Симпсоны жарятся на открытом огне» (мультсериал, 1989)',
    duration: 1390
  }, { id: 456, tv: true, title: 'Симпсоны', orig: 'The Simpsons' }, 1, 1, false), true);
  assert.equal(tr.matchEpisodeCandidate({
    id: 'solo2',
    title: 'Поднятие уровня в одиночку 2: Восстаньте из тени 1 серия (AniLibria)',
    duration: 1420
  }, { id: 127532, tv: true, title: 'Solo Leveling: Поднятие уровня в одиночку', orig: '俺だけレベルアップな件' }, 2, 1, false), true);
  assert.equal(tr.matchEpisodeCandidate({
    id: 'jjk2',
    title: 'Магическая битва 2 сезон - 1 Серия [OnWave]',
    duration: 1430
  }, { id: 95479, tv: true, title: 'МАГИЧЕСКАЯ БИТВА', orig: '呪術廻戦' }, 2, 1, false), true);
});

test('openPlayer resets #tr-osd-time, Cartoons media chip keeps focus, settings show builtin key, and recent search ignores typing prefixes', async function (t) {
  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'cinema', tmdbKey: '' }) },
    fetchHandler: function (url) {
      if (url.includes('/search/multi')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({ results: [{ id: 155, media_type: 'movie', title: 'Тёмный рыцарь', poster_path: '/dk.jpg' }] });
          }
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ results: [] }); } });
    }
  });
  const tr = env.tr;
  await tick(30);

  // 1. OSD time resets cleanly on openPlayer
  const osdTime = env.window.document.getElementById('tr-osd-time');
  osdTime.textContent = '7:44 / 2:32:13 | Авто | 0.75x';
  tr.state.currentIsLive = false;
  tr.state.currentVideo = { id: 'new_v', title: 'Новое видео' };
  tr.openPlayer(tr.state.currentVideo, 'https://rutube.ru/v.m3u8', true, ++tr.state.playReq);
  assert.equal(osdTime.textContent, '0:00 / --:--');
  tr.closePlayer(true);

  // 2. Cartoons media chip switch from Movies -> Series keeps focus on index 1 (Series)
  tr.openCine('cartoons');
  await tick(20);
  const b = tr.state.cine.browse.cartoons;
  b.rowZone = 'genres';
  b.genreIdx = 1;
  tr.handleBrowseKey(tr.KEY.OK, 'cartoons');
  assert.equal(b.media, 'tv');
  assert.equal(b.genreIdx, 1, 'Focus must stay on Сериалы chip after switching media');

  // 3. Settings menu shows builtin TMDB key when user override is blank
  tr.openSettingsMenu();
  const keyItem = tr.state.pick.items.find(function (x) { return x.label.includes('API-ключ TMDB'); });
  assert.equal(keyItem.label, '🔑 API-ключ TMDB: встроенный');
  tr.state.pick = null;

  // 4. Typing prefix into search does NOT write to tr_cine_recent until OK opens item
  tr.openCine('search');
  tr.state.cine.search.query = 'Тёмн';
  tr.runCineSearch();
  await tick(450);
  assert.equal(env.window.localStorage.getItem('tr_cine_recent'), null, 'Typing must not save prefix to recent searches');

  tr.state.cine.focusRow = 'content';
  tr.state.cine.search.focusSide = 'res';
  tr.state.cine.search.resIdx = 1;
  tr.handleCineSearchKey(tr.KEY.OK);
  assert.deepEqual(JSON.parse(env.window.localStorage.getItem('tr_cine_recent')), ['Тёмн']);
});

test('anime TV series loads related anime franchise movies chip, navigates cleanly, and skips non-anime series', async function (t) {
  let movieSearchCount = 0;
  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'rutube', tmdbKey: 'k123' }) },
    fetchHandler: function (url) {
      if (url.includes('/tv/95479/season/1')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () { return Promise.resolve({ episodes: [{ episode_number: 1, name: 'S1E1', runtime: 24 }] }); }
        });
      }
      if (url.includes('/tv/95479')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({
              id: 95479,
              name: 'МАГИЧЕСКАЯ БИТВА',
              original_name: '呪術廻戦',
              original_language: 'ja',
              origin_country: ['JP'],
              genres: [{ id: 16, name: 'Мультфильм' }],
              seasons: [{ season_number: 1, episode_count: 24 }]
            });
          }
        });
      }
      if (url.includes('/search/movie')) {
        movieSearchCount++;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({
              results: [
                { id: 810693, title: 'Магическая битва 0. Фильм', poster_path: '/jjk0.jpg', genre_ids: [16, 28], original_language: 'ja', release_date: '2021-12-24', vote_average: 8.1, vote_count: 1900 },
                { id: 900001, title: 'Магическая битва: Пагубный талант', poster_path: '/jjk25.jpg', genre_ids: [16], original_language: 'ja', release_date: '2025-05-30', vote_average: 8.7, vote_count: 140 },
                { id: 900002, title: 'Магическая битва Фильм 2019-но-голоса', poster_path: '/low.jpg', genre_ids: [16], original_language: 'ja', release_date: '2024-01-01', vote_count: 2 },
                { id: 900003, title: 'Будущий анонс 2099', poster_path: '/fut.jpg', genre_ids: [16], original_language: 'ja', release_date: '2099-01-01', vote_count: 50 },
                { id: 900004, title: 'Live action movie', poster_path: '/en.jpg', genre_ids: [28], original_language: 'en', release_date: '2022-01-01', vote_count: 500 }
              ]
            });
          }
        });
      }
      if (url.includes('/movie/810693')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () { return Promise.resolve({ id: 810693, title: 'Магическая битва 0. Фильм', runtime: 105 }); }
        });
      }
      if (url.includes('/tv/1396/season/1')) {
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ episodes: [{ episode_number: 1, name: 'Pilot' }] }); } });
      }
      if (url.includes('/tv/1396')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () {
            return Promise.resolve({
              id: 1396,
              name: 'Во все тяжкие',
              original_name: 'Breaking Bad',
              original_language: 'en',
              origin_country: ['US'],
              genres: [{ id: 18, name: 'Драма' }],
              seasons: [{ season_number: 1, episode_count: 7 }]
            });
          }
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ results: [] }); } });
    }
  });
  const tr = env.tr;
  await tick(30);

  // 1. Non-anime TV series does not trigger /search/movie
  tr.openTitle({ id: 1396, tv: true, title: 'Во все тяжкие', orig: 'Breaking Bad', genre_ids: [18] });
  await tick(30);
  const bbPage = tr.state.cine.stack[tr.state.cine.stack.length - 1];
  assert.equal(bbPage.relatedMovies.length, 0);
  assert.equal(movieSearchCount, 0);
  assert.ok(!tr.renderTitleBody(bbPage).includes('🎬 Фильмы'));

  // 2. Japanese anime TV loads and filters related anime franchise movies cleanly
  tr.openTitle({ id: 95479, tv: true, title: 'МАГИЧЕСКАЯ БИТВА', orig: '呪術廻戦', genre_ids: [16] });
  await tick(40);
  const jjkPage = tr.state.cine.stack[tr.state.cine.stack.length - 1];
  assert.ok(movieSearchCount >= 1);
  assert.deepEqual(Array.from(jjkPage.seasons), [1], 'page.seasons must remain purely numeric');
  assert.equal(jjkPage.relatedMovies.length, 2, 'Only released ja genre=16 vote>=10 movies included');
  assert.equal(jjkPage.relatedMovies[0].id, 810693);
  assert.equal(jjkPage.relatedMovies[1].id, 900001);
  assert.ok(tr.renderTitleBody(jjkPage).includes('🎬 Фильмы (2)'));

  // 3. Navigate Down to seasons row, Right onto Movies chip, Down onto movie card, OK to open movie page
  tr.handleTitleKey(tr.KEY.DOWN, jjkPage);
  assert.equal(jjkPage.focusArea, 'seasons');
  tr.handleTitleKey(tr.KEY.RIGHT, jjkPage);
  assert.equal(jjkPage.showingMovies, true);
  assert.equal(jjkPage.seasonIdx, 1);

  tr.handleTitleKey(tr.KEY.DOWN, jjkPage);
  assert.equal(jjkPage.focusArea, 'episodes');
  tr.handleTitleKey(tr.KEY.OK, jjkPage);
  await tick(30);
  const mvTop = tr.state.cine.stack[tr.state.cine.stack.length - 1];
  assert.equal(mvTop.meta.id, 810693);
  assert.equal(mvTop.meta.tv, false);

  // Back pops movie page and keeps TV page on showingMovies, Left chip returns to Season 1 episodes
  tr.handleTitleKey(tr.KEY.BACK, mvTop);
  assert.equal(tr.state.cine.stack[tr.state.cine.stack.length - 1], jjkPage);
  assert.equal(jjkPage.showingMovies, true);
  tr.handleTitleKey(tr.KEY.UP, jjkPage);
  tr.handleTitleKey(tr.KEY.LEFT, jjkPage);
  assert.equal(jjkPage.showingMovies, false);
  assert.equal(jjkPage.seasonIdx, 0);
});

test('Solo Leveling S2E1 rejects S2E13 with embedded season 2 and prioritizes exact S2E1 over absEp 13', async function (t) {
  const soloMeta = { id: 127532, tv: true, title: 'Solo Leveling: Поднятие уровня в одиночку', orig: '俺だけレベルアップな件', genre_ids: [16] };
  const ep13S2 = { id: 'solo_s2_e13', title: 'Поднятие уровня в одиночку 2: Восстаньте из тени 13 серия [AniLibria]', duration: 1422 };
  const ep13Abs = { id: 'solo_abs_13', title: 'Поднятие уровня в одиночку 13 серия', duration: 1422 };
  const ep1S2 = { id: 'solo_s2_e1', title: 'Поднятие уровня в одиночку 2: Восстаньте из тени 1 серия (аниме-сериал, 2025)', duration: 1420 };

  const env = makeEnv(t, {
    storage: { tr_settings: JSON.stringify({ startScreen: 'rutube', tmdbKey: 'k123' }) },
    fetchHandler: function (url) {
      if (url.includes('rutube.ru/api/search/video')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: function () { return Promise.resolve({ results: [ep13S2, ep13Abs, ep1S2] }); }
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ results: [] }); } });
    }
  });
  const tr = env.tr;
  await tick(30);

  assert.equal(tr.matchEpisodeCandidate(ep13S2, soloMeta, 2, 1, false, { absEp: 13 }), false, 'Strict must reject S2E13 for S2E1');
  assert.equal(tr.matchEpisodeCandidate(ep13S2, soloMeta, 2, 1, true, { absEp: 13 }), false, 'Soft fallback must reject S2E13 for S2E1');
  assert.equal(tr.matchEpisodeCandidate(ep13S2, soloMeta, 2, 13, false, { absEp: 25 }), true, 'Must still match S2E13 when playing S2E13');
  assert.equal(tr.matchEpisodeCandidate(ep13Abs, soloMeta, 2, 1, false, { absEp: 13 }), true, 'Pure absEp 13 without S2 marker stays allowed as Tier 1 fallback');

  const hits = await tr.searchCineEpisodeHits(soloMeta, 2, 1, { absEp: 13 });
  assert.equal(hits.length, 2);
  assert.equal(hits[0].id, 'solo_s2_e1', 'Exact S2E1 match must rank before absEp 13 fallback');
  assert.equal(hits[1].id, 'solo_abs_13');
});
