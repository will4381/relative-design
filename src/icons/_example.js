// Standalone authoring example. Files prefixed with "_" are excluded from the build.
// See home, camera, bell, chat, bookmark and user for the Round reference drawings.
Icons.define("example", {
  "example-note": {
    els: [
      ["s", "path", { d: Icons.roundRect(4, 3.5, 16, 17, 5) }],
      // The first line writes, then the second follows. Both cut through the solid variant.
      ["c", "path", { d: "M8.5 9.5h7", weight: .85, anim: "draw" }],
      ["c", "path", { d: "M8.5 14.5h4", weight: .85, anim: "draw", delay: .12 }],
    ],
  },
});
