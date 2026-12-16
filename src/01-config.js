// Бесплатный ключ с themoviedb.org по умолчанию (можно переопределить в «Настройках»)
var TMDB_KEY = 'e4921397c601ba9c4cbc34e70e4e9d76';

if (window.__TIZEN_RUTUBE_LOADED__) {
  return;
}
if (window !== window.top) {
  return;
}
window.__TIZEN_RUTUBE_LOADED__ = true;

var HLS_CDN_URL = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js';
var HLS_SRI = 'sha384-R2JqybiEexSXz60H6Zz28MdsqWWnMQlP+NDb7nIhDHWxx6sM7Otw7OWCq9EBCPsz';

var KEY = {
  LEFT: 37,
  UP: 38,
  RIGHT: 39,
  DOWN: 40,
  OK: 13,
  BACK: 10009,
  ESC: 27,
  BS: 8,
  EXIT: 10182,
  RED: 403,
  GREEN: 404,
  YELLOW: 405,
  BLUE: 406,
  PLAY_PAUSE: 10252,
  PLAY: 415,
  PAUSE: 19,
  STOP: 413,
  REW: 412,
  FF: 417,
  PREV: 10232,
  NEXT: 10233,
  CH_UP: 427,
  CH_DOWN: 428,
  PG_UP: 33,
  PG_DOWN: 34,
  SPACE: 32
};

var CATEGORIES = [
  { id: 'top', name: 'В топе', icon: '🔥', url: 'https://rutube.ru/api/tags/video/6716/?sort=tagged_d&show_hidden_videos=False', kidsSafe: false },
  { id: 'cinema', name: 'Кинотеатр', icon: '🍿', url: null, kidsSafe: true },
  { id: 'search', name: 'Поиск', icon: '🔍', url: null, kidsSafe: false },
  { id: 'live', name: 'Прямой эфир (ТВ)', icon: '📡', url: 'https://rutube.ru/api/tags/video/5979/?sort=tagged_d&show_hidden_videos=False', kidsSafe: false },
  { id: 'more_cats', name: 'Категории RuTube', icon: '📂', url: null, kidsSafe: false },
  { id: 'history', name: 'История', icon: '🕒', url: null, kidsSafe: true },
  { id: 'favorites', name: 'Избранное', icon: '⭐', url: null, kidsSafe: true },
  { id: 'subs', name: 'Подписки', icon: '📌', url: null, kidsSafe: false },
  { id: 'settings', name: 'Настройки', icon: '⚙️', url: null, kidsSafe: true },
  { id: 'exit', name: 'Выход', icon: '🚪', url: null, kidsSafe: true }
];

var EXTRA_RUTUBE_CATEGORIES = [
  { id: 'kids', name: 'Детям', icon: '🎈', url: 'https://rutube.ru/api/tags/video/7397/?show_hidden_videos=False', kidsSafe: true },
  { id: 'cartoons', name: 'Мультфильмы', icon: '🧸', url: 'https://rutube.ru/api/tags/video/1365296/?sort=tagged_d&show_hidden_videos=False', kidsSafe: true },
  { id: 'movies', name: 'Фильмы', icon: '🎬', url: 'https://rutube.ru/api/tags/video/7487/?sort=tagged_d&show_hidden_videos=False', kidsSafe: false },
  { id: 'serials', name: 'Сериалы', icon: '🎞️', url: 'https://rutube.ru/api/video/category/5/?show_hidden_videos=False', kidsSafe: false },
  { id: 'anime', name: 'Аниме', icon: '⛩️', url: 'https://rutube.ru/api/v2/video/recommendation/main/top_anime?type=tag&show_hidden_videos=False', useOffset: true, kidsSafe: false },
  { id: 'tvshows', name: 'Телешоу', icon: '📺', url: 'https://rutube.ru/api/tags/video/6051/?show_hidden_videos=False', kidsSafe: false },
  { id: 'humor', name: 'Юмор', icon: '😂', url: 'https://rutube.ru/api/video/category/19/?show_hidden_videos=False', kidsSafe: false },
  { id: 'music', name: 'Музыка', icon: '🎵', url: 'https://rutube.ru/api/tags/video/84/?show_hidden_videos=False', kidsSafe: false },
  { id: 'sport', name: 'Спорт', icon: '⚽', url: 'https://rutube.ru/api/tags/video/6148/?show_hidden_videos=False', kidsSafe: false },
  { id: 'news', name: 'Новости', icon: '📰', url: 'https://rutube.ru/api/tags/video/6740/?show_hidden_videos=False', kidsSafe: false },
  { id: 'games', name: 'Видеоигры', icon: '🎮', url: 'https://rutube.ru/api/tags/video/6043/?show_hidden_videos=False', kidsSafe: false }
];

