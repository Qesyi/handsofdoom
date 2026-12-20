import { config } from '../data/config.js';

// Pure game rules: score, combo, timer, best score. No DOM and no 3D, so it is easy to test.
export class Game {
  constructor() { this.state = 'playing'; this.mapId = null; this.mode = 'sandbox'; this.start(null, 'sandbox'); }

  start(mapId, mode) {
    this.mapId = mapId;
    this.mode = mode;
    this.state = 'playing'; // 'playing' | 'over'
    this.score = 0;
    this.pieces = 0;
    this.chain = 0;
    this.mult = 1;
    this.clock = 0;
    this.lastHit = -Infinity;
    this.timeLeft = mode === 'timed' ? config.modes.timed.seconds : null;
    this.best = this.loadBest();
    this.newBest = false;
    this.justEnded = false;
  }

  // Called with the 'destroyed' event detail. Returns what was awarded, or null.
  onDestroyed({ count, points, structures }) {
    if (this.state !== 'playing' || !count) return null;
    const s = config.scoring;
    this.chain = this.clock - this.lastHit <= s.comboWindow ? this.chain + 1 : 1;
    this.mult = Math.min(s.maxMult, 1 + (this.chain - 1) * s.multStep);
    const big = count >= s.bigCut.pieces;
    const gained = Math.round(points * this.mult * (1 + s.multiStructureBonus * Math.max(0, structures - 1)) * (big ? 1 + s.bigCut.bonus : 1));
    this.score += gained;
    this.pieces += count;
    this.lastHit = this.clock;
    return { gained, mult: this.mult, chain: this.chain, big };
  }

  // Slow trickle of points (burning). Fractions accumulate; the score shown is rounded.
  addPoints(n) { if (this.state === 'playing') this.score += n; }

  update(dt) {
    this.justEnded = false;
    if (this.state !== 'playing') return;
    this.clock += dt;
    if (this.clock - this.lastHit > config.scoring.comboWindow) { this.chain = 0; this.mult = 1; }
    if (this.timeLeft !== null) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) this.end();
    }
  }

  end() {
    this.timeLeft = 0;
    this.state = 'over';
    this.score = Math.round(this.score);
    this.justEnded = true;
    if (this.score > this.best) { this.newBest = true; this.best = this.score; this.saveBest(); }
  }

  // 1 right after a hit, falling to 0 as the combo window runs out
  comboLeft() { return this.chain ? Math.max(0, 1 - (this.clock - this.lastHit) / config.scoring.comboWindow) : 0; }

  _key() { return `slice-best-${this.mapId}-${this.mode}`; }
  loadBest() { try { return Number(localStorage.getItem(this._key())) || 0; } catch { return 0; } }
  saveBest() { try { localStorage.setItem(this._key(), String(this.best)); } catch { /* storage unavailable */ } }
}
