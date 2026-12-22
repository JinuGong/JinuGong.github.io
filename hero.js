// Hero figure: Stein variational gradient descent (SVGD) on a product of
// client likelihoods. "Forgetting" a client removes its factor from the
// posterior and lets the particles move to the new target, the idea behind
// particle-based federated unlearning (Forget-SVGD). Illustrative toy data.
{
  const box = document.querySelector('.sim');
  const cv = box.querySelector('canvas');
  const g = cv.getContext('2d');
  const buttons = [...box.querySelectorAll('button')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Each client: centre (x, y) in the unit square, widths, rotation.
  const clients = [
    { x: .27, y: .27, a: .16, b: .085, r: .5 },
    { x: .72, y: .22, a: .13, b: .10, r: -.6 },
    { x: .74, y: .62, a: .17, b: .085, r: 1.1 },
    { x: .30, y: .66, a: .14, b: .095, r: -.3 },
  ].map(c => {
    const s = Math.sin(c.r), k = Math.cos(c.r), p = 1 / c.a ** 2, q = 1 / c.b ** 2;
    return { ...c, xx: k * k * p + s * s * q, yy: s * s * p + k * k * q, xy: s * k * (p - q), w: 1, to: 1 };
  });
  const FLOOR = .035; // every likelihood keeps heavy tails, so modes can coexist

  // log density and its gradient
  function target(x, y) {
    let l = 0, gx = 0, gy = 0;
    for (const c of clients) {
      const dx = x - c.x, dy = y - c.y;
      const e = Math.exp(-.5 * (c.xx * dx * dx + 2 * c.xy * dx * dy + c.yy * dy * dy));
      l += c.w * Math.log(FLOOR + e);
      const m = c.w * e / (FLOOR + e);
      gx -= m * (c.xx * dx + c.xy * dy);
      gy -= m * (c.xy * dx + c.yy * dy);
    }
    const px = x - .5, py = y - .45; // broad Gaussian prior
    return [l - 2 * (px * px + py * py), gx - 4 * px, gy - 4 * py];
  }

  // Deterministic start so the figure looks the same on every visit
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const N = 130;
  const P = Array.from({ length: N }, () => [.1 + .8 * rnd(), .08 + .76 * rnd()]);

  const H = .0035, STEP = .0011;
  function svgd() {
    const G = P.map(p => target(p[0], p[1]));
    let moved = 0;
    const D = P.map(p => {
      let sx = 0, sy = 0, n = 0;
      for (let j = 0; j < N; j++) {
        const dx = p[0] - P[j][0], dy = p[1] - P[j][1];
        const k = Math.exp(-(dx * dx + dy * dy) / H);
        sx += k * (G[j][1] + 2 * dx / H);
        sy += k * (G[j][2] + 2 * dy / H);
        n += k;
      }
      return [sx / n, sy / n];
    });
    P.forEach((p, i) => {
      let dx = STEP * D[i][0], dy = STEP * D[i][1];
      const d = Math.hypot(dx, dy), cap = .008;
      if (d > cap) { dx *= cap / d; dy *= cap / d; }
      p[0] = Math.min(.98, Math.max(.02, p[0] + dx));
      p[1] = Math.min(.9, Math.max(.02, p[1] + dy));
      moved += Math.min(d, cap);
    });
    return moved / N;
  }

  let W, Hh, paths = [];
  // Contour lines by marching squares
  function contours() {
    const nx = 84, ny = 84, v = [];
    let top = -1e9;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const l = target(i / nx * 1.16 - .08, j / ny)[0];
      v.push(l); if (l > top) top = l;
    }
    const X = i => (i / nx * 1.16 - .08) * W, Y = j => j / ny * Hh;
    paths = [.35, .8, 1.4, 2.1, 2.9, 3.8, 4.8, 6, 7.4].map(d => {
      const t = top - d, path = new Path2D();
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const o = j * (nx + 1) + i, a = v[o], b = v[o + 1], c = v[o + nx + 2], e = v[o + nx + 1], pt = [];
        if (a > t !== b > t) pt.push([X(i + (t - a) / (b - a)), Y(j)]);
        if (b > t !== c > t) pt.push([X(i + 1), Y(j + (t - b) / (c - b))]);
        if (e > t !== c > t) pt.push([X(i + (t - e) / (c - e)), Y(j + 1)]);
        if (a > t !== e > t) pt.push([X(i), Y(j + (t - a) / (e - a))]);
        for (let q = 0; q + 1 < pt.length; q += 2) { path.moveTo(...pt[q]); path.lineTo(...pt[q + 1]); }
      }
      return path;
    });
  }
  function draw() {
    g.clearRect(0, 0, W, Hh);
    g.strokeStyle = '#fff';
    paths.forEach((p, i) => { g.globalAlpha = .75 - i * .065; g.lineWidth = 1.2; g.stroke(p); });
    g.globalAlpha = 1; g.fillStyle = '#ff6a4d';
    const r = W < 480 ? 3.2 : 4.2;
    for (const p of P) { g.beginPath(); g.arc(p[0] * W, p[1] * Hh, r, 0, 7); g.fill(); }
  }
  function size() {
    W = box.clientWidth; Hh = box.clientHeight;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * d; cv.height = Hh * d; g.setTransform(d, 0, 0, d, 0, 0);
    buttons.forEach((b, i) => { b.style.left = clients[i].x * 100 + '%'; b.style.top = clients[i].y * 100 + '%'; });
    contours(); draw();
  }

  let running = false, quiet = 0;
  function frame() {
    let morph = false;
    for (const c of clients) if (c.w !== c.to) {
      c.w += Math.sign(c.to - c.w) * Math.min(.03, Math.abs(c.to - c.w)); morph = true;
    }
    if (morph) contours();
    quiet = svgd() < .00025 && !morph ? quiet + 1 : 0;
    draw();
    if (quiet < 20) requestAnimationFrame(frame); else running = false;
  }
  function go() {
    if (calm) {
      clients.forEach(c => c.w = c.to);
      for (let i = 0; i < 400; i++) svgd();
      contours(); draw();
    } else if (!running) { running = true; quiet = 0; requestAnimationFrame(frame); }
  }
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    const forget = clients[i].to === 1;
    clients[i].to = forget ? 0 : 1;
    b.setAttribute('aria-pressed', forget);
    quiet = 0; go();
  }));
  for (let i = 0; i < 150; i++) svgd(); // start already near the posterior
  size();
  new ResizeObserver(size).observe(box);
  go();
}
