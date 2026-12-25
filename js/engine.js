/* OvenJam engine: pure planning logic, no DOM. Works in the browser (window.Oven) and in node (require).
 *
 * Time is in whole minutes. Temperatures are plain numbers in whatever unit the page shows;
 * o.up / o.down are the minutes the oven needs per degree in that same unit.
 *
 * dish: { id, name, temp, lo, hi, mins, rest, wait (minutes, or null for "any time"), size (half shelves: 1, 2 or 4), start, lane, lock }
 * o:    { serve, from, shelves, preheat, up, down }
 *
 * Every shelf is two lanes (left and right half). A dish takes 1 lane, one whole shelf (2) or two shelves (4).
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Oven = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const end = d => d.start + d.mins;
  const ready = d => d.start + d.mins + d.rest;
  const lanesOf = o => o.shelves * 2;
  const overlap = (a, b) => a.start < end(b) && b.start < end(a);
  const canShare = (a, b) => Math.max(a.lo, b.lo) <= Math.min(a.hi, b.hi);
  const ramp = (from, to, o) => from === to ? 0 : Math.ceil(Math.abs(to - from) * (to > from ? o.up : o.down) - 1e-9);

  /* Minutes the oven must have between a (first) and b (second). 0 when one temperature suits both. */
  function gapNeeded(a, b, o) {
    if (a.hi < b.lo) return ramp(a.hi, b.lo, o);
    if (a.lo > b.hi) return ramp(a.lo, b.hi, o);
    return 0;
  }

  const sharesLane = (a, b) => a.lane < b.lane + b.size && b.lane < a.lane + a.size;

  /* Temperature conflict between two placed dishes: null, or what is wrong. */
  function tempClash(a, b, o) {
    if (canShare(a, b)) return null;
    if (overlap(a, b)) return { type: 'temp', a, b, from: Math.max(a.start, b.start), to: Math.min(end(a), end(b)) };
    const [x, y] = a.start <= b.start ? [a, b] : [b, a], need = gapNeeded(x, y, o), got = y.start - end(x);
    return got < need ? { type: 'gap', a: x, b: y, from: end(x), to: y.start, need, got } : null;
  }

  function clashes(dishes, o) {
    const out = [], n = dishes.length;
    for (const d of dishes) {
      if (d.size > lanesOf(o)) out.push({ type: 'big', a: d, from: d.start, to: end(d) });
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = dishes[i], b = dishes[j];
      if (overlap(a, b) && sharesLane(a, b)) out.push({ type: 'space', a, b, from: Math.max(a.start, b.start), to: Math.min(end(a), end(b)) });
      const t = tempClash(a, b, o);
      if (t) out.push(t);
    }
    for (const d of dishes) {
      if (ready(d) > o.serve) out.push({ type: 'late', a: d, from: Math.max(d.start, o.serve - d.rest), to: end(d), by: ready(d) - o.serve });
      if (d.start - o.preheat < o.from) out.push({ type: 'early', a: d, from: d.start, to: end(d), by: o.from - (d.start - o.preheat) });
      const w = o.serve - ready(d);
      if (d.wait != null && w > d.wait) out.push({ type: 'wait', a: d, from: end(d), to: o.serve, waits: w });
    }
    return out;
  }

  const isPair = c => c.type === 'space' || c.type === 'temp' || c.type === 'gap';

  /* ---------- placing ---------- */

  /* Latest start for d that agrees with everything in `placed`.
   * lane == null: only the amount of shelf space is checked, the lane is found later. */
  function latest(d, placed, o, step, lane) {
    const cap = lanesOf(o);
    let s = o.serve - d.rest - d.mins;
    s = Math.floor(s / step) * step;
    for (let guard = 0; guard < 400; guard++) {
      let to = null;
      const e = s + d.mins;
      for (const p of placed) {
        const pe = p.start + p.mins;
        if (!canShare(d, p)) {
          if (s < pe + gapNeeded(p, d, o) && p.start < e + gapNeeded(d, p, o)) { to = p.start - gapNeeded(d, p, o) - d.mins; break; }
        }
        if (lane != null && s < pe && p.start < e && lane < p.lane + p.size && p.lane < lane + d.size) { to = p.start - d.mins; break; }
      }
      if (to === null && lane == null) {
        // shelf space: look at the start of d and at every start inside it
        const points = [s];
        for (const p of placed) if (p.start > s && p.start < e) points.push(p.start);
        for (const t of points) {
          let used = d.size, m = -1e9;
          for (const p of placed) if (p.start <= t && p.start + p.mins > t) { used += p.size; if (p.start > m) m = p.start; }
          if (used > cap) { to = m - d.mins; break; }
        }
      }
      if (to === null) return s;
      s = Math.floor(to / step) * step;
    }
    return null;
  }

  function lanePositions(d, o) {
    const cap = lanesOf(o), out = [];
    if (d.size === 1) for (let l = 0; l < cap; l++) out.push(l);
    else for (let l = cap - d.size; l >= 0; l -= 2) out.push(l);
    if (d.lane != null && out.includes(d.lane)) { out.splice(out.indexOf(d.lane), 1); out.unshift(d.lane); }
    return out;
  }

  /* Gives every dish in `free` a lane so that nothing overlaps; `fixed` keep theirs. */
  function assignLanes(free, fixed, o) {
    const list = free.slice().sort((a, b) => b.size - a.size || a.start - b.start), done = fixed.slice();
    let budget = 4000;
    const go = i => {
      if (i === list.length) return true;
      if (--budget < 0) return false;
      const d = list[i], keep = d.lane;
      for (const l of lanePositions(d, o)) {
        d.lane = l;
        if (done.every(p => !overlap(d, p) || !sharesLane(d, p))) {
          done.push(d);
          if (go(i + 1)) return true;
          done.pop();
        }
      }
      d.lane = keep;
      return false;
    };
    return go(0) ? free : null;
  }

  /* ---------- search ---------- */

  const RATE_WAIT = 1, RATE_ANY = 0.12, RATE_ON = 0.25, RATE_OVER = 40;

  function dishCost(d, o, m) {
    const w = o.serve - ready(d);
    let c = d.wait == null ? w * RATE_ANY : w * RATE_WAIT;
    if (d.wait != null && w > d.wait) { if (m.wait) return Infinity; c += (w - d.wait) * RATE_OVER; }
    if (d.start - o.preheat < o.from) { if (m.from) return Infinity; c += (o.from - d.start + o.preheat) * 400; }
    return c;
  }

  /* Tries the orders in which the dishes can be put in, each as late as possible, and keeps the cheapest plan.
   * Working through dishes from the last one out to the first one out, "as late as possible" never makes a
   * possible plan impossible, so when all orders were tried without a result, there is none. */
  let stopAt = Infinity; // the page sets a time limit, so that a crowded oven never freezes it
  const late = () => Date.now() > stopAt;
  function within(ms, fn) { const old = stopAt; stopAt = Math.min(old, Date.now() + ms); try { return fn(); } finally { stopAt = old; } }

  function search(free, fixed, o, m) {
    const step = m.step || 5, max = m.nodes || 250000, cost = m.cost || (() => 0);
    let best = null, bestCost = Infinity, nodes = 0, cut = false, laneFail = false;
    const placed = fixed.map(d => ({ ...d }));
    const left = free.slice().sort((a, b) => (a.wait == null) - (b.wait == null) || a.rest + (a.wait || 0) - b.rest - (b.wait || 0) || b.temp - a.temp || b.mins - a.mins);
    const mine = [];
    const go = (sum, first) => {
      if (nodes++ > max || (nodes % 64 === 0 && (best || m.wait || m.from) && late())) { cut = true; return; }
      if (!left.length) {
        let total = sum + (o.serve - first) * RATE_ON;
        for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i], b = placed[j], t = Math.min(end(a), end(b)) - Math.max(a.start, b.start);
          if (t > 0) total += t * Math.abs(a.temp - b.temp) * o.up * 0.02;
        }
        if (total >= bestCost) return;
        const out = mine.map(d => ({ ...d }));
        if (!m.lanes && !assignLanes(out, fixed, o)) { laneFail = true; return; }
        total += cost(out);
        if (total < bestCost) { bestCost = total; best = out; }
        return;
      }
      for (let i = 0; i < left.length; i++) {
        const d = left.splice(i, 1)[0];
        for (const lane of m.lanes ? lanePositions(d, o) : [null]) {
          const s = latest(d, placed, o, step, lane);
          if (s === null) continue;
          const q = { ...d, start: s, lane: lane == null ? d.lane : lane }, c = dishCost(q, o, m), f = Math.min(first, s);
          if (sum + c + (o.serve - f) * RATE_ON < bestCost) {
            placed.push(q); mine.push(q);
            go(sum + c, f);
            placed.pop(); mine.pop();
          }
          if (cut) break;
        }
        left.splice(i, 0, d);
        if (cut) return;
      }
    };
    const f0 = fixed.length ? Math.min(...fixed.map(d => d.start)) : o.serve;
    go(0, f0);
    if (!best && laneFail && !m.lanes) return search(free, fixed, o, { ...m, lanes: true });
    return { plan: best, cost: bestCost, complete: !cut, nodes };
  }

  const merge = (dishes, moved) => { const by = new Map(moved.map(d => [d.id, d])); return dishes.map(d => by.has(d.id) ? { ...d, start: by.get(d.id).start, lane: by.get(d.id).lane } : { ...d }); };

  /* Full plan for all dishes (locked ones stay).
   * status: 'ok' | 'wait' (only possible if something waits longer than typed) | 'impossible' (does not fit between from and serve, or in the oven) */
  function solve(dishes, o, opt = {}) {
    if (!dishes.length) return { status: 'ok', plan: [], complete: true };
    const big = dishes.filter(d => d.size > lanesOf(o));
    if (big.length) return { status: 'impossible', plan: null, reasons: big.map(d => ({ type: 'big', a: d })), complete: true };
    const fixed = dishes.filter(d => d.lock), free = dishes.filter(d => !d.lock);
    const fixedBad = clashes(fixed, o).filter(c => c.type !== 'wait' && c.type !== 'early' && c.type !== 'late');
    if (fixedBad.length) return { status: 'impossible', plan: null, reasons: [{ type: 'locked', a: fixedBad[0].a, b: fixedBad[0].b }], complete: true };
    const nodes = opt.nodes || 250000, ms = opt.ms || Infinity, done = (status, r, complete) => ({ status, plan: merge(dishes, r.plan), complete });
    let r = within(ms * .5, () => search(free, fixed, o, { step: 5, wait: true, from: true, nodes }));
    if (r.plan) return done('ok', r, r.complete);
    r = within(ms * .2, () => search(free, fixed, o, { step: 1, wait: true, from: true, nodes }));
    if (r.plan) return done('ok', r, r.complete);
    const sure = r.complete;
    let status = 'wait';
    r = within(ms * .15, () => search(free, fixed, o, { step: 5, from: true, nodes }));
    if (!r.plan) r = within(ms * .05, () => search(free, fixed, o, { step: 1, from: true, nodes }));
    if (!r.plan) { status = 'impossible'; r = within(ms * .1, () => search(free, fixed, o, { step: 5, nodes })); }
    if (!r.plan) return { status: 'impossible', plan: null, reasons: [], complete: r.complete };
    const res = done(status, r, sure);
    res.reasons = reasons(res.plan, o, status);
    return res;
  }

  /* Why it does not fit, from the closest plan. */
  function reasons(plan, o, status) {
    const out = [], room = o.serve - o.from;
    for (const d of plan) {
      const need = o.preheat + d.mins + d.rest;
      if (need > room) out.push({ type: 'alone', a: d, need, room });
    }
    if (!out.length) {
      if (status === 'impossible') {
        const first = Math.min(...plan.map(d => d.start)) - o.preheat;
        out.push({ type: 'start', at: first, by: o.from - first });
      } else {
        for (const d of plan) { const w = o.serve - ready(d); if (d.wait != null && w > d.wait) out.push({ type: 'wait', a: d, waits: w }); }
      }
      // the pairs that can never be in together are what forces dishes one after another
      const pairs = [];
      for (let i = 0; i < plan.length; i++) for (let j = i + 1; j < plan.length; j++) if (!canShare(plan[i], plan[j])) {
        const [a, b] = plan[i].start <= plan[j].start ? [plan[i], plan[j]] : [plan[j], plan[i]];
        pairs.push({ type: 'pair', a, b, weight: Math.min(a.mins, b.mins) + (out.some(x => x.a && (x.a.id === a.id || x.a.id === b.id)) ? 1000 : 0) });
      }
      pairs.sort((x, y) => y.weight - x.weight);
      out.push(...pairs.slice(0, 2));
      if (!pairs.length) {
        const total = plan.reduce((s, d) => s + d.size * d.mins, 0);
        out.push({ type: 'full', total, lanes: lanesOf(o) });
      }
    }
    return out;
  }

  /* What would make an impossible menu possible. Every idea is checked with a full solve before it is offered. */
  function ideas(dishes, o, res, maxStretch, ms = Infinity) {
    const until = Date.now() + ms;
    const out = [], free = dishes.map(d => ({ ...d }));
    if (!res.plan) return out;
    const first = Math.min(...res.plan.map(d => d.start)) - o.preheat;
    const fits = (ds, oo) => Date.now() < until && solve(ds, oo, { nodes: 40000, ms: ms / 4 }).status === 'ok';
    if (res.status === 'impossible') {
      const by = Math.ceil((o.from - first) / 5) * 5;
      const probe = { ...o, serve: o.serve + by };
      const shift = free.map(d => d.lock ? d : { ...d, start: d.start + by });
      if (fits(shift, probe)) out.push({ type: 'serve', serve: probe.serve, by });
      const early = { ...o, from: o.from - by };
      if (fits(free, early)) out.push({ type: 'from', from: early.from, by });
    }
    // widen one range just far enough to share with a dish it cannot meet
    const tries = [];
    for (const a of free) for (const b of free) if (a.id !== b.id && !canShare(a, b)) {
      const up = a.hi < b.lo, to = up ? b.lo : b.hi, by = up ? to - a.hi : a.lo - to;
      if (by <= maxStretch) tries.push({ type: 'range', id: a.id, name: a.name, side: up ? 'hi' : 'lo', to, by, other: b.name });
    }
    tries.sort((x, y) => x.by - y.by);
    for (const t of tries.slice(0, 8)) {
      if (out.filter(x => x.type === 'range').length >= 2) break;
      if (fits(free.map(d => d.id === t.id ? { ...d, [t.side]: t.to } : d), o)) out.push(t);
    }
    if (res.status === 'wait') {
      const over = res.plan.filter(d => d.wait != null && o.serve - ready(d) > d.wait);
      if (over.length === 1) out.push({ type: 'wait', id: over[0].id, name: over[0].name, wait: o.serve - ready(over[0]) });
    }
    return out;
  }

  /* Smallest change that removes all clashes: first tries to move one dish to the nearest free place, then two, then three.
   * If that is not enough it returns a full new plan. */
  function repair(dishes, o, opt = {}) {
    const until = Date.now() + (opt.ms || Infinity) * .5;
    const now = clashes(dishes, o);
    if (!now.length) return { status: 'ok', plan: dishes.map(d => ({ ...d })), moves: [] };
    if (now.some(c => c.type === 'big')) return withMoves(dishes, solve(dishes, o));
    const loose = dishes.filter(d => !d.lock), covers = set => now.every(c => set.has(c.a.id) || (isPair(c) && set.has(c.b.id)));
    // one dish: nearest free place
    let best = null, bestCost = Infinity;
    for (const d of loose) {
      if (!covers(new Set([d.id]))) continue;
      const rest = dishes.filter(x => x !== d);
      for (const lane of lanePositions(d, o)) for (let k = 0; k <= 72; k++) for (const s of k ? [d.start - k * 5, d.start + k * 5] : [d.start]) {
        const c = k * 5 + (lane === d.lane ? 0 : 7) + (s > d.start ? 1 : 0);
        if (c >= bestCost) continue;
        const q = { ...d, start: s, lane };
        if (fitsAlone(q, o) && rest.every(p => fitsPair(q, p, o))) { best = [q]; bestCost = c; }
      }
    }
    for (let k = 2; !best && k <= 3 && k < loose.length; k++) {
      for (const set of subsets(loose, k)) {
        const ids = new Set(set.map(d => d.id));
        if (!covers(ids)) continue;
        if (Date.now() > until) break;
        const fixed = dishes.filter(d => !ids.has(d.id));
        const r = search(set, fixed, o, { step: 5, wait: true, from: true, nodes: 4000, cost: plan => plan.reduce((s, q) => { const d = dishes.find(x => x.id === q.id); return s + Math.abs(q.start - d.start) * 0.4 + (q.lane !== d.lane ? 3 : 0); }, 0) });
        if (r.plan && r.cost < bestCost) { best = r.plan; bestCost = r.cost; }
      }
    }
    if (best) return withMoves(dishes, { status: 'ok', plan: merge(dishes, best), complete: true });
    return withMoves(dishes, solve(dishes, o, { ms: (opt.ms || Infinity) * .5 }));
  }

  const fitsAlone = (d, o) => d.start - o.preheat >= o.from && ready(d) <= o.serve && (d.wait == null || o.serve - ready(d) <= d.wait);
  const fitsPair = (a, b, o) => !(overlap(a, b) && sharesLane(a, b)) && !tempClash(a, b, o);

  function withMoves(dishes, r) {
    r.moves = [];
    if (r.plan) r.plan.forEach((q, i) => { const d = dishes[i]; if (q.start !== d.start || q.lane !== d.lane) r.moves.push({ id: d.id, name: d.name, from: d.start, to: q.start, laneFrom: d.lane, laneTo: q.lane, size: d.size }); });
    r.moves.sort((a, b) => a.to - b.to);
    return r;
  }

  function* subsets(list, k, i = 0) {
    if (!k) { yield []; return; }
    for (; i <= list.length - k; i++) for (const r of subsets(list, k - 1, i + 1)) yield [list[i], ...r];
  }

  /* Where one dish could go while the others stay: [{lane, from, to}] stretches it may cover. */
  function landing(d, others, o) {
    const out = [];
    for (const lane of lanePositions({ ...d, lane: null }, o)) {
      let run = null;
      for (let s = Math.ceil((o.from + o.preheat) / 5) * 5; s + d.mins + d.rest <= o.serve; s += 5) {
        const q = { ...d, start: s, lane };
        if (fitsAlone(q, o) && others.every(p => fitsPair(q, p, o))) { if (run) run.to = s + d.mins; else out.push(run = { lane, size: d.size, from: s, to: s + d.mins }); }
        else run = null;
      }
    }
    return out;
  }

  /* Puts one new dish into an existing plan: latest free place, or the latest place at all if there is none. */
  function insert(d, others, o) {
    let best = null;
    for (const lane of lanePositions(d, o)) {
      for (let s = Math.floor((o.serve - d.rest - d.mins) / 5) * 5; s >= o.from + o.preheat; s -= 5) {
        const q = { ...d, start: s, lane };
        if (best && s <= best.start) break;
        if (fitsAlone(q, o) && others.every(p => fitsPair(q, p, o))) { best = q; break; }
      }
    }
    return best || { ...d, start: Math.floor((o.serve - d.rest - d.mins) / 5) * 5, lane: lanePositions(d, o)[0] || 0 };
  }

  /* ---------- the temperature over time ---------- */

  /* Finds what to set the oven to, and when: stays close to the temperatures typed in, with few changes.
   * Returns { on, off, points:[{t,temp}], sets:[{t,temp,ready}], ok }. */
  function heat(dishes, o) {
    if (!dishes.length) return null;
    const t0 = Math.min(...dishes.map(d => d.start)), t1 = Math.max(...dishes.map(end)), n = t1 - t0;
    const lo = new Float64Array(n).fill(-1e9), hi = new Float64Array(n).fill(1e9), act = Array.from({ length: n }, () => []);
    for (const d of dishes) for (let t = d.start - t0; t < end(d) - t0; t++) { if (d.lo > lo[t]) lo[t] = d.lo; if (d.hi < hi[t]) hi[t] = d.hi; act[t].push(d); }
    const temps = [...new Set(dishes.flatMap(d => [d.temp, d.lo, d.hi]))].sort((a, b) => a - b), K = temps.length;
    const BAD = 1e7, dist = (x, t) => x < lo[t] - 1e-9 ? lo[t] - x : x > hi[t] + 1e-9 ? x - hi[t] : 0;
    const wish = temps.map(x => { const a = new Float64Array(n + 1); for (let t = 0; t < n; t++) { let c = 0; for (const d of act[t]) c += Math.abs(d.temp - x) * o.up * 0.35; if (act[t].length && (dist(x, t))) c += BAD * dist(x, t); a[t + 1] = a[t] + c; } return a; });
    const best = Array.from({ length: n + 1 }, () => new Float64Array(K).fill(Infinity)), prev = Array.from({ length: n + 1 }, () => new Array(K).fill(null));
    for (let k = 0; k < K; k++) best[0][k] = 0;
    const need = temps.map(a => temps.map(b => ramp(a, b, o)));
    for (let t = 0; t < n; t++) for (let k = 0; k < K; k++) {
      // an oven typed in as "changes at once": the dial can jump without time passing
      if (!k && t) for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) if (a !== b && !need[a][b] && best[t][a] + 16 < best[t][b]) { best[t][b] = best[t][a] + 16; prev[t][b] = [t, a]; }
      const c = best[t][k];
      if (c === Infinity) continue;
      const stay = c + wish[k][t + 1] - wish[k][t];
      if (stay < best[t + 1][k]) { best[t + 1][k] = stay; prev[t + 1][k] = [t, k]; }
      for (let j = 0; j < K; j++) if (j !== k) {
        const len = need[k][j], u = t + len;
        if (u > n || !len) continue;
        let bad = 0;
        for (let i = 0; i < len && c + 16 + bad < best[u][j]; i++) if (act[t + i].length) {
          const x = temps[k] + (temps[j] - temps[k]) * i / len, y = temps[k] + (temps[j] - temps[k]) * (i + 1) / len;
          bad += BAD * Math.max(dist(x, t + i), dist(y, t + i)) + (dist(temps[j], t + i) ? 15 : 0) + act[t + i].reduce((q, d) => q + Math.abs(d.temp - (x + y) / 2) * o.up * 0.35, 0); // do not turn the dial past what a dish inside allows, unless there is no other way
        }
        const total = c + 16 + bad;
        if (total < best[u][j]) { best[u][j] = total; prev[u][j] = [t, k]; }
      }
    }
    let k = 0;
    for (let j = 1; j < K; j++) if (best[n][j] < best[n][k]) k = j;
    const ok = best[n][k] < BAD / 1000, points = [], sets = [];
    let t = n;
    points.push({ t: t0 + n, temp: temps[k] });
    while (prev[t][k]) {
      let [pt, pk] = prev[t][k]; const at = pt;
      if (pk !== k) {
        // nothing is inside just before: turn the dial as soon as the last dish is out
        const len = t - pt, cost = at => { let c = 0; for (let i = 0; i < len; i++) { const x = temps[pk] + (temps[k] - temps[pk]) * i / len, y = temps[pk] + (temps[k] - temps[pk]) * (i + 1) / len; c += Math.max(dist(x, at + i), dist(y, at + i)); } return c; }, now = cost(pt);
        // not if a dish that goes in during the change would then get the wrong heat
        while (pt > 0 && !act[pt - 1].length && cost(pt - 1) <= now && prev[pt][pk] && prev[pt][pk][1] === pk) pt--;
        t = pt + len;
        sets.unshift({ t: t0 + pt, temp: temps[k], from: temps[pk], ready: t0 + t }); points.unshift({ t: t0 + pt, temp: temps[pk] }, { t: t0 + t, temp: temps[k] });
      }
      t = at; k = pk;
    }
    points.unshift({ t: t0, temp: temps[k] });
    return { on: t0 - o.preheat, off: t1, first: temps[k], points, sets, ok };
  }

  function tempAt(h, t) {
    if (!h || t < h.points[0].t) return h ? h.first : null;
    for (let i = 1; i < h.points.length; i++) {
      const a = h.points[i - 1], b = h.points[i];
      if (t <= b.t) return b.t === a.t ? b.temp : a.temp + (b.temp - a.temp) * (t - a.t) / (b.t - a.t);
    }
    return h.points[h.points.length - 1].temp;
  }

  /* ---------- steps for the cook ---------- */

  const ORDER = { on: 0, out: 1, set: 2, off: 3, in: 4, rested: 5, serve: 6 };
  function steps(dishes, o) {
    const h = heat(dishes, o), out = [];
    if (!h) return out;
    out.push({ t: h.on, type: 'on', temp: h.first });
    for (const s of h.sets) out.push({ t: s.t, type: 'set', temp: s.temp, from: s.from });
    for (const d of dishes) {
      out.push({ t: d.start, type: 'in', id: d.id });
      out.push({ t: end(d), type: 'out', id: d.id, rest: d.rest });
    }
    out.push({ t: h.off, type: 'off' }, { t: o.serve, type: 'serve' });
    return out.sort((a, b) => a.t - b.t || ORDER[a.type] - ORDER[b.type]);
  }

  /* Steps that happen at the same minute belong together. */
  function groups(list) {
    const out = [];
    for (const s of list) { const g = out[out.length - 1]; if (g && g.t === s.t) g.steps.push(s); else out.push({ t: s.t, steps: [s] }); }
    return out;
  }

  /* Running late. Dishes that are not in yet, and serving, move by `by` minutes. Dishes that are already in keep the
   * time they come out, except `longer`: that dish stays in `by` minutes more.
   * Later dishes only ever move further away from earlier ones, so this cannot create a new clash. */
  function delay(dishes, o, by, inOven, longer) {
    const gone = new Set(inOven);
    return {
      dishes: dishes.map(d => d.id === longer ? { ...d, mins: d.mins + by } : gone.has(d.id) ? { ...d } : { ...d, start: d.start + by }),
      o: { ...o, serve: o.serve + by }
    };
  }

  /* ---------- words ---------- */

  const SHELF = { 1: ['the shelf'], 2: ['top shelf', 'bottom shelf'], 3: ['top shelf', 'middle shelf', 'bottom shelf'], 4: ['top shelf', 'second shelf', 'third shelf', 'bottom shelf'] };
  function where(lane, size, shelves) {
    const n = SHELF[shelves] || SHELF[4], s = n[Math.min(n.length - 1, lane >> 1)];
    if (size === 1) return s + (lane % 2 ? ', right half' : ', left half');
    if (size === 4) return shelves === 2 ? 'both shelves' : s + ' and the one below';
    return s;
  }
  const mins = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };
  function clock(t, h24) {
    t = ((Math.round(t) % 1440) + 1440) % 1440;
    const h = Math.floor(t / 60), m = String(t % 60).padStart(2, '0');
    return h24 ? String(h).padStart(2, '0') + ':' + m : (h % 12 || 12) + ':' + m + (h < 12 ? ' am' : ' pm');
  }
  const range = (d, u) => d.lo === d.hi ? 'exactly ' + d.lo + '°' + u : d.lo + ' to ' + d.hi + '°' + u;

  /* f: { h24, unit } */
  function say(c, o, f) {
    const T = t => clock(t, f.h24), u = f.unit, A = c.a && c.a.name, B = c.b && c.b.name;
    switch (c.type) {
      case 'space': return { title: `${A} and ${B} are in the same spot`, text: `Both want the ${where(Math.max(c.a.lane, c.b.lane), Math.min(c.a.size, c.b.size), o.shelves).replace(/^the /, '')} from ${T(c.from)} to ${T(c.to)}.` };
      case 'temp': return { title: `${A} and ${B} need different heat`, text: `From ${T(c.from)} to ${T(c.to)} both are in. ${A} takes ${range(c.a, u)}, ${B} takes ${range(c.b, u)}. No setting suits both.` };
      case 'gap': return { title: `No time to change the heat`, text: `${A} comes out at ${T(end(c.a))} and ${B} goes in at ${T(c.b.start)}. Getting the oven ${c.b.lo > c.a.hi ? 'hotter' : 'cooler'} takes ${mins(c.need)}${c.got ? `, there are only ${mins(c.got)}` : ', but there is no gap'}.` };
      case 'late': return { title: `${A} misses dinner by ${mins(c.by)}`, text: `Out at ${T(end(c.a))}${c.a.rest ? `, rested at ${T(ready(c.a))}` : ''}. Dinner is at ${T(o.serve)}.` };
      case 'early': return { title: `${A} starts too early`, text: `The oven would have to go on at ${T(c.a.start - o.preheat)}, but you can start at ${T(o.from)}.` };
      case 'wait': return { title: `${A} would wait ${mins(c.waits)}`, text: `Ready at ${T(ready(c.a))}, dinner at ${T(o.serve)}. You typed that it can wait ${mins(c.a.wait)}.` };
      case 'big': return { title: `${A} is too big for this oven`, text: `It needs ${c.a.size / 2} shelves and the oven has ${o.shelves}.` };
      case 'alone': return { title: `${A} alone takes too long`, text: `Preheating, cooking and resting take ${mins(c.need)}. Between ${T(o.from)} and ${T(o.serve)} there are ${mins(c.room)}.` };
      case 'start': return { title: `It needs ${mins(c.by)} more`, text: `Even the tightest order has to switch the oven on at ${T(c.at)}. You can start at ${T(o.from)}.` };
      case 'pair': return { title: `${A} and ${B} can never share`, text: `${A} takes ${range(c.a, u)}, ${B} takes ${range(c.b, u)}. They have to go in one after the other.` };
      case 'full': return { title: `There is not enough shelf space`, text: `The dishes could share the heat, but not all fit side by side in that time.` };
      case 'locked': return { title: `Two pinned dishes clash`, text: `${A} and ${B} are both pinned. Unpin one of them.` };
    }
    return { title: 'Clash', text: '' };
  }

  return { end, ready, canShare, gapNeeded, ramp, clashes, solve, repair, ideas, landing, insert, heat, tempAt, steps, groups, delay, assignLanes, lanePositions, where, mins, clock, range, say, overlap, sharesLane };
});
