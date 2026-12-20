// Devices: audio, broadcast, hardware. All paths drawn from grid geometry.
// Screens/boxes follow media.js (monitor 18×13 r3, smartphone 12×18 r3.5, headphones band r7.5).
(function () {
  const f = (v) => +v.toFixed(2);
  const rad = (a) => (a * Math.PI) / 180;
  // Polyline/polygon whose corners are true arcs of radius r (shrunk only if an edge is too short).
  const soft = (pts, r, closed = true) => {
    const n = pts.length;
    let d = closed ? "" : `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
      const [vx, vy] = pts[i], [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - vx, py - vy), l2 = Math.hypot(nx - vx, ny - vy);
      const u1 = [(px - vx) / l1, (py - vy) / l1], u2 = [(nx - vx) / l2, (ny - vy) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      const t = Math.min(r / Math.tan(half), l1 / 2, l2 / 2), rho = t * Math.tan(half);
      const sweep = -u1[0] * u2[1] + u1[1] * u2[0] > 0 ? 1 : 0;
      d += `${d ? "L" : "M"}${f(vx + u1[0] * t)} ${f(vy + u1[1] * t)}A${f(rho)} ${f(rho)} 0 0 ${sweep} ${f(vx + u2[0] * t)} ${f(vy + u2[1] * t)}`;
    }
    return closed ? d + "Z" : d + `L${pts[n - 1][0]} ${pts[n - 1][1]}`;
  };
  // Rounded rect as a path (x/y attrs are reserved for motion params).
  const rr = Icons.roundRect;
  // Clockwise arc around (cx, cy) from angle a0 to a1, degrees measured clockwise from 12 o'clock.
  const pt = (cx, cy, r, a) => `${f(cx + r * Math.sin(rad(a)))} ${f(cy - r * Math.cos(rad(a)))}`;
  const arc = (cx, cy, r, a0, a1) => `M${pt(cx, cy, r, a0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(cx, cy, r, a1)}`;

  // Satellite dish: a bowl (chord on top, arc below) with its two rim corners filleted, in local coords
  // around the chord centre, then rotated to face up-right.
  const bowl = (R, p) => {
    const xc = Math.sqrt((R - p) ** 2 - p * p), k = R / (R - p);
    return `M${f(-xc)} 0H${f(xc)}A${p} ${p} 0 0 1 ${f(xc * k)} ${f(p * k)}A${R} ${R} 0 0 1 ${f(-xc * k)} ${f(p * k)}A${p} ${p} 0 0 1 ${f(-xc)} 0Z`;
  };
  const DISH = { transform: "translate(12.5 10.5) rotate(45)", anim: "wiggle", deg: 10, origin: "8.25 15.25" };

  // Drum: shell (open top) and a head drawn in front of it.
  const DRUM = { anim: "squash", origin: "12 20.75", delay: 0.4 };
  const STICK = { anim: "tilt", deg: 30, origin: "20 3.5" };

  const MONITOR = rr(3, 3.5, 18, 13, 3.75);
  const STAND = "M12 16.5v4M8 20.5h8";
  const BAND = "M4.5 12.5V11a7.5 7.5 0 0 1 15 0v1.5";
  const BOT_ANT = { anim: "swing", deg: 16, origin: "12 8" };
  const JOY = { anim: "tilt", deg: 32, origin: "10.5 13.75" };
  const DISC_SHINE = { anim: "spin", deg: 180, origin: "12 12" };
  Icons.define("devices", {
    radio: {
      els: [
        ["l", "path", { d: "M6.5 7.5L17 3", anim: "swing", deg: -12, origin: "6.5 7.5" }],
        ["s", "path", { d: rr(3, 7.5, 18, 13, 4.25) }],
        ["c", "circle", { cx: 8.75, cy: 14, r: 2.75, anim: "heartbeat", s: 1.2, delay: 0.1 }],
        ["d", "circle", { cx: 16, cy: 11.5, r: 1.25 }],
        ["c", "path", { d: "M14.5 16.5h3" }],
      ],
    },
    podcast: {
      els: [
        ["s", "circle", { cx: 12, cy: 12.5, r: 1.25, anim: "heartbeat", s: 1.3 }],
        ["l", "path", { d: arc(12, 12.5, 5.25, -125, 125), anim: "pulse", delay: 0.08 }],
        ["l", "path", { d: arc(12, 12.5, 9.5, -120, 120), anim: "pulse", delay: 0.18 }],
        ["s", "path", { d: rr(10.75, 16.75, 2.5, 4, 1.25) }],
      ],
    },
    rss: {
      els: [
        ["s", "circle", { cx: 5.5, cy: 18.5, r: 1, anim: "heartbeat", s: 1.3 }],
        ["l", "path", { d: "M4 11.5a8.5 8.5 0 0 1 8.5 8.5", anim: "pulse", delay: 0.1 }],
        ["l", "path", { d: "M4 4.5A15.5 15.5 0 0 1 19.5 20", anim: "pulse", delay: 0.2 }],
      ],
    },
    tv: {
      els: [
        ["l", "path", { d: "M12 7.5L8 3.5", anim: "wiggle", deg: 14, origin: "12 7.5" }],
        ["l", "path", { d: "M12 7.5l4-4", anim: "wiggle", deg: -14, origin: "12 7.5", delay: 0.1 }],
        ["s", "path", { d: rr(3, 7.5, 18, 13, 4.25) }],
      ],
    },
    voicemail: {
      els: [
        ["l", "circle", { cx: 6.5, cy: 12, r: 3.5, anim: "squash", origin: "6.5 15.5" }],
        ["l", "circle", { cx: 17.5, cy: 12, r: 3.5, anim: "squash", origin: "17.5 15.5", delay: 0.12 }],
        ["l", "path", { d: "M6.5 15.5h11" }],
      ],
    },
    headset: {
      els: [
        ["l", "path", { d: BAND }],
        ["s", "path", { d: rr(3, 11.5, 5, 7, 2.5) }],
        ["s", "path", { d: rr(16, 11.5, 5, 7, 2.5) }],
        ["l", "path", { d: "M18.5 18.5a2 2 0 0 1-2 2h-3" }],
        ["s", "circle", { cx: 12.75, cy: 20.5, r: 0.75, anim: "heartbeat", s: 1.6 }],
      ],
    },
    bot: {
      els: [
        ["l", "path", { d: "M12 8V5.5", ...BOT_ANT }],
        ["s", "circle", { cx: 12, cy: 4.25, r: 1, ...BOT_ANT }],
        ["s", "path", { d: "M5 12h-.5A1.5 1.5 0 0 0 3 13.5v1A1.5 1.5 0 0 0 4.5 16H5M19 12h.5a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1-1.5 1.5H19" }],
        ["s", "path", { d: rr(5, 8, 14, 12.5, 5) }],
        ["d", "circle", { cx: 9.5, cy: 13.25, r: 1.4, anim: "blink", delay: 0.2 }],
        ["d", "circle", { cx: 14.5, cy: 13.25, r: 1.4, anim: "blink", delay: 0.2 }],
        ["c", "path", { d: "M10.5 17h3" }],
      ],
    },
    webcam: {
      els: [
        ["s", "circle", { cx: 12, cy: 9.5, r: 6.5 }],
        ["c", "circle", { cx: 12, cy: 9.5, r: 2.75, anim: "blink" }],
        ["l", "path", { d: "M12 16v4.5M8 20.5h8" }],
      ],
    },
    "screen-share": {
      els: [
        ["s", "path", { d: MONITOR }],
        ["c", "path", { d: "M12 13V7.25M9.25 10L12 7.25 14.75 10", anim: "nudge", y: -1.25 }],
        ["l", "path", { d: STAND }],
      ],
    },
    captions: {
      els: [
        ["s", "path", { d: rr(3, 5, 18, 14, 4.25) }],
        ["c", "path", { d: "M7 10h3.5", anim: "draw" }],
        ["c", "path", { d: "M14 10h3", anim: "draw", delay: 0.12 }],
        ["c", "path", { d: "M7 14.5h1.5", anim: "draw", delay: 0.24 }],
        ["c", "path", { d: "M12 14.5h5", anim: "draw", delay: 0.32 }],
      ],
    },
    airplay: {
      els: [
        ["l", "path", { d: "M6.5 17H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-.5" }],
        ["s", "path", { d: soft([[12, 13.5], [17, 20.5], [7, 20.5]], 1.75), anim: "glide", y: -2.5, origin: "12 20.5" }],
      ],
    },
    "audio-waveform": {
      els: [
        ["l", "path", { d: "M3 10.5v3", anim: "meter", origin: "3 12" }],
        ["l", "path", { d: "M7.5 7v10", anim: "meter", origin: "7.5 12", delay: 0.06 }],
        ["l", "path", { d: "M12 3.5v17", anim: "meter", origin: "12 12", delay: 0.12 }],
        ["l", "path", { d: "M16.5 8v8", anim: "meter", origin: "16.5 12", delay: 0.18 }],
        ["l", "path", { d: "M21 10v4", anim: "meter", origin: "21 12", delay: 0.24 }],
      ],
    },
    disc: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: arc(12, 12, 6, 280, 340), ...DISC_SHINE }],
        ["c", "path", { d: arc(12, 12, 6, 100, 160), ...DISC_SHINE }],
        ["c", "circle", { cx: 12, cy: 12, r: 2.25 }],
      ],
    },
    album: {
      els: [
        ["s", "circle", { cx: 15, cy: 12, r: 6, anim: "nudge", x: 2.5 }],
        ["k", "path", { d: rr(3, 4.5, 11, 15, 3.75) }],
        ["c", "circle", { cx: 8.5, cy: 12, r: 2.25, anim: "pop", s: 1.2, delay: 0.15 }],
      ],
    },
    piano: {
      els: [
        ["s", "path", { d: rr(3, 4.5, 18, 15, 3.75) }],
        ...[7.5, 12, 16.5].flatMap((x, i) => [
          ["c", "path", { d: `M${x} 9v10.5`, weight: .7 }],
          ["d", "path", { d: `M${f(x - 1.5)} 5v7a1.5 1.5 0 0 0 3 0V5Z`, anim: "typeset", origin: `${x} 5`, delay: i * .12 }],
        ]),
      ],
    },
    guitar: {
      anim: "wiggle", deg: 9, origin: "8 16",
      els: [
        ["s", "path", { d: "M4.5 19.5c-2.5-2.5-2-6.3 1.6-7.55 1.3-.45 1.3-1.2 2.1-2.35 1.55-2.2 4.25-1.9 6.2 0s2.2 4.65 0 6.2c-1.15.8-1.9.8-2.35 2.1-1.25 3.6-5.05 4.1-7.55 1.6Z" }],
        ["d", "circle", { cx: 11, cy: 13, r: 1.65 }],
        ["c", "path", { d: "M6.25 15.75l2 2", weight: 0.8, anim: "shake", x: .55, y: -.55 }],
        ["l", "path", { d: "M14.5 9.5l4-4" }],
        ["s", "path", { d: "M17.5 4.5l1.75-1.25Q20 2.7 20.75 3.45t.2 1.5L19.5 6.5Q19 7 18.25 6.25l-.75-.75q-.5-.5 0-1Z", fill: "#fff" }],
      ],
    },
    drum: {
      els: [
        ["l", "path", { d: "M12.75 7.25L20 3.5", ...STICK }],
        ["s", "circle", { cx: 12.5, cy: 7.25, r: 0.75, ...STICK }],
        ["s", "path", { d: "M4 13.25v5a8 2.5 0 0 0 16 0v-5", ...DRUM }],
        ["k", "ellipse", { cx: 12, cy: 13.25, rx: 8, ry: 2.5, ...DRUM }],
      ],
    },
    "hard-drive": {
      els: [
        ["s", "path", { d: rr(3, 6, 18, 12, 4.25) }],
        ["c", "path", { d: "M7 12h3.5" }],
        ["d", "circle", { cx: 13.5, cy: 12, r: 1.15, anim: "pulse" }],
        ["d", "circle", { cx: 17, cy: 12, r: 1.15, anim: "pulse", delay: 0.14 }],
      ],
    },
    usb: {
      els: [
        ["l", "path", { d: "M12 17V4", anim: "trace" }],
        ["s", "path", { d: "M10 6.5 11.5 3.5q.5-1 1 0L14 6.5Z", weight: 0.7, fill: "#fff" }],
        ["l", "path", { d: "M12 14.75 7.25 12q-.75-.5-.75-1.5V9", weight: 0.85, anim: "draw", delay: 0.08 }],
        ["l", "path", { d: "M12 16.5l4.75-2.75q.75-.5.75-1.5V11", weight: 0.85, anim: "draw", delay: 0.15 }],
        ["s", "circle", { cx: 6.5, cy: 8, r: 1, anim: "typing", delay: 0.21 }],
        ["s", "path", { d: rr(16, 8.5, 3, 3, 0.75), weight: 0.65, fill: "#fff", anim: "typing", delay: 0.29 }],
        ["s", "circle", { cx: 12, cy: 19, r: 2 }],
      ],
    },
    router: {
      els: [
        ["l", "path", { d: "M7 12.5V5.5", anim: "wiggle", deg: -8, origin: "7 12.5" }],
        ["l", "path", { d: "M17 12.5V5.5", anim: "wiggle", deg: 8, origin: "17 12.5", delay: 0.08 }],
        ["s", "path", { d: rr(3, 12.5, 18, 8, 3.5) }],
        ["d", "circle", { cx: 7, cy: 16.5, r: 1, anim: "pulse", delay: 0.1 }],
        ["d", "circle", { cx: 10.5, cy: 16.5, r: 1, anim: "pulse", delay: 0.2 }],
        ["d", "circle", { cx: 14, cy: 16.5, r: 1, anim: "pulse", delay: 0.3 }],
      ],
    },
    gauge: {
      els: [
        ["l", "path", { d: arc(12, 12.5, 9, -130, 130) }],
        ["l", "path", { d: "M12 12.5l3.5-3.5", anim: "tilt", deg: -75, origin: "12 12.5" }],
        ["s", "circle", { cx: 12, cy: 12.5, r: 1.25 }],
      ],
    },
    projector: {
      els: [
        ["l", "path", { d: "M6.75 17.75v1.75M17.25 17.75v1.75" }],
        ["s", "path", { d: rr(3, 5.5, 18, 12.25, 4.5) }],
        ["c", "path", { d: "M6.5 9.75h2.25M6.5 13.5h1.75", weight: 0.83, anim: "draw" }],
        ["c", "circle", { cx: 15, cy: 11.625, r: 3.2, weight: 0.82 }],
        ["c", "path", { d: "M13.8 11.625q0-1.2 1.2-1.2", weight: 0.6, anim: "turn", deg: 360, origin: "15 11.625" }],
      ],
    },
    presentation: {
      els: [
        ["s", "path", { d: rr(3, 3.5, 18, 13, 3.75) }],
        ["c", "path", { d: "M8 13v-2", anim: "grow", origin: "8 13" }],
        ["c", "path", { d: "M12 13V7.5", anim: "grow", origin: "12 13", delay: 0.1 }],
        ["c", "path", { d: "M16 13V9.5", anim: "grow", origin: "16 13", delay: 0.2 }],
        ["l", "path", { d: "M10.5 16.5L9 21M13.5 16.5L15 21" }],
      ],
    },
    joystick: {
      els: [
        ["s", "path", { d: "M3 17.5 4.25 15q.6-1.25 2.25-1.25h11q1.65 0 2.25 1.25L21 17.5q.75 2.75-2.25 2.75H5.25q-3 0-2.25-2.75Z" }],
        ["l", "path", { d: "M10.5 13.75 9.25 9", ...JOY }],
        ["s", "circle", { cx: 8.5, cy: 6, r: 3, fill: "#000", ...JOY }],
        ["l", "path", { d: "M16 10.5h2", anim: "glide", y: 1.5, delay: 0.21 }],
        ["c", "path", { d: "M8 17.25h8", weight: 0.75 }],
      ],
    },
    "satellite-dish": {
      els: [
        ["l", "path", { d: soft([[5.5, 21], [8.25, 15.25], [11, 21]], 1.5, false) }],
        ["l", "path", { d: "M0 0V-5.5", ...DISH }],
        ["s", "circle", { cx: 0, cy: -6.5, r: 1, ...DISH }],
        ["k", "path", { d: bowl(7.5, 1.5), ...DISH }],
      ],
    },
    antenna: {
      els: [
        ["l", "path", { d: "M12 8v8.5" }],
        ["s", "path", { d: soft([[12, 15.5], [15.5, 21], [8.5, 21]], 1.75) }],
        ["s", "circle", { cx: 12, cy: 7, r: 1, anim: "heartbeat", s: 1.3 }],
        ["l", "path", { d: arc(12, 7, 4.5, 235, 305), anim: "pulse", delay: 0.08 }],
        ["l", "path", { d: arc(12, 7, 4.5, 55, 125), anim: "pulse", delay: 0.08 }],
        ["l", "path", { d: arc(12, 7, 8.5, 242, 298), anim: "pulse", delay: 0.18 }],
        ["l", "path", { d: arc(12, 7, 8.5, 62, 118), anim: "pulse", delay: 0.18 }],
      ],
    },
    signal: {
      els: [
        ["l", "path", { d: "M4.5 20v-3", anim: "grow", origin: "4.5 20" }],
        ["l", "path", { d: "M9.5 20v-6.5", anim: "grow", origin: "9.5 20", delay: 0.08 }],
        ["l", "path", { d: "M14.5 20V9.5", anim: "grow", origin: "14.5 20", delay: 0.16 }],
        ["l", "path", { d: "M19.5 20V4.5", anim: "grow", origin: "19.5 20", delay: 0.24 }],
      ],
    },
    vibrate: {
      anim: "wiggle", deg: 7, origin: "12 12",
      els: [
        ["s", "path", { d: rr(7, 3, 10, 18, 3.75) }],
        ["c", "path", { d: "M11 17.5h2", weight: 0.78 }],
        ["l", "path", { d: "M3.5 7.5q-2 4.5 0 9", weight: 0.85, anim: "shake", x: -0.9, delay: 0.05 }],
        ["l", "path", { d: "M20.5 7.5q2 4.5 0 9", weight: 0.85, anim: "shake", x: 0.9, delay: 0.05 }],
      ],
    },
  });
})();
