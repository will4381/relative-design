# Icon style guide

Use the six Relative Round drawings as references for new work. See `home` in `interface.js`,
`camera` in `media.js`, `bell` and `bookmark` in `status.js`, and `chat` and `user` in
`communication.js`. Start with `src/core.js` for element kinds and `src/icons/_example.js`
for a standalone example.

## Grid
- 24×24 viewBox. Default stroke 2.45. Check line and fill at 16px and 24px, including strokes 1.5 and 3.
- Keep stroke **centerlines** inside 3–21. Use the space: icons should feel big.
- Optical sizes: circle r=9 at (12,12); square ≈ 3.5→20.5 with corner reach 5; tall/wide shapes adjusted so
  they *look* the same size as the circle.
- Snap coordinates to .25 where you can.

## Shape language
- Use `Icons.roundRect(x, y, width, height, reach)` for containers. Its quadratic corners
  join the flats tangentially. Setting reach to half the shorter side gives a true capsule.
- Set `weight` on a detail to scale it with the surrounding pen. Start with .85 for a divider or
  .63 for a dense key legend. The brand categories use `strokeScale: .82` on the whole mark.
- Round caps, round joins (automatic). Soft corners everywhere: radius 3 on medium shapes, 4–5 on large
  containers, 1–1.5 on small tabs/feet. No sharp corners, no hairline details.
- **No sharp points, ever.** The round join only gives a tip radius of half the stroke, which still reads
  pointy on acute corners (and the fill silhouette shows it most). Every convex tip sharper than ~100° —
  star points, drop/pin/flame tips, heart bottoms, crown peaks, triangle corners, pencil/plane noses, eye
  corners — must be drawn with an explicit arc in the path: radius ≥1.5, ≥2 for tips under ~60°. Judge it in
  the fill column: every tip should look like a soft rounded nub, like a gumdrop, never a needle.
- Minimal detail: most icons are 1–4 elements. If a detail doesn't survive at 16px, drop it.
- Parallel strokes need ≥ 2 units of clear space between their outer edges at stroke 2.5
  (i.e. centerlines ≥ 4.5 apart) or they clog.
- Ease the tips of open chevrons with a quadratic turn, as in `M9.25 6l4.5 4.5q1.5 1.5 0 3l-4.5 4.5`.

## Line vs fill (both must look intentional)
- Containers (circle, square, bubble, file, bag…) → `s`, so fill = solid silhouette.
- Details sitting *inside* a container (hands, lines, check marks, dots) → `c` / `d`, so fill cuts them out.
- Overlapping/stacked parts (person in front of person, badge on a corner, cap on a pencil) → front part is `k`
  so it cuts a clean gap around itself. Never let two filled shapes merge into a blob.
- Pure-stroke glyphs (arrows, plus, menu) are `l`; fill looks identical to line, that's fine.
- Anything that must not be lost when filled: check the fill column of the sheet. A cut detail must be at
  least ~3 units from the container edge or it splits the silhouette.

## Motion (every icon animates; the bar is "delightful", not "something moves")
Presets live in `ANIMS` in core.js — read their comments. Do not add presets or edit core.js.
Parameters include `x`/`y` in grid units, `deg`, `s` (peak scale), `origin` ("x y" pivot)
and `delay` (seconds on the 900 ms reference timeline). Parts share the longest preset duration,
with key presses held to 340 ms. The engine scales all delays proportionally.

**Principles**
1. Act out what the object does. A bell rings, a lid lifts, a lock's shackle springs open, a heart beats,
   a plane flies, a coin drops into a slot, a hand sweeps round a clock. Ask "what would this thing do if
   you poked it?" and animate that.
2. Animate the meaningful part, not the whole icon. Whole-icon motion only when the whole object moves
   (rocket lifts off, plane flies, ghost floats, send flies).
3. Pivots must be physically right: hinges at the hinge, pendulums at the hanging point, clock hands at the
   centre, squash `origin` at the base the object stands on.
4. Two or three parts moving with small staggered delays (0.06–0.14s) beats one part moving. Use it for
   sequences: wifi arcs, chat dots, chart bars, sound waves, rain drops, the clapper after the bell.
5. Amounts: nudge 2–3 units; tilt 15–30°; swing 12–20°; wiggle 8–12°; pop s 1.12–1.22. Parts may leave the
   24 box briefly by ≤3 units (nothing clips), but the rest pose must be untouched.
