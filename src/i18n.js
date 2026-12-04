/* Локализация интерфейса: словари ru/en и функция t().
 * Язык хранится в localStorage, определяется по браузеру, можно задать ?lang=en. */

const DICT = {
  ru: {
    appTitle: 'Где темнеет — световой день на глобусе',
    appDesc: 'Выберите город или точку на глобусе и смотрите, когда темнеет и светлеет в любой день года.',
    brandTitle: 'Где темнеет',
    brandSub: 'световой день в любой точке планеты',

    now: 'Сейчас',
    nowTitle: 'Сегодняшний день и текущее время',
    themeTitle: 'Тема',
    themeAria: 'Переключить тему',
    themeIsDark: 'Сейчас тёмная тема',
    themeIsLight: 'Сейчас светлая тема',
    langTitle: 'Сменить язык',
    langSwitch: 'English',

    globeHint: 'Колесо — зум · перетаскивание — вращение · клик — поставить точку',
    globeHintShort: 'Колесо — зум · клик — ближайший город',
    globeHintCompare: 'Колесо — зум · клик — ближайший город в точку {slot}',

    playAria: 'Проиграть год',
    yearLabel: 'год',
    dayAria: 'День года',
    timeLabel: 'Время суток',
    timeYour: 'ваше',
    timeAria: 'Время суток',

    cityAPlaceholder: 'Город A — начните вводить название',
    cityBPlaceholder: 'Город B — для сравнения',
    compareAdd: '＋ Сравнить с другим городом',
    compareRemove: '－ Убрать сравнение',

    chartTitle: 'Длина светового дня',
    chartNote: 'Тяните по графику, чтобы менять день. Клик по точке на графике = выбор даты.',
    chartAria: 'Длина светового дня по месяцам',
    hourTick: '{h} ч',

    footTz: 'Время показано в вашем часовом поясе:',
    footTwilight:
      '«Темнеет» / «Светлеет» — конец и начало гражданских сумерек (Солнце ниже 6° под горизонтом). Расчёт по алгоритмам NOAA, точность ±1–2 минуты.',
    footLight:
      'Освещение глобуса настоящее: день и ночь, терминатор и полоса сумерек на выбранный момент.',
    creditsHtml:
      'Города — <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0), контуры стран — <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>.',

    statusDark: 'Темно',
    statusLight: 'Светло',
    statusTwilight: 'Сумерки',
    statusDeepNight: 'Глубокая ночь',
    sunAlt: 'Солнце {deg}',
    untilEvent: 'до {event} {dur}',
    eventDawn: 'рассвета',
    eventDark: 'темноты',
    eventSunrise: 'восхода',
    eventSunset: 'заката',

    prevDay: 'накануне',
    nextDay: 'след. дн.',
    rowLight: 'Светлеет',
    rowSunrise: 'Восход',
    rowNoon: 'Солнечный полдень',
    rowSunset: 'Закат',
    rowDark: 'Темнеет',
    hintTwilightEnd: 'конец сумерек',
    hintTwilightStart: 'начало сумерек',

    dayLength: 'Длина светового дня',
    lightTime: 'Светлое время (с сумерками)',
    dayChange: 'Изменение за сутки',
    polarDay24: '24 ч (полярный день)',
    polarNight0: '0 ч (полярная ночь)',
    hours24: '24 ч',
    remove: 'Убрать',

    pickSecondCity: 'Выберите второй город — здесь появятся его цифры и разница с городом A.',
    diffLonger: '{name}: день длиннее на {dur}',
    diffShorter: '{name}: день короче на {dur}',
    diffSame: 'Длина дня почти совпадает',
    dayOf: 'день {n} из {max}',

    pointOnMap: 'Точка на карте',
    nothingFound: 'Ничего не найдено',
    webglFail:
      '3D-глобус не запустился в этом браузере.<br>Всё остальное работает: выбирайте города поиском, цифры и график справа обновляются.',
    startSub: 'стартовая точка',
    snapNote: 'ближайший город, {km} км от места клика',
    nearNote: 'ближайший город {name}, {km} км',
  },

  en: {
    appTitle: 'Where it gets dark — daylight on a globe',
    appDesc: 'Pick a city or any point on the globe and see when it gets dark and light on any day of the year.',
    brandTitle: 'Where it gets dark',
    brandSub: 'daylight anywhere on the planet',

    now: 'Now',
    nowTitle: 'Today and the current time',
    themeTitle: 'Theme',
    themeAria: 'Toggle theme',
    themeIsDark: 'Dark theme is on',
    themeIsLight: 'Light theme is on',
    langTitle: 'Switch language',
    langSwitch: 'Русский',

    globeHint: 'Scroll — zoom · drag — rotate · click — place a point',
    globeHintShort: 'Scroll — zoom · click — nearest city',
    globeHintCompare: 'Scroll — zoom · click — nearest city into point {slot}',

    playAria: 'Play the year',
    yearLabel: 'year',
    dayAria: 'Day of the year',
    timeLabel: 'Time of day',
    timeYour: 'your time',
    timeAria: 'Time of day',

    cityAPlaceholder: 'City A — start typing a name',
    cityBPlaceholder: 'City B — for comparison',
    compareAdd: '＋ Compare with another city',
    compareRemove: '－ Remove comparison',

    chartTitle: 'Daylight length',
    chartNote: 'Drag along the chart to change the day. Click a point to pick a date.',
    chartAria: 'Daylight length by month',
    hourTick: '{h} h',

    footTz: 'Times are shown in your time zone:',
    footTwilight:
      '“Gets dark” / “Gets light” mark the start and end of civil twilight (the Sun is 6° below the horizon). Calculated with NOAA formulas, accurate to ±1–2 minutes.',
    footLight:
      'The globe is lit realistically: day and night, the terminator and the twilight band for the chosen moment.',
    creditsHtml:
      'Cities — <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0), country outlines — <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>.',

    statusDark: 'Dark',
    statusLight: 'Daylight',
    statusTwilight: 'Twilight',
    statusDeepNight: 'Deep night',
    sunAlt: 'sun {deg}',
    untilEvent: '{event} in {dur}',
    eventDawn: 'dawn',
    eventDark: 'nightfall',
    eventSunrise: 'sunrise',
    eventSunset: 'sunset',

    prevDay: 'prev. day',
    nextDay: 'next day',
    rowLight: 'Gets light',
    rowSunrise: 'Sunrise',
    rowNoon: 'Solar noon',
    rowSunset: 'Sunset',
    rowDark: 'Gets dark',
    hintTwilightEnd: 'end of twilight',
    hintTwilightStart: 'start of twilight',

    dayLength: 'Daylight length',
    lightTime: 'Light time (with twilight)',
    dayChange: 'Change per day',
    polarDay24: '24 h (polar day)',
    polarNight0: '0 h (polar night)',
    hours24: '24 h',
    remove: 'Remove',

    pickSecondCity: 'Pick a second city — its numbers and the difference with city A will appear here.',
    diffLonger: 'The day in {name} is {dur} longer',
    diffShorter: 'The day in {name} is {dur} shorter',
    diffSame: 'Day length is almost the same',
    dayOf: 'day {n} of {max}',

    pointOnMap: 'Point on the map',
    nothingFound: 'Nothing found',
    webglFail:
      'The 3D globe could not start in this browser.<br>Everything else works: search for cities, the numbers and the chart on the right still update.',
    startSub: 'starting point',
    snapNote: 'nearest city, {km} km from the click',
    nearNote: 'nearest city {name}, {km} km',
  },
};

const LANGS = ['ru', 'en'];
let lang = 'ru';

export function getLang() {
  return lang;
}

export function setLang(next) {
  lang = LANGS.includes(next) ? next : 'ru';
  return lang;
}

/** Язык для Intl: 'ru-RU' или 'en-GB'. */
export function locale() {
  return lang === 'en' ? 'en-GB' : 'ru-RU';
}

/** Перевод по ключу с подстановкой {параметров}. */
export function t(key, params) {
  const s = DICT[lang]?.[key] ?? DICT.ru[key] ?? key;
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

/** Язык интерфейса: ?lang= > localStorage > язык браузера. */
export function pickInitialLang(search = '', storage = null) {
  const q = new URLSearchParams(search).get('lang');
  if (LANGS.includes(q)) return q;
  let saved = null;
  try {
    saved = storage?.getItem('gd-lang');
  } catch {}
  if (LANGS.includes(saved)) return saved;
  const nav = (typeof navigator !== 'undefined' ? navigator.language : '') || '';
  return /^ru\b/i.test(nav) ? 'ru' : 'en';
}
