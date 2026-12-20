import { config } from '../data/config.js';

// Little hand diagrams (finger up = bright bar) and the spell-combo help shown in the Menu's Spells tab.
// The combos are read from config.skills, so this help never goes out of date.
const hand = (f, extra = '') => {
  const x = [14, 30, 44, 58, 72], top = [46, 14, 8, 14, 28], base = 70;
  let s = '<svg class="hand" viewBox="0 0 96 96" aria-hidden="true"><rect class="palm" x="14" y="52" width="64" height="38" rx="14"/>';
  f.forEach((up, i) => {
    const w = i === 0 ? 11 : 12, h = up ? base - top[i] : 20, y = up ? top[i] : 40;
    s += i === 0 && up
      ? `<rect class="up" x="2" y="46" width="${w}" height="22" rx="6" transform="rotate(-25 8 56)"/>`
      : `<rect class="${up ? 'up' : 'down'}" x="${x[i] - w / 2 + 6}" y="${y}" width="${w}" height="${h}" rx="6"/>`;
  });
  return s + extra + '</svg>';
};
// [thumb, index, middle, ring, pinky]
const SIGNS = {
  pinch: { name: 'Pinch', svg: hand([1, 1, 0, 0, 0], '<circle class="hot" cx="26" cy="40" r="7"/>') },
  fist: { name: 'Fist', svg: hand([0, 0, 0, 0, 0]) },
  flame: { name: 'Two fingers', svg: hand([0, 1, 1, 0, 0]) },
  rock: { name: 'Rock on', svg: hand([0, 1, 0, 0, 1]) },
  open: { name: 'Open palm', svg: hand([1, 1, 1, 1, 1]) },
  bolt: { name: 'Three fingers', svg: hand([0, 1, 1, 1, 0]) },
};
const chip = (k) => `<span class="chip">${SIGNS[k].svg}${SIGNS[k].name}</span>`;

export function spellsHtml() {
  const info = config.skills.info;
  const rows = Object.entries(config.skills.combos).map(([id, seq]) =>
    `<div class="row"><div class="nm">${info[id].icon} ${info[id].name}</div><div class="chain">${seq.map((k, i) => (i ? '<span class="ar">\u2192</span>' : '') + chip(k)).join('')}</div></div>`).join('');
  return `
    <p>Slicing is always on: ${chip('pinch')} and move to draw a blade line, open your hand to cut. ${chip('fist')} and drag to turn around.</p>
    <p>One spell is <b>active</b> at a time (shown bottom right). Cast it by holding ${chip(config.skills.castSign)}. To change the active spell, make its combo: each sign held for a moment, one after another within a couple of seconds.</p>
    <div class="combos">${rows}</div>
    <p class="small">No webcam? Keys 1-4 pick the spell, hold F to cast it with the mouse, left-drag turns, right-drag slices.</p>`;
}
