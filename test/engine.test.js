/* node test/engine.test.js : checks the planner with a checker that shares no code with the engine. */
const assert = require('assert'), E = require('../js/engine.js'), Menus = require('../js/menus.js');
let passed = 0;
const test = (name, fn) => { const t = Date.now(); fn(); passed++; console.log('ok   ' + name + ' (' + (Date.now() - t) + ' ms)'); };
const opts = (m, unit = 'C', extra = {}) => ({ serve: m.serve, from: m.from, shelves: m.shelves, preheat: 15, up: unit === 'C' ? 0.2 : 0.2 / 1.8, down: unit === 'C' ? 0.4 : 0.4 / 1.8, ...extra });

/* Minute-by-minute check, written separately on purpose. */
function verify(plan, o, { waits = true, from = true } = {}) {
  const bad = [], first = Math.min(...plan.map(d => d.start)), last = Math.max(...plan.map(d => d.start + d.mins));
  for (const d of plan) {
    if (d.start + d.mins + d.rest > o.serve) bad.push(d.name + ' ends after serving');
    if (from && d.start - o.preheat < o.from) bad.push(d.name + ' starts too early');
    if (waits && d.wait != null && o.serve - d.start - d.mins - d.rest > d.wait) bad.push(d.name + ' waits too long');
    if (d.lane < 0 || d.lane + d.size > o.shelves * 2 || (d.size > 1 && d.lane % 2)) bad.push(d.name + ' is not on a real shelf');
  }
  const h = E.heat(plan, o);
  if (!h.ok) bad.push('no temperature plan');
  for (let t = first; t < last; t++) {
    const slots = Array(o.shelves * 2).fill(null), inside = plan.filter(d => d.start <= t && t < d.start + d.mins);
    for (const d of inside) for (let l = d.lane; l < d.lane + d.size; l++) { if (slots[l]) bad.push(`${d.name} on ${slots[l]} at ${t}`); slots[l] = d.name; }
    for (const at of [t, t + 1]) { const x = E.tempAt(h, at); for (const d of inside) if (x < d.lo - 1e-6 || x > d.hi + 1e-6) bad.push(`${d.name} at ${x} degrees, minute ${at}`); }
  }
  for (let i = 1; i < h.points.length; i++) {
    const a = h.points[i - 1], b = h.points[i], dt = b.t - a.t, dx = b.temp - a.temp;
    if (dx && dt < Math.abs(dx) * (dx > 0 ? o.up : o.down) - 1e-6) bad.push('temperature changes faster than the oven can');
  }
  return [...new Set(bad)];
}

for (const unit of ['C', 'F']) for (const { key, name } of Menus.list) if (key !== 'impossible') test(`${name} (${unit}): everything fits, in range, ready on time`, () => {
  const m = Menus.make(key, unit), o = opts(m, unit), r = E.solve(m.dishes, o);
  assert.equal(r.status, 'ok');
  assert.deepEqual(verify(r.plan, o), []);
  assert.deepEqual(E.clashes(r.plan, o), []);
});

test('an oven that changes heat at once (0 minutes typed in) still gets the right settings', () => {
  for (const [up, down] of [[0, 0], [0, .4], [.2, 0]]) for (const { key } of Menus.list) if (key !== 'impossible') {
    const m = Menus.make(key, 'C'), o = opts(m, 'C', { up, down, preheat: 0 }), r = E.solve(m.dishes, o), h = E.heat(r.plan, o);
    assert.equal(r.status, 'ok'); assert.ok(h.ok, key);
    for (const d of r.plan) for (let t = d.start; t < d.start + d.mins; t++) { const x = E.tempAt(h, t + .5); assert.ok(x >= d.lo - 1e-6 && x <= d.hi + 1e-6, `${key}: ${d.name} at ${x}`); }
    if (key === 'sunday') assert.ok(E.steps(r.plan, o).some(s => s.type === 'set'));
  }
});

test('the dial is not turned so early that a short dish going in during the change gets too hot', () => {
  const o = { serve: 1140, from: 900, shelves: 3, preheat: 0, up: .2, down: .4 }, d = (id, temp, lo, hi, mins, start, size) => ({ id, name: id, temp, lo, hi, mins, rest: 10, wait: null, size, start, lane: 0 });
  const plan = [d('a', 170, 150, 180, 1, 1105, 2), d('b', 200, 180, 200, 1, 1110, 4), d('c', 230, 210, 250, 15, 1115, 4)];
  assert.deepEqual(E.clashes(plan, o), []); assert.deepEqual(verify(plan, o), []);
});

