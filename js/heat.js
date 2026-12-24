/* The glow behind the glass: slow rising noise on a tiny canvas, stretched and blurred by the browser. */
window.Heat = (() => {
  const W = 96, H = 44, N = 64, grid = Array.from({ length: N * N }, Math.random);
  const smooth = t => t * t * (3 - 2 * t);
  const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi), g = (a, b) => grid[((b % N + N) % N) * N + ((a % N + N) % N)]; return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v; };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function start(canvas, get) {
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d'), img = c.createImageData(W, H), px = img.data;
    let level = .6, last = 0, seen = true, drawn = false;
    if (window.IntersectionObserver) new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(canvas);
    const draw = t => {
      const s = t / 1000, want = get(); level += (want - level) * .06;
      for (let y = 0; y < H; y++) { const up = 1 - y / (H - 1); // 1 = top
        for (let x = 0; x < W; x++) {
          const wob = noise(x * .06 + 9, y * .09 + s * .5) * 5, n = noise((x + wob) * .11, y * .1 + s * .85) * .62 + noise((x - wob) * .27, y * .2 + s * 1.5) * .38;
          const edge = Math.min(1, Math.min(x, W - 1 - x) / 14), base = Math.pow(1 - up, 1.7) * 1.05 + .16, v = Math.max(0, Math.min(1, (n * 1.25 - .28) * base * 1.5 * level + base * level * .3)) * (.55 + .45 * edge), i = (y * W + x) * 4;
          px[i] = 24 + 231 * Math.min(1, v * 1.35); px[i + 1] = 11 + 150 * Math.pow(v, 1.55); px[i + 2] = 9 + 50 * Math.pow(v, 2.6); px[i + 3] = 255;
        } }
      c.putImageData(img, 0, 0); drawn = true;
    };
    const loop = t => { requestAnimationFrame(loop); if (document.hidden || !seen || t - last < 40 || (still.matches && drawn)) return; last = t; draw(t); };
    requestAnimationFrame(loop); draw(0);
  }
  return { start };
})();