5b. Keep moving parts clear of neighbours throughout the return. For a mechanical stop, use
   `lift` for vertical travel or `tilt` for a hinge. Reserve `swing` for free pendulums.
   Arrows move as one piece with their tail; never animate the tail while the head stays put.
6. `turn` ends rotated by `deg`, then snaps back — so `deg` must be the shape's rotational symmetry
   (gear: 360/teeth; two-arrow refresh: 180; clock hand: 360). Use it on symmetric parts only.
7. `spin` is constant speed: loaders and dashed rings only (deg = one dash period for dashed rings).
8. Never: spin or flip a whole non-symmetric icon, pulse opacity on something that isn't a signal,
   use `pop` as a default for everything (max ~15% of a category), or move a part the eye can't read.

**Recipes**
- Keycaps use `press`. Directional legends can use a short delayed `glide` inside the key.
- Letters use `draw` for pen strokes or `typeset` from a common baseline. Use `trace` for continuous paths.
- Coins use `toss`, flying objects use `launch`, and flags use `flutter` with the pivot at the hoist.
- Check the endpoints of multi-part motion and keep the icon legible throughout. Avoid generic bounces.
- arrows/chevrons: `glide` along the arrow's direction (diagonals: x and y both); double chevrons stagger.
- bidirectional (swap, sort, expand, collapse): each half nudges its own way, same time.
- refresh/rotate/undo/redo: `turn` on the arrow parts (180 for two-arrow cycles; undo/redo: `tilt` ±25°
  around the curve's centre feels better than a full turn).
- history: clock hands `turn` deg -360 (rewind), arrow ring `tilt` -20° around centre, slight delay.
- navigation/compass: needle/arrow `wiggle` around its centre like it's finding north (deg 18).
- lids/doors/flaps/shackles: `tilt` around the hinge. Bells/tags/medals/hanging: `swing` from the top.
- hearts: `heartbeat`. Stars/sparkles/crowns jewels: `twinkle`. Checks/lines/charts: `draw` or staggered `grow`.
- containers receiving things (inbox, download tray, piggy bank): the thing `enter`s from above, tray `squash`.
- devices: animate the screen content or a button/light, not the device body.
- weather: sun rays `turn` (symmetry angle), rain `enter` y:-3 staggered, snowflake `turn` 60, wind lines `nudge` x staggered.

**Verify motion with the filmstrip** (see Workflow). Frame 1 and the last frame must equal the rest pose;
frames 2–9 must read clearly as the action you intended. If you can't tell what's happening, it's wrong.

## Logos (brands, social, companies)
- A logo must be recognisable at a glance, so its **proportions follow the real mark**: silhouette, aspect,
  weight and key features (Google's thick G with its bar, Apple's bite and leaf, Amazon's "a" over the smile).
- Logos are solid marks, so build them as closed `s` shapes: **fill = the real silhouette, softened**
  (corner radii per "No sharp points"); **line = the 2px outline of that same silhouette**, with internal
  details as `c`/`d` cuts. Only marks that are linear in reality (Spotify's arcs, RSS waves) are strokes.
- Scale the mark to fill the live area (3–21) like other icons. Don't add a container the real logo doesn't have.
- Check against the reference: `npm run compare -- out.png src/icons/<file>.js [--only a,b]`
  renders the real mark (Simple Icons, CC0, used as a visual reference only) beside ours.

## Originality (hard rule)
Draw every path yourself from geometry. Do not open, copy, trace, or adapt paths from any icon library
(Central, Hugeicons, Lucide, Feather, Tabler, Phosphor, Heroicons, Material, Radix, etc.), including any
copies on this machine or in node_modules. Common shapes (a circle, an arrow) are fine; their paths must be yours.

## Workflow
1. Write `src/icons/<category>.js` calling `Icons.define("<category>", { ... })`. Names: kebab-case.
2. Render: `node tools/sheet.cjs <scratch>/sheet.png src/icons/<category>.js` then view the PNG.
   Each cell shows both variants at the default weight, then a 24px row with line 1.5, default line, default fill and fill 3.
3. Motion: `node tools/film.cjs <scratch>/film.png src/icons/<category>.js [--only a,b]` then view the PNG.
   One row per icon, 12 frames across one play, faint ghost = rest pose, dashed square = 24 box.
4. Fix anything off: crowding, clipping, uneven size vs neighbours, blobby fills, details lost at 24px.
   Iterate until every icon is something you'd ship. Expect 2–4 rounds.
