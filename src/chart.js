import { monthShort, fmtDateShort, fmtDuration } from './geo.js';
import { t } from './i18n.js';

const W = 400;
const H = 176;
const ML = 30;
const MR = 10;
const MT = 12;
const MB = 22;

/**
 * График длины светового дня по всему году.
 * series: [{ id, color, values: number[365|366] (часы), name }]
 */
export function createChart(container, { onScrub }) {
  container.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'chart-wrap';
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.hidden = true;
  wrap.appendChild(tip);
  container.appendChild(wrap);

  let svg = null;
  let days = [];
  let series = [];
  let doy = 1;

  const xOf = (d) => ML + ((d - 1) / Math.max(1, days.length - 1)) * (W - ML - MR);
  const yOf = (h) => H - MB - (Math.max(0, Math.min(24, h)) / 24) * (H - MB - MT);

  function monthTicks() {
    const starts = [];
    days.forEach((d) => {
      if (d.day === 1) starts.push({ doy: d.doy, month: d.month });
    });
    return starts;
  }

  function build({ year, days: dayList, series: s, doy: cur }) {
    days = dayList;
    series = s;
    doy = cur;

    const ticks = monthTicks();
    const grid = [0, 6, 12, 18, 24];

    let out = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${t('chartAria')}">`;

    // сетка
    for (const h of grid) {
      out += `<line x1="${ML}" x2="${W - MR}" y1="${yOf(h)}" y2="${yOf(h)}" class="ch-grid${h === 12 ? ' ch-grid-mid' : ''}"/>`;
      out += `<text x="${ML - 5}" y="${yOf(h) + 3}" class="ch-axis" text-anchor="end">${t('hourTick', { h })}</text>`;
    }
    // границы месяцев
    for (const t of ticks) {
      out += `<line x1="${xOf(t.doy)}" x2="${xOf(t.doy)}" y1="${MT}" y2="${H - MB}" class="ch-month"/>`;
      out += `<text x="${xOf(t.doy) + 3}" y="${H - MB + 13}" class="ch-month-label">${monthShort(t.month)}</text>`;
    }

    // кривые
    for (const ser of series) {
      let d = '';
      ser.values.forEach((v, i) => {
        const x = xOf(i + 1);
        const y = yOf(v);
        d += i === 0 ? `M${x.toFixed(2)},${y.toFixed(2)}` : `L${x.toFixed(2)},${y.toFixed(2)}`;
      });
      out += `<path d="${d}" class="ch-line" style="stroke:${ser.color}"/>`;
      // заливка только у первого ряда
      if (ser === series[0]) {
        out += `<path d="${d}L${xOf(days.length)},${yOf(0)}L${xOf(1)},${yOf(0)}Z" class="ch-area" style="fill:${ser.color}"/>`;
      }
    }

    // курсор
    out += `<g class="ch-cursor-group">`;
    out += `<line class="ch-cursor" x1="0" x2="0" y1="${MT}" y2="${H - MB}"/>`;
    for (const ser of series) {
      out += `<circle class="ch-dot" r="3.6" style="fill:${ser.color}"/>`;
    }
    out += `</g>`;

    // прозрачный слой для событий
    out += `<rect class="ch-hit" x="${ML}" y="${MT}" width="${W - ML - MR}" height="${H - MT - MB}" fill="transparent"/>`;
    out += `</svg>`;

    wrap.querySelector('svg')?.remove();
    wrap.insertAdjacentHTML('afterbegin', out);
    svg = wrap.querySelector('svg');

    placeCursor();
  }

  function placeCursor() {
    if (!svg) return;
    const x = xOf(doy);
    const line = svg.querySelector('.ch-cursor');
    if (line) {
      line.setAttribute('x1', x);
      line.setAttribute('x2', x);
    }
    const dots = svg.querySelectorAll('.ch-dot');
    dots.forEach((dot, i) => {
      const ser = series[i];
      if (!ser) return;
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', yOf(ser.values[Math.max(0, Math.min(ser.values.length - 1, doy - 1))] ?? 0));
    });
  }

  function dayFromClientX(clientX) {
    const rect = svg.getBoundingClientRect();
    const fx = ((clientX - rect.left) / rect.width) * W;
    const n = days.length;
    const t = ((fx - ML) / (W - ML - MR)) * (n - 1) + 1;
    return Math.max(1, Math.min(n, Math.round(t)));
  }

  let dragging = false;

  wrap.addEventListener('pointerdown', (e) => {
    if (!svg) return;
    dragging = true;
    wrap.setPointerCapture?.(e.pointerId);
    const d = dayFromClientX(e.clientX);
    if (d !== doy) onScrub?.(d);
    showTip(e.clientX, d);
  });

  wrap.addEventListener('pointermove', (e) => {
    if (!svg) return;
    if (dragging) {
      const d = dayFromClientX(e.clientX);
      if (d !== doy) onScrub?.(d);
      showTip(e.clientX, d);
    } else {
      showTip(e.clientX, dayFromClientX(e.clientX));
    }
  });

  wrap.addEventListener('pointerup', () => {
    dragging = false;
  });
  wrap.addEventListener('pointerleave', () => {
    dragging = false;
    tip.hidden = true;
  });

  function showTip(clientX, d) {
    if (!svg) return;
    const rect = wrap.getBoundingClientRect();
    const day = days[d - 1];
    if (!day) return;
    const rows = series
      .map((s) => {
        const v = s.values[d - 1];
        return `<div class="tip-row"><span class="tip-dot" style="background:${s.color}"></span>${
          series.length > 1 ? `<span class="tip-name">${s.name}</span>` : ''
        }<b>${fmtDuration(v * 3600000)}</b></div>`;
      })
      .join('');
    tip.innerHTML = `<div class="tip-date">${fmtDateShort(day.month, day.day)}</div>${rows}`;
    tip.hidden = false;
    const x = ((xOf(d) / W) * rect.width) | 0;
    tip.style.left = `${Math.max(4, Math.min(rect.width - tip.offsetWidth - 4, x - tip.offsetWidth / 2))}px`;
    tip.style.top = '2px';
  }

  return {
    build,
    setCursor(d) {
      doy = d;
      placeCursor();
    },
    getWidth() {
      return W;
    },
  };
}
