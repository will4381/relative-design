// Timeline, transport and mixing controls. Mirrored tools share their construction
// and move in opposite directions. Pivots are in the final 24-unit grid.
(function () {
  const mirror = "translate(24 0) scale(-1 1)";
  const diamond = "M10 4q2-2 4 0l6 6q2 2 0 4l-6 6q-2 2-4 0l-6-6q-2-2 0-4Z";
  const screen = Icons.roundRect(3, 5, 18, 14, 4.75);
  const marker = "M8.75 4.75A1.75 1.75 0 0 1 10.5 3h3a1.75 1.75 0 0 1 1.75 1.75V7l-2.25 2q-1 1-2 0L8.75 7Z";
  const trim = (end) => {
    const move = { anim: "glide", x: end ? -3 : 3 };
    const flip = end ? { transform: mirror } : {};
    return { els: [
      ["s", "path", { d: "M5.5 6.5h12q3 0 3 3v5q0 3-3 3h-12", ...flip }],
      ["k", "path", { d: "M6.5 3H5q-1.5 0-1.5 1.5v15Q3.5 21 5 21h1.5", ...flip, ...move }],
    ] };
  };
  const step = (back) => {
    const flip = back ? { transform: mirror } : {};
    return { els: [
      ["l", "path", { d: "M4 5v14M20 5v14" }],
      ["s", "path", { d: "M8.5 7.75c0-1.5 1.25-2.25 2.5-1.25l4.5 4.25q1.25 1.25 0 2.5L11 17.5c-1.25 1-2.5.25-2.5-1.25Z",
        ...flip, anim: "glide", x: back ? -1.25 : 1.25 }],
    ] };
  };
  const fade = (out) => ({
    els: [2, 4, 7, 11, 16].map((h, i) => {
      const x = out ? 21 - i * 4.5 : 3 + i * 4.5;
      return ["l", "path", { d: `M${x} ${12 + h / 2}v-${h}`, anim: "typeset", origin: `${x} 12`, delay: (out ? 4 - i : i) * .07 }];
    }),
  });
  const keyframe = (sign) => ({ els: [
    ["s", "path", { d: diamond, anim: "fold", origin: "12 12" }],
    ["c", "path", { d: sign, anim: "draw", delay: .13 }],
  ] });
  const playhead = { anim: "glide", x: 4 };
  const clap = { anim: "tilt", origin: "3.5 9.5", deg: -13 };
  // Two tapered panels fold toward the mirror axis, one just behind the other.
  const flip = (vertical) => {
    const panel = "M3 6q0-2.75 2.25-1.25l2 1.5Q8.5 7 8.5 9v6q0 2-1.25 2.75l-2 1.5Q3 20.75 3 18Z";
    return { els: [
      ["l", "path", { d: vertical ? "M3 12h18" : "M12 3v18", weight: .8 }],
      ...[8.5, 15.5].map((edge, i) => ["s", "path", {
        d: panel, transform: `rotate(${(vertical ? 90 : 0) + i * 180} 12 12)`,
        anim: vertical ? "hinge" : "fold", origin: vertical ? `12 ${edge}` : `${edge} 12`, delay: i * .09,
      }]),
    ] };
  };

  Icons.define("editing", {
    timeline: {
      els: [
        ["s", "path", { d: "M5 5h7a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z", anim: "glide", x: 1.5 }],
        ["s", "path", { d: "M12 14h7a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2Z", anim: "glide", x: -1.5, delay: .09 }],
        ["l", "path", { d: "M18.5 7.5H21M5.5 16.5H3", anim: "trace" }],
      ],
    },
    "track-plus": {
      els: [
        ["s", "path", { d: Icons.roundRect(3, 4.5, 18, 5, 2) }],
        ["s", "path", { d: Icons.roundRect(3, 14.5, 9, 5, 2), anim: "enter", x: -3, delay: .12 }],
        ["l", "path", { d: "M15.5 17H21M18.25 14.25v5.5", anim: "grow" }],
      ],
    },
    "timeline-marker": {
      els: [
        ["l", "path", { d: "M3 18h18M5 18v2.5M12 18v2.5M19 18v2.5", weight: .88 }],
        ["s", "path", { d: "M7.5 7.25q0-4 4-4h1q4 0 4 4v1q0 1.75-1.5 3.25L13.5 13q-1.5 1.5-3 0L9 11.5Q7.5 10 7.5 8.25Z", anim: "lift", y: 2 }],
      ],
    },
    playhead: {
      els: [
        ["l", "path", { d: "M3 16h18" }],
        ["k", "path", { d: "M12 9v12", ...playhead }],
        ["s", "path", { d: marker, ...playhead }],
      ],
    },
    "trim-start": trim(false),
    "trim-end": trim(true),
    "split-clip": {
      els: [
        ["s", "path", { d: "M8.5 6.5H6q-2.5 0-2.5 2.5v6q0 2.5 2.5 2.5h2.5Z", anim: "glide", x: -2, delay: .13 }],
        ["s", "path", { d: "M15.5 6.5H18q2.5 0 2.5 2.5v6q0 2.5-2.5 2.5h-2.5Z", anim: "glide", x: 2, delay: .13 }],
        ["l", "path", { d: "M12 3v18", anim: "trace" }],
      ],
    },
    "ripple-delete": {
      els: [
        ["l", "path", { d: "M9 5h6", anim: "lift", y: -2.5 }],
        ...[1, -1].map(side => ["s", "path", {
          d: "M9 9.5H6q-3 0-3 3v4q0 3 3 3h3Z", ...(side < 0 && { transform: mirror }),
          anim: "glide", x: side * 1.25, delay: .09,
        }]),
      ],
    },
    keyframe: {
      els: [
        ["s", "path", { d: diamond, anim: "fold", origin: "12 12" }],
        ["d", "circle", { cx: 12, cy: 12, r: 2.25, anim: "typing", delay: .12 }],
      ],
    },
    "keyframe-plus": keyframe("M8.5 12h7M12 8.5v7"),
    "keyframe-minus": keyframe("M8.5 12h7"),
    "frame-back": step(true),
    "frame-forward": step(false),
    "loop-playback": {
      els: [
        // A half turn exchanges the arrows while the play button stays upright.
        ...[0, 180].map(a => ["l", "path", {
          d: "M3 11C3.75 3 13.5.5 19 6.5M15 6.5h3q1 0 1-1v-3",
          transform: `rotate(${a} 12 12)`, anim: "turn", deg: 180, origin: "12 12", weight: .9,
        }]),
        ["s", "path", { d: "M10 9.75q0-1.5 1.25-.75l3.5 2.25q1.25.75 0 1.5L11.25 15Q10 15.75 10 14.25Z", weight: .86 }],
      ],
    },
    "in-point": {
      els: [
        ["l", "path", { d: "M9.5 4H6q-2 0-2 2v12q0 2 2 2h3.5" }],
        ["l", "path", { d: "M20 12H10l4-4m-4 4 4 4", anim: "glide", x: -2.5 }],
      ],
    },
    "out-point": {
      els: [
        ["l", "path", { d: "M14.5 4H18q2 0 2 2v12q0 2-2 2h-3.5" }],
        ["l", "path", { d: "M4 12h10l-4-4m4 4-4 4", anim: "glide", x: 2.5 }],
      ],
    },
    clapperboard: {
      els: [
        ["s", "path", { d: "M3 9.5h18V17a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 17Z" }],
        ["s", "path", { d: "M3 9.5V7q0-3 3-3h12q3 0 3 3v2.5Z", ...clap }],
        ["g", "path", { d: "M3.5 9.5h17.5", ...clap }],
        ["c", "path", { d: "M7 4l3 5.5M14 4l3 5.5", ...clap }],
        ["c", "path", { d: "M7.5 15h5", anim: "draw", delay: .25 }],
      ],
    },
    "aspect-ratio": {
      els: [
        ["s", "path", { d: screen }],
        ["c", "path", { d: "M7 12V9h3", anim: "glide", x: -1, y: -1 }],
        ["c", "path", { d: "M17 12v3h-3", anim: "glide", x: 1, y: 1 }],
      ],
    },
    "flip-horizontal": flip(false),
    "flip-vertical": flip(true),
    "safe-area": {
      els: [
        ["s", "path", { d: screen }],
        ["c", "path", { d: "M8.5 9.25h7q1.5 0 1.5 1.5v2.5q0 1.5-1.5 1.5h-7Q7 14.75 7 13.25v-2.5q0-1.5 1.5-1.5Z", anim: "trace" }],
      ],
    },
    transition: {
      els: [
        ["s", "path", { d: screen }],
        ["c", "path", { d: "M5 18.5 19 5.5", anim: "trace" }],
      ],
    },
    "fade-in": fade(false),
    "fade-out": fade(true),
    crossfade: {
      els: [
        ["l", "path", { d: "M3 5.5C12 5.5 12 18.5 21 18.5", anim: "draw" }],
        ["l", "path", { d: "M21 5.5C12 5.5 12 18.5 3 18.5", anim: "draw", delay: .23 }],
      ],
    },
    "audio-mixer": {
      els: [4, 12, 20].flatMap((x, i) => [
        ["l", "path", { d: `M${x} 4v16` }],
        ["k", "circle", { cx: x, cy: [9, 15, 11][i], r: 2.25, anim: "glide", y: [5, -6, 4][i], delay: i * .08 }],
      ]),
    },
    "stereo-levels": {
      els: [3, 7.5, 12, 16.5, 21].flatMap((x, i) => [
        ["l", "path", { d: `M${x} 6v4`, anim: "pulse", delay: .05 * i }],
        ...(i < 4 ? [["l", "path", { d: `M${x} 14v4`, anim: "pulse", delay: .08 * i + .06 }]] : []),
      ]),
    },
    "record-circle": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["d", "circle", { cx: 12, cy: 12, r: 4.5, anim: "pulse" }],
      ],
    },
    "playback-speed": {
      els: [
        ["l", "path", { d: "M4.25 17a9 9 0 1 1 15.5 0" }],
        ["l", "path", { d: "M12 15l4-6", anim: "swing", origin: "12 15", deg: -85 }],
        ["s", "circle", { cx: 12, cy: 15, r: 1.75 }],
      ],
    },
    "speed-ramp": {
      els: [
        ["l", "path", { d: "M3 20h18", weight: .8 }],
        ["l", "path", { d: "M3 15.5C17 15.5 7 5 21 5" }],
        ["s", "circle", { cx: 12, cy: 10.25, r: 1, anim: "glide", x: 1.5, y: -2.75 }],
      ],
    },
    "motion-path": {
      els: [
        ["l", "path", { d: "M5 17C5 3 19 21 19 7", anim: "trace" }],
        ["s", "circle", { cx: 5, cy: 19, r: 2.25 }],
        ["s", "circle", { cx: 19, cy: 5, r: 2.25, anim: "typing", delay: .27 }],
      ],
    },
    "color-grading": {
      els: [0, 120, 240].map(a => ["l", "circle", { cx: 12, cy: 8, r: 5, transform: `rotate(${a} 12 12)` }]),
      anim: "turn", deg: 120, origin: "12 12",
    },
  });
})();
