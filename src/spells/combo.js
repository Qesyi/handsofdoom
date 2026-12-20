import { config } from '../data/config.js';

// Watches the hands for the spell-switching sign combos (config.skills.combos). Every combo starts with the
// same first sign (rock-on). Each following sign has to be held for `dwell` seconds (so signs that the hand
// merely passes through do not count) and reached within `stepTime`. While a combo is under way `locked` is
// true: the game pauses turning, slicing and spells so passing through a fist does not do anything else.
export class ComboTracker {
  constructor() { this.reset(); }
  reset() {
    this.side = null; // hand doing the combo
    this.matched = []; // signs completed so far
    this.cands = []; // skills still possible
    this.t = 0;
    this.pending = null; this.pendT = 0;
    this.failed = this.failed ?? 0; // brief flag for the HUD after a miss
  }
  get active() { return this.side !== null; }
  get locked() { return this.side !== null; }
  get step() { return this.matched.length; }

  // states: { Left: 'fist'|..., Right: ... } for visible hands only.
  // Returns the name of a skill on the frame its combo completes, else null.
  update(dt, states) {
    const k = config.skills, combos = k.combos;
    this.failed = Math.max(0, this.failed - dt);
    const first = Object.values(combos)[0][0];
    if (!this.active) {
      for (const side of ['Left', 'Right']) {
        if (states[side] !== first) continue;
        if (this.pending !== side) { this.pending = side; this.pendT = 0; }
        this.pendT += dt;
        if (this.pendT >= k.dwell) {
          this.side = side; this.matched = [first]; this.cands = Object.keys(combos); this.t = k.stepTime; this.pending = null; this.pendT = 0;
        }
        return null;
      }
      this.pending = null; this.pendT = 0;
      return null;
    }
    const st = states[this.side];
    if (st === undefined) { this.reset(); this.failed = 0.6; return null; } // hand lost
    this.t -= dt;
    const n = this.matched.length;
    const wanted = this.cands.filter((c) => combos[c][n] === st);
    if (st !== this.matched[n - 1] && wanted.length) {
      if (this.pending !== st) { this.pending = st; this.pendT = 0; }
      this.pendT += dt;
      if (this.pendT >= k.dwell) {
        this.matched.push(st);
        this.cands = wanted;
        this.pending = null; this.pendT = 0;
        this.t = k.stepTime;
        const done = this.cands.find((c) => combos[c].length === this.matched.length);
        if (done) { this.reset(); return done; }
      }
    } else if (st !== this.matched[n - 1]) { this.pending = null; this.pendT = 0; }
    if (this.t <= 0) { this.reset(); this.failed = 0.6; }
    return null;
  }
}