var CINE_TABS = [
  { id: 'home', label: 'Главная', kidsSafe: true },
  { id: 'movies', label: 'Фильмы', kidsSafe: false },
  { id: 'tv', label: 'Сериалы', kidsSafe: false },
  { id: 'cartoons', label: 'Мультфильмы', kidsSafe: true },
  { id: 'anime', label: 'Аниме', kidsSafe: false },
  { id: 'random', label: '🎲 Что посмотреть', kidsSafe: false },
  { id: 'search', label: '🔍 Поиск', kidsSafe: false },
  { id: 'mylist', label: '⭐ Мой список', kidsSafe: true },
  { id: 'settings', label: '⚙️', kidsSafe: true },
  { id: 'exit_rutube', label: 'RuTube ↩', kidsSafe: true }
];

var CINE_SHELVES = [
  { name: 'Популярное за неделю', path: '/trending/all/week' },
  { name: 'Новинки в кино', path: '/movie/now_playing', forceType: 'movie' },
  { name: 'Популярные сериалы', path: '/tv/popular', forceType: 'tv' },
  { name: 'Высокий рейтинг', path: '/movie/top_rated', forceType: 'movie' },
  { name: 'Комедии', path: '/discover/movie', params: { with_genres: 35, sort_by: 'popularity.desc' }, forceType: 'movie' },
  { name: 'Боевики', path: '/discover/movie', params: { with_genres: 28, sort_by: 'popularity.desc' }, forceType: 'movie' },
  { name: 'Фантастика', path: '/discover/movie', params: { with_genres: 878, sort_by: 'popularity.desc' }, forceType: 'movie' },
  { name: 'Ужасы', path: '/discover/movie', params: { with_genres: 27, sort_by: 'popularity.desc' }, forceType: 'movie' },
  { name: 'Аниме', path: '/discover/tv', params: { with_genres: 16, without_genres: '10762', with_original_language: 'ja', sort_by: 'popularity.desc', 'vote_count.gte': 150 }, forceType: 'tv' }
];

var CINE_SORTS = [
  { id: 'pop', label: 'Популярные', val: 'popularity.desc' },
  { id: 'top', label: 'Высокий рейтинг', val: 'vote_average.desc', minVotes: 300 },
  { id: 'new', label: 'Новые', val: 'DATE_DESC' }
];

var CINE_YEARS = (function () {
  var curY = new Date().getFullYear();
  var arr = [{ id: 'all', label: 'Все годы' }];
  for (var y = curY; y >= curY - 2; y--) {
    arr.push({ id: String(y), label: String(y), gte: y + '-01-01', lte: y + '-12-31' });
  }
  arr.push({ id: '2020s', label: '2020-е', gte: '2020-01-01', lte: '2029-12-31' });
  arr.push({ id: '2010s', label: '2010-е', gte: '2010-01-01', lte: '2019-12-31' });
  arr.push({ id: '2000s', label: '2000-е', gte: '2000-01-01', lte: '2009-12-31' });
  arr.push({ id: '1990s', label: '90-е', gte: '1990-01-01', lte: '1999-12-31' });
  arr.push({ id: 'old', label: 'Старше', lte: '1989-12-31' });
  return arr;
})();

