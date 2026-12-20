// Draws the webcam image (mirrored), hand skeletons, and each hand's gesture state.
const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const COLORS = { open: '#9ad0f5', pinch: '#ffd23f', fist: '#ff5d5d', flame: '#ff9a3c', bolt: '#9db4ff', call: '#6ef0d0', rock: '#d58bff' };

export function createDebugOverlay() {
  const wrap = document.createElement('div');
  Object.assign(wrap.style, { position: 'fixed', left: '12px', top: '12px', zIndex: 6, display: 'none',
    font: '12px system-ui,sans-serif', color: '#fff' });
  const canvas = document.createElement('canvas');
  canvas.width = 320; canvas.height = 240;
  Object.assign(canvas.style, { borderRadius: '10px', background: '#000', display: 'block' });
  const info = document.createElement('div');
  Object.assign(info.style, { marginTop: '4px', textShadow: '0 1px 2px #000', whiteSpace: 'pre' });
  wrap.append(canvas, info);
  document.body.appendChild(wrap);
  const ctx = canvas.getContext('2d');

  return {
    setVisible(v) { wrap.style.display = v ? 'block' : 'none'; },
    toggle() { wrap.style.display = wrap.style.display === 'none' ? 'block' : 'none'; },
    // hands: tracker.hands; gestures: { Left: GestureState, Right: GestureState }
    draw(video, hands, gestures, fps) {
      if (wrap.style.display === 'none') return;
      const { width: W, height: H } = canvas;
      ctx.save();
      ctx.translate(W, 0); ctx.scale(-1, 1); // mirror like a mirror
      if (video) ctx.drawImage(video, 0, 0, W, H); else { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); }
      ctx.restore();
      const lines = [`tracking ${fps} fps`];
      for (const h of hands) {
        const st = gestures[h.side]?.state ?? 'open';
        const m = gestures[h.side]?.m;
        ctx.strokeStyle = COLORS[st]; ctx.fillStyle = COLORS[st]; ctx.lineWidth = 2;
        const X = (p) => (1 - p.x) * W, Y = (p) => p.y * H;
        ctx.beginPath();
        for (const [a, b] of BONES) { ctx.moveTo(X(h.points[a]), Y(h.points[a])); ctx.lineTo(X(h.points[b]), Y(h.points[b])); }
        ctx.stroke();
        for (const p of h.points) { ctx.beginPath(); ctx.arc(X(p), Y(p), 2.5, 0, 7); ctx.fill(); }
        lines.push(`${h.side}: ${st}` + (m ? `  gap ${m.pinchGap.toFixed(2)}  curl ${m.curl.toFixed(2)}\n   fingers i${m.idx.toFixed(1)} m${m.mid.toFixed(1)} r${m.ring.toFixed(1)} p${m.pinky.toFixed(1)} together ${m.tipGap.toFixed(2)} thumb ${m.thumb.toFixed(2)}` : ''));
      }
      if (!hands.length) lines.push('no hands seen');
      info.textContent = lines.join('\n');
    },
  };
}
