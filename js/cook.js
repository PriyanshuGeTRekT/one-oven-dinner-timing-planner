/* Cook mode: one big next step, a countdown, a chime, and a running-late button that moves the rest. */
'use strict';
window.Cook = (() => {
  const box = $('cook'), CK = 'ovenjam.cook', MIN = 60000;
  /* C: { day0 (time of minute 0), dishes, o, unit, shelves, done: [keys], doneT, practice, sim (minute, practice only), back: [] } */
  let C = null, doneAt = -1e9, timer = 0, last = 0, rung = '', nagged = 0, lock = null, asked = false;
  const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const now = () => C.practice ? C.sim : (Date.now() - C.day0) / MIN;
  const save = () => { if (!C.practice) write(CK, C); };
  const keyOf = (s, n) => s.type + ':' + (s.id || (s.type === 'set' ? n : ''));
  function list() {
    let n = 0;
    return E.steps(C.dishes, C.o).map(s => { const key = keyOf(s, s.type === 'set' ? n++ : 0); return { ...s, key, done: C.done.includes(key) || (s.type === 'set' && s.t < C.doneT) }; });
  }
  const pending = () => E.groups(list().filter(s => !s.done));
  const inside = () => C.dishes.filter(d => C.done.includes('in:' + d.id) && !C.done.includes('out:' + d.id));
  const wentIn = () => C.dishes.filter(d => C.done.includes('in:' + d.id)).map(d => d.id);
  const remember = () => { C.back.push(JSON.stringify({ dishes: C.dishes, o: C.o, done: C.done, doneT: C.doneT, sim: C.sim })); if (C.back.length > 20) C.back.shift(); };
  const revert = () => { if (!C.back.length) return; Object.assign(C, JSON.parse(C.back.pop())); save(); draw(true); };

  /* A cooking session that was left or reloaded. Good until three hours after dinner. */
  const kept = () => { const c = read(CK); return c && c.v === 1 && Array.isArray(c.dishes) && c.dishes.length && c.o && Array.isArray(c.done) && !c.practice && Date.now() < c.day0 + (c.o.serve + 180) * MIN ? c : null; };
  function resume() { const c = kept(); if (!c) return ask(); C = c; delete C.left; open(); }
  /* When the plan starts next: k days after the day it was made for. A plan for dinner at 1:30 starts the evening before. */
  const nextRun = (on, m) => { const k = Math.ceil((m - on) / 1440); return { k, wait: on + k * 1440 - m, today: on + k * 1440 < 1440 }; };
  function ask() {
    $('toast').classList.remove('on');
    const { ds, o, h } = check, m = new Date().getHours() * 60 + new Date().getMinutes(), len = o.serve - h.on, next = nextRun(h.on, m), plan = next.today && (h.on >= m || next.wait <= 720), old = kept();
    Sound.wake && Sound.on && Sound.wake();
    asked = true;
    show(`<div class="ask"><button class="round close" data-c="close" aria-label="Close">${I.sym('x')}</button><h2>Ready to cook?</h2><p>It is ${T(m)}. In the plan the oven goes on at <b>${T(h.on)}</b> and dinner is at <b>${T(o.serve)}</b>.</p>
${old ? `<button class="big" data-c="resume">Go on where you left <small>dinner at ${T(old.o.serve)}</small></button>` : ''}
<button class="${old ? 'ghost' : 'big'}" data-c="${plan ? 'clock' : 'now'}">${plan ? `Follow the plan <small>first step in ${E.mins(next.wait)}</small>` : `Start right now <small>dinner at ${T(m + len)}</small>`}</button>
<button class="ghost" data-c="${plan ? 'now' : 'clock'}">${plan ? `Start right now <small>dinner at ${T(m + len)}</small>` : `Follow the plan ${next.today ? 'later today' : 'tomorrow'} <small>oven on at ${T(h.on)}</small>`}</button>
<button class="ghost" data-c="practice">Practice run <small>a minute passes every second</small></button>
<p class="fine">Keep this page open and the screen on, or the chime cannot ring. Times are yours: check your food the way your recipe says.</p></div>`);
  }
  function begin(mode) {
    const { ds, o, h } = check, m = new Date().getHours() * 60 + new Date().getMinutes();
    let day0 = midnight(), dishes = ds.map(d => ({ ...d })), oo = { ...o };
    if (mode === 'clock') day0 += nextRun(h.on, m).k * 1440 * MIN;
    if (mode === 'now') { const by = m - h.on; dishes.forEach(d => { d.start += by; }); oo.serve += by; }
    C = { v: 1, day0, dishes, o: oo, unit: S.unit, done: [], doneT: -1e9, practice: mode === 'practice', sim: h.on - 2, back: [] };
    open();
  }
  function open() { asked = false; rung = ''; last = performance.now(); save(); keepAwake(); draw(true); clearInterval(timer); timer = setInterval(tick, 200); }
  async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed or not supported */ } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && C) keepAwake(); });

  function show(html) { box.innerHTML = html; box.hidden = false; document.body.classList.add('modal'); (box.querySelector('.big') || box.querySelector('button'))?.focus({ preventScroll: true }); }
  function close() {
    const stopped = C && !C.practice && C.done.length && pending().length ? { ...C, left: true } : null;
    const practice = C && C.practice;
    $('toast').classList.remove('on'); box.hidden = true; document.body.classList.remove('modal'); clearInterval(timer); lock?.release?.().catch(() => {}); lock = null; C = null;
    if (stopped) { write(CK, stopped); toast('Cook mode is paused, the clock runs on.', 'Go back', resume); } else if (!asked && !practice) localStorage.removeItem(CK);
    asked = false; document.querySelector('[data-act=cook]')?.focus({ preventScroll: true });
  }

  function tick() {
    const t = performance.now(), dt = t - last; last = t;
    if (!C) return;
    const g = pending()[0];
    if (C.practice && g) C.sim = Math.min(g.t, C.sim + dt / 1000); // practice waits at each step
    if (g) {
      const left = g.t - now(), id = g.t + g.steps[0].key;
      if (left <= 0 && rung !== id) { rung = id; nagged = t; Sound.chime(); navigator.vibrate?.([200, 100, 200]); draw(true); return; }
      if (left <= 0 && !C.practice && t - nagged > MIN) { nagged = t; Sound.ding(); }
    }
    paint(g);
  }

  const line = s => {
    const d = s.id && C.dishes.find(x => x.id === s.id), n = d ? esc(d.name) : '';
    const w = d ? E.where(d.lane, d.size, C.o.shelves) : '';
    return { on: [`Oven on`, `Set it to ${s.temp}°${C.unit}`], set: [`Turn the oven to ${s.temp}°${C.unit}`, `It was at ${s.from}°${C.unit}`], off: ['Oven off', 'Nothing is left inside'], in: [n + ' in', w[0]?.toUpperCase() + w.slice(1)], out: [n + ' out', s.rest ? `Let it rest ${E.mins(s.rest)}` : s.t >= C.o.serve ? 'Straight to the table' : `Dinner is in ${E.mins(C.o.serve - s.t)}`], serve: ['Dinner is served', 'Everything on the table'] }[s.type];
  };
  const badgeOf = s => { const d = s.id && C.dishes.find(x => x.id === s.id); return d ? `<span class="bd food" style="--c:${COLORS[d.color][0]};--ink:${COLORS[d.color][1]}">${I.pic(d.icon)}</span>` : `<span class="bd">${I.sym(s.type === 'serve' ? 'bell' : 'flame')}</span>`; };

  function draw(fresh) {
    const gs = pending(), g = gs[0];
    if (!g) return finish();
    const first = g.steps[0], d = first.id && C.dishes.find(x => x.id === first.id), [c, ink] = d ? COLORS[d.color] : ['#ffc23d', '#4a2600'];
    const oven = inside();
    show(`<header><span class="tag">${C.practice ? 'Practice<span class="wd"> run</span>' : 'Cook<span class="wd"> mode</span>'}</span><span class="nowt"></span><span class="din">Dinner <b>${T(C.o.serve)}</b></span><button class="round" data-c="mute" aria-label="Sound">${I.sym(prefs.sound ? 'sound' : 'mute')}</button><button class="round" data-c="close" aria-label="Leave cook mode">${I.sym('x')}</button></header>
<div class="stagec"><section class="next" style="--c:${c};--ink:${ink}"><div class="hero" aria-hidden="true">${d ? I.pic(d.icon) : I.sym(first.type === 'serve' ? 'bell' : 'flame')}</div><div class="count" role="timer"><span class="lab"></span><b class="num"></b></div>
<ul>${g.steps.map(s => { const [a, b] = line(s); return `<li>${badgeOf(s)}<div><b>${a}</b><small>${b}</small></div></li>`; }).join('')}</ul>
<button class="big go" data-c="done">${g.steps.some(s => s.type === 'serve') ? 'Dinner!' : g.steps.length > 1 ? 'All done' : 'Done'}</button></section>
<div class="side"><section class="late"><h3>Running late?</h3><p>Moves everything that is not in the oven yet, and dinner.</p><div>${[5, 10, 15].map(m => `<button data-late="${m}">+${m} min</button>`).join('')}</div></section>
${oven.length ? `<section class="inside"><h3>In the oven</h3>${oven.map(d => `<div class="pot" data-id="${d.id}" style="--c:${COLORS[d.color][0]};--ink:${COLORS[d.color][1]}"><i></i>${I.pic(d.icon)}<span><b>${esc(d.name)}</b><small></small></span><button data-longer="${d.id}" aria-label="${esc(d.name)} needs 5 minutes more">needs 5 more</button></div>`).join('')}</section>` : ''}
<section class="then"><h3>After that</h3><ol>${gs.slice(1, oven.length > 1 ? 4 : 5).map(x => `<li><time>${Ts(x.t)}</time><span>${x.steps.map(s => line(s)[0]).join(', ')}</span></li>`).join('') || '<li><span>Sit down and eat.</span></li>'}</ol></section>
<div class="cfoot">${C.back.length ? '<button class="ghost" data-c="back">Back one step</button>' : ''}${C.practice ? '<button class="ghost" data-c="jump">Jump to the next step</button>' : ''}</div></div></div>`);
    paint(g);
    if (fresh && !still.matches) box.querySelector('.next').animate([{ transform: 'translateY(26px) scale(.97)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.3,1.5,.5,1)' });
  }
  const digits = s => [...s].map(c => `<i class="${/\d/.test(c) ? 'n' : 'p'}">${c}</i>`).join('');
  function paint(g) {
    if (!g || box.hidden || !box.querySelector('.next')) return;
    const t = now(), left = (g.t - t) * 60, due = left <= 0, late = Math.floor(-left / 60), n = box.querySelector('.num'), l = box.querySelector('.lab');
    const s = Math.max(0, Math.ceil(left)), h = Math.floor(s / 3600), txt = due ? (late >= 1 ? '+' + late : 'Now') : C.practice ? String(Math.ceil(left / 60)) : (h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0');
    if (n.dataset.v !== txt) { n.dataset.v = txt; n.innerHTML = digits(txt); n.classList.toggle('long', txt.length > 5); n.classList.toggle('huge', txt.length > 7); }
    l.textContent = due ? (late >= 1 ? (late === 1 ? 'minute late, planned ' : 'minutes late, planned ') + T(g.t) : 'It is ' + T(g.t)) : (C.practice ? (txt === '1' ? 'minute until ' : 'minutes until ') : 'until ') + T(g.t);
    box.querySelector('.next').classList.toggle('due', due);
    box.querySelector('.nowt').textContent = T(Math.floor(t + 1e-6));
    box.querySelectorAll('.pot').forEach(e => { const d = C.dishes.find(x => x.id === e.dataset.id), r = E.end(d) - t; e.querySelector('i').style.width = Math.max(0, Math.min(100, (t - d.start) / d.mins * 100)) + '%'; e.querySelector('small').textContent = r > 0 ? `${E.mins(Math.ceil(r))} left, out ${Ts(E.end(d))}` : 'time to take it out'; });
  }

  /* moving the plan */
  function late(by, longer) {
    remember();
    const r = E.delay(C.dishes, C.o, by, wentIn(), longer);
    C.dishes = r.dishes; C.o = r.o; rung = ''; save(); draw(true); bump();
    toast(longer ? `${C.dishes.find(d => d.id === longer).name} stays in ${by} min more. Dinner is now ${T(C.o.serve)}.` : `Moved by ${by} min. Dinner is now ${T(C.o.serve)}.`, 'Undo', revert);
  }
  const bump = () => { const e = box.querySelector('.din'); if (e && !still.matches) e.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.3,1.6,.5,1)' }); };
  function done() {
    const g = pending()[0]; if (!g) return;
    remember();
    const over = C.practice ? 0 : Math.floor(now() - g.t), before = wentIn();
    let moved = 0;
    if (Math.abs(over) >= 2 && over < 600) {
      const ins = g.steps.filter(s => s.type === 'in').map(s => s.id), outs = g.steps.filter(s => s.type === 'out').map(s => s.id);
      if (over > 0) {
        if (outs.length) C.dishes = C.dishes.map(d => outs.includes(d.id) ? { ...d, mins: d.mins + over } : d);
        const clash = E.clashes(C.dishes, C.o).some(c => c.type !== 'wait' && c.type !== 'early');
        if (ins.length || g.steps.some(s => s.type === 'on' || s.type === 'set') || clash) { const r = E.delay(C.dishes, C.o, over, before); C.dishes = r.dishes; C.o = r.o; moved = over; }
      } else if (ins.length) C.dishes = C.dishes.map(d => ins.includes(d.id) ? { ...d, start: d.start + over } : d); // in early: comes out early
    }
    C.done.push(...g.steps.map(s => s.key)); C.doneT = Math.max(C.doneT, g.t + (moved || 0) + .5);
    rung = ''; Sound.clang(2); save(); draw(true);
    if (moved) { bump(); toast(`That was ${moved} min late, so the rest moved. Dinner is now ${T(C.o.serve)}.`, 'Undo', revert); }
  }
  function finish() {
    clearInterval(timer);
    show(`<div class="ask end"><div class="plates">${C.dishes.map((d, i) => `<span class="bd food" style="--c:${COLORS[d.color][0]};--ink:${COLORS[d.color][1]};--i:${i}">${I.pic(d.icon)}</span>`).join('')}</div><h2>Dinner is served</h2><p>${C.dishes.length} dishes, one oven, on the table at ${T(C.practice ? C.o.serve : Math.round(now()))}.</p><button class="big" data-c="close">Back to the plan</button></div>`);
    Sound.fits(0); if (!C.practice) localStorage.removeItem(CK);
  }

  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.late) return late(+b.dataset.late);
    if (b.dataset.longer) return late(5, b.dataset.longer);
    const c = b.dataset.c;
    if (c === 'close') close(); if (c === 'clock' || c === 'now' || c === 'practice') begin(c); if (c === 'resume') resume(); if (c === 'done' && performance.now() - doneAt > 500) { doneAt = performance.now(); done(); } // a double tap must not tick off two steps
    if (c === 'back') revert();
    if (c === 'jump') { const g = pending()[0]; doneAt = -1e9; if (g) { C.sim = g.t; tick(); } }
    if (c === 'mute') { $('sound').click(); b.innerHTML = I.sym(prefs.sound ? 'sound' : 'mute'); }
  });
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape' && asked) return close();
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('button')], i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });

  // continue after a reload
  const old = kept();
  if (!old) localStorage.removeItem(CK); else if (old.left) toast('Cook mode is paused, the clock runs on.', 'Go back', resume); else resume();
  return { ask, close, get state() { return C; } };
})();
