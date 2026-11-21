// The speed graph on the results page: wpm and raw for every second, with a mark
// on seconds that had mistakes. graphModel() is pure (numbers in, coordinates out);
// drawGraph() only turns that model into SVG elements.

const SVG = 'http://www.w3.org/2000/svg';

// Round numbers for the vertical axis: at most 5 steps, the top is a multiple of the step.
export function niceScale(maxValue) {
  const m = Math.max(maxValue, 10);
  const step = [10, 20, 25, 50, 100, 200, 250, 500].find((s) => Math.ceil(m / s) <= 5) ?? 1000;
  const top = Math.ceil(m / step) * step;
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return { top, ticks };
}

// Wrong keypresses in each second of the test. events: [{ t, correct }].
export function errorsPerSecond(events, seconds) {
  const counts = new Array(seconds).fill(0);
  for (const e of events) {
    const i = Math.floor(e.t / 1000);
    if (!e.correct && i >= 0 && i < seconds) counts[i] += 1;
  }
  return counts;
}

const f = (n) => n.toFixed(1);

// series: [{ second, wpm, raw }] from the engine. errors: one count per second.
export function graphModel(series, errors, size = {}) {
  const { width = 640, height = 190, left = 40, right = 12, top = 12, bottom = 26 } = size;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const n = series.length;
  const { top: yMax, ticks } = niceScale(Math.max(0, ...series.flatMap((p) => [p.wpm, p.raw])));
  const x = (i) => (n === 1 ? left + plotW / 2 : left + (plotW * i) / (n - 1));
  const y = (v) => top + plotH * (1 - v / yMax);
  const line = (key) => series.map((p, i) => `${i === 0 ? 'M' : 'L'}${f(x(i))} ${f(y(p[key]))}`).join(' ');
  const every = Math.max(1, Math.ceil(n / 8));
  return {
    width,
    height,
    plot: { left, right: width - right, top, bottom: top + plotH },
    yTicks: ticks.map((v) => ({ y: y(v), label: String(v) })),
    xTicks: series.flatMap((p, i) => (i % every === 0 ? [{ x: x(i), label: String(p.second) }] : [])),
    wpm: line('wpm'),
    raw: line('raw'),
    errors: series.flatMap((p, i) => (errors[i] > 0 ? [{ x: x(i), y: y(p.raw), count: errors[i] }] : [])),
  };
}

function node(name, attrs, text) {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

export function drawGraph(svg, model) {
  const { width, height, plot } = model;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const parts = [];
  for (const t of model.yTicks) {
    parts.push(node('line', { class: 'grid', x1: plot.left, x2: plot.right, y1: t.y, y2: t.y }));
    parts.push(node('text', { class: 'tick', x: plot.left - 8, y: t.y + 4, 'text-anchor': 'end' }, t.label));
  }
  for (const t of model.xTicks) {
    parts.push(node('text', { class: 'tick', x: t.x, y: plot.bottom + 18, 'text-anchor': 'middle' }, t.label));
  }
  parts.push(node('path', { class: 'line raw', d: model.raw }));
  parts.push(node('path', { class: 'line wpm', d: model.wpm }));
  for (const e of model.errors) {
    const r = 3.5;
    parts.push(node('path', { class: 'miss', d: `M${f(e.x - r)} ${f(e.y - r)} L${f(e.x + r)} ${f(e.y + r)} M${f(e.x + r)} ${f(e.y - r)} L${f(e.x - r)} ${f(e.y + r)}` }));
  }
  svg.replaceChildren(...parts);
}
