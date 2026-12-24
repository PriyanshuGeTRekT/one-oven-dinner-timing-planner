/* All sounds are made on the spot with Web Audio. No sound files. */
window.Sound = (() => {
  let ac = null, on = true;
  const ctx = () => { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); } if (ac.state === 'suspended') ac.resume(); return ac; };
  const tone = (c, f, t, len, vol, type = 'sine') => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02); };
  /* a baking tray set down on a rack: a dull knock plus a few ringing, slightly off partials */
  function clang(size = 1, delay = 0) {
    const c = on && navigator.userActivation?.hasBeenActive !== false && ctx(); if (!c) return;
    const t = c.currentTime + .005 + delay, k = 1.25 - size * .1;
    [[418, .3, .05], [1033, .22, .035], [1571, .16, .025], [2387, .1, .02], [3719, .06, .012]].forEach(([f, l, v]) => tone(c, f * k * (1 + (Math.random() - .5) * .01), t, l, v));
    const b = c.createBuffer(1, c.sampleRate * .05, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .8; g.gain.value = .16; s.connect(f).connect(g).connect(c.destination); s.start(t);
  }
  const chime = () => { const c = on && ctx(); if (!c) return; const t = c.currentTime + .02; [[784, 0], [1047, .22], [1319, .44], [1047, 1.1], [1319, 1.32]].forEach(([f, d]) => { tone(c, f, t + d, 1.1, .13); tone(c, f * 2.01, t + d, .5, .03); }); };
  const ding = () => { const c = on && ctx(); if (!c) return; tone(c, 1568, c.currentTime + .01, .9, .08); };
  const fits = (delay = .12) => { const c = on && ctx(); if (!c) return; const t = c.currentTime + delay; [[523, 0], [659, .07], [784, .14]].forEach(([f, d]) => tone(c, f, t + d, .4, .05, 'triangle')); };
  return { clang, chime, ding, fits, wake: ctx, set: v => { on = v; }, get on() { return on; } };
})();
