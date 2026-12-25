/* OvenJam page: state, drawing, dragging, the paper slip, dish cards, fridge sheet. Planning itself is in engine.js. */
'use strict';
const $ = id => document.getElementById(id), E = window.Oven, I = window.Icons;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COLORS = { crust: ['#e29a4e', '#54270a'], butter: ['#ffd04f', '#5c3a00'], carrot: ['#ff9433', '#5e2300'], salmon: ['#ff9e8a', '#651b10'], beet: ['#f2718f', '#560a24'], plum: ['#bf93d8', '#33134a'], berry: ['#93a8f4', '#16235c'], sea: ['#62c2cd', '#083a42'], sage: ['#8cc6a8', '#123c2b'], pea: ['#a9cf49', '#2c4508'] };
const KEY = 'ovenjam.v1', PREF = 'ovenjam.prefs';
const still = matchMedia('(prefers-reduced-motion: reduce)');

const loc = navigator.language || 'en-GB';
const prefs = Object.assign({ h24: !new Intl.DateTimeFormat(loc, { hour: 'numeric' }).resolvedOptions().hour12, sound: true, theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', preheat: 15, up: 2, down: 4 }, read(PREF));
let S = null, undo = [], redo = [], check = null, drag = null, G = null, lastFit = null, hoverT = null;

function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: the plan simply is not kept */ } }
const T = t => E.clock(t, prefs.h24), F = () => ({ h24: prefs.h24, unit: S.unit });
/* 7 pm becomes "7:00", am/pm is left out where space is short */
const Ts = t => T(t).replace(/ [ap]m$/, '');

/* ---------- units: what you see is what is calculated ---------- */
const conv = (v, from, to) => from === to ? v : to === 'F' ? Math.round((v * 9 / 5 + 32) / 5) * 5 : Math.round((v - 32) * 5 / 9 / 5) * 5;
function seen(d) {
  if (d.u === S.unit) return d;
  const a = d.alt || { temp: conv(d.temp, d.u, S.unit), lo: conv(d.lo, d.u, S.unit), hi: conv(d.hi, d.u, S.unit) };
  return { ...d, ...a };
}
const opts = () => { const per = S.unit === 'F' ? 18 : 10; return { serve: S.serve, from: S.from, shelves: S.shelves, preheat: prefs.preheat, up: prefs.up / per, down: prefs.down / per }; };
const view = () => S.dishes.map(d => ({ ...seen(d) }));
const TEMP = { C: [40, 300], F: [100, 575] };

/* ---------- state ---------- */
const snap = () => JSON.stringify(S);
function change(fn, how = {}) {
  const before = snap();
  fn();
  if (snap() !== before) { undo.push(before); if (undo.length > 120) undo.shift(); redo = []; if (!how.keepExample) S.sample = null; }
  refresh(how);
}
function refresh(how = {}) {
  if ($('toast').querySelector('button')) $('toast').classList.remove('on'); // its Undo belongs to the change before this one
  write(KEY, S); render(how);
}
function travel(a, b) { if (!a.length) return; b.push(snap()); S = JSON.parse(a.pop()); refresh({ land: true }); }
function applyPlan(plan) { const by = new Map(plan.map(p => [p.id, p])); for (const d of S.dishes) { const p = by.get(d.id); d.start = p.start; d.lane = p.lane; } }

function fresh(key) {
  const unit = S ? S.unit : prefs.unit || (/^en-(US|LR|KY|BS|BZ)/.test(loc) ? 'F' : 'C'), m = Menus.make(key, unit);
  S = { v: 1, unit, serve: m.serve, from: m.from, shelves: m.shelves, dishes: m.dishes, sample: key };
  const o = opts();
  if (m.jammed) { const at = [[60, 0], [40, 0], [15, 3], [20, 2], [55, 2]]; S.dishes.forEach((d, i) => { d.start = o.serve - at[i][0]; d.lane = at[i][1]; }); }
  else { const r = E.solve(view(), o); applyPlan(r.plan); }
}

function valid(s) {
  if (!s || s.v !== 1 || !Array.isArray(s.dishes) || !['C', 'F'].includes(s.unit)) return null;
  const n = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : d; };
  const out = { v: 1, unit: s.unit, serve: n(s.serve, 0, 1439, 1140), from: n(s.from, -1440, 1439, 900), shelves: n(s.shelves, 1, 4, 2), sample: Menus.list.some(m => m.key === s.sample) ? s.sample : null, dishes: [] };
  s.dishes.slice(0, 12).forEach((d, i) => {
    const u = d.u === 'F' ? 'F' : 'C', [a, b] = TEMP[u], temp = n(d.temp, a, b, a + 140), size = [1, 2, 4].includes(d.size) ? d.size : 1;
    const q = { id: 'd' + i + '_' + Math.random().toString(36).slice(2, 7), name: String(d.name || 'Dish').slice(0, 40), icon: I.food.includes(d.icon) ? d.icon : 'dish', color: COLORS[d.color] ? d.color : 'crust', u, temp, lo: Math.min(temp, n(d.lo, a, b, temp)), hi: Math.max(temp, n(d.hi, a, b, temp)), mins: n(d.mins, 1, 1200, 30), rest: n(d.rest, 0, 600, 0), wait: d.wait == null ? null : n(d.wait, 0, 1200, 0), size, start: n(d.start, -2880, 1500, 1000), lane: n(d.lane, 0, 7, 0), lock: !!d.lock };
    if (d.alt) q.alt = { temp: n(d.alt.temp, 40, 575, 180), lo: n(d.alt.lo, 40, 575, 170), hi: n(d.alt.hi, 40, 575, 190) };
    out.dishes.push(q);
  });
  return out;
}

/* ---------- layout of the oven window ---------- */
function geometry() {
  const box = $('window').clientWidth, v = innerWidth < 760, o = opts(), ds = S.dishes, L = S.shelves * 2;
  const first = ds.length ? Math.min(...ds.map(d => d.start)) - o.preheat : o.serve - 180, last = Math.max(o.serve, ...ds.map(E.end));
  let T0 = Math.floor((first - 20) / 30) * 30, T1 = Math.max(o.serve + 20, last + 10);
  if (T1 - T0 < 150) T0 = T1 - 150;
  if (v) T1 = Math.max(T1, Math.ceil(o.serve + 34 * (o.serve - T0) / 826)); // room for the dinner time below its line, also on a very long plan
  if (v) {
    const rail = 50, el = 46, gap = 8, len = Math.min(860, Math.max(400, (T1 - T0) * 1.95)), lane = (box - rail - el - gap * (S.shelves + 1)) / L;
    return { v, T0, T1, px: len / (T1 - T0), a0: 42, c0: rail + gap / 2, lane, gap, W: box, H: 42 + len + 10, el, cEnd: box - el };
  }
  const lane = [0, 104, 76, 58, 47][S.shelves], gap = 18, a0 = 96;
  const cEnd = 40 + L * lane + gap * S.shelves;
  return { v, T0, T1, px: (box - a0 - 6) / (T1 - T0), a0, c0: 40, lane, gap, W: box, H: cEnd + 70, el: 70, cEnd };
}
const along = t => G.a0 + (t - G.T0) * G.px;
const across = l => G.c0 + l * G.lane + (l >> 1) * G.gap;
const thick = s => s * G.lane + (s > 2 ? G.gap : 0);
function box(t0, t1, lane, size, pad = 0) {
  const a = along(t0) + pad, b = along(t1) - pad, c = across(lane) + pad, h = thick(size) - pad * 2;
  return G.v ? `left:${c}px;top:${a}px;width:${h}px;height:${b - a}px` : `left:${a}px;top:${c}px;width:${b - a}px;height:${h}px`;
}
const shelfNames = () => ({ 1: ['Shelf'], 2: ['Top', 'Bottom'], 3: ['Top', 'Middle', 'Bottom'], 4: ['Top', 'Second', 'Third', 'Bottom'] }[S.shelves]);