var CINE_FALLBACK_GENRES_MOVIE = [
  { id: 28, name: 'Боевик' }, { id: 12, name: 'Приключения' }, { id: 35, name: 'Комедия' },
  { id: 80, name: 'Криминал' }, { id: 18, name: 'Драма' }, { id: 14, name: 'Фэнтези' },
  { id: 27, name: 'Ужасы' }, { id: 878, name: 'Фантастика' }, { id: 53, name: 'Триллер' },
  { id: 10749, name: 'Мелодрама' }, { id: 9648, name: 'Детектив' }, { id: 16, name: 'Мультфильм' }
];

var CINE_FALLBACK_GENRES_TV = [
  { id: 10759, name: 'Боевик и Прикл.' }, { id: 35, name: 'Комедия' }, { id: 80, name: 'Криминал' },
  { id: 18, name: 'Драма' }, { id: 10765, name: 'Фантастика/Фэнтези' }, { id: 9648, name: 'Детектив' },
  { id: 10751, name: 'Семейный' }, { id: 16, name: 'Мультфильм' }, { id: 99, name: 'Документальный' }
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

var SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

var EXIT_OPTIONS = [
  { id: 'tizenbrew', label: 'В меню TizenBrew' },
  { id: 'close', label: 'Закрыть приложение' },
  { id: 'cancel', label: 'Отмена' }
];

var SUB_SIZE_LABELS = { '1.6rem': 'Маленький', '2rem': 'Средний', '2.6rem': 'Крупный' };
var SUB_SIZE_SEQ = ['1.6rem', '2rem', '2.6rem'];
var SUB_POS_LABELS = { '7rem': 'Ниже', '9rem': 'Стандарт', '12rem': 'Выше' };
var SUB_POS_SEQ = ['7rem', '9rem', '12rem'];
var SUB_OFFSET_STEPS = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];

var state = {
  focusZone: 'grid',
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
  kbRow: 0,
  kbCol: 0,
  kbCollapsed: false,
  kbRenderSig: '',
  dynamicChips: QUICK_CHIPS.slice(),
  recentSearches: [],
  acTimer: null,
  hls: null,
  hlsErrCount: 0,
  hlsMediaErrCount: 0,
  currentVideo: null,
  currentIsLive: false,
  osdTimer: null,
  osdFocused: false,
  osdBtnIndex: 0,
  osdActions: [],
  osdActionsSig: '',
  episodes: [],
  currentEpIndex: -1,
  epDrawerIndex: 0,
  drawerSeason: 1,
  drawerEpisodes: [],
  drawerCineMode: false,
  drawerLoading: false,
  seriesCache: {},
  authorPlaylistsCache: {},
  qualityList: [],
  currentLevel: -1,
  prefQuality: 0,
  speedIndex: 1,
  sleepAtEnd: false,
  seekStepTs: 0,
  seekAccelCount: 0,
  lastPosSaveTs: 0,
  lastBackTs: 0,
  okHoldTimer: null,
  okHoldArmed: false,
  okHoldTriggered: false,
  okHoldZone: '',
  exitModalIndex: 0,
  history: [],
  favorites: [],
  favIndex: null,
  subs: [],
  positions: Object.create(null),
  clockTimer: null,
  cineCtx: null,
  catReq: 0,
  playReq: 0,
  cinePlayReq: 0,
  subReq: 0,
  voiceReq: 0,
  seriesReq: 0,
  simReq: 0,
  loadedId: null,
  fromStart: false,
  resumeAt: 0,
  resumePending: false,
  skip: null,
  opDone: false,
  edDone: false,
  autoSkipAskedId: null,
  lastT: 0,
  markAt: 0,
  markTime: 0,
  onMeta: null,
  bad: {},
  badTries: 0,
  auto: {},
  newEp: {},
  newEpScan: false,
  availBy: {},
  availMeta: {},
  captions: [],
  cues: [],
  subCode: '',
  pick: null,
  pin: null,
  textInput: null,
  backupBack: '',
  card: null,
  cd: null,
  cine: null,
  _cineCharHandled: false,
  tmdbLastError: '',
  settingsCache: null,
  cineListCache: null,
  cineProgCache: null
};
