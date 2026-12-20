// Mouse stand-in for the pinch: hold the RIGHT button and drag to draw a slice, release to cut.
// (Left-drag turns the camera, see lookControl.js.)
export function bindMouseSlice(el, { onBegin, onMove, onEnd }) {
  let down = false;
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 2) return;
    down = true;
    el.setPointerCapture(e.pointerId);
    onBegin(e.clientX / innerWidth, e.clientY / innerHeight);
  });
  el.addEventListener('pointermove', (e) => { if (down) onMove(e.clientX / innerWidth, e.clientY / innerHeight); });
  el.addEventListener('pointerup', (e) => { if (down && e.button === 2) { down = false; onEnd(); } });
}
