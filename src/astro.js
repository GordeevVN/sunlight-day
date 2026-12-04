// Астрономические расчёты по алгоритмам NOAA Solar Calculator.
// Точность: ±1 минута для средних широт, ±2-3 минуты у полюсов.

export const DEG = Math.PI / 180;
const MS_MIN = 60000;
const MS_DAY = 86400000;

// Высота центра Солнца над горизонтом с учётом рефракции и радиуса диска
export const ALT_SUNRISE = -0.833;
// Гражданские сумерки: солнце ниже 6° — «на улице темно»
export const ALT_CIVIL = -6;

function norm360(x) {
  return ((x % 360) + 360) % 360;
}

// Эклиптические координаты Солнца: долгота и наклон эклиптики (градусы)
function solarEcliptic(ms) {
  const jd = ms / MS_DAY + 2440587.5;
  const T = (jd - 2451545.0) / 36525;

  const L0 = norm360(280.46646 + T * (36000.76983 + 0.0003032 * T));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * DEG;

  const C =
    Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mr) * 0.000289;

  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * DEG);

  const eps0 =
    23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * DEG);

  return { jd, T, L0, M, e, Mr, lambda, eps };
}

// Положение Солнца на произвольный момент: склонение (рад) и уравнение времени (мин)
export function sunEphemeris(ms) {
  const { L0, M, e, Mr, lambda, eps } = solarEcliptic(ms);

  const declination = Math.asin(Math.sin(eps * DEG) * Math.sin(lambda * DEG));

  const y = Math.tan((eps * DEG) / 2) ** 2;
  // Скобка — угол в радианах; NOAA переводит его в градусы: 4 мин на градус.
  const eotRad =
    y * Math.sin(2 * L0 * DEG) -
    2 * e * Math.sin(Mr) +
    4 * e * y * Math.sin(Mr) * Math.cos(2 * L0 * DEG) -
    0.5 * y * y * Math.sin(4 * L0 * DEG) -
    1.25 * e * e * Math.sin(2 * Mr);
  const equationOfTime = (4 * eotRad) / DEG;

  return { declination, equationOfTime };
}

/**
 * Восход/закат и гражданские сумерки для календарной даты (UTC-дата) и точки.
 * Возвращает моменты времени в UTC (ms) или state = 'day' | 'night' при полярном дне/ночи.
 */
export function sunTimesForDate(year, month, day, lat, lon) {
  const refMs = Date.UTC(year, month, day, 12, 0, 0);
  const { declination, equationOfTime } = sunEphemeris(refMs);

  const baseMs = Date.UTC(year, month, day, 0, 0, 0);
  const solarNoonMs = baseMs + (720 - 4 * lon - equationOfTime) * MS_MIN;
  const decDeg = declination / DEG;
  const latDeg = lat;

  function event(alt) {
    const cosH =
      (Math.sin(alt * DEG) - Math.sin(latDeg * DEG) * Math.sin(decDeg * DEG)) /
      (Math.cos(latDeg * DEG) * Math.cos(decDeg * DEG));
    if (cosH >= 1) return { rise: null, set: null, state: 'night' };
    if (cosH <= -1) return { rise: null, set: null, state: 'day' };
    const H = Math.acos(cosH) / DEG;
    return {
      rise: baseMs + (720 - 4 * lon - equationOfTime - 4 * H) * MS_MIN,
      set: baseMs + (720 - 4 * lon - equationOfTime + 4 * H) * MS_MIN,
      state: 'normal',
    };
  }

  const sun = event(ALT_SUNRISE);
  const civil = event(ALT_CIVIL);

  return {
    sun,
    civil,
    solarNoon: solarNoonMs,
    declination: decDeg,
    noonAltitude: 90 - Math.abs(latDeg - decDeg),
  };
}

/** Подсолнечная точка (там, где Солнце в зените) на момент ms. */
export function subsolarPoint(ms) {
  const { declination, equationOfTime } = sunEphemeris(ms);
  const d = new Date(ms);
  const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const utcHours = (ms - dayStart) / 3600000;
  let lon = (720 - equationOfTime - utcHours * 60) / 4;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return { lat: declination / DEG, lon };
}

