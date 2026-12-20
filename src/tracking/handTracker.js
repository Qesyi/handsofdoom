import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { config } from '../data/config.js';

// Webcam + MediaPipe. Outputs plain data only: game code never touches MediaPipe.
// hands: [{ side: 'Left'|'Right', points: [{x,y,z} x21] }]  (x,y normalized 0..1, image space, NOT mirrored)
export class HandTracker {
  constructor() {
    this.video = null;
    this.landmarker = null;
    this.hands = [];
    this.running = false;
    this.lastVideoTime = -1;
    this.fps = 0;
    this._frames = 0;
    this._fpsT = performance.now();
    this._smooth = {}; // per side, previous smoothed points
  }

  async start() {
    const t = config.tracking;
    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.muted = true;
    this.video.srcObject = await navigator.mediaDevices.getUserMedia({
      video: { width: t.video.width, height: t.video.height, facingMode: 'user' },
      audio: false,
    });
    await this.video.play();

    const fileset = await FilesetResolver.forVisionTasks(t.wasmPath);
    const make = (modelAssetPath, delegate) => HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath, delegate },
      runningMode: 'VIDEO',
      numHands: t.numHands,
    });
    const models = [t.modelLocal, t.modelRemote];
    let lastErr;
    for (const m of models) {
      for (const delegate of ['GPU', 'CPU']) {
        try { this.landmarker = await make(m, delegate); lastErr = null; break; } catch (e) { lastErr = e; }
      }
      if (this.landmarker) break;
    }
    if (!this.landmarker) throw lastErr ?? new Error('Could not load hand model');
    this.running = true;
  }

  // Call once per rendered frame. Cheap when the camera has no new frame.
  update() {
    if (!this.running || this.video.readyState < 2) return;
    if (this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.video.currentTime;
    const res = this.landmarker.detectForVideo(this.video, performance.now());

    const seen = new Set();
    this.hands = res.landmarks.map((pts, i) => {
      // MediaPipe reports handedness as seen by the camera; since the image is not mirrored here,
      // swap so that "Right" means the user's right hand.
      const raw = res.handedness[i]?.[0]?.categoryName ?? 'Right';
      const side = raw === 'Left' ? 'Right' : 'Left';
      seen.add(side);
      const prev = this._smooth[side];
      const a = config.tracking.smoothing;
      const points = pts.map((p, k) => prev
        ? { x: prev[k].x + (p.x - prev[k].x) * a, y: prev[k].y + (p.y - prev[k].y) * a, z: p.z }
        : { x: p.x, y: p.y, z: p.z });
      this._smooth[side] = points;
      return { side, points };
    });
    for (const s of Object.keys(this._smooth)) if (!seen.has(s)) delete this._smooth[s];

    this._frames++;
    const now = performance.now();
    if (now - this._fpsT >= 1000) { this.fps = this._frames; this._frames = 0; this._fpsT = now; }
  }

  stop() {
    this.running = false;
    this.video?.srcObject?.getTracks().forEach((t) => t.stop());
    this.landmarker?.close();
  }
}