/* ---------- drawing ---------- */
function render(how = {}) {
  const ds = view(), o = opts();
  if (!drag) G = geometry();
  const cl = E.clashes(ds, o), h = E.heat(ds, o);
  check = { ds, o, cl, h, plan: null, ideas: null };
  if (cl.length) {
    check.plan = how.plan || E.repair(ds, o, { ms: drag ? 40 : 600 });
    if (check.plan.status !== 'ok' && !drag) {
      const mine = check, look = () => { mine.ideas = E.ideas(ds, o, mine.plan, S.unit === 'F' ? 54 : 30, 700); };
      if (ds.length < 8) look(); else setTimeout(() => { if (check === mine && !drag) { look(); drawTicket(); } }, 450); // a crowded oven: let the blocks land first
    }
  }
  drawStage(how);
  drawTicket();
  if (!drag) { drawPanel(); drawCards(how); drawMenus(); }
  const fits = !cl.length && ds.length > 0;
  if (fits && lastFit === false && !how.quiet && !drag) Sound.fits(.2);
  if (!drag) lastFit = fits;
  document.body.classList.toggle('jammed', cl.length > 0);
}

function tileHTML(d) {
  const small = !G.v ? d.mins * G.px < (d.size === 1 ? 260 : 150) || (d.size < 4 && G.lane < 70 && d.mins * G.px < 215) : thick(d.size) < 130 || d.mins * G.px < 62;
  const [c, ink] = COLORS[d.color];
  return `<div class="face" style="--c:${c};--ink:${ink}">${I.pic(d.icon)}<span class="tx"><b>${esc(d.name)}</b><small><span>${small ? 'in ' + Ts(d.start) : Ts(d.start) + ' to ' + Ts(E.end(d))}</span>${small ? '' : `<span class="deg">${d.temp}°</span>`}</small></span>${d.lock ? `<span class="lk">${I.sym('pin')}</span>` : ''}</div>`;
}

