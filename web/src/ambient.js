// Ambience: soft particles behind the page, drawn on a canvas. Rain, snow, embers or stars.
// makeParticles() and stepParticles() are pure (state in, state out) so they can be tested;
// createAmbient() is the small part that touches the canvas and the animation frame.

import { makeDrops, stepDrops } from './rain.js';

export const KINDS = ['off', 'rain', 'snow', 'embers', 'stars'];

// How many particles fit a screen of this width.
export function countFor(kind, width) {
  const per = { rain: 14, snow: 9, embers: 30, stars: 12 }[kind];
  return per ? Math.max(1, Math.round(width / per)) : 0;
}

export function makeParticles(kind, count, width, height, rng = Math.random) {
  if (kind === 'rain') return makeDrops(count, width, height, rng);
  return Array.from({ length: count }, () => {
    const p = { x: rng() * width, y: rng() * height, phase: rng() * Math.PI * 2 };
    if (kind === 'snow') return { ...p, r: 1 + rng() * 2.2, vy: 28 + rng() * 52, sway: 12 + rng() * 22, rate: 0.4 + rng() * 0.8, alpha: 0.18 + rng() * 0.4 };
    if (kind === 'embers') return { ...p, r: 0.8 + rng() * 1.8, vy: 22 + rng() * 60, sway: 10 + rng() * 26, rate: 0.6 + rng() * 1.2, alpha: 0.2 + rng() * 0.5 };
    return { ...p, r: 0.6 + rng() * 1.5, vy: 0, sway: 0, rate: 0.5 + rng() * 1.6, alpha: 0.25 + rng() * 0.5 }; // stars
  });
}

// Moves every particle on by dt seconds. Snow falls, embers rise, stars only twinkle.
export function stepParticles(kind, list, dt, width, height, rng = Math.random) {
  if (kind === 'rain') return stepDrops(list, dt, width, height, rng);
  return list.map((p) => {
    const phase = p.phase + p.rate * dt;
    if (kind === 'stars') return { ...p, phase };
    const x = p.x + Math.sin(phase) * p.sway * dt;
    if (kind === 'snow') {
      const y = p.y + p.vy * dt;
      return y - p.r > height ? { ...p, phase, y: -p.r, x: rng() * width } : { ...p, phase, x, y };
    }
    const y = p.y - p.vy * dt; // embers
    return y + p.r < 0 ? { ...p, phase, y: height + p.r, x: rng() * width } : { ...p, phase, x, y };
  });
}

// The brightness of one particle right now (stars twinkle between about 10% and 100% of their alpha).
export function alphaOf(kind, p) {
  return kind === 'stars' ? p.alpha * (0.55 + 0.45 * Math.sin(p.phase)) : p.alpha;
}

export function createAmbient(canvas) {
  const ctx = canvas.getContext('2d');
  let kind = 'off';
  let list = [];
  let frame = null;
  let last = 0;
  let width = 0;
  let height = 0;
  let rgb = '232, 222, 200';

  // The colour comes from the theme: embers use the accent, everything else the text colour.
  function readColour() {
    const style = getComputedStyle(document.body);
    const name = kind === 'embers' ? '--gold-rgb' : '--text-rgb';
    rgb = style.getPropertyValue(name).trim() || rgb;
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    list = makeParticles(kind, countFor(kind, width), width, height);
  }

  function draw(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    list = stepParticles(kind, list, dt, width, height);
    ctx.clearRect(0, 0, width, height);
    if (kind === 'rain') {
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      for (const d of list) {
        ctx.strokeStyle = `rgba(${rgb}, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.12, d.y - d.len);
        ctx.stroke();
      }
    } else {
      for (const p of list) {
        ctx.fillStyle = `rgba(${rgb}, ${alphaOf(kind, p)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    frame = requestAnimationFrame(draw);
  }

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    window.removeEventListener('resize', resize);
    ctx.clearRect(0, 0, width, height);
  }

  return {
    // Switches to another kind ('off' clears the screen). Also call it again after a theme change.
    set(next) {
      stop();
      kind = next;
      if (kind === 'off') return;
      readColour();
      resize();
      window.addEventListener('resize', resize);
      last = performance.now();
      frame = requestAnimationFrame(draw);
    },
  };
}
