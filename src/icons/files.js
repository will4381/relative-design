// Files, data & dev icons. Block-scoped so shared consts don't clash with sibling <script>s.
{
const FILE = "M5 7.5Q5 3 9.5 3h2q1.75 0 3 1.25l3.25 3.25Q19 8.75 19 10.5v6Q19 21 14.5 21h-5Q5 21 5 16.5Z";
const FOLD = "M12.75 3.5v2.75q0 2.75 2.75 2.75h3";
const FOLDER = "M3 8.5Q3 4 7.5 4h1.25c2.75 0 2.25 2.25 5.25 2.25h2.5Q21 6.25 21 10.75v4.5Q21 20 16.25 20h-8.5Q3 20 3 15.25Z";
const CLOUD = "M7 19A4 4 0 0 1 7 11A5.5 5.5 0 0 1 18 11.1A4 4 0 0 1 17 19Z";
const CLOUD_HI = "M7 17A4 4 0 0 1 7 9A5.5 5.5 0 0 1 18 9.1A4 4 0 0 1 17 17Z";
// note: core reads x/y attrs as motion params, so every rect is written as a path
const SQUARE = Icons.roundRect(3, 3.5, 18, 17, 5);
const FINDER = "h3a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5Z";
const RING = "M4 6c0 1.66 3.58 3 8 3s8-1.34 8-3"; // front rim of a disc, reused for the database bands

Icons.define("files", {
  file: {
    els: [
      ["s", "path", { d: FILE }],
      // corner flips forward and back from the crease
      ["c", "path", { d: FOLD, weight: .82, anim: "tilt", deg: 40, origin: "12.75 3.5" }],
    ],
  },
  "file-text": {
    els: [
      ["s", "path", { d: FILE }],
      ["c", "path", { d: FOLD, weight: .82 }],
      ["c", "path", { d: "M9 13h6", anim: "draw" }],
      ["c", "path", { d: "M9 17h4", anim: "draw", delay: 0.12 }],
    ],
  },
  "file-plus": {
    els: [
      ["s", "path", { d: FILE }],
      ["c", "path", { d: FOLD, weight: .82 }],
      ["c", "path", { d: "M12 12.25v5M9.5 14.75h5", anim: "grow" }],
    ],
  },
  folder: {
    anim: "hinge", origin: "12 20",
    els: [["s", "path", { d: FOLDER }]],
  },
  "folder-open": {
    els: [
      ["s", "path", { d: "M3 18V8.5Q3 4 7.5 4h1.25c2.75 0 2.25 2.25 5.25 2.25h1q4 0 4 4.25V17" }],
      ["k", "path", { d: "M7.6 10.5h12.3a1.5 1.5 0 0 1 1.45 1.9l-1.6 5.6A2.75 2.75 0 0 1 17.1 20H4.5a1.5 1.5 0 0 1-1.42-1.97l2.15-5.9A2.5 2.5 0 0 1 7.6 10.5Z", anim: "hinge", origin: "12 20" }],
    ],
  },
  "folder-plus": {
    els: [
      ["s", "path", { d: FOLDER }],
      ["c", "path", { d: "M12 10v6M9 13h6", anim: "grow" }],
    ],
  },
  archive: {
    els: [
      ["s", "path", { d: "M4.5 9h15v8a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3Z", anim: "squash", origin: "12 20", delay: 0.08 }],
      ["c", "path", { d: "M10 13h4", anim: "squash", origin: "12 20", delay: 0.08 }],
      ["k", "path", { d: "M4.5 4h15A1.5 1.5 0 0 1 21 5.5v2A1.5 1.5 0 0 1 19.5 9h-15A1.5 1.5 0 0 1 3 7.5v-2A1.5 1.5 0 0 1 4.5 4Z", anim: "lift", y: -2, origin: "12 9" }],
    ],
  },
  cloud: {
    anim: "float",
    els: [["s", "path", { d: CLOUD }]],
  },
  "cloud-upload": {
    els: [
      ["s", "path", { d: CLOUD_HI, anim: "squash", origin: "12 17", delay: 0.12 }],
      ["k", "path", { d: "M12 21v-9.5M8.5 15l3.5-3.5 3.5 3.5", anim: "nudge", y: -2.5 }],
    ],
  },
  "cloud-download": {
    els: [
      ["s", "path", { d: CLOUD_HI, anim: "squash", origin: "12 17", delay: 0.12 }],
      ["k", "path", { d: "M12 11.5V21M8.5 17.5L12 21l3.5-3.5", anim: "nudge", y: 2.5 }],
    ],
  },
  database: {
    // three stacked discs; each upper one knocks a gap into the one below, so fill stays separated
    els: [
      ["s", "path", { d: "M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3v6c0 1.66-3.58 3-8 3s-8-1.34-8-3Z", anim: "lift", y: -2, origin: "12 21", delay: 0.16 }],
      ["k", "path", { d: RING + "v6c0 1.66-3.58 3-8 3s-8-1.34-8-3Z", anim: "lift", y: -2, origin: "12 15", delay: 0.08 }],
      ["k", "ellipse", { cx: 12, cy: 6, rx: 8, ry: 3, anim: "lift", y: -2, origin: "12 9" }],
    ],
  },
  server: {
    els: [
      ["s", "path", { d: SQUARE }],
      ["c", "path", { d: "M3 12h18" }],
      ["d", "circle", { cx: 7.5, cy: 7.75, r: 1.25, anim: "pulse" }],
      ["d", "circle", { cx: 7.5, cy: 16.25, r: 1.25, anim: "pulse", delay: 0.14 }],
    ],
  },
  code: {
    els: [
      ["l", "path", { d: "M7.5 7.5L3 12l4.5 4.5", anim: "nudge", x: -2 }],
      ["l", "path", { d: "M16.5 7.5L21 12l-4.5 4.5", anim: "nudge", x: 2 }],
      ["l", "path", { d: "M13.5 6l-3 12", anim: "wiggle", deg: 12, delay: 0.06 }],
    ],
  },
  terminal: {
    els: [
      ["s", "path", { d: SQUARE }],
      ["c", "path", { d: "M7.5 9l3 3-3 3", anim: "nudge", x: 1.5 }],
      ["c", "path", { d: "M13 15h3.5", anim: "pulse", delay: 0.1 }],
    ],
  },
  "git-branch": {
    els: [
      ["l", "path", { d: "M6.5 8.5v7" }],
      ["l", "path", { d: "M17.5 8.5c0 4.5-11 2.5-11 7" }],
      ["s", "circle", { cx: 6.5, cy: 6, r: 2.5, anim: "pop", s: 1.22 }],
      ["s", "circle", { cx: 17.5, cy: 6, r: 2.5, anim: "pop", s: 1.22, delay: 0.1 }],
      ["s", "circle", { cx: 6.5, cy: 18, r: 2.5, anim: "pop", s: 1.22, delay: 0.2 }],
    ],
  },
  "git-commit": {
    els: [
      ["s", "circle", { cx: 12, cy: 12, r: 4, anim: "pop", s: 1.2, delay: 0.1 }],
      ["l", "path", { d: "M3 12h5", anim: "draw" }],
      ["l", "path", { d: "M16 12h5", anim: "draw", delay: 0.2 }],
    ],
  },
  bug: {
    els: [
      ["l", "path", { d: "M4 8q.5 2 3 2M3 14h3M4 20q.5-2 3-2", weight: 0.9, anim: "swing", origin: "12 13", deg: -7 }],
      ["l", "path", { d: "M20 8q-.5 2-3 2M21 14h-3M20 20q-.5-2-3-2", weight: 0.9, anim: "swing", origin: "12 13", deg: 7 }],
      ["l", "path", { d: "M8 3l2 2m4 0 2-2", weight: 0.85, anim: "wiggle", origin: "12 6", deg: 10 }],
      ["s", "path", { d: "M6.5 11.5C6.5 8 9 5 12 5s5.5 3 5.5 6.5V15a5.5 5.5 0 0 1-11 0Z" }],
      ["c", "path", { d: "M7 10h10M12 10v6.25", weight: 0.8, anim: "draw" }],
    ],
  },
  package: {
    anim: "tilt", deg: -9, origin: "5 18",
    els: [
      ["s", "path", { d: "M10.5 3.5a3.5 3.5 0 0 1 3 0l5.75 2.75A3 3 0 0 1 21 9v6q0 2-1.75 2.9l-5.75 2.75a3.5 3.5 0 0 1-3 0L4.75 17.9Q3 17 3 15V9a3 3 0 0 1 1.75-2.75Z" }],
      ["c", "path", { d: "M3.75 7.5 12 11.5l8.25-4M12 11.5v9.25", weight: 0.87 }],
      ["c", "path", { d: "M8 5.25l8.25 4v3.5", weight: 0.85, anim: "trace" }],
    ],
  },
  save: {
    els: [
      ["s", "path", { d: "M7.5 3.5H16l4.5 4.5v8.5a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4Z" }],
      ["c", "path", { d: "M8.5 3.5V7a1 1 0 0 0 1 1h4.5a1 1 0 0 0 1-1V3.5", anim: "nudge", x: 2.5 }],
      ["c", "path", { d: "M7.5 20.5V16a1.5 1.5 0 0 1 1.5-1.5h6a1.5 1.5 0 0 1 1.5 1.5v4.5" }],
    ],
  },
  paperclip: {
    anim: "swing",
    deg: 14,
    origin: "15.5 5",
    els: [["l", "path", { d: "M12 15V6.75a2.25 2.25 0 0 0-4.5 0V15a4.5 4.5 0 0 0 9 0V8", transform: "rotate(45 12 12)" }]],
  },
  "chart-bar": {
    els: [
      ["s", "path", { d: "M5 13h1a1.5 1.5 0 0 1 1.5 1.5v4.5A1.5 1.5 0 0 1 6 20.5H5A1.5 1.5 0 0 1 3.5 19v-4.5A1.5 1.5 0 0 1 5 13Z", anim: "grow", origin: "5.5 20.5" }],
      ["s", "path", { d: "M11.5 3.5h1A1.5 1.5 0 0 1 14 5v14a1.5 1.5 0 0 1-1.5 1.5h-1A1.5 1.5 0 0 1 10 19V5a1.5 1.5 0 0 1 1.5-1.5Z", anim: "grow", origin: "12 20.5", delay: 0.1 }],
      ["s", "path", { d: "M18 8.5h1a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 18 8.5Z", anim: "grow", origin: "18.5 20.5", delay: 0.2 }],
    ],
  },
  "chart-line": {
    els: [
      ["l", "path", { d: "M3.5 4v13a3 3 0 0 0 3 3H21" }],
      ["l", "path", { d: "M7.5 14.5 11 10l3.5 2.5L20 6", anim: "trace" }],
      ["s", "circle", { cx: 20, cy: 6, r: 0.72, anim: "typing", delay: 0.3 }],
    ],
  },
  "chart-pie": {
    els: [
      // wedge sits 4 units out so its knockout never touches the main slice's radii
      ["s", "path", { d: "M10 7A7 7 0 1 0 17 14H10Z" }],
      ["k", "path", { d: "M14 3A7 7 0 0 1 21 10H14Z", anim: "float", x: 1.5, y: -1.5 }],
    ],
  },
  "trend-up": {
    anim: "nudge", x: 2, y: -2,
    els: [
      ["l", "path", { d: "M3 17l6-6 4 4 8-8" }],
      ["l", "path", { d: "M16 7h5v5" }],
    ],
  },
  "trend-down": {
    anim: "nudge", x: 2, y: 2,
    els: [
      ["l", "path", { d: "M3 7l6 6 4-4 8 8" }],
      ["l", "path", { d: "M16 17h5v-5" }],
    ],
  },
  activity: {
    els: [["l", "path", { d: "M3 12h3.5C8 12 8 5 10 5S12 16.5 14 16.5S16 12 17.5 12H21", anim: "draw" }]],
  },
  cpu: {
    els: [
      // pins light up round the chip: top, right, bottom, left
      ["l", "path", { d: "M9.5 3v3M14.5 3v3", anim: "pulse" }],
      ["l", "path", { d: "M18 9.5h3M18 14.5h3", anim: "pulse", delay: 0.1 }],
      ["l", "path", { d: "M9.5 18v3M14.5 18v3", anim: "pulse", delay: 0.2 }],
      ["l", "path", { d: "M3 9.5h3M3 14.5h3", anim: "pulse", delay: 0.3 }],
      ["s", "path", { d: "M9 6h6a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3Z" }],
      ["c", "path", { d: "M10.75 9.75h2.5a1 1 0 0 1 1 1v2.5a1 1 0 0 1-1 1h-2.5a1 1 0 0 1-1-1v-2.5a1 1 0 0 1 1-1Z" }],
    ],
  },
  hash: {
    els: [
      ["l", "path", { d: "M10 3.5L8 20.5", anim: "draw" }],
      ["l", "path", { d: "M16 3.5l-2 17", anim: "draw", delay: 0.08 }],
      ["l", "path", { d: "M4 9h16.5", anim: "draw", delay: 0.16 }],
      ["l", "path", { d: "M3.5 15H20", anim: "draw", delay: 0.24 }],
    ],
  },
  command: {
    anim: "turn",
    deg: 90,
    els: [["l", "path", { d: "M9 9V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3Z" }]],
  },
  "qr-code": {
    els: [
      ["s", "path", { d: "M5 3.5" + FINDER }],
      ["s", "path", { d: "M16 3.5" + FINDER }],
      ["s", "path", { d: "M5 14.5" + FINDER }],
      ["s", "circle", { cx: 15, cy: 15, r: 0.75, anim: "pop", s: 1.5 }],
      ["s", "circle", { cx: 20, cy: 15, r: 0.75, anim: "pop", s: 1.5, delay: 0.08 }],
      ["s", "circle", { cx: 15, cy: 20, r: 0.75, anim: "pop", s: 1.5, delay: 0.16 }],
      ["s", "circle", { cx: 20, cy: 20, r: 0.75, anim: "pop", s: 1.5, delay: 0.24 }],
    ],
  },
});
}