test('impossible menu is reported, with a reason and ideas that really work', () => {
  const m = Menus.make('impossible', 'C'), o = opts(m), r = E.solve(m.dishes, o);
  assert.equal(r.status, 'impossible');
  assert.equal(r.complete, true);
  assert.ok(r.reasons.some(x => x.type === 'start' && x.by > 0));
  assert.ok(r.reasons.some(x => x.type === 'pair'));
  const ideas = E.ideas(m.dishes, o, r, 40);
  assert.ok(ideas.length >= 2);
  for (const i of ideas) {
    const o2 = { ...o }, ds = m.dishes.map(d => ({ ...d }));
    if (i.type === 'serve') o2.serve = i.serve; if (i.type === 'from') o2.from = i.from;
    if (i.type === 'range') ds.find(d => d.id === i.id)[i.side] = i.to;
    const r2 = E.solve(ds, o2);
    assert.equal(r2.status, 'ok', i.type);
    assert.deepEqual(verify(r2.plan, o2), []);
  }
});

test('a dish that alone takes too long, and a dish that is too big, are named', () => {
  const o = { serve: 1140, from: 1080, shelves: 1, preheat: 15, up: .2, down: .4 };
  const d = { id: 'a', name: 'Ham', temp: 170, lo: 160, hi: 180, mins: 90, rest: 0, wait: null, size: 2, start: 0, lane: 0 };
  assert.equal(E.solve([d], o).reasons[0].type, 'alone');
  assert.equal(E.solve([{ ...d, mins: 20, size: 4 }], o).reasons[0].type, 'big');
});

test('running 15 minutes late moves the later steps, and only those', () => {
  const m = Menus.make('sunday', 'C'), o = opts(m), plan = E.solve(m.dishes, o).plan;
  const chicken = plan.find(d => d.name === 'Roast chicken'), now = chicken.start + 5;
  const inside = plan.filter(d => d.start <= now).map(d => d.id);
  const late = E.delay(plan, o, 15, inside);
  assert.equal(late.o.serve, o.serve + 15);
  late.dishes.forEach((d, i) => assert.equal(d.start, plan[i].start + (inside.includes(d.id) ? 0 : 15)));
  assert.deepEqual(verify(late.dishes, late.o, { waits: false }), []);
  const before = E.steps(plan, o), after = E.steps(late.dishes, late.o);
  for (const s of before.filter(s => s.id && s.type === 'in' && s.t > now)) assert.equal(after.find(x => x.id === s.id && x.type === 'in').t, s.t + 15);
  // the chicken itself needs 15 minutes more
  const more = E.delay(plan, o, 15, inside, chicken.id);
  assert.equal(more.dishes.find(d => d.id === chicken.id).mins, chicken.mins + 15);
  assert.deepEqual(verify(more.dishes, more.o, { waits: false }), []);
});

test('clash words name the dishes and the numbers', () => {
  const o = { serve: 1140, from: 900, shelves: 2, preheat: 15, up: .2, down: .4 };
  const pie = { id: 'a', name: 'Pie', temp: 170, lo: 160, hi: 180, mins: 40, rest: 0, wait: null, size: 1, start: 1080, lane: 0 };
  const pot = { id: 'b', name: 'Potatoes', temp: 210, lo: 200, hi: 220, mins: 40, rest: 0, wait: null, size: 2, start: 1100, lane: 0 };
  const c = E.clashes([pie, pot], o);
  assert.deepEqual(c.map(x => x.type).sort(), ['space', 'temp']);
  const s = E.say(c.find(x => x.type === 'temp'), o, { h24: true, unit: 'C' });
  assert.ok(s.text.includes('200 to 220') && s.text.includes('160 to 180') && s.text.includes('18:20'));
  const g = E.clashes([{ ...pie, start: 1058 }, pot], o);          // 2 minutes gap, 20 degrees up = 4 minutes
  assert.deepEqual(g.map(x => [x.type, x.need, x.got]), [['gap', 4, 2]]);
  assert.deepEqual(E.clashes([{ ...pie, start: 1056 }, pot], o), []);
});

test('repair moves one dish when one is enough', () => {
  const m = Menus.make('sunday', 'C'), o = opts(m), plan = E.solve(m.dishes, o).plan;
  const d = plan.find(x => x.name === 'Honey carrots'); d.start -= 60;
  assert.ok(E.clashes(plan, o).length);
  const r = E.repair(plan, o);
  assert.equal(r.moves.length, 1);
  assert.deepEqual(verify(r.plan, o), []);
});