function drawStage(how) {
  const st = $('stage'), { ds, o, cl, h, plan } = check;
  $('window').style.height = G.H + 'px';
  st.classList.toggle('v', G.v);
  $('window').classList.toggle('v', G.v);
  let back = '';
  // shelves
  shelfNames().forEach((n, i) => {
    const c = across(i * 2), size = G.lane * 2;
    back += G.v
      ? `<div class="rack v" style="left:${c}px;top:34px;width:${size}px;height:${G.H - 40}px"></div><span class="shelf" style="left:${c}px;top:10px;width:${size}px">${n}</span>`
      : `<div class="rack" style="left:${G.a0 - 12}px;top:${c + size}px;right:0"></div><span class="shelf" style="left:16px;top:${c}px;height:${size}px">${n}</span>`;
  });
  // hours
  const every = [30, 60, 120, 180, 240, 360].find(m => m * G.px > (G.v ? 30 : 48)) || 720, near = t => (t < o.serve ? (o.serve - t) * G.px < (G.v ? 18 : prefs.h24 ? 76 : 90) : (t - o.serve) * G.px < (G.v ? 34 : 26));
  for (let t = Math.ceil(G.T0 / every) * every; t < G.T1; t += every) if (!near(t)) {
    const p = along(t);
    back += G.v ? `<i class="hour" style="top:${p}px;left:${G.c0}px;right:${G.el}px"></i><span class="when" style="top:${p - 8}px;left:0;width:${G.c0 - 8}px">${Ts(t)}</span>` : `<i class="hour" style="left:${p}px;top:32px;height:${G.cEnd - 32}px"></i><span class="when" style="left:${p - 40}px;top:10px;width:80px">${Ts(t)}</span>`;
  }
  const strip = (a, b, cls, label) => G.v ? `<div class="${cls}" style="top:${a}px;height:${Math.max(0, b - a)}px;left:${G.c0 - 4}px;right:${G.el}px"><span>${label}</span></div>` : `<div class="${cls}" style="left:${a}px;width:${Math.max(0, b - a)}px;top:32px;height:${G.cEnd - 32}px"><span>${label}</span></div>`;
  if (o.from > G.T0) back += strip(G.v ? 34 : G.a0 - 12, along(o.from), 'closed' + (along(o.from) - G.a0 > 100 ? ' wide' : ''), 'before ' + T(o.from));
  const sv = along(o.serve);
  back += strip(sv, G.v ? G.H - 6 : G.W, 'after', '');
  back += G.v ? `<div class="serve v" style="top:${sv}px;left:0;right:0"><b>${Ts(o.serve)}</b></div>` : `<div class="serve" style="left:${sv}px;top:4px;height:${G.cEnd - 4}px"><b>${T(o.serve)}</b></div>`;
  // rest after the oven
  for (const d of ds) if (d.rest) {
    const free = ds.filter(x => x !== d && E.sharesLane(x, d) && x.start >= E.end(d)).reduce((m, x) => Math.min(m, x.start - E.end(d)), d.rest), p = free * G.px;
    back += `<div class="rest" data-rest="${d.id}" style="${box(E.end(d), E.ready(d), d.lane, d.size, 3)}">${p > 58 ? `<span>rests ${d.rest}</span>` : ''}</div>`;
  }
  if (drag && drag.moving) for (const l of drag.land) back += `<div class="land" style="${box(l.from, l.to, l.lane, l.size, 2)}"></div>`;
  layer('back', back);

  // tiles are kept between renders so that they can slide
  const tiles = layer('tiles'), have = new Map([...tiles.children].map(e => [e.dataset.id, e]));
  let i = 0;
  for (const d of ds) {
    let e = have.get(d.id);
    const isNew = !e;
    if (!e) { e = document.createElement('div'); e.className = 'tile'; e.dataset.id = d.id; e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-roledescription', 'dish block'); tiles.append(e); }
    have.delete(d.id);
    const mine = drag && drag.moving && drag.id === d.id, css = box(d.start, E.end(d), d.lane, d.size, 2);
    const bad = cl.some(c => c.a.id === d.id || (c.b && c.b.id === d.id && (c.type === 'space' || c.type === 'temp' || c.type === 'gap')));
    e.classList.toggle('bad', bad); e.classList.toggle('mine', !!mine); e.classList.toggle('lock', d.lock);
    e.classList.toggle('slim', G.v ? thick(d.size) < (d.size === 1 ? 120 : 74) : d.mins * G.px < (d.size === 1 ? 108 : 78));
    e.classList.toggle('tiny', G.v && d.mins * G.px < 40);
    e.classList.toggle('stack', G.v ? d.mins * G.px >= 62 : d.size > 1 && d.mins * G.px < 215);
    e.classList.toggle('half', d.size === 1);
    e.classList.toggle('xl', !G.v && d.size > 1 && d.mins * G.px > 290);
    e.classList.toggle('tight', !G.v && d.size === 1 && d.mins * G.px < 172);
    const slimV = G.v && (thick(d.size) < 46 || (thick(d.size) < 56 && d.mins * G.px > 112));
    e.classList.toggle('thin', slimV);
    e.classList.toggle('tall', slimV && d.mins * G.px > 84);
    e.classList.toggle('low2', !G.v && G.lane < 70);
    e.classList.toggle('low', !G.v && d.size === 1 && G.lane < 70);
    e.setAttribute('aria-label', `${d.name}. In at ${T(d.start)}, out at ${T(E.end(d))}, ${E.where(d.lane, d.size, S.shelves)}, ${d.temp} degrees.${bad ? ' Clash.' : ''}${d.lock ? ' Pinned.' : ''} Arrow keys move it.`);
    const html = tileHTML(d);
    if (e._html !== html) { e.innerHTML = html; e._html = html; }
    if (e._css !== css) {
      const moved = !isNew && e._css;
      e.style.cssText = css + (mine ? '' : `;transition-delay:${how.land && !still.matches ? i * 55 : 0}ms`);
      e._css = css;
      if ((how.land || isNew) && !mine) { land(e, i * 55 + (moved ? 260 : 0)); if (how.land && moved) Sound.clang(d.size, i * .055 + .3); }
      i++;
    }
  }
  for (const e of have.values()) e.remove();

  // clashes and the suggested places
  let front = '';
  for (const c of cl) {
    if (c.type === 'space') { const l = Math.max(c.a.lane, c.b.lane), top = Math.min(c.a.lane + c.a.size, c.b.lane + c.b.size); front += `<div class="zone" style="${box(c.from, c.to, l, top - l)}"><i>!</i></div>`; }
    if (c.type === 'late' || c.type === 'big') front += `<div class="zone" style="${box(c.from, c.to, c.a.lane, Math.min(c.a.size, S.shelves * 2 - c.a.lane) || 1)}"><i>late</i></div>`;
  }
  // heat clashes: one striped band per stretch of time, across the whole oven
  const hot = cl.filter(c => c.type === 'temp' || c.type === 'gap').map(c => c.type === 'gap' ? { from: c.from - 2, to: Math.max(c.to, c.from) + 2, gap: true } : { from: c.from, to: c.to }).sort((x, y) => x.from - y.from), bands = [];
  for (const c of hot) { const b = bands[bands.length - 1]; if (b && c.from <= b.to) { b.to = Math.max(b.to, c.to); b.gap = b.gap && c.gap; } else bands.push(c); }
  for (const b of bands) { const p = along(b.from), w = Math.max(8, along(b.to) - p); front += `<div class="heatclash" style="${G.v ? `top:${p}px;height:${w}px;left:${G.c0 - 4}px;right:0` : `left:${p}px;width:${w}px;top:32px;bottom:6px`}"><i>${b.gap ? 'too quick' : G.v ? 'clash' : 'heat clash'}</i></div>`; }
  if (plan && plan.status === 'ok') for (const m of plan.moves) if (!(drag && drag.moving && drag.id === m.id)) { const d = ds.find(x => x.id === m.id); front += `<div class="ghosted" style="${box(m.to, m.to + d.mins, m.laneTo, d.size, 4)};--c:${COLORS[d.color][0]}"><span>${Ts(m.to)}</span></div>`; }
  if (drag && drag.moving) {
    const d = ds.find(x => x.id === drag.id), a = along(d.start), b = along(E.end(d));
    front += G.v ? `<div class="flag v" style="top:${a}px"><b>in ${Ts(d.start)}</b></div><div class="flag v" style="top:${b}px"><b>out ${Ts(E.end(d))}</b></div>` : `<div class="flag" style="left:${a}px;height:${G.cEnd - 6}px"><b>in ${Ts(d.start)}</b></div><div class="flag out" style="left:${b}px;height:${G.cEnd - 6}px"><b>out ${Ts(E.end(d))}</b></div>`;
  }
  layer('front', front);
  layer('element', element(h, o, ds));
  $('empty').hidden = ds.length > 0;
  drawDial();
}
function layer(name, html) { let e = document.querySelector('#stage > .' + name); if (!e) { e = document.createElement('div'); e.className = name; $('stage').append(e); } if (html !== undefined && e._h !== html) { e.innerHTML = html; e._h = html; } return e; }
function land(e, delay) { if (still.matches) return; const f = e.firstElementChild; f.animate([{ transform: 'translateY(-26px) scale(1.03)', opacity: .5 }, { transform: 'translateY(0) scale(1.05,.86)', opacity: 1, offset: .55 }, { transform: 'scale(.98,1.05)', offset: .78 }, { transform: 'none' }], { duration: 420, delay, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'backwards' }); }

/* the heating element: temperature over time, with preheating and changes */
function element(h, o, ds) {
  if (!h) return '';
  const all = ds.flatMap(d => [d.lo, d.hi]), lo = Math.min(...all), hi = Math.max(...all, lo + 20), D = G.el - 26, W = G.W, H = G.H;
  const lev = x => 6 + D * (.3 + .7 * (x - lo) / (hi - lo));
  const pt = (t, l) => G.v ? [W - 5 - l, along(t)] : [along(t), H - 8 - l];
  const P = [pt(h.on, 3), ...h.points.map(p => pt(p.t, lev(p.temp)))], q = p => p.map(n => n.toFixed(1)).join(' ');
  const line = 'M' + P.map(q).join('L'), z0 = q(pt(h.on, 0)), z1 = q(pt(h.off, 0));
  let txt = '', lastP = -99;
  const label = (t, temp, extra = '') => { let [x, y] = pt(t, lev(temp)); if (!G.v) x = Math.min(x, W - 62); const p = G.v ? y : x; if (p - lastP < (G.v ? 20 : 66)) return; lastP = p; txt += G.v ? `<text x="${W - 5}" y="${y + 15}" text-anchor="end">${temp}°</text>` : `<text x="${x + 6}" y="${H - 14}">${temp}°${extra}</text>`; };
  label(h.points[0].t, h.points[0].temp, S.unit);
  if (h.ok) for (const s of h.sets) label(s.ready, s.temp, S.unit);
  if (!G.v && (h.points[0].t - h.on) * G.px > 40 && pt(h.on, 0)[0] > 78) { const [x] = pt(h.on, 0); txt += `<text class="pre" x="${Math.max(4, x - 6)}" y="${H - 14}" text-anchor="end">on ${Ts(h.on)}</text>`; }
  return `<svg width="${W}" height="${H}" aria-hidden="true"><defs><linearGradient id="el" ${G.v ? 'x1="0" x2="1" y1="0" y2="0"' : 'x1="0" x2="0" y1="0" y2="1"'}><stop offset="0" stop-color="#ffcf4d"/><stop offset="1" stop-color="#ff5a14"/></linearGradient></defs><path class="fill${h.ok ? '' : ' no'}" d="M${z0}L${P.map(q).join('L')}L${z1}Z" fill="url(#el)"/><path class="wire${h.ok ? '' : ' no'}" d="${line}"/>${txt}</svg>`;
}

function drawDial() {
  const { h, o } = check, t = drag && drag.moving ? S.dishes.find(d => d.id === drag.id).start : hoverT, x = h ? E.tempAt(h, t == null ? h.on : t) : null;
  const [a, b] = S.unit === 'F' ? [100, 500] : [40, 260];
  $('dial').style.transform = `rotate(${x == null ? -135 : -135 + 270 * Math.min(1, Math.max(0, (x - a) / (b - a)))}deg)`;
  $('dialText').textContent = x == null ? 'off' : Math.round(x) + '°' + S.unit;
}

/* ---------- the paper slip ---------- */
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
function moveText(m) {
  const bits = [], d = m.to - m.from;
  if (d) bits.push(`${E.mins(Math.abs(d))} ${d < 0 ? 'earlier' : 'later'}, in at <b>${T(m.to)}</b>`);
  if (m.laneTo !== m.laneFrom) bits.push(`to the ${E.where(m.laneTo, m.size, S.shelves)}`);
  return `<li><b>${esc(m.name)}</b> ${bits.join(', ')}</li>`;
}
function stepText(s) {
  const d = s.id && S.dishes.find(x => x.id === s.id), n = d ? esc(d.name) : '';
  switch (s.type) {
    case 'on': return [`Oven on, <b>${s.temp}°${S.unit}</b>`, 'flame'];
    case 'set': return [`Turn to <b>${s.temp}°${S.unit}</b>`, 'flame'];
    case 'off': return ['Oven off', 'flame'];
    case 'in': return [`<b>${n}</b> in <i>${E.where(d.lane, d.size, S.shelves)}</i>`, d];
    case 'out': return [`<b>${n}</b> out${s.rest ? ` <i>rest ${E.mins(s.rest)}</i>` : ''}`, d];
    case 'serve': return ['<b>Dinner</b>', 'bell'];
  }
}
const badge = x => typeof x === 'string' ? `<span class="bd">${I.sym(x)}</span>` : `<span class="bd food" style="--c:${COLORS[x.color][0]};--ink:${COLORS[x.color][1]}">${I.pic(x.icon)}</span>`;
function verdict() {
  const { ds, cl, plan } = check;
  if (!ds.length) return { cls: 'none', stamp: 'Empty', act: '' };
  if (!cl.length) return { cls: 'good', stamp: 'It all fits', act: 'cook' };
  if (plan.status !== 'ok' && !plan.complete) return drag ? { cls: 'bad', stamp: plural(cl.length, 'jam', 'jams'), act: 'fix' } : { cls: 'no', stamp: 'No fit yet', act: 'closest' };
  if (plan.status !== 'ok') return { cls: 'no', stamp: plan.status === 'wait' ? 'Not quite' : 'Won\'t fit', act: plan.plan ? 'closest' : '' };
  return { cls: 'bad', stamp: plural(cl.length, 'jam', 'jams'), act: 'fix' };
}
function drawTicket() {
  const { ds, o, cl, plan, ideas } = check, v = verdict(), t = $('ticket'), f = F();
  let h = `<div class="stamp ${v.cls}">${v.stamp}</div>`;
  if (v.cls === 'none') h += `<p class="lead">Add a dish. OvenJam works backwards from dinner at ${T(o.serve)}.</p><button class="big wide" data-add>Add a dish</button><p class="or">or open an example at the top.</p>`;
  if (v.cls === 'good') {
    const list = E.steps(ds, o);
    h += `<ol class="run">${E.groups(list).map(g => `<li><time>${Ts(g.t)}</time><div>${g.steps.map(s => { const [x, b] = stepText(s); return `<p>${badge(b)}<span>${x}</span></p>`; }).join('')}</div></li>`).join('')}</ol>`;
  } else if (v.cls === 'bad') {
    const many = cl.length > 3;
    h += `<ul class="why">${cl.slice(0, many ? 2 : 3).map(c => { const s = E.say(c, o, f); return `<li><b>${esc(s.title)}</b><span>${esc(s.text)}</span></li>`; }).join('')}</ul>${many ? `<p class="more">and ${cl.length - 2} more</p>` : ''}`;
    if (plan.status === 'ok') h += `<div class="fix"><h3>${plan.moves.length === 1 ? 'Move one dish and it fits' : `Move ${plan.moves.length} dishes and it fits`}</h3><ul>${plan.moves.map(moveText).join('')}</ul><button class="big wide" data-act="fix">Un-jam it</button></div>`;
  } else if (v.cls === 'no') {
    h += `<ul class="why">${(plan.reasons || []).slice(0, 3).map(c => { const s = E.say(c, o, f); return `<li><b>${esc(s.title)}</b><span>${esc(s.text)}</span></li>`; }).join('')}</ul>`;
    if (!plan.complete) h += `<p class="more">With this many dishes there are a lot of orders. OvenJam has not tried them all yet.</p><button class="big wide" data-act="longer">Keep looking</button>`;
    if (ideas && ideas.length) h += `<div class="fix"><h3>Any one of these makes it fit</h3>${ideas.map((x, i) => `<button class="idea" data-idea="${i}">${x.type === 'serve' ? `Dinner at <b>${T(x.serve)}</b>${x.serve >= 1440 ? ' the next day' : ''}, ${E.mins(x.by)} later` : x.type === 'from' ? `Start at <b>${T(x.from)}</b>${x.from < 0 && S.from >= 0 ? ' the day before' : ''}, ${E.mins(x.by)} earlier` : x.type === 'range' ? `Only if your recipe allows it: <b>${esc(x.name)}</b> at ${x.to}°${S.unit} too` : `<b>${esc(x.name)}</b> may wait ${E.mins(x.wait)}`}</button>`).join('')}</div>`;
    if (plan.plan && plan.moves.length) h += `<button class="ghost wide" data-act="closest">Show the closest plan</button>`;
  }
  if (v.cls === 'good') h += `<div class="acts"><button class="big" data-act="cook">Cook mode</button><button class="ghost" data-act="sheet">${I.sym('print')}Fridge sheet</button><button class="ghost" data-act="link">${I.sym('link')}Copy link</button></div>`;
  if (t._h !== h) { const y = t.querySelector('.run')?.scrollTop, was = t._v; t.innerHTML = h; t._h = h; t._v = v.cls; if (y) { const r = t.querySelector('.run'); if (r) r.scrollTop = y; } if (was !== v.cls && !still.matches) t.querySelector('.stamp').animate([{ transform: 'rotate(-14deg) scale(1.9)', opacity: 0 }, { transform: 'rotate(-3deg) scale(.94)', opacity: 1, offset: .7 }, { transform: 'rotate(-4deg)' }], { duration: 260, easing: 'ease-in' }); }
  $('bar').innerHTML = v.cls === 'none' ? '' : `<span class="stamp ${v.cls}">${v.stamp}</span>${v.act === 'fix' ? '<button class="big" data-act="fix">Un-jam it</button>' : v.act === 'cook' ? '<button class="big" data-act="cook">Cook mode</button>' : '<button class="big" data-act="why">See why</button>'}`;
  $('bar').className = 'bar ' + v.cls;
}

/* ---------- control panel ---------- */
function drawPanel() {
  const set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
  set('serve', T(S.serve)); set('from', T(S.from));
  $('fromLabel').textContent = S.from < 0 ? 'Start, day before' : 'I can start from';
  $('shelves').textContent = S.shelves; $('shLess').disabled = S.shelves <= 1; $('shMore').disabled = S.shelves >= 4;
  document.querySelectorAll('[data-unit]').forEach(b => b.setAttribute('aria-pressed', b.dataset.unit === S.unit));
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length;
  $('sound').innerHTML = I.sym(prefs.sound ? 'sound' : 'mute'); $('sound').setAttribute('aria-pressed', prefs.sound); $('sound').title = prefs.sound ? 'Sound is on' : 'Sound is off';
  $('theme').innerHTML = I.sym(prefs.theme === 'dark' ? 'sun' : 'moon'); $('theme').title = prefs.theme === 'dark' ? 'Kitchen lights on' : 'Kitchen lights off';
  document.documentElement.dataset.theme = prefs.theme; document.body.classList.toggle('h12', !prefs.h24);
  $('hint').innerHTML = !S.dishes.length ? '' : G.v ? 'Drag a block. Down is later, sideways is the shelf.' : 'Drag a block: left is earlier, up and down is the shelf. Keyboard: arrow keys move, <kbd>P</kbd> pins, <kbd>Delete</kbd> removes.';
}
function drawMenus() {
  $('menus').innerHTML = `<span>Examples</span>` + Menus.list.map(m => `<button data-menu="${m.key}" aria-pressed="${S.sample === m.key}">${m.name}</button>`).join('');
  $('exampleNote').textContent = S.sample ? 'This is an example with made-up numbers. Change them to what your recipes say.' : 'Use the numbers from your own recipes.';
  $('clear').hidden = !S.dishes.length;
}

/* ---------- dish cards ---------- */
const WAITS = [0, 5, 10, 15, 20, 30, 45, 60, 75, 90, 120];
let openCard = null;
function drawCards(how) {
  const c = $('cards'), key = S.dishes.map(d => d.id + d.icon + d.color + d.size + d.lock + d.wait).join() + S.unit + S.shelves + openCard;
  if (c._key !== key || how.cards) {
    c._key = key;
    const at = document.activeElement?.dataset?.f && [document.activeElement.closest('.card')?.dataset.id, document.activeElement.dataset.f];
    c.innerHTML = S.dishes.map(raw => {
      const d = seen(raw), [col, ink] = COLORS[d.color], waits = [...new Set([...WAITS, ...(d.wait == null ? [] : [d.wait])])].sort((a, b) => a - b), num = (f, label, unit, extra = '') => `<label class="f"><span>${label}</span><span class="in"><input type="number" inputmode="numeric" data-f="${f}" value="${d[f]}" ${extra}><em>${unit}</em></span></label>`;
      return `<article class="card ${openCard === d.id ? 'open' : ''}" data-id="${d.id}" style="--c:${col};--ink:${ink}">
<header><button class="picbtn" data-pick aria-label="Change picture and colour of ${esc(d.name)}">${I.pic(d.icon)}</button><input class="name" data-f="name" value="${esc(d.name)}" maxlength="40" aria-label="Name of the dish"><button class="mini" data-pin aria-pressed="${d.lock}" title="Pin: stays put when the oven is packed" aria-label="Pin ${esc(d.name)}">${I.sym('pin')}</button><button class="mini" data-del aria-label="Remove ${esc(d.name)}" title="Remove">${I.sym('x')}</button></header>
<button class="sum" data-open aria-expanded="${openCard === d.id}"></button>
<div class="fields">${num('temp', 'Oven heat', '°' + S.unit)}<div class="f two"><span>Also fine from / to</span><span class="in"><input type="number" inputmode="numeric" data-f="lo" value="${d.lo}" aria-label="Lowest heat that is fine for ${esc(d.name)}"><em>to</em><input type="number" inputmode="numeric" data-f="hi" value="${d.hi}" aria-label="Highest heat that is fine for ${esc(d.name)}"><em>°</em></span></div>
${num('mins', 'In the oven', 'min')}${num('rest', 'Rest after', 'min')}<label class="f"><span>Can wait</span><span class="in"><select data-f="wait"><option value="any" ${d.wait == null ? 'selected' : ''}>any time</option>${waits.map(w => `<option value="${w}" ${d.wait === w ? 'selected' : ''}>${w} min</option>`).join('')}</select></span></label>
<div class="f sizes" role="group" aria-label="Shelf space"><span>Shelf space</span><span class="seg">${[[1, 'Half a shelf', '<path d="M2 15h28"/><rect x="4" y="5" width="11" height="9" rx="2"/>'], [2, 'One shelf', '<path d="M2 15h28"/><rect x="4" y="5" width="24" height="9" rx="2"/>'], [4, 'Two shelves', '<path d="M2 15h28M2 8h2M28 8h2"/><rect x="5" y="1" width="22" height="13" rx="2"/>']].map(([s, n, p]) => `<button data-size="${s}" aria-pressed="${d.size === s}" title="${n}" aria-label="${n}"><svg viewBox="0 0 32 18" aria-hidden="true">${p}</svg></button>`).join('')}</span></div></div>
<footer></footer></article>`;
    }).join('') + (S.dishes.length < 12 ? `<button class="addcard" data-add>${I.sym('plus')}<b>Add a dish</b></button>` : '');
    if (at && at[0]) c.querySelector(`.card[data-id="${at[0]}"] [data-f="${at[1]}"]`)?.focus();
  }
  for (const raw of S.dishes) {
    const d = seen(raw), e = c.querySelector(`.card[data-id="${d.id}"]`), bad = check.cl.some(x => x.a.id === d.id || (x.b && x.b.id === d.id));
    e.classList.toggle('bad', bad);
    for (const f of ['temp', 'lo', 'hi', 'mins', 'rest', 'name']) { const x = e.querySelector(`[data-f="${f}"]`); if (x !== document.activeElement || how.sync) x.value = d[f]; }
    const line = `<span>In <b>${T(d.start)}</b></span><span>Out <b>${T(E.end(d))}</b></span><span>${E.where(d.lane, d.size, S.shelves)}</span>`;
    e.querySelector('footer').innerHTML = line;
    e.querySelector('.sum').innerHTML = `${line}<em>${d.temp}°, ${d.mins} min</em>`;
  }
}

/* ---------- actions ---------- */
let nid = 0;
function addDish() {
  if (S.dishes.length >= 12) return toast('Twelve dishes is the most OvenJam plans at once.');
  const used = new Set(S.dishes.map(d => d.color)), color = Object.keys(COLORS).find(c => !used.has(c)) || Object.keys(COLORS)[S.dishes.length % 10], id = 'n' + Date.now().toString(36) + nid++;
  const F_ = S.unit === 'F', d = { id, name: 'New dish', icon: 'dish', color, u: S.unit, temp: F_ ? 350 : 180, lo: F_ ? 325 : 170, hi: F_ ? 375 : 190, mins: 30, rest: 0, wait: null, size: 1, start: 0, lane: 0, lock: false };
  openCard = id;
  change(() => { const p = E.insert(d, view(), opts()); d.start = p.start; d.lane = p.lane; S.dishes.push(d); });
  const e = document.querySelector(`.card[data-id="${id}"]`), n = e.querySelector('.name');
  n.focus({ preventScroll: true }); n.select();
  e.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
}
function removeDish(id) {
  const d = S.dishes.find(x => x.id === id);
  change(() => { S.dishes = S.dishes.filter(x => x.id !== id); });
  toast(`${d.name} removed.`, 'Undo', () => travel(undo, redo));
}
const ownUnits = d => { if (d.u !== S.unit) Object.assign(d, seen(d), { u: S.unit }); delete d.alt; };
function edit(id, f, raw) {
  const d = S.dishes.find(x => x.id === id); let v = raw;
  if (!d) return;
  if (f === 'name') { v = raw.trim().slice(0, 40) || 'Dish'; return change(() => { if (v !== d.name) { d.name = v; const g = I.guess(v); if (g && d.icon === 'dish') d.icon = g; } }, { keepExample: false }); }
  if (f === 'wait') return change(() => { d.wait = raw === 'any' ? null : Number(raw); });
  v = Math.round(Number(raw));
  const lim = { mins: [1, 1200], rest: [0, 600], temp: TEMP[S.unit], lo: TEMP[S.unit], hi: TEMP[S.unit] }[f];
  if (raw === '' || !Number.isFinite(v)) return refresh({ sync: true });
  const c = Math.min(lim[1], Math.max(lim[0], v));
  if (c !== v) toast(`${f === 'mins' || f === 'rest' ? 'Minutes' : 'Heat'} must be between ${lim[0]} and ${lim[1]}.`);
  change(() => {
    const stop = E.end(d) + d.rest;
    if (f === 'temp' || f === 'lo' || f === 'hi') {
      const was = seen(d), low = was.temp - was.lo, high = was.hi - was.temp;
      if (was[f] === c) return;
      ownUnits(d); d[f] = c;
      if (f === 'temp') { d.lo = Math.max(lim[0], c - low); d.hi = Math.min(lim[1], c + high); }
      else if (d.lo > d.temp) { d.lo = d.temp; toast('The lowest heat cannot be above the oven heat.'); }
      else if (d.hi < d.temp) { d.hi = d.temp; toast('The highest heat cannot be below the oven heat.'); }
    } else { if (d[f] === c) return; d[f] = c; d.start = Math.floor((stop - d.rest - d.mins) / 5) * 5; }
  }, { sync: true });
}
const parseTime = s => {
  const m = /^\s*(\d{1,2})(?:\s*[:.h]?\s*(\d{2}))?\s*(a|p)?\.?\s*m?\.?\s*$/i.exec(s); if (!m) return null;
  let h = +m[1]; const n = +(m[2] || 0); if (n > 59 || h > 24) return null;
  if (m[3]) { if (h > 12 || !h) return null; h = h % 12 + (/p/i.test(m[3]) ? 12 : 0); }
  return (h % 24) * 60 + n;
};
function setServe(t) { change(() => { const by = t - S.serve; S.serve = t; if (S.from >= t) S.from -= 1440; if (S.from < t - 1440) S.from += 1440; for (const d of S.dishes) d.start += by; }, { land: false, sync: true }); }
function pack() {
  if (!S.dishes.length) return addDish();
  const r = E.solve(view(), opts(), { ms: 1500 });
  if (!r.plan) { refresh(); return goTicket(); }
  change(() => applyPlan(r.plan), { land: true, keepExample: true });
  if (r.status !== 'ok') goTicket();
  else if (!r.plan.some((p, i) => p.start !== check.ds[i].start)) document.querySelectorAll('.tile').forEach((e, i) => land(e, i * 50));
}
const goTicket = () => { if (G.v) $('ticket').scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); };
function act(a) {
  const p = check.plan;
  if (a === 'fix' && p && p.plan) { change(() => applyPlan(p.plan), { land: true, keepExample: true }); }
  if (a === 'closest' && p && p.plan) change(() => applyPlan(p.plan), { land: true, keepExample: true });
  if (a === 'why') goTicket();
  if (a === 'longer') { const b = document.querySelector('[data-act=longer]'); if (b) { b.textContent = 'Looking\u2026'; b.disabled = true; } setTimeout(() => { const r = E.solve(view(), opts(), { ms: 9000, nodes: 3e7 }); if (r.status === 'ok') change(() => applyPlan(r.plan), { land: true, keepExample: true }); else { r.moves = []; render({ plan: r }); toast(r.complete ? 'All orders tried. None fits.' : 'Still nothing. Try one of the changes on the slip.'); } }, 40); }
  if (a === 'cook') window.Cook.ask();
  if (a === 'sheet') openSheet();
  if (a === 'link') copy(location.href.split('#')[0] + '#menu=' + pack64(S), 'Link copied. Open it on your phone to cook from there.');
}
function useIdea(x) {
  change(() => {
    if (x.type === 'serve') S.serve = x.serve % 1440;
    if (x.type === 'from') S.from = x.from;
    if (x.type === 'range') { const d = S.dishes.find(q => q.id === x.id); ownUnits(d); d[x.side] = x.to; }
    if (x.type === 'wait') S.dishes.find(q => q.id === x.id).wait = x.wait;
    if (x.type === 'serve' && x.serve >= 1440) S.from -= 1440;
    const r = E.solve(view(), opts(), { ms: 1500 }); if (r.plan) applyPlan(r.plan);
  }, { land: true, sync: true });
}
const pack64 = s => btoa(unescape(encodeURIComponent(JSON.stringify({ ...s, dishes: s.dishes.map(({ id, ...d }) => d) })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack64 = t => { try { return JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; } };
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); toast(ok ? msg : 'Copying did not work in this browser.'); }
}
let toastT = 0;
function toast(msg, label, fn) {
  const t = $('toast'); t.innerHTML = `<span>${esc(msg)}</span>${label ? `<button>${esc(label)}</button>` : ''}`; t.classList.add('on');
  if (label) t.querySelector('button').onclick = () => { t.classList.remove('on'); fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), label ? 7000 : 3600);
}

