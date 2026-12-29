import { maps } from '../data/maps/index.js';
import { config } from '../data/config.js';
import { spellsHtml } from './signs.js';

// Map select menu: shown on start, reopened with Esc or the Menu button.
// extras: { toggleMute: () => boolean (returns new muted state), isMuted: () => boolean, homeUrl }
export function createMenu(onPick, initialMode = 'sandbox', extras = {}) {
  let mode = initialMode;
  const style = document.createElement('style');
  style.textContent = `
    #menu{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;
      background:rgba(8,12,24,.82);color:#fff;font:16px system-ui,sans-serif;z-index:10}
    #menu.hidden{display:none}
    #menu h1{margin:0;font-size:34px;letter-spacing:.5px}
    #menu .tabs{display:flex;gap:8px}
    #menu .tab{padding:8px 20px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:transparent;color:#fff;font:inherit;font-weight:600;cursor:pointer}
    #menu .tab.on{background:#78dcff;color:#04101c;border-color:#78dcff}
    #menu .pane{display:flex;flex-direction:column;align-items:center;gap:20px;max-width:900px;max-height:60vh;overflow:auto;padding:0 8px}
    #menu .pane[hidden]{display:none}
    #menu .credit{opacity:.5;font-size:12px;letter-spacing:.12em;text-transform:uppercase}
    #menu .foot{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
    #menu .foot button,#menu .foot a{padding:10px 20px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff;font:600 15px system-ui,sans-serif;cursor:pointer;text-decoration:none}
    #menu .foot button:hover,#menu .foot a:hover{background:rgba(255,255,255,.2)}
    #menu .spells{max-width:760px;text-align:left;line-height:1.55}
    #menu .spells p{margin:0 0 14px}
    #menu .spells .small{opacity:.7;font-size:14px}
    #menu .spells .combos{display:grid;gap:10px;margin:6px 0 16px}
    #menu .spells .row{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 14px;border-radius:14px;background:rgba(255,255,255,.07)}
    #menu .spells .nm{min-width:140px;font-weight:800;font-size:17px}
    #menu .spells .chain{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    #menu .spells .ar{opacity:.6}
    #menu .chip{display:inline-flex;align-items:center;gap:6px;background:rgba(120,140,220,.22);border-radius:999px;padding:3px 12px 3px 4px;font-size:14px;font-weight:600;vertical-align:middle}
    #menu .chip svg{width:28px;height:28px}
    #menu .hand .palm{fill:#1b2656;stroke:#5b6cb0;stroke-width:2}
    #menu .hand .up{fill:#78dcff}#menu .hand .down{fill:#2c3a74}#menu .hand .hot{fill:#ffd23f}
    #menu .cards{display:flex;gap:16px;flex-wrap:wrap;justify-content:center;padding:0 16px}
    #menu button.card{width:230px;padding:18px;border-radius:14px;border:1px solid rgba(255,255,255,.2);
      background:rgba(255,255,255,.08);color:#fff;text-align:left;cursor:pointer;font:inherit}
    #menu button.card:hover{background:rgba(255,255,255,.18)}
    #menu .card b{display:block;font-size:19px;margin-bottom:6px}
    #menu .card span{opacity:.75;font-size:14px}
    #menu .modes{display:flex;gap:10px}
    #menu .mode{padding:10px 18px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:transparent;color:#fff;font:inherit;cursor:pointer}
    #menu .mode.on{background:#fff;color:#0b1020;font-weight:600}
    #menu .hint{opacity:.65;font-size:14px;margin-top:-12px}
    #menuBtn{position:fixed;top:12px;right:12px;z-index:5;padding:8px 14px;border-radius:10px;border:0;
      background:rgba(0,0,0,.45);color:#fff;font:14px system-ui,sans-serif;cursor:pointer}`;
  document.head.appendChild(style);

  const menu = document.createElement('div');
  menu.id = 'menu';
  menu.innerHTML = `<h1>Menu</h1>
    <div class="tabs" role="tablist"><button class="tab on" role="tab" data-t="maps">Maps</button><button class="tab" role="tab" data-t="spells">Spells</button></div>
    <div class="pane" data-p="maps"><div class="modes"></div><div class="hint"></div><div class="cards"></div></div>
    <div class="pane spells" data-p="spells" hidden>${spellsHtml()}</div>
    <div class="foot"><button class="gfx"></button><button class="mute"></button><a class="home" href="${extras.homeUrl ?? 'index.html'}">Back to homescreen</a><button class="close">Resume</button></div>
    <div class="credit">A game by Ameer Aqasyah</div>`;
  for (const t of menu.querySelectorAll('.tab')) t.addEventListener('click', () => {
    menu.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
    menu.querySelectorAll('.pane').forEach((p) => { p.hidden = p.dataset.p !== t.dataset.t; });
  });
  const gfxBtn = menu.querySelector('.gfx');
  const refreshGfx = () => { gfxBtn.textContent = 'Graphics: ' + (extras.getQuality?.() ?? '-'); };
  gfxBtn.addEventListener('click', () => { extras.cycleQuality?.(); refreshGfx(); });
  refreshGfx();
  const muteBtn = menu.querySelector('.mute');
  const refreshMute = () => { muteBtn.textContent = extras.isMuted?.() ? 'Sound: off (unmute)' : 'Sound: on (mute)'; };
  muteBtn.addEventListener('click', () => { extras.toggleMute?.(); refreshMute(); });
  menu.querySelector('.close').addEventListener('click', () => hide());
  const modesEl = menu.querySelector('.modes'), hintEl = menu.querySelector('.hint');
  const renderModes = () => {
    modesEl.innerHTML = '';
    for (const [id, m] of Object.entries(config.modes)) {
      const b = document.createElement('button');
      b.className = 'mode' + (id === mode ? ' on' : '');
      b.textContent = id === 'timed' ? `${m.label} (${m.seconds}s)` : m.label;
      b.addEventListener('click', () => { mode = id; renderModes(); });
      modesEl.appendChild(b);
    }
    hintEl.textContent = config.modes[mode].blurb;
  };
  renderModes();
  const cards = menu.querySelector('.cards');
  for (const m of maps) {
    const b = document.createElement('button');
    b.className = 'card';
    b.innerHTML = `<b>${m.name}</b><span>${m.blurb}</span>`;
    b.addEventListener('click', () => { hide(); onPick(m.id, mode); });
    cards.appendChild(b);
  }
  document.body.appendChild(menu);

  const btn = document.createElement('button');
  btn.id = 'menuBtn';
  btn.textContent = '\u2699 Menu (Esc)';
  btn.addEventListener('click', show);
  document.body.appendChild(btn);

  function show() { refreshMute(); menu.classList.remove('hidden'); }
  function hide() { menu.classList.add('hidden'); }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.classList.contains('hidden') ? show() : hide(); });
  return { show, hide, isOpen: () => !menu.classList.contains('hidden'), getMode: () => mode };
}