test('pinned dishes stay where they are', () => {
  const m = Menus.make('christmas', 'C'), o = opts(m), plan = E.solve(m.dishes, o).plan;
  const c = plan.find(x => x.name === 'Red cabbage'); c.lock = true;
  const r = E.solve(plan.map(d => ({ ...d })), o);
  assert.equal(r.plan.find(x => x.id === c.id).start, c.start);
  assert.deepEqual(verify(r.plan, o), []);
});

/* Random menus. Every accepted plan is checked minute by minute; for small ones, "impossible" is compared with brute force. */
let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648, Math.floor(seed / 65536) % n);
const random = n => Array.from({ length: n }, (_, i) => { const temp = 150 + 10 * rnd(8); return { id: 'r' + i, name: 'Dish ' + i, temp, lo: temp - 5 * rnd(4), hi: temp + 5 * rnd(4), mins: 10 + 5 * rnd(12), rest: 5 * rnd(4), wait: rnd(3) ? 10 + 10 * rnd(6) : null, size: [1, 1, 2, 2, 4][rnd(5)], start: 900 + 5 * rnd(40), lane: 0 }; });

test('300 random menus: every plan passes the separate check', () => {
  const count = { ok: 0, wait: 0, impossible: 0 };
  for (let k = 0; k < 300; k++) {
    const ds = random(3 + rnd(5)), o = { serve: 1140, from: 1140 - 90 - 10 * rnd(20), shelves: 2 + rnd(2), preheat: 10 + rnd(10), up: .2, down: .4 }, r = E.solve(ds, o, { nodes: 60000 });
    count[r.status]++;
    if (r.status === 'ok') assert.deepEqual(verify(r.plan, o), [], 'menu ' + k);
    if (r.status === 'wait') assert.deepEqual(verify(r.plan, o, { waits: false }), [], 'menu ' + k);
    const p = E.repair(ds, o);
    if (p.status === 'ok') assert.deepEqual(verify(p.plan, o), [], 'repair ' + k);
    assert.equal(p.status, r.status, 'repair agrees ' + k);
  }
  console.log('     ', JSON.stringify(count));
});

test('60 small menus: "impossible" agrees with trying every start and every shelf', () => {
  let no = 0;
  for (let k = 0; k < 60; k++) {
    const ds = random(3).map(d => ({ ...d, mins: 10 + 10 * rnd(3), rest: 10 * rnd(2) })), o = { serve: 100, from: 0 + 10 * rnd(4), shelves: 1 + rnd(2), preheat: 10, up: .2, down: .4 };
    ds.forEach(d => { if (d.size > o.shelves * 2) d.size = 2; });
    const alone = d => { const out = []; for (let s = o.from + o.preheat; s + d.mins + d.rest <= o.serve; s++) if (d.wait == null || o.serve - s - d.mins - d.rest <= d.wait) for (let l = 0; l + d.size <= o.shelves * 2; l += d.size > 1 ? 2 : 1) out.push({ ...d, start: s, lane: l }); return out; };
    const pair = (a, b) => {
      const meet = a.start < b.start + b.mins && b.start < a.start + a.mins;
      if (meet && a.lane < b.lane + b.size && b.lane < a.lane + a.size) return false;
      const lo = Math.max(a.lo, b.lo), hi = Math.min(a.hi, b.hi);
      if (lo <= hi) return true;
      if (meet) return false;
      const [x, y] = a.start < b.start ? [a, b] : [b, a], d = y.lo > x.hi ? (y.lo - x.hi) * o.up : (x.lo - y.hi) * o.down;
      return y.start - x.start - x.mins >= Math.ceil(d - 1e-9);
    };
    const [A, B, C] = ds.map(alone); let can = false;
    for (const a of A) { for (const b of B) if (pair(a, b)) { if (C.some(c => pair(a, c) && pair(b, c))) { can = true; break; } } if (can) break; }
    const r = E.solve(ds, o);
    assert.equal(r.status === 'ok', can, 'menu ' + k);
    if (!can) no++;
  }
  console.log('      impossible in', no, 'of 60');
});

test('twelve dishes: stays within its time limit and admits when it has not tried everything', () => {
  for (let k = 0; k < 4; k++) {
    const ds = random(12).map(d => ({ ...d, size: Math.min(d.size, 2) })), o = { serve: 1140, from: 600, shelves: 3, preheat: 15, up: .2, down: .4 }, t = Date.now(), r = E.repair(ds, o, { ms: 400 });
    assert.ok(Date.now() - t < 4000);
    assert.ok(r.plan);
    if (r.status === 'ok') assert.deepEqual(verify(r.plan, o), []); else assert.deepEqual(verify(r.plan, o, { waits: false, from: r.status !== 'impossible' }), []);
  }
});

console.log(passed + ' tests passed');