/* ---------- dragging ---------- */
const stage = $('stage');
stage.addEventListener('pointerdown', e => {
  const t = e.target.closest('.tile'); if (!t || e.button > 0 || drag) return;
  const d = S.dishes.find(x => x.id === t.dataset.id);
  Sound.wake && prefs.sound && Sound.wake();
  drag = { id: d.id, el: t, x: e.clientX, y: e.clientY, start: d.start, lane: d.lane, moving: false, pid: e.pointerId, before: snap(), land: [] };
  t.focus({ preventScroll: true });
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pid) {
    const w = $('window').getBoundingClientRect(), over = e.clientX > w.left && e.clientX < w.right && e.clientY > w.top && e.clientY < w.bottom, was = hoverT;
    hoverT = over && G && check ? Math.round(G.T0 + ((G.v ? e.clientY - w.top : e.clientX - w.left) - G.a0) / G.px) : null;
    if (hoverT !== was && check) drawDial();
    return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, d = S.dishes.find(x => x.id === drag.id);
  if (!drag.moving) {
    if (Math.hypot(dx, dy) < 5) return;
    if (d.lock) { toast(`${d.name} is pinned. Unpin it to move it.`); drag = null; return; }
    drag.moving = true; drag.el.setPointerCapture?.(e.pointerId); document.body.classList.add('dragging');
    drag.land = E.landing(seen(d), view().filter(x => x.id !== d.id), opts());
  }
  const a = G.v ? dy : dx, c = G.v ? dx : dy, o = opts();
  const start = Math.max(Math.ceil(G.T0 / 5) * 5, Math.min(Math.floor((G.T1 - d.mins) / 5) * 5, Math.round((drag.start + a / G.px) / 5) * 5));
  const pos = E.lanePositions({ ...d, lane: null }, o), want = across(drag.lane) + c;
  const lane = pos.length ? pos.reduce((b, l) => Math.abs(across(l) - want) < Math.abs(across(b) - want) ? l : b) : 0;
  if (start !== d.start || lane !== d.lane || !drag.drawn) { d.start = start; d.lane = lane; drag.drawn = true; render(); }
  const la = drag.start * G.px + a - d.start * G.px, lc = want - across(lane), lim = v => Math.max(-26, Math.min(26, v));
  drag.el.firstElementChild.style.transform = G.v ? `translate(${lim(lc)}px,${lim(la)}px) rotate(${lim(dx) / 22}deg)` : `translate(${lim(la)}px,${lim(lc)}px) rotate(${lim(dx) / 30}deg)`;
});
function drop(cancel) {
  if (!drag) return;
  const g = drag, d = S.dishes.find(x => x.id === g.id); drag = null;
  document.body.classList.remove('dragging');
  if (!g.moving) return;
  g.el.firstElementChild.style.transform = '';
  if (cancel) S = JSON.parse(g.before);
  else if (snap() !== g.before) { undo.push(g.before); redo = []; }
  refresh(); if (!cancel) { land(g.el, 0); Sound.clang(d.size); }
}
addEventListener('pointerup', e => { if (drag && e.pointerId === drag.pid) drop(false); });
addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.pid) drop(true); });
stage.addEventListener('dblclick', e => { const t = e.target.closest('.tile'); if (t) toCard(t.dataset.id); });
function toCard(id) { openCard = id; drawCards({ cards: true }); const c = document.querySelector(`.card[data-id="${id}"]`); c.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }); c.querySelector('[data-f=mins]').focus({ preventScroll: true }); }

