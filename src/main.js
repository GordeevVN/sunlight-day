import { createGlobe } from './globe.js';
import { createChart } from './chart.js';
import { CITIES, allCities } from './cities.js';
import {
  sunTimesForDate,
  subsolarPoint,
  sunAltitude,
  dateFromDayOfYear,
  dayOfYear as doyOf,
  daysInYear,
  yearDays,
} from './astro.js';
import {
  fmtCoord,
  fmtDuration,
  fmtDeltaMin,
  fmtDateRu,
  distanceKm,
  MONTHS_SHORT,
} from './geo.js';

const COLOR_A = '#ffb545';
const COLOR_B = '#4dd2ff';
const DAY_MS = 86400000;
// Насколько далеко от клика может быть город, чтобы «прилипнуть» к нему
const SNAP_KM = 300;

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(['ru'], { type: 'region' });
  } catch {
    return null;
  }
})();

function countryName(cc) {
  if (!cc) return '';
  try {
    return regionNames?.of(cc) || cc;
  } catch {
    return cc;
  }
}

const $ = (id) => document.getElementById(id);

const el = {
  globeHost: $('globeHost'),
  globeArea: $('globeArea'),
  cardA: $('cardA'),
  cardB: $('cardB'),
  cards: $('cards'),
  inputA: $('inputA'),
  inputB: $('inputB'),
  searchA: $('searchA'),
  searchB: $('searchB'),
  compareBtn: $('compareBtn'),
  daySlider: $('daySlider'),
  timeSlider: $('timeSlider'),
  timeValue: $('timeValue'),
  tbDate: $('tbDate'),
  tbDoy: $('tbDoy'),
  yearInput: $('yearInput'),
  monthsScale: $('monthsScale'),
  playBtn: $('playBtn'),
  nowBtn: $('nowBtn'),
  globeHint: document.querySelector('.globe-hint'),
  themeBtn: $('themeBtn'),
  chart: $('chart'),
  chartLegend: $('chartLegend'),
  tzName: $('tzName'),
};

const now = new Date();
const state = {
  tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  year: now.getFullYear(),
  doy: doyOf(now.getFullYear(), now.getMonth(), now.getDate()),
  minute: now.getHours() * 60 + now.getMinutes(),
  instant: now.getTime(),
  compare: false,
  active: 'A',
  A: {
    name: 'Москва',
    sub: 'Россия · стартовая точка',
    lat: 55.7558,
    lon: 37.6173,
    cc: 'RU',
  },
  B: null,
};

/* ---------- форматирование времени в часовом поясе пользователя ---------- */
const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: state.tz,
});
const keyFmt = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: state.tz,
});