/** Высота Солнца (градусы) в точке на момент ms. */
export function sunAltitude(ms, lat, lon) {
  const { declination, equationOfTime } = sunEphemeris(ms);
  const d = new Date(ms);
  const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const utcMin = (ms - dayStart) / MS_MIN;
  const trueSolarMin = utcMin + equationOfTime + 4 * lon;
  const ha = (trueSolarMin / 4 - 180) * DEG;
  const latR = lat * DEG;
  const sinAlt =
    Math.sin(latR) * Math.sin(declination) +
    Math.cos(latR) * Math.cos(declination) * Math.cos(ha);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) / DEG;
}

/* ---------- Луна (упрощённые ряды Meeus, глава 47) ---------- */

// [коэффициент (1e-6 °), D, M, M', F]
const MOON_LON_TERMS = [
  [6288774, 0, 0, 1, 0],
  [1274027, 2, 0, -1, 0],
  [658314, 2, 0, 0, 0],
  [213618, 0, 0, 2, 0],
  [-185116, 0, 1, 0, 0],
  [-114332, 0, 0, 0, 2],
  [58793, 2, 0, -2, 0],
  [57066, 2, -1, -1, 0],
  [53322, 2, 0, 1, 0],
  [45758, 2, -1, 0, 0],
  [-40923, 0, 1, -1, 0],
  [-34720, 1, 0, 0, 0],
  [-30383, 0, 1, 1, 0],
  [15327, 2, 0, 0, -2],
  [-12528, 0, 0, 1, 2],
  [10980, 0, 0, 1, -2],
  [10675, 4, 0, -1, 0],
  [10034, 0, 0, 3, 0],
  [8548, 4, 0, -2, 0],
  [-7888, 2, 1, -1, 0],
  [-6766, 2, 1, 0, 0],
  [-5163, 1, 0, -1, 0],
  [4987, 1, 1, 0, 0],
  [4036, 2, -1, 1, 0],
  [3994, 2, 0, 2, 0],
  [3861, 4, 0, 0, 0],
  [3665, 2, 0, -3, 0],
  [-2689, 0, 1, 0, 0],
  [-2602, 2, 0, -1, 2],
  [2390, 2, -1, -2, 0],
  [-2348, 1, 0, 1, 0],
  [2236, 2, -2, 0, 0],
  [2120, 0, 0, 2, 2],
  [-2079, 0, 2, 0, 0],
];

const MOON_LAT_TERMS = [
  [5128122, 0, 0, 0, 1],
  [280602, 0, 0, 1, 1],
  [277693, 0, 0, 1, -1],
  [173237, 2, 0, 0, -1],
  [55413, 2, 0, -1, 1],
  [46271, 2, 0, -1, -1],
  [32573, 2, 0, 0, 1],
  [17198, 0, 0, 2, 1],
  [9266, 2, 0, 1, -1],
  [8822, 0, 0, 2, -1],
  [8216, 2, -1, 0, -1],
  [4324, 2, 0, -2, -1],
  [4200, 2, 0, 1, 1],
  [-3359, 2, 1, 0, -1],
  [2463, 2, -1, -1, 1],
  [2211, 2, -1, 0, 1],
  [2065, 2, -1, -1, -1],
  [-1870, 0, 1, -1, -1],
];