/* ---------- keyboard ---------- */
addEventListener('keydown', e => {
  if (!$('cook').hidden || !$('sheetwrap').hidden) return;
  if (e.key === 'Escape') { if (drag) return drop(true); closePops(); }
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && !typing && /^[zy]$/i.test(e.key)) { e.preventDefault(); return e.key.toLowerCase() === 'y' || e.shiftKey ? travel(redo, undo) : travel(undo, redo); }
  const t = document.activeElement.closest?.('.tile'); if (!t || e.ctrlKey || e.metaKey) return;
  const d = S.dishes.find(x => x.id === t.dataset.id), key = e.key, time = G.v ? { ArrowUp: -5, ArrowDown: 5 }[key] : { ArrowLeft: -5, ArrowRight: 5 }[key], side = G.v ? { ArrowLeft: -1, ArrowRight: 1 }[key] : { ArrowUp: -1, ArrowDown: 1 }[key];
  if (time || side) {
    e.preventDefault();
    if (d.lock) return toast(`${d.name} is pinned. Press P to unpin it.`);
    const pos = E.lanePositions({ ...d, lane: null }, opts()).sort((a, b) => a - b), at = pos.indexOf(d.lane);
    const lane = side ? pos[Math.max(0, Math.min(pos.length - 1, at + side))] : d.lane, start = time ? Math.min(S.serve + 20 - d.mins, d.start + time * (e.shiftKey ? 3 : 1)) : d.start;
    if (lane !== d.lane || start !== d.start) { change(() => { d.start = Math.round(start / 5) * 5; d.lane = lane ?? 0; }, { keepExample: true }); if (side) Sound.clang(d.size); }
  } else if (/^p$/i.test(key)) change(() => { d.lock = !d.lock; }, { keepExample: true });
  else if (key === 'Delete' || key === 'Backspace') { e.preventDefault(); removeDish(d.id); }
  else if (key === 'Enter' || key === ' ') { e.preventDefault(); toCard(d.id); }
});

