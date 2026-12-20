// Original constructions on the 24-unit grid. Narrow counters and wordmarks use
// lighter proportional strokes to keep the negative space open at UI sizes.
(function () {
  const f = (v) => +v.toFixed(2);
  const rad = (d) => (d * Math.PI) / 180;
  // Polygon whose corners are true arcs: pts = [[x, y, r], ...].
  const soft = (pts) => {
    const n = pts.length;
    let d = "";
    for (let i = 0; i < n; i++) {
      const [vx, vy, r = 0] = pts[i], [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - vx, py - vy), l2 = Math.hypot(nx - vx, ny - vy);
      const u1 = [(px - vx) / l1, (py - vy) / l1], u2 = [(nx - vx) / l2, (ny - vy) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      if (!r) { d += `${d ? "L" : "M"}${f(vx)} ${f(vy)}`; continue; }
      const t = Math.min(r / Math.tan(half), l1 / 2, l2 / 2), rho = t * Math.tan(half);
      const sweep = -u1[0] * u2[1] + u1[1] * u2[0] > 0 ? 1 : 0;
      d += `${d ? "L" : "M"}${f(vx + u1[0] * t)} ${f(vy + u1[1] * t)}A${f(rho)} ${f(rho)} 0 0 ${sweep} ${f(vx + u2[0] * t)} ${f(vy + u2[1] * t)}`;
    }
    return d + "Z";
  };
  // Move every edge of a clockwise polygon inward by d (negative d grows it); radii ride along.
  const inset = (pts, d) => pts.map((p, i) => {
    const n = pts.length, a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const nrm = (p0, p1) => { const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); return [-(p1[1] - p0[1]) / l, (p1[0] - p0[0]) / l]; };
    const n1 = nrm(a, p), n2 = nrm(p, b), k = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k, p[2]];
  });
  const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}Z`;
  const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const IN = 0.9; // inset: real edge → path centreline

  // ---- pen: a closed outline through vertices joined by lines, circular arcs or cubics ----
  // Items: [x, y, r?] = line to (x, y); {to: [x, y], a: [cx, cy], s: 0|1, r?} = arc about (cx, cy), s = 1 clockwise;
  // {to, c: [x1, y1, x2, y2], r?} = cubic. The first item's join type also closes the shape. r = fillet radius at that vertex.
  const pen = (items) => {
    const V = items.map((it) => (Array.isArray(it) ? { to: [it[0], it[1]], r: it[2] || 0 } : { r: 0, ...it }));
    const n = V.length;
    const segs = V.map((v, i) => {
      const P0 = V[(i + n - 1) % n].to, P1 = v.to;
      if (v.a) {
        const [cx, cy] = v.a, R = Math.hypot(P0[0] - cx, P0[1] - cy), a0 = Math.atan2(P0[1] - cy, P0[0] - cx), a1 = Math.atan2(P1[1] - cy, P1[0] - cx);
        const k = v.s ? 1 : -1, span = (((k * (a1 - a0)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        const ang = (t) => a0 + k * span * t;
        return { len: R * span, at: (t) => [cx + R * Math.cos(ang(t)), cy + R * Math.sin(ang(t))], tan: (t) => [-k * Math.sin(ang(t)), k * Math.cos(ang(t))],
          svg: (t0, t1, q) => `A${f(R)} ${f(R)} 0 ${span * (t1 - t0) > Math.PI ? 1 : 0} ${v.s ? 1 : 0} ${q.map(f).join(" ")}` };
      }
      if (v.c) {
        const B = [P0, [v.c[0], v.c[1]], [v.c[2], v.c[3]], P1];
        const at = (t) => [0, 1].map((j) => (1 - t) ** 3 * B[0][j] + 3 * (1 - t) ** 2 * t * B[1][j] + 3 * (1 - t) * t * t * B[2][j] + t ** 3 * B[3][j]);
        const tan = (t) => { const d = [0, 1].map((j) => 3 * (1 - t) ** 2 * (B[1][j] - B[0][j]) + 6 * (1 - t) * t * (B[2][j] - B[1][j]) + 3 * t * t * (B[3][j] - B[2][j])); const l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l]; };
        let len = 0; for (let i = 1; i <= 24; i++) len += Math.hypot(at(i / 24)[0] - at((i - 1) / 24)[0], at(i / 24)[1] - at((i - 1) / 24)[1]);
        // sub-curve [t0, t1]: end handles scaled along the tangents
        const d = (t) => [0, 1].map((j) => 3 * (1 - t) ** 2 * (B[1][j] - B[0][j]) + 6 * (1 - t) * t * (B[2][j] - B[1][j]) + 3 * t * t * (B[3][j] - B[2][j]));
        return { len, at, tan, svg: (t0, t1, q) => { const p0 = at(t0), k = (t1 - t0) / 3, d0 = d(t0), d1 = d(t1);
          return `C${f(p0[0] + d0[0] * k)} ${f(p0[1] + d0[1] * k)} ${f(q[0] - d1[0] * k)} ${f(q[1] - d1[1] * k)} ${q.map(f).join(" ")}`; } };
      }
      const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) || 1e-9, u = [(P1[0] - P0[0]) / L, (P1[1] - P0[1]) / L];
      return { len: L, at: (t) => [P0[0] + u[0] * L * t, P0[1] + u[1] * L * t], tan: () => u, svg: (t0, t1, q) => `L${q.map(f).join(" ")}` };
    });
    const t0 = Array(n).fill(0), t1 = Array(n).fill(1), fil = [];
    V.forEach((v, i) => {
      const A = segs[i], B = segs[(i + 1) % n];
      if (!v.r) return;
      const di = A.tan(1), dout = B.tan(0), phi = Math.acos(Math.max(-1, Math.min(1, di[0] * dout[0] + di[1] * dout[1])));
      const t = Math.min(v.r * Math.tan(phi / 2), 0.45 * A.len, 0.45 * B.len);
      t1[i] = 1 - t / A.len; t0[(i + 1) % n] = t / B.len; fil[i] = true;
    });
    let d = "";
    for (let k = 1; k <= n; k++) {
      const i = k % n, S = segs[i], q = S.at(t1[i]);
      if (!d) d = `M${S.at(t0[i]).map(f).join(" ")}`;
      d += S.svg(t0[i], t1[i], q);
      if (fil[i]) {
        const N = segs[(i + 1) % n], p = N.at(t0[(i + 1) % n]), a = S.tan(t1[i]), b = N.tan(t0[(i + 1) % n]);
        const den = a[0] * b[1] - a[1] * b[0], s = den ? ((p[0] - q[0]) * b[1] - (p[1] - q[1]) * b[0]) / den : 0;
        const c = den ? [q[0] + a[0] * s, q[1] + a[1] * s] : V[i].to;
        d += `Q${c.map(f).join(" ")} ${p.map(f).join(" ")}`;
      }
    }
    return d + "Z";
  };
  // amazon: double-storey "a" (arch, stem with a foot flick, round bowl and counter) over the smile arrow
  const AMAZON_A = pen([
    [8.8, 6.25, 0.3],
    { to: [15.3, 7.4], a: [11.95, 7.4], s: 1 },
    [15.3, 13.1],
    [16.1, 13.7, 0.4],
    [15.15, 14.6, 0.4],
    [14.5, 13.95],
    [14.5, 13.25],
    { to: [14.5, 9.05], a: [12.15, 11.15], s: 1 },
    [14.5, 7.4],
    { to: [9.55, 6.53], a: [11.95, 7.4], s: 0, r: 0.3 },
  ]) + circle(12.15, 11.15, 2.6);
  const SMILE_END = [20.25, 16.5];
  const SMILE = `M3.5 16.5Q12.5 22.25 ${SMILE_END.join(" ")}`;
  const SMILE_HEAD = "M17.28 16.08L20.25 16.5L19.83 19.47";

  // meta: the leaning infinity; loops lean in at the top, out at the bottom (its band is our stroke weight)
  const META = "M12 11.25C13.3 9.3 14.2 7 15.6 7C17.6 7 20.05 10 20.05 13.75C20.05 15.8 19.1 17.05 17.75 17.05C16.2 17.05 14.75 15.4 12 11.25" +
    "C10.7 9.3 9.8 7 8.4 7C6.4 7 3.95 10 3.95 13.75C3.95 15.8 4.9 17.05 6.25 17.05C7.8 17.05 9.25 15.4 12 11.25Z";

  // slack: four pills, each with its dot, 90° rotational symmetry
  const PILL = rr(3.9, 8.65, 6.7, 1.95, 0.975);
  const DOT = pen([[8.65, 3.9, 0.85], [10.6, 3.9, 0.85], [10.6, 5.85, 0.15], [8.65, 5.85, 0.85]]);

  // anthropic: flat-topped A with its triangular counter, and the backslash slab
  const ANTHRO_A = soft(inset([[3, 18.25, 0.6], [8, 5.7, 0.5], [10.6, 5.7, 0.5], [15.8, 18.25, 0.6], [13, 18.25, 0.3], [11.97, 15.65, 0.2], [6.83, 15.65, 0.2], [5.8, 18.25, 0.3]], IN)) +
    soft(inset([[9.4, 9.2, 0.2], [11.05, 13.35, 0.2], [7.75, 13.35, 0.2]], -IN));
  const ANTHRO_SLASH = soft(inset([[12.25, 5.7, 0.6], [15, 5.7, 0.3], [21, 18.25, 0.6], [18.25, 18.25, 0.3]], IN));

  // chrome: three tangents off the inner ring, 120° apart
  const CHROME = [0, 120, 240].map((a) => {
    const c = Math.cos(rad(a)), s = Math.sin(rad(a)), R = (x, y) => [f(12 + (x - 12) * c - (y - 12) * s), f(12 + (x - 12) * s + (y - 12) * c)];
    return `M${R(12, 8).join(" ")}L${R(12 + Math.sqrt(81 - 16), 8).join(" ")}`;
  }).join("");

  // Safari has 32 divisions, with two covered by the compass needle.
  const ticks = Array.from({ length: 32 }, (_, i) => {
    if (i === 4 || i === 20) return "";
    const a = rad(i * 11.25);
    const point = r => `${f(12 + r * Math.cos(a))} ${f(12 + r * Math.sin(a))}`;
    return `M${point(7.85)}L${point(i % 2 ? 7.1 : 6.45)}`;
  }).join("");
  const needle = "M6.9 17.8Q5.75 18.55 6.2 17.1L10.3 10.95Q10.55 10.55 10.95 10.3L17.1 6.2Q18.5 5.5 17.8 6.9L13.7 13.05Q13.45 13.45 13.05 13.7Z" +
    "M8.15 15.85l2.4-3.55q.2.9 1.15 1.15Z";

  Icons.define("companies", {
    google: {
      anim: "tilt", deg: -28, origin: "12 12",
      els: [
        ["s", "path", { d: "M18.25 5.5 16 7.75A5.9 5.9 0 1 0 17.7 14H12.75V10.75H21C22 17 17.75 21.25 12 21.25a9.25 9.25 0 1 1 6.25-15.75Z", weight: 0.64 }],
      ],
    },
    "apple-logo": {
      els: [
        ["s", "path", { d: "M12 7.75C9.25 6.5 6 6 4.25 9.5 2.5 13 4.25 18.25 7 20.75 8.75 22.25 10 20.5 12 20.5s3.25 1.75 5-.25q1.65-1.8 2.5-4.25c-3.25-1.5-3.75-5.75-.5-7.75Q16.75 5.5 12 7.75Z", weight: 0.77 }],
        ["s", "path", { d: "M12.3 5.5Q12.5 2.5 15.6 2.25q-.2 2.9-3.3 3.25Z", weight: 0.57, fill: "#fff", anim: "swing", deg: -32, origin: "12.3 5.5" }],
      ],
    },
    microsoft: {
      els: [[3, 3], [13.5, 3], [13.5, 13.5], [3, 13.5]].map(([x, y], i) => ["s", "path", { d: rr(x, y, 7.5, 7.5, 1.25), anim: "pop", s: 1.08, delay: i * 0.08 }]),
    },
    meta: {
      els: [["l", "path", { d: META, anim: "draw" }]],
    },
    amazon: {
      els: [
        ["s", "path", { d: AMAZON_A, "fill-rule": "evenodd" }],
        ["l", "path", { d: SMILE, anim: "draw" }],
        ["l", "path", { d: SMILE_HEAD, anim: "grow", origin: SMILE_END.join(" "), delay: 0.3 }],
      ],
    },
    stripe: {
      els: [
        // The tilted dot of the wordmark’s i, optically centered on its tile.
        ["s", "path", { d: rr(3.25, 3.25, 17.5, 17.5, 4.25) }],
        ["d", "path", { d: "M6.75 9.25q0-.75.75-.9l9-1.95q.75-.15.75.65v7.7q0 .75-.75.9l-9 1.95q-.75.15-.75-.65Z", anim: "hinge", origin: "12 12" }],
      ],
    },
    paypal: {
      els: [
        ["s", "path", { d: "M10 16.25h2c4.75 0 7.25-3.25 7.75-7.25 2.75 4.5-.75 9.5-5.75 9.5h-.75l-.5 3H9.25Z", weight: .54, anim: "glide", x: 1, y: .8 }],
        ["s", "path", { d: "M7 3h6.25c7.5 0 5 11-1.25 11H8.5l-.75 4H4.5Z", weight: 0.75, anim: "glide", x: -.75, y: -.6, delay: 0.08 }],
      ],
    },
    shopify: {
      anim: "swing", origin: "12 4", deg: 12,
      els: [
        ["l", "path", { d: "M8 8c1-6.25 5.5-8 6-2.25M10 7q1.75-7.5 5.25-1.5", weight: 0.6 }],
        ["s", "path", { d: "M6 8l9.5-2.75 1.5 1.5 1.5.25 2 12.75-5.5 1.5-11.25-2Z", weight: 0.66 }],
        ["c", "path", { d: "M15.5 5.25 15 21.25", weight: 0.55 }],
        ["c", "path", { d: "M12 10.25c-3-.9-4.75 1.5-2 3.25s.5 4.5-2.5 3", weight: 0.98 }],
      ],
    },
    figma: {
      els: [
        ["s", "path", { d: "M12 9.25H9.25a2.75 2.75 0 0 1 0-5.5H12Z", anim: "pop", s: 1.14, origin: "12 9.25" }],
        ["s", "path", { d: "M12 3.75h2.75a2.75 2.75 0 0 1 0 5.5H12Z", anim: "pop", s: 1.14, origin: "12 9.25", delay: 0.08 }],
        ["s", "path", { d: "M12 9.25H9.25a2.75 2.75 0 0 0 0 5.5H12Z" }],
        ["s", "circle", { cx: 14.75, cy: 12, r: 2.75, anim: "pop", s: 1.14, origin: "12 9.25", delay: 0.16 }],
        ["s", "path", { d: "M12 14.75V17.5a2.75 2.75 0 1 1-2.75-2.75Z", anim: "pop", s: 1.14, origin: "12 14.75", delay: 0.24 }],
        ["c", "path", { d: "M12 3.75V14.75M7.75 9.25H16.25M7.75 14.75H12" }],
      ],
    },
    notion: {
      els: [
        ["s", "path", { d: "M3.25 4l12.5-.75Q16.5 3.2 17 3.75l3.75 3.5V19q0 1-.95 1L7 21q-.75 0-1.25-.75l-2.5-3.5Z", weight: 0.79 }],
        ["c", "path", { d: "M3.5 4.25 6.75 8l13.75-.75M6.75 8v12.5", weight: 0.74 }],
        ["c", "path", { d: "M10.5 17.5v-6.25l5.75 6v-6.5", weight: 0.88, anim: "draw" }],
        ["c", "path", { d: "M9.75 11.25h1.5M15.25 10.75h2M9.5 17.5h2", weight: 0.53 }],
      ],
    },
    slack: {
      // a quarter turn of the pinwheel
      anim: "turn",
      deg: 90,
      origin: "12 12",
      els: [0, 90, 180, 270].flatMap((a) => [["s", "path", { d: PILL, transform: `rotate(${a} 12 12)` }], ["s", "path", { d: DOT, transform: `rotate(${a} 12 12)` }]]),
    },
    airbnb: {
      els: [
        ["l", "path", { d: "M12 17C9 13.75 8.25 10 12 10s3 3.75 0 7C9.75 19.5 8 21 6.5 21c-3 0-4.25-2.5-3-5.5L8.75 5Q10 2.75 12 2.75T15.25 5l5.25 10.5c1.25 3 0 5.5-3 5.5-1.5 0-3.25-1.5-5.5-4Z", weight: 0.73, anim: "trace" }],
      ],
    },
    uber: {
      els: [
        ["l", "path", { d: "M2.5 9v4.25a2 2 0 0 0 4 0V9v6.25", weight: 0.52, anim: "typeset", origin: "12 15.25" }],
        ["l", "path", { d: "M8.75 9v6.25m0-2a2 2 0 1 1 4 0 2 2 0 1 1-4 0", weight: 0.52, anim: "typeset", origin: "12 15.25", delay: 0.065 }],
        ["l", "path", { d: "M14.5 13h4a2 2 0 1 0-.5 1.6", weight: 0.52, anim: "typeset", origin: "12 15.25", delay: 0.13 }],
        ["l", "path", { d: "M20.25 15.25v-4m0 1.75q0-1.75 1.75-1.75", weight: 0.52, anim: "typeset", origin: "12 15.25", delay: 0.195 }],
      ],
    },
    dropbox: {
      els: [[7, 6.25], [17, 6.25], [7, 12.75], [17, 12.75], [12, 16.65]].map(([x, y], i) => ["s", "path", {
        d: `M${f(x - 4.15)} ${y}l4.15-2.6 4.15 2.6-4.15 2.6Z`,
        weight: .45,
        anim: "hinge", origin: `${x} ${f(y + 2.6)}`, delay: i * .05,
      }]),
    },
    zoom: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9.25, weight: 0.8 }],
        ["d", "path", { d: "M5.75 9.25q0-.75.75-.75H12q1.75 0 1.75 1.75v4.5q0 .75-.75.75H7.5q-1.75 0-1.75-1.75Z", anim: "grow", origin: "13.75 12" }],
        ["d", "path", { d: "M15 11l2.75-2q.75-.5.75.5v5q0 1-.75.5L15 13Z", anim: "fold", origin: "15 12" }],
      ],
    },
    openai: {
      anim: "turn", deg: 60, origin: "12 12",
      els: [
        // Six identical strands. The inside elbow of each sits on the next straight run.
        ...Array.from({ length: 6 }, (_, i) => ["l", "path", {
          d: "M14.9 4.5A4.55 4.55 0 0 0 6.7 7.3V12L12 15.06",
          transform: `rotate(${60 * i} 12 12)`, weight: .73,
        }]),
      ],
    },
    anthropic: {
      els: [
        ["s", "path", { d: ANTHRO_A, "fill-rule": "evenodd", anim: "typeset", origin: "9.4 18.25" }],
        ["s", "path", { d: ANTHRO_SLASH, anim: "typeset", origin: "16.6 18.25", delay: 0.1 }],
      ],
    },
    chrome: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "circle", { cx: 12, cy: 12, r: 4 }],
        ["c", "path", { d: CHROME, anim: "turn", deg: 120, origin: "12 12" }],
      ],
    },
    safari: {
      els: [
        // Keep the 45° positions open for the long needle. The short and long
        // ticks are drawn together to keep the dial light at toolbar sizes.
        ["s", "circle", { cx: 12, cy: 12, r: 9.25, weight: 0.74 }],
        ["c", "path", { d: ticks, weight: .32 }],
        // A single rotating silhouette keeps the hollow tail and hub concentric.
        ["d", "path", { d: needle + circle(12, 12, .72), "fill-rule": "evenodd", anim: "swing", deg: -25, origin: "12 12" }],
      ],
    },
    firefox: {
      anim: "tilt", deg: -22, origin: "12 12",
      els: [
        ["s", "path", { d: "M6 5.5Q5.75 7 6.5 8.25L9 6.5l-.25 2.75L12 11l-1 1.25q-3 .25-3.25 1.5c2 5.25 10.75 3.25 8.5-3Q15 7.5 10.75 7.5L13 6.75Q13.25 4.5 15.5 3C16.75 6 21 7 21 12.5a9 9 0 1 1-15-7Z", weight: 0.68 }],
      ],
    },
    vercel: {
      els: [
        ["s", "path", { d: "M10.75 5a1.45 1.45 0 0 1 2.5 0l7.5 12.5q1 1.75-1 1.75H4.25q-2 0-1-1.75Z", anim: "unfurl", origin: "12 19" }],
      ],
    },
    linear: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M4 7.5l12.5 12.5M3 10.75l10.25 10.25M3 15l6 6", weight: .72, anim: "draw" }],
      ],
    },
    supabase: {
      anim: "tilt", origin: "12 12", deg: 12,
      els: [
        ["s", "path", { d: "M13 4q0-2-1.6-.5l-8 9.25q-1.35 1.75.9 1.75H11V20q0 2 1.6.5l8-9.25q1.35-1.75-.9-1.75H13Z", weight: 0.81 }],
        ["c", "path", { d: "M13 9.5 11 14.5", weight: 0.72, anim: "trace" }],
      ],
    },
    framer: {
      els: [
        ["s", "path", { d: "M6 3.25h12v6h-6Z", weight: 0.78, anim: "hinge", origin: "12 9.25" }],
        ["s", "path", { d: "M6 9.25h6l6 6h-6v6l-6-6Z", weight: 0.78 }],
        ["c", "path", { d: "M6 15.25h6", weight: 0.74, anim: "draw", delay: 0.07 }],
      ],
    },
    asana: {
      // The three centers lie on one equilateral triangle about the pivot.
      anim: "turn", deg: 120, origin: "12 12.5",
      els: [0, 120, 240].map(angle => ["s", "circle", {
        cx: 12, cy: 6.25, r: 3.5, transform: `rotate(${angle} 12 12.5)`,
        weight: .82,
      }]),
    },
    trello: {
      els: [
        ["s", "path", { d: rr(3.25, 3.25, 17.5, 17.5, 3.5) }],
        ["d", "path", { d: rr(6.25, 6.5, 4.75, 11, 1.25), anim: "typeset", origin: "8.5 6.5" }],
        ["d", "path", { d: rr(13, 6.5, 4.75, 7, 1.25), anim: "typeset", origin: "15.5 6.5", delay: 0.13 }],
      ],
    },
    bitbucket: {
      els: [
        ["s", "path", { d: "M4.25 4.5h15.5q1.75 0 1.5 1.75L19 18.5q-.25 1.5-1.75 1.5H6.75Q5.25 20 5 18.5L2.75 6.25Q2.5 4.5 4.25 4.5Z", weight: 0.8 }],
        ["c", "path", { d: "M9 9.75h6L14.25 15h-4.5Z", weight: 0.83, anim: "enter", y: -4 }],
      ],
    },
    git: {
      els: [
        ["s", "path", { d: "M10.5 3.25q1.5-1.5 3 0l7.25 7.25q1.5 1.5 0 3l-7.25 7.25q-1.5 1.5-3 0L3.25 13.5q-1.5-1.5 0-3Z", weight: 0.84 }],
        ["c", "path", { d: "M8 5.75 15.75 13M11 8.75v7", weight: 0.8, anim: "draw" }],
        ["d", "circle", { cx: 11, cy: 8.75, r: 1.6, anim: "typing" }],
        ["d", "circle", { cx: 15.75, cy: 13, r: 1.6, anim: "typing", delay: 0.09 }],
        ["d", "circle", { cx: 11, cy: 15.75, r: 1.6, anim: "typing", delay: 0.18 }],
      ],
    },
    vscode: {
      anim: "unfurl", origin: "17 12",
      els: [
        ["s", "path", { d: "M16.75 3.25 21 5v14l-4.25 1.75L8 14l-3.25 2.5L3 15l3.25-3L3 9l1.75-1.5L8 10Z", weight: 0.67 }],
        ["d", "path", { d: "M10.5 12 16.5 8v8Z", anim: "fold", origin: "16.5 12" }],
      ],
    },
    soundcloud: {
      els: [
        ["l", "path", { d: "M3 12v4", weight: 0.77, anim: "meter", origin: "3 16" }],
        ["l", "path", { d: "M6 10v6", weight: 0.77, anim: "meter", origin: "6 16", delay: 0.09 }],
        ["l", "path", { d: "M9 8v8", weight: 0.77, anim: "meter", origin: "9 16", delay: 0.18 }],
        ["s", "path", { d: "M12.25 8q0-1.25 1.5-1.25c3.25 0 4.5 2.5 4.5 4a3.25 3.25 0 0 1 0 6.5H13.5q-1.25 0-1.25-1.25Z", weight: 0.74 }],
      ],
    },
    vimeo: {
      anim: "unfurl", origin: "11 19",
      els: [
        ["s", "path", { d: "M3 9.5C5 7 7.5 5 9 5c2.75 0 2.5 7.5 4 9q.75.75 2.75-3c1-2.25.5-3-2.25-2 1.75-5 7.75-6.5 7.75-1.75C21.25 11 14 20 11 20c-2.75 0-3.5-10.75-5.25-10.75L4 10.5Z", weight: 0.67 }],
      ],
    },
    adobe: {
      els: [
        ["s", "path", { d: "M3.25 4.25h6.5l-6.5 15Z", weight: 0.78, anim: "hinge", origin: "3 4" }],
        ["s", "path", { d: "M20.75 4.25h-6.5l6.5 15Z", weight: 0.78, anim: "hinge", origin: "21 4", delay: 0.06 }],
        ["s", "path", { d: "M12 11.25 15.25 19.75H13L12 17H9.5Z", weight: 0.68, anim: "enter", y: 2, delay: 0.13 }],
      ],
    },
    "premiere-pro": {
      els: [
        ["s", "path", { d: rr(3, 3.5, 18, 17, 3.5) }],
        ["c", "path", { d: "M7.5 16.25v-8.5h2.25a2.5 2.5 0 0 1 0 5H7.5", weight: 0.91, anim: "draw" }],
        ["c", "path", { d: "M15 16.25v-5.5m0 2q.75-2.25 2.75-2.25", weight: 0.91, anim: "draw", delay: 0.14 }],
      ],
    },
    "after-effects": {
      els: [
        ["s", "path", { d: rr(3, 3.5, 18, 17, 3.5) }],
        ["c", "path", { d: "M6.25 16 9 7.75 11.75 16M7.25 13.5h3.5", weight: 0.8, anim: "draw" }],
        ["c", "path", { d: "M14 13h4q0-2.75-2-2.75c-3.25 0-3.25 7.75 1.75 5.25", weight: 0.77, anim: "draw", delay: 0.14 }],
      ],
    },
    behance: {
      els: [
        ["s", "path", { d: "M3 6.5h4.75c4.25 0 4.25 5 .5 5 4.5 0 4.5 6 .25 6H3Z", weight: 0.75 }],
        ["d", "path", { d: "M5.25 8.25H7.5a1.15 1.15 0 0 1 0 2.3H5.25ZM5.25 12.5H8a1.5 1.5 0 0 1 0 3H5.25Z" }],
        ["l", "path", { d: "M14 13.5h7a3.5 4 0 1 0-.75 2.5", anim: "trace" }],
        ["l", "path", { d: "M15.5 6.5h4", weight: 0.8, anim: "draw", delay: 0.08 }],
      ],
    },
    kick: {
      anim: "press", origin: "12 20",
      els: [
        ["s", "path", { d: "M4 4h5.5v5h2V6.5H14V4h6v5h-2.75v1.75H15v2.5h2.25V15H20v5h-6v-2.5h-2.5V15h-2v5H4Z", weight: 0.7 }],
      ],
    },
  }, { strokeScale: .82 }); // Preserve narrow spaces in the original marks.
})();
