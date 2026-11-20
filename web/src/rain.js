// Rain mode: soft streaks falling behind the page, drawn on a canvas.
// stepDrops() is pure (positions in, positions out) so it can be tested;
// createRain() is the small part that touches the canvas and the animation frame.

export function makeDrops(count, width, height, rng = Math.random) {
  return Array.from({ length: count }, () => ({
    x: rng() * width,
    y: rng() * height,
    len: 12 + rng() * 26,
    speed: 260 + rng() * 360, // pixels per second
    alpha: 0.06 + rng() * 0.14,
  }));
}

// Moves every drop down by speed * dt seconds; a drop that has left the bottom reappears above the top.
export function stepDrops(drops, dt, width, height, rng = Math.random) {
  return drops.map((d) => {
    const y = d.y + d.speed * dt;
    return y - d.len > height ? { ...d, y: -d.len, x: rng() * width } : { ...d, y };
  });
}

export function createRain(canvas) {
  const ctx = canvas.getContext('2d');
  let drops = [];
  let frame = null;
  let last = 0;
  let width = 0;
  let height = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drops = makeDrops(Math.round(width / 14), width, height);
  }

  function draw(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    drops = stepDrops(drops, dt, width, height);
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (const d of drops) {
      ctx.strokeStyle = `rgba(232, 222, 200, ${d.alpha})`;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.12, d.y - d.len);
      ctx.stroke();
    }
    frame = requestAnimationFrame(draw);
  }

  return {
    start() {
      if (frame !== null) return;
      resize();
      window.addEventListener('resize', resize);
      last = performance.now();
      frame = requestAnimationFrame(draw);
    },
    stop() {
      if (frame === null) return;
      cancelAnimationFrame(frame);
      frame = null;
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    },
  };
}