/* ---------- clicks and fields ---------- */
document.addEventListener('click', e => {
  const q = s => e.target.closest(s); let b;
  if ((b = q('[data-menu]'))) { const before = snap(); undo.push(before); redo = []; fresh(b.dataset.menu); openCard = null; document.querySelectorAll('.tile').forEach(x => x.remove()); lastFit = null; refresh({ land: true, quiet: true }); S.dishes.forEach((d, i) => Sound.clang(d.size, i * .055 + .16)); return; }
  if (q('[data-add]')) return addDish();
  if ((b = q('[data-act]'))) return act(b.dataset.act);
  if ((b = q('[data-idea]'))) return useIdea(check.ideas[+b.dataset.idea]);
  if ((b = q('[data-nudge]'))) return setServe((S.serve + +b.dataset.nudge + 1440) % 1440);
  if ((b = q('[data-unit]'))) { prefs.unit = b.dataset.unit; write(PREF, prefs); return change(() => { S.unit = b.dataset.unit; }, { sync: true, keepExample: true }); }
  const card = q('.card');
  if (card) {
    const id = card.dataset.id, d = S.dishes.find(x => x.id === id);
    if ((b = q('[data-size]'))) return change(() => { d.size = +b.dataset.size; const pos = E.lanePositions({ ...d, lane: null }, opts()); if (!pos.includes(d.lane)) d.lane = pos.includes(d.lane & ~1) ? d.lane & ~1 : pos[0] ?? 0; });
    if (q('[data-pin]')) return change(() => { d.lock = !d.lock; }, { keepExample: true });
    if (q('[data-del]')) return removeDish(id);
    if (q('[data-open]')) { openCard = openCard === id ? null : id; return drawCards({ cards: true }); }
    if ((b = q('[data-pick]'))) return openPicker(b, d);
  }
  if ((b = q('#picker [data-icon]'))) { change(() => { S.dishes.find(x => x.id === $('picker').dataset.id).icon = b.dataset.icon; }, { keepExample: true }); return closePops(); }
  if ((b = q('#picker [data-color]'))) { change(() => { S.dishes.find(x => x.id === $('picker').dataset.id).color = b.dataset.color; }, { keepExample: true }); return closePops(); }
  if (!q('.pop') && !q('#setBtn')) closePops();
});
$('cards').addEventListener('change', e => { const f = e.target.dataset.f; if (f) edit(e.target.closest('.card').dataset.id, f, e.target.value); });
$('cards').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
$('cards').addEventListener('focusin', e => { if (e.target.matches('input[type=number]')) e.target.select(); });
for (const id of ['serve', 'from']) {
  const x = $(id);
  x.addEventListener('focus', () => x.select());
  x.addEventListener('keydown', e => { if (e.key === 'Enter') x.blur(); if (e.key === 'Escape') { x.value = T(S[id]); x.blur(); } });
  x.addEventListener('change', () => {
    const t = parseTime(x.value);
    if (t == null) { toast('Type a time like 19:00 or 7 pm.'); x.value = T(S[id]); return; }
    if (id === 'serve') { if (t !== S.serve) setServe(t); } else change(() => { S.from = t >= S.serve ? t - 1440 : t; }, { sync: true });
    x.value = T(S[id]);
  });
}
$('shLess').onclick = () => change(() => { S.shelves--; S.dishes.forEach(d => { const p = E.lanePositions({ ...d, lane: null }, opts()); if (!p.includes(d.lane)) d.lane = p.length ? Math.max(...p) : 0; }); });
$('shMore').onclick = () => change(() => { S.shelves++; });
$('solve').onclick = pack;
$('undo').onclick = () => travel(undo, redo); $('redo').onclick = () => travel(redo, undo);
$('sound').onclick = () => { prefs.sound = !prefs.sound; Sound.set(prefs.sound); write(PREF, prefs); drawPanel(); if (prefs.sound) Sound.clang(1); };
$('theme').onclick = () => { prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark'; write(PREF, prefs); drawPanel(); };
$('clear').onclick = () => { change(() => { S.dishes = []; }); toast('The oven is empty.', 'Undo', () => travel(undo, redo)); };

/* ---------- pop-ups ---------- */
function closePops() { $('settings').hidden = $('picker').hidden = true; $('setBtn').setAttribute('aria-expanded', 'false'); }
function place(p, by) { p.hidden = false; const r = by.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight; p.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + 'px'; p.style.top = (r.bottom + h + 14 > innerHeight && r.top - h - 10 > 0 ? r.top - h - 10 : Math.min(innerHeight - h - 10, r.bottom + 10)) + 'px'; }
function openPicker(b, d) {
  const p = $('picker'); closePops(); p.dataset.id = d.id;
  p.innerHTML = `<h3>Picture</h3><div class="pics" style="--c:${COLORS[d.color][0]};--ink:${COLORS[d.color][1]}">${I.food.map(k => `<button data-icon="${k}" aria-pressed="${k === d.icon}" aria-label="${k}">${I.pic(k)}</button>`).join('')}</div><h3>Colour</h3><div class="cols">${Object.entries(COLORS).map(([k, [c]]) => `<button data-color="${k}" aria-pressed="${k === d.color}" style="background:${c}" aria-label="${k}"></button>`).join('')}</div>`;
  place(p, b); p.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
}
$('setBtn').onclick = () => {
  const p = $('settings'), open = p.hidden; closePops(); if (!open) return;
  const per = S.unit === 'F' ? '20°F' : '10°C';
  p.innerHTML = `<h3>How your oven behaves</h3><p>Guesses to start with. Time your own oven once and type it in.</p>
<label>Preheating takes <span class="in"><input type="number" data-p="preheat" min="0" max="60" value="${prefs.preheat}"><em>min</em></span></label>
<label>Getting ${per} hotter <span class="in"><input type="number" data-p="up" min="0" max="15" step="0.5" value="${prefs.up}"><em>min</em></span></label>
<label>Getting ${per} cooler <span class="in"><input type="number" data-p="down" min="0" max="30" step="0.5" value="${prefs.down}"><em>min</em></span></label>
<div class="line"><span>Clock</span><span class="seg"><button data-h="1" aria-pressed="${prefs.h24}">19:00</button><button data-h="0" aria-pressed="${!prefs.h24}">7:00 pm</button></span></div>`;
  place(p, $('setBtn')); $('setBtn').setAttribute('aria-expanded', 'true');
};
$('settings').addEventListener('change', e => { const k = e.target.dataset.p; if (!k) return; const v = Number(e.target.value), m = { preheat: 60, up: 15, down: 30 }[k]; prefs[k] = Number.isFinite(v) && e.target.value !== '' ? Math.max(0, Math.min(m, v)) : prefs[k]; e.target.value = prefs[k]; write(PREF, prefs); refresh(); });
$('settings').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; prefs.h24 = b.dataset.h === '1'; write(PREF, prefs); $('settings').querySelectorAll('[data-h]').forEach(x => x.setAttribute('aria-pressed', x === b)); refresh(); });

