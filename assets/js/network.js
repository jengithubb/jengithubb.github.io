/* ==========================================================================
   Shared 3D network behind the whole page.
   Each <section data-shape="…"> defines what the same set of nodes becomes
   while that section is on screen; scrolling morphs between them.
   ========================================================================== */
(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = Math.random;
  const gn = () => { let u = 0; while (!u) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * R()); };
  const dir = () => { const u = R() * 2 - 1, t = R() * 6.283, s = Math.sqrt(1 - u * u); return [s * Math.cos(t), u, s * Math.sin(t)]; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- shapes (object units, roughly −1…1) ---------- */
  // Experience pathway: the axon is a time axis. Years map piecewise (B.S. compressed, gap, then M.S. years wide).
  const PATH_AXON = (s) => [s, -0.42 + (s + 1.9) * 0.2 + 0.13 * Math.sin(s * 1.7), 0.08 * Math.sin(s * 2.3)];
  const PATH_T = (yr) => (yr <= 2022.6 ? -1.62 + (yr - 2019.5) * 0.24 : -0.62 + (yr - 2024.5) * 1.15);
  // somas at the start of each milestone: B.S. Aug 2019, M.S. Aug 2024, Lupo Lab Jun 2025, TA Aug 2025
  const PATH_M = [PATH_T(2019.62), PATH_T(2024.62), PATH_T(2025.42), PATH_T(2025.62)];
  // Gyri pattern: a warped interference of waves, positive on the crests of the folds.
  const fold = (ax, y, z) => (Math.sin(z * 9 + 1.7 * Math.sin(y * 6.5 + ax * 4)) + Math.sin(y * 8.5 + 1.5 * Math.sin(z * 7.5)) + 0.7 * Math.sin((y + z) * 12.5 + ax * 3)) / 2.7;
  // Brain as a signed distance field (z = front, y = up, x = left/right).
  // Lobes are blended with small radii so the creases between them stay visible.
  function brainSdf(x, y, z) {
    const sdE = (px, py, pz, rx, ry, rz) => { const k0 = Math.hypot(px / rx, py / ry, pz / rz), k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz)); return k0 * (k0 - 1) / k1; };
    const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
    const smax = (a, b, k) => -smin(-a, -b, k);
    const seg = (py, pz, y0, z0, y1, z1) => { const vy = y1 - y0, vz = z1 - z0, t = clamp(((py - y0) * vy + (pz - z0) * vz) / (vy * vy + vz * vz), 0, 1); return Math.hypot(py - y0 - vy * t, pz - z0 - vz * t); };
    const ax = Math.abs(x);
    // cerebrum: parietal dome + rounder frontal and occipital poles
    let h = sdE(ax - 0.36, y - 0.16, z + 0.02, 0.4, 0.48, 0.9);
    h = smin(h, sdE(ax - 0.34, y - 0.04, z - 0.48, 0.36, 0.4, 0.42), 0.1);
    h = smin(h, sdE(ax - 0.32, y - 0.02, z + 0.58, 0.32, 0.34, 0.34), 0.1);
    // temporal lobe hangs below the frontal lobe, joined with a tight blend (leaves the notch)
    h = smin(h, sdE(ax - 0.42, y + 0.34, z - 0.1, 0.26, 0.19, 0.46), 0.03);
    // lateral (Sylvian) fissure and central sulcus, carved only on the outer surface
    const lat = clamp((ax - 0.2) / 0.12, 0, 1);
    h = smax(h, 0.04 - seg(y, z, -0.16, 0.5, 0.08, -0.24) - (1 - lat), 0.02);
    h = smax(h, 0.026 - seg(y, z, 0.62, -0.02, 0.1, 0.2) - (1 - lat), 0.015);
    // gyri: gentle folds over the cerebral surface
    h += 0.03 * fold(ax, y, z);
    // cerebellum with fine folia, tucked under the occipital lobe
    const cb = sdE(x, y + 0.5, z + 0.56, 0.44, 0.18, 0.27) + 0.008 * Math.sin(y * 70 + z * 8);
    h = smin(h, cb, 0.02);
    // brainstem
    const sy = clamp(y, -0.92, -0.38), sz = -0.2 + (sy + 0.38) / -0.54 * 0.12;
    return smin(h, Math.hypot(x, y - sy, z - sz) - 0.085, 0.06);
  }
  // Sulci drawn on the surface: zero-contours of fold() traced (marching squares) over the outer surface of each
  // hemisphere, plus the folia of the cerebellum. Computed once; drawn as fine lines by the brain's decor.
  let LINES = null;
  function brainLines() {
    if (LINES) return LINES;
    const Y0 = -0.62, Y1 = 0.7, Z0 = -1.02, Z1 = 1.0, st = 0.022, ny = Math.round((Y1 - Y0) / st), nz = Math.round((Z1 - Z0) / st);
    const SX = new Float32Array((ny + 1) * (nz + 1)).fill(NaN), F = new Float32Array((ny + 1) * (nz + 1)), CB = new Uint8Array((ny + 1) * (nz + 1));
    for (let i = 0; i <= ny; i++) for (let j = 0; j <= nz; j++) {
      const y = Y0 + i * st, z = Z0 + j * st;
      let x = 0.95; while (x > 0.02 && brainSdf(x, y, z) > 0) x -= 0.02;
      if (x <= 0.02) continue;
      let lo = x, hi = x + 0.02; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (brainSdf(m, y, z) > 0) hi = m; else lo = m; }
      const k = i * (nz + 1) + j, cbl = y < -0.3 && z < -0.22 && y > -0.72, stem = Math.abs(z + 0.2) < 0.14 && y < -0.42;
      if (stem && !cbl) continue;
      SX[k] = lo; CB[k] = cbl ? 1 : 0;
      F[k] = cbl ? Math.sin(y * 46 + z * 7) : fold(lo, y, z);
    }
    const segs = [];
    const pt = (i, j) => { const k = i * (nz + 1) + j; return [SX[k], Y0 + i * st, Z0 + j * st, F[k]]; };
    for (let i = 0; i < ny; i++) for (let j = 0; j < nz; j++) {
      const c = [pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)];
      if (c.some((q) => Number.isNaN(q[0]))) continue;
      const cb0 = CB[i * (nz + 1) + j];
      if (CB[i * (nz + 1) + j + 1] !== cb0 || CB[(i + 1) * (nz + 1) + j] !== cb0) continue;
      const cross = [];
      for (let e = 0; e < 4; e++) {
        const a = c[e], b = c[(e + 1) % 4];
        if ((a[3] > 0) !== (b[3] > 0)) { const t = a[3] / (a[3] - b[3]); cross.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
      }
      if (cross.length >= 2) segs.push(cross[0], cross[1]);
      if (cross.length === 4) segs.push(cross[2], cross[3]);
    }
    // the two big landmarks, slightly heavier: lateral fissure and central sulcus
    const marks = [];
    const onSurf = (y, z) => { let x = 0.95; while (x > 0.02 && brainSdf(x, y, z) > 0) x -= 0.01; return [x, y, z]; };
    const trace = (pts, n) => { const out = []; for (let i = 0; i < n; i++) { const u = i / (n - 1) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(u)), t = u - k; out.push(onSurf(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t)); } return out; };
    marks.push(trace([[-0.16, 0.5], [-0.04, 0.18], [0.08, -0.24]], 30), trace([[0.62, -0.02], [0.36, 0.08], [0.1, 0.2]], 22));
    return (LINES = { segs, marks });
  }
  function brainDecor(g, proj, w) {
    const L = brainLines();
    for (const side of [1, -1]) {
      const c = proj(side * 0.4, 0.1, 0), near = c[2] < 0;
      g.globalAlpha = w * (near ? 0.62 : 0.16); g.strokeStyle = '#ffffff'; g.lineWidth = near ? 1.25 : 0.8;
      g.beginPath();
      for (let i = 0; i < L.segs.length; i += 2) {
        const a = L.segs[i], b = L.segs[i + 1], p = proj(side * a[0], a[1], a[2]), q = proj(side * b[0], b[1], b[2]);
        g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
      }
      g.stroke();
      g.globalAlpha = w * (near ? 0.75 : 0.22); g.lineWidth = near ? 1.8 : 1;
      L.marks.forEach((m) => { g.beginPath(); m.forEach((v, i) => { const p = proj(side * v[0], v[1], v[2]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); });
    }
  }
  function surfPoint() {
    let x = R() * 2 - 1, y = R() * 1.8 - 1.0, z = (R() * 2 - 1) * 1.05;
    for (let i = 0; i < 6; i++) {
      const d = brainSdf(x, y, z), e = 0.002;
      const gx = brainSdf(x + e, y, z) - brainSdf(x - e, y, z), gy = brainSdf(x, y + e, z) - brainSdf(x, y - e, z), gz = brainSdf(x, y, z + e) - brainSdf(x, y, z - e);
      const gl = Math.hypot(gx, gy, gz) || 1; x -= gx / gl * d; y -= gy / gl * d; z -= gz / gl * d;
    }
    return Math.abs(brainSdf(x, y, z)) < 0.01 ? [x, y, z] : null;
  }
  const gen = {
    brainSurf(N) {
      const P = [], minD = 0.0095 * Math.pow(430 / N, 0.66); let tries = 0;
      while (P.length < N && tries < 30000) {
        tries++; const p = surfPoint(); if (!p) continue;
        if (p[1] > -0.3 && fold(Math.abs(p[0]), p[1], p[2]) < 0.05 && R() < 0.62) continue;
        let ok = true; for (const q of P) { if ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < minD) { ok = false; break; } }
        if (ok) P.push(p);
      }
      while (P.length < N) { const p = surfPoint(); if (p) P.push(p); }
      return P;
    },
    brainVol(N) {
      const P = [];
      while (P.length < N) { const x = (R() * 2 - 1) * 0.95, y = R() * 1.7 - 0.95, z = (R() * 2 - 1); const d = brainSdf(x, y, z); if (d < -0.02 && (d > -0.18 || R() < 0.3)) P.push([x, y, z]); }
      return P;
    },
    slices(N) {
      const P = [];
      for (let i = 0; i < N; i++) {
        const s = i % 9, y = -0.6 + s * 0.15, Rr = 0.62 * Math.sqrt(Math.max(0.06, 1 - (y / 0.75) ** 2));
        const a = R() * 6.283, ring = Math.floor(R() * 3), r = Rr * (0.4 + ring * 0.3) * (1 + 0.07 * Math.sin(a * 5 + s));
        P.push([Math.cos(a) * r, y, Math.sin(a) * r * 1.2]);
      }
      return P;
    },
    field(N) {
      const hubs = Array.from({ length: 14 }, () => [(R() * 2 - 1) * 1.9, (R() * 2 - 1) * 1.1, (R() * 2 - 1) * 0.3]);
      return Array.from({ length: N }, (_, i) => {
        if (i % 5 < 2) { const h = hubs[i % hubs.length]; return [h[0] + gn() * 0.12, h[1] + gn() * 0.12, h[2] + gn() * 0.12]; }
        return [(R() * 2 - 1) * 2.15, (R() * 2 - 1) * 1.28, (R() * 2 - 1) * 0.4];
      });
    },
    // Neuron pathway: one axon rising left→right, a soma at each milestone, dendrites branching off it.
    pathway(N) {
      const axon = PATH_AXON, M = PATH_M, P = [];
      const nA = Math.floor(N * 0.36), nS = Math.floor(N * 0.22);
      for (let i = 0; i < nA; i++) { const a = axon(R() * 3.9 - 1.95); P.push([a[0], a[1] + gn() * 0.012, a[2] + gn() * 0.012]); }
      for (let i = 0; i < nS; i++) { const c = axon(M[i % 4]), d = dir(), r = 0.05 + Math.pow(R(), 1.6) * 0.1; P.push([c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r]); }
      // dendrite trees: a few primary branches per soma, each splitting once
      const segs = [];
      M.forEach((m, k) => {
        const c = axon(m);
        for (let b = 0; b < 5; b++) {
          const up = b % 2 ? 1 : -1, ang = up * (0.5 + R() * 1.1) + (R() - 0.5) * 0.4;
          const len = 0.22 + R() * 0.2, dx = Math.cos(ang) * (R() < 0.5 ? -1 : 1), dy = Math.sin(ang), dz = (R() - 0.5) * 0.8;
          const e = [c[0] + dx * len, c[1] + dy * len, c[2] + dz * len]; segs.push([c, e]);
          for (let j = 0; j < 2; j++) { const t = (j ? 0.5 : -0.5) + (R() - 0.5) * 0.3, l2 = len * (0.45 + R() * 0.3);
            segs.push([e, [e[0] + (dx * Math.cos(t) - dy * Math.sin(t)) * l2, e[1] + (dx * Math.sin(t) + dy * Math.cos(t)) * l2, e[2] + dz * l2 * 0.6]]); }
        }
      });
      while (P.length < N) { const [a, b] = segs[Math.floor(R() * segs.length)], t = R(); P.push([a[0] + (b[0] - a[0]) * t + gn() * 0.008, a[1] + (b[1] - a[1]) * t + gn() * 0.008, a[2] + (b[2] - a[2]) * t + gn() * 0.008]); }
      return P;
    }
  };
  const SURF = { brain: 'brainSurf', field: 'field', pathway: 'pathway' };
  const BODY = { brain: 'brainVol', field: 'field', pathway: 'pathway' };
  const WHITE = [255, 255, 255];
  // gentler scatter for transitions that are choreographed vertex-by-vertex
  const SOFT = { 'brain>timeline': 0.1, 'timeline>slices': 0.2, 'slices>cox': 0.22 };

  /* ---------- research shapes ----------
     Designed, interactive shapes. Vertex i in one shape is chosen to correspond
     to vertex i in the previous one, so scrolling tells a story:
     brain → four timepoint brains → slices of a scan → Cox model inputs. */
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  // colour maps for the two illustrative maps: cellularity (viridis-like) and tumor probability (yellow→red)
  const ramp = (stops) => (t) => { t = clamp(t, 0, 1) * (stops.length - 1); const i = Math.min(stops.length - 2, Math.floor(t)), f = t - i, a = stops[i], b = stops[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  const CMAPS = [
    ramp([[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]]),
    ramp([[255, 247, 188], [254, 196, 79], [244, 109, 67], [215, 48, 39], [127, 0, 38]]),
  ];
  const C_RED = hex('#ff4d5e'), C_GREEN = hex('#19c46b'), C_TUMOR = hex('#ff5d73');
  const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // reorder `items` so that item r lands on the vertex with the r-th smallest keyA
  const matchOrder = (keyA, items, keyB) => {
    const ia = keyA.map((_, i) => i).sort((a, b) => keyA[a] - keyA[b]);
    const ib = items.map((_, i) => i).sort((a, b) => keyB(items[a]) - keyB(items[b]));
    const out = new Array(items.length); ia.forEach((i, r) => { out[i] = items[ib[r]]; }); return out;
  };
  const sub = (g, main, s, X, Y, col, align) => {
    g.fillStyle = col; g.font = 'italic 24px "Instrument Serif", Georgia, serif'; const w1 = g.measureText(main).width;
    g.font = 'italic 15px "Instrument Serif", Georgia, serif'; const w2 = g.measureText(s).width;
    const x0 = align === 'right' ? X - w1 - w2 - 1 : align === 'center' ? X - (w1 + w2) / 2 : X;
    g.textAlign = 'left'; g.fillText(s, x0 + w1 + 1, Y + 5); g.font = 'italic 24px "Instrument Serif", Georgia, serif'; g.fillText(main, x0, Y);
  };

  // Side view of the brain (screen x = -z, so the front faces left): outline + the two main sulci.
  let PROFILE = null;
  function brainProfile() {
    if (PROFILE) return PROFILE;
    const ins = (z, y) => { if (y < -0.74) return false; for (let x = 0; x <= 0.8; x += 0.04) if (brainSdf(x, y, z) < 0) return true; return false; };
    const raw = [];
    for (let i = 0; i < 160; i++) {
      const th = i / 160 * 6.283, c = Math.cos(th), sn = Math.sin(th);
      let r = 1.3; while (r > 0.05 && !ins(c * r, -0.08 + sn * r)) r -= 0.01;
      raw.push([-c * r, -0.08 + sn * r]);
    }
    // resample by arc length so outline nodes are evenly spaced
    const cum = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); }
    const L = cum[raw.length];
    const at = (u) => { u = ((u % L) + L) % L; let i = 0; while (cum[i + 1] < u) i++; const t = (u - cum[i]) / (cum[i + 1] - cum[i]), a = raw[i], b = raw[(i + 1) % raw.length]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    const outline = Array.from({ length: 96 }, (_, i) => at(i / 96 * L));
    const curve = (pts, n) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(u)), t = u - k; return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t]; });
    // Sylvian fissure (front-low to back-up) and central sulcus (top, slanting forward)
    const sulci = [curve([[-0.5, -0.16], [-0.18, -0.04], [0.24, 0.08]], 24), curve([[0.02, 0.62], [-0.08, 0.36], [-0.2, 0.1]], 18)];
    const pip = (x, y) => { let c = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const a = outline[i], b = outline[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    return (PROFILE = { outline, sulci, pip });
  }

  // Experience: milestone cards sit in fixed slots above the pathway; leader lines drop to each soma at its true
  // start date, and a small Gantt below shows how long each lasted (the Lab and TA roles fall inside the M.S.).
  const PATH_SLOT = [-1.83, -0.61, 0.61, 1.83], PATH_CARD_Y = 0.86;
  const PATH_ROWS = [
    { y: -0.74, name: 'EDUCATION', items: [[2019.62, 2022.45, '#1f4fc4', 0], [2024.62, 2026.42, '#1f4fc4', 1]] },
    { y: -0.86, name: 'RESEARCH', items: [[2025.42, null, '#7b4de0', 2]] },
    { y: -0.98, name: 'TEACHING', items: [[2025.62, 2025.97, '#13a596', 3]] },
  ];
  const PATH_COL = ['#1f4fc4', '#1f4fc4', '#7b4de0', '#13a596'];
  function pathwayDecor(g, proj, w, t, st, nt) {
    if (nt && nt.mobile) return; // cards are a plain list on phones, so no leader lines or chart
    const T = PATH_T, END = 1.95, AX = -1.1, h = 7;
    // leader lines: card slot → soma → down to its bar
    PATH_M.forEach((m, k) => {
      const top = proj(PATH_SLOT[k], PATH_CARD_Y - 0.2, 0), soma = proj(...PATH_AXON(m)), row = PATH_ROWS.find((r) => r.items.some((it) => it[3] === k)), bar = proj(m, row.y, 0);
      g.strokeStyle = PATH_COL[k]; g.lineWidth = 1.2; g.globalAlpha = 0.55 * w; g.setLineDash([]);
      g.beginPath(); g.moveTo(top[0], top[1]); g.bezierCurveTo(top[0], (top[1] + soma[1]) / 2, soma[0], (top[1] + soma[1]) / 2, soma[0], soma[1]); g.stroke();
      g.setLineDash([2, 4]); g.globalAlpha = 0.4 * w; g.beginPath(); g.moveTo(soma[0], soma[1]); g.lineTo(bar[0], bar[1]); g.stroke(); g.setLineDash([]);
      g.globalAlpha = w; g.fillStyle = PATH_COL[k]; g.beginPath(); g.arc(soma[0], soma[1], 4, 0, 6.283); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(soma[0], soma[1], 1.6, 0, 6.283); g.fill();
    });
    // Gantt rows
    g.textBaseline = 'middle';
    PATH_ROWS.forEach((row) => {
      const lp = proj(-2.02, row.y, 0);
      g.globalAlpha = 0.75 * w; g.fillStyle = '#34436a'; g.font = '500 10px "JetBrains Mono", monospace'; g.textAlign = 'right'; g.fillText(row.name, lp[0], lp[1]);
      const t0 = proj(T(2019.5), row.y, 0), t1 = proj(END, row.y, 0);
      g.globalAlpha = 0.18 * w; g.strokeStyle = '#34436a'; g.lineWidth = 1; g.beginPath(); g.moveTo(t0[0], t0[1]); g.lineTo(t1[0], t1[1]); g.stroke();
      row.items.forEach(([a, b, col]) => {
        const x0 = proj(T(a), row.y, 0), x1 = proj(b ? T(b) : END, row.y, 0);
        g.globalAlpha = w;
        if (b) g.fillStyle = col;
        else { const gr = g.createLinearGradient(x0[0], 0, x1[0], 0); gr.addColorStop(0, col); gr.addColorStop(0.7, col); gr.addColorStop(1, col + '22'); g.fillStyle = gr; }
        g.beginPath(); g.roundRect(x0[0], x0[1] - h / 2, x1[0] - x0[0], h, h / 2); g.fill();
        if (!b) { g.fillStyle = col; g.font = '500 10px "JetBrains Mono", monospace'; g.textAlign = 'left'; g.fillText('NOW', x1[0] + 6, x1[1]); }
      });
    });
    // year axis, with a break between 2022 and 2024
    const p0 = proj(T(2019.5), AX, 0), pb0 = proj(T(2022.6), AX, 0), pb1 = proj(T(2024.5), AX, 0), p1 = proj(END, AX, 0);
    g.globalAlpha = 0.6 * w; g.strokeStyle = '#34436a'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(pb0[0], pb0[1]); g.moveTo(pb1[0], pb1[1]); g.lineTo(p1[0], p1[1]); g.stroke();
    [pb0, pb1].forEach((p) => { g.beginPath(); g.moveTo(p[0] - 3, p[1] + 5); g.lineTo(p[0] + 3, p[1] - 5); g.stroke(); });
    g.font = '500 10.5px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#34436a';
    [2020, 2022, 2025, 2026].forEach((yr) => { const p = proj(T(yr), AX, 0); g.globalAlpha = 0.6 * w; g.beginPath(); g.moveTo(p[0], p[1] - 3); g.lineTo(p[0], p[1] + 3); g.stroke(); g.globalAlpha = 0.85 * w; g.fillText(String(yr), p[0], p[1] + 6); });
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  }

  function timelineShape(net, brain) {
    const NV = net.NV, ly = -1.25, cl = Math.cos(ly), sl = Math.sin(ly);
    const rot = (p) => [p[0] * cl + p[2] * sl, p[1], -p[0] * sl + p[2] * cl];
    const X = [-1.5, -0.5, 0.5, 1.5], TR = [0.24, 0.11, 0.14, 0.3], AY = -0.66, OY = 0.04, T = rot([-0.52, 0.14, 0.22]);
    const role = new Array(NV), nAxis = Math.round(NV * 0.09), nT = Math.max(6, Math.round(NV * 0.03));
    // the lowest vertices of the big brain drop down to become the time axis
    const byY = brain.V.map((_, i) => i).sort((a, b) => brain.V[a][1] - brain.V[b][1]);
    byY.slice(0, nAxis).sort((a, b) => rot(brain.V[a])[0] - rot(brain.V[b])[0]).forEach((i, r) => { role[i] = { t: 'a', x: -2.05 + 4.1 * r / (nAxis - 1) }; });
    // the rest split into four smaller copies of the same brain
    let c = 0; const per = [[], [], [], []];
    for (let i = 0; i < NV; i++) if (!role[i]) { const k = c++ % 4; role[i] = { t: 'b', k, l: rot(brain.V[i]) }; per[k].push(i); }
    // vertices closest to the tumor site become the tumor; its size changes per timepoint
    per.forEach((arr, k) => {
      arr.sort((a, b) => dist3(role[a].l, T) - dist3(role[b].l, T));
      arr.slice(0, nT).forEach((i) => { const d = dir(), m = 0.45 + R() * 0.55; role[i] = { t: 't', k, d: [d[0] * m, d[1] * m, d[2] * m] }; });
    });
    // each small brain is drawn in profile: nodes on the outline, along the sulci, and on gyri inside
    const PR = brainProfile();
    per.forEach((arr) => {
      const b = arr.filter((i) => role[i].t === 'b'), n = b.length, nO = Math.round(n * 0.5), nS = Math.round(n * 0.14);
      const sul = PR.sulci[0].concat(PR.sulci[1]);
      b.forEach((i, j) => {
        let q;
        if (j < nO) q = PR.outline[Math.floor(j / nO * PR.outline.length)];
        else if (j < nO + nS) q = sul[Math.floor((j - nO) / nS * sul.length)];
        else { for (let t = 0; t < 60; t++) { q = [-1 + R() * 2, -0.9 + R() * 1.55]; if (PR.pip(q[0] * 1.08, q[1] * 1.08 + 0.006) && (q[1] < -0.3 || fold(0.4, q[1], -q[0]) > 0.25)) break; } }
        role[i].l = [q[0], q[1], (j < nO ? 0 : 0.14) * gn()];
      });
    });
    const prole = brain.P.map((p, i) => ({ k: i % 4, l: rot(p) }));
    const s = [0.32, 0.32, 0.32, 0.32];
    const V = role.map(() => [0, 0, 0]), P = prole.map(() => [0, 0, 0]);
    const C = role.map((r) => (r.t === 't' ? C_TUMOR : null)), A = new Float32Array(NV).fill(1);
    const G = role.map((r) => (r.t === 'a' ? 'a' : r.t + r.k));
    const SZ = role.map((r) => (r.t === 't' ? 1.7 : r.t === 'a' ? 0.9 : 1.15));
    const place = () => {
      for (let i = 0; i < NV; i++) {
        const r = role[i], v = V[i];
        if (r.t === 'a') { v[0] = r.x; v[1] = AY; v[2] = 0; continue; }
        const sk = s[r.k], x0 = X[r.k];
        if (r.t === 'b') { v[0] = x0 + r.l[0] * sk; v[1] = OY + r.l[1] * sk; v[2] = r.l[2] * sk; }
        else { const tr = TR[r.k]; v[0] = x0 + (T[0] + r.d[0] * tr) * sk; v[1] = OY + (T[1] + r.d[1] * tr) * sk; v[2] = (T[2] + r.d[2] * tr) * sk; }
      }
      for (let i = 0; i < P.length; i++) { const r = prole[i], sk = s[r.k]; P[i][0] = X[r.k] + r.l[0] * sk; P[i][1] = OY + r.l[1] * sk; P[i][2] = r.l[2] * sk; }
    };
    place();
    return {
      V, P, C, A, G, SZ, bodyA: 0.5,
      link: (g) => (g === 'a' ? 0.12 : g[0] === 't' ? 0.62 * TR[+g[1]] * s[+g[1]] : 0.27 * s[+g[1]]),
      anchor: (k) => [X[k], AY - 0.2, 0],
      update(st) {
        let moving = false;
        for (let k = 0; k < 4; k++) { const tg = k === st.tp ? 0.47 : 0.32; if (Math.abs(tg - s[k]) > 0.0008) { s[k] += (tg - s[k]) * 0.1; moving = true; } else s[k] = tg; }
        for (let i = 0; i < NV; i++) { const r = role[i], ta = r.t === 'a' || r.k === st.tp ? 1 : 0.62; if (Math.abs(ta - A[i]) > 0.005) { A[i] += (ta - A[i]) * 0.12; moving = true; } }
        place(); return moving;
      },
      decor(g, proj, w, t, st, nt) {
        const poly = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
        // brain outlines and sulci, so each copy reads as a brain in profile
        const PR = brainProfile();
        for (let k = 0; k < 4; k++) {
          const sk = s[k], pt = (q) => proj(X[k] + q[0] * sk, OY + q[1] * sk, 0);
          const path = (pts, close) => { g.beginPath(); pts.forEach((q, i) => { const p = pt(q); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); if (close) g.closePath(); g.stroke(); };
          g.globalAlpha = w * (k === st.tp ? 0.8 : 0.5); g.strokeStyle = '#ffffff'; g.lineWidth = k === st.tp ? 1.6 : 1.2; path(PR.outline, true);
          g.globalAlpha = w * (k === st.tp ? 0.5 : 0.3); g.lineWidth = 1; PR.sulci.forEach((c) => path(c, false));
        }
        // radiation therapy runs over the whole interval from the Pre-RT scan to the Post-RT scan
        const r0 = proj(X[0], AY - 0.035, 0), r1 = proj(X[1], AY + 0.035, 0);
        const gr = g.createLinearGradient(r0[0], 0, r1[0], 0); gr.addColorStop(0, 'rgba(245,165,36,0.5)'); gr.addColorStop(1, 'rgba(245,165,36,0.28)');
        g.globalAlpha = w; g.fillStyle = gr; g.beginPath(); g.roundRect(r0[0], r1[1], r1[0] - r0[0], r0[1] - r1[1], 5); g.fill();
        g.strokeStyle = '#f5a524'; g.lineWidth = 1.4; g.globalAlpha = 0.9 * w;
        const b0 = proj(X[0], AY + 0.1, 0), b1 = proj(X[1], AY + 0.1, 0), bt = proj(X[0], AY + 0.06, 0);
        g.beginPath(); g.moveTo(b0[0], bt[1]); g.lineTo(b0[0], b0[1]); g.lineTo(b1[0], b1[1]); g.lineTo(b1[0], bt[1]); g.stroke();
        const rl = proj((X[0] + X[1]) / 2, AY + 0.135, 0); g.globalAlpha = w; g.fillStyle = '#a5620a'; g.font = '600 11px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.fillText('RADIATION THERAPY', rl[0], rl[1]);
        const a0 = proj(-2.1, AY, 0), a1 = proj(2.12, AY, 0);
        g.globalAlpha = 0.75 * w; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.stroke();
        g.beginPath(); g.moveTo(a1[0] - 8, a1[1] - 5); g.lineTo(a1[0], a1[1]); g.lineTo(a1[0] - 8, a1[1] + 5); g.stroke();
        g.globalAlpha = 0.8 * w; g.fillStyle = '#34436a'; g.font = '500 11px "JetBrains Mono", monospace'; g.textAlign = 'right'; g.fillText('TIME', a1[0], a1[1] - 12);
        for (let k = 0; k < 4; k++) {
          const p = proj(X[k], AY, 0), q = proj(X[k], AY + 0.09, 0), on = k === st.tp, col = k === 3 ? '#ff5d73' : on ? '#1f4fc4' : '#ffffff';
          g.globalAlpha = w; g.strokeStyle = col; g.lineWidth = 2.4; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
          g.fillStyle = col; g.beginPath(); g.arc(p[0], p[1], on ? 5 : 3.4, 0, 6.283); g.fill();
        }
        if (!reducedMotion) { const fx = ((t * 0.00022) % 1) * 4.1 - 2.05, p = proj(fx, AY, 0); g.globalAlpha = w; g.drawImage(nt.sprite, p[0] - 11, p[1] - 11, 22, 22); g.fillStyle = '#7aa7ff'; g.beginPath(); g.arc(p[0], p[1], 2.4, 0, 6.283); g.fill(); }
        g.textAlign = 'left';
      }
    };
  }

  function slicesShape(net, prev) {
    const NV = net.NV, NS = 7, TC = [0.17, 0.13];
    const outlineR = (th) => {
      const a = 0.5, b = 0.64, co = Math.cos(th), si = Math.sin(th);
      const r = 1 / Math.sqrt((co / (si > 0 ? a * 0.92 : a)) ** 2 + (si / b) ** 2), dn = (x) => Math.exp(-(x * x) / 0.012);
      const df = Math.atan2(Math.sin(th - Math.PI / 2), Math.cos(th - Math.PI / 2)), db = Math.atan2(Math.sin(th + Math.PI / 2), Math.cos(th + Math.PI / 2));
      return r * (1 - 0.12 * dn(df) - 0.08 * dn(db)) * (1 + 0.025 * Math.sin(th * 9));
    };
    const sliceY = (s) => -0.84 + s * 0.28, sliceK = (y) => Math.sqrt(Math.max(0.2, 1 - (y / 1.05) ** 2));
    const build = (step, out) => {
      let n = 0;
      for (let s = 0; s < NS; s++) {
        const y = sliceY(s), sk = sliceK(y), sig = 0.13 * (1 - Math.abs(s - 3) * 0.18);
        for (let x = -0.6; x <= 0.6001; x += step) for (let z = -0.75; z <= 0.7501; z += step) {
          if (Math.hypot(x, z) > outlineR(Math.atan2(z, x)) * sk * 0.94) continue;
          n++; if (!out) continue;
          const dx = x - TC[0], dz = z - TC[1], tt = Math.atan2(dz, dx), d = Math.hypot(dx, dz) * (1 + 0.28 * Math.sin(3 * tt + s));
          const bump = 0.72 * Math.exp(-(d * d) / (2 * sig * sig));
          const I = 0.28 + R() * 0.24 + bump;
          out.push({ x, y, z, s, I, bump, m: [clamp((I - 0.25) / 0.98, 0, 1), clamp(1 / (1 + Math.exp(-(bump - 0.32) * 14)) + R() * 0.06, 0, 1)] });
        }
      }
      return n;
    };
    // pick the voxel size that gives just enough voxels for every network vertex
    let lo = 0.02, hi = 0.25;
    for (let it = 0; it < 22; it++) { const mid = (lo + hi) / 2; if (build(mid) >= NV) lo = mid; else hi = mid; }
    const step = lo, vox = []; build(step, vox);
    while (vox.length > NV) vox.splice(Math.floor(R() * vox.length), 1);
    // lower parts of the timepoint brains become the lower slices, and so on up
    const ordered = matchOrder(prev.V.map((v) => v[1] + R() * 0.001), vox, (v) => v.y + R() * 0.01);
    const O = [], ROI = [];
    for (let s = 0; s < NS; s++) {
      const y = sliceY(s), sk = sliceK(y), sig = 0.13 * (1 - Math.abs(s - 3) * 0.18), rr = sig * Math.sqrt(2 * Math.log(0.72 / 0.25)), o = [], ro = [];
      for (let i = 0; i < 48; i++) { const th = i / 48 * 6.283, r = outlineR(th) * sk; o.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
      if (s >= 1 && s <= 5) for (let i = 0; i < 32; i++) { const tt = i / 32 * 6.283, r = rr / (1 + 0.28 * Math.sin(3 * tt + s)); ro.push([TC[0] + Math.cos(tt) * r, y + 0.004, TC[1] + Math.sin(tt) * r]); }
      O.push(o); if (ro.length) ROI.push(ro);
    }
    const fine = []; (() => {
      const s = 3, y = sliceY(s), sk = sliceK(y), sig = 0.13, st2 = 0.034;
      for (let x = -0.6; x <= 0.6001; x += st2) for (let z = -0.75; z <= 0.7501; z += st2) {
        if (Math.hypot(x, z) > outlineR(Math.atan2(z, x)) * sk * 0.97) continue;
        const dx = x - TC[0], dz = z - TC[1], tt = Math.atan2(dz, dx), d = Math.hypot(dx, dz) * (1 + 0.28 * Math.sin(3 * tt + s)), bump = 0.72 * Math.exp(-(d * d) / (2 * sig * sig));
        const I = 0.3 + R() * 0.2 + bump;
        fine.push({ x, z, I, bump, step: st2, m: [clamp((I - 0.25) / 0.98, 0, 1), clamp(1 / (1 + Math.exp(-(bump - 0.32) * 14)) + R() * 0.06, 0, 1)] });
      }
    })();
    const P = Array.from({ length: net.NP }, (_, i) => { const s = i % NS, y = sliceY(s), th = R() * 6.283, r = Math.sqrt(R()) * outlineR(th) * sliceK(y) * 0.95; return [Math.cos(th) * r, y + gn() * 0.006, Math.sin(th) * r]; });
    const A = new Float32Array(NV).fill(1);
    const V = ordered.map((v) => [v.x, v.y, v.z]), C = ordered.map(() => C_GREEN), SZ = ordered.map(() => 1.2), G = ordered.map((v) => v.s);
    const red = (v, st) => (st.slice === 0 ? v.bump > 0.25 : v.m[st.map] > st.thr);
    let key = '';
    return {
      V, P, C, A, G, SZ, bodyA: 0.45, edgeA: 0.55, vox: ordered, fine, O, ROI, step, red, outlineR, cmap: CMAPS,
      link: () => step * 1.08,
      update(st) {
        const k = st.slice + ':' + st.thr + ':' + st.map; if (k === key) return false; key = k;
        // every voxel shows its map value; the selected ones (in the ROI / above threshold) are drawn larger, the rest washed out
        for (let i = 0; i < NV; i++) {
          const v = ordered[i], r = red(v, st);
          C[i] = CMAPS[st.map](v.m[st.map]); SZ[i] = r ? 2.6 : 1.0; A[i] = r ? 1 : 0.6;
        }
        return true;
      },
      decor(g, proj, w, t, st) {
        const line = (pts) => { g.beginPath(); pts.forEach((p3, i) => { const p = proj(p3[0], p3[1], p3[2]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); g.stroke(); };
        g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.globalAlpha = 0.85 * w; O.forEach(line);
        if (st.slice === 0) { g.strokeStyle = '#e83fd0'; g.lineWidth = 2.3; g.globalAlpha = w; ROI.forEach(line); }
      }
    };
  }

  function coxShape(net, prev) {
    const NV = net.NV, f = NV / 220, n = (k) => Math.max(2, Math.round(k * f));
    const cols = ['#2f6bff', '#8b5cff', '#13a596'];
    const path = (pts, cnt, z, grp, c, s, extra) => {
      const seg = []; let Lt = 0;
      for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); Lt += d; }
      const out = [];
      for (let k = 0; k < cnt; k++) {
        let u = k / Math.max(1, cnt - 1) * Lt, i = 0; while (i < seg.length - 1 && u > seg[i]) { u -= seg[i]; i++; }
        const fr = seg[i] ? u / seg[i] : 0, a = pts[i], b = pts[i + 1] || pts[i];
        out.push({ x: a[0] + (b[0] - a[0]) * fr, y: a[1] + (b[1] - a[1]) * fr, z, grp, c, s, ...(extra || {}) });
      }
      return out;
    };
    const ball = (c, r, cnt, grp, col, s, extra) => Array.from({ length: cnt }, () => { const d = dir(), m = r * (0.4 + R() * 0.6); return { x: c[0] + d[0] * m, y: c[1] + d[1] * m, z: c[2] + d[2] * m, grp, c: col, s, ...(extra || {}) }; });
    const steps = (drops) => { const p = [[-0.9, 0.55]]; let y = 0.55; drops.forEach(([x, d]) => { p.push([x, y]); y -= d; p.push([x, y]); }); p.push([0.9, y]); return p; };
    const fill = (arr, pts, grp, s) => { const need = NV - arr.length; return need > 0 ? arr.concat(path(pts, need, 0, grp, null, s)) : arr.slice(0, NV); };
    // step 1 · covariates → Σβx → exp → hazard curves
    const ys = [0.45, 0, -0.45], S = [-0.25, 0, 0], E = [0.2, 0, 0];
    let mdl = [];
    ys.forEach((y, k) => {
      mdl = mdl.concat(ball([-0.95, y, 0], 0.08, n(12), 'x' + k, cols[k], 1.8, { term: k }));
      mdl = mdl.concat(path([[-0.87, y], [S[0] - 0.08, y * 0.25]], n(14), 0, 'e' + k, cols[k], 1.1, { term: k }));
    });
    mdl = mdl.concat(ball(S, 0.1, n(14), 'sum', null, 1.8), path([[S[0] + 0.1, 0], [E[0] - 0.08, 0]], n(8), 0, 'e3', null, 1.1), ball(E, 0.08, n(12), 'exp', '#f5a524', 1.9));
    [0.6, 1, 1.7].forEach((k, j) => { const pts = []; for (let i = 0; i <= 30; i++) { const u = i / 30; pts.push([0.42 + u * 0.62, -0.48 + 0.07 * k * Math.exp(2.1 * u)]); } mdl = mdl.concat(path(pts, n(22), 0, 'h' + j, ['#2f6bff', '#8b5cff', '#ff6b7a'][j], 1.4)); });
    mdl = fill(mdl, [[0.4, 0.55], [0.4, -0.52], [1.08, -0.52]], 'ax', 1);
    // step 2 · patients ranked by risk score, split at the median
    let rk = [];
    const np = n(60);
    for (let i = 0; i < np; i++) { const u = i / (np - 1), h = 230 - u * 225; rk.push({ x: -0.9 + u * 1.8, y: 0.28 + 0.05 * Math.sin(u * 6.283), z: (R() - 0.5) * 0.08, grp: 'pt', c: 'hsl(' + h.toFixed(0) + ',85%,58%)', s: 2 }); }
    rk = rk.concat(path([[0, 0.55], [0, -0.62]], n(14), 0, 'split', null, 1.1), path([[-0.95, 0.08], [0.95, 0.08]], n(30), 0, 'ax', null, 1));
    const rest = Math.max(0, NV - rk.length), half = Math.floor(rest / 2);
    rk = rk.concat(ball([-0.48, -0.36, 0], 0.18, half, 'gl', '#2f6bff', 1.5), ball([0.48, -0.36, 0], 0.18, rest - half, 'gh', '#ff6b7a', 1.5)).slice(0, NV);
    // step 3 · Kaplan–Meier curves by risk group
    let km = [].concat(
      path(steps([[-0.7, 0.05], [-0.42, 0.05], [-0.15, 0.06], [0.12, 0.05], [0.4, 0.05], [0.65, 0.04]]), n(80), 0.1, 'k1', '#2f6bff', 1.6),
      path(steps([[-0.78, 0.12], [-0.55, 0.13], [-0.32, 0.13], [-0.1, 0.11], [0.15, 0.1], [0.4, 0.08], [0.66, 0.06]]), n(80), -0.1, 'k2', '#ff6b7a', 1.6)
    );
    km = fill(km, [[-0.95, 0.62], [-0.95, -0.6], [0.95, -0.6]], 'ax', 1.1);
    // red (abnormal) voxels of the previous screen flow into the covariates x₁…x₃
    const redA = prev.vox.map((v, i) => (v.bump > 0.25 ? 0 : 1) + (v.x + 1) * 0.01 + i * 1e-6);
    const idx = mdl.map((_, i) => i), keyed = matchOrder(redA, idx, (i) => (mdl[i].term != null ? 0 : 1) + i * 1e-6);
    const subs = [mdl, rk, km].map((arr) => keyed.map((i) => arr[i]));
    const toRgb = (c) => { if (!c) return null; if (c[0] === '#') return hex(c); const m = /hsl\((\d+),(\d+)%,(\d+)%\)/.exec(c), h = +m[1] / 360, s = +m[2] / 100, l = +m[3] / 100; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const tr = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [tr(h + 1 / 3) * 255, tr(h) * 255, tr(h - 1 / 3) * 255]; };
    subs.forEach((arr) => arr.forEach((p) => { p.rgb = toRgb(p.c); }));
    const LINK = { e0: 0.07, e1: 0.07, e2: 0.07, e3: 0.07, x0: 0.1, x1: 0.1, x2: 0.1, sum: 0.11, exp: 0.1, h0: 0.06, h1: 0.06, h2: 0.08, ax: 0.08, pt: 0.05, split: 0.1, gl: 0.085, gh: 0.085, k1: 0.06, k2: 0.06 };
    const V = subs[0].map((p) => [p.x, p.y, p.z]), C = subs[0].map((p) => p.rgb), G = subs[0].map((p) => p.grp), SZ = subs[0].map((p) => p.s), A = new Float32Array(NV).fill(1);
    const P = Array.from({ length: net.NP }, () => [(R() * 2 - 1) * 1.15, (R() * 2 - 1) * 0.72, (R() * 2 - 1) * 0.25]);
    let mode = 0;
    return {
      V, P, C, G, SZ, A, bodyA: 0.28,
      link: (g) => LINK[g] || 0,
      update(st) {
        if (st.cox !== mode) {
          mode = st.cox; const T = subs[mode];
          for (let i = 0; i < NV; i++) { C[i] = T[i].rgb; G[i] = T[i].grp; SZ[i] = T[i].s; V[i][0] += (R() - 0.5) * 0.25; V[i][1] += (R() - 0.5) * 0.25; V[i][2] += (R() - 0.5) * 0.4; }
        }
        const T = subs[mode]; let moving = false;
        for (let i = 0; i < NV; i++) {
          const p = T[i], v = V[i], ta = mode === 0 && st.term >= 0 && p.term != null ? (p.term === st.term ? 1 : 0.18) : 1;
          const dx = p.x - v[0], dy = p.y - v[1], dz = p.z - v[2];
          if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.0015 || Math.abs(ta - A[i]) > 0.005) moving = true;
          v[0] += dx * 0.07; v[1] += dy * 0.07; v[2] += dz * 0.07; A[i] += (ta - A[i]) * 0.1;
        }
        return moving;
      },
      decor(g, proj, w, t, st, nt) {
        const lab = (txt, x, y, al, font, col) => { const p = proj(x, y, 0); g.textAlign = al || 'left'; g.font = font; g.fillStyle = col || '#0d1a3a'; g.fillText(txt, p[0], p[1]); };
        const ser = 'italic 24px "Instrument Serif", Georgia, serif', sm = '500 12px "Inter Tight", sans-serif', md = '600 14px "Inter Tight", sans-serif';
        g.globalAlpha = w;
        if (mode === 0) {
          ys.forEach((y, k) => { const p = proj(-1.09, y - 0.03, 0); g.globalAlpha = w * (st.term >= 0 && st.term !== k ? 0.3 : 1); sub(g, 'x', String(k + 1), p[0], p[1], cols[k], 'right'); });
          g.globalAlpha = w; lab('Σ β·x', -0.25, 0.17, 'center', ser); lab('exp( · )', 0.2, 0.15, 'center', ser); lab('h(t | x)', 0.74, 0.45, 'center', ser); lab('time', 1.06, -0.62, 'right', sm, '#34436a');
          if (!reducedMotion) {
            const fr = (t * 0.0007) % 1;
            ys.forEach((y, k) => { if (st.term >= 0 && st.term !== k) return; const p = proj(-0.87 + 0.54 * fr, y + (y * 0.25 - y) * fr, 0); g.globalAlpha = w; g.drawImage(nt.sprite, p[0] - 9, p[1] - 9, 18, 18); });
          }
        } else if (mode === 1) {
          lab('Risk score  β·x  →', 0.95, 0.0, 'right', sm, '#34436a'); lab('Low risk', -0.48, -0.66, 'center', md, '#2f6bff'); lab('High risk', 0.48, -0.66, 'center', md, '#e2475a'); lab('median', 0, 0.62, 'center', sm, '#34436a');
        } else {
          lab(st.ep ? 'Overall survival (OS)' : 'Progression-free survival (PFS)', -0.95, 0.7, 'left', sm, '#34436a'); lab('Months from baseline', 0.95, -0.72, 'right', sm, '#34436a');
          lab('Low-risk group', 0.92, 0.3, 'right', md, '#2f6bff'); lab('High-risk group', 0.92, -0.2, 'right', md, '#e2475a');
        }
        g.textAlign = 'left';
      }
    };
  }

  /* ---------- the network ---------- */
  class Network {
    constructor(canvas, opts) {
      this.cv = canvas; this.g = canvas.getContext('2d');
      this.sectionEls = opts.sections; this.hubDefs = opts.hubs || [];
      this.hover = -1; this.hubEls = [];
      this.mx = -9999; this.my = -9999; this.tx = -9999; this.ty = -9999; this.inside = false; this.glow = 0;
      this.st = window.scrollY; this.sts = this.st; this.dirty = true; this.t = 0;
      this.mobile = window.innerWidth < 760;
      this.NV = this.mobile ? 240 : 430; this.NP = this.mobile ? 650 : 1500;
      this.cfg = this.sectionEls.map((el) => {
        const d = el.dataset, n = (k, v) => (d[k] !== undefined ? parseFloat(d[k]) : v);
        return { shape: d.shape || 'field', x: n('x', 0.5), y: n('y', 0.5), scale: n('scale', 0.33), yaw: n('yaw', 0), pitch: n('pitch', 0), link: n('link', 0.2),
          mx: n('mx', n('x', 0.5)), my: n('my', n('y', 0.5)), mscale: n('mscale', n('scale', 0.33)), sway: n('sway', 0.36), orbits: d.orbits === '1', hubs: d.hubs === '1',
          fig: el.querySelector('.r-fig'), fw: n('fw', 2), fh: n('fh', 2), fcx: n('fcx', 0), fcy: n('fcy', 0) };
      });
      const kinds = [...new Set(this.cfg.map((c) => c.shape))];
      this.state = { tp: 0, slice: 0, thr: 0.62, map: 0, cox: 0, term: -1, ep: 0 };
      this.S = {}; this.anchors = [];
      const basic = (k) => (this.S[k] = this.S[k] || { V: gen[SURF[k]](this.NV), P: gen[BODY[k]](this.NP) });
      kinds.forEach((k) => { if (SURF[k]) basic(k); });
      if (this.S.brain) { this.S.brain.decor = brainDecor; this.S.brain.edgeA = 0.5; }
      if (this.S.pathway) { this.S.pathway.decor = pathwayDecor; this.S.pathway.axon = PATH_AXON; this.S.pathway.M = PATH_M; this.S.pathway.slot = (k) => [PATH_SLOT[k], PATH_CARD_Y, 0]; }
      if (kinds.includes('timeline')) this.S.timeline = timelineShape(this, basic('brain'));
      if (kinds.includes('slices')) this.S.slices = slicesShape(this, this.S.timeline || basic('brain'));
      if (kinds.includes('cox')) this.S.cox = coxShape(this, this.S.slices || slicesShape(this, basic('brain')));
      this.cr = new Float32Array(this.NV); this.cg = new Float32Array(this.NV); this.cb = new Float32Array(this.NV); this.al = new Float32Array(this.NV); this.zz = new Float32Array(this.NV);
      const rb = (n) => Array.from({ length: n }, () => { const [x, y, z] = dir(), m = 0.35 + R() * 0.7; return [x * m, y * m, z * m]; });
      this.bV = rb(this.NV); this.bP = rb(this.NP);
      this.dV = Float32Array.from({ length: this.NV }, () => R()); this.dP = Float32Array.from({ length: this.NP }, () => R()); this.ev = new Float32Array(this.NV);
      this.sizeV = Array.from({ length: this.NV }, () => (R() < 0.12 ? 2.6 + R() * 1.6 : 1.1 + R() * 1.1));
      this.sig = Array.from({ length: this.mobile ? 14 : 30 }, () => ({ a: 0, b: 0, t: 1, sp: 0.01 }));
      this.hubIdx = this.hubDefs.map((h) => { let best = 0, bd = 1e9; (this.S.brain ? this.S.brain.V : []).forEach((p, i) => { const d = Math.hypot(p[0] - h.target[0], p[1] - h.target[1], p[2] - h.target[2]); if (d < bd) { bd = d; best = i; } }); return best; });
      this.sx = new Float32Array(this.NV); this.sy = new Float32Array(this.NV); this.sz = new Float32Array(this.NV); this.ox = new Float32Array(this.NV * 3);
      const sp = document.createElement('canvas'); sp.width = sp.height = 64;
      const sg = sp.getContext('2d'), gr = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      sg.fillStyle = gr; sg.fillRect(0, 0, 64, 64); this.sprite = sp;
      this.bind(); this.resize();
      const loop = (t) => { this.raf = requestAnimationFrame(loop); if (document.hidden) return; if (reducedMotion && !this.dirty && Math.abs(this.st - this.sts) < 0.5) return; this.dirty = false; this.frame(reducedMotion ? 0 : t); };
      this.raf = requestAnimationFrame(loop);
    }
    bind() {
      addEventListener('resize', () => { this.resize(); this.dirty = true; }, { passive: true });
      addEventListener('scroll', () => { this.st = window.scrollY; this.dirty = true; }, { passive: true });
      if (matchMedia('(hover: hover)').matches) {
        addEventListener('pointermove', (e) => { this.tx = e.clientX; this.ty = e.clientY; this.inside = true; this.dirty = true; }, { passive: true });
        document.addEventListener('pointerleave', () => { this.inside = false; this.dirty = true; });
      }
      window.addEventListener('load', () => this.resize());
      if (window.ResizeObserver) new ResizeObserver(() => { this.resize(); this.dirty = true; }).observe(document.body);
    }
    resize() {
      this.W = innerWidth; this.H = innerHeight; const d = Math.min(2, devicePixelRatio || 1);
      this.cv.width = Math.round(this.W * d); this.cv.height = Math.round(this.H * d); this.dpr = d;
      this.mobile = this.W < 760;
      this.tops = this.sectionEls.map((el) => el.getBoundingClientRect().top + window.scrollY);
      this.cfg.forEach((c, i) => {
        c.box = null;
        if (!c.fig || this.mobile) return;
        const r = c.fig.getBoundingClientRect(); if (!r.width || !r.height) return;
        c.box = { x: r.left + r.width / 2, y: r.top + window.scrollY - this.tops[i] + r.height / 2, sc: Math.min(r.width / c.fw, r.height / c.fh) };
      });
    }
    addAnchor(shape, el, pos) { this.anchors.push({ shape, el, pos }); this.dirty = true; }
    set(k, v) { if (this.state[k] !== v) { this.state[k] = v; this.dirty = true; } }
    setHubElements(els, sats) { this.hubEls = els; this.satEls = sats || []; this.satAmt = 0; this.satFor = -1; }
    place(c) {
      const m = this.mobile;
      if (!m && c.box) return { cx: c.box.x - c.fcx * c.box.sc, cy: c.box.y + c.fcy * c.box.sc, sc: c.box.sc };
      return { cx: (m ? c.mx : c.x) * this.W, cy: (m ? c.my : c.y) * this.H, sc: (m ? c.mscale : c.scale) * Math.min(this.W * (m ? 1.25 : 0.62), this.H) };
    }
    frame(t) {
      const g = this.g, W = this.W, H = this.H;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const k = reducedMotion ? 1 : 0.2;
      this.sts += (this.st - this.sts) * k; if (Math.abs(this.st - this.sts) < 0.5) this.sts = this.st;
      this.mx += (this.tx - this.mx) * 0.1; this.my += (this.ty - this.my) * 0.1;
      this.glow += ((this.inside ? 1 : 0) - this.glow) * 0.08;
      if (Math.abs(this.tx - this.mx) > 0.5 || Math.abs(((this.inside ? 1 : 0) - this.glow)) > 0.01) this.dirty = true;

      // which two sections are we between?
      const y = this.sts, n = this.cfg.length; let ia = 0;
      for (let i = 0; i < n; i++) if (y >= this.tops[i] - 1) ia = i;
      const ib = Math.min(n - 1, ia + 1), span = Math.max(1, this.tops[ib] - this.tops[ia]);
      const f = ia === ib ? 0 : clamp((y - this.tops[ia]) / span, 0, 1);
      // morph across almost the whole scroll between two sections so the shape moves with the page
      const ff = clamp((f - 0.08) / 0.9, 0, 1), e = ff * ff * (3 - 2 * ff);
      const ss = (x) => x * x * (3 - 2 * x), stag = (d) => ss(clamp((ff - d * 0.28) / 0.72, 0, 1));
      const A = this.cfg[ia], B = this.cfg[ib], pa = this.place(A), pb = this.place(B);
      const L = (a, b) => a + (b - a) * e;
      const PX = this.mobile ? 0.35 : 1, cyA = pa.cy - (y - this.tops[ia]) * PX, cyB = ia === ib ? cyA : pb.cy + (this.tops[ib] - y) * PX;
      const cx = L(pa.cx, pb.cx), cy = L(cyA, cyB), sc = L(pa.sc, pb.sc), link = L(A.link, B.link);
      const mid = 1 - 0.38 * Math.sin(Math.PI * e);
      const dom = e < 0.5 ? ia : ib; if (dom !== this.domIdx) { this.domIdx = dom; if (this.onSection) this.onSection(dom); }
      const heroW = (A.hubs ? 1 - e : 0) + (B.hubs ? e : 0), orb = (A.orbits ? 1 - e : 0) + (B.orbits ? e : 0);
      if (e > 0 && e < 1) this.dirty = true;
      const mxn = this.inside ? this.mx / W - 0.5 : 0, myn = this.inside ? this.my / H - 0.5 : 0, hueBase = 205 + mxn * 60;

      // background
      const bg = g.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#eef3fb'); bg.addColorStop(0.45, '#cfdcf1'); bg.addColorStop(1, '#8eabd8');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const blob = (x, yy, r, col) => { const gr = g.createRadialGradient(x, yy, 0, x, yy, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(160,190,230,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
      blob(cx, cy + 40, sc * 1.6, 'rgba(90,130,205,0.42)');
      blob(cx + sc * 0.4, cy - sc * 0.4, sc * 0.9, 'rgba(255,255,255,0.22)');
      if (this.glow > 0.01) blob(this.mx, this.my, 360, 'hsla(' + (hueBase + 20) + ',90%,82%,' + (0.4 * this.glow).toFixed(3) + ')');

      const sway = L(A.sway, B.sway), yaw = L(A.yaw, B.yaw) + Math.sin(t * 0.00025) * sway + mxn * (0.15 + sway * 1.5), pitch = L(A.pitch, B.pitch) + myn * (0.1 + sway * 0.8);
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), spn = Math.sin(pitch);
      const proj = (x, yy, z) => { const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw, y1 = yy * cp - z1 * spn, z2 = yy * spn + z1 * cp, kk = 3 / (3 + z2); return [cx + x1 * sc * kk, cy - y1 * sc * kk, z2, kk]; };
      const soft = SOFT[A.shape + '>' + B.shape] ?? SOFT[B.shape + '>' + A.shape] ?? 1;
      const burstK = A.shape === B.shape ? 0.15 : Math.min(soft, 0.42);
      const SA = this.S[A.shape], SB = this.S[B.shape], st8 = this.state;
      if (SA.update && SA.update(st8, t)) this.dirty = true;
      if (SB !== SA && SB.update && SB.update(st8, t)) this.dirty = true;
      const bodyA = L(SA.bodyA ?? 1, SB.bodyA ?? 1), edgeA = L(SA.edgeA ?? 1, SB.edgeA ?? 1);

      // soft inner body
      const PA = SA.P, PB = SB.P;
      for (let i = 0; i < this.NP; i++) {
        const a = PA[i], b = PB[i], br = this.bP[i], ei = stag(this.dP[i]), burst = Math.sin(Math.PI * ei) * burstK;
        const p = proj(a[0] + (b[0] - a[0]) * ei + br[0] * burst, a[1] + (b[1] - a[1]) * ei + br[1] * burst, a[2] + (b[2] - a[2]) * ei + br[2] * burst);
        const al = (0.16 + 0.22 * (1 - clamp((p[2] + 0.8) / 1.6, 0, 1))) * bodyA * mid;
        g.fillStyle = i % 3 ? 'rgba(255,255,255,' + al.toFixed(3) + ')' : 'hsla(' + hueBase + ',80%,62%,' + (al * 0.7).toFixed(3) + ')';
        const s = 1.3 * p[3]; g.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
      }

      // network vertices
      const VA = SA.V, VB = SB.V, NV = this.NV, ox = this.ox, SX = this.sx, SY = this.sy, SZ = this.sz;
      for (let i = 0; i < NV; i++) {
        const a = VA[i], b = VB[i], br = this.bV[i], ei = this.ev[i] = stag(this.dV[i]), burst = Math.sin(Math.PI * ei) * burstK;
        const x = a[0] + (b[0] - a[0]) * ei + br[0] * burst, yy = a[1] + (b[1] - a[1]) * ei + br[1] * burst, z = a[2] + (b[2] - a[2]) * ei + br[2] * burst;
        ox[i * 3] = x; ox[i * 3 + 1] = yy; ox[i * 3 + 2] = z;
        const p = proj(x, yy, z); SX[i] = p[0]; SY[i] = p[1]; SZ[i] = p[2];
      }
      // per-vertex colour, opacity and size, blended between the two shapes
      const CA = SA.C, CB = SB.C, AA = SA.A, AB = SB.A, ZA = SA.SZ, ZB = SB.SZ, CR = this.cr, CG = this.cg, CBl = this.cb, AL = this.al, ZZ = this.zz;
      for (let i = 0; i < NV; i++) {
        const ca = (CA && CA[i]) || WHITE, cb = (CB && CB[i]) || WHITE;
        const ei = this.ev[i];
        CR[i] = ca[0] + (cb[0] - ca[0]) * ei; CG[i] = ca[1] + (cb[1] - ca[1]) * ei; CBl[i] = ca[2] + (cb[2] - ca[2]) * ei;
        AL[i] = ((AA ? AA[i] : 1) * (1 - ei) + (AB ? AB[i] : 1) * ei) * mid;
        ZZ[i] = (ZA ? ZA[i] : this.sizeV[i]) * (1 - ei) + (ZB ? ZB[i] : this.sizeV[i]) * ei;
      }
      const tinted = (i) => CR[i] < 250 || CG[i] < 250 || CBl[i] < 250;
      const rgb = (r, gg, b, a) => 'rgba(' + (r | 0) + ',' + (gg | 0) + ',' + (b | 0) + ',' + a.toFixed(3) + ')';
      const SD = e < 0.5 ? SA : SB, GD = SD.G, LK = SD.link;
      const hv = this.hover, hubI = hv >= 0 && heroW > 0.3 ? this.hubIdx[hv] : -1, hubCol = hv >= 0 ? this.hubDefs[hv].color : null;
      const hx = hubI >= 0 ? ox[hubI * 3] : 0, hy = hubI >= 0 ? ox[hubI * 3 + 1] : 0, hz = hubI >= 0 ? ox[hubI * 3 + 2] : 0;
      const nearHub = (i) => hubI >= 0 && Math.hypot(ox[i * 3] - hx, ox[i * 3 + 1] - hy, ox[i * 3 + 2] - hz) < 0.38;
      const edges = [];
      for (let i = 0; i < NV; i++) {
        const xi = ox[i * 3], yi = ox[i * 3 + 1], zi = ox[i * 3 + 2], gi = GD ? GD[i] : 0, Li = LK ? LK(gi) : link, l2 = Li * Li;
        if (!Li) continue;
        for (let j = i + 1; j < NV; j++) {
          if (GD && GD[j] !== gi) continue;
          const dx = xi - ox[j * 3], dy = yi - ox[j * 3 + 1], dz = zi - ox[j * 3 + 2], dd = dx * dx + dy * dy + dz * dz;
          if (dd >= l2) continue;
          edges.push(i, j);
          const depth = clamp(((SZ[i] + SZ[j]) / 2 + 0.9) / 1.8, 0, 1);
          const near = this.glow * Math.max(0, 1 - Math.hypot((SX[i] + SX[j]) / 2 - this.mx, (SY[i] + SY[j]) / 2 - this.my) / 200);
          const isHub = nearHub(i) || nearHub(j);
          const al = Math.min(1, (0.32 + 0.58 * (1 - depth)) * (1 - Math.sqrt(dd) / Li * 0.5) + near * 0.4) * Math.min(AL[i], AL[j]) * edgeA;
          const tint = tinted(i) || tinted(j);
          g.strokeStyle = isHub ? hubCol : tint ? rgb((CR[i] + CR[j]) / 2, (CG[i] + CG[j]) / 2, (CBl[i] + CBl[j]) / 2, Math.min(1, al * 1.15)) : (near > 0.05 ? 'hsla(' + (hueBase + 40) + ',95%,92%,' + al.toFixed(3) + ')' : 'rgba(255,255,255,' + al.toFixed(3) + ')');
          g.globalAlpha = isHub ? 0.95 : 1; g.lineWidth = isHub ? 1.8 : tint ? 1.5 : 1;
          g.beginPath(); g.moveTo(SX[i], SY[i]); g.lineTo(SX[j], SY[j]); g.stroke();
        }
      }
      g.globalAlpha = 1;
      if (this.glow > 0.05) {
        g.lineWidth = 0.7;
        for (let i = 0; i < NV; i++) { const dm = Math.hypot(SX[i] - this.mx, SY[i] - this.my); if (dm < 130) { g.strokeStyle = 'hsla(' + (hueBase + 40) + ',95%,96%,' + ((1 - dm / 130) * 0.55 * this.glow).toFixed(3) + ')'; g.beginPath(); g.moveTo(SX[i], SY[i]); g.lineTo(this.mx, this.my); g.stroke(); } }
      }
      for (let i = 0; i < NV; i++) {
        const depth = clamp((SZ[i] + 0.9) / 1.8, 0, 1), near = Math.max(0, 1 - Math.hypot(SX[i] - this.mx, SY[i] - this.my) / 130) * this.glow;
        const r = (ZZ[i] * (1.15 - depth * 0.5) + near * 2.5) * 2.3;
        g.globalAlpha = (0.35 + 0.65 * (1 - depth)) * AL[i]; g.drawImage(this.sprite, SX[i] - r, SY[i] - r, r * 2, r * 2);
        g.globalAlpha = Math.min(1, AL[i] * 1.2);
        g.fillStyle = nearHub(i) ? hubCol : tinted(i) ? rgb(CR[i], CG[i], CBl[i], 1) : '#ffffff'; g.beginPath(); g.arc(SX[i], SY[i], 0.6 + ZZ[i] * 0.45 * (1.1 - depth * 0.5), 0, 6.283); g.fill();
      }
      g.globalAlpha = 1;

      // signals travelling along edges
      if (!reducedMotion) {
        const ne = edges.length / 2;
        for (const s of this.sig) {
          s.t += s.sp;
          if (s.t >= 1 && ne > 0) {
            let q = Math.floor(R() * ne);
            if (hubI >= 0 && R() < 0.6) for (let w = 0; w < edges.length; w += 2) if ((edges[w] === hubI || edges[w + 1] === hubI) && R() < 0.35) { q = w / 2; break; }
            s.a = edges[q * 2]; s.b = edges[q * 2 + 1]; if (R() < 0.5) [s.a, s.b] = [s.b, s.a]; s.t = 0; s.sp = 0.012 + R() * 0.02;
          }
          if (s.t < 1) {
            const X = SX[s.a] + (SX[s.b] - SX[s.a]) * s.t, Y = SY[s.a] + (SY[s.b] - SY[s.a]) * s.t;
            g.globalAlpha = Math.sin(Math.PI * s.t); g.drawImage(this.sprite, X - 9, Y - 9, 18, 18);
            g.fillStyle = 'hsl(' + (hueBase + 10) + ',100%,70%)'; g.fillRect(X - 1.2, Y - 1.2, 2.4, 2.4);
          }
        }
        g.globalAlpha = 1;
      }

      // shape-specific drawing (axes, slice outlines, labels) and DOM labels pinned to the shape
      const wOf = {}; wOf[A.shape] = (wOf[A.shape] || 0) + (1 - e); wOf[B.shape] = (wOf[B.shape] || 0) + e;
      for (const k in wOf) { const S = this.S[k], w = clamp((wOf[k] - 0.5) / 0.5, 0, 1); if (S.decor && w > 0.01) { g.save(); S.decor(g, proj, w, t, st8, this); g.restore(); } }
      for (const an of this.anchors) {
        const w = this.mobile ? 0 : clamp(((wOf[an.shape] || 0) - 0.85) / 0.15, 0, 1), p = proj(...an.pos());
        an.el.style.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px) translate(-50%,-50%)';
        an.el.style.opacity = w.toFixed(3); an.el.style.pointerEvents = w > 0.6 ? 'auto' : 'none'; an.el.tabIndex = w > 0.6 ? 0 : -1;
      }

      // orbit arcs
      if (orb > 0.02) {
        const orbits = [[1.2, 0.35, 0, 0.00022], [1.35, -0.5, 1.0, -0.00016], [1.1, 0.6, -0.9, 0.0003]];
        for (const [Rr, tilt, rotY, spd] of orbits) {
          const ct = Math.cos(tilt), stt = Math.sin(tilt), cr = Math.cos(rotY), sr = Math.sin(rotY), pts = [];
          for (let q = 0; q <= 120; q++) { const an = q / 120 * 6.283, x0 = Math.cos(an) * Rr, y0 = Math.sin(an) * Rr * stt, z0 = Math.sin(an) * Rr * ct; pts.push(proj(x0 * cr + z0 * sr, y0, -x0 * sr + z0 * cr)); }
          g.lineWidth = 1.3;
          for (let q = 1; q < pts.length; q++) { const depth = clamp((pts[q][2] + 1.2) / 2.4, 0, 1); g.strokeStyle = 'rgba(255,255,255,' + ((0.15 + 0.55 * (1 - depth)) * orb).toFixed(3) + ')'; g.beginPath(); g.moveTo(pts[q - 1][0], pts[q - 1][1]); g.lineTo(pts[q][0], pts[q][1]); g.stroke(); }
          if (!reducedMotion) { const hp = pts[Math.floor((((t * spd) % 1) + 1) % 1 * 120)]; g.globalAlpha = orb; g.drawImage(this.sprite, hp[0] - 14, hp[1] - 14, 28, 28); g.globalAlpha = 1; }
        }
      }

      // project hubs that live on the brain
      for (let q = 0; q < this.hubEls.length; q++) {
        const el = this.hubEls[q], i = this.hubIdx[q], X = SX[i], Y = SY[i], depth = clamp((SZ[i] + 0.9) / 1.8, 0, 1), on = hv === q;
        const show = this.mobile ? 0 : clamp((heroW - 0.45) / 0.55, 0, 1);
        if (show > 0.02) {
          const col = this.hubDefs[q].color, pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.004 + q);
          g.globalAlpha = show * (0.5 + 0.5 * (1 - depth)); g.fillStyle = col; g.beginPath(); g.arc(X, Y, on ? 8 : 6, 0, 6.283); g.fill();
          g.strokeStyle = col; g.lineWidth = 1.5; g.globalAlpha = show * (0.25 + 0.4 * pulse); g.beginPath(); g.arc(X, Y, 12 + pulse * 8, 0, 6.283); g.stroke();
          g.globalAlpha = show * 0.8; g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.moveTo(X + 8, Y); g.lineTo(X + 26, Y - 14); g.stroke();
          g.globalAlpha = 1;
        }
        el.style.transform = 'translate(' + (X + 28).toFixed(1) + 'px,' + (Y - 28).toFixed(1) + 'px) scale(' + ((0.82 + 0.22 * (1 - depth)) * (on ? 1.08 : 1)).toFixed(3) + ')';
        el.style.opacity = (show * (on ? 1 : 0.55 + 0.45 * (1 - depth))).toFixed(3);
        el.style.zIndex = String(on ? 30 : 10 + Math.round((1 - depth) * 10));
        el.style.pointerEvents = show > 0.6 ? 'auto' : 'none';
        el.tabIndex = show > 0.6 ? 0 : -1;
      }

      // satellites: the projects of the hovered research direction
      const showH = this.mobile ? 0 : clamp((heroW - 0.45) / 0.55, 0, 1);
      if (hv >= 0) this.satFor = hv;
      this.satAmt = (this.satAmt || 0) + (((hv >= 0 ? 1 : 0) * showH) - (this.satAmt || 0)) * 0.14;
      if (this.satAmt > 0.01 && this.satAmt < 0.99) this.dirty = true;
      (this.satEls || []).forEach((arr, q) => {
        const live = q === this.satFor ? this.satAmt : 0;
        if (live < 0.01) { arr.forEach((el) => { el.style.opacity = '0'; el.style.pointerEvents = 'none'; }); return; }
        const i = this.hubIdx[q], X = SX[i], Y = SY[i], col = this.hubDefs[q].color;
        let dx = X - cx, dy = Y - cy; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        if (dy < -0.3) { dy = -0.3; dx = (dx < 0.15 ? -1 : 1) * Math.sqrt(1 - 0.09); }
        const base = Math.atan2(dy, dx), n = arr.length, reach = 170 + 20 * n;
        const pos = arr.map((el, k) => {
          const an = base + (k - (n - 1) / 2) * 0.7, w = el.offsetWidth || 180, h = el.offsetHeight || 44;
          return { x: X + Math.cos(an) * reach, y: Y + Math.sin(an) * reach * 0.85, w, h };
        });
        const minX = Math.max(16, this.leftLimit || 0);
        const fit = (p) => { p.x = clamp(p.x, minX + p.w / 2, W - 40 - p.w / 2); p.y = clamp(p.y, 100 + p.h / 2, H - 70 - p.h / 2); };
        const obs = this.hubEls.filter((el) => parseFloat(el.style.opacity || '0') > 0.05).map((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; });
        for (let it = 0; it < 8; it++) {
          pos.forEach(fit);
          for (const p of pos) for (const o of obs) {
            const ox2 = (p.w + o.w) / 2 + 10 - Math.abs(p.x - o.x), oy2 = (p.h + o.h) / 2 + 8 - Math.abs(p.y - o.y);
            if (ox2 > 0 && oy2 > 0) { if (oy2 < ox2) p.y += (p.y >= o.y ? 1 : -1) * oy2; else p.x += (p.x >= o.x ? 1 : -1) * ox2; }
          }
          for (let a = 0; a < pos.length; a++) for (let b = a + 1; b < pos.length; b++) {
            const A2 = pos[a], B2 = pos[b], ox2 = (A2.w + B2.w) / 2 + 10 - Math.abs(A2.x - B2.x), oy2 = (A2.h + B2.h) / 2 + 8 - Math.abs(A2.y - B2.y);
            if (ox2 > 0 && oy2 > 0) { const s = A2.y <= B2.y ? 1 : -1; A2.y -= s * oy2 / 2; B2.y += s * oy2 / 2; }
          }
        }
        pos.forEach(fit);
        arr.forEach((el, k) => {
          const tx = X + (pos[k].x - X) * live, ty = Y + (pos[k].y - Y) * live;
          g.globalAlpha = 0.85 * live; g.strokeStyle = col; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo((X + tx) / 2 + dy * 30, (Y + ty) / 2 - dx * 30, tx, ty); g.stroke();
          if (!reducedMotion) {
            const f = ((t * 0.0008 + k * 0.33) % 1), mx2 = (X + tx) / 2 + dy * 30, my2 = (Y + ty) / 2 - dx * 30;
            const bx = (1 - f) * (1 - f) * X + 2 * (1 - f) * f * mx2 + f * f * tx, by = (1 - f) * (1 - f) * Y + 2 * (1 - f) * f * my2 + f * f * ty;
            g.globalAlpha = live; g.drawImage(this.sprite, bx - 8, by - 8, 16, 16);
          }
          g.globalAlpha = 1;
          el.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) translate(-50%,-50%) scale(' + (0.85 + 0.15 * live).toFixed(3) + ')';
          el.style.opacity = live.toFixed(3);
          el.style.pointerEvents = live > 0.6 ? 'auto' : 'none';
        });
        this.dirty = true;
      });
      this.heroVisible = heroW;
    }
  }
  window.JZNetwork = Network;
})();
