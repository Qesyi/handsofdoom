// Score, combo, timer, floating "+points" popups and the end-of-round screen.
export function createHud({ onRestart, onMenu }) {
  const style = document.createElement('style');
  style.textContent = `
    #hud{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:5;text-align:center;color:#fff;
      font:600 15px system-ui,sans-serif;text-shadow:0 2px 6px rgba(0,0,0,.55);pointer-events:none}
    #hud .score{font-size:42px;font-weight:800;line-height:1}
    #hud .timer{font-size:22px;margin-top:2px}
    #hud .timer.low{color:#ff7b7b}
    #hud .combo{margin-top:6px;font-size:20px;color:#ffd23f;min-height:26px}
    #hud .burn{margin-top:4px;font-size:16px;color:#ff9a3c;min-height:20px}
    #hud .bar{width:130px;height:5px;margin:3px auto 0;border-radius:3px;background:rgba(255,255,255,.2);overflow:hidden}
    #hud .bar i{display:block;height:100%;background:#ffd23f;width:0}
    .pop{position:fixed;z-index:5;pointer-events:none;color:#fff;font:800 28px system-ui,sans-serif;
      text-shadow:0 2px 8px rgba(0,0,0,.7);transform:translate(-50%,-50%);animation:popup 1.1s ease-out forwards;white-space:nowrap}
    .pop small{display:block;font-size:15px;color:#ffd23f;text-align:center}
    @keyframes popup{0%{opacity:0;margin-top:0;scale:.6}15%{opacity:1;scale:1.15}100%{opacity:0;margin-top:-90px;scale:1}}
    #results{position:fixed;inset:0;z-index:9;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;
      background:rgba(8,12,24,.78);color:#fff;font:16px system-ui,sans-serif;text-align:center}
    #results h2{margin:0;font-size:34px}
    #results .big{font-size:64px;font-weight:800}
    #results .row{display:flex;gap:12px;margin-top:14px}
    #results button,#hudBtns button{padding:10px 18px;border-radius:12px;border:0;background:rgba(255,255,255,.18);color:#fff;font:600 15px system-ui,sans-serif;cursor:pointer}
    #results button:hover,#hudBtns button:hover{background:rgba(255,255,255,.3)}
    #hudBtns{position:fixed;top:12px;left:12px;z-index:5;display:none}
    #spellbar{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:5;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;
      font:600 13px system-ui,sans-serif;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.7)}
    #spellbar .seals{display:flex;gap:10px;opacity:0;transition:opacity .15s}
    #spellbar .seals.on{opacity:1}
    #spellbar .seal{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:24px;
      background:rgba(0,0,0,.45);border:2px solid rgba(255,255,255,.25);transition:all .12s}
    #spellbar .seal.done{background:rgba(255,190,60,.85);border-color:#fff;transform:scale(1.12)}
    #spellbar .seals.fail .seal{border-color:#ff5d5d}
    #skillbox{position:fixed;right:18px;bottom:18px;z-index:5;pointer-events:none;min-width:150px;padding:10px 14px;border-radius:14px;
      background:rgba(0,0,0,.45);color:#fff;font:600 14px system-ui,sans-serif;text-shadow:0 1px 4px rgba(0,0,0,.6);transition:transform .15s,background .15s}
    #skillbox.pulse{transform:scale(1.12);background:rgba(255,190,60,.55)}
    #skillbox small{display:block;font-weight:500;font-size:11px;opacity:.7;letter-spacing:.06em;text-transform:uppercase}
    #skillbox .name{font-size:20px;font-weight:800;margin-top:2px}
    #skillbox .quake{height:5px;margin-top:6px;border-radius:3px;background:rgba(255,255,255,.2);overflow:hidden;display:none}
    #skillbox .quake i{display:block;height:100%;width:100%;background:#c9a16a}
    #skillbox .quake.ready i{background:#ffd23f}
    #spellbar .held{min-height:16px;color:#9fe6ff}
    #flash{position:fixed;inset:0;z-index:4;background:#dfe8ff;opacity:0;pointer-events:none}`;
  document.head.appendChild(style);

  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.innerHTML = '<div class="score">0</div><div class="timer"></div><div class="combo"></div><div class="burn"></div><div class="bar"><i></i></div>';
  document.body.appendChild(hud);
  const $ = (q) => hud.querySelector(q);

  const bar = document.createElement('div');
  bar.id = 'spellbar';
  bar.innerHTML = '<div class="held"></div><div class="seals"></div>';
  document.body.appendChild(bar);
  const skillEl = document.createElement('div');
  skillEl.id = 'skillbox';
  skillEl.innerHTML = '<small>Active skill</small><div class="name"></div><div class="quake"><i></i></div>';
  document.body.appendChild(skillEl);
  const flashEl = document.createElement('div');
  flashEl.id = 'flash';
  document.body.appendChild(flashEl);
  const sealsEl = bar.querySelector('.seals'), quakeEl = skillEl.querySelector('.quake');

  const results = document.createElement('div');
  results.id = 'results';
  document.body.appendChild(results);

  const btns = document.createElement('div');
  btns.id = 'hudBtns';
  btns.innerHTML = '<button>Restart (R)</button>';
  btns.firstChild.addEventListener('click', onRestart);
  document.body.appendChild(btns);

  let shownScore = 0;
  return {
    update(game, dt) {
      shownScore += (game.score - shownScore) * Math.min(1, dt * 10); // number counts up smoothly
      $('.score').textContent = Math.round(shownScore).toLocaleString();
      const t = $('.timer');
      if (game.timeLeft === null) t.textContent = '';
      else { t.textContent = `${Math.ceil(game.timeLeft)}s`; t.classList.toggle('low', game.timeLeft <= 10); }
      $('.combo').textContent = game.chain > 1 ? `Combo x${game.mult.toFixed(1)}` : '';
      $('.bar i').style.width = `${game.comboLeft() * 100}%`;
    },
    resetScore() { shownScore = 0; },
    // Combo seal row: `total` slots, the first `done` lit with their icons, the rest dim dots. shown = combo window open.
    setSeals(icons, total, shown, failed) {
      if (sealsEl.children.length !== total) sealsEl.innerHTML = Array.from({ length: total }, () => '<div class="seal"></div>').join('');
      sealsEl.classList.toggle('on', shown || failed);
      sealsEl.classList.toggle('fail', failed && !shown);
      [...sealsEl.children].forEach((el, i) => { el.classList.toggle('done', i < icons.length); el.textContent = i < icons.length ? icons[i] : '\u00B7'; });
    },
    // Active skill box (bottom right). charge: 0..1 for skills with a cooldown, or null.
    setSkill(info, charge) {
      const nm = skillEl.querySelector('.name');
      const label = `${info.icon} ${info.name}`;
      if (nm.textContent !== label) { nm.textContent = label; skillEl.classList.add('pulse'); setTimeout(() => skillEl.classList.remove('pulse'), 260); }
      quakeEl.style.display = charge === null ? 'none' : 'block';
      if (charge !== null) { quakeEl.firstChild.style.width = `${Math.round(charge * 100)}%`; quakeEl.classList.toggle('ready', charge >= 1); }
    },
    setHeld(n) { bar.querySelector('.held').textContent = n ? `Telekinesis: ${n} pieces` : ''; },
    setFlash(v) { flashEl.style.opacity = String(Math.min(0.85, v)); },
    // rate in points per second while something is burning, or null
    setBurn(rate) { $('.burn').textContent = rate === null ? '' : `Burning +${rate}/s`; },
    popup(at, r) {
      const el = document.createElement('div');
      el.className = 'pop';
      el.style.left = `${at.x * 100}%`;
      el.style.top = `${at.y * 100}%`;
      el.innerHTML = `+${r.gained.toLocaleString()}` + (r.big ? '<small>BIG COLLAPSE</small>' : '') + (r.chain > 1 ? `<small>x${r.mult.toFixed(1)} combo</small>` : '');
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    },
    showResults(game) {
      results.innerHTML = `<h2>Time's up!</h2><div class="big">${game.score.toLocaleString()}</div>
        <div>${game.pieces.toLocaleString()} pieces broken</div>
        <div>${game.newBest ? 'New best score!' : `Best: ${game.best.toLocaleString()}`}</div>
        <div class="row"><button id="again">Play again</button><button id="maps">Change map</button></div>`;
      results.style.display = 'flex';
      results.querySelector('#again').onclick = onRestart;
      results.querySelector('#maps').onclick = () => { results.style.display = 'none'; onMenu(); };
    },
    hideResults() { results.style.display = 'none'; },
    setRestartVisible(v) { btns.style.display = v ? 'block' : 'none'; },
  };
}