/* ---------- fridge sheet ---------- */
function fillSheet() {
  const { ds, o, h, cl } = check;
  if (!ds.length) { $('sheet').innerHTML = '<h2>The oven is empty</h2><p>Add a dish in OvenJam, then print again.</p>'; return; }
  const list = E.groups(E.steps(ds, o).filter(s => h.ok || s.type !== 'set')), a = h.on, b = o.serve, pc = t => ((t - a) / (b - a) * 100).toFixed(2) + '%';
  const L = S.shelves, rowH = 44;
  $('sheet').innerHTML = `<header><div><small>One oven, one plan</small><h2>Dinner at ${T(o.serve)}</h2></div>${`<img src="docs/icon.svg" alt="" width="64" height="64">`}</header>
${cl.length ? `<p class="warn">This plan does not fit yet: ${plural(cl.length, 'clash', 'clashes')}. Un-jam it before you cook from this sheet.</p>` : ''}
<div class="plan" style="height:${L * rowH * 1 + (L - 1) * 8 + 22}px">${shelfNames().map((n, i) => `<i style="top:${i * (rowH + 8) + rowH}px"></i>`).join('')}${ds.map(d => { const [c, ink] = COLORS[d.color], top = (d.lane >> 1) * (rowH + 8) + (d.size === 1 ? d.lane % 2 * rowH / 2 : 0), hh = d.size === 1 ? rowH / 2 : d.size === 2 ? rowH : rowH * 2 + 8; return `<span style="left:${pc(d.start)};width:${(d.mins / (b - a) * 100).toFixed(2)}%;top:${top}px;height:${hh}px;background:${c};color:${ink}">${d.mins / (b - a) > .085 ? `<u>${esc(d.name)}</u>` : ''}</span>`; }).join('')}${(() => { let x = ''; const step = [30, 60, 120, 180, 240].find(m => m / (b - a) > (G.v ? .15 : .08)) || 360; for (let t = Math.ceil(a / step) * step; t <= b; t += step) x += `<em style="left:${pc(t)}${t < b && t > b - (b - a) * .07 ? ';display:none' : t > b - (b - a) * .03 ? ';transform:translateX(-100%)' : t < a + (b - a) * .03 ? ';transform:none' : ''}">${Ts(t)}</em>`; return x; })()}</div>
<table><thead><tr><th>Time</th><th>What to do</th><th>Done</th></tr></thead><tbody>${list.map(g => g.steps.map((s, i) => `<tr class="${i ? 'same' : ''} r-${s.type}"><td>${i ? '' : T(g.t) + (g.t < 0 ? '<small>day before</small>' : '')}</td><td>${s.type === 'serve' ? 'Everything on the table' : s.type === 'in' || s.type === 'out' ? stepText(s)[0].replace(/ <i>/, '<i>, ') : stepText(s)[0]}</td><td><span class="tick"></span></td></tr>`).join('')).join('')}</tbody></table>
<div class="cols2"><div><h3>Running late?</h3><p>Everything that is not in yet moves by the same number of minutes. Dinner moves too.</p></div><div><h3>My notes</h3><p class="lines"></p></div></div>
<footer>Times and temperatures were typed in from your recipes. OvenJam only did the clock maths. Check that everything is cooked the way your recipe says.</footer>`;
}
function openSheet() { fillSheet(); $('sheetwrap').hidden = false; document.body.classList.add('modal'); $('sheetPrint').focus(); }
addEventListener('beforeprint', () => { if (!drag && $('sheetwrap').hidden) fillSheet(); }); // Ctrl+P on the plan prints the sheet too
function closeSheet() { $('sheetwrap').hidden = true; document.body.classList.remove('modal'); document.querySelector('#ticket [data-act=sheet]')?.focus({ preventScroll: true }); }
$('sheetClose').onclick = closeSheet; $('sheetPrint').onclick = () => print();
$('sheetCopy').onclick = () => { const strip = s => s.replace(/ ?<i>/g, ', ').replace(/<[^>]+>/g, '').replace(/ ,/g, ','); const tx = document.createElement('textarea'); tx.innerHTML = `Dinner at ${T(S.serve)}\n` + E.steps(check.ds, check.o).map(s => `${T(s.t)}  ${strip(stepText(s)[0])}`).join('\n'); copy(tx.value, 'Copied as text.'); };
$('sheetwrap').addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