function tzTime(ms) {
  return timeFmt.format(new Date(ms));
}
function localKey(ms) {
  const p = keyFmt.formatToParts(new Date(ms));
  const get = (t) => p.find((x) => x.type === t)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
function selectedKey() {
  const d = dateFromDayOfYear(state.year, state.doy);
  return `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

/* ---------- расчёты ---------- */
function lengthOf(ev) {
  if (!ev) return 0;
  if (ev.state === 'day') return DAY_MS;
  if (ev.state === 'night') return 0;
  return ev.set - ev.rise;
}

function pointInfo(p) {
  const d = dateFromDayOfYear(state.year, state.doy);
  const t = sunTimesForDate(d.year, d.month, d.day, p.lat, p.lon);

  let deltaMin = null;
  if (state.doy > 1) {
    const pd = dateFromDayOfYear(state.year, state.doy - 1);
    const pt = sunTimesForDate(pd.year, pd.month, pd.day, p.lat, p.lon);
    const prev = lengthOf(pt.sun);
    const cur = lengthOf(t.sun);
    if (t.sun.state === 'normal' && pt.sun.state === 'normal') deltaMin = (cur - prev) / 60000;
  }

  const alt = sunAltitude(state.instant, p.lat, p.lon);

  return {
    t,
    dayLength: lengthOf(t.sun),
    lightLength: lengthOf(t.civil),
    deltaMin,
    alt,
    nextEvent: nextEvent(p),
  };
}

function nextEvent(p) {
  const list = [];
  const maxDoy = daysInYear(state.year);
  for (let off = -1; off <= 2; off++) {
    const doy = state.doy + off;
    if (doy < 1 || doy > maxDoy) continue;
    const dt = dateFromDayOfYear(state.year, doy);
    const t = sunTimesForDate(dt.year, dt.month, dt.day, p.lat, p.lon);
    if (t.civil.state === 'normal') {
      list.push({ at: t.civil.rise, label: 'рассвета' });
      list.push({ at: t.civil.set, label: 'темноты' });
    } else if (t.sun.state === 'normal') {
      list.push({ at: t.sun.rise, label: 'восхода' });
      list.push({ at: t.sun.set, label: 'заката' });
    }
  }
  return list.filter((x) => x.at > state.instant).sort((a, b) => a.at - b.at)[0] || null;
}

/* ---------- отрисовка карточек ---------- */
function statusChip(info) {
  const alt = info.alt;
  let cls = 'is-night';
  let text = 'Темно';
  if (alt >= 0) {
    cls = 'is-day';
    text = 'Светло';
  } else if (alt > -6) {
    cls = 'is-twilight';
    text = 'Сумерки';
  } else if (alt < -18) {
    text = 'Глубокая ночь';
  }
  const deg = `${alt >= 0 ? '+' : '−'}${Math.abs(alt).toFixed(1)}°`.replace('+', alt >= 0 ? '+' : '');
  const next = info.nextEvent
    ? ` · до ${info.nextEvent.label} ${fmtDuration(info.nextEvent.at - state.instant)}`
    : '';
  return `<span class="status ${cls}">${text}, Солнце ${deg}${next}</span>`;
}

function timeCell(ms, key) {
  if (ms == null) return '—';
  const k = localKey(ms);
  let note = '';
  if (k < key) note = '<small>накануне</small>';
  else if (k > key) note = '<small>след. дн.</small>';
  return `${tzTime(ms)}${note}`;
}

function cardHtml(id, p, info, diff) {
  const key = selectedKey();
  const color = id === 'A' ? COLOR_A : COLOR_B;
  const rows = [];

  rows.push(['Светлеет', timeCell(info.t.civil.rise, key), 'конец сумерек']);
  rows.push(['Восход', timeCell(info.t.sun.rise, key), '']);
  rows.push([
    'Солнечный полдень',
    `${tzTime(info.t.solarNoon)}<small>${info.t.noonAltitude >= 0 ? '' : '−'}${Math.abs(info.t.noonAltitude).toFixed(1)}°</small>`,
    '',
  ]);
  rows.push(['Закат', timeCell(info.t.sun.set, key), '']);
  rows.push(['Темнеет', timeCell(info.t.civil.set, key), 'начало сумерек']);

  const rowsHtml = rows
    .map(
      ([label, value, hint]) =>
        `<div class="row"><dt>${label}${hint ? ` <small>${hint}</small>` : ''}</dt><dd>${value}</dd></div>`
    )
    .join('');

  const polarSun = info.t.sun.state !== 'normal';
  const dayLenText =
    info.t.sun.state === 'day' ? '24 ч (полярный день)' :
    info.t.sun.state === 'night' ? '0 ч (полярная ночь)' :
    fmtDuration(info.dayLength);

  return `
    <div class="card-head" data-slot="${id}">
      <span class="dot" style="background:${color}"></span>
      <div class="card-title">
        <h3>${escapeHtml(p.name)}</h3>
        <p>${escapeHtml(p.sub || fmtCoord(p.lat, p.lon))}</p>
      </div>
      ${id === 'B' ? '<button class="card-remove" type="button" data-remove="B" aria-label="Убрать">×</button>' : ''}
    </div>
    ${statusChip(info)}
    <dl class="rows">
      ${rowsHtml}
      <div class="row row-main"><dt>Длина светового дня</dt><dd>${dayLenText}</dd></div>
      <div class="row"><dt>Светлое время (с сумерками)</dt><dd>${
        info.t.civil.state === 'day' ? '24 ч' : fmtDuration(info.lightLength)
      }</dd></div>
      <div class="row"><dt>Изменение за сутки</dt><dd>${
        info.deltaMin == null ? '—' : fmtDeltaMin(info.deltaMin)
      }</dd></div>
    </dl>
    ${diff ? `<div class="card-diff">${diff}</div>` : ''}
  `;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- график ---------- */
const seriesCache = new Map();
let chartKey = '';

const chart = createChart($('chart'), {
  onScrub(doy) {
    stopPlay();
    state.doy = doy;
    syncDayUI();
    update();
  },
});

function yearSeries(p) {
  const key = `${state.year}|${p.lat.toFixed(3)}|${p.lon.toFixed(3)}`;
  const cached = seriesCache.get(key);
  if (cached) return cached;
  const days = yearDays(state.year);
  const values = days.map((d) => {
    const t = sunTimesForDate(state.year, d.month, d.day, p.lat, p.lon);
    return lengthOf(t.sun) / 3600000;
  });
  seriesCache.set(key, values);
  return values;
}

function rebuildChart() {
  const series = [{ id: 'A', name: state.A.name, color: COLOR_A, values: yearSeries(state.A) }];
  if (state.compare && state.B) {
    series.push({ id: 'B', name: state.B.name, color: COLOR_B, values: yearSeries(state.B) });
  }
  chart.build({ year: state.year, days: yearDays(state.year), series, doy: state.doy });
  chart.setCursor(state.doy);
  el.chartLegend.innerHTML = series
    .map((s) => `<span style="color:${s.color}">●</span> ${escapeHtml(s.name)}`)
    .join(' &nbsp; ');
}

/* ---------- глобус ---------- */
let globe = null;
try {
  globe = createGlobe({
    container: el.globeHost,
    initialFocus: { lat: state.A.lat, lon: state.A.lon },
    onPick({ lat, lon }) {
      const slot = state.compare && state.active === 'B' ? 'B' : 'A';
      const near = nearestCity(lat, lon);
      const km = near ? Math.round(near.d) : Infinity;

      // клик рядом с городом — выбираем город, а не безликую точку
      if (near && near.d <= SNAP_KM) {
        const city = near.city;
        const sub =
          km >= 2
            ? `${countryName(city.cc)} · ближайший город, ${km} км от места клика`
            : countryName(city.cc);
        setPoint(
          slot,
          { name: city.name, sub, lat: city.lat, lon: city.lon, cc: city.cc, snapped: km >= 2 },
          { fromGlobe: true }
        );
        return;
      }

      const sub = `${fmtCoord(lat, lon)}${
        near ? ` · ближайший город ${near.city.name}, ${Math.round(near.d)} км` : ''
      }`;
      const short = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
      setPoint(slot, { name: 'Точка на карте', short, sub, lat, lon, cc: null }, { fromGlobe: true });
    },
  });
} catch (err) {
  console.error('WebGL:', err);
  el.globeHost.innerHTML =
    '<div class="globe-fallback">3D-глобус не запустился в этом браузере.<br>Всё остальное работает: выбирайте города поиском, цифры и график справа обновляются.</div>';
}

function nearestCity(lat, lon) {
  const d2r = Math.PI / 180;
  const cp = Math.cos(lat * d2r);
  const px = cp * Math.cos(lon * d2r);
  const py = cp * Math.sin(lon * d2r);
  const pz = Math.sin(lat * d2r);

  let best = null;
  let bestDot = -2;
  for (const c of allCities()) {
    const dot = c.x * px + c.y * py + c.z * pz;
    if (dot > bestDot) {
      bestDot = dot;
      best = c;
    }
  }
  if (!best) return null;
  return { city: best, d: Math.acos(Math.min(1, bestDot)) * 6371 };
}

function setPoint(slot, p, opts = {}) {
  state[slot] = p;
  seriesCache.clear();
  if (slot === 'A') globe?.flyTo(p.lat, p.lon);
  if (opts.fromGlobe) {
    const input = slot === 'A' ? el.inputA : el.inputB;
    input.value = p.name === 'Точка на карте' ? '' : p.name;
  }
  update(true);
}

/* ---------- главное обновление ---------- */
function update(forceChart = false) {
  const d = dateFromDayOfYear(state.year, state.doy);
  state.instant = new Date(d.year, d.month, d.day, Math.floor(state.minute / 60), state.minute % 60, 0, 0).getTime();

  const sp = subsolarPoint(state.instant);
  globe?.setSun(sp.lat, sp.lon);

  const labels = [{ id: 'A', lat: state.A.lat, lon: state.A.lon, color: COLOR_A, label: state.A.short || state.A.name }];
  if (state.compare && state.B) {
    labels.push({ id: 'B', lat: state.B.lat, lon: state.B.lon, color: COLOR_B, label: state.B.short || state.B.name });
  }
  globe?.setPoints(labels);

  // карточки
  const infoA = pointInfo(state.A);
  let infoB = null;
  if (state.compare && state.B) infoB = pointInfo(state.B);

  let diff = null;
  if (infoB) {
    const delta = infoB.dayLength - infoA.dayLength;
    const minDelta = Math.round(Math.abs(delta) / 60000);
    if (minDelta >= 1) {
      diff = delta > 0
        ? `В ${state.B.name} день длиннее на ${fmtDuration(Math.abs(delta))}`
        : `В ${state.B.name} день короче на ${fmtDuration(Math.abs(delta))}`;
    } else {
      diff = `Длина дня почти совпадает`;
    }
  }

  el.cardA.innerHTML = cardHtml('A', state.A, infoA, null);
  el.cardA.classList.toggle('is-active', state.active === 'A');
  if (state.compare && state.B) {
    el.cardB.hidden = false;
    el.cardB.innerHTML = cardHtml('B', state.B, infoB, diff);
    el.cardB.classList.toggle('is-active', state.active === 'B');
  } else if (state.compare) {
    el.cardB.hidden = false;
    el.cardB.innerHTML = `<div class="card-placeholder">Выберите второй город — здесь появятся его цифры и разница с городом A.</div>`;
    el.cardB.classList.toggle('is-active', state.active === 'B');
  } else {
    el.cardB.hidden = true;
  }

  el.globeHint.textContent = state.compare
    ? `Колесо — зум · клик — ближайший город в точку ${state.active}`
    : 'Колесо — зум · клик — ближайший город';

  const key = `${state.year}|${state.A.lat}|${state.A.lon}|${state.compare && state.B ? `${state.B.lat},${state.B.lon}` : ''}`;
  if (forceChart || key !== chartKey) {
    chartKey = key;
    rebuildChart();
  } else {
    chart.setCursor(state.doy);
  }

  el.timeValue.textContent = `${String(Math.floor(state.minute / 60)).padStart(2, '0')}:${String(state.minute % 60).padStart(2, '0')}`;
}

function syncDayUI() {
  const d = dateFromDayOfYear(state.year, state.doy);
  const max = daysInYear(state.year);
  el.daySlider.max = max;
  el.daySlider.value = state.doy;
  el.tbDate.textContent = fmtDateRu(d.year, d.month, d.day);
  el.tbDoy.textContent = `день ${state.doy} из ${max}`;
  el.yearInput.value = state.year;
}

function buildMonths() {
  const n = daysInYear(state.year);
  const starts = yearDays(state.year).filter((d) => d.day === 1);
  el.monthsScale.innerHTML = starts
    .map((m) => {
      const pos = ((m.doy - 1) / (n - 1)) * 100;
      return `<span style="left:${pos}%">${MONTHS_SHORT[m.month]}</span>`;
    })
    .join('');
}

/* ---------- поиск ---------- */
const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[-\s]+/g, ' ').trim();

function localSearch(q) {
  const n = norm(q);
  if (!n) return [];

  const hits = [];
  const consider = (name, nm, en, em, lat, lon, cc, pop, sub) => {
    let rank = -1;
    if (nm.startsWith(n)) rank = 0;
    else if (em.startsWith(n)) rank = 1;
    else if (nm.includes(n)) rank = 2;
    else if (em.includes(n)) rank = 3;
    if (rank < 0) return;
    hits.push({ name, sub, cc, lat, lon, rank, pop });
  };

  // большая база GeoNames: находится почти любой город, в том числе без сети
  for (const c of allCities()) consider(c.name, c.n, c.en, c.ne, c.lat, c.lon, c.cc, c.pop, null);

  // курируемый список: короткие знакомые названия и страны по-русски
  for (const c of CITIES) consider(c.ru, norm(c.ru), c.en, norm(c.en), c.lat, c.lon, c.cc, 0, c.c);

  hits.sort((a, b) => a.rank - b.rank || b.pop - a.pop);

  const out = [];
  for (const h of hits) {
    if (out.length >= 6) break;
    if (out.some((o) => distanceKm(o.lat, o.lon, h.lat, h.lon) < 25)) continue;
    out.push(h);
  }

  return out.map((h) => ({
    name: h.name,
    sub: h.sub || `${countryName(h.cc)} · ${h.lat.toFixed(1)}, ${h.lon.toFixed(1)}`,
    cc: h.cc,
    lat: h.lat,
    lon: h.lon,
  }));
}

async function apiSearch(q, signal) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=ru&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data.results || []).map((r) => ({
    name: r.name,
    sub: [r.admin1, r.country].filter(Boolean).join(', '),
    cc: r.country_code,
    lat: r.latitude,
    lon: r.longitude,
    country: r.country,
    population: r.population,
  }));
}

function ccBadge(cc) {
  const code = (cc || '').slice(0, 2).toUpperCase() || '··';
  return `<span class="cc">${escapeHtml(code)}</span>`;
}

function setupSearch(input, resultsEl, slot) {
  let items = [];
  let timer = 0;
  let ctrl = null;
  let token = 0;

  const close = () => {
    resultsEl.hidden = true;
    resultsEl.innerHTML = '';
  };

  const paint = () => {
    if (!items.length) {
      resultsEl.innerHTML = `<div class="r-empty">Ничего не найдено</div>`;
      resultsEl.hidden = false;
      return;
    }
    resultsEl.innerHTML = items
      .map(
        (it, i) =>
          `<button type="button" data-i="${i}">${ccBadge(it.cc)}<span><span class="r-name">${escapeHtml(
            it.name
          )}</span><span class="r-sub">${escapeHtml(it.sub || '')}</span></span></button>`
      )
      .join('');
    resultsEl.hidden = false;
  };

  const choose = (it) => {
    if (!it) return;
    input.value = it.name;
    close();
    setPoint(slot, {
      name: it.name,
      sub: [it.sub, fmtCoord(it.lat, it.lon)].filter(Boolean).join(' · '),
      lat: it.lat,
      lon: it.lon,
      cc: it.cc,
    });
  };

  input.addEventListener('focus', () => {
    state.active = slot;
  });

  input.addEventListener('input', () => {
    state.active = slot;
    const q = input.value.trim();
    ctrl?.abort();
    clearTimeout(timer);
    const my = ++token;
    if (!q) {
      // стёрли название во второй строке — убираем точку B, но сравнение оставляем
      if (slot === 'B' && state.B) {
        state.B = null;
        seriesCache.clear();
        state.active = 'A';
        update(true);
      }
      items = [];
      close();
      return;
    }
    if (q.length < 2) {
      items = [];
      close();
      return;
    }
    items = localSearch(q);
    paint();

    timer = setTimeout(async () => {
      ctrl = new AbortController();
      try {
        const api = await apiSearch(q, ctrl.signal);
        if (my !== token) return;
        const merged = items.slice();
        for (const r of api) {
          if (!merged.some((m) => distanceKm(m.lat, m.lon, r.lat, r.lon) < 25)) merged.push(r);
        }
        items = merged.slice(0, 8);
        paint();
      } catch {
        /* нет сети — остаются локальные совпадения */
      }
    }, 280);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (items[0]) choose(items[0]);
    } else if (e.key === 'Escape') {
      close();
      input.blur();
    }
  });

  resultsEl.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('button[data-i]');
    if (!btn) return;
    e.preventDefault();
    choose(items[+btn.dataset.i]);
  });

  input.addEventListener('blur', () => setTimeout(close, 120));
}

/* ---------- тема ---------- */
function applyTheme(theme) {
  document.body.dataset.theme = theme;
  el.themeBtn.querySelector('.theme-icon').textContent = theme === 'dark' ? '☾' : '☀';
  el.themeBtn.title = theme === 'dark' ? 'Сейчас тёмная тема' : 'Сейчас светлая тема';
  try {
    localStorage.setItem('gd-theme', theme);
  } catch {}
}

function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem('gd-theme');
  } catch {}
  const prefersLight = window.matchMedia?.('(prefers-color-scheme: light)').matches;
  applyTheme(saved || (prefersLight ? 'light' : 'dark'));
}

/* ---------- проигрывание года ---------- */
let playTimer = 0;
function stopPlay() {
  if (!playTimer) return;
  clearInterval(playTimer);
  playTimer = 0;
  el.playBtn.textContent = '▶';
  el.playBtn.classList.remove('playing');
}
function togglePlay() {
  if (playTimer) return stopPlay();
  el.playBtn.textContent = '⏸';
  el.playBtn.classList.add('playing');
  playTimer = setInterval(() => {
    let d = state.doy + 1;
    if (d > daysInYear(state.year)) d = 1;
    state.doy = d;
    syncDayUI();
    update();
  }, 45);
}

/* ---------- события ---------- */
el.daySlider.addEventListener('input', () => {
  stopPlay();
  state.doy = +el.daySlider.value;
  syncDayUI();
  update();
});

el.timeSlider.addEventListener('input', () => {
  state.minute = +el.timeSlider.value;
  update();
});

el.yearInput.addEventListener('change', () => {
  const y = Math.round(+el.yearInput.value);
  if (!isFinite(y)) return;
  const clamped = Math.max(1900, Math.min(2100, y));
  state.year = clamped;
  state.doy = Math.min(state.doy, daysInYear(state.year));
  seriesCache.clear();
  buildMonths();
  syncDayUI();
  update(true);
});

el.playBtn.addEventListener('click', togglePlay);

el.nowBtn.addEventListener('click', () => {
  stopPlay();
  const n = new Date();
  state.year = n.getFullYear();
  state.doy = doyOf(n.getFullYear(), n.getMonth(), n.getDate());
  state.minute = n.getHours() * 60 + n.getMinutes();
  el.timeSlider.value = state.minute;
  seriesCache.clear();
  buildMonths();
  syncDayUI();
  update(true);
});

el.themeBtn.addEventListener('click', () => {
  applyTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark');
});

el.compareBtn.addEventListener('click', () => {
  state.compare = !state.compare;
  el.searchB.hidden = !state.compare;
  el.compareBtn.textContent = state.compare ? '－ Убрать сравнение' : '＋ Сравнить с другим городом';
  if (state.compare) {
    state.active = 'B';
    setTimeout(() => el.inputB.focus(), 30);
  } else {
    state.active = 'A';
  }
  update(true);
});

el.cards.addEventListener('click', (e) => {
  const rm = e.target.closest('[data-remove]');
  if (rm) {
    state.B = null;
    seriesCache.clear();
    el.inputB.value = '';
    state.active = 'A';
    update(true);
    return;
  }
  const card = e.target.closest('[data-slot]');
  if (card && card.dataset.slot !== state.active) {
    state.active = card.dataset.slot;
    update();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    stopPlay();
    const max = daysInYear(state.year);
    state.doy = Math.max(1, Math.min(max, state.doy + (e.key === 'ArrowRight' ? 1 : -1)));
    syncDayUI();
    update();
  } else if (e.key === ' ') {
    e.preventDefault();
    togglePlay();
  }
});

/* ---------- старт ---------- */
function init() {
  initTheme();
  el.tzName.textContent = state.tz;
  el.timeSlider.value = state.minute;
  buildMonths();
  syncDayUI();
  setupSearch(el.inputA, el.searchA.querySelector('.results'), 'A');
  setupSearch(el.inputB, el.searchB.querySelector('.results'), 'B');
  update(true);
}

init();
