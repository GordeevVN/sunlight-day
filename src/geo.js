import { DEG, isLeapYear } from './astro.js';

/** lat/lon (градусы) -> декартовы координаты на сфере радиуса r.
 *  Совместимо с UV-развёрткой THREE.SphereGeometry: u = (lon+180)/360, v = (90-lat)/180. */
export function latLonToXYZ(lat, lon, r = 1) {
  const phi = (90 - lat) * DEG;
  const theta = (lon + 180) * DEG;
  const sp = Math.sin(phi);
  return [-r * sp * Math.cos(theta), r * Math.cos(phi), r * sp * Math.sin(theta)];
}

/** Обратное преобразование. */
export function xyzToLatLon(x, y, z) {
  const r = Math.hypot(x, y, z) || 1;
  const lat = Math.asin(Math.max(-1, Math.min(1, y / r))) / DEG;
  let lon = Math.atan2(z, -x) / DEG - 180;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return { lat, lon };
}

/** Расстояние по большому кругу, км. */
export function distanceKm(lat1, lon1, lat2, lon2) {
  const dLat = (lat2 - lat1) * DEG;
  const dLon = (lon2 - lon1) * DEG;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* ---------- форматирование ---------- */

const nf = (n) => String(Math.round(Math.abs(n)));

export function fmtCoord(lat, lon) {
  const ns = lat >= 0 ? 'с.ш.' : 'ю.ш.';
  const ew = lon >= 0 ? 'в.д.' : 'з.д.';
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

/** Длительность в мс -> "9 ч 12 мин" / "47 мин" */
export function fmtDuration(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  const total = Math.round(ms / 60000);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h <= 0) return `${m} мин`;
  return `${h} ч ${String(m).padStart(2, '0')} мин`;
}

/** Длительность в минутах со знаком: "+2 мин" / "−1 мин" */
export function fmtDeltaMin(min) {
  if (min == null || !isFinite(min)) return '—';
  const r = Math.round(min);
  if (r === 0) return '0 мин';
  return `${r > 0 ? '+' : '−'}${Math.abs(r)} мин`;
}

const MONTHS_RU = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];
export const MONTHS_SHORT = [
  'янв', 'фев', 'мар', 'апр', 'май', 'июн',
  'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
];

export function fmtDateRu(year, month, day) {
  return `${day} ${MONTHS_RU[month]} ${year}`;
}

export function fmtDateShort(month, day) {
  return `${day} ${MONTHS_SHORT[month]}`;
}

/** Склонение слова по числу: plural(3, ['день','дня','дней']) */
export function plural(n, forms) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

export { isLeapYear };