/* ---------- start ---------- */
[['undo', 'undo'], ['redo', 'redo'], ['setBtn', 'gear'], ['shLess', 'minus'], ['shMore', 'plus']].forEach(([id, k]) => { $(id).innerHTML = I.sym(k); });
document.querySelectorAll('.nudge').forEach(b => { b.innerHTML = I.sym(+b.dataset.nudge < 0 ? 'minus' : 'plus'); });
function boot() {
  const m = /#menu=([\w-]+)/.exec(location.hash), linked = m && valid(unpack64(m[1]));
  if (m) history.replaceState(null, '', location.href.split('#')[0]);
  S = linked || valid(read(KEY));
  const first = !S; if (first) fresh('sunday');
  Sound.set(prefs.sound);
  render({ land: true, quiet: true });
  if (m && !linked) toast('That link could not be read. Here is your last menu instead.');
  if (linked) { write(KEY, S); toast('Menu opened from the link.'); }
  Heat.start($('heat'), () => { if (!check || !check.h) return .25; const [a, b] = S.unit === 'F' ? [250, 480] : [120, 250], x = E.tempAt(check.h, drag ? S.dishes.find(d => d.id === drag.id)?.start ?? check.h.on : hoverT ?? check.h.on); return .55 + .5 * Math.max(0, Math.min(1, (x - a) / (b - a))); });
}
let rt = 0, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(() => render({ quiet: true }), 60); });
boot();
document.fonts?.ready.then(() => render({ quiet: true }));
