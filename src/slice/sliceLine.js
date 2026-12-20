import { config } from '../data/config.js';

// Full-screen 2D canvas on top of the 3D view that draws the glowing blade line.
// Shows the live stroke while pinching, and flashes then fades finished strokes.
export function createSliceLine() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 4 });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const fading = []; // { points, t0 }

  function resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  addEventListener('resize', resize);

  const [r, g, b] = config.slice.color;
  const trace = (pts) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x * innerWidth, p.y * innerHeight) : ctx.moveTo(p.x * innerWidth, p.y * innerHeight)));
  };
  function blade(pts, alpha, width) {
    if (pts.length < 2) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    trace(pts); ctx.strokeStyle = `rgba(${r},${g},${b},${0.18 * alpha})`; ctx.lineWidth = width * 4; ctx.stroke();
    trace(pts); ctx.strokeStyle = `rgba(${r},${g},${b},${0.55 * alpha})`; ctx.lineWidth = width * 1.8; ctx.stroke();
    trace(pts); ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = width * 0.7; ctx.stroke();
  }

  return {
    // Hand a finished stroke over so it flashes and fades out.
    flash(points) { if (points?.length > 1) fading.push({ points, t0: performance.now() }); },
    // live: current stroke points (or null); cursor: {x,y} screen fraction of the fingertip (or null)
    draw(live, cursor, cursorColor = null) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const now = performance.now();
      for (let i = fading.length - 1; i >= 0; i--) {
        const f = fading[i];
        const t = (now - f.t0) / config.slice.fadeMs;
        if (t >= 1) { fading.splice(i, 1); continue; }
        blade(f.points, 1 - t, 8 * (1 + t * 0.6)); // brightens, swells slightly, fades
      }
      if (live?.length) blade(live, 1, 8);
      if (cursor) {
        ctx.beginPath();
        ctx.arc(cursor.x * innerWidth, cursor.y * innerHeight, live ? 9 : 6, 0, 7);
        ctx.fillStyle = cursorColor ?? (live ? 'rgba(255,255,255,.95)' : `rgba(${r},${g},${b},.55)`);
        ctx.fill();
      }
    },
  };
}
