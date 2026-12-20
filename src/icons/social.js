// Social: networks & platforms as simplified, soft re-drawings of each well-known motif.
// Every path is built here from grid geometry (no logo files or icon sets).
(function () {
  const f = (v) => +v.toFixed(2);
  const rad = (d) => (d * Math.PI) / 180;
  // Polyline/polygon whose corners are true arcs: pts = [[x, y, r], ...] (r ignored on open ends).
  const soft = (pts, closed = true) => {
    const n = pts.length;
    let d = closed ? "" : `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
      const [vx, vy, r = 0] = pts[i], [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - vx, py - vy), l2 = Math.hypot(nx - vx, ny - vy);
      const u1 = [(px - vx) / l1, (py - vy) / l1], u2 = [(nx - vx) / l2, (ny - vy) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      if (!r) { d += `${d ? "L" : "M"}${f(vx)} ${f(vy)}`; continue; }
      const t = Math.min(r / Math.tan(half), l1 / 2, l2 / 2), rho = t * Math.tan(half);
      const sweep = -u1[0] * u2[1] + u1[1] * u2[0] > 0 ? 1 : 0;
      d += `${d ? "L" : "M"}${f(vx + u1[0] * t)} ${f(vy + u1[1] * t)}A${f(rho)} ${f(rho)} 0 0 ${sweep} ${f(vx + u2[0] * t)} ${f(vy + u2[1] * t)}`;
    }
    return closed ? d + "Z" : d + `L${f(pts[n - 1][0])} ${f(pts[n - 1][1])}`;
  };
  const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}Z`;
  const pt = (cx, cy, r, deg) => [f(cx + r * Math.cos(rad(deg))), f(cy + r * Math.sin(rad(deg)))];
  // Smooth curve through points (Catmull-Rom → cubic Béziers). Open curves keep their end tangents.
  const smooth = (pts, closed = false) => {
    const n = pts.length, P = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, c, e] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }
    return closed ? d + "Z" : d;
  };
  // Left half drawn top → bottom, mirrored across x = 12 back up: one symmetric closed silhouette.
  const mirrored = (half) => smooth([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [24 - x, y])], true);
  // Symmetric silhouette: cubic segments [c1x, c1y, c2x, c2y, x, y] down the left half from top centre
  // (12, top) to bottom centre, mirrored back up the right half.
  const sym = (top, segs) => {
    const m = (x) => f(24 - x);
    let d = `M12 ${top}` + segs.map((g) => "C" + g.join(" ")).join("");
    const pts = [[12, top], ...segs.map((g) => [g[4], g[5]])];
    for (let i = segs.length - 1; i >= 0; i--) {
      const [a, b, c, e] = segs[i];
      d += `C${m(c)} ${e} ${m(a)} ${b} ${m(pts[i][0])} ${pts[i][1]}`;
    }
    return d + "Z";
  };
  // snapchat: big round head, little arms out to the sides, skirt flaring to a wavy hem
  const GHOST = sym(3, [
    [8.6, 3, 6.9, 5.4, 6.9, 8.5],
    [6.9, 9.1, 6.4, 9.35, 5.5, 9.5],
    [4.6, 9.65, 4, 9.9, 4.1, 10.55],
    [4.2, 11.2, 5.4, 11.2, 6.2, 11.6],
    [7, 12, 6.6, 13.75, 5.25, 15.1],
    [4.4, 15.9, 3, 16.1, 3, 16.9],
    [3, 17.7, 4.6, 17.75, 6.3, 18],
    [7.6, 18.2, 8.1, 19.2, 9.4, 19.6],
    [10.4, 19.9, 11.2, 19.6, 12, 20],
  ]);
  const BADGE = rr(3.5, 3.5, 17, 17, 4);

  // whatsapp: round bubble whose tail is a soft nub at the lower left
  const WA = (() => {
    const c = [12.5, 11.5], R = 8.5, a = pt(...c, R, 112), b = pt(...c, R, 158);
    return `M${a.join(" ")}A${R} ${R} 0 1 0 ${b.join(" ")}` + soft([b, [3.5, 20.5, 1.25], a], false).replace(/^M[^L]+/, "") + "Z";
  })();

  Icons.define("social", {
    facebook: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9.15, weight: .82 }],
        ["d", "path", { d: "M10.25 21.9v-7.4H8.1q-.65 0-.65-.65v-1.8q0-.65.65-.65h2.15V10q0-4.5 4.5-4.5 2 0 2 .75V8q0 .6-.6.6h-1q-1.65 0-1.65 1.65v1.15h2.55q.8 0 .65.75l-.4 1.8q-.1.55-.75.55H13.5v7.4Z", anim: "typeset", origin: "12 22" }],
      ],
    },
    instagram: {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 17, 17, 5) }],
        ["c", "circle", { cx: 12, cy: 12, r: 3.75, anim: "pop", s: 1.18 }],
        ["d", "circle", { cx: 16.5, cy: 7.5, r: 1.15, anim: "pulse", delay: 0.12 }],
      ],
    },
    "x-twitter": {
      els: [
        ["l", "path", { d: "M19.25 4.25 4.75 19.75", anim: "draw" }],
        ["k", "path", { d: soft([[4.25, 4, 2], [8.75, 4, 1], [19.75, 20, 2], [15.25, 20, 1]]) }],
      ],
    },
    threads: {
      els: [
        ["l", "path", { d: "M19.5 8.25C18.6 4.65 15.9 3 12 3 6.75 3 4 6.25 4 12s2.75 9 8 9c4.25 0 7.5-2 7.5-5.5 0-3.25-3.5-4.75-7-4.5C7 11.4 7.25 16.5 11.5 16.5c3 0 4-2.5 3.75-6Q15 7 12 7q-2 0-3 1.5", weight: 0.99, anim: "draw" }],
      ],
    },
    tiktok: {
      anim: "wiggle", deg: 12, origin: "10 16",
      els: [
        ["s", "path", { d: "M12 3h3a5 5 0 0 0 5 5v3q-3 0-5-1.75v6.25A5.5 5.5 0 1 1 10 10v3a2.5 2.5 0 1 0 2 2.5Z", weight: 0.55 }],
      ],
    },
    youtube: {
      els: [
        ["s", "path", { d: "M3 8.75Q3.25 6 6 5.75q6-.75 12 0 2.75.25 3 3 .5 3.25 0 6.5-.25 2.75-3 3-6 .75-12 0-2.75-.25-3-3-.5-3.25 0-6.5Z", weight: 0.85 }],
        ["d", "path", { d: "M9.75 9.25q0-.75.75-.35l5 2.7q.75.4 0 .8l-5 2.7q-.75.4-.75-.35Z", anim: "glide", x: 1.6 }],
      ],
    },
    linkedin: {
      els: [
        ["s", "path", { d: BADGE }],
        ["d", "circle", { cx: 7.75, cy: 7.5, r: 1.25, anim: "typing", delay: .12 }],
        ["c", "path", { d: "M7.75 11V16.75", anim: "draw" }],
        ["c", "path", { d: "M11.75 16.75V11M11.75 13.5a2.5 2.5 0 0 1 5 0V16.75", anim: "draw", delay: .18 }],
      ],
    },
    snapchat: {
      anim: "float",
      y: -1.75,
      els: [["s", "path", { d: GHOST }]],
    },
    reddit: {
      anim: "sheen",
      els: [
        ["s", "path", { d: "M3 12a9 9 0 1 1 9 9H4q-1.5 0-.75-1.25l1.5-2.5Q3 15 3 12Z", weight: 0.82 }],
        ["c", "path", { d: "M12 10Q12 6.85 14.75 6.85", weight: 0.72 }],
        ["d", "circle", { cx: 15, cy: 6.85, r: 1.35 }],
        ["d", "path", { d: "M7.75 10.5C5 9.5 4.5 13.25 6.25 14q.75 4 5.75 4t5.75-4c1.75-.75 1.25-4.5-1.5-3.5Q12 8 7.75 10.5Z" }],
        ["s", "ellipse", { cx: 9.65, cy: 13, rx: 1.05, ry: 1.15, fill: "#000", "stroke-width": 0 }],
        ["s", "ellipse", { cx: 14.35, cy: 13, rx: 1.05, ry: 1.15, fill: "#000", "stroke-width": 0 }],
        ["s", "path", { d: "M10.25 15q1.75-.45 3.5 0-.25 1.5-1.75 1.5T10.25 15Z", fill: "#000", "stroke-width": 0 }],
      ],
    },
    pinterest: {
      // swings from its pin at the top
      anim: "swing",
      deg: 12,
      origin: "12 3",
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: `M${pt(12.75, 10.25, 4.25, 160).join(" ")}A4.25 4.25 0 1 1 ${pt(12.75, 10.25, 4.25, 112).join(" ")}M12 8.25 9.5 21` }],
      ],
    },
    whatsapp: {
      els: [
        ["s", "path", { d: WA }],
        ["c", "path", { d: "M10.5 7.75 9 8.5C8.75 11.75 12.25 15.25 15.5 15l.75-1.5", anim: "wiggle", deg: 12, origin: "12.5 11.5" }],
      ],
    },
    telegram: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9.25, weight: 0.83 }],
        ["d", "path", { d: "M5.75 12.5 17 7.75q1.25-.5 1 .9l-1.75 8q-.25 1.25-1.25.5l-4.25-3.1 4.5-4-6.1 3.85-3.4-.75q-.95-.25 0-.65Z", anim: "glide", x: 1.25, y: -.85 }],
      ],
    },
    discord: {
      els: [
        ["s", "path", { d: mirrored([[12, 6.5], [7.25, 5.25], [4.5, 7.5], [3, 12.5], [3.25, 16.25], [6, 18.5], [8, 17.25], [12, 17.75]]) }],
        ["d", "ellipse", { cx: 9, cy: 12.5, rx: 1.5, ry: 1.75, anim: "blink", delay: 0.1 }],
        ["d", "ellipse", { cx: 15, cy: 12.5, rx: 1.5, ry: 1.75, anim: "blink", delay: 0.1 }],
      ],
    },
    twitch: {
      els: [
        ["s", "path", { d: soft([[4, 7, 1.5], [7.5, 3.5, 1.5], [20, 3.5, 2], [20, 13.5, 1.25], [16, 17.5, 1.25], [12.5, 17.5, 0.75], [9, 20.75, 1.75], [9, 17.5, 0.75], [4, 17.5, 1.5]]) }],
        ["c", "path", { d: "M11.25 8v4.5", anim: "pulse" }],
        ["c", "path", { d: "M15.75 8v4.5", anim: "pulse", delay: 0.14 }],
      ],
    },
    spotify: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M8 16.5Q12 14.75 15.75 17", anim: "pulse" }],
        ["c", "path", { d: "M7.25 13Q12 10.75 16.75 13.5", anim: "pulse", delay: 0.1 }],
        ["c", "path", { d: "M6.5 9.25Q12 6.75 17.5 9.75", anim: "pulse", delay: 0.2 }],
      ],
    },
    netflix: {
      anim: "sheen",
      els: [
        // The diagonal ribbon meets two slightly flared feet on a curved baseline.
        ["s", "path", { d: "M6.75 20.75V3.25h3.05l4.55 12V3.25h2.9v17.5l-3.05-.4L9.65 8.5v11.85Z", weight: 0.64 }],
        ["g", "path", { d: "M6.25 2.5l5.5 14.32M12.35 7.3l5.4 14.25", weight: .38 }],
      ],
    },
    bluesky: {
      anim: "lift", y: -1.6,
      els: [
        ["s", "path", { d: "M12 11C9.5 6.5 3 1 3 5.75 3 11 3 12.5 7.5 13 4 13.75 4 16.25 7.25 19 10 21.25 11.25 17 12 14.5 12.75 17 14 21.25 16.75 19 20 16.25 20 13.75 16.5 13 21 12.5 21 11 21 5.75 21 1 14.5 6.5 12 11Z", weight: 0.74, anim: "fold", origin: "12 12" }],
      ],
    },
    mastodon: {
      els: [
        ["s", "path", { d: "M3.75 9C3.75 4.25 6.75 3 12 3s8.25 1.25 8.25 6v3c0 4-4.25 5.25-12 4.5q.5 3.5 7.25 2.25v2c-8.5 2.25-11.75-1.5-11.75-8Z", weight: 0.73 }],
        ["c", "path", { d: "M7.25 13V9.5a2.375 2.375 0 0 1 4.75 0v2.25-2.25a2.375 2.375 0 0 1 4.75 0V13", anim: "trace" }],
      ],
    },
    medium: {
      els: [
        ["s", "path", { d: BADGE, weight: 0.91 }],
        ["c", "path", { d: "M7.25 16.5v-9l4.75 9 4.75-9v9", weight: 0.91, anim: "draw" }],
        ["c", "path", { d: "M6.25 7.5h2M15.75 7.5h2M6.25 16.5h2M15.75 16.5h2", weight: 0.57 }],
      ],
    },
    dribbble: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M3.75 10.25C8.5 11 14 9 17.25 5M8.25 3.75C12 8 15.5 14 15.5 20.25M5.25 17.25C9 13.5 15 12.25 20.75 13.25", anim: "turn", deg: 360, origin: "12 12" }],
      ],
    },
  }, { strokeScale: .82 }); // Preserve narrow spaces in the original marks.
})();
