// Сверка расчётов с эталонными значениями (UTC), полученными от api.sunrise-sunset.org
import { sunTimesForDate } from '../src/astro.js';

const cases = [
  {
    name: 'Москва 2026-11-13',
    y: 2026, m: 10, d: 13, lat: 55.7558, lon: 37.6173,
    ref: { sunrise: '05:00', sunset: '13:26', civilRise: '04:19', civilSet: '14:08', daySec: 30371 },
  },
  {
    name: 'Мурманск 2026-12-21',
    y: 2026, m: 11, d: 21, lat: 68.9585, lon: 33.0827,
    ref: { sunrise: null, sunset: null, civilRise: '07:21', civilSet: '12:09', daySec: 0 },
  },
  {
    name: 'Тромсё 2026-06-21',
    y: 2026, m: 5, d: 21, lat: 69.6492, lon: 18.9553,
    ref: { sunrise: null, sunset: null, civilRise: null, civilSet: null, daySec: 86400 },
  },
  {
    name: 'Сидней 2026-11-13',
    y: 2026, m: 10, d: 13, lat: -33.8688, lon: 151.2093,
    ref: { sunrise: null, sunset: null, civilRise: null, civilSet: null, daySec: 49751 },
  },
];

const hhmm = (ms) => {
  if (ms == null) return '—';
  const d = new Date(ms);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};

const diffMin = (a, b) => {
  if (a == null || b == null) return null;
  const [h1, m1] = a.split(':').map(Number);
  const [h2, m2] = b.split(':').map(Number);
  return h1 * 60 + m1 - (h2 * 60 + m2);
};

for (const c of cases) {
  const t = sunTimesForDate(c.y, c.m, c.d, c.lat, c.lon);
  const daySec =
    t.sun.state === 'day' ? 86400 : t.sun.state === 'night' ? 0 : Math.round((t.sun.set - t.sun.rise) / 1000);

  console.log(`\n${c.name}`);
  console.log(`  восход:  ${hhmm(t.sun.rise)}  (эталон ${c.ref.sunrise ?? '—'})  Δ ${diffMin(hhmm(t.sun.rise), c.ref.sunrise)} мин`);
  console.log(`  закат:   ${hhmm(t.sun.set)}  (эталон ${c.ref.sunset ?? '—'})  Δ ${diffMin(hhmm(t.sun.set), c.ref.sunset)} мин`);
  console.log(`  рассвет: ${hhmm(t.civil.rise)}  (эталон ${c.ref.civilRise ?? '—'})  Δ ${diffMin(hhmm(t.civil.rise), c.ref.civilRise)} мин`);
  console.log(`  темнеет: ${hhmm(t.civil.set)}  (эталон ${c.ref.civilSet ?? '—'})  Δ ${diffMin(hhmm(t.civil.set), c.ref.civilSet)} мин`);
  console.log(`  длина дня: ${(daySec / 3600).toFixed(2)} ч  (эталон ${(c.ref.daySec / 3600).toFixed(2)} ч)`);
}