/** Эфемериды Луны: подлунная точка, фаза и экваториальные координаты. */
export function moonEphemeris(ms) {
  const jd = ms / MS_DAY + 2440587.5;
  const T = (jd - 2451545.0) / 36525;

  const Lp = norm360(
    218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + (T ** 3) / 538841 - (T ** 4) / 65194000
  );
  const D = norm360(
    297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + (T ** 3) / 545868 - (T ** 4) / 113065000
  );
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + (T ** 3) / 24490000);
  const Mp = norm360(
    134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + (T ** 3) / 69699 - (T ** 4) / 14712000
  );
  const F = norm360(
    93.272095 + 483202.0175233 * T - 0.0036539 * T * T - (T ** 3) / 3526000 + (T ** 4) / 863310000
  );

  const A1 = norm360(119.75 + 131.849 * T);
  const A2 = norm360(53.09 + 479264.29 * T);
  const A3 = norm360(313.45 + 481266.484 * T);
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;

  const phaseArg = (d, m, mp, f) => (D * d + M * m + Mp * mp + F * f) * DEG;

  let sl = 0;
  for (const [coef, d, m, mp, f] of MOON_LON_TERMS) {
    sl += coef * Math.sin(phaseArg(d, m, mp, f)) * (m ? E ** Math.abs(m) : 1);
  }
  sl += 3958 * Math.sin(A1 * DEG) + 1962 * Math.sin((Lp - F) * DEG) + 318 * Math.sin(A2 * DEG);

  let sb = 0;
  for (const [coef, d, m, mp, f] of MOON_LAT_TERMS) {
    sb += coef * Math.sin(phaseArg(d, m, mp, f)) * (m ? E ** Math.abs(m) : 1);
  }
  sb +=
    -2235 * Math.sin(Lp * DEG) +
    382 * Math.sin(A3 * DEG) +
    175 * Math.sin((A1 - F) * DEG) +
    175 * Math.sin((A1 + F) * DEG) +
    127 * Math.sin((Lp - Mp) * DEG) -
    115 * Math.sin((Lp + Mp) * DEG);

  const lambda = norm360(Lp + sl / 1e6);
  const beta = sb / 1e6;

  const eps = 23.4392911 - 0.0130042 * T - 1.64e-7 * T * T + 5.04e-7 * T ** 3;

  const sinDec =
    Math.sin(beta * DEG) * Math.cos(eps * DEG) +
    Math.cos(beta * DEG) * Math.sin(eps * DEG) * Math.sin(lambda * DEG);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) / DEG;

  const ra =
    Math.atan2(
      Math.sin(lambda * DEG) * Math.cos(eps * DEG) - Math.tan(beta * DEG) * Math.sin(eps * DEG),
      Math.cos(lambda * DEG)
    ) / DEG;

  const gmst = norm360(
    280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - (T ** 3) / 38710000
  );

  let lon = ra - gmst;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;

  // доля освещённого диска: угол Солнце—Земля—Луна
  const lambdaSun = solarEcliptic(ms).lambda;
  const cosElong = Math.cos(beta * DEG) * Math.cos((lambda - lambdaSun) * DEG);
  const illum = Math.max(0, Math.min(1, (1 - cosElong) / 2));
  // растущая — когда Луна впереди Солнца по эклиптической долготе
  const waxing = norm360(lambda - lambdaSun) < 180;

  return { lat: dec, lon, illum, waxing, ra, dec, lambda, beta };
}

/** Подлунная точка (там, где Луна в зените) и фаза на момент ms. */
export function sublunarPoint(ms) {
  const m = moonEphemeris(ms);
  return { lat: m.lat, lon: m.lon, illum: m.illum, waxing: m.waxing };
}

/* ---------- календарные помощники (всё в календарных датах, без часовых поясов) ---------- */

export function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInYear(y) {
  return isLeapYear(y) ? 366 : 365;
}

/** День года (1..366) -> календарная дата {year, month, day}. */
export function dateFromDayOfYear(year, doy) {
  const d = new Date(Date.UTC(year, 0, Math.min(doy, daysInYear(year))));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() };
}

/** Календарная дата -> день года. */
export function dayOfYear(year, month, day) {
  return Math.round((Date.UTC(year, month, day) - Date.UTC(year, 0, 1)) / MS_DAY) + 1;
}

/** Массив дат года: [{doy, month, day}] */
export function yearDays(year) {
  const n = daysInYear(year);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(year, 0, i + 1));
    out[i] = { doy: i + 1, month: d.getUTCMonth(), day: d.getUTCDate() };
  }
  return out;
}
