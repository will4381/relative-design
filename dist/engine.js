// Icon engine: registry + renderer + animations. No dependencies.
// Runs as a browser <script> (global `Icons`) or in Node (`require`).
//
// Monochrome icons use a white/black mask over currentColor. Flags use the same mask over color art,
// so line and fill share a silhouette and overlapping parts can cut clean gaps.
//
// Element: [kind, tag, attrs]
//   kind  s = shape     line → outline, fill → solid
//         l = line      always a stroke
//         c = cut       line → stroke, fill → cut out of whatever is under it
//         k = knockout  clears a `gap` around itself first (front layer), then draws like `s`
//         d = dot       solid, no stroke; behaves like `c` (line → shown, fill → cut out). Standalone dots: use `s` circle r=.5
//         g = glint     fill-only detail: line → nothing, fill → cut out (e.g. the highlight on a solid lens)
//   attrs SVG attributes, optional weight multiplier and motion (see ANIMS):
//         weight  local pen width relative to the icon (e.g. .75 for a small legend)
//         anim    preset name
//         origin  "x y" pivot in 24-grid units (default: the part's own center)
//         delay   seconds on the 900ms reference timeline
//         x, y    distance in grid units   (nudge, shake, bounce, float, enter)
//         dx, dy  same as x, y — use these on <rect>, whose own x/y are its position
//         deg     angle in degrees         (tilt, swing, wiggle, turn, spin)
//         s       peak scale               (pop, heartbeat)
// Icon: { els: [...], anim?, origin?, x?, y?, deg?, s?, delay? }  — whole-icon motion uses the same keys.
(function () {
  const ICONS = {};
  const defaultStroke = 2.45;

  // Quadratic shoulders meet the flats tangentially, like the bowls in
  // Relative Round. The radius describes the reach along each edge.
  function roundRect(x, y, w, h, r = Math.min(w, h) * .32) {
    r = Math.min(r, w / 2, h / 2);
    const right = x + w, bottom = y + h;
    // A capsule has semicircular ends so its thumb stays concentric.
    if (r === w / 2 || r === h / 2) {
      const arc = `A${r} ${r} 0 0 1`;
      return `M${x+r} ${y}H${right-r}${arc} ${right} ${y+r}V${bottom-r}${arc} ${right-r} ${bottom}` +
        `H${x+r}${arc} ${x} ${bottom-r}V${y+r}${arc} ${x+r} ${y}Z`;
    }
    return `M${x+r} ${y}H${right-r}Q${right} ${y} ${right} ${y+r}V${bottom-r}` +
      `Q${right} ${bottom} ${right-r} ${bottom}H${x+r}Q${x} ${bottom} ${x} ${bottom-r}` +
      `V${y+r}Q${x} ${y} ${x+r} ${y}Z`;
  }

  // A single clock per icon keeps multi-part actions together, including on repeat.
  // Delays are fractions of the original 900ms timeline, so changing speed scales the stagger too.
  const durations = {
    unfurl: 440, lift: 600, ride: 580, fold: 540, hinge: 560, typeset: 500, meter: 650, nod: 550,
    inspect: 710, write: 740, typing: 510, sheen: 780, glide: 460, trace: 680,
    press: 340, nudge: 420, launch: 560, toss: 640, pop: 440, shake: 460, blink: 460, draw: 500, grow: 500,
    squash: 500, wiggle: 540, pulse: 560, tilt: 560, enter: 600, bounce: 620,
    turn: 620, twinkle: 640, swing: 680, heartbeat: 720, flutter: 760, spin: 900, float: 1600,
  };
  const X = "var(--ic-x,0px)", Y = "var(--ic-y,0px)", D = "var(--ic-deg,12deg)", S = "var(--ic-s,1.18)";
  const at = (f) => `calc(${X} * ${f}),calc(${Y} * ${f})`;
  const sc = (f) => `calc(1 + (${S} - 1) * ${f})`;
  const rot = (f) => `rotate(calc(${D} * ${f}))`;
  const lift = (f) => `translateY(calc(var(--ic-y,-3px) * ${f}))`;
  const ease = (curve) => `animation-timing-function:var(--ic-ease,cubic-bezier(${curve}))`;
  const launch = ease(".2,.65,.32,1"), fall = ease(".45,0,.8,.45");
  const ANIMS = {
    nudge: `0%{${launch}}33%{transform:translate(${X},${Y})}69%{transform:translate(${at(-.13)})}92%{transform:translate(0,0)}`,
    shake: `12%{transform:translate(${X},${Y})}30%{transform:translate(${at(-.82)})}48%{transform:translate(${at(.52)})}65%{transform:translate(${at(-.27)})}81%{transform:translate(${at(.09)})}`,
    unfurl: `22%{transform:rotate(-6deg) scale(.88,.74);${launch}}66%{transform:rotate(1deg) scale(1.02,1.03)}`,
    // A short, level hold separates a mechanical lift from a thrown object.
    lift: `0%{${launch}}34%,51%{transform:${lift(1)};${ease(".4,0,.5,1")}}89%{transform:translateY(0)}`,
    // Suspension compresses under load and unloads once, without lifting the wheels.
    ride: `22%{transform:translateY(.45px) scaleY(.97)}48%{transform:translateY(-.8px) scaleY(1.025)}75%{transform:translateY(.16px)}`,
    // Fold toward the pivot. Keep a visible edge throughout.
    fold: `39%,48%{transform:scaleX(.64) skewY(-4deg);${launch}}86%{transform:scaleX(1)}`,
    hinge: `38%,49%{transform:scaleY(.53) skewX(-5deg);${launch}}86%{transform:scaleY(1)}`,
    // With an explicit pivot at the baseline the baseline never moves.
    typeset: `0%{transform:none}30%{transform:scaleY(.64);${launch}}75%,100%{transform:none}`,
    meter: `26%{transform:scaleY(.38)}49%{transform:scaleY(1.08)}68%{transform:scaleY(.75)}91%{transform:scaleY(1)}`,
    // A small intake of breath, then the head inclines toward the viewer.
    nod: `24%{transform:translate(.4px,-.55px)}48%,55%{transform:translate(.85px,.35px) scaleY(.87)}86%{transform:translate(0,0)}`,
    // Sweep a small area with the lens, then lock onto the centre.
    inspect: `24%{transform:translate(-1.1px,1.25px) rotate(-5deg)}55%{transform:translate(1.8px,-1px) rotate(5deg) scale(1.05)}78%{transform:translate(.35px,-.7px)}`,
    // The point travels along two linked pen strokes and lifts on the way home.
    write: `19%{transform:translate(-2px,.5px) rotate(-7deg)}34%{transform:translate(-.75px,-1.25px) rotate(-3deg)}47%{transform:translate(0,.25px)}62%{transform:translate(1.6px,-1.5px) rotate(5deg)}78%{transform:translate(2.4px,-.6px) rotate(8deg)}`,
    // Dot-to-dot emphasis for typing indicators and selection controls.
    typing: `0%{transform:none}16%{transform:scale(.58)}41%{transform:scale(1.25)}72%,100%{transform:none}`,
    // Move lettering through a diagonal strip of light without distorting the mark.
    sheen: `0%{transform:translateX(0)}85%,100%{transform:translateX(39px)}`,
    // An arrow takes up a little tension before sliding forward. The tail stays attached.
    glide: `17%{transform:translate(${at(-.18)});${ease(".21,.66,.26,1")}}48%{transform:translate(${X},${Y})}88%{transform:translate(0,0)}`,
    // Continuous travel in one direction: loaded from the trailing end, redrawn at the tip.
    trace: `0%{stroke-dashoffset:0}38%{stroke-dashoffset:-.68;${ease(".24,.54,.24,1")}}86%,100%{stroke-dashoffset:-2}`,
    // Fast key travel, a short stop against the switch, then spring release.
    press: `0%{${fall}}26%,38%{transform:translateY(1.25px) scale(.965,.93)}68%{transform:translateY(-.12px) scale(1.005,1.015)}`,
    // Pull back along the flight path before accelerating away.
    launch: `16%{transform:translate(${at(-.28)}) rotate(-4deg);${ease(".22,.58,.24,1")}}49%{transform:translate(${X},${Y}) rotate(2deg)}85%{transform:translate(${at(-.04)})}`,
    // Foreshorten a coin near the top of its arc, land upright, then wobble.
    toss: `0%{${launch}}32%{transform:translateY(-2.75px) rotate(8deg) scaleX(.56);${fall}}56%{transform:translateY(0) rotate(-5deg) scale(1.03,.97)}72%{transform:translateY(-.5px) rotate(3deg) scaleX(.96)}86%{transform:rotate(-1deg)}`,
    // Retained for custom icons authored against the original engine.
    bounce: `0%{${launch}}34%{transform:${lift(1)};${fall}}55%{transform:translateY(0) scale(1.055,.92);${launch}}72%{transform:${lift(.18)} scale(.994,1.014);${fall}}87%{transform:scale(1.01,.99)}`,
    float: `50%{transform:translate(${X},var(--ic-y,-2px))}`,
    // A hinged lid can't travel through its stop.
    tilt: `0%{${launch}}36%,43%{transform:rotate(var(--ic-deg,-18deg));${fall}}72%{transform:rotate(0)}83%{transform:rotate(calc(var(--ic-deg,-18deg) * .055))}`,
    swing: `0%{${launch}}17%{transform:${rot(1)}}40%{transform:${rot(-.62)}}61%{transform:${rot(.31)}}80%{transform:${rot(-.105)}}`,
    wiggle: `0%{${launch}}18%{transform:${rot(1)}}42%{transform:${rot(-.65)}}64%{transform:${rot(.28)}}82%{transform:${rot(-.08)}}`,
    // Only symmetric parts may finish at a nonzero angle.
    turn: `0%{${ease(".32,.03,.19,1")}}74%{transform:rotate(calc(var(--ic-deg,360deg) * 1.018))}96%,100%{transform:rotate(var(--ic-deg,360deg))}`,
    spin: `to{transform:rotate(var(--ic-deg,360deg))}`,
    pop: `0%{${launch}}36%{transform:scale(${S})}67%{transform:scale(${sc(-.2)})}86%{transform:scale(${sc(.05)})}`,
    heartbeat: `0%{${launch}}16%{transform:scale(${S})}32%{transform:scale(.97)}47%{transform:scale(${sc(.64)})}72%{transform:scale(1)}`,
    // Start and finish at rest, including on hover and across loop seams.
    grow: `21%{transform:scale(.52);${launch}}53%{transform:scale(1.09)}74%{transform:scale(.98)}`,
    squash: `26%{transform:scale(1.095,.885)}54%{transform:scale(.965,1.055)}76%{transform:scale(1.01,.986)}`,
    blink: `24%,62%{transform:scaleY(1)}40%,44%{transform:scaleY(.09)}`,
    twinkle: `26%{transform:scale(.62) rotate(-17deg);${launch}}58%{transform:scale(1.14) rotate(7deg)}80%{transform:scale(.98) rotate(-1deg)}`,
    enter: `15%{opacity:0;transform:translate(0,0)}19%{opacity:0;transform:translate(${X},${Y});${fall}}60%{opacity:1;transform:translate(0,0)}75%{transform:translate(${at(.085)})}89%{transform:translate(0,0)}`,
    pulse: `36%{opacity:.22}78%{opacity:1}`,
    draw: `0%,76%{stroke-dashoffset:0}24%{stroke-dashoffset:.7;${ease(".22,.64,.25,1")}}`,
    // Anchored at the hoist. The free edge lifts first and settles in a smaller wave.
    flutter: `0%{${launch}}22%{transform:skewY(-6deg) scaleX(.96)}46%{transform:skewY(3.5deg) scaleX(.985)}68%{transform:skewY(-1.8deg) scaleX(.99)}84%{transform:skewY(.6deg)}`,
  };
  const PARAMS = { x: "px", y: "px", deg: "deg", s: "" };
  const active = ".ic:is(.ic-hover:is(:hover,:focus-visible,[data-ic-playing]),.ic-loop,.ic-play),.ic-trigger:is(:hover,:focus-visible) .ic.ic-hover";
  const BASE =
    ".ic{overflow:visible}" +
    ".ic .ic-a{transform-box:fill-box;transform-origin:center;--ic-delay:0}" +
    ".ic .ic-o{transform-box:view-box}" +
    `:is(${active}) .ic-a{animation-name:var(--ic-name);animation-duration:var(--ic-dur,var(--ic-time));` +
    "animation-timing-function:var(--ic-ease,cubic-bezier(.37,0,.36,1));animation-iteration-count:var(--ic-iter,1);" +
    "animation-delay:calc(var(--ic-delay) * var(--ic-dur,var(--ic-time)) - var(--ic-seek,0s))}" +
    ".ic-loop{--ic-iter:infinite}" +
    ".ic .ic-a-spin{--ic-ease:linear}" +
    "@media (prefers-reduced-motion:reduce){.ic .ic-a{animation:none!important}}";

  const animCss = (a) => `@keyframes ic-${a}{${ANIMS[a]}}.ic .ic-a-${a}{--ic-name:ic-${a}}`;

  // Full stylesheet: load once per page, then render with { css: false }.
  const css = () => BASE + Object.keys(ANIMS).map(animCss).join("");

  function checkMotion(name, m) {
    if (!m.anim) return;
    if (!ANIMS[m.anim]) throw new Error(`${name}: unknown anim "${m.anim}"`);
    for (const k of Object.keys(PARAMS)) if (m[k] !== undefined && typeof m[k] !== "number") throw new Error(`${name}: ${k} must be a number`);
    if (m.dx !== undefined) m = { ...m, x: m.dx };
    if (m.dy !== undefined) m = { ...m, y: m.dy };
    if (["nudge", "shake", "enter", "launch", "glide"].includes(m.anim) && !m.x && !m.y) throw new Error(`${name}: ${m.anim} needs x and/or y`);
  }

  // SVG normalizes pathLength across the entire path, but dash offsets restart at
  // every move. Give independent pen strokes their own length and a small stagger.
  function penStrokes(element) {
    const [kind, tag, a] = element;
    if (a.anim !== "draw" || tag !== "path" || !["l", "c"].includes(kind)) return [element];
    const strokes = a.d.split(/(?=M)/);
    if (strokes.length === 1) return [element];
    return strokes.map((d, i) => [kind, tag, { ...a, d, delay: (a.delay || 0) + i * .05 }]);
  }

  function define(category, icons, { strokeScale = 1 } = {}) {
    for (const [name, icon] of Object.entries(icons)) {
      if (ICONS[name]) throw new Error(`duplicate icon "${name}"`);
      const els = icon.els.flatMap(penStrokes);
      for (const [kind, tag, a] of els) {
        if (!"slckdg".includes(kind)) throw new Error(`${name}: bad kind "${kind}"`);
        checkMotion(name, motionOf(tag, a).m);
      }
      checkMotion(name, icon);
      const parts = [icon, ...els.map((e) => e[2])].filter((p) => p.anim);
      const duration = icon.anim === "press" ? durations.press : Math.max(...parts.map((p) => durations[p.anim]));
      if (!Number.isFinite(duration)) throw new Error(`${name}: missing motion duration`);
      ICONS[name] = { ...icon, els, category, duration, strokeScale };
    }
  }

  // Split an element's attrs into motion params and SVG attributes. <rect> keeps x/y as its position.
  function motionOf(tag, a) {
    const { anim, origin, delay, deg, s, dx, dy, weight = 1, ...rest } = a;
    const m = { anim, origin, delay, deg, s, x: dx, y: dy };
    if (tag !== "rect") {
      if (dx === undefined && rest.x !== undefined) { m.x = rest.x; delete rest.x; }
      if (dy === undefined && rest.y !== undefined) { m.y = rest.y; delete rest.y; }
    }
    return { m, rest, weight };
  }

  let n = 0;
  // Options: variant "line"|"fill", stroke (px on the 24 grid), size, gap, trigger "hover"|"loop"|"play"|"none",
  // css (embed this icon's animation styles; pass false if css() is already on the page), id, title.
  function svg(name, opts = {}) {
    const icon = ICONS[name];
    if (!icon) throw new Error(`unknown icon "${name}"`);
    const { variant = "line", stroke = defaultStroke, size = 24, gap = 1.5, trigger = "hover", css: embed = true, title } = opts;
    const id = opts.id || `ic-${name}-${variant}-${++n}`;
    const fill = variant === "fill" && !icon.art;
    const used = new Set();

    const attrs = (o) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(" ");
    const wrap = (inner, m) => {
      if (!m.anim || trigger === "none") return inner;
      used.add(m.anim);
      const style = [
        m === icon && icon.art && `--ic-time:${icon.duration}ms`,
        m.origin && `transform-origin:${m.origin.split(" ").map((v) => v + "px").join(" ")}`,
        m.delay && `--ic-delay:${+(m.delay / .9).toFixed(4)}`,
        ...Object.entries(PARAMS).filter(([k]) => m[k] !== undefined).map(([k, u]) => `--ic-${k}:${m[k]}${u}`),
      ].filter(Boolean).join(";");
      return `<g class="ic-a ic-a-${m.anim}${m.origin ? " ic-o" : ""}"${style ? ` style="${style}"` : ""}>${inner}</g>`;
    };
    const W = "#fff", B = "#000";

    // Scale the pen, including local detail strokes and knockout outlines.
    // The gap is a separate distance and must not scale with the pen.
    const base = `var(--ic-stroke,${stroke}px)`;
    const penWidth = (ratio) => ratio === 1 ? base : `calc(${base} * ${+ratio.toFixed(4)})`;
    const pen = penWidth(icon.strokeScale);
    const body = icon.els.map(([kind, tag, a]) => {
      const { m, rest, weight } = motionOf(tag, a);
      const { anim } = m;
      if (anim === "draw" || anim === "trace") Object.assign(rest, { pathLength: 1, "stroke-dasharray": 1 });
      const width = weight === 1 ? pen : penWidth(icon.strokeScale * weight);
      if (weight !== 1) rest.style = `stroke-width:${width}`;
      const el = (paint) => `<${tag} ${attrs({ ...rest, ...paint })}/>`;
      let out;
      if (kind === "k")
        out = el({ fill: B, stroke: B, style: `stroke-width:calc(${width} + 2 * var(--ic-gap,${gap}px))` }) +
          el(fill ? { fill: W, stroke: W } : { stroke: W });
      // tiny circles are dots: a stroked r≤1.25 circle leaves a pinhole/seam in some renderers, so draw a
      // zero-length round-capped line instead, as wide as the circle would be (2r + stroke)
      else if (kind === "s" && tag === "circle" && +rest.r <= 1.25)
        out = `<path d="M${rest.cx} ${rest.cy}h0" stroke="${W}" stroke-linecap="round" style="stroke-width:calc(${width} + ${2 * rest.r}px)"${rest.transform ? ` transform="${rest.transform}"` : ""}/>`;
      else if (kind === "s") out = el(fill ? { fill: W, stroke: W } : { stroke: W });
      else if (kind === "c") out = el({ stroke: fill ? B : W });
      else if (kind === "d") out = el({ fill: fill ? B : W, stroke: "none" });
      else if (kind === "g") out = fill ? el({ stroke: B }) : "";
      else out = el({ stroke: W });
      return wrap(out, m);
    }).join("");
    // Full-color art shares the same per-instance mask and motion infrastructure.
    const root = icon.art || icon.anim === "sheen" ? body : wrap(body, icon);
    // A sheen shades the mask itself, so it also works on colored backgrounds.
    const sheen = icon.anim === "sheen" && trigger !== "none"
      ? wrap('<path d="M-6 0H-1L-8 24H-13Z" fill="#000" opacity=".32" stroke="none"/>', icon)
      : "";
    const paint = icon.art
      ? wrap(`<g mask="url(#${id})">${icon.art}</g>`, icon)
      : `<rect x="-6" y="-6" width="36" height="36" fill="currentColor" mask="url(#${id})"/>`;

    // The mask and paint area extend past the 24 box so motion never clips.
    const cls = `ic${trigger !== "none" ? ` ic-${trigger}` : ""}`;
    const style = embed && used.size ? `<style>${BASE}${[...used].map(animCss).join("")}</style>` : "";
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" overflow="visible"` +
      `${title ? ` role="img" aria-label="${title}"` : ` aria-hidden="true"`}>${title ? `<title>${title}</title>` : ""}${style}` +
      `<mask id="${id}" maskUnits="userSpaceOnUse" x="-6" y="-6" width="36" height="36"><rect x="-6" y="-6" width="36" height="36" fill="#000"/>` +
      `<g fill="none" style="--ic-time:${icon.duration}ms;stroke-width:${pen}" stroke-linecap="round" stroke-linejoin="round">${root}${sheen}</g></mask>` +
      paint + "</svg>"
    );
  }

  const api = { ICONS, ANIMS, define, svg, css, defaultStroke, roundRect, get names() { return Object.keys(ICONS); } };
  globalThis.Icons = api;
  if (typeof module !== "undefined") module.exports = api;
})();

;(function () {
// Actions: more arrows, chevrons, boxed actions. Arrow heads match arrows.js (5-unit straight heads,
// 4.5 on corner arrows, 4.25 arms on curved ones).
(function () {
  const f = (v) => +v.toFixed(2);
  // Closed polygon with every corner filleted by an arc: pts = [[x, y, radius], ...].
  // Fillets that don't fit an edge are scaled down to share it, so tips are always soft nubs.
  const soft = (pts) => {
    const n = pts.length;
    const c = pts.map(([x, y, r], i) => {
      const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - x, py - y), l2 = Math.hypot(nx - x, ny - y);
      const u1 = [(px - x) / l1, (py - y) / l1], u2 = [(nx - x) / l2, (ny - y) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      return { x, y, u1, u2, l2, tan: Math.tan(half), t: r / Math.tan(half), sweep: u1[0] * u2[1] - u1[1] * u2[0] < 0 ? 1 : 0 };
    });
    const k = c.map(() => 1);
    c.forEach((p, i) => {
      const q = c[(i + 1) % n], sc = Math.min(1, p.l2 / (p.t + q.t));
      k[i] = Math.min(k[i], sc); k[(i + 1) % n] = Math.min(k[(i + 1) % n], sc);
    });
    return c.map((p, i) => {
      const t = p.t * k[i], r = f(t * p.tan);
      const a = [p.x + p.u1[0] * t, p.y + p.u1[1] * t], b = [p.x + p.u2[0] * t, p.y + p.u2[1] * t];
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${r} ${r} 0 0 ${p.sweep} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Rounded rect as a path (x/y attrs are reserved for motion params).
  const rr = Icons.roundRect;
  // Circular arrow around (cx, cy) from angle a0 to a1 (degrees, y-down; a1 > a0 = clockwise),
  // 90° open head at a1 aimed along the chord of the last 25° so it follows the curve.
  const pt = (a, r, cx, cy) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const arc = (a0, a1, r = 8, len = 4.25, cx = 12, cy = 12) => {
    const [x0, y0] = pt(a0, r, cx, cy), [x1, y1] = pt(a1, r, cx, cy), cw = a1 > a0;
    const [xb, yb] = pt(a1 - (cw ? 25 : -25), r, cx, cy);
    const m = Math.hypot(x1 - xb, y1 - yb), vx = (xb - x1) / m, vy = (yb - y1) / m, c = Math.SQRT1_2;
    const arm = (s) => `${f(x1 + len * c * (vx - s * vy))} ${f(y1 + len * c * (s * vx + vy))}`;
    return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${cw ? 1 : 0} ${f(x1)} ${f(y1)}` +
      `M${arm(1)}L${f(x1)} ${f(y1)}L${arm(-1)}`;
  };

  const N = (x, y, delay) => ({ anim: "glide", x, y, ...(delay ? { delay } : {}) });
  const SQ = rr(3.5, 3.5, 17, 17, 5);
  const STEP = [[4.5, 5, 1.5], [4.5, 19, 1.5], [15, 12, 1.5]];
  const flipX = (pts) => pts.map(([x, y, r]) => [24 - x, y, r]);
  // Open tray leaves the full arrowhead clear during travel.
  const BOX = "M3.5 11.5v5a3.5 3.5 0 0 0 3.5 3.5h10a3.5 3.5 0 0 0 3.5-3.5v-5";
  const ARCHIVE_BODY = "M4.5 9h15v8a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3Z";
  const ARCHIVE_LID = "M4.5 4h15A1.5 1.5 0 0 1 21 5.5v2A1.5 1.5 0 0 1 19.5 9h-15A1.5 1.5 0 0 1 3 7.5v-2A1.5 1.5 0 0 1 4.5 4Z";

  Icons.define("actions", {
    "arrow-up-left": { els: [["l", "path", { d: "M17.5 17.5L7.0 7.0M15 6.5h-6.5q-2 0 -2 2v6.5", ...N(-2.25, -2.25) }]] },
    "arrow-down-right": { els: [["l", "path", { d: "M6.5 6.5L17.0 17.0M9 17.5h6.5q2 0 2 -2v-6.5", ...N(2.25, 2.25) }]] },
    // two halves overlap in the middle, so pulling apart stretches the shaft without a gap
    "arrow-left-right": {
      els: [
        ["l", "path", { d: "M14 12H4.5M9.5 7l-5 5 5 5", ...N(-2, 0) }],
        ["l", "path", { d: "M10 12h9.5M14.5 7l5 5-5 5", ...N(2, 0) }],
      ],
    },
    "arrow-up-down": {
      els: [
        ["l", "path", { d: "M12 14V4.5M7 9.5l5-5 5 5", ...N(0, -2) }],
        ["l", "path", { d: "M12 10v9.5M7 14.5l5 5 5-5", ...N(0, 2) }],
      ],
    },
    "corner-up-left": { els: [["l", "path", { d: "M19 19.5v-6a4 4 0 0 0-4-4H4.5M9 5L4.5 9.5 9 14", ...N(-2.5, 0) }]] },
    "corner-up-right": { els: [["l", "path", { d: "M5 19.5v-6a4 4 0 0 1 4-4h10.5M15 5l4.5 4.5L15 14", ...N(2.5, 0) }]] },
    "corner-down-left": { els: [["l", "path", { d: "M19 4.5v6a4 4 0 0 1-4 4H4.5M9 10l-4.5 4.5L9 19", ...N(-2.5, 0) }]] },

    // leading chevron goes first, the trailing one follows
    "chevrons-up": {
      els: [
        ["l", "path", { d: "M6.5 18.25l4-4q1.5-1.5 3 0l4 4", ...N(0, -2.5, 0.08) }],
        ["l", "path", { d: "M6.5 11.25l4-4q1.5-1.5 3 0l4 4", ...N(0, -2.5) }],
      ],
    },
    "chevrons-down": {
      els: [
        ["l", "path", { d: "M6.5 5.75l4 4q1.5 1.5 3 0l4-4", ...N(0, 2.5, 0.08) }],
        ["l", "path", { d: "M6.5 12.75l4 4q1.5 1.5 3 0l4-4", ...N(0, 2.5) }],
      ],
    },
    // chevron runs up to the wall, the wall gives a little
    "chevron-first": {
      els: [
        ["l", "path", { d: "M17.5 6l-4.5 4.5q-1.5 1.5 0 3l4.5 4.5", ...N(-2, 0) }],
        ["l", "path", { d: "M6.5 6v12", ...N(-1, 0, 0.1) }],
      ],
    },
    "chevron-last": {
      els: [
        ["l", "path", { d: "M6.5 6l4.5 4.5q1.5 1.5 0 3l-4.5 4.5", ...N(2, 0) }],
        ["l", "path", { d: "M17.5 6v12", ...N(1, 0, 0.1) }],
      ],
    },
    "reply-all": {
      els: [
        ["l", "path", { d: "M7.5 5L3 9.5 7.5 14", ...N(-2, 0) }],
        ["l", "path", { d: "M14 5L9.5 9.5 14 14M9.5 9.5H14a6 6 0 0 1 6 6v4", ...N(-2, 0, 0.08) }],
      ],
    },
    // a bar marks where you were; the triangle steps off, the bar follows
    "step-forward": {
      els: [
        ["s", "path", { d: soft(STEP.map(([x, y, r]) => [x + 5, y, r])), ...N(2.5, 0) }],
        ["l", "path", { d: "M4.5 5v14", ...N(1.5, 0, 0.12) }],
      ],
    },
    "step-back": {
      els: [
        ["s", "path", { d: soft(flipX(STEP.map(([x, y, r]) => [x + 5, y, r]))), ...N(-2.5, 0) }],
        ["l", "path", { d: "M19.5 5v14", ...N(-1.5, 0, 0.12) }],
      ],
    },

    "check-check": {
      els: [
        ["l", "path", { d: "M3 12.5l4.5 4.5L17 7.5", anim: "draw" }],
        ["l", "path", { d: "M13.25 16.25l.75.75 7-7", anim: "draw", delay: 0.18 }],
      ],
    },
    "filter-x": {
      els: [
        ["s", "path", { d: "M5 5.25h10.5c1.6 0 2.4 1.9 1.3 3.1l-4.25 4.5q-.8.85-.8 2V17q0 1.1-1.1 1.55l-1 .4A1.4 1.4 0 0 1 7.75 17.6v-3q0-1.1-.7-2L3.6 8.2c-1-1.25-.2-2.95 1.4-2.95Z", anim: "squash", origin: "10 18", delay: 0.1 }],
        ["l", "path", { d: "M16.25 14.25l4.5 4.5M20.75 14.25l-4.5 4.5", anim: "turn", deg: 90, origin: "18.5 16.5" }],
      ],
    },
    delete: {
      anim: "press", origin: "12 18",
      els: [
        ["s", "path", { d: soft([[3, 12, 2], [8.5, 5, 2.5], [21, 5, 3.5], [21, 19, 3.5], [8.5, 19, 2.5]]) }],
        ["c", "path", { d: "M12 9.5l5 5M17 9.5l-5 5", anim: "turn", deg: 90, origin: "14.5 12" }],
      ],
    },
    // old box top-left, new box bottom-right, arrows trade places along the circle
    replace: {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 6.5, 6.5, 2.25) }],
        ["s", "path", { d: rr(14, 14, 6.5, 6.5, 2.25) }],
        ["l", "path", { d: arc(-80, -12, 7.5, 3.5), ...N(0.4, 1.25) }],
        ["l", "path", { d: arc(100, 168, 7.5, 3.5), ...N(-0.4, -1.25) }],
      ],
    },
    import: {
      els: [
        ["l", "path", { d: "M12 3.5v10.25M8 9.75l4 4 4-4", anim: "glide", y: 1.9 }],
        ["l", "path", { d: BOX, anim: "squash", origin: "12 20", delay: 0.21 }],
      ],
    },
    export: {
      els: [
        ["l", "path", { d: "M12 13.75V3.5M8 7.5l4-4 4 4", anim: "glide", y: -2 }],
        ["l", "path", { d: BOX, anim: "squash", origin: "12 20" }],
      ],
    },
    "archive-restore": {
      els: [
        ["s", "path", { d: ARCHIVE_BODY }],
        ["c", "path", { d: "M12 17.25V12.5M9.75 14.75L12 12.5l2.25 2.25", ...N(0, -1, 0.1) }],
        ["k", "path", { d: ARCHIVE_LID, anim: "lift", y: -2.5, origin: "12 9" }],
      ],
    },
    "copy-check": {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 12, 12, 3.75), ...N(-1.5, -1.5) }],
        ["k", "path", { d: rr(8.5, 8.5, 12, 12, 3.75) }],
        ["c", "path", { d: "M11.75 14.75l2 2 3.75-3.75", anim: "draw", delay: 0.12 }],
      ],
    },
    "plus-square": {
      els: [
        ["s", "path", { d: SQ }],
        ["c", "path", { d: "M12 8v8M8 12h8", anim: "turn", deg: 90, origin: "12 12" }],
      ],
    },
    "minus-square": {
      els: [
        ["s", "path", { d: SQ }],
        ["c", "path", { d: "M8 12h8", anim: "draw" }],
      ],
    },
    "x-square": {
      els: [
        ["s", "path", { d: SQ }],
        ["c", "path", { d: "M9.25 9.25l5.5 5.5M14.75 9.25l-5.5 5.5", anim: "turn", deg: 90, origin: "12 12" }],
      ],
    },
    // mirror of refresh: two arcs 180° apart, half turn back lands on the rest pose
    "refresh-ccw": {
      anim: "turn",
      deg: -180,
      origin: "12 12",
      els: [
        ["l", "path", { d: arc(355, 215) }],
        ["l", "path", { d: arc(175, 35) }],
      ],
    },
    // loop round clockwise, then shoot off along the top
    "iteration-cw": {
      anim: "tilt",
      deg: 20,
      origin: "10 13.5",
      els: [["l", "path", { d: "M16.4 14.63A6.5 6.5 0 1 1 10 7h10.5M16.5 3l4 4-4 4", ...N(1.5, 0) }]],
    },
    // pointer taps in toward the click point, the rays burst out from it
    "mouse-pointer-click": {
      els: [
        ["s", "path", { d: soft([[8, 8, 1.75], [19.5, 16.25, 1.5], [14.25, 16.25, 0.75], [16.25, 20.25, 1.25], [13.25, 21, 1.25], [11.25, 17, 0.75], [8, 20, 1.5]]), ...N(-1, -1) }],
        ["l", "path", { d: "M8 3v2", anim: "pop", s: 1.3, origin: "8 8", delay: 0.14 }],
        ["l", "path", { d: "M4.5 4.5L6 6", anim: "pop", s: 1.3, origin: "8 8", delay: 0.18 }],
        ["l", "path", { d: "M3 8h2", anim: "pop", s: 1.3, origin: "8 8", delay: 0.22 }],
      ],
    },
  });
})();

})();
;(function () {
// Arrows, chevrons, rotations. All strokes are open `l` glyphs unless they sit in a container.
{
  // Circular arrow around (12,12): arc from angle a0 to a1 (degrees, SVG y-down; a1 > a0 = clockwise)
  // with a 90° open head at a1, aimed along the chord of the last 25° so it follows the curve.
  const pt = (a, r) => [12 + r * Math.cos((a * Math.PI) / 180), 12 + r * Math.sin((a * Math.PI) / 180)];
  const f = (n) => +n.toFixed(2);
  const arc = (a0, a1, r = 8, len = 4.25) => {
    const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r), cw = a1 > a0;
    const [xb, yb] = pt(a1 - (cw ? 25 : -25), r);
    const m = Math.hypot(x1 - xb, y1 - yb), vx = (xb - x1) / m, vy = (yb - y1) / m, c = Math.SQRT1_2;
    const arm = (s) => `${f(x1 + len * c * (vx - s * vy))} ${f(y1 + len * c * (s * vx + vy))}`;
    return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${cw ? 1 : 0} ${f(x1)} ${f(y1)}` +
      `M${arm(1)}L${f(x1)} ${f(y1)}L${arm(-1)}`;
  };

  const N = (dx, dy) => ({ anim: "glide", x: dx, y: dy });
  Icons.define("arrows", {
    "arrow-up": { els: [["l", "path", { d: "M12 19.5V5.25M7 9.5l3.75-3.75q1.25-1.25 2.5 0L17 9.5", ...N(0, -3) }]] },
    "arrow-down": { els: [["l", "path", { d: "M12 4.5v14.25M7 14.5l3.75 3.75q1.25 1.25 2.5 0L17 14.5", ...N(0, 3) }]] },
    "arrow-left": { els: [["l", "path", { d: "M19.5 12H5.25M9.5 7l-3.75 3.75q-1.25 1.25 0 2.5L9.5 17", ...N(-3, 0) }]] },
    "arrow-right": { els: [["l", "path", { d: "M4.5 12h14.25M14.5 7l3.75 3.75q1.25 1.25 0 2.5L14.5 17", ...N(3, 0) }]] },
    "arrow-up-right": { els: [["l", "path", { d: "M6.5 17.5L17.0 7.0M9 6.5h6.5q2 0 2 2v6.5", ...N(2.25, -2.25) }]] },
    "arrow-down-left": { els: [["l", "path", { d: "M17.5 6.5L7.0 17.0M15 17.5h-6.5q-2 0 -2 -2v-6.5", ...N(-2.25, 2.25) }]] },

    "chevron-up": { els: [["l", "path", { d: "M6 14.75l4.5-4.5q1.5-1.5 3 0l4.5 4.5", ...N(0, -2.5) }]] },
    "chevron-down": { els: [["l", "path", { d: "M6 9.25l4.5 4.5q1.5 1.5 3 0l4.5-4.5", ...N(0, 2.5) }]] },
    "chevron-left": { els: [["l", "path", { d: "M14.75 6l-4.5 4.5q-1.5 1.5 0 3l4.5 4.5", ...N(-2.5, 0) }]] },
    "chevron-right": { els: [["l", "path", { d: "M9.25 6l4.5 4.5q1.5 1.5 0 3l-4.5 4.5", ...N(2.5, 0) }]] },
    "chevrons-up-down": {
      els: [
        ["l", "path", { d: "M7.5 9l3.25-3.25q1.25-1.25 2.5 0L16.5 9", ...N(0, -2) }],
        ["l", "path", { d: "M7.5 15l3.25 3.25q1.25 1.25 2.5 0L16.5 15", ...N(0, 2) }],
      ],
    },
    // leading chevron goes first, the trailing one follows
    "chevron-double-right": {
      els: [
        ["l", "path", { d: "M5.75 6.5l4 4q1.5 1.5 0 3l-4 4", ...N(2.5, 0), delay: 0.08 }],
        ["l", "path", { d: "M12.75 6.5l4 4q1.5 1.5 0 3l-4 4", ...N(2.5, 0) }],
      ],
    },
    "chevron-double-left": {
      els: [
        ["l", "path", { d: "M18.25 6.5l-4 4q-1.5 1.5 0 3l4 4", ...N(-2.5, 0), delay: 0.08 }],
        ["l", "path", { d: "M11.25 6.5l-4 4q-1.5 1.5 0 3l4 4", ...N(-2.5, 0) }],
      ],
    },

    "arrow-circle-left": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M16.25 12h-8.5M11.25 8.5L7.75 12l3.5 3.5", ...N(-1.5, 0) }],
      ],
    },
    "arrow-circle-down": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M12 7.75v8.5M8.5 12.75L12 16.25l3.5-3.5", ...N(0, 1.5) }],
      ],
    },
    "arrow-circle-right": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M7.75 12h8.5M12.75 8.5L16.25 12l-3.5 3.5", ...N(1.5, 0) }],
      ],
    },
    "arrow-circle-up": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M12 16.25v-8.5M8.5 11.25L12 7.75l3.5 3.5", ...N(0, -1.5) }],
      ],
    },

    // two arcs are 180° apart, so a half turn lands on the rest pose
    refresh: {
      anim: "turn",
      deg: 180,
      origin: "12 12",
      els: [
        ["l", "path", { d: arc(185, 325) }],
        ["l", "path", { d: arc(5, 145) }],
      ],
    },
    "rotate-left": { anim: "tilt", deg: -30, origin: "12 12", els: [["l", "path", { d: arc(145, -145) }]] },
    "rotate-right": { anim: "tilt", deg: 30, origin: "12 12", els: [["l", "path", { d: arc(35, 325) }]] },
    // rock back around the curve's centre while the whole hook pulls toward the head
    undo: {
      anim: "tilt",
      deg: -25,
      origin: "14.5 14",
      els: [["l", "path", { d: "M9 4.5L4.5 9 9 13.5M4.5 9h10a5 5 0 0 1 0 10H11", ...N(-1.5, 0) }]],
    },
    redo: {
      anim: "tilt",
      deg: 25,
      origin: "9.5 14",
      els: [["l", "path", { d: "M15 4.5L19.5 9 15 13.5M19.5 9h-10a5 5 0 0 0 0 10H13", ...N(1.5, 0) }]],
    },
    repeat: {
      els: [
        ["l", "path", { d: "M4.5 11.5V10A3.5 3.5 0 0 1 8 6.5h11.5M16.25 3.25l3.25 3.25-3.25 3.25", ...N(2.5, 0) }],
        ["l", "path", { d: "M19.5 12.5V14a3.5 3.5 0 0 1-3.5 3.5H4.5M7.75 20.75L4.5 17.5l3.25-3.25", ...N(-2.5, 0) }],
      ],
    },
    shuffle: {
      els: [
        ["l", "path", { d: "M3.5 7h2.25c1.5 0 2.6.65 3.4 1.8l4.7 6.4c.8 1.15 1.9 1.8 3.4 1.8h2.25M16.75 13.75L20 17l-3.25 3.25", ...N(2.5, 0) }],
        ["l", "path", { d: "M3.5 17h2.25c1.5 0 2.6-.65 3.4-1.8l4.7-6.4C14.65 7.65 15.75 7 17.25 7h2.25M16.75 3.75L20 7l-3.25 3.25", ...N(2.5, 0), delay: 0.1 }],
      ],
    },
    "swap-horizontal": {
      els: [
        ["l", "path", { d: "M4.5 7.5h15M16 4l3.5 3.5L16 11", ...N(2.5, 0) }],
        ["l", "path", { d: "M19.5 16.5h-15M8 13l-3.5 3.5L8 20", ...N(-2.5, 0) }],
      ],
    },
    "swap-vertical": {
      els: [
        ["l", "path", { d: "M7.5 19.5v-15M4 8l3.5-3.5L11 8", ...N(0, -2.5) }],
        ["l", "path", { d: "M16.5 4.5v15M13 16l3.5 3.5L20 16", ...N(0, 2.5) }],
      ],
    },
    expand: {
      els: [
        ["l", "path", { d: "M14 4h6v6M20 4l-6 6", ...N(1.75, -1.75) }],
        ["l", "path", { d: "M10 20H4v-6M4 20l6-6", ...N(-1.75, 1.75) }],
      ],
    },
    collapse: {
      els: [
        ["l", "path", { d: "M14 4v6h6M14 10l6-6", ...N(-1.25, 1.25) }],
        ["l", "path", { d: "M10 20v-6H4M10 14l-6 6", ...N(1.25, -1.25) }],
      ],
    },
    move: {
      els: [
        ["l", "path", { d: "M12 10V3.5M9 6.5l3-3 3 3", ...N(0, -2) }],
        ["l", "path", { d: "M12 14v6.5M9 17.5l3 3 3-3", ...N(0, 2) }],
        ["l", "path", { d: "M10 12H3.5M6.5 9l-3 3 3 3", ...N(-2, 0) }],
        ["l", "path", { d: "M14 12h6.5M17.5 9l3 3-3 3", ...N(2, 0) }],
      ],
    },
    // arrow pushes its way; bars grow out from their left ends in reading order
    "sort-ascending": {
      els: [
        ["l", "path", { d: "M7.5 19.5v-15M4.25 7.75L7.5 4.5l3.25 3.25", ...N(0, -2.5) }],
        ["l", "path", { d: "M14 6.5h3", anim: "grow", origin: "14 6.5" }],
        ["l", "path", { d: "M14 12h4.75", anim: "grow", origin: "14 12", delay: 0.08 }],
        ["l", "path", { d: "M14 17.5h6.5", anim: "grow", origin: "14 17.5", delay: 0.16 }],
      ],
    },
    "sort-descending": {
      els: [
        ["l", "path", { d: "M7.5 4.5v15M4.25 16.25L7.5 19.5l3.25-3.25", ...N(0, 2.5) }],
        ["l", "path", { d: "M14 6.5h6.5", anim: "grow", origin: "14 6.5" }],
        ["l", "path", { d: "M14 12h4.75", anim: "grow", origin: "14 12", delay: 0.08 }],
        ["l", "path", { d: "M14 17.5h3", anim: "grow", origin: "14 17.5", delay: 0.16 }],
      ],
    },
    "external-link": {
      els: [
        ["l", "path", { d: "M10.5 6H8a4 4 0 0 0-4 4v6a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4v-2.5" }],
        ["l", "path", { d: "M11.5 12.5L20 4M14.5 4H20v5.5", ...N(2, -2) }],
      ],
    },
    "corner-down-right": { els: [["l", "path", { d: "M5 4.5v6a4 4 0 0 0 4 4h10.5M15 10l4.5 4.5L15 19", ...N(2.5, 0) }]] },
    return: { els: [["l", "path", { d: "M19 4.5v6a4 4 0 0 1-4 4H4.5M9 10l-4.5 4.5L9 19", ...N(-2.5, 0) }]] },
  });
}

})();
;(function () {
// Brands: languages & frameworks as simplified, soft re-drawings of each well-known motif.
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
  const pt = (cx, cy, rx, ry, deg) => [f(cx + rx * Math.cos(rad(deg))), f(cy + ry * Math.sin(rad(deg)))];
  const rot = (pts, deg, cx = 12, cy = 12) => pts.map(([x, y, r]) => {
    const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
    return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, r];
  });
  const turn180 = (pts) => pts.map(([x, y, r]) => [24 - x, 24 - y, r]);

  // ---- letterforms (soft geometric strokes, sized for a 24px badge) ----
  // S: two stacked elliptic bowls, top one opening right, bottom one opening left.
  const S = (cx, top, rx, h) => {
    const ry = h / 4, c1 = top + ry, c2 = top + 3 * ry;
    const [ax, ay] = pt(cx, c1, rx, ry, -38), [bx, by] = pt(cx, c2, rx, ry, 142);
    return `M${ax} ${ay}A${rx} ${ry} 0 1 0 ${cx} ${top + 2 * ry}A${rx} ${ry} 0 1 1 ${bx} ${by}`;
  };
  // J: stem with a round hook to the left.
  const J = (x, top, bottom, r) => `M${x} ${top}V${bottom - r}a${r} ${r} 0 0 1-${2 * r} 0`;
  // C: circle arc opening right (±open degrees).
  const C = (cx, cy, r, open = 48) => {
    const [ax, ay] = pt(cx, cy, r, r, -open), [bx, by] = pt(cx, cy, r, r, open);
    return `M${ax} ${ay}A${r} ${r} 0 1 0 ${bx} ${by}`;
  };
  const plus = (cx, cy, a) => `M${cx - a} ${cy}h${2 * a}M${cx} ${cy - a}v${2 * a}`;

  // ---- shared containers ----
  const BADGE = rr(3.5, 3.5, 17, 17, 4);
  // pointy-top hexagon (C family, node)
  const HEX = soft(Array.from({ length: 6 }, (_, i) => [...pt(12, 12, 9.5, 9.5, -90 + i * 60), 2.5]));
  // html/css: flat-topped shield narrowing to a soft keel
  const SHIELD = soft([[3.75, 3, 2], [20.25, 3, 2], [18.75, 18.75, 2], [12, 21, 3], [5.25, 18.75, 2]]);

  // Write the letters inside each badge in reading order.
  const letter = (d, delay = 0) => ["c", "path", { d, anim: "draw", delay }];

  // ---- python: two interlocking snakes, one the 180° turn of the other ----
  const SNAKE = [[7.5, 3, 2.5], [13.5, 3, 2.5], [13.5, 10.5, 2], [7.5, 10.5, 1.25], [7.5, 16, 2], [3, 16, 2], [3, 7, 2], [7.5, 7, 1.25]];

  // ---- rust: 8-tooth gear ----
  const GEAR = soft(Array.from({ length: 8 }, (_, i) => {
    const a = i * 45 - 90;
    return [[...pt(12, 12, 7.25, 7.25, a - 15), 0.75], [...pt(12, 12, 9, 9, a - 8), 0.9], [...pt(12, 12, 9, 9, a + 8), 0.9], [...pt(12, 12, 7.25, 7.25, a + 15), 0.75]];
  }).flat());

  // ---- svelte: S-shaped ribbon (constant width) built from two concentric arc pairs ----
  const svelte = () => {
    const R = 3.5, w = 1.75, Ro = R + w, Ri = R - w, ct = 8.5, cb = 15.5, a = -30;
    const P = (cy, r, deg) => pt(12, cy, r, r, deg).join(" ");
    return `M${P(ct, Ro, a)}A${Ro} ${Ro} 0 1 0 12 ${ct + Ro}A${Ri} ${Ri} 0 1 1 ${P(cb, Ri, 180 + a)}` +
      `A${w} ${w} 0 0 0 ${P(cb, Ro, 180 + a)}A${Ro} ${Ro} 0 1 0 12 ${cb - Ro}A${Ri} ${Ri} 0 1 1 ${P(ct, Ri, a)}A${w} ${w} 0 0 0 ${P(ct, Ro, a)}Z`;
  };

  // ---- tailwind: a fat tilde, hump then dip, thickest mid-way, round ends ----
  const wave = (x0, y0, w, A) => {
    const N = 24, top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, bx = x0 + w * t, by = y0 - A * Math.sin(2 * Math.PI * t);
      const tx = w, ty = -2 * Math.PI * A * Math.cos(2 * Math.PI * t), l = Math.hypot(tx, ty);
      const h = 1.5 + 0.5 * Math.sin(Math.PI * t), nx = ty / l, ny = -tx / l;
      top.push(`${f(bx + nx * h)} ${f(by + ny * h)}`);
      bot.unshift(`${f(bx - nx * h)} ${f(by - ny * h)}`);
    }
    return `M${top.join("L")}A1.5 1.5 0 0 1 ${bot.join("L")}A1.5 1.5 0 0 1 ${top[0]}Z`;
  };

  // ---- docker: little containers riding the whale ----
  const crate = (cx, cy, delay) => ["s", "path", { d: rr(cx - 1, cy - 1, 2, 2, 0.5), anim: "lift", y: -1.25, origin: `${cx} ${cy + 1}`, delay }];

  // ---- android ----
  const AY = -1.75; // lift the whole head so head + antennae sit centred
  const dome = () => {
    const cy = 19 + AY, R = 8.5, r = 1.5, xc = Math.sqrt((R - r) ** 2 - r * r);
    const tx = (R / (R - r)) * xc, ty = cy - (R / (R - r)) * r;
    return `M${f(12 - xc)} ${f(cy)}A${r} ${r} 0 0 1 ${f(12 - tx)} ${f(ty)}A${R} ${R} 0 0 1 ${f(12 + tx)} ${f(ty)}A${r} ${r} 0 0 1 ${f(12 + xc)} ${f(cy)}Z`;
  };
  const antenna = (side, delay) => {
    const [bx, by] = pt(12, 19 + AY, 8.5, 8.5, -90 + side * 32), [tx, ty] = pt(12, 19 + AY, 12, 12, -90 + side * 32);
    return ["l", "path", { d: `M${bx} ${by}L${tx} ${ty}`, anim: "wiggle", deg: 14 * side, origin: `${bx} ${by}`, delay }];
  };

  Icons.define("brands", {
    javascript: {
      els: [
        ["s", "path", { d: BADGE }],
        letter(J(10.25, 8, 16, 1.75)),
        letter(S(15.25, 8, 2.25, 8), .1),
      ],
    },
    typescript: {
      els: [
        ["s", "path", { d: BADGE }],
        letter("M6.25 8h5M8.75 8v8"),
        letter(S(15.25, 8, 2.25, 8), .1),
      ],
    },
    python: {
      // the two snakes chase each other half a turn
      anim: "turn",
      deg: 180,
      origin: "12 12",
      els: [
        ["s", "path", { d: soft(SNAKE) }],
        ["s", "path", { d: soft(turn180(SNAKE)) }],
        ["d", "circle", { cx: 10.25, cy: 6, r: 1 }],
        ["d", "circle", { cx: 13.75, cy: 18, r: 1 }],
      ],
    },
    rust: {
      els: [
        ["s", "path", { d: GEAR, anim: "turn", deg: 45, origin: "12 12" }],
        ["c", "path", { d: "M9.75 15.75V8.5h3a1.75 1.75 0 0 1 0 3.5h-3M12.25 12l2.5 3.75" }],
      ],
    },
    go: {
      els: [
        ["l", "path", { d: "M6.25 9.5H3M6.25 14.5H4.5", anim: "draw", delay: 0.05 }],
        ["l", "path", { d: (() => { const [ax, ay] = pt(11, 12, 2.6, 3.75, -50); return `M${ax} ${ay}A2.6 3.75 0 1 0 13.6 12H11.5`; })(), anim: "nudge", x: 2 }],
        ["l", "ellipse", { cx: 18.25, cy: 12, rx: 2.6, ry: 3.75, anim: "nudge", x: 2, delay: 0.06 }],
      ],
    },
    java: {
      els: [
        ["l", "path", { d: "M8 6.25c-.9-1 .9-2 0-3.25", anim: "enter", y: 1.75 }],
        ["l", "path", { d: "M12.5 6.25c-.9-1 .9-2 0-3.25", anim: "enter", y: 1.75, delay: 0.12 }],
        ["s", "path", { d: "M6.25 9h8a1.25 1.25 0 0 1 1.25 1.25v3a4.5 4.5 0 0 1-4.5 4.5h-1.5A4.5 4.5 0 0 1 5 13.25v-3A1.25 1.25 0 0 1 6.25 9Z" }],
        ["l", "path", { d: "M15.5 10.5H17a2.25 2.25 0 0 1 0 4.5h-1.75" }],
        ["l", "path", { d: "M4 20.25c3 1 9.5 1 12.5 0" }],
      ],
    },
    swift: {
      anim: "launch",
      x: 2,
      y: -2,
      els: [
        ["s", "path", { d: "M5.4 4.1C9 8.25 13 11.25 16.25 11.5 17.4 11.6 18.3 10.4 19.1 9.3A1.25 1.25 0 0 1 20.8 9.6C21 13 19.5 17.5 15 19.25 11.5 20.6 7 19.75 4.3 17.5A1.2 1.2 0 0 1 4.9 15.6C6.5 15.4 8 15 9 14.25 7 11.5 5 8 4 5.25A1 1 0 0 1 5.4 4.1Z" }],
      ],
    },
    kotlin: {
      anim: "fold", origin: "3.5 12",
      els: [["s", "path", { d: soft([[3.5, 3.5, 3], [20.5, 3.5, 2], [12, 12, 1], [20.5, 20.5, 2], [3.5, 20.5, 3]]) }]],
    },
    php: {
      els: [
        ["s", "ellipse", { cx: 12, cy: 12, rx: 9, ry: 7 }],
        letter("M6.75 15.5V10h.5a1.5 1.5 0 0 1 0 3h-.5"),
        letter("M10.75 8V13M10.75 11.5a1.5 1.5 0 0 1 3 0V13", 0.08),
        letter("M15.75 15.5V10h.5a1.5 1.5 0 0 1 0 3h-.5", 0.16),
      ],
    },
    ruby: {
      els: [
        ["s", "path", { d: soft([[6.75, 4.5, 1.5], [17.25, 4.5, 1.5], [21, 10, 1.5], [12, 20.5, 2], [3, 10, 1.5]]), anim: "pop", s: 1.12, origin: "12 12" }],
        ["c", "path", { d: "M3.75 10h16.5", anim: "draw" }],
        ["c", "path", { d: "M8.5 10 12 4.75 15.5 10M8.5 10 12 19.25 15.5 10", anim: "draw", delay: 0.12 }],
      ],
    },
    c: {
      els: [["s", "path", { d: HEX }], letter(C(12, 12, 4))],
    },
    cpp: {
      els: [
        ["s", "path", { d: HEX }],
        letter(C(9.5, 12, 3.25)),
        ["c", "path", { d: plus(15.75, 9, 1.25), anim: "grow", delay: 0.15 }],
        ["c", "path", { d: plus(15.75, 15, 1.25), anim: "grow", delay: 0.25 }],
      ],
    },
    csharp: {
      els: [
        ["s", "path", { d: HEX }],
        letter(C(9, 12, 2.75)),
        ["c", "path", { d: "M14.75 9v6M17.25 9v6M13.75 10.75h4.75M13.5 13.25h4.75", anim: "wiggle", deg: 12, delay: 0.15 }],
      ],
    },
    html: {
      els: [
        ["s", "path", { d: SHIELD }],
        letter(soft([[14.75, 7], [9.75, 7, 1], [9.5, 11.25, 1], [12.25, 11.25]], false) + "a2.75 2.75 0 0 1 0 5.5H9.25"),
      ],
    },
    css: {
      els: [
        ["s", "path", { d: SHIELD }],
        letter(soft([[9.25, 7], [14.75, 7, 1.5], [11.75, 11]], false) + "h.5a2.75 2.75 0 0 1 0 5.5H9.25"),
      ],
    },
    react: {
      els: [
        ["l", "path", { d: [0, 60, 120].map((a) => { const [x1, y1] = pt(12, 12, 9, 9, a), [x2, y2] = pt(12, 12, 9, 9, a + 180); return `M${x1} ${y1}A9 3.75 ${a} 1 1 ${x2} ${y2}A9 3.75 ${a} 1 1 ${x1} ${y1}`; }).join(""), anim: "turn", deg: 60, origin: "12 12" }],
        ["s", "circle", { cx: 12, cy: 12, r: 1.25 }],
      ],
    },
    vue: {
      els: [
        ["l", "path", { d: soft([[3, 4.5], [12, 20, 2.5], [21, 4.5]], false), anim: "nudge", y: 2 }],
        ["l", "path", { d: soft([[8.23, 4.5], [12, 11, 2], [15.77, 4.5]], false), anim: "nudge", y: 2, delay: 0.08 }],
      ],
    },
    angular: {
      els: [
        ["s", "path", { d: soft([[12, 2.75, 2], [20.5, 5.75, 2], [19.25, 16.5, 2], [12, 21, 2.5], [4.75, 16.5, 2], [3.5, 5.75, 2]]) }],
        letter(soft([[8, 16], [12, 7, 2], [16, 16]], false) + "M9.6 13h4.8"),
      ],
    },
    svelte: {
      anim: "sheen",
      els: [["s", "path", { d: svelte(), transform: "rotate(20 12 12)" }]],
    },
    nextjs: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: soft([[9, 16], [9, 8, 1.5], [15.5, 16.5]], false), anim: "draw" }],
        ["c", "path", { d: "M15 8v4.5", anim: "draw", delay: 0.2 }],
      ],
    },
    nodejs: {
      els: [
        ["s", "path", { d: HEX, anim: "turn", origin: "12 12", deg: 60 }],
        ["c", "path", { d: J(10.25, 8.75, 15.25, 1.5), anim: "draw", delay: .12 }],
        ["c", "path", { d: S(14.75, 8.75, 2, 6.5), anim: "draw", delay: .21 }],
      ],
    },
    tailwind: {
      els: [
        ["s", "path", { d: wave(4, 7, 11, 1.75), anim: "nudge", x: 2 }],
        ["s", "path", { d: wave(9, 17, 11, 1.75), anim: "nudge", x: 2, delay: 0.1 }],
      ],
    },
    docker: {
      // Containers lift off the deck in column order.
      anim: "float",
      y: -1.25,
      els: [
        ["s", "path", { d: "M5 14H16.75C17.4 12.6 18.4 11.75 19.75 11.5A.75.75 0 0 1 20.6 12.4C20.3 13.4 19.75 14.25 19 15 17 18.5 13.5 20 9.5 20 5.75 20 3.5 17.5 3.5 15.5A1.5 1.5 0 0 1 5 14Z" }],
        ["d", "circle", { cx: 7.25, cy: 16.5, r: 0.9 }],
        crate(6.5, 10, 0), crate(11.5, 10, 0.08), crate(16.5, 10, 0.16),
        crate(11.5, 5, 0.08), crate(16.5, 5, 0.16),
      ],
    },
    npm: {
      els: [
        ["s", "path", { d: BADGE }],
        letter(soft([[8.25, 16.5], [8.25, 7.75, 1], [13.25, 7.75, 2.5], [15.75, 10.25], [15.75, 16.5]], false)),
      ],
    },
    vite: {
      els: [
        ["s", "path", { d: soft([[3, 4.5, 2.5], [21, 4.5, 2.5], [12, 21, 2.5]]) }],
        ["k", "path", { d: soft([[14.5, 2.75, 1.25], [8.5, 11.75, 1.25], [11.75, 11.75, 0.6], [10.5, 18, 1.25], [16, 9, 1.25], [12.75, 9, 0.6]]), anim: "pop", s: 1.22, origin: "12 11" }],
      ],
    },
    github: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["d", "path", { d: soft([[6.75, 12, 0.5], [7.75, 6.25, 1.75], [11, 9.5, 0.5]]), anim: "wiggle", deg: -14, origin: "8.25 11", delay: 0.05 }],
        ["d", "path", { d: soft([[13, 9.5, 0.5], [16.25, 6.25, 1.75], [17.25, 12, 0.5]]), anim: "wiggle", deg: 14, origin: "15.75 11", delay: 0.22 }],
        ["d", "ellipse", { cx: 12, cy: 12.75, rx: 5.25, ry: 4, anim: "nod", origin: "12 15", delay: .06 }],
        ["d", "path", { d: "M10 15.5h4v6.75h-4Z" }],
      ],
    },
    gitlab: {
      // a curious head tilt from the chin
      anim: "tilt",
      deg: -10,
      origin: "12 20.75",
      els: [
        ["s", "path", { d: soft([[5.25, 3.75, 2], [7.75, 10, 1], [16.25, 10, 1], [18.75, 3.75, 2], [21, 13, 2], [12, 20.75, 2.5], [3, 13, 2]]) }],
      ],
    },
    android: {
      els: [
        antenna(-1, 0), antenna(1, 0.1),
        ["s", "path", { d: dome() }],
        ["d", "circle", { cx: 8.75, cy: 15.25 + AY + 0.5, r: 1, anim: "blink", delay: 0.3 }],
        ["d", "circle", { cx: 15.25, cy: 15.25 + AY + 0.5, r: 1, anim: "blink", delay: 0.3 }],
      ],
    },
  }, { strokeScale: .82 }); // Preserve narrow spaces in the original marks.
})();

})();
;(function () {
// Commerce: time, shopping, places. Block-scoped so helper consts never clash with sibling files.
{
// Rounded rect as a path (x/y attrs are reserved for motion params).
const rr = Icons.roundRect;
// Closed polygon with every corner rounded by a true arc. pts: [[x, y, r], ...] (r clamps to half the edge).
const poly = (pts) => {
  const f = (n) => +n.toFixed(2);
  let d = "";
  pts.forEach(([x, y, r], i) => {
    const [ax, ay] = pts[(i + pts.length - 1) % pts.length], [bx, by] = pts[(i + 1) % pts.length];
    const la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y);
    const ux = (ax - x) / la, uy = (ay - y) / la, vx = (bx - x) / lb, vy = (by - y) / lb;
    const half = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy))) / 2;
    const t = Math.min(r / Math.tan(half), la / 2, lb / 2), rr = t * Math.tan(half);
    const sweep = (x - ax) * (by - y) - (y - ay) * (bx - x) > 0 ? 1 : 0;
    d += `${i ? "L" : "M"}${f(x + ux * t)} ${f(y + uy * t)}A${f(rr)} ${f(rr)} 0 0 ${sweep} ${f(x + vx * t)} ${f(y + vy * t)}`;
  });
  return d + "Z";
};
const CAL_BODY = ["s", "path", { d: rr(3.5, 4.75, 17, 15.75, 5) }];
const CAL_RINGS = ["l", "path", { d: "M8 3v3.5M16 3v3.5" }];
const CAL_RULE = ["c", "path", { d: "M3.5 9.5h17", weight: .76 }];
const PLANE = poly([[12, 3.25, 1.75], [13.75, 5.25, 1.5], [13.75, 9.25, 1], [20.5, 13.5, 1.5], [20.5, 15.5, 1.25], [13.75, 14.5, 1], [13.75, 17.75, 1], [15.75, 19.25, 1.25], [15.75, 20.5, 1], [12, 19.5, 1], [8.25, 20.5, 1], [8.25, 19.25, 1.25], [10.25, 17.75, 1], [10.25, 14.5, 1], [3.5, 15.5, 1.25], [3.5, 13.5, 1.5], [10.25, 9.25, 1], [10.25, 5.25, 1.5]]);

Icons.define("commerce", {
  clock: {
    els: [
      ["s", "circle", { cx: 12, cy: 12, r: 9 }],
      ["c", "path", { d: "M12 7.5V12l3 2", anim: "turn", origin: "12 12", deg: 360 }],
    ],
  },
  calendar: {
    els: [
      CAL_BODY, CAL_RINGS, CAL_RULE,
      ["d", "circle", { cx: 8, cy: 13.5, r: 1.25, anim: "grow" }],
      ["d", "circle", { cx: 12, cy: 13.5, r: 1.25, anim: "grow", delay: 0.06 }],
      ["d", "circle", { cx: 16, cy: 13.5, r: 1.25, anim: "grow", delay: 0.12 }],
      ["d", "circle", { cx: 8, cy: 17, r: 1.25, anim: "grow", delay: 0.18 }],
      ["d", "circle", { cx: 12, cy: 17, r: 1.25, anim: "grow", delay: 0.24 }],
    ],
  },
  "calendar-check": {
    els: [CAL_BODY, CAL_RINGS, CAL_RULE, ["c", "path", { d: "M8.75 14.75l1.5 1.5q.75.75 1.5 0l3.5-3.5", weight: .85, anim: "draw" }]],
  },
  "calendar-plus": {
    els: [CAL_BODY, CAL_RINGS, CAL_RULE, ["c", "path", { d: "M12 12.75v4.5M9.75 15h4.5", weight: .85, anim: "grow" }]],
  },
  alarm: {
    anim: "shake",
    x: 1.25,
    els: [
      ["s", "circle", { cx: 12, cy: 13.5, r: 7.5 }],
      ["c", "path", { d: "M12 10v3.5l2.5 1.5" }],
      ["l", "path", { d: "M3.25 6.25q.5-2.75 3.5-3.25", anim: "wiggle", deg: 20, origin: "6 9" }],
      ["l", "path", { d: "M20.75 6.25q-.5-2.75-3.5-3.25", anim: "wiggle", deg: -20, origin: "18 9", delay: 0.06 }],
    ],
  },
  hourglass: {
    anim: "turn",
    origin: "12 12",
    deg: 180,
    els: [
      ["s", "path", { d: "M7.5 3h9v2.5c0 1.7-1 3.1-2.3 4L13 10.5c-.9.7-.9 2.3 0 3l1.2 1c1.3.9 2.3 2.3 2.3 4V21h-9v-2.5c0-1.7 1-3.1 2.3-4l1.2-1c.9-.7.9-2.3 0-3L9.8 9.5c-1.3-.9-2.3-2.3-2.3-4Z" }],
      ["l", "path", { d: "M5.5 3h13M5.5 21h13" }],
    ],
  },
  stopwatch: {
    els: [
      ["s", "circle", { cx: 12, cy: 13.5, r: 7.5 }],
      ["l", "path", { d: "M12 3v3M10 3h4", anim: "nudge", y: 1.5 }],
      ["c", "path", { d: "M12 13.5V10", anim: "turn", deg: 360, origin: "12 13.5", delay: 0.1 }],
    ],
  },
  history: {
    els: [
      // The hands rewind while the rim rocks back around the face.
      ["l", "path", { d: "M3.5 9A9 9 0 1 1 3.3 14.3", anim: "tilt", deg: -18, origin: "12 12" }],
      ["l", "path", { d: "M3.5 4.5V9H8", anim: "tilt", deg: -18, origin: "12 12" }],
      ["l", "path", { d: "M12 7.5V12l3 2", anim: "turn", deg: -360, origin: "12 12", delay: .06 }],
    ],
  },
  cart: {
    anim: "nudge",
    x: 2.5,
    els: [
      ["s", "path", { d: "M5 6.5h15a1 1 0 0 1 .97 1.24l-1.4 5.6A2 2 0 0 1 17.63 15H9.2a2 2 0 0 1-1.95-1.55Z" }],
      ["l", "path", { d: "M2.5 3.5h1a1 1 0 0 1 .97.75L5 6.5" }],
      ["s", "circle", { cx: 9.5, cy: 19.75, r: 1 }],
      ["s", "circle", { cx: 17, cy: 19.75, r: 1 }],
    ],
  },
  bag: {
    anim: "swing",
    origin: "12 4",
    deg: 12,
    els: [
      ["s", "path", { d: "M7 7.5h10a1.5 1.5 0 0 1 1.5 1.4l.9 9.4a2.5 2.5 0 0 1-2.5 2.7H7.1a2.5 2.5 0 0 1-2.5-2.7l.9-9.4A1.5 1.5 0 0 1 7 7.5Z" }],
      ["l", "path", { d: "M9 7.5V7a3 3 0 0 1 6 0v.5" }],
    ],
  },
  "credit-card": {
    anim: "tilt",
    deg: -15,
    origin: "3 18.5",
    els: [
      ["s", "path", { d: rr(3, 5.5, 18, 13, 3.75) }],
      ["c", "path", { d: "M3 9.75h18" }],
      ["c", "path", { d: "M7 14.5h3" }],
    ],
  },
  wallet: {
    els: [
      ["s", "path", { d: rr(3.5, 6.5, 17, 14, 5) }],
      ["l", "path", { d: "M6.5 6.5 15 3.75a2 2 0 0 1 2.5 1.9v.85", anim: "tilt", deg: -18, origin: "6.5 6.5" }],
      ["k", "path", { d: rr(14, 10.5, 7, 6, 2.25), anim: "nudge", x: 1.5, delay: 0.1 }],
      ["d", "circle", { cx: 17.25, cy: 13.5, r: 1.1, anim: "nudge", x: 1.5, delay: 0.1 }],
    ],
  },
  coin: {
    anim: "toss",
    origin: "12 12",
    els: [
      ["s", "circle", { cx: 12, cy: 12, r: 9 }],
      ["c", "path", { d: "M14.5 9.5A2.5 2 0 0 0 12 7.75h-.25a2.25 2.125 0 0 0 0 4.25h.5a2.25 2.125 0 0 1 0 4.25H12a2.5 2 0 0 1-2.5-1.75M12 6v1.75M12 16.25V18" }],
    ],
  },
  tag: {
    anim: "swing",
    origin: "8 8",
    deg: 14,
    els: [
      ["s", "path", { d: poly([[3.5, 3.5, 2], [11, 3.5, 2], [20.5, 13, 3], [13, 20.5, 2], [3.5, 11, 2]]) }],
      ["d", "circle", { cx: 8, cy: 8, r: 1.5 }],
    ],
  },
  receipt: {
    els: [
      ["s", "path", { d: "M7 3h10a2.5 2.5 0 0 1 2.5 2.5V19.5a1.5 1.5 0 0 1-3 0a1.5 1.5 0 0 1-3 0a1.5 1.5 0 0 1-3 0a1.5 1.5 0 0 1-3 0a1.5 1.5 0 0 1-3 0V5.5A2.5 2.5 0 0 1 7 3Z" }],
      ["c", "path", { d: "M8.5 8.5h7", anim: "draw" }],
      ["c", "path", { d: "M8.5 13h4.5", anim: "draw", delay: 0.12 }],
    ],
  },
  gift: {
    els: [
      ["s", "path", { d: rr(4.5, 10, 15, 11, 3) }],
      ["c", "path", { d: "M12 12v9" }],
      ["k", "path", { d: rr(3, 7.5, 18, 4.5, 1.75), anim: "lift", y: -3, origin: "12 12" }],
      ["c", "path", { d: "M12 7.5V12", anim: "lift", y: -3, origin: "12 12" }],
      ["l", "path", { d: "M12 7.5V5.6A2.25 2.25 0 1 0 9.75 7.5H12Zm0 0V5.6a2.25 2.25 0 1 1 2.25 1.9H12Z", anim: "lift", y: -3, origin: "12 12" }],
    ],
  },
  store: {
    els: [
      ["s", "path", { d: rr(5, 9, 14, 12, 3) }],
      ["c", "path", { d: "M10 21v-3a2 2 0 0 1 4 0v3" }],
      ["k", "path", { d: "M6.2 3.5h11.6a1.5 1.5 0 0 1 1.4 1L21 9.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 9.5l1.8-5a1.5 1.5 0 0 1 1.4-1Z", anim: "hinge", origin: "12 3.5" }],
    ],
  },
  truck: {
    anim: "glide", x: 2.25,
    els: [
      ["s", "path", { d: "M3 14.5V7.25a2.75 2.75 0 0 1 2.75-2.75h5.5A2.75 2.75 0 0 1 14 7.25V8h2.25a3 3 0 0 1 2.5 1.35l1.75 2.7q.5.8.5 1.75v1.45A1.75 1.75 0 0 1 19.25 17H5.5A2.5 2.5 0 0 1 3 14.5Z", anim: "ride", origin: "12 17", delay: 0.08 }],
      ["c", "path", { d: "M14 8v4a1 1 0 0 0 1 1h5.5", weight: 0.82, anim: "ride", origin: "12 17", delay: 0.08 }],
      ["c", "path", { d: "M14 12v4.75", weight: 0.82, anim: "ride", origin: "12 17", delay: 0.08 }],
      ["s", "circle", { cx: 7, cy: 18, r: 2.25, fill: "#000" }],
      ["g", "path", { d: "M7 18h.01" }],
      ["s", "circle", { cx: 17, cy: 18, r: 2.25, fill: "#000" }],
      ["g", "path", { d: "M17 18h.01" }],
    ],
  },
  percent: {
    els: [
      ["l", "path", { d: "M18.5 5.5 5.5 18.5", anim: "draw" }],
      ["s", "circle", { cx: 7.5, cy: 7.5, r: 2.5, anim: "typing" }],
      ["s", "circle", { cx: 16.5, cy: 16.5, r: 2.5, anim: "typing", delay: 0.12 }],
    ],
  },
  ticket: {
    els: [
      ["s", "path", { d: "M3 7.5A2.5 2.5 0 0 1 5.5 5h13A2.5 2.5 0 0 1 21 7.5v2a2.5 2.5 0 0 0 0 5v2a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-2a2.5 2.5 0 0 0 0-5Z" }],
      ["c", "path", { d: "M9.5 8.5v7", anim: "trace" }],
    ],
  },
  bank: {
    els: [
      ["s", "path", { d: poly([[12, 3, 2.5], [20.5, 7.5, 1.5], [20.5, 9, 1], [3.5, 9, 1], [3.5, 7.5, 1.5]]) }],
      ["l", "path", { d: "M6.5 12.5v4.5", anim: "grow", origin: "6.5 17" }],
      ["l", "path", { d: "M12 12.5v4.5", anim: "grow", origin: "12 17", delay: 0.08 }],
      ["l", "path", { d: "M17.5 12.5v4.5", anim: "grow", origin: "17.5 17", delay: 0.16 }],
      ["l", "path", { d: "M3.5 20.5h17" }],
    ],
  },
  "piggy-bank": {
    els: [
      ["l", "path", { d: "M5 13q-3 0-2.5-2.75", anim: "swing", origin: "5 13", deg: 24, delay: 0.32 }],
      ["s", "circle", { cx: 10, cy: 3.75, r: 1.65, weight: 0.8, anim: "enter", y: -3.5 }],
      ["s", "path", { d: "M5 13.5c0-3.9 3.45-6.25 8-5.75l2.85-2.1c.95-.7 2.15 0 2 1.2l-.25 2.5q1.35 1 1.9 2.65h.5q1.25 0 1.25 1.25v2q0 1.25-1.25 1.25h-1.15l-1.6 1.9v1.1a1.5 1.5 0 0 1-1.5 1.5H15q-1.5 0-1.5-2h-3q0 2-1.5 2h-.75a1.5 1.5 0 0 1-1.5-1.5V18Q5 16.25 5 13.5Z" }],
      ["d", "circle", { cx: 16, cy: 12.5, r: 1, anim: "blink" }],
      ["c", "path", { d: "M8.75 11.5q1.5-.55 3-.25", weight: 0.8, anim: "squash", delay: 0.35 }],
    ],
  },
  globe: {
    els: [
      ["s", "circle", { cx: 12, cy: 12, r: 9 }],
      // chords end on the circle, so rotating about the centre keeps them meeting the outline
      ["c", "ellipse", { cx: 12, cy: 12, rx: 4, ry: 9, anim: "fold", origin: "12 12" }],
      ["c", "path", { d: "M3.71 8.5Q12 10.5 20.29 8.5M3.71 15.5Q12 17.5 20.29 15.5" }],
    ],
  },
  map: {
    anim: "fold", origin: "12 12",
    els: [
      ["s", "path", { d: "M3.5 6.6a1.5 1.5 0 0 1 1-1.4l3.6-1.3a2 2 0 0 1 1.4 0l5 1.8a2 2 0 0 0 1.4 0l2.6-.9a1.5 1.5 0 0 1 2 1.4v11.2a1.5 1.5 0 0 1-1 1.4l-3.6 1.3a2 2 0 0 1-1.4 0l-5-1.8a2 2 0 0 0-1.4 0l-2.6.9a1.5 1.5 0 0 1-2-1.4Z" }],
      ["c", "path", { d: "M8.8 4v14.1M15.2 5.9V20" }],
    ],
  },
  "map-pin": {
    els: [
      ["s", "path", { d: "M10.6 19.7C7.6 16.9 5 13.8 5 10a7 7 0 0 1 14 0c0 3.8-2.6 6.9-5.6 9.7a2 2 0 0 1-2.8 0Z", anim: "press", origin: "12 21", delay: .12 }],
      ["d", "circle", { cx: 12, cy: 10, r: 2.75, anim: "grow" }],
    ],
  },
  compass: {
    els: [
      ["s", "circle", { cx: 12, cy: 12, r: 9 }],
      ["c", "path", { d: poly([[17.5, 6.5, 1.5], [13.75, 13.75, 1], [6.5, 17.5, 1.5], [10.25, 10.25, 1]]), anim: "wiggle", deg: 18, origin: "12 12" }],
    ],
  },
  navigation: {
    anim: "nudge",
    x: 2,
    y: -2,
    els: [["s", "path", { d: poly([[22, 2, 2], [2.25, 8, 1.5], [11, 13, 1], [16, 21.75, 1.5]]) }]],
  },
  building: {
    els: [
      ["s", "path", { d: "M7.5 3h9A2.5 2.5 0 0 1 19 5.5V21H5V5.5A2.5 2.5 0 0 1 7.5 3Z" }],
      ["l", "path", { d: "M3 21h18" }],
      ["c", "path", { d: "M9.5 8h5", anim: "draw" }],
      ["c", "path", { d: "M9.5 12.5h5", anim: "draw", delay: 0.12 }],
      ["c", "path", { d: "M10.5 21v-2.5a1.5 1.5 0 0 1 3 0V21" }],
    ],
  },
  plane: {
    anim: "launch",
    x: 2.5,
    y: -2.5,
    els: [["s", "path", { d: PLANE, transform: "rotate(45 12 12)" }]],
  },
  car: {
    els: [
      ["l", "path", { d: "M5.5 10.5l1.4-4.2A2 2 0 0 1 8.8 5h6.4a2 2 0 0 1 1.9 1.3l1.4 4.2", anim: "ride", origin: "12 17.5" }],
      ["s", "path", { d: rr(3.5, 10.5, 17, 7, 3), anim: "ride", origin: "12 17.5" }],
      ["s", "path", { d: "M5.5 17.5V19a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.5ZM15.5 17.5V19a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.5Z" }],
      ["d", "circle", { cx: 7.5, cy: 14, r: 1.25, anim: "ride", origin: "12 17.5" }],
      ["d", "circle", { cx: 16.5, cy: 14, r: 1.25, anim: "ride", origin: "12 17.5" }],
    ],
  },
});
}

})();
;(function () {
// Communication: messaging, mail, calls, people.
{
// A continuous shoulder and a low, soft tail, shared across the chat family.
const bubble = "M3.25 11.25q0-7.75 8.75-7.75t8.75 7.75q0 7.5-8.5 7.5c-2 0-2.25-.5-4.25.75-2.75 1.75-3.75.5-3.25-2q.25-1.25-.5-2.25-1-1.5-1-4Z";
const portrait = [
  ["s", "path", { d: "M3.25 18.25C3.25 15.5 6 13.5 9.5 13.5s6.25 2 6.25 4.75q0 1.75-2.75 1.75H6q-2.75 0-2.75-1.75Z" }],
  ["s", "circle", { cx: 9.5, cy: 7, r: 3.5 }],
];
const compactPortrait = [
  ["s", "circle", { cx: 8.5, cy: 7, r: 3.5 }],
  ["s", "path", { d: "M3 18.25c0-3 2.5-5 5.5-5s5.5 2 5.5 5Q14 20 11.5 20h-6Q3 20 3 18.25Z" }],
];

Icons.define("communication", {
  chat: {
    els: [
      ["s", "path", { d: bubble }],
      ["c", "path", { d: "M8.75 11.5h6.5", anim: "draw" }],
    ],
  },
  "chat-dots": {
    els: [
      ["s", "path", { d: bubble }],
      ["d", "circle", { cx: 8, cy: 11.5, r: 1.3, anim: "typing" }],
      ["d", "circle", { cx: 12, cy: 11.5, r: 1.3, anim: "typing", delay: 0.1 }],
      ["d", "circle", { cx: 16, cy: 11.5, r: 1.3, anim: "typing", delay: 0.2 }],
    ],
  },
  "chat-double": {
    // two mirrored ovals: back one up-right with its tail on the right, front one (k) down-left
    els: [
      ["s", "path", { d: "M16.72 14.9A6.5 5.75 0 1 1 20.61 11.47L20.68 13.52A1.75 1.75 0 0 1 18.57 15.29Z", anim: "lift", y: -2, delay: 0.12 }],
      ["k", "path", { d: "M7.28 19.4A6.5 5.75 0 1 0 3.39 15.97L3.32 18.24A1.75 1.75 0 0 0 5.63 19.95Z", anim: "pop", origin: "3.5 20.5", s: 1.14 }],
    ],
  },
  "chat-question": {
    els: [
      ["s", "path", { d: bubble }],
      ["c", "path", { d: "M9.75 9a2.25 2.25 0 1 1 3.4 1.95c-.65.4-1.15.85-1.15 1.55v.25", anim: "wiggle", deg: 12, origin: "12 15.5" }],
      ["d", "circle", { cx: 12, cy: 15.5, r: 1.2 }],
    ],
  },
  mail: {
    els: [
      ["s", "path", { d: Icons.roundRect(3, 4.75, 18, 14.5, 5.25) }],
      ["c", "path", { d: "M7 9.5l3.25 2.5q1.75 1.25 3.5 0L17 9.5", anim: "hinge", origin: "12 9.5" }],
    ],
  },
  "mail-open": {
    els: [
      ["s", "path", { d: "M3 11.75q0-2.5 2.25-4L9 5q3-2 6 0l3.75 2.75Q21 9.25 21 11.75v4Q21 21 15.75 21h-7.5Q3 21 3 15.75Z" }],
      ["c", "path", { d: "M7 12.25l3.25 2.5q1.75 1.25 3.5 0L17 12.25", anim: "draw" }],
    ],
  },
  send: {
    anim: "launch", x: 2.8, y: -2.8, origin: "10 14",
    els: [
      ["s", "path", { d: "M4.5 9.25 18.25 3.5c1.6-.7 2.95.65 2.25 2.25l-5.75 13.75c-.7 1.7-2.95 1.6-3.5-.15L9.75 14.25 4.65 12.75c-1.75-.55-1.85-2.8-.15-3.5Z" }],
      ["c", "path", { d: "M9.75 14.25 15 9", anim: "trace" }],
      ["l", "path", { d: "M5.75 15.75 3 18.5", weight: .85, anim: "trace", delay: .06 }],
      ["l", "path", { d: "M7.75 19 6 20.75", weight: .85, anim: "trace", delay: .14 }],
    ],
  },
  phone: {
    anim: "shake",
    x: 1.4,
    origin: "12 12",
    els: [
      ["s", "path", { d: "M5 3.5h3a1.5 1.5 0 0 1 1.4 1l1.1 3.1a1.5 1.5 0 0 1-.4 1.6l-1.6 1.4a11 11 0 0 0 4.9 4.9l1.4-1.6a1.5 1.5 0 0 1 1.6-.4l3.1 1.1a1.5 1.5 0 0 1 1 1.4v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z" }],
    ],
  },
  "phone-call": {
    els: [
      ["s", "path", { d: "M5 3.5h3a1.5 1.5 0 0 1 1.4 1l1.1 3.1a1.5 1.5 0 0 1-.4 1.6l-1.6 1.4a11 11 0 0 0 4.9 4.9l1.4-1.6a1.5 1.5 0 0 1 1.6-.4l3.1 1.1a1.5 1.5 0 0 1 1 1.4v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z", anim: "shake", x: 1.4, origin: "11 13" }],
      ["l", "path", { d: "M14.5 7.5a2 2 0 0 1 2 2", anim: "pulse" }],
      ["l", "path", { d: "M14.5 3.25a6.25 6.25 0 0 1 6.25 6.25", anim: "pulse", delay: 0.12 }],
    ],
  },
  "phone-off": {
    els: [
      ["s", "path", { d: "M5 3.5h3a1.5 1.5 0 0 1 1.4 1l1.1 3.1a1.5 1.5 0 0 1-.4 1.6l-1.6 1.4a11 11 0 0 0 4.9 4.9l1.4-1.6a1.5 1.5 0 0 1 1.6-.4l3.1 1.1a1.5 1.5 0 0 1 1 1.4v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 5.5a2 2 0 0 1 2-2Z", anim: "shake", x: 1.2 }],
      ["k", "path", { d: "M20.5 3.5l-17 17" }],
    ],
  },
  video: {
    els: [
      ["s", "path", { d: "M6.5 6h5a3.5 3.5 0 0 1 3.5 3.5v5a3.5 3.5 0 0 1-3.5 3.5h-5A3.5 3.5 0 0 1 3 14.5v-5A3.5 3.5 0 0 1 6.5 6Z" }],
      ["s", "path", { d: "M15 10L17.82 8.53A2 2 0 0 1 20.75 10.3L20.75 13.7A2 2 0 0 1 17.82 15.47L15 14Z", anim: "fold", origin: "15 12" }],
    ],
  },
  "at-sign": {
    els: [
      ["l", "circle", { cx: 12, cy: 12, r: 3.5 }],
      ["l", "path", { d: "M15.5 12v1.25a2.75 2.75 0 0 0 5.5 0V12a9 9 0 1 0-3.5 7.1", anim: "tilt", deg: -25, origin: "12 12" }],
    ],
  },
  inbox: {
    els: [
      ["s", "path", { d: "M3.5 13.5l2.3-7A2.5 2.5 0 0 1 8.2 4.75h7.6a2.5 2.5 0 0 1 2.4 1.75l2.3 7V17a3.5 3.5 0 0 1-3.5 3.5H7A3.5 3.5 0 0 1 3.5 17Z", anim: "squash", origin: "12 20.5", delay: 0.15 }],
      ["c", "path", { d: "M3.5 13.5H8l1.5 2.5h5l1.5-2.5h4.5", anim: "enter", y: -4 }],
    ],
  },
  megaphone: {
    els: [
      ["s", "path", { d: "M3 10.75A2 2 0 0 1 5 8.75L7.74 8.75A1 1 0 0 0 8.23 8.62L13.52 5.66A2 2 0 0 1 16.5 7.41L16.5 16.59A2 2 0 0 1 13.52 18.34L8.23 15.38A1 1 0 0 0 7.74 15.25L5 15.25A2 2 0 0 1 3 13.25Z", anim: "wiggle", deg: 8, origin: "8 19" }],
      ["s", "path", { d: "M6.5 15.25l.9 3.9a1.2 1.2 0 0 0 1.15.95h.95a1 1 0 0 0 .97-1.25l-.97-3.6", anim: "wiggle", deg: 8, origin: "8 19" }],
      ["l", "path", { d: "M20 8.5a5 5 0 0 1 0 7", anim: "pulse", delay: 0.1 }],
    ],
  },
  reply: {
    anim: "nudge",
    x: -2.5,
    els: [
      ["l", "path", { d: "M9 4.5l-5 5 5 5" }],
      ["l", "path", { d: "M4 9.5h10a6 6 0 0 1 6 6v4" }],
    ],
  },
  forward: {
    anim: "nudge",
    x: 2.5,
    els: [
      ["l", "path", { d: "M15 4.5l5 5-5 5" }],
      ["l", "path", { d: "M20 9.5H10a6 6 0 0 0-6 6v4" }],
    ],
  },
  microphone: {
    els: [
      ["s", "path", { d: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z", anim: "meter", origin: "12 14" }],
      ["l", "path", { d: "M4.5 11a7.5 7.5 0 0 0 15 0" }],
      ["l", "path", { d: "M12 18.5V21" }],
    ],
  },
  "microphone-off": {
    els: [
      ["s", "path", { d: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z", anim: "shake", x: 1.2 }],
      ["l", "path", { d: "M4.5 11a7.5 7.5 0 0 0 15 0" }],
      ["l", "path", { d: "M12 18.5V21" }],
      ["k", "path", { d: "M4 4l16 16" }],
    ],
  },
  user: {
    els: [
      ["s", "circle", { cx: 12, cy: 7, r: 3.75, anim: "nod", origin: "12 10" }],
      ["s", "path", { d: "M4.5 18.5c0-3.5 3.75-5.5 7.5-5.5s7.5 2 7.5 5.5q0 2-3.25 2h-8.5q-3.25 0-3.25-2Z" }],
    ],
  },
  "user-plus": {
    els: [
      ...portrait,
      ["l", "path", { d: "M18.5 8v5M16 10.5h5", anim: "grow" }],
    ],
  },
  "user-minus": {
    els: [
      ...portrait,
      ["l", "path", { d: "M16 10.5h5", anim: "grow" }],
    ],
  },
  "user-check": {
    els: [
      ...portrait,
      ["l", "path", { d: "M15.75 10l1.25 1.25q.75.75 1.5 0l2.75-2.75", anim: "draw" }],
    ],
  },
  "user-cross": {
    els: [
      ...portrait,
      ["l", "path", { d: "M16.5 8.5l4 4M20.5 8.5l-4 4", anim: "shake", x: 1.5 }],
    ],
  },
  "user-circle": {
    els: [
      ["s", "circle", { cx: 12, cy: 12, r: 9 }],
      ["c", "circle", { cx: 12, cy: 9.5, r: 3.25, anim: "nod", origin: "12 12.75" }],
      ["c", "path", { d: "M5.29 18A7.5 5.5 0 0 1 18.71 18" }],
    ],
  },
  "user-upload": {
    els: [
      ...compactPortrait,
      ["l", "path", { d: "M18 16V7m-3.5 3.5L18 7l3.5 3.5", anim: "glide", y: -2.75 }],
    ],
  },
  "user-camera": {
    els: [
      ...compactPortrait,
      ["k", "path", { d: "M11 15.25Q11 13 13 13l.75-1.25Q14.2 11 15 11h2q.8 0 1.25.75L19 13q2 0 2 2.25V18q0 2.5-2.5 2.5h-5Q11 20.5 11 18Z", anim: "press", origin: "16 20" }],
      ["d", "circle", { cx: 16, cy: 16.5, r: 1.85, anim: "blink", origin: "16 16.5" }],
    ],
  },
  "user-group": {
    els: [
      ["s", "circle", { cx: 17.25, cy: 6.25, r: 2.5, anim: "nod", origin: "17.25 8.75", delay: 0.1 }],
      ["s", "path", { d: "M13 15.75a4 3.5 0 0 1 8 0 1.25 1.25 0 0 1-1.25 1.25H14.25a1.25 1.25 0 0 1-1.25-1.25Z" }],
      ["k", "path", { d: "M3 19.25a6.25 4.75 0 0 1 12.5 0 1.25 1.25 0 0 1-1.25 1.25H4.25a1.25 1.25 0 0 1-1.25-1.25Z" }],
      ["k", "circle", { cx: 9.25, cy: 8.5, r: 3.25, anim: "nod", origin: "9.25 11.75" }],
    ],
  },
  "id-card": {
    els: [
      ["s", "path", { d: "M6.5 4.5h11a3.5 3.5 0 0 1 3.5 3.5v8a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 16V8a3.5 3.5 0 0 1 3.5-3.5Z" }],
      ["c", "circle", { cx: 8.5, cy: 9.75, r: 2 }],
      ["c", "path", { d: "M4.5 16.25a4 3 0 0 1 8 0" }],
      ["c", "path", { d: "M14.5 9.75h2.5", anim: "draw" }],
      ["c", "path", { d: "M14.5 14.25h2.5", anim: "draw", delay: 0.12 }],
    ],
  },
  "contact-book": {
    els: [
      ["s", "path", { d: "M9.5 3h7a3.5 3.5 0 0 1 3.5 3.5v11a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 6 17.5v-11A3.5 3.5 0 0 1 9.5 3Z" }],
      ["l", "path", { d: "M4 7.5h3.5", anim: "nudge", x: -1.5 }],
      ["l", "path", { d: "M4 12h3.5", anim: "nudge", x: -1.5, delay: 0.08 }],
      ["l", "path", { d: "M4 16.5h3.5", anim: "nudge", x: -1.5, delay: 0.16 }],
      ["c", "circle", { cx: 13, cy: 9.5, r: 2.25 }],
      ["c", "path", { d: "M8.75 17a4.25 3.25 0 0 1 8.5 0" }],
    ],
  },
  translate: {
    els: [
      ["l", "path", { d: "M3.5 6.5h9M8 3.5v3M11 6.5c-1 4.2-3.5 7.2-7 8.5M6.25 9.75c1.3 2 3.2 3.6 5.5 4.75", anim: "draw" }],
      ["l", "path", { d: "M13 20.5L15.6 14.27A1.25 1.25 0 0 1 17.9 14.27L20.5 20.5M14.25 17.5h5", anim: "draw", delay: 0.14 }],
    ],
  },
});
}

})();
;(function () {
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

})();
;(function () {
// Currency: bare signs drawn big in soft geometric strokes, plus money objects.
// Every 90° letter corner gets a 1.5 arc; acute tips (N, W, M, z, ₹) get true arc fillets.
(function () {
  const f = (v) => +v.toFixed(2);
  // Polyline through [x, y, r?]; points with r get an arc fillet (clamped so it never eats past an edge).
  // A point [x, y, r, "y"] keeps its rounded apex on the original y (the hidden vertex moves to make room),
  // so a filleted acute tip still reaches the baseline / cap height.
  function fil(pts, closed = false) {
    const n = pts.length;
    pts = pts.map((p) => [...p]);
    for (let it = 0; it < 8; it++) pts.forEach((p, i) => {
      if (p[3] !== "y") return;
      const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n], y0 = p[4] ?? (p[4] = p[1]);
      const la = Math.hypot(ax - p[0], ay - p[1]), lb = Math.hypot(bx - p[0], by - p[1]);
      const ux = (ax - p[0]) / la, uy = (ay - p[1]) / la, vx = (bx - p[0]) / lb, vy = (by - p[1]) / lb;
      const half = Math.acos(ux * vx + uy * vy) / 2, m = Math.hypot(ux + vx, uy + vy);
      p[1] = y0 - ((uy + vy) / m) * (p[2] / Math.sin(half) - p[2]);
    });
    const soft = (i) => pts[i][2] && (closed || (i > 0 && i < n - 1));
    return pts.map(([x, y, r], i) => {
      const cmd = i ? "L" : "M";
      if (!soft(i)) return `${cmd}${f(x)} ${f(y)}`;
      const ia = (i + n - 1) % n, ib = (i + 1) % n;
      const [ax, ay] = pts[ia], [bx, by] = pts[ib];
      const la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y);
      const ux = (ax - x) / la, uy = (ay - y) / la, vx = (bx - x) / lb, vy = (by - y) / lb;
      const half = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy))) / 2;
      const t = Math.min(r / Math.tan(half), soft(ia) ? la / 2 : la, soft(ib) ? lb / 2 : lb);
      const rr = t * Math.tan(half);
      const sweep = (x - ax) * (by - y) - (y - ay) * (bx - x) > 0 ? 1 : 0;
      return `${cmd}${f(x + ux * t)} ${f(y + uy * t)}A${f(rr)} ${f(rr)} 0 0 ${sweep} ${f(x + vx * t)} ${f(y + vy * t)}`;
    }).join("") + (closed ? "Z" : "");
  }
  const cont = (d) => "L" + d.slice(1); // continue a path from its current point
  const rr = Icons.roundRect;

  // The pack's soft S (same curve as editor's strikethrough), fitted into any box.
  const S_PTS = [[16.5, 7.25], [16, 5.25], [14.25, 4], [12, 4], [9.5, 4], [7.5, 5.5], [7.5, 7.75], [7.5, 12.75], [16.5, 11.25], [16.5, 16.25], [16.5, 18.5], [14.5, 20], [12, 20], [9.75, 20], [8, 18.75], [7.5, 16.75]];
  const S = (l, t, r, b) => {
    const p = S_PTS.map(([x, y]) => `${f(l + ((x - 7.5) / 9) * (r - l))} ${f(t + ((y - 4) / 16) * (b - t))}`);
    return `M${p[0]}` + [1, 4, 7, 10, 13].map((i) => `C${p[i]} ${p[i + 1]} ${p[i + 2]}`).join("");
  };
  // Dollar: S plus top/bottom stubs at its centre line.
  const dollar = (l, t, r, b, s0, s1) => S(l, t, r, b) + `M${(l + r) / 2} ${s0}V${t}M${(l + r) / 2} ${b}V${s1}`;

  // Stem at x from t down to b, with a bowl (top → bowlB) reaching bowlR. Returns { d, foot } where foot is
  // the point the bowl closes on (R legs start there). extend: how far the bowl's closing bar runs past the stem.
  const P = (x, t, b, bowlB, bowlR, extend = 0) => {
    const r = (bowlB - t) / 2, hx = bowlR - r;
    return { d: `M${x} ${b}V${t + 1.5}a1.5 1.5 0 0 1 1.5-1.5H${hx}a${r} ${r} 0 0 1 0 ${2 * r}H${x - extend}`, foot: [hx, bowlB] };
  };
  const R = (x, t, b, bowlB, bowlR, legX) => {
    const p = P(x, t, b, bowlB, bowlR);
    return { body: p.d, leg: `M${p.foot[0]} ${p.foot[1]}L${legX} ${b}`, foot: p.foot };
  };
  // B: stem + two bowls; corners on the stem side softened.
  const Bp = (x, t, m, b, top, bot) => {
    const r1 = (m - t) / 2, r2 = (b - m) / 2;
    return `M${x} ${m}V${t + 1.5}a1.5 1.5 0 0 1 1.5-1.5H${top - r1}a${r1} ${r1} 0 0 1 0 ${2 * r1}H${x}` +
      `M${x} ${m}H${bot - r2}a${r2} ${r2} 0 0 1 0 ${2 * r2}H${x + 1.5}a1.5 1.5 0 0 1-1.5-1.5V${m}`;
  };

  // Circular arrow on a ring around (12,12): from a0 to a1 degrees (clockwise when a1 > a0), open head at a1.
  const pt = (a, r) => [12 + r * Math.cos((a * Math.PI) / 180), 12 + r * Math.sin((a * Math.PI) / 180)];
  const arcArrow = (a0, a1, r, len = 3.5) => {
    const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r), cw = a1 > a0;
    const [xb, yb] = pt(a1 - (cw ? 22 : -22), r);
    const m = Math.hypot(x1 - xb, y1 - yb), vx = (xb - x1) / m, vy = (yb - y1) / m, c = Math.SQRT1_2;
    const arm = (s) => `${f(x1 + len * c * (vx - s * vy))} ${f(y1 + len * c * (s * vx + vy))}`;
    return `M${f(x0)} ${f(y0)}A${r} ${r} 0 0 ${cw ? 1 : 0} ${f(x1)} ${f(y1)}M${arm(1)}L${f(x1)} ${f(y1)}L${arm(-1)}`;
  };

  const RAND = R(6.5, 3.5, 20.5, 12, 16.75, 17.5);
  const REAL_R = R(3.5, 5, 19, 12, 10.25, 10.25);
  const RP_R = R(3.5, 3.5, 17.5, 10.5, 10, 10);
  const RM_R = R(3, 4.5, 19.5, 11.75, 10, 10);
  const BTC = "rotate(12 12 12)";

  // Keep the face and rim together. The smaller engraving needs more breathing room
  // than a bare sign, especially at heavy stroke weights.
  const fine = { weight: .69 };
  const minted = (d) => ({
    anim: "toss", origin: "12 12",
    els: [
      ["s", "circle", { cx: 12, cy: 12, r: 9 }],
      ["c", "path", { d, ...fine }],
    ],
  });

  Icons.define("currency", {
    cent: {
      els: [
        ["l", "path", { d: "M17.5 7.75a6.25 6.25 0 1 0 0 8.5" }],
        ["l", "path", { d: "M13.75 3l-3.5 18", anim: "draw" }],
      ],
    },
    "coin-bitcoin": minted(Bp(9.5, 8, 12, 16, 14.75, 15.25) + "M11 6.5V8M13.5 6.5V8M11 16v1.5M13.5 16v1.5"),
    "coin-euro": minted("M15.75 8.25a4.5 4.5 0 1 0 0 7.5M7.25 10.5H13M7.25 13.5H13"),
    "coin-pound": minted("M14.75 10a2.25 2.25 0 0 0-4.5 0v6.25M8.25 12.5h5M8.25 16.25h7.5"),
    "coin-yen": minted("M8.5 8l3.5 4 3.5-4M12 12v4.75M8.75 12.5h6.5M8.75 15.5h6.5"),
    "coin-rupee": minted("M8.75 7.75h6.5M8.75 10.5h6.5M11 7.75a2.75 2.75 0 0 1 0 5.5H9.5l3.75 3.5"),
    "coin-cent": minted("M15.25 9.5a3.5 3.5 0 1 0 0 5M12 6.75V8.5M12 15.5v1.75"),
    "coin-plus": minted("M8 12h8M12 8v8"),
    "coin-minus": minted("M8 12h8"),
    "coin-check": minted("M8 12.25l2.75 2.75L16 9.75"),
    contactless: {
      els: [0,1,2,3].map(i => {
        const x = 4 + i * 4, y = 2.25 + i * 2;
        return ["l", "path", { d: `M${x} ${12-y}q${y*.7} ${y} 0 ${2*y}`, anim: "pulse", delay: i * .105 }];
      }),
    },
    payout: {
      els: [
        ["s", "path", { d: rr(3, 10, 18, 10.5, 4) }],
        ["c", "path", { d: "M8 15.25h3.75" }],
        ["k", "path", { d: "M16 13V3.5M12.75 6.75 16 3.5l3.25 3.25", anim: "nudge", y: -2 }],
      ],
    },
    "banknote-stack": {
      els: [
        ["s", "path", { d: rr(3, 4.5, 18, 11.5, 4), anim: "lift", y: -1.75, origin: "12 16" }],
        ["c", "circle", { cx: 12, cy: 10.25, r: 2.5, anim: "lift", y: -1.75, origin: "12 16" }],
        ["l", "path", { d: "M5.25 19.5h13.5" }],
      ],
    },
    dollar: {



      // tall, open S with short bar stubs above and below (no bar through the middle)
      els: [
        ["l", "path", { d: "M16.25 7.75C15.5 6.25 13.9 5.5 12 5.5 9.5 5.5 7.75 6.9 7.75 8.9 7.75 11 9.6 11.5 12 12s4.25 1 4.25 3.1c0 2-1.75 3.4-4.25 3.4-1.9 0-3.5-.75-4.25-2.25", anim: "draw" }],
        ["l", "path", { d: "M12 3v2.5M12 18.5V21", anim: "draw", delay: 0.13 }],
      ],
    },
    euro: {
      els: [
        ["l", "path", { d: `M19.35 6.05A8 8 0 1 0 19.35 17.95` }],
        ["l", "path", { d: "M3.5 9.75H13", anim: "nudge", x: -1.5 }],
        ["l", "path", { d: "M3.5 14.25H13", anim: "nudge", x: -1.5, delay: 0.09 }],
      ],
    },
    "pound-sterling": {
      // Trace the stem and crossbar.
      els: [["l", "path", { d: "M16.42 8.5A3.75 3.75 0 1 0 9 7.75V20.25M5.5 20.25H18M5.5 13H13.5", anim: "draw" }]],
    },
    "japanese-yen": {
      els: [
        ["l", "path", { d: "M5.5 3.5 12 11.25 18.5 3.5M12 11.25V20.5" }],
        ["l", "path", { d: "M7 12.75H17", anim: "nudge", x: 2 }],
        ["l", "path", { d: "M7 17.25H17", anim: "nudge", x: 1.5, delay: 0.09 }],
      ],
    },
    "chinese-yuan": {
      // 元, written stroke by stroke
      els: [
        ["l", "path", { d: "M8 4.5H16", anim: "draw" }],
        ["l", "path", { d: "M4 9.75H20", anim: "draw", delay: 0.1 }],
        ["l", "path", { d: "M9.75 9.75V12.5C9.75 16 8 18.75 5 20.25", anim: "draw", delay: 0.2 }],
        ["l", "path", { d: "M14.25 9.75V17.75a2.5 2.5 0 0 0 2.5 2.5H18a1.5 1.5 0 0 0 1.5-1.5V17", anim: "draw", delay: 0.3 }],
      ],
    },
    "indian-rupee": {
      els: [["l", "path", { d: "M6 4H18M6 8.5H18M10.75 4a4.25 4.25 0 0 1 0 8.5" + cont(fil([[10.75, 12.5], [5.5, 12.5, 2], [14.25, 20.5]])), anim: "draw" }]],
    },
    "russian-ruble": {
      els: [
        ["l", "path", { d: P(9.25, 3.5, 20.5, 12, 17.5, 3).d }],
        ["l", "path", { d: "M6.25 16.5H14.25", anim: "draw" }],
      ],
    },
    "korean-won": {
      els: [
        ["l", "path", { weight: .83, d: fil([[3.75, 4], [7.75, 20, 2, "y"], [12, 8.5, 1.75, "y"], [16.25, 20, 2, "y"], [20.25, 4]]) }],
        ["l", "path", { weight: .83, d: "M3 10.5H21", anim: "draw", delay: 0.05 }],
        ["l", "path", { weight: .83, d: "M3 15H21", anim: "draw", delay: 0.15 }],
      ],
    },
    "turkish-lira": {
      els: [
        ["l", "path", { d: "M8.5 3.5V19a1.5 1.5 0 0 0 1.5 1.5h.5A8 8 0 0 0 18.5 12.5", anim: "draw" }],
        ["l", "path", { d: "M5 11 12.5 8", anim: "nudge", x: 1.5, y: -0.6, delay: 0.25 }],
        ["l", "path", { d: "M5 15.5 12.5 12.5", anim: "nudge", x: 1.5, y: -0.6, delay: 0.33 }],
      ],
    },
    "swiss-franc": {
      els: [
        ["l", "path", { d: "M8.75 20.5V5a1.5 1.5 0 0 1 1.5-1.5H18.25" }],
        ["l", "path", { d: "M8.75 11H16.25", anim: "nudge", x: .75 }],
        ["l", "path", { d: "M5.75 16H12.75", anim: "nudge", x: 1.5, delay: 0.09 }],
      ],
    },
    "philippine-peso": {
      // Engrave the paired crossbars.
      els: [
        ["l", "path", { weight: .83, d: P(7.5, 3.5, 20.5, 15.5, 17.5).d }],
        ["l", "path", { weight: .83, d: "M4.5 7.5H20M4.5 11.5H20", anim: "draw" }],
      ],
    },
    "nigerian-naira": {
      els: [
        ["l", "path", { weight: .83, d: fil([[6, 20.5], [6, 3.5, 2, "y"], [18, 20.5, 2, "y"], [18, 3.5]]) }],
        ["l", "path", { weight: .83, d: "M3.5 9.75H20.5", anim: "nudge", x: -2 }],
        ["l", "path", { weight: .83, d: "M3.5 14.25H20.5", anim: "nudge", x: 2 }],
      ],
    },
    "israeli-shekel": {
      els: [
        ["l", "path", { d: "M5 20.5V7a3.5 3.5 0 0 1 3.5-3.5H11a3.5 3.5 0 0 1 3.5 3.5v7.5", anim: "nudge", y: -1.5 }],
        ["l", "path", { d: "M19 3.5V17a3.5 3.5 0 0 1-3.5 3.5H13A3.5 3.5 0 0 1 9.5 17V9.5", anim: "nudge", y: 1.5 }],
      ],
    },
    "thai-baht": {
      els: [["l", "path", { d: Bp(7.25, 5, 12, 19, 15.5, 16.75) + "M11.25 3V5M11.25 19V21", anim: "draw" }]],
    },
    "vietnamese-dong": {
      els: [
        ["l", "circle", { cx: 10.75, cy: 13, r: 3.75, anim: "trace" }],
        ["l", "path", { d: "M14.5 3.5V16.75M12 6.25H17.25" }],
        ["l", "path", { d: "M6.5 20.5H17.5", anim: "draw", delay: 0.15 }],
      ],
    },
    "brazilian-real": {
      els: [
        ["l", "path", { d: REAL_R.body + REAL_R.leg, anim: "draw" }],
        ["l", "path", { d: dollar(14, 6.5, 20.5, 17.5, 4.25, 19.75), anim: "draw", delay: 0.13 }],
      ],
    },
    "south-african-rand": {
      els: [
        ["l", "path", { d: RAND.body }],
        // the leg kicks out from the bowl
        ["l", "path", { d: RAND.leg, anim: "tilt", deg: -24, origin: RAND.foot.join(" ") }],
      ],
    },
    "swedish-krona": {
      els: [
        ["l", "path", { d: "M4.75 3.5V20.5M10.75 10.5 4.75 15.25M7.75 12.88 11 20.5", anim: "draw" }],
        ["l", "path", { d: "M14.75 20.5V10.5M14.75 15a4.5 4.5 0 0 1 4.5-4.5", anim: "draw", delay: 0.13 }],
      ],
    },
    "polish-zloty": {
      els: [
        ["l", "path", { d: fil([[4.75, 10], [11.25, 10, 2], [4.75, 20.5, 2], [11.25, 20.5]]), anim: "draw" }],
        ["l", "path", { d: "M16.25 3.5V20.5" }],
        ["l", "path", { d: "M13.75 14.5 18.75 11", anim: "draw", delay: 0.2 }],
      ],
    },
    "indonesian-rupiah": {
      els: [
        // Draw the R, then the p.
        ["l", "path", { d: RP_R.body + RP_R.leg, anim: "draw" }],
        ["l", "path", { d: "M13.5 10V21", anim: "draw", delay: 0.13 }],
        ["l", "circle", { cx: 17.25, cy: 13.75, r: 3.75, anim: "draw", delay: 0.26 }],
      ],
    },
    "malaysian-ringgit": {
      els: [
        ["l", "path", { d: RM_R.body + RM_R.leg, anim: "draw" }],
        ["l", "path", { d: fil([[12.75, 19.5], [12.75, 4.5, 1.75], [16.875, 11.5, 1.25], [21, 4.5, 1.75], [21, 19.5]]), anim: "draw", delay: 0.13 }],
      ],
    },
    bitcoin: {
      els: [["l", "path", { d: Bp(6.75, 5, 12, 19, 15.25, 16.75) + "M9.25 3V5M13.25 3V5M9.25 19V21M13.25 19V21", transform: BTC, anim: "draw" }]],
    },
    ethereum: {
      els: [
        ["s", "path", { d: fil([[12, 3, 2, "y"], [17, 12.25, 1.25], [12, 15.25, 1.25], [7, 12.25, 1.25]], true), anim: "lift", y: -2.5, origin: "12 15.25" }],
        ["l", "path", { d: fil([[7, 17.5], [12, 20.5, 1.5], [17, 17.5]]), anim: "squash", origin: "12 20.5", delay: 0.3 }],
      ],
    },
    currency: {
      // ¤ has four-fold symmetry: a quarter turn lands on rest
      anim: "turn",
      deg: 90,
      origin: "12 12",
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 5.25 }],
        ["l", "path", { d: "M15.71 8.29 18.36 5.64M8.29 8.29 5.64 5.64M15.71 15.71l2.65 2.65M8.29 15.71 5.64 18.36" }],
      ],
    },
    banknote: {
      // waved by its corner
      anim: "flutter", origin: "3 12",
      els: [
        ["s", "path", { d: rr(3, 6, 18, 12, 3.75) }],
        ["c", "circle", { cx: 12, cy: 12, r: 2.75 }],
        ["d", "circle", { cx: 6.75, cy: 9.75, r: 1 }],
        ["d", "circle", { cx: 17.25, cy: 14.25, r: 1 }],
      ],
    },
    coins: {
      // The stack opens: each coin rises in proportion to its height, so they never collide
      els: [
        ["s", "path", { d: rr(4, 15.5, 14, 5, 2.5) }],
        ["k", "path", { d: rr(6, 10.5, 14, 5, 2.5), anim: "lift", y: -1.75, origin: "13 15.5" }],
        ["k", "path", { d: rr(4.5, 5.5, 14, 5, 2.5), anim: "lift", y: -3, origin: "11.5 10.5" }],
      ],
    },
    "currency-exchange": {
      // point-symmetric, so the two coins trade places on a half turn
      anim: "turn",
      deg: 180,
      origin: "12 12",
      els: [
        ["s", "circle", { cx: 7.75, cy: 7.75, r: 4 }],
        ["s", "circle", { cx: 16.25, cy: 16.25, r: 4 }],
        ["l", "path", { d: arcArrow(-80, -10, 8.75, 4) }],
        ["l", "path", { d: arcArrow(100, 170, 8.75, 4) }],
      ],
    },
    "wallet-cards": {
      els: [
        ["s", "path", { d: rr(9, 3, 10.5, 8, 2.25), anim: "nudge", y: -2 }],
        ["k", "path", { d: rr(5, 5.5, 10.5, 8, 2.25), anim: "nudge", y: -2, delay: 0.09 }],
        ["k", "path", { d: rr(3, 9.5, 17.5, 11, 4.25) }],
        ["k", "path", { d: rr(14, 12.5, 7, 5.5, 2.25) }],
        ["d", "circle", { cx: 17.25, cy: 15.25, r: 1.1 }],
      ],
    },
  });
})();

})();
;(function () {
// Dev: code, data & math. All paths drawn from grid geometry.
(function () {
  const f = (v) => +v.toFixed(2);
  // Polyline/polygon whose corners are true arcs: pts = [[x, y, r], ...] (r ignored on open ends).
  const soft = (pts, closed = true) => {
    const n = pts.length;
    let d = closed ? "" : `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
      const [vx, vy, r] = pts[i], [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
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
  const flip = (pts) => pts.map(([x, y, r]) => [24 - x, y, r]);
  const polar = (cx, cy, r, deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
  // Arc of radius r around (cx, cy), symmetric about the vertical, spanning ±deg from the top (as wifi in media.js).
  const topArc = (cx, cy, r, deg) => {
    const s = Math.sin((deg * Math.PI) / 180) * r, c = Math.cos((deg * Math.PI) / 180) * r;
    return `M${f(cx - s)} ${f(cy - c)}a${r} ${r} 0 0 1 ${f(2 * s)} 0`;
  };

  // Shared silhouettes from files.js / media.js.
  const FILE = "M5 7.5Q5 3 9.5 3h2q1.75 0 3 1.25l3.25 3.25Q19 8.75 19 10.5v6Q19 21 14.5 21h-5Q5 21 5 16.5Z";
  const FOLD = "M12.75 3.5v2.75q0 2.75 2.75 2.75h3";
  const FOLDER = "M3 8.5Q3 4 7.5 4h1.25c2.75 0 2.25 2.25 5.25 2.25h2.5Q21 6.25 21 10.75v4.5Q21 20 16.25 20h-8.5Q3 20 3 15.25Z";
  const CLOUD = "M7 19A4 4 0 0 1 7 11A5.5 5.5 0 0 1 18 11.1A4 4 0 0 1 17 19Z";
  const SQUARE = Icons.roundRect(3, 3.5, 18, 17, 5);
  const slash = ["k", "path", { d: "M3.5 3.5l17 17", anim: "draw", delay: 0.1 }];

  // git: same node (r 2.5, `s`) and stroke as git-branch / git-commit.
  const node = (cx, cy, delay) => ["s", "circle", { cx, cy, r: 2.5, anim: "pop", s: 1.22, ...(delay ? { delay } : {}) }];

  // Keep the scan inside the paper or folder.
  const lens = (cx, cy, r, len) => {
    const o = r / Math.SQRT2;
    const tip = [f(cx + o + len), f(cy + o + len)];
    return ["c", "path", { d: `M${f(cx + o)} ${f(cy + o)}L${tip[0]} ${tip[1]}M${f(cx - r)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0Z`, anim: "inspect", origin: tip.join(" ") }];
  };

  // binary digits: 0 = pill, 1 = stem with a soft flag
  const zero = (x, y, delay) => ["l", "path", { d: rr(x, y, 5, 7, 2.5), anim: "blink", delay }];
  const one = (x, y, delay) => ["l", "path", { d: soft([[x, y + 2, 0], [x + 2.5, y, 1.5], [x + 2.5, y + 7, 0]], false), anim: "blink", delay }];

  // asterisk arms: three strokes through (cx, cy)
  const star = (cx, cy, r) => [90, 30, 150].map((a) => {
    const [x1, y1] = polar(cx, cy, r, a), [x2, y2] = polar(cx, cy, r, a + 180);
    return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
  }).join("");

  // webhook: three rings; from each, a line runs out and wraps round the next ring (pinwheel, 120° symmetric)
  const webhook = () => {
    const cx = 12, cy = 13.25, R = 7.25, rho = 2.75, gap = 2.5;
    const V = [-90, 30, 150].map((a) => polar(cx, cy, R, a));
    // tangent from vertex i onto ring i+1, taken on the inner side
    const dirs = V.map((P, i) => {
      const C = V[(i + 1) % 3], d = Math.hypot(C[0] - P[0], C[1] - P[1]);
      return [Math.atan2(C[1] - P[1], C[0] - P[0]) + Math.asin(rho / d), Math.sqrt(d * d - rho * rho)];
    });
    return V.map((P, i) => {
      const C = V[(i + 1) % 3], [a, L] = dirs[i];
      const S = [P[0] + rho * Math.cos(a), P[1] + rho * Math.sin(a)]; // leave from the ring's opening
      const T = [P[0] + L * Math.cos(a), P[1] + L * Math.sin(a)];
      const sw = (T[0] - C[0]) * Math.sin(a) - (T[1] - C[1]) * Math.cos(a) > 0 ? 1 : -1;
      const tA = Math.atan2(T[1] - C[1], T[0] - C[0]);
      const eA = dirs[(i + 1) % 3][0] - (sw * gap) / rho; // stop short of the next line leaving this ring
      const span = ((((eA - tA) * sw) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const E = [C[0] + rho * Math.cos(tA + sw * span), C[1] + rho * Math.sin(tA + sw * span)];
      return `M${f(S[0])} ${f(S[1])}L${f(T[0])} ${f(T[1])}A${rho} ${rho} 0 ${span > Math.PI ? 1 : 0} ${sw > 0 ? 1 : 0} ${f(E[0])} ${f(E[1])}`;
    });
  };

  Icons.define("dev", {
    braces: {
      els: [
        ["l", "path", { d: "M9.5 3.5H9A2.5 2.5 0 0 0 6.5 6v3.5A2.5 2.5 0 0 1 4 12a2.5 2.5 0 0 1 2.5 2.5V18A2.5 2.5 0 0 0 9 20.5h.5", anim: "nudge", x: -2 }],
        ["l", "path", { d: "M14.5 3.5h.5A2.5 2.5 0 0 1 17.5 6v3.5A2.5 2.5 0 0 0 20 12a2.5 2.5 0 0 0-2.5 2.5V18a2.5 2.5 0 0 1-2.5 2.5h-.5", anim: "nudge", x: 2 }],
      ],
    },
    brackets: {
      els: [
        ["l", "path", { d: "M9.5 3.5H7.5A2.5 2.5 0 0 0 5 6v12a2.5 2.5 0 0 0 2.5 2.5h2", anim: "nudge", x: -2 }],
        ["l", "path", { d: "M14.5 3.5h2A2.5 2.5 0 0 1 19 6v12a2.5 2.5 0 0 1-2.5 2.5h-2", anim: "nudge", x: 2 }],
      ],
    },
    binary: {
      // digits flip over one after another like a split-flap counter
      els: [zero(4.5, 3.5, 0), one(15, 3.5, 0.08), one(5, 13.5, 0.16), zero(14.5, 13.5, 0.24)],
    },
    regex: {
      els: [
        ["l", "path", { d: star(15.5, 8.5, 5), anim: "turn", deg: 60, origin: "15.5 8.5" }],
        ["s", "circle", { cx: 6.5, cy: 17.5, r: 1.75, anim: "typing", delay: .14 }],
      ],
    },
    webhook: {
      // an event runs round the loop: each hook draws on in turn
      els: webhook().map((d, i) => ["l", "path", { d, anim: "draw", delay: i * 0.12 }]),
    },
    network: {
      // signal pulses out from the hub to the leaves
      els: [
        ["s", "path", { d: rr(9, 3, 6, 6, 2.25), anim: "pulse" }],
        ["l", "path", { d: "M12 9v3M6 15v-.5A2.5 2.5 0 0 1 8.5 12h7a2.5 2.5 0 0 1 2.5 2.5v.5", anim: "pulse", delay: 0.1 }],
        ["s", "path", { d: rr(3, 15, 6, 6, 2.25), anim: "pulse", delay: 0.2 }],
        ["s", "path", { d: rr(15, 15, 6, 6, 2.25), anim: "pulse", delay: 0.2 }],
      ],
    },
    workflow: {
      els: [
        ["s", "path", { d: rr(3, 3, 7, 7, 3), anim: "pop", s: 1.15 }],
        ["l", "path", { d: "M10 6.5h5a2.5 2.5 0 0 1 2.5 2.5v5", anim: "draw", delay: 0.1 }],
        ["s", "path", { d: rr(14, 14, 7, 7, 3), anim: "pop", s: 1.15, delay: 0.35 }],
      ],
    },
    "git-merge": {
      els: [
        ["l", "path", { d: "M6.5 8.5v7" }],
        ["l", "path", { d: "M15 14.5h-2a6.5 6.5 0 0 1-6.5-6", anim: "draw", delay: 0.08 }],
        node(17.5, 14.5),
        node(6.5, 6, 0.1),
        node(6.5, 18, 0.2),
      ],
    },
    "git-pull-request": {
      els: [
        ["l", "path", { d: "M6 8.5v7" }],
        ["l", "path", { d: "M18 15.5V9.5A3.5 3.5 0 0 0 14.5 6H12.5", anim: "draw", delay: 0.05 }],
        ["l", "path", { d: "M15.5 3 12.5 6l3 3", anim: "grow", origin: "12.5 6", delay: 0.3 }],
        node(18, 18),
        node(6, 6, 0.1),
        node(6, 18, 0.2),
      ],
    },
    "git-fork": {
      els: [
        ["l", "path", { d: "M12 15.5v-3", anim: "draw" }],
        ["l", "path", { d: "M12 12.5H9.5a3 3 0 0 1-3-3v-1", anim: "draw", delay: 0.12 }],
        ["l", "path", { d: "M12 12.5h2.5a3 3 0 0 0 3-3v-1", anim: "draw", delay: 0.12 }],
        node(12, 18),
        node(6.5, 6, 0.12),
        node(17.5, 6, 0.2),
      ],
    },
    "git-compare": {
      els: [
        ["l", "path", { d: "M6 8.5V15a3 3 0 0 0 3 3h3", anim: "draw" }],
        ["l", "path", { d: "M9.5 15.5 12 18l-2.5 2.5", anim: "grow", origin: "12 18", delay: 0.3 }],
        ["l", "path", { d: "M18 15.5V9a3 3 0 0 0-3-3h-3", anim: "draw", delay: 0.1 }],
        ["l", "path", { d: "M14.5 3.5 12 6l2.5 2.5", anim: "grow", origin: "12 6", delay: 0.4 }],
        node(6, 6),
        node(18, 18, 0.1),
      ],
    },
    container: {
      els: [
        ["s", "path", { d: rr(3, 5.5, 18, 13, 3) }],
        ["c", "path", { d: "M7.5 9v6M12 9v6M16.5 9v6", anim: "draw" }],
      ],
    },
    boxes: {
      // The pair rises beneath the upper crate.
      els: [
        ["s", "path", { d: rr(3, 14.25, 6.75, 6.75, 2.25) }],
        ["s", "path", { d: rr(14.25, 14.25, 6.75, 6.75, 2.25) }],
        ["s", "path", { d: rr(8.63, 3, 6.75, 6.75, 2.25) }],
      ].map((e, i) => (e[2] = { ...e[2], anim: "lift", y: [-1.5, -1.5, -2.5][i], origin: `${[6.38, 17.63, 12][i]} ${[21, 21, 9.75][i]}`, delay: [0, 0.08, 0.2][i] }, e)),
    },
    infinity: {
      els: [["l", "path", { d: "M12 12C10 9 8.5 8.25 6.75 8.25A3.75 3.75 0 0 0 6.75 15.75C8.5 15.75 10 15 12 12S15.5 8.25 17.25 8.25A3.75 3.75 0 0 1 17.25 15.75C15.5 15.75 14 15 12 12Z", anim: "draw" }]],
    },
    asterisk: { els: [["l", "path", { d: star(12, 12, 8.5), anim: "turn", deg: 60, origin: "12 12" }]] },
    equal: {
      els: [
        ["l", "path", { d: "M4.5 9h15", anim: "draw" }],
        ["l", "path", { d: "M4.5 15h15", anim: "draw", delay: 0.1 }],
      ],
    },
    divide: {
      els: [
        ["l", "path", { d: "M4.5 12h15" }],
        ["s", "circle", { cx: 12, cy: 6, r: 1, anim: "nudge", y: -2 }],
        ["s", "circle", { cx: 12, cy: 18, r: 1, anim: "nudge", y: 2 }],
      ],
    },
    sigma: {
      els: [["l", "path", { d: soft([[17.5, 6.5, 0], [17.5, 4, 1.25], [6.5, 4, 2], [12.5, 12, 1.5], [6.5, 20, 2], [17.5, 20, 1.25], [17.5, 17.5, 0]], false), anim: "draw" }]],
    },
    pi: {
      els: [["l", "path", { d: "M4 9.5A3 3 0 0 1 7 6.5H20M9.5 6.5V14q0 4-3 6M15.5 6.5V17a3 3 0 0 0 3 3h1", anim: "draw" }]],
    },
    function: {
      els: [
        ["l", "path", { d: "M18.5 5C17.8 3.6 15 3 14.4 5.2L9.6 18.8C9 21 6.2 20.4 5.5 19", anim: "draw" }],
        ["l", "path", { d: "M8 10h8.5", anim: "draw", delay: 0.13 }],
      ],
    },
    variable: {
      els: [
        ["l", "path", { d: "M7.5 3.5a13.5 13.5 0 0 0 0 17", anim: "nudge", x: -1.5 }],
        ["l", "path", { d: "M16.5 3.5a13.5 13.5 0 0 1 0 17", anim: "nudge", x: 1.5 }],
        ["l", "path", { d: "M9.75 9.75l4.5 4.5M14.25 9.75l-4.5 4.5", anim: "turn", deg: 90, origin: "12 12", delay: 0.06 }],
      ],
    },
    sheet: {
      els: [
        ["s", "path", { d: SQUARE }],
        ["c", "path", { d: "M3 9.5h18" }],
        ["c", "path", { d: "M9.5 9.5v11", anim: "draw", delay: 0.05 }],
        ["c", "path", { d: "M3 15h18", anim: "draw", delay: 0.15 }],
      ],
    },
    "cloud-off": { els: [["s", "path", { d: CLOUD }], slash] },
    "wifi-off": {
      els: [
        ["s", "circle", { cx: 12, cy: 18.5, r: 0.5 }],
        ["l", "path", { d: topArc(12, 18.5, 4.5, 38) }],
        ["l", "path", { d: topArc(12, 18.5, 9, 38) }],
        ["l", "path", { d: topArc(12, 18.5, 13.5, 38) }],
        slash,
      ],
    },
    unlink: {
      els: [
        ["l", "path", { d: "M8.5 7.5H6a4.5 4.5 0 0 0 0 9h2.5", transform: "rotate(-45 12 12)", anim: "nudge", x: -1.25, y: 1.25 }],
        ["l", "path", { d: "M15.5 7.5H18a4.5 4.5 0 0 1 0 9h-2.5", transform: "rotate(-45 12 12)", anim: "nudge", x: 1.25, y: -1.25 }],
        ["l", "path", { d: "M12 3.5v2.5M12 18v2.5", transform: "rotate(-45 12 12)", anim: "grow", origin: "12 12", delay: 0.1 }],
      ],
    },
    "file-search": { els: [["s", "path", { d: FILE }], ["c", "path", { d: FOLD, weight: .82 }], lens(11.25, 13.25, 3, 2.75)] },
    "file-code": {
      els: [
        ["s", "path", { d: FILE }],
        ["c", "path", { d: FOLD, weight: .82 }],
        ["c", "path", { d: "M10 12l-2 2.25 2 2.25", anim: "nudge", x: -1.25 }],
        ["c", "path", { d: "M14 12l2 2.25-2 2.25", anim: "nudge", x: 1.25 }],
      ],
    },
    "folder-search": { els: [["s", "path", { d: FOLDER }], lens(11, 12.25, 3, 2.75)] },
  });
})();

})();
;(function () {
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

})();
;(function () {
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

})();
;(function () {
// Editor: text formatting. Letterforms are soft geometric strokes; every acute tip is filleted.
(function () {
  const f = (v) => +v.toFixed(2);
  // Polyline through [x, y, r?] points; any point with r gets a true arc fillet. closed → polygon.
  function poly(pts, closed = false) {
    const n = pts.length;
    return pts.map(([x, y, r], i) => {
      const cmd = i ? "L" : "M";
      if (!r || (!closed && (i === 0 || i === n - 1))) return `${cmd}${f(x)} ${f(y)}`;
      const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n];
      const l1 = Math.hypot(ax - x, ay - y), l2 = Math.hypot(bx - x, by - y);
      const u = [(ax - x) / l1, (ay - y) / l1], v = [(bx - x) / l2, (by - y) / l2];
      const t = r / Math.tan(Math.acos(u[0] * v[0] + u[1] * v[1]) / 2);
      const sweep = u[0] * v[1] - u[1] * v[0] < 0 ? 1 : 0;
      return `${cmd}${f(x + u[0] * t)} ${f(y + u[1] * t)}A${r} ${r} 0 0 ${sweep} ${f(x + v[0] * t)} ${f(y + v[1] * t)}`;
    }).join("") + (closed ? "Z" : "");
  }
  // Points along a 45° axis (lower-left → upper-right) from o: a = along, b = across.
  const K = Math.SQRT1_2;
  const ax45 = (o, list) => list.map(([a, b, r]) => [o[0] + (a + b) * K, o[1] + (b - a) * K, r]);
  const rr = Icons.roundRect;

  // Digits. "1": short flag filleted into the stem (no needle at the top).
  const one = (x, y, h) => poly([[x - 2.5, y + 1.4], [x, y, 1.5], [x, y + h]]);
  // "2": round shoulder, S-curve down into a square-ish foot (90° corner, no acute tip).
  const two = (x, y, w, h) => {
    const R = w / 2, k = h - R;
    return `M${x} ${y + R}a${R} ${R} 0 0 1 ${w} 0C${x + w} ${f(y + R + k * 0.45)} ${x} ${f(y + h - k * 0.4)} ${x} ${y + h}h${w}`;
  };

  // B: stem + two bowls with softened outer corners. Drawn twice, ±.5 apart, so the stems get bold-face weight.
  const B =
    "M6.75 12V5.5A1.5 1.5 0 0 1 8.25 4h4a4 4 0 0 1 0 8H6.75" +
    "M6.75 12h6.5a4 4 0 0 1 0 8h-5a1.5 1.5 0 0 1-1.5-1.5V12";
  const H = (l, r, t, b) => `M${l} ${t}V${b}M${r} ${t}V${b}M${l} ${(t + b) / 2}H${r}`;
  const X = (x, y) => `M${x} ${y}l8 9M${x + 8} ${y}l-8 9`;
  // a soft-ended T bar: the ends curl down like a slab serif
  const tBar = (l, r, y) => `M${l} ${y + 2.5}V${y + 1.5}A1.5 1.5 0 0 1 ${l + 1.5} ${y}H${r - 1.5}A1.5 1.5 0 0 1 ${r} ${y + 1.5}V${y + 2.5}`;

  const ROWS = [4.5, 9.5, 14.5, 19.5];
  const lines = (spans, motion) => spans.map(([a, b], i) => ["l", "path", { d: `M${a} ${ROWS[i]}H${b}`, ...motion(i) }]);

  // Highlighter: body + chisel tip along the diagonal; eraser: one block with a sleeve band.
  const HL = [6, 15.75];
  const ER = [6.5, 15];

  Icons.define("editor", {
    bold: {
      els: [
        ["l", "path", { d: B, transform: "translate(-.5 0)", anim: "nudge", x: -.38 }],
        ["l", "path", { d: B, transform: "translate(.5 0)", anim: "nudge", x: .38 }],
      ],
    },
    italic: {
      // leans further over, pivoting on the baseline
      anim: "tilt",
      deg: 12,
      origin: "10.3 20",
      els: [["l", "path", { d: "M10.2 4h7M13.7 4l-3.4 16M6.8 20h7" }]],
    },
    underline: {
      els: [
        ["l", "path", { d: "M7 3.75v6.5a5 5 0 0 0 10 0v-6.5" }],
        ["l", "path", { d: "M5 20.25h14", anim: "draw" }],
      ],
    },
    strikethrough: {
      els: [
        ["l", "path", { d: "M16.5 7.25C16 5.25 14.25 4 12 4 9.5 4 7.5 5.5 7.5 7.75 7.5 12.75 16.5 11.25 16.5 16.25 16.5 18.5 14.5 20 12 20 9.75 20 8 18.75 7.5 16.75" }],
        ["l", "path", { d: "M3.5 12h17", anim: "draw" }],
      ],
    },
    heading: {
      els: [["l", "path", { d: H(6, 18, 4, 20), anim: "draw" }]],
    },
    "heading-1": {
      els: [
        ["l", "path", { d: H(4, 12, 4.5, 19.5), anim: "draw" }],
        ["l", "path", { d: one(19.5, 9.5, 10), anim: "draw", delay: 0.13 }],
      ],
    },
    "heading-2": {
      els: [
        ["l", "path", { d: H(3.5, 11.5, 4.5, 19.5), anim: "draw" }],
        ["l", "path", { d: two(15.75, 9.5, 4.75, 10), anim: "draw", delay: 0.13 }],
      ],
    },
    type: {
      anim: "typeset", origin: "12 20",
      els: [
        ["l", "path", { d: tBar(5, 19, 4) }],
        ["l", "path", { d: "M12 4v16M9.5 20h5" }],
      ],
    },
    quote: {
      els: [
        ["s", "circle", { cx: 7, cy: 15, r: 2.75, anim: "typeset", origin: "7 17.75" }],
        ["l", "path", { d: "M4.25 15c0-4 1.75-7 5.25-8.5", anim: "typeset", origin: "7 17.75" }],
        ["s", "circle", { cx: 17, cy: 15, r: 2.75, anim: "typeset", origin: "17 17.75", delay: 0.12 }],
        ["l", "path", { d: "M14.25 15c0-4 1.75-7 5.25-8.5", anim: "typeset", origin: "17 17.75", delay: 0.12 }],
      ],
    },

    "align-left": { els: lines([[3.5, 20.5], [3.5, 14], [3.5, 18], [3.5, 11.5]], (i) => ({ anim: "nudge", x: -2.5, delay: i * 0.07 })) },
    "align-center": { els: lines([[3.5, 20.5], [7, 17], [5, 19], [8, 16]], (i) => ({ anim: "nudge", x: i % 2 ? -2 : 2, delay: i * 0.06 })) },
    "align-right": { els: lines([[3.5, 20.5], [10, 20.5], [6, 20.5], [12.5, 20.5]], (i) => ({ anim: "nudge", x: 2.5, delay: i * 0.07 })) },
    "align-justify": { els: lines([[3.5, 20.5], [3.5, 20.5], [3.5, 20.5], [3.5, 20.5]], (i) => ({ anim: "draw", delay: i * 0.09 })) },

    "list-ordered": {
      els: [
        ["l", "path", { d: one(6.5, 3.25, 5.5), anim: "pop", s: 1.25, origin: "5.5 6" }],
        ["l", "path", { d: two(3.5, 15.25, 4, 5.5), anim: "pop", s: 1.25, origin: "5.5 18", delay: 0.16 }],
        ["l", "path", { d: "M11.5 6h9", anim: "draw", delay: 0.04 }],
        ["l", "path", { d: "M11.5 12h9", anim: "draw", delay: 0.12 }],
        ["l", "path", { d: "M11.5 18h9", anim: "draw", delay: 0.2 }],
      ],
    },
    "list-checks": {
      els: [
        ["l", "path", { d: "M3.5 6.25l2 2 4-4.5", anim: "draw" }],
        ["l", "path", { d: "M3.5 18.25l2 2 4-4.5", anim: "draw", delay: 0.2 }],
        ["l", "path", { d: "M13 6h7.5" }],
        ["l", "path", { d: "M13 12h7.5" }],
        ["l", "path", { d: "M13 18h7.5" }],
      ],
    },
    "indent-increase": {
      els: [
        ["l", "path", { d: "M3.5 4.5h17M3.5 19.5h17" }],
        ["l", "path", { d: "M4 8.5l3.5 3.5L4 15.5", anim: "nudge", x: 2 }],
        ["l", "path", { d: "M12.5 9.5h8", anim: "nudge", x: 1.5, delay: 0.08 }],
        ["l", "path", { d: "M12.5 14.5h8", anim: "nudge", x: 1.5, delay: 0.13 }],
      ],
    },
    "indent-decrease": {
      els: [
        ["l", "path", { d: "M3.5 4.5h17M3.5 19.5h17" }],
        ["l", "path", { d: "M7.5 8.5 4 12l3.5 3.5", anim: "nudge", x: -2 }],
        ["l", "path", { d: "M12.5 9.5h8", anim: "nudge", x: -1.5, delay: 0.08 }],
        ["l", "path", { d: "M12.5 14.5h8", anim: "nudge", x: -1.5, delay: 0.13 }],
      ],
    },
    subscript: {
      els: [
        ["l", "path", { d: X(4, 4.5) }],
        ["l", "path", { d: two(15.5, 15, 4, 5.5), anim: "nudge", y: 2 }],
      ],
    },
    superscript: {
      els: [
        ["l", "path", { d: X(4, 10.5) }],
        ["l", "path", { d: two(15.5, 3.5, 4, 5.5), anim: "nudge", y: -2 }],
      ],
    },
    highlighter: {
      els: [
        ["s", "path", { d: poly(ax45(HL, [[16.5, -3.25, 2.5], [16.5, 3.25, 2.5], [8, 3.25, 1], [5.5, 2, 1], [1, 2, 1.5], [2.75, -2, 1.5], [5.5, -2, 1], [8, -3.25, 1]]), true), anim: "nudge", x: 3 }],
        ["c", "path", { d: poly(ax45(HL, [[8.75, -3.25], [8.75, 3.25]])), anim: "nudge", x: 3 }],
        ["l", "path", { d: "M4 20.5h10", anim: "draw" }],
      ],
    },
    eraser: {
      els: [
        ["s", "path", { d: poly(ax45(ER, [[0, -3.5, 3], [14, -3.5, 3], [14, 3.5, 3], [0, 3.5, 3]]), true), anim: "shake", x: 2 }],
        ["c", "path", { d: poly(ax45(ER, [[5.5, -3.5], [5.5, 3.5]])), anim: "shake", x: 2 }],
        ["l", "path", { d: "M11 20.5h9.5" }],
      ],
    },
    pilcrow: {
      els: [
        ["s", "path", { d: "M13 4h-3a4 4 0 0 0 0 8h3Z", anim: "pop", s: 1.15, origin: "13 8" }],
        ["l", "path", { d: "M13 12v8", anim: "draw", delay: 0.12 }],
        ["l", "path", { d: "M13 4h5v16", anim: "draw", delay: 0.2 }],
      ],
    },
    "case-sensitive": {
      els: [
        ["l", "path", { d: poly([[3, 19], [7.5, 5.5, 2], [12, 19]]) + "M4.6 15h5.8", anim: "draw" }],
        ["l", "circle", { cx: 17.5, cy: 16.5, r: 2.5, anim: "draw", delay: 0.13 }],
        ["l", "path", { d: "M20 14v5", anim: "draw", delay: 0.26 }],
      ],
    },
    "wrap-text": {
      els: [
        ["l", "path", { d: "M3.5 6h17M3.5 18h5" }],
        ["l", "path", { d: "M3.5 12h14a3 3 0 0 1 0 6H13", anim: "draw" }],
        ["l", "path", { d: "M15.5 15.5 13 18l2.5 2.5", anim: "grow", origin: "13 18", delay: 0.36 }],
      ],
    },
    "remove-formatting": {
      els: [
        ["l", "path", { d: tBar(4, 16, 4) + "M10 4v15.5", anim: "shake", x: 1.25, delay: 0.1 }],
        ["l", "path", { d: "M15 15l5 5M20 15l-5 5", anim: "turn", deg: 90, origin: "17.5 17.5" }],
      ],
    },
    "text-cursor": {
      // blinks like a caret
      anim: "pulse",
      els: [
        ["l", "path", { d: "M8.5 4c2.25 0 3.5 1 3.5 3.25v9.5c0 2.25-1.25 3.25-3.5 3.25M15.5 4c-2.25 0-3.5 1-3.5 3.25M15.5 20c-2.25 0-3.5-1-3.5-3.25" }],
      ],
    },
    "spell-check": {
      els: [
        ["l", "path", { d: "M9.5 5.5V11", anim: "typeset", origin: "7 11" }],
        ["l", "circle", { cx: 6.75, cy: 8.25, r: 2.75, anim: "typeset", origin: "7 11" }],
        ["l", "path", { d: "M14 3v8", anim: "typeset", origin: "16.5 11", delay: 0.08 }],
        ["l", "circle", { cx: 16.75, cy: 8.25, r: 2.75, anim: "typeset", origin: "16.5 11", delay: 0.08 }],
        ["l", "path", { d: "M10.5 17l3 3 6.5-6.5", anim: "draw", delay: 0.2 }],
      ],
    },
    table: {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 17, 17, 5) }],
        ["c", "path", { d: "M5.5 9h13", anim: "draw" }],
        ["c", "path", { d: "M12 9v9.5", anim: "draw", delay: 0.1 }],
        ["c", "path", { d: "M5.5 14.75h13", anim: "draw", delay: 0.2 }],
      ],
    },
  });
})();

})();
;(function () {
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

})();
;(function () {
// Compact 21 × 15 flags. Build from fields of color, in local flag coordinates.
// Narrow heraldic details are simplified optically for toolbar sizes.
const white = "#fff", red = "#e42e44", blue = "#174ba5", navy = "#153574", gold = "#ffcf32";
const green = "#07945a", black = "#1b202b";
const rect = (fill, x = 0, y = 0, width = 21, height = 15) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const path = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
const disc = (fill, cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const star = (color, x, y, r, tips = 5, phase = -90) => path(color, repeat(tips * 2, i => {
  const a = (phase + 180 * i / tips) * Math.PI / 180, radius = i % 2 ? r * .42 : r;
  return `${i ? "L" : "M"}${+(x + radius * Math.cos(a)).toFixed(2)} ${+(y + radius * Math.sin(a)).toFixed(2)}`;
}) + "Z");
// Paint successive bands over a solid ground to avoid hairline seams at fractional zoom.
const bands = (...colors) => colors.map((color, i) => rect(color, 0, 15 * i / colors.length)).join("");
const vertical = (a, b, c) => rect(a) + rect(b, 7) + rect(c, 14);
const cross = (color, w, x = 8) => rect(color, x - w / 2, 0, w) + rect(color, 0, 7.5 - w / 2, 21, w);
const nordic = (field, outer, inner) => rect(field) + cross(outer, inner ? 4.5 : 3) + (inner ? cross(inner, 2.25) : "");
const crescent = (color, field, x, y, r) => disc(color, x, y, r) + disc(field, x + .41 * r, y - .05 * r, .81 * r);
const sun = (x, y, r) => star(gold, x, y, r, 12) + disc(gold, x, y, r * .64);
const mirror = (art, axis = 10.5) => art + `<g transform="translate(${2 * axis} 0) scale(-1 1)">${art}</g>`;
const wreath = mirror(path("#147347","M10.75 10.5Q7 10 7.5 6Q8.5 6.75 8.25 7.7L9 7.45L8.85 8.6L9.65 8.5Q9.5 9.55 10.75 10Z"));
const pentagram = (color, width) =>
  `<path d="M10.5 3.15L13.12 11.2L6.27 6.22H14.73L7.88 11.2Z" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;
const union = rect(navy) + path(white, "M0 0H2.6L21 13V15H18.4L0 2ZM21 0H18.4L0 13V15H2.6L21 2Z")
  + path(red, "M0 0L10.5 7.5H8.6L0 1.35ZM21 15L10.5 7.5H12.4L21 13.65ZM21 0L10.5 7.5V6.15L19.1 0ZM0 15L10.5 7.5V8.85L1.9 15Z")
  + cross(white, 5, 10.5) + cross(red, 2.9, 10.5);
const canton = `<g transform="scale(.5)">${union}</g>`;
const flags = {};
function flag(code, label, art) {
  flags["flag-" + code] = {
    label, anim: "flutter", origin: "1.5 12",
    els: [["d", "rect", { x: 1.5, y: 4.5, width: 21, height: 15, rx: 3.25 }]],
    art: `<g transform="translate(1.5 4.5)">${art}<rect width="21" height="15" rx="3.25" fill="none" stroke="#102342" stroke-opacity=".15" stroke-width="1.35"/></g>`,
  };
}

flag("us", "United States", rect("#ce2943") + repeat(6, i => rect(white, 0, (2*i+1)*15/13, 21, 15/13))
  + rect(navy, 0, 0, 9.75, 8.08) + repeat(9, j => repeat(j%2 ? 5 : 6, i => disc(white, .95 + i*1.56 + (j%2)*.78, .8 + j*.81, .3))));
flag("ca", "Canada", rect(red) + rect(white, 5, 0, 11)
  + path(red, "M10.5 1.9L11.65 4.3L12.7 3.8L12.2 7L13.85 5.45L14 6.6L15.25 6.8L14.55 8.4L15 8.8L12.4 10.6L12.8 11.55L10.9 11.25L10.85 13.3H10.15L10.1 11.25L8.2 11.55L8.6 10.6L6 8.8L6.45 8.4L5.75 6.8L7 6.6L7.15 5.45L8.8 7L8.3 3.8L9.35 4.3Z"));
flag("mx", "Mexico", vertical("#007351", white, "#d82639") + path(green, "M8 7Q10.5 11.4 13 7Q12.9 10.2 10.5 10.2T8 7") + path("#925c27", "M8.65 6L10.4 5L12.4 5.6L12.65 8.55L10.8 7.5L9.45 8.5L10 6.6Z"));
flag("br", "Brazil", rect("#009b48") + path(gold,"M1.5 7.5L10.5 1L19.5 7.5L10.5 14Z") + disc(navy,10.5,7.5,3.9) + path(white,"M6.65 6.85Q10.6 6.5 13.92 9.4L14.25 8.6Q10.75 5.75 6.9 6Z"));
flag("ar", "Argentina", bands("#79b9eb",white,"#79b9eb") + sun(10.5,7.5,2.2));
flag("cl", "Chile", bands(white,red) + rect(blue,0,0,7.5,7.5) + star(white,3.8,3.95,2.35));
flag("co", "Colombia", bands(gold,gold,blue,red));
flag("pe", "Peru", vertical(red,white,red));
flag("cr", "Costa Rica", bands(navy,white,red,red,white,navy));
flag("cu", "Cuba", bands(blue,white,blue,white,blue) + path(red,"M0 0L10.5 7.5L0 15Z") + star(white,3.7,7.5,2.2));
flag("jm", "Jamaica", rect(green) + path(black,"M0 0L10.5 7.5L0 15ZM21 0L10.5 7.5L21 15Z") + path(gold,"M0 0H1.8L21 13.65V15H19.2L0 1.35ZM21 0H19.2L0 13.65V15H1.8L21 1.35Z"));
flag("ag", "Antigua and Barbuda", rect(black) + star(gold,10.5,6,5.15,16) + disc(gold,10.5,6,2.65)
  + rect("#197bcc",0,6) + rect(white,0,9) + path("#d9183f","M0 0L10.5 15H0ZM21 0V15H10.5Z"));
flag("bs", "Bahamas", bands("#00a6b4",gold,"#00a6b4") + path(black,"M0 0L10.5 7.5L0 15Z"));
flag("do", "Dominican Republic", rect(white) + rect(navy,0,0,8.75,5.75) + rect("#d41d3c",12.25,0,8.75,5.75)
  + rect("#d41d3c",0,9.25,8.75,5.75) + rect(navy,12.25,9.25,8.75,5.75)
  + `<g transform="translate(3.15 2.25) scale(.7)">${wreath}</g>`
  + path(navy,"M8.85 5.65Q10.5 4.85 12.15 5.65L11.8 6.2H9.2ZM9.25 6.55H11.75V8.1L10.5 8.9L9.25 8.1Z")
  + path(red,"M10.5 6.55H11.75V7.55H10.5ZM9.25 7.55H10.5V8.9L9.25 8.1Z") + rect(white,10.25,6.55,.5,2.1) + rect(white,9.25,7.3,2.5,.5));
flag("ec", "Ecuador", bands("#ffda29","#ffda29","#164296","#e62739")
  + mirror(path(red,"M6.9 5.8L10.5 8.25V11Q7.2 11.6 6.9 5.8Z") + path(gold,"M7.2 5.6L10.5 8V10Q7.7 10 7.2 5.6Z"))
  + path("#925920","M8.45 7.75Q8.45 4.7 10.5 4.7T12.55 7.75T10.5 10.8T8.45 7.75Z")
  + disc("#64c5f6",10.5,7.45,1.65) + path(white,"M8.85 8L10 6.45L11.3 8Z")
  + path("#158350","M8.85 8L9.7 7.4L12.1 8Q10.5 11.3 8.85 8Z")
  + path("#49301f","M6.3 3.7Q8.1 2.7 10 4L9.7 3.05H10.95L11.1 4Q13 2.7 14.7 3.7L12.4 4.45L10.5 5.75L8.6 4.45Z"));
flag("sv", "El Salvador", bands("#1249a0",white,"#1249a0") + wreath
  + path(gold,"M8.7 8.7L10.5 5.35L12.3 8.7Z") + path("#298ad1","M9.5 8.2L10.5 6.4L11.5 8.2Z")
  + path(green,"M9.05 8.6L10.1 7.7L10.6 8L11.2 7.65L12 8.6Z") + disc(red,10.5,6.8,.36));
flag("gt", "Guatemala", vertical("#4997ce",white,"#4997ce") + wreath
  + path("#cfa548","M8.6 6H12.1L12.5 8.8H9.1Z") + path("#ffe698","M9.1 6.5H11.7L12 8.3H9.5Z")
  + path("#008453","M9.3 5.85Q9.9 4 11.35 5.25L12.1 5.5L11.2 5.9Q10.2 5.4 9.45 7.35Z") + disc(red,10.1,5.9,.43));
flag("gy", "Guyana", rect("#009868") + path(white,"M0 0L21 7.5L0 15Z") + path(gold,"M0 .95L18.4 7.5L0 14.05Z")
  + path(black,"M0 0L11.6 7.5L0 15Z") + path("#da243b","M0 1.25L9.65 7.5L0 13.75Z"));
flag("pa", "Panama", rect(white) + rect("#da1e3c",10.5,0,10.5,7.5) + rect(navy,0,7.5,10.5,7.5)
  + star(navy,5.25,4,2.7) + star("#da1e3c",15.75,11.4,2.7));
flag("lc", "Saint Lucia", rect("#65c7ee") + path(white,"M10.5 1L16.35 13.25H4.65Z")
  + path(black,"M10.5 3.5L15.3 13.25H5.7Z") + path(gold,"M10.5 7.5L16.35 13.25H4.65Z"));
flag("tt", "Trinidad and Tobago", rect("#da1935") + path(white,"M0 0H5.75L21 12V15H15.25L0 3Z")
  + path(black,"M0 0H4.1L21 13.3V15H16.9L0 1.7Z"));

flag("gb", "United Kingdom", union);
flag("eu", "European Union", rect("#1643a2") + repeat(12, i => star(gold,10.5+4.9*Math.cos(i*Math.PI/6),7.5+4.9*Math.sin(i*Math.PI/6),.99)));
flag("fr", "France", vertical("#173677",white,"#ef3248"));
flag("de", "Germany", bands(black,"#e62831",gold));
flag("it", "Italy", vertical(green,white,red));
flag("ie", "Ireland", vertical("#0b9d70",white,"#ff893a"));
flag("be", "Belgium", vertical(black,"#ffdf43",red));
flag("nl", "Netherlands", bands("#bb293b",white,"#224888"));
flag("lu", "Luxembourg", bands(red,white,"#15b5e4"));
flag("es", "Spain", bands("#ca1c32",gold,gold,"#ca1c32") + rect("#bd2437",5,6.5,3,3) + path("#bd2437","M4.75 5L5.7 5.5L6.5 4.4L7.3 5.5L8.25 5L8 6H5Z") + rect(gold,6.25,6.5,.5,3) + rect(white,4,6.5,.6,3) + rect(white,8.4,6.5,.6,3));
flag("pt", "Portugal", rect("#00744c") + rect("#e92e39",8.4) + disc(gold,8.4,7.5,3.65) + path(red,"M6 5H10.8V8A2.4 2.4 0 0 1 6 8Z") + rect(white,7,6,2.8,3) + disc(navy,8.4,7.5,.75));
flag("ch", "Switzerland", rect("#ee2434") + path(white,"M8.9 2.5H12.1V5.9H15.5V9.1H12.1V12.5H8.9V9.1H5.5V5.9H8.9Z"));
flag("at", "Austria", bands(red,white,red));
flag("dk", "Denmark", nordic("#ce1539",white));
flag("se", "Sweden", nordic("#006cac",gold));
flag("fi", "Finland", nordic(white,"#153e86"));
flag("no", "Norway", nordic("#ce1839",white,navy));
flag("is", "Iceland", nordic(blue,white,red));
flag("pl", "Poland", bands(white,"#dc1744"));
flag("ua", "Ukraine", bands("#0974cc","#ffdb34"));
flag("cz", "Czechia", bands(white,red) + path(navy,"M0 0L10.5 7.5L0 15Z"));
flag("hu", "Hungary", bands(red,white,"#43815f"));
flag("bg", "Bulgaria", bands(white,"#009679",red));
flag("ro", "Romania", vertical(blue,gold,red));
flag("ru", "Russia", bands(white,blue,red));
flag("ee", "Estonia", bands("#4698db",black,white));
flag("lv", "Latvia", bands("#a0233d","#a0233d",white,"#a0233d","#a0233d"));
flag("lt", "Lithuania", bands(gold,"#007452","#c63339"));
flag("gr", "Greece", bands(blue,white,blue,white,blue,white,blue,white,blue) + rect(blue,0,0,8.33,8.33) + rect(white,0,3.33,8.33,1.67) + rect(white,3.33,0,1.67,8.33));
flag("tr", "Türkiye", rect("#e41d38") + crescent(white,"#e41d38",8.25,7.5,4.4) + star(white,13.9,7.5,2.25,5,180));
flag("hr", "Croatia", bands("#ed2937",white,"#133b90")
  + path(white,"M7 5H14V8.2Q14 11.75 10.5 12Q7 11.75 7 8.2Z")
  + path("#ed2937","M7.5 5.25H13.5V8.25Q13.5 11.25 10.5 11.25T7.5 8.25Z")
  + repeat(3, i => repeat(2, j => rect(white,8.7+j*2.4,5.25+i*2.4,1.2,i === 2 ? .9 : 1.2)))
  + repeat(2, i => repeat(3, j => rect(white,7.5+j*2.4,6.45+i*2.4,1.2,1.2)))
  + repeat(5, i => {
    const x = 7.5 + i*1.5, y = 2.25 + Math.abs(i-2)*.33;
    return path(i%2 ? navy : "#42a7df",`M${x} ${y}l.75 .55V5.25h-1.5V${y+.55}Z`) + disc(gold,x,y+1.35,.35);
  }));
flag("cy", "Cyprus", rect(white)
  + path("#d47b13","M4.25 5.45Q5.3 6.25 6.35 5.25Q7.7 5.8 8.4 4.95L9.25 4Q12.35 4.9 16.95 2.3L14.65 4.45L13.15 5.1Q12.25 6 14.3 7.45Q12.85 6.85 11.8 7.8L10.55 7.6L9.2 8.6Q7.75 8.1 7.3 9L5.1 8Z")
  + mirror(path("#53672c","M11.35 12.7Q5.35 11.65 4.75 8.9Q6 9.15 6.5 10Q6.4 9.5 6.8 9Q7.9 9.55 8.1 10.85L8.4 9.75Q9.45 11.25 11.75 12Z")));
flag("li", "Liechtenstein", bands("#123d87","#da153b")
  + path(gold,"M2.25 4.5Q1.75 2.6 4.45 2.65Q7.15 2.6 6.65 4.5L6.15 6.25H2.75Z")
  + path(black,"M2.85 4.2Q2.5 3.05 4.15 3.2V4.8ZM6.05 4.2Q6.4 3.05 4.75 3.2V4.8Z")
  + rect(gold,4.15,1.05,.6,2) + rect(gold,3.65,1.6,1.6,.55) + rect(black,3,5.35,2.9,.4));
flag("mt", "Malta", rect(white) + rect("#d81c3f",10.5)
  + path("#cf2144","M3.25 1.45H5.1V2.9H6.55V4.75H5.1V6.2H3.25V4.75H1.8V2.9H3.25Z")
  + rect("#acb3be",3.6,1.8,1.15,4.05) + rect("#acb3be",2.15,3.25,4.05,1.15) + disc("#777f8c",4.17,3.82,.76));
flag("sk", "Slovakia", bands(white,"#16438b","#e42641")
  + path(white,"M3.25 2.8H11.25V7Q11.25 10.75 7.25 12.35Q3.25 10.75 3.25 7Z")
  + path("#de2341","M3.85 3.4H10.65V7Q10.65 10.25 7.25 11.65Q3.85 10.25 3.85 7Z")
  + rect(white,6.75,4,1,5.85) + rect(white,5.5,4.9,3.5,.9) + rect(white,5,6.75,4.5,.9)
  + path("#16438b","M4.4 9.15Q5 8.35 5.9 9Q7.25 7 8.6 9Q9.5 8.35 10.1 9.15Q9.3 10.85 7.25 11.65Q5.2 10.85 4.4 9.15Z"));
flag("si", "Slovenia", bands(white,"#1049b2","#ed2939")
  + path(red,"M2.35 2.5Q5.25 1.5 8.15 2.5L7.9 5.5Q7.6 7.7 5.25 8.6Q2.9 7.7 2.6 5.5Z")
  + path("#1049b2","M2.75 2.35Q5.25 1.6 7.75 2.35L7.5 5.5Q7.2 7.4 5.25 8.05Q3.3 7.4 3 5.5Z")
  + path(white,"M3.1 5.85L4.15 4.45L4.55 5.05L5.25 3.95L5.95 5.05L6.35 4.45L7.4 5.85Q6.9 6.4 6.3 6T5.25 6T4.2 6T3.1 5.85M3.6 6.5Q4.1 6.2 4.75 6.5T5.8 6.5T6.9 6.5Q5.25 8.65 3.6 6.5Z")
  + star(gold,4.2,2.85,.56,6) + star(gold,6.3,2.85,.56,6) + star(gold,5.25,3.45,.5,6));
flag("al", "Albania", rect("#ed202b")
  + mirror(path("#101217","M10.5 5.35L9.85 4.45L10.1 3.2L9 2.1H7.4L6.5 2.85L8.35 3.15L8.7 4.3L7.35 4.95L5.85 4.3L4.7 2Q3.75 4.4 6 5.85L4.1 5.2Q4.25 6.5 6.5 7L4.15 7.1Q4.8 8.4 7 8.1L4.95 9.2Q6.45 9.85 8.45 7.8L8.95 9.15L7.4 10.4L5.65 10L6.5 11L5.7 11.75L7.4 11.35L8 12.2L8.15 11.1L9.75 10L8.6 12.25L10.5 11.2Z"))
  + path("#101217","M9 6H12L11.5 10L12.2 12.65L10.5 13.8L8.8 12.65L9.5 10Z"));
flag("ba", "Bosnia and Herzegovina", rect("#113c95") + path("#ffce1b","M4.5 0H16.75V15Z")
  + repeat(9, i => star(white,2.65+i*1.53,i*1.875,1.12)));
flag("md", "Moldova", vertical("#1147a1",gold,"#ce1836")
  + mirror(path("#93501e","M10.5 5.35L6.6 3.8L6.1 10.5L7.4 8.7L7.4 10.15L8.4 8.9L9.1 9.5L8.4 11.5L10.5 12.55Z"))
  + path("#93501e","M9.75 5.4L10.1 3.95L8.45 3.55L9.75 2.75L11.3 3.15L11.55 5.4Z")
  + path("#c71e39","M8.35 5.4H12.65V8.5Q12.6 10.2 10.5 10.7Q8.4 10.2 8.35 8.5Z")
  + path("#1147a1","M8.35 7.6H12.65V8.5Q12.6 10.2 10.5 10.7Q8.4 10.2 8.35 8.5Z")
  + path(gold,"M9 6Q10.5 7.85 12 6L11.3 7.6L11 9.1H10L9.7 7.6Z") + star(gold,10.5,6.1,.5));
flag("mc", "Monaco", bands("#ce1235",white));
flag("mk", "North Macedonia", rect("#d82230")
  + path("#ffdb28","M0 0H3.6L10.5 7.5L0 2.65ZM9 0H12L10.5 7.5ZM17.4 0H21V2.65L10.5 7.5ZM21 5.95V9.05L10.5 7.5ZM21 12.35V15H17.4L10.5 7.5ZM12 15H9L10.5 7.5ZM3.6 15H0V12.35L10.5 7.5ZM0 9.05V5.95L10.5 7.5Z")
  + disc("#d82230",10.5,7.5,2.85) + disc("#ffdb28",10.5,7.5,2.15));
flag("sm", "San Marino", bands(white,"#65b9e8") + `<g transform="translate(-5.25 -3.75) scale(1.5)">${wreath}</g>`
  + path("#c29536","M7.65 5H13.35V8Q13.35 10.5 10.5 11.25Q7.65 10.5 7.65 8Z")
  + path("#68bcef","M8.25 5.6H12.75V8Q12.75 10 10.5 10.55Q8.25 10 8.25 8Z")
  + repeat(3, i => rect(white,8.85+i*1.25,i === 1 ? 6 : 6.6,.8,2.45))
  + path("#288353","M8.45 8.9L9.3 8.2L10 8.55L10.5 7.95L11 8.55L11.7 8.2L12.55 8.9Q10.5 12.15 8.45 8.9Z")
  + path("#d7a229","M8.35 2.6L9.75 3.1L10.5 1.75L11.25 3.1L12.65 2.6L12.25 4.55H8.75Z"));
flag("rs", "Serbia", bands("#c5263e","#163967",white)
  + path("#c5263e","M3.55 4.65H10.95V9.6Q10.95 12.35 7.25 12.8Q3.55 12.35 3.55 9.6Z")
  + path(gold,"M4.35 2.3L6.15 2.95L7.25 1.5L8.35 2.95L10.15 2.3L9.65 4.25H4.85Z")
  + mirror(path(white,"M7.25 6.4L6.7 5H5.4L6.15 6.35L4.35 5.75L4.05 10.3L5.6 8.85L5.2 10.3L6.35 9.6L5.85 11.55L7.25 12Z"),7.25)
  + rect("#c5263e",5.85,6.9,2.8,2.95) + rect(white,6.95,6.9,.6,2.95) + rect(white,5.85,8.05,2.8,.6));
flag("am", "Armenia", bands("#d91e3c","#133889","#f5a631"));

flag("jp", "Japan", rect(white) + disc("#cb153c",10.5,7.5,4.55));
flag("cn", "China", rect("#e32b30") + star(gold,5,4.8,3.25) + [[9,1.6],[10.7,3.55],[10.7,6],[9,7.9]].map(([x,y])=>star(gold,x,y,1.12,5,Math.atan2(4.8-y,5-x)*180/Math.PI)).join(""));
flag("in", "India", bands("#ff963d",white,"#098144") + disc(navy,10.5,7.5,2.25) + disc(white,10.5,7.5,1.78) + star(navy,10.5,7.5,1.9,12));
flag("kr", "South Korea", rect(white) + `<g transform="rotate(32 10.5 7.5)">${disc("#cc2442",10.5,7.5,3.85)}${path(blue,"M6.65 7.5a1.925 1.925 0 0 0 3.85 0a1.925 1.925 0 0 1 3.85 0a3.85 3.85 0 0 1-7.7 0")}</g>`
  + [[4,3.6,32,0],[17,3.6,-32,5],[4,11.4,-32,2],[17,11.4,32,7]].map(([x,y,a,b])=>`<g transform="translate(${x} ${y}) rotate(${a})">${repeat(3,i=>rect(black,i-.33-1,-1.9,.66,3.8)+(b & (1<<i) ? rect(white,i-1.35,-.25,.7,.5) : ""))}</g>`).join(""));
flag("tw", "Taiwan", rect(red) + rect(navy,0,0,10.5,7.5) + star(white,5.25,3.75,3,12) + disc(navy,5.25,3.75,1.7) + disc(white,5.25,3.75,1.4));
flag("id", "Indonesia", bands(red,white));
flag("sg", "Singapore", bands(red,white) + crescent(white,red,4.8,3.9,2.95) + repeat(5,i=>star(white,6.25+1.6*Math.sin(i*1.257),3.9-1.6*Math.cos(i*1.257),.74)));
flag("my", "Malaysia", rect(white) + repeat(7,i=>rect(red,0,i*15/7,21,15/14)) + rect(navy,0,0,10.5,8.57) + crescent(gold,navy,4.25,4.4,3.2) + star(gold,6.8,4.4,2.5,14));
flag("th", "Thailand", bands(red,white,navy,navy,white,red));
flag("vn", "Vietnam", rect("#da2431") + star(gold,10.5,7.75,5.1));
flag("ph", "Philippines", bands(blue,red) + path(white,"M0 0L11.5 7.5L0 15Z") + sun(4,7.5,2.35) + star(gold,1.55,3,.9) + star(gold,1.55,12,.9) + star(gold,8.5,7.5,.9));
flag("pk", "Pakistan", rect("#065535") + rect(white,0,0,4.9) + `<g transform="rotate(-35 13 7.5)">${crescent(white,"#065535",12.5,7.5,4.7)}${star(white,15.1,7.5,2.1)}</g>`);
flag("bd", "Bangladesh", rect("#007158") + disc("#f03349",9.5,7.5,4.7));
flag("hk", "Hong Kong", rect("#e5262d") + repeat(5, i =>
  `<g transform="rotate(${72*i} 10.5 7.5)">` +
  path(white,"M10.5 7.5C6.95 5.8 8 1.15 11.45 1.7C10.3 2.55 11.7 3.6 11.15 4.8C10.75 5.7 9.6 5.7 10.5 7.5Z") +
  path("#e5262d","M10.5 7.5Q8.75 6.15 9.45 4.6Q9.12 6 10.5 7.5Z") + star("#e5262d",9.9,3.85,.84) + "</g>"));
flag("bt", "Bhutan", rect("#ffce20") + path("#f56a20","M0 15L21 0V15Z")
  + `<g transform="rotate(-35 10.5 7.5)">`
  + path(white,"M1.2 7.2L3.25 6.4L2.65 7.1C5.1 9.8 6.2 4.15 9.6 6.7S12.85 4.3 16.2 6L16.8 7.65C14.2 6.45 13.95 11.6 9 8.4S5.3 11.8 1.2 7.2Z")
  + path(white,"M15.5 7.3L13.5 4.45L16.15 5.55L15.6 4.2L17.8 5.65L18.3 6.6H19.65L19.35 7.55H17.8L19.05 8.5L16.35 8.25L15.3 9L15.5 8L14.4 8.3Z")
  + disc(black,17.4,6.55,.35)
  + repeat(2, i => `<g transform="translate(${i*6} 0)">` +
    path(white,"M6.5 7.85L5.25 5.8L3.85 5.5L4.15 4.6L6 4.95L7.5 7.2ZM7.5 7.5L8.35 9.8L9.6 9.95L9.75 10.9L7.55 10.6L6.45 8.05Z") +
    disc(white,4,5,.85) + disc(white,9.75,10.45,.85) + "</g>") + "</g>");
flag("bn", "Brunei", rect("#ffdf21") + path(white,"M0 1.15L21 8.15V13.85L0 6.85Z") + path(black,"M0 4L21 11V13.85L0 6.85Z")
  + path("#d71938","M9.85 2.5L13 3.3L11.1 3.9V4.5L14.3 5.6L11.1 6.15V8.55H9.9V6.15L6.7 5.6L9.9 4.5Z")
  + path("#d71938","M7.55 6.8Q10.5 11.25 13.45 6.8Q13.45 10.65 10.5 10.65T7.55 6.8ZM7 10.75Q10.5 11.95 14 10.75L13.5 12Q10.5 13 7.5 12Z")
  + mirror(path("#d71938","M5.75 6.5L6.95 8L7.65 10.7L5.9 10.25Z")));
flag("lk", "Sri Lanka", rect("#ffbf24") + rect("#007661",1,1,3,13) + rect("#f47d21",4,1,3,13) + rect("#8d1839",8,1,12,13)
  + mirror(path("#ffbf24","M8.6 1.65Q10.5 1.8 10.1 3.4Q8.7 3.4 8.6 1.65ZM8.6 13.35Q8.7 11.6 10.1 11.6Q10.5 13.2 8.6 13.35Z"),14)
  + path("#ffbf24","M9.05 4.1L10.15 5L10.4 8H11V8.65H10.45V9.5H9.75V8.65H9.1V8H9.65Z")
  + path("#ffbf24","M10.45 5.75L11.75 5.05L11.45 4L13.1 4.4L14.45 4.25L14.1 5.4L15 5.65L14.6 6.65L16.55 6.5Q18.4 6.45 17.9 8.65L18.55 10.95H16.15L16.95 10.1L15.6 8.8L14 9L13.5 11H11.25L12.2 10L12.55 8.1L11.75 9L10.05 8.5V7.5H11.05L11.65 6.85H10.6Z")
  + disc("#8d1839",12.05,5.75,.34)
  + path("#ffbf24","M17.15 7.35Q19 6.7 17.55 5.5Q15.2 6.2 15.25 3.8Q16.5 4.8 17.75 4.55Q20.55 6 17.4 8.5Z"));
flag("mn", "Mongolia", vertical("#d92141","#0966b3","#d92141")
  + path(gold,"M3.5 1Q4.5 2.25 4.25 2.8Q3.5 3.55 2.75 2.8L2.9 1.85L3.25 2.25Z")
  + disc(gold,3.5,4.45,1.05) + path(gold,"M1.85 4.8Q3.5 6.8 5.15 4.8Q3.5 8.05 1.85 4.8Z")
  + rect(gold,1,6.65,.9,6.5) + rect(gold,5.1,6.65,.9,6.5)
  + path(gold,"M2.15 6.65H4.85L3.5 7.45ZM2.15 12.35H4.85L3.5 13.15Z")
  + rect(gold,2.2,7.75,2.6,.55) + rect(gold,2.2,11.5,2.6,.55) + disc(gold,3.5,9.9,1.3)
  + disc("#d92141",3.5,9.25,.28) + disc("#d92141",3.5,10.55,.28));
flag("uz", "Uzbekistan", rect("#00a4cd") + rect("#da2040",0,4.6) + rect(white,0,5.2,21,4.6) + rect("#18b450",0,10.4)
  + crescent(white,"#00a4cd",3.65,2.5,1.88) + repeat(3, j => repeat(3+j, i => star(white,10.75-i*1.22,1.1+j*1.26,.59))));
flag("ae", "United Arab Emirates", bands(green,white,black) + rect(red,0,0,5.25));
flag("il", "Israel", rect(white) + rect(blue,0,1.5,21,2) + rect(blue,0,11.5,21,2) + '<path d="M10.5 4.3L13.3 9.1H7.7ZM10.5 10.7L7.7 5.9H13.3Z" fill="none" stroke="#174ba5" stroke-width=".7"/>');
flag("qa", "Qatar", rect("#8c1539") + path(white, "M0 0H6" + repeat(9, () => "l2 .833-2 .834") + "H0Z"));
flag("kw", "Kuwait", bands(green,white,red) + path(black,"M0 0L5.5 5V10L0 15Z"));
flag("bh", "Bahrain", rect("#d91d34") + path(white,"M0 0H5.25" + repeat(5, () => "l2.5 1.5-2.5 1.5") + "H0Z"));
flag("jo", "Jordan", bands(black,white,"#007849") + path("#ce183e","M0 0L10.5 7.5L0 15Z") + star(white,3.9,7.5,2.15,7));
flag("om", "Oman", bands(white,"#d52336","#00834d") + rect("#d52336",0,0,5.5)
  + path(white,"M.95 2.1Q2.5 3.5 4.7 4.45L4.35 5Q1.45 3.7 .95 2.1ZM4.85 2.1Q4.35 3.7 1.45 5L1.1 4.45Q3.3 3.5 4.85 2.1Z")
  + path(white,"M2.45 1.3H3.35V2.5L4.1 3H3.4Q3.5 4.8 1.45 4.2Q2.65 4 2.45 3H1.7L2.45 2.5Z"));

flag("au", "Australia", rect(navy) + canton + star(white,5.25,11.4,2.8,7) + [[15.7,2.6],[12.9,6.7],[18.6,5.5],[15.7,12.4]].map(([x,y])=>star(white,x,y,1.6,7)).join("") + star(white,17.1,8.5,.9));
flag("nz", "New Zealand", rect(navy) + canton + [[15.3,2.7],[12.3,6.65],[18.45,5.6],[15.3,12]].map(([x,y])=>star(white,x,y,2)+star(red,x,y,1.42)).join(""));
flag("ng", "Nigeria", vertical("#00865a",white,"#00865a"));
flag("gh", "Ghana", bands(red,gold,green) + star(black,10.5,7.65,2.8));
flag("ci", "Côte d’Ivoire", vertical("#ff8833",white,green));
flag("sn", "Senegal", vertical(green,gold,red) + star(green,10.5,7.5,3));
flag("cm", "Cameroon", vertical(green,red,gold) + star(gold,10.5,7.5,3));
flag("za", "South Africa", bands("#ec483c",navy) + path(white,"M0 0H5L11 4.5H21V10.5H11L5 15H0Z") + path("#007954","M0 0H3L10.5 5.5H21V9.5H10.5L3 15H0Z") + path(gold,"M0 1.8L7.9 7.5L0 13.2Z") + path(black,"M0 3.15L6 7.5L0 11.85Z"));
flag("dz", "Algeria", rect("#00734b") + rect(white,10.5)
  + path("#d7183d","M13.8 4.55A4.45 4.45 0 1 0 13.8 10.45A3.45 3.45 0 1 1 13.8 4.55Z")
  + star("#d7183d",12.5,7.5,2.35,5,0));
flag("bj", "Benin", bands("#ffdc30","#e22741") + rect("#00965f",0,0,8.4));
flag("bw", "Botswana", rect("#70b3e2") + rect(white,0,5.5,21,4) + rect(black,0,6.25,21,2.5));
flag("eg", "Egypt", bands("#d31f38",white,black)
  + path("#c6972e","M7.65 10L8 5.95L10.1 6.3L9.9 5.15L8.95 4.65L10.7 4.35L11.25 6.3L13 5.95L13.35 10L11.45 9L11.95 10H9.05L9.55 9Z")
  + path(white,"M9.4 6.55H11.6V8L10.5 9.25L9.4 8Z")
  + path("#d31f38","M9.4 6.55H10.15V8.85L9.4 8Z") + path(black,"M10.85 6.55H11.6V8L10.85 8.85Z")
  + rect("#c6972e",8.25,10.25,4.5,.7));
flag("et", "Ethiopia", bands("#098346","#ffda2d","#df2339") + disc("#1551ac",10.5,7.5,5.25) + pentagram(gold,.63)
  + repeat(5, i => `<g transform="rotate(${72*i} 10.5 7.5)">${rect(gold,10.3,9.95,.4,2.05)}</g>`));
flag("gm", "Gambia", rect("#d91c36") + rect(white,0,5) + rect("#14377f",0,5.85,21,3.3) + rect("#32834b",0,10));
flag("ke", "Kenya", rect(black) + rect(white,0,4.5) + rect("#b21e32",0,5.25,21,4.5) + rect("#087741",0,10.5)
  + mirror(path(white,"M6.45 1.4L8.4 3L8.25 3.6L14.45 13.25L13.85 13.55L7.7 3.95L7.15 3.8Z"))
  + path("#b21e32","M10.5 1.65Q16.2 7.5 10.5 13.35Q4.8 7.5 10.5 1.65Z")
  + mirror(path(black,"M8.1 5.1Q9.15 7.5 8.1 9.9Q6.2 7.5 8.1 5.1Z"))
  + path(white,"M10.5 2.75Q11.55 4.95 10.5 6.7Q9.45 4.95 10.5 2.75ZM10.5 8.3Q11.55 10.05 10.5 12.25Q9.45 10.05 10.5 8.3Z") + disc(white,10.5,7.5,.65));
flag("mg", "Madagascar", bands("#f4424d","#078453") + rect(white,0,0,7));
flag("mu", "Mauritius", bands("#ec2847","#182d78","#ffde2b","#00a659"));
flag("ma", "Morocco", rect("#c52a37") + pentagram("#006541",.95));
flag("mz", "Mozambique", rect("#008650") + rect(white,0,4.65) + rect(black,0,5.25,21,4.5) + rect("#ffdc2c",0,10.35)
  + path("#d91b39","M0 0L10.5 7.5L0 15Z") + star(gold,4,7.7,3.75)
  + path(white,"M2.2 7Q3 6.7 4 7.35Q5 6.7 5.8 7L6.1 9.1H1.9Z")
  + path(black,"M1.9 5.75L3.1 5.4L3.5 6.25L6 9.4L5.5 9.85L2.9 6.75L1.7 6.55ZM1.75 9.35L5.95 5.15L6.35 5.55L4.7 7.4L5 8.35L4.45 8.6L4.05 8L2.45 10Z"));
flag("na", "Namibia", rect("#0b407b") + path("#059553","M0 15L21 0V15Z")
  + path(white,"M0 11.7L16.4 0H21V3.3L4.6 15H0Z") + path("#d31d41","M0 12.8L17.95 0H21V2.2L3.05 15H0Z")
  + sun(4.8,4.3,3.4) + disc("#0b407b",4.8,4.3,1.86) + disc(gold,4.8,4.3,1.48));
flag("rw", "Rwanda", bands("#29a6da","#29a6da","#ffda32","#178255")
  + star(gold,16.65,4,3.35,24) + disc("#29a6da",16.65,4,1.45) + disc(gold,16.65,4,1.18));
flag("tz", "Tanzania", rect("#1fb552") + path("#16a6e2","M0 15L21 0V15Z")
  + path("#ffda29","M0 10.75L15.05 0H21V4.25L5.95 15H0Z") + path(black,"M0 12L16.8 0H21V3L4.2 15H0Z"));
flag("tn", "Tunisia", rect("#e41d38") + disc(white,10.5,7.5,4.5)
  + crescent("#e41d38",white,10.35,7.5,3.4) + star("#e41d38",11.65,7.5,2.05,5,180));
Icons.define("flags", flags);

})();
;(function () {
// Fun: nature, weather, play, creative.
(function () {
  // Closed polygon with every corner filleted by an arc: pts = [[x, y, radius], ...].
  // Fillets that don't fit an edge are scaled down to share it, so tips are always soft nubs.
  const soft = (pts) => {
    const n = pts.length, f = (v) => +v.toFixed(2);
    const c = pts.map(([x, y, r], i) => {
      const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - x, py - y), l2 = Math.hypot(nx - x, ny - y);
      const u1 = [(px - x) / l1, (py - y) / l1], u2 = [(nx - x) / l2, (ny - y) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      return { x, y, u1, u2, l2, tan: Math.tan(half), t: r / Math.tan(half), sweep: u1[0] * u2[1] - u1[1] * u2[0] < 0 ? 1 : 0 };
    });
    const k = c.map(() => 1);
    c.forEach((p, i) => {
      const q = c[(i + 1) % n], sc = Math.min(1, p.l2 / (p.t + q.t));
      k[i] = Math.min(k[i], sc); k[(i + 1) % n] = Math.min(k[(i + 1) % n], sc);
    });
    return c.map((p, i) => {
      const t = p.t * k[i], r = f(t * p.tan);
      const a = [p.x + p.u1[0] * t, p.y + p.u1[1] * t], b = [p.x + p.u2[0] * t, p.y + p.u2[1] * t];
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${r} ${r} 0 0 ${p.sweep} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Outline wrapping circles [cx, cy, r] in clockwise order, joined by tangent lines.
  // r > 0 rounds a tip (tip radius = r), r < 0 is a concave scoop between tips.
  const hull = (C) => {
    const n = C.length, f = (v) => +v.toFixed(2), T = [];
    C.forEach(([ax, ay, sa], i) => {
      const [bx, by, sb] = C[(i + 1) % n], L = Math.hypot(bx - ax, by - ay);
      const th = -Math.acos((sa - sb) / L), ux = (bx - ax) / L, uy = (by - ay) / L;
      const nx = ux * Math.cos(th) - uy * Math.sin(th), ny = ux * Math.sin(th) + uy * Math.cos(th);
      T.push([[ax + sa * nx, ay + sa * ny], [bx + sb * nx, by + sb * ny]]);
    });
    return C.map(([cx, cy, r], i) => {
      const a = T[(i + n - 1) % n][1], b = T[i][0];
      let span = (Math.atan2(b[1] - cy, b[0] - cx) - Math.atan2(a[1] - cy, a[0] - cx)) * Math.sign(r);
      while (span < 0) span += 2 * Math.PI;
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${Math.abs(r)} ${Math.abs(r)} 0 ${span > Math.PI ? 1 : 0} ${r > 0 ? 1 : 0} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Soft 4-point sparkle: each tip is a half-circle nub (radius p) flowing into concave curved sides.
  const star = (x, y, R) => {
    const p = R * 0.2, f = (v) => +v.toFixed(2);
    const rot = ([u, v], i) => [[u, v], [-v, u], [-u, -v], [v, -u]][i]; // quarter turns, clockwise
    const pt = (q, i) => { const [u, v] = rot(q, i); return `${f(x + u)} ${f(y + v)}`; };
    let d = `M${pt([p, p - R], 0)}`;
    for (let i = 0; i < 4; i++)
      d += `Q${pt([p, -p], i)} ${pt([R - p, -p], i)}A${f(p)} ${f(p)} 0 0 1 ${pt([p, p - R], (i + 1) % 4)}`;
    return d + "Z";
  };

  Icons.define("fun", {
    sun: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 4 }],
        ["l", "path", {
          d: "M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1",
          anim: "turn", deg: 45, origin: "12 12",
        }],
      ],
    },
    moon: {
      els: [
        ["s", "path", { d: "M6.68 4.74A9 9 0 1 0 19.26 17.32A1.25 1.25 0 0 0 18.01 15.36A8 8 0 0 1 8.64 5.99A1.25 1.25 0 0 0 6.68 4.74Z", anim: "tilt", deg: -15, origin: "12 12" }],
        ["s", "path", { d: star(16.5, 7.5, 2.5), anim: "twinkle", delay: 0.12 }],
      ],
    },
    "cloud-rain": {
      els: [
        ["s", "path", { d: "M7 13.5a4 4 0 0 1 1-7.9 5 5 0 0 1 9 .9 3.5 3.5 0 0 1 0 7Z" }],
        ["l", "path", { d: "M8 17l-1 3", anim: "enter", x: 0.5, y: -1.5 }],
        ["l", "path", { d: "M12.5 17l-1 3", anim: "enter", x: 0.5, y: -1.5, delay: 0.1 }],
        ["l", "path", { d: "M17 17l-1 3", anim: "enter", x: 0.5, y: -1.5, delay: 0.2 }],
      ],
    },
    snowflake: {
      anim: "turn",
      deg: 60,
      origin: "12 12",
      els: [0, 60, 120].map((a) => ["l", "path", {
        d: "M12 3v18M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5",
        transform: `rotate(${a} 12 12)`,
      }]),
    },
    zap: {
      // jolt. Tip vertices sit past the grid so the rounded tips land at y 3 and 21.
      anim: "shake",
      x: 1.25,
      els: [["s", "path", { d: soft([[16.5, 0, 1.25], [4, 14, 1.25], [9.5, 14, 0.75], [7.5, 24, 1.25], [20, 10, 1.25], [14.5, 10, 0.75]]) }]],
    },
    flame: {
      anim: "squash",
      origin: "12 21",
      els: [
        ["s", "path", { d: "M12 21a7 7 0 0 1-7-7c0-2.4 1.1-4.3 2.4-5.9a1.2 1.2 0 0 1 1.95.2l.85 1.6c.3-1.7.9-3.2 1.85-4.65a1.6 1.6 0 0 1 2.5-.3C17.2 7.6 19 10.6 19 14a7 7 0 0 1-7 7Z" }],
        ["c", "path", {
          d: "M12 18a2.5 2.5 0 0 1-2.5-2.5c0-1.3 1-2.4 1.9-3.4a.8.8 0 0 1 1.2 0c.9 1 1.9 2.1 1.9 3.4A2.5 2.5 0 0 1 12 18Z",
          anim: "squash", origin: "12 18", delay: 0.1,
        }],
      ],
    },
    droplet: {
      els: [
        ["s", "path", { d: hull([[12, 4.5, 1.5], [12, 14.25, 6.75]]) }],
        ["c", "path", { d: "M9 14.5a3 3 0 0 0 3 3", anim: "draw" }],
      ],
    },
    leaf: {
      anim: "swing",
      deg: 14,
      origin: "4 20",
      els: [
        ["s", "path", { d: "M6.25 15.75C6.5 9.5 11 5 18 4.1a1.75 1.75 0 0 1 1.9 1.9C19.4 13 15 17.5 8 17.75a1.75 1.75 0 0 1-1.75-2Z" }],
        ["l", "path", { d: "M4 20l3-3" }],
        ["c", "path", { d: "M10 14l4-4" }],
      ],
    },
    tree: {
      els: [
        ["s", "path", { d: soft([[12, 2.25, 2], [5.75, 10.75, 1.5], [9.25, 10.75, 0.75], [4.5, 17.25, 1.5], [19.5, 17.25, 1.5], [14.75, 10.75, 0.75], [18.25, 10.75, 1.5]]), anim: "swing", deg: 10, origin: "12 17" }],
        ["l", "path", { d: "M12 17v4" }],
      ],
    },
    flower: {
      els: [
        ["s", "path", { d: soft([[5.75, 3.25, 1.25], [9.25, 7.5, 0.5], [12, 2.75, 1.5], [14.75, 7.5, 0.5], [18.25, 3.25, 1.25], [17.75, 15.5, 5.75], [6.25, 15.5, 5.75]]), anim: "wiggle", deg: 12, origin: "12 15.5" }],
        ["l", "path", { d: "M12 15.5V21" }],
        ["s", "path", { d: soft([[12, 20.25, 1.5], [12.75, 15.75, 2], [17.25, 15, 1.5], [16.5, 19.5, 2]]), anim: "tilt", deg: 15, origin: "12 20", delay: 0.1 }],
      ],
    },
    umbrella: {
      els: [
        ["s", "path", {
          d: "M3 12a9 9 0 0 1 18 0 1.5 1.5 0 0 1-1.5 1.5 4 4 0 0 0-5 0 4 4 0 0 0-5 0 4 4 0 0 0-5 0A1.5 1.5 0 0 1 3 12Z",
          anim: "squash", origin: "12 12",
        }],
        ["l", "path", { d: "M12 12.75v5.75a2.5 2.5 0 0 1-5 0" }],
      ],
    },
    wind: {
      els: [
        ["l", "path", { d: "M3 8.5h10.5a2.5 2.5 0 1 0-2.5-2.5", anim: "nudge", x: 2.5 }],
        ["l", "path", { d: "M3 13h15a2.5 2.5 0 1 1-2.5 2.5", anim: "nudge", x: 2.5, delay: 0.08 }],
        ["l", "path", { d: "M3 17.5h6", anim: "nudge", x: 2.5, delay: 0.16 }],
      ],
    },
    thermometer: {
      els: [
        ["s", "path", { d: "M9.5 13.75V5.5a2.5 2.5 0 0 1 5 0v8.25a4 4 0 1 1-5 0Z" }],
        ["c", "path", { d: "M12 16.75V9", anim: "draw" }],
        ["d", "circle", { cx: 12, cy: 16.75, r: 1.75, anim: "pop", s: 1.3 }],
      ],
    },
    sparkle: {
      els: [
        ["s", "path", { d: star(10.5, 13.5, 7.5), anim: "twinkle" }],
        ["s", "path", { d: star(18, 6, 3), anim: "twinkle", delay: 0.12 }],
      ],
    },
    rocket: {
      anim: "launch", x: 2.75, y: -2.75,
      els: [
        ["s", "path", { d: "M7.5 10Q11.25 3.5 19 3c1.35-.1 2.1.65 2 2q-.5 7.75-7 11.5l-1.25 3.25c-.5 1.25-2 1.45-2.9.55l-6.15-6.15c-.9-.9-.7-2.4.55-2.9Z" }],
        ["d", "circle", { cx: 15.25, cy: 8.75, r: 2 }],
        ["l", "path", { d: "M6 18l-2.5 2.5", anim: "enter", x: -2.5, y: 2.5, delay: 0.08 }],
        ["l", "path", { d: "M3.5 16.5l-.75.75M7.5 20.5l-.75.75", weight: 0.75, anim: "draw", delay: 0.19 }],
      ],
    },
    trophy: {
      anim: "sheen",
      els: [
        ["s", "path", { d: "M8 4h8a1.5 1.5 0 0 1 1.5 1.5v3a5.5 5.5 0 0 1-11 0v-3A1.5 1.5 0 0 1 8 4Z" }],
        ["l", "path", { d: "M6.5 6H5.25a2 2 0 0 0-2 2c0 2 1.5 3.25 3.75 3.25M17.5 6h1.25a2 2 0 0 1 2 2c0 2-1.5 3.25-3.75 3.25M12 14v3.5" }],
        ["s", "path", { d: "M10 17.5h4a2.5 2.5 0 0 1 2.5 2.5 1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1 2.5 2.5 0 0 1 2.5-2.5Z" }],
      ],
    },
    medal: {
      anim: "swing",
      deg: 16,
      origin: "12 3.5",
      els: [
        ["s", "path", { d: soft([[6.5, 3.5, 1.25], [10, 3.5, 1.25], [12.5, 10, 1], [9, 10, 1]]) + soft([[14, 3.5, 1.25], [17.5, 3.5, 1.25], [15, 10, 1], [11.5, 10, 1]]) }],
        ["k", "circle", { cx: 12, cy: 15.5, r: 5 }],
        ["d", "path", { d: star(12, 15.5, 3), anim: "twinkle", delay: 0.15 }],
      ],
    },
    crown: {
      // one soft silhouette: three rounded peaks, gem cut in the middle, base bar below
      anim: "sheen",
      els: [
        ["s", "path", { d: "M7.25 17.5Q5.25 17.5 4.88 15.53L3.92 10.46Q3.5 8.25 5.21 9.71L7.17 11.37Q8.5 12.5 9.28 10.93L10.99 7.51Q12 5.5 13.01 7.51L14.72 10.93Q15.5 12.5 16.83 11.37L18.79 9.71Q20.5 8.25 20.08 10.46L19.12 15.53Q18.75 17.5 16.75 17.5Z" }],
        ["d", "circle", { cx: 12, cy: 13.75, r: 1.25, anim: "twinkle", delay: 0.18 }],
        ["l", "path", { d: "M5.5 20.75h13" }],
      ],
    },
    target: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "circle", { cx: 12, cy: 12, r: 5, anim: "pop", s: 1.15, delay: 0.08 }],
        ["d", "circle", { cx: 12, cy: 12, r: 1.5, anim: "pop", s: 1.5 }],
      ],
    },
    lightbulb: {
      els: [
        ["s", "path", { d: "M10 17.5a1 1 0 0 1-1-1c0-1.3-.6-2.3-1.6-3.5A6 6 0 1 1 16.6 13c-1 1.2-1.6 2.2-1.6 3.5a1 1 0 0 1-1 1Z", anim: "pop", s: 1.1, origin: "12 17.5" }],
        ["l", "path", { d: "M9.5 20.5h5" }],
        ["c", "path", { d: "M9 9a3 3 0 0 1 3-3", anim: "draw", delay: 0.1 }],
      ],
    },
    puzzle: {
      // piece lifts a corner and settles into place
      anim: "tilt",
      deg: -12,
      origin: "3 21",
      els: [
        // body 3–16.25 × 7.75–21 (r 2.5); identical tabs r 2 with 2.5-wide necks and 0.75 fillets
        ["s", "path", { d: "M5.5 7.75H7.61A.75 .75 0 0 0 8.16 6.49A2 2 0 1 1 11.09 6.49A.75 .75 0 0 0 11.64 7.75H13.75A2.5 2.5 0 0 1 16.25 10.25V12.36A.75 .75 0 0 0 17.51 12.91A2 2 0 1 1 17.51 15.84A.75 .75 0 0 0 16.25 16.39V18.5A2.5 2.5 0 0 1 13.75 21H5.5A2.5 2.5 0 0 1 3 18.5V10.25A2.5 2.5 0 0 1 5.5 7.75Z" }],
      ],
    },
    gamepad: {
      els: [
        ["s", "path", { d: "M8.5 6.5h7a5.5 5.5 0 0 1 0 11h-7a5.5 5.5 0 0 1 0-11Z" }],
        ["c", "path", { d: "M7.5 10.5v3M6 12h3", anim: "nudge", x: -0.75 }],
        ["d", "circle", { cx: 14.75, cy: 13, r: 1.1, anim: "pop", s: 0.6, delay: 0.1 }],
        ["d", "circle", { cx: 17, cy: 10.75, r: 1.1, anim: "pop", s: 0.6, delay: 0.2 }],
      ],
    },
    dice: {
      anim: "turn", deg: 180, origin: "12 12",
      els: [
        ["s", "path", { d: "M7.5 3.5h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4Z" }],
        ["d", "circle", { cx: 8, cy: 8, r: 1.5 }],
        ["d", "circle", { cx: 12, cy: 12, r: 1.5 }],
        ["d", "circle", { cx: 16, cy: 16, r: 1.5 }],
      ],
    },
    palette: {
      els: [
        ["s", "path", { d: "M12 3a9 9 0 0 0 0 18c1.4 0 2-.9 2-2 0-.6-.3-1-.6-1.4-.3-.4-.4-.8-.4-1.3 0-1.2 1-2.3 2.3-2.3h2.2a3.5 3.5 0 0 0 3.5-3.5C21 6.6 17 3 12 3Z" }],
        ["d", "circle", { cx: 7.5, cy: 12, r: 1.25, anim: "typing" }],
        ["d", "circle", { cx: 9, cy: 8, r: 1.25, anim: "typing", delay: 0.07 }],
        ["d", "circle", { cx: 13, cy: 7, r: 1.25, anim: "typing", delay: 0.14 }],
        ["d", "circle", { cx: 16.5, cy: 9, r: 1.25, anim: "typing", delay: 0.21 }],
      ],
    },
    brush: {
      anim: "write", origin: "7 18",
      els: [
        ["s", "path", { d: "M9 11.5 17.75 3.75a2 2 0 0 1 2.75 2.8l-7.75 8.7Z" }],
        ["s", "path", { d: "M8.85 11.35c-4.6-.1-2.6 5.3-5.35 7.35-.95.7-.45 1.85.65 2.05 4.3.8 9.05-1 8.6-5.5Z" }],
        ["c", "path", { d: "M9 11.5l3.75 3.75", weight: 0.85 }],
      ],
    },
    "magic-wand": {
      els: [
        ["s", "path", { d: "M3.75 17.25 14.25 6.75a2.12 2.12 0 0 1 3 3L6.75 20.25a2.12 2.12 0 0 1-3-3Z", anim: "tilt", deg: -13, origin: "5 19" }],
        ["c", "path", { d: "M11 10l3 3", weight: 0.8, anim: "tilt", deg: -13, origin: "5 19" }],
        ["l", "path", { d: "M6 3v5M3.5 5.5h5", weight: 0.86, anim: "twinkle", delay: 0.1 }],
        ["l", "path", { d: "M19 14v4M17 16h4", weight: 0.86, anim: "twinkle", delay: 0.19 }],
        ["s", "circle", { cx: 20.5, cy: 3.5, r: 0.25, anim: "typing", delay: 0.13 }],
      ],
    },
    coffee: {
      els: [
        ["s", "path", { d: "M6 8.5h8a1.5 1.5 0 0 1 1.5 1.5v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-5A1.5 1.5 0 0 1 6 8.5Z" }],
        ["l", "path", { d: "M15.5 10.5H17a2.5 2.5 0 0 1 0 5h-1.5" }],
        ["l", "path", { d: "M7.75 3c-.8 1 .8 2 0 3", anim: "enter", y: 1.25 }],
        ["l", "path", { d: "M12.25 3c-.8 1 .8 2 0 3", anim: "enter", y: 1.25, delay: 0.12 }],
      ],
    },
    smile: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["d", "circle", { cx: 9, cy: 10, r: 1.25, anim: "blink" }],
        ["d", "circle", { cx: 15, cy: 10, r: 1.25, anim: "blink" }],
        ["c", "path", { d: "M8.5 14.5a4.5 4.5 0 0 0 7 0", anim: "squash", delay: 0.1 }],
      ],
    },
    ghost: {
      anim: "float",
      y: -2.5,
      els: [
        ["s", "path", { d: "M5 11a7 7 0 0 1 14 0v7.5a2.33 2.33 0 0 1-4.67 0 2.33 2.33 0 0 1-4.66 0A2.33 2.33 0 0 1 5 18.5Z" }],
        ["d", "circle", { cx: 9.5, cy: 11, r: 1.25, anim: "blink", delay: 0.2 }],
        ["d", "circle", { cx: 14.5, cy: 11, r: 1.25, anim: "blink", delay: 0.2 }],
      ],
    },
    paw: {
      els: [
        ["s", "path", {
          d: "M12 12.5c-2.5 0-5.5 3-5.5 5.5 0 1.5 1 2.5 2.5 2.5 1 0 2-.5 3-.5s2 .5 3 .5c1.5 0 2.5-1 2.5-2.5 0-2.5-3-5.5-5.5-5.5Z",
          anim: "squash", origin: "12 20.5", delay: 0.2,
        }],
        ["s", "circle", { cx: 4.75, cy: 11, r: 1.75, anim: "typing" }],
        ["s", "circle", { cx: 9, cy: 6, r: 1.75, anim: "typing", delay: 0.06 }],
        ["s", "circle", { cx: 15, cy: 6, r: 1.75, anim: "typing", delay: 0.12 }],
        ["s", "circle", { cx: 19.25, cy: 11, r: 1.75, anim: "typing", delay: 0.18 }],
      ],
    },
  });
})();

})();
;(function () {
// Health: medicine, science, body, feelings.
// Faces share smile's geometry (circle r9, eye dots r1.25, mouth arcs at stroke weight).
// Stick figures share one head (r2) and limb weight.
(function () {
  const f = (v) => +v.toFixed(2);
  // Closed polygon with every corner filleted by an arc: pts = [[x, y, radius], ...].
  const soft = (pts) => {
    const n = pts.length;
    const c = pts.map(([x, y, r], i) => {
      const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - x, py - y), l2 = Math.hypot(nx - x, ny - y);
      const u1 = [(px - x) / l1, (py - y) / l1], u2 = [(nx - x) / l2, (ny - y) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      return { x, y, u1, u2, l2, tan: Math.tan(half), t: r / Math.tan(half), sweep: u1[0] * u2[1] - u1[1] * u2[0] < 0 ? 1 : 0 };
    });
    const k = c.map(() => 1);
    c.forEach((p, i) => {
      const q = c[(i + 1) % n], sc = Math.min(1, p.l2 / (p.t + q.t));
      k[i] = Math.min(k[i], sc); k[(i + 1) % n] = Math.min(k[(i + 1) % n], sc);
    });
    return c.map((p, i) => {
      const t = p.t * k[i], r = f(t * p.tan);
      const a = [p.x + p.u1[0] * t, p.y + p.u1[1] * t], b = [p.x + p.u2[0] * t, p.y + p.u2[1] * t];
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${r} ${r} 0 0 ${p.sweep} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Outline wrapping circles [cx, cy, r] in clockwise order, joined by tangent lines (r < 0 = concave scoop).
  const hull = (C) => {
    const n = C.length, T = [];
    C.forEach(([ax, ay, sa], i) => {
      const [bx, by, sb] = C[(i + 1) % n], L = Math.hypot(bx - ax, by - ay);
      const th = -Math.acos((sa - sb) / L), ux = (bx - ax) / L, uy = (by - ay) / L;
      const nx = ux * Math.cos(th) - uy * Math.sin(th), ny = ux * Math.sin(th) + uy * Math.cos(th);
      T.push([[ax + sa * nx, ay + sa * ny], [bx + sb * nx, by + sb * ny]]);
    });
    return C.map(([cx, cy, r], i) => {
      const a = T[(i + n - 1) % n][1], b = T[i][0];
      let span = (Math.atan2(b[1] - cy, b[0] - cx) - Math.atan2(a[1] - cy, a[0] - cx)) * Math.sign(r);
      while (span < 0) span += 2 * Math.PI;
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${Math.abs(r)} ${Math.abs(r)} 0 ${span > Math.PI ? 1 : 0} ${r > 0 ? 1 : 0} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Rounded rect as a path (rect x/y attrs are reserved for motion params).
  const rr = Icons.roundRect;
  const R45 = "rotate(45 12 12)";

  // status.js heart, shared so the pack has one heart.
  const HEART =
    "M10.7 19.1C4.9 15.2 3 12.2 3 8.9 3 6.1 5.1 4 7.8 4c1.8 0 3.3 1 4.2 2.5C12.9 5 14.4 4 16.2 4 18.9 4 21 6.1 21 8.9c0 3.3-1.9 6.3-7.7 10.2Q12 20 10.7 19.1Z";
  const FACE = ["s", "circle", { cx: 12, cy: 12, r: 9 }];
  const eye = (cx, a = {}) => ["d", "circle", { cx, cy: 10, r: 1.25, ...a }];

  // Bone: two knobs per end (r 2.4) on a 3-wide shaft, built horizontally then laid on the diagonal.
  const BONE = (() => {
    const a = 6.75, dy = 1.9, r = 2.4, h = 1.5;
    const sx = Math.sqrt(r * r - (dy - h) ** 2), nx = Math.sqrt(r * r - dy * dy);
    const P = (x, y) => `${f(12 + x)} ${f(12 + y)}`;
    return `M${P(-a + sx, -h)}H${f(12 + a - sx)}A${r} ${r} 0 1 1 ${P(a + nx, 0)}A${r} ${r} 0 1 1 ${P(a - sx, h)}` +
      `H${f(12 - a + sx)}A${r} ${r} 0 1 1 ${P(-a - nx, 0)}A${r} ${r} 0 1 1 ${P(-a + sx, -h)}Z`;
  })();

  Icons.define("health", {
    "heart-pulse": {
      anim: "heartbeat",
      s: 1.12,
      origin: "12 12",
      els: [
        ["s", "path", { d: HEART }],
        ["c", "path", { d: "M6.75 12H8.5c.9 0 1.1-2.75 2.1-2.75S12 15 13.1 15s1.2-3 2.15-3h2", anim: "draw", delay: 0.1 }],
      ],
    },
    pill: {
      // Tumbles end over end.
      anim: "turn", deg: 180, origin: "12 12",
      els: [
        ["s", "path", { d: rr(8, 2, 8, 20, 4), transform: R45 }],
        ["c", "path", { d: "M8 12h8", transform: R45 }],
      ],
    },
    stethoscope: {
      els: [
        ["l", "path", { d: "M5 3.5h1.5M11 3.5h1.5M5.75 3.5V8a3.25 3.25 0 0 0 6.5 0V3.5" }],
        // the tube and chest piece dangle from the Y
        ["l", "path", { d: "M9 11.25v3.25a4.75 4.75 0 0 0 9.5 0V13", anim: "swing", deg: 10, origin: "9 11.25" }],
        ["s", "circle", { cx: 18.5, cy: 10.5, r: 2.5, anim: "swing", deg: 10, origin: "9 11.25" }],
      ],
    },
    syringe: {
      els: [
        ["l", "path", { d: "M12 18v4.25", transform: R45 }],
        ["s", "path", { d: rr(8.75, 6.5, 6.5, 11.5, 2.25), transform: R45 }],
        ["l", "path", { d: "M7.5 6.5h9", transform: R45 }],
        // plunger pushes in along the barrel
        ["l", "path", { d: "M9.5 2h5M12 2v8", transform: R45, anim: "nudge", x: -1.4, y: 1.4 }],
        ["c", "path", { d: "M10.5 10h3", transform: R45, anim: "nudge", x: -1.4, y: 1.4 }],
      ],
    },
    microscope: {
      els: [
        ["l", "path", { d: "M4.5 21h15" }],
        ["l", "path", { d: "M14.5 8.5a6.5 6.5 0 0 1 1.5 12.5" }],
        ["l", "path", { d: "M6 16.5h6.5" }],
        // tube focuses down onto the slide
        ["s", "path", { d: rr(7.75, 2.5, 4.5, 10, 2), transform: "rotate(-25 10 12.5)", anim: "nudge", y: 1.25 }],
      ],
    },
    flask: {
      els: [
        ["s", "path", { d: soft([[9.75, 3, 0.75], [14.25, 3, 0.75], [14.25, 8.5, 1.5], [20.5, 20.75, 2.25], [3.5, 20.75, 2.25], [9.75, 8.5, 1.5]]) }],
        ["l", "path", { d: "M8.5 3h7" }],
        ["c", "path", { d: "M7.75 14.5c1.4-.75 2.85-.75 4.25 0s2.85.75 4.25 0" }],
        // bubbles rise through the liquid
        ["d", "circle", { cx: 10.25, cy: 17.75, r: 1.25, anim: "enter", y: 2, delay: 0 }],
        ["d", "circle", { cx: 14, cy: 17.25, r: 1, anim: "enter", y: 2, delay: 0.14 }],
      ],
    },
    "test-tube": {
      // swirled from the lip, the liquid sloshes a beat later
      anim: "wiggle",
      deg: 14,
      origin: "18.54 5.46",
      els: [
        ["s", "path", { d: "M9 3.5v13a3 3 0 0 0 6 0v-13Z", transform: R45 }],
        ["l", "path", { d: "M7.5 3.5h9", transform: R45 }],
        ["d", "path", { d: "M11 11h2v5.5a1 1 0 0 1-2 0Z", transform: R45, anim: "squash", delay: 0.12 }],
      ],
    },
    atom: {
      els: [
        ...[0, 60, 120].map((a) => ["l", "ellipse", { cx: 12, cy: 12, rx: 9, ry: 3.75, weight: .74, transform: `rotate(${a} 12 12)`, anim: "turn", deg: 60, origin: "12 12" }]),
        ["s", "circle", { cx: 12, cy: 12, r: 0.75, anim: "pop", s: 1.25, delay: 0.2 }],
      ],
    },
    dna: {
      els: [
        ["l", "path", { d: "M7.5 3C7.5 7.5 16.5 7.5 16.5 12S7.5 16.5 7.5 21", anim: "squash", origin: "12 12" }],
        ["l", "path", { d: "M16.5 3C16.5 7.5 7.5 7.5 7.5 12S16.5 16.5 16.5 21", anim: "squash", origin: "12 12", delay: 0.1 }],
        ["l", "path", { d: "M10.5 3.75h3M10.5 12h3M10.5 20.25h3", weight: .68, anim: "squash", origin: "12 12", delay: 0.05 }],
      ],
    },
    brain: {
      els: [
        ["s", "path", { d: "M12 5c-1.75-3.25-6-2.25-6 1.5Q2.5 7.5 3.75 11.25C2 14 3 16.5 5.5 17.25 5.5 21 10 22.25 12 19c2 3.25 6.5 2 6.5-1.75Q22 16 20.25 11.25 21.5 7.5 18 6.5C18 2.75 13.75 1.75 12 5Z" }],
        ["c", "path", { d: "M12 4.5v15", weight: 0.86 }],
        ["c", "path", { d: "M6 6.5q0 2.25 2.25 2.75M5.5 17.25q-.25-2.5 2.5-3.25", weight: 0.8, anim: "draw" }],
        ["c", "path", { d: "M18 6.5q0 2.25-2.25 2.75M18.5 17.25Q18.75 14.75 16 14", weight: 0.8, anim: "draw", delay: 0.12 }],
      ],
    },
    accessibility: {
      anim: "glide", x: 1.6,
      els: [
        ["s", "circle", { cx: 10, cy: 4.25, r: 1.8, anim: "nod", origin: "10 6" }],
        ["l", "path", { d: "M10.25 8.25l.75 5.25h4.75q1.25 0 1.75 1.25l1.75 4h1.5M10.5 9.5h5", anim: "tilt", deg: 7, origin: "11 13.5" }],
        ["l", "path", { d: "M7 10.5a5.5 5.5 0 1 0 7.25 7", anim: "tilt", origin: "9.2 15.5", deg: 14 }],
      ],
    },
    "person-standing": {
      els: [
        ["s", "circle", { cx: 12, cy: 4, r: 1.8, anim: "nod", origin: "12 6" }],
        ["l", "path", { d: "M12 9v5.25M8.5 21l3.5-6.75L15.5 21" }],
        ["l", "path", { d: "M12 9C9 9 6.5 8.75 4 8", anim: "tilt", origin: "12 9", deg: 22 }],
        ["l", "path", { d: "M12 9c3 0 5.5-.25 8-1", anim: "tilt", origin: "12 9", deg: -22, delay: 0.045 }],
      ],
    },
    hand: {
      // waves from the wrist
      anim: "swing",
      deg: 16,
      origin: "12 21",
      els: [
        ["s", "path", { d: "M7 13V6.5a1.75 1.75 0 0 1 3.5 0V4.75a1.75 1.75 0 0 1 3.5 0v1a1.75 1.75 0 0 1 3.5 0V8.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1c-2.4 0-3.7-1-5-2.75l-2.6-3.6a1.75 1.75 0 0 1 2.7-2.2Z" }],
        ["c", "path", { d: "M10.5 6.5v5.5M14 4.75V12M17.5 8.5V12" }],
      ],
    },
    baby: {
      anim: "wiggle",
      deg: 8,
      origin: "12 21",
      els: [
        FACE,
        ["c", "path", { d: "M12 3c-1.5 0-2.25 2.75-.25 2.75.9 0 1.1-.9.6-1.35", anim: "swing", deg: 25, origin: "12 3", delay: 0.1 }],
        ["d", "circle", { cx: 9, cy: 12, r: 1.25, anim: "blink", delay: 0.2 }],
        ["d", "circle", { cx: 15, cy: 12, r: 1.25, anim: "blink", delay: 0.2 }],
        ["c", "path", { d: "M10.25 15.75a2.5 2.5 0 0 0 3.5 0" }],
      ],
    },
    bandage: {
      // pressed on
      anim: "press", origin: "12 12",
      els: [
        ["s", "path", { d: rr(2.5, 8, 19, 8, 4), transform: R45 }],
        ["c", "path", { d: "M9 8v8M15 8v8", transform: R45 }],
        ...[[11, 11], [13, 11], [11, 13], [13, 13]].map(([cx, cy]) => ["d", "circle", { cx, cy, r: 0.75, transform: R45 }]),
      ],
    },
    hospital: {
      els: [
        ["s", "path", { d: soft([[3.5, 21, 1.5], [3.5, 11, 2], [7.5, 11, 1], [7.5, 3.5, 3], [16.5, 3.5, 3], [16.5, 11, 1], [20.5, 11, 2], [20.5, 21, 1.5]]) }],
        ["c", "path", { d: "M12 6.75v5M9.5 9.25h5", anim: "pop", s: 1.25, origin: "12 9.25" }],
        ["c", "path", { d: "M10 21v-2.25a2 2 0 0 1 4 0V21" }],
      ],
    },
    ambulance: {
      anim: "glide", x: 2.25,
      els: [
        ["s", "path", { d: "M3 14.5V7.25a2.75 2.75 0 0 1 2.75-2.75h5.5A2.75 2.75 0 0 1 14 7.25V8h2.25a3 3 0 0 1 2.5 1.35l1.75 2.7q.5.8.5 1.75v1.45A1.75 1.75 0 0 1 19.25 17H5.5A2.5 2.5 0 0 1 3 14.5Z", anim: "ride", origin: "12 17", delay: 0.08 }],
        ["c", "path", { d: "M14 8v4a1 1 0 0 0 1 1h5.5", weight: 0.82, anim: "ride", origin: "12 17", delay: 0.08 }],
        ["c", "path", { d: "M8.5 8v4.5M6.25 10.25h4.5", weight: 0.88, anim: "ride", origin: "12 17", delay: 0.08 }],
        ["l", "path", { d: "M7 2.25h3", anim: "pulse" }],
        ["s", "circle", { cx: 7, cy: 18, r: 2.25, fill: "#000" }],
        ["g", "path", { d: "M7 18h.01" }],
        ["s", "circle", { cx: 17, cy: 18, r: 2.25, fill: "#000" }],
        ["g", "path", { d: "M17 18h.01" }],
      ],
    },
    dumbbell: {



      // plates are narrow on the grid; the stroke gives them their visible width and ~1.5 corner radius
      anim: "lift", y: -3,
      els: [
        ["l", "path", { d: "M9.25 12h5.5" }],
        ["s", "path", { d: rr(3, 8.5, 1.5, 7, 0.75) }],
        ["s", "path", { d: rr(7.25, 7, 2, 10, 1) }],
        ["s", "path", { d: rr(14.75, 7, 2, 10, 1) }],
        ["s", "path", { d: rr(19.5, 8.5, 1.5, 7, 0.75) }],
      ],
    },
    footprints: {
      els: [
        ["s", "path", { d: hull([[7.5, 9.5, 2.75], [8, 13.25, 2]]), anim: "enter", y: 2 }],
        ["l", "path", { d: "M7 18.5h2.25", anim: "enter", y: 2 }],
        ["s", "path", { d: hull([[16.5, 5.5, 2.75], [16, 9.25, 2]]), anim: "enter", y: 2, delay: 0.16 }],
        ["l", "path", { d: "M14.75 14.5H17", anim: "enter", y: 2, delay: 0.16 }],
      ],
    },
    ear: {
      els: [
        ["l", "path", { d: "M6 9.5a6 6 0 0 1 12 0c0 3-2.25 4.25-3.25 6S13.5 21 10 21a3 3 0 0 1-2.75-1.75" }],
        ["l", "path", { d: "M9.25 9.75a2.75 2.75 0 0 1 5.5 0c0 1.5-1.25 2.25-2.25 2.25", anim: "trace" }],
      ],
    },
    frown: {
      els: [
        FACE,
        eye(9, { anim: "nudge", y: 1.25, delay: 0.06 }),
        eye(15, { anim: "nudge", y: 1.25, delay: 0.06 }),
        ["c", "path", { d: "M8.5 16.5a4.5 4.5 0 0 1 7 0", anim: "nudge", y: 1.5 }],
      ],
    },
    meh: {
      els: [
        FACE,
        eye(9, { anim: "blink" }),
        eye(15, { anim: "blink" }),
        ["c", "path", { d: "M9 15.25h6", anim: "nudge", x: 1.25, delay: 0.2 }],
      ],
    },
    laugh: {
      els: [
        FACE,
        ["c", "path", { d: "M7.5 10.5c.5-1.5 2.5-1.5 3 0M13.5 10.5c.5-1.5 2.5-1.5 3 0", anim: "blink", origin: "12 10" }],
        ["d", "path", { d: hull([[8.75, 13.75, 1], [15.25, 13.75, 1], [12, 14.75, 3.25]]), anim: "heartbeat", origin: "12 13", delay: 0.12 }],
      ],
    },
    angry: {
      anim: "shake",
      x: 1.25,
      els: [
        FACE,
        ["c", "path", { d: "M7.75 7.25l3 1.25M16.25 7.25l-3 1.25" }],
        ["d", "circle", { cx: 9, cy: 11, r: 1.25 }],
        ["d", "circle", { cx: 15, cy: 11, r: 1.25 }],
        ["c", "path", { d: "M9 16.5c1.75-1.5 4.25-1.5 6 0" }],
      ],
    },
    skull: {
      els: [
        ["s", "path", { d: "M7.5 16.15A8 8 0 1 1 16.5 16.15V19a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2Z" }],
        ["d", "circle", { cx: 9, cy: 11.25, r: 2, anim: "blink" }],
        ["d", "circle", { cx: 15, cy: 11.25, r: 2, anim: "blink", delay: .11 }],
        ["c", "path", { d: "M10.5 18v3M13.5 18v3" }],
      ],
    },
    bone: {
      // The identical ends exchange places.
      anim: "turn", deg: 180, origin: "12 12",
      els: [["s", "path", { d: BONE, transform: "rotate(-45 12 12)" }]],
    },
    weight: {
      // The handle and weight travel together.
      anim: "lift", y: -2.5,
      els: [
        ["l", "circle", { cx: 12, cy: 6.25, r: 2.75 }],
        ["s", "path", { d: soft([[6.25, 9.5, 2], [17.75, 9.5, 2], [20.5, 20.5, 2.25], [3.5, 20.5, 2.25]]) }],
      ],
    },
    siren: {
      anim: "shake",
      x: 1,
      els: [
        ["s", "path", { d: "M6.5 17v-4.5a5.5 5.5 0 0 1 11 0V17Z" }],
        ["c", "path", { d: "M9.5 13a2.5 2.5 0 0 1 2.5-2.5" }],
        ["s", "path", { d: rr(4, 17, 16, 4, 1.75) }],
        ["l", "path", { d: "M12 2.5V4", anim: "pulse" }],
        ["l", "path", { d: "M5.25 5.25l1.1 1.1M18.75 5.25l-1.1 1.1", anim: "pulse", delay: 0.1 }],
        ["l", "path", { d: "M3 11.75h1.5M19.5 11.75H21", anim: "pulse", delay: 0.2 }],
      ],
    },
  });
})();

})();
;(function () {
// Interface: actions, toggles, navigation chrome.
(function () {
  const r2 = (v) => Math.round(v * 100) / 100;
  // Closed polygon with every corner rounded by an explicit arc (no sharp tips): [[x, y, r], ...].
  function roundPoly(pts) {
    const n = pts.length;
    return pts.map(([x, y, r], i) => {
      const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n];
      const l1 = Math.hypot(ax - x, ay - y), l2 = Math.hypot(bx - x, by - y);
      const u = [(ax - x) / l1, (ay - y) / l1], v = [(bx - x) / l2, (by - y) / l2];
      const t = r / Math.tan(Math.acos(u[0] * v[0] + u[1] * v[1]) / 2);
      const sweep = u[0] * v[1] - u[1] * v[0] < 0 ? 1 : 0;
      return `${i ? "L" : "M"}${r2(x + u[0] * t)} ${r2(y + u[1] * t)}A${r} ${r} 0 0 ${sweep} ${r2(x + v[0] * t)} ${r2(y + v[1] * t)}`;
    }).join("") + "Z";
  }
  const polar = (r, deg) => [12 + r * Math.cos((deg * Math.PI) / 180), 12 + r * Math.sin((deg * Math.PI) / 180)];
  // Gear: n teeth, base radius rb, tip radius rt, every tooth corner softened.
  function gear(n, rb, rt, baseHalf, tipHalf) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n - 90;
      pts.push([...polar(rb, a - baseHalf), 1], [...polar(rt, a - tipHalf), 1.25], [...polar(rt, a + tipHalf), 1.25], [...polar(rb, a + baseHalf), 1]);
    }
    return roundPoly(pts);
  }

  // Rounded rect as a path: rect x/y attrs would collide with the motion params x/y.
  const rr = Icons.roundRect;

  const tray = "M4 15v2.5a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V15";
  Icons.define("interface", {
    plus: { anim: "turn", deg: 90, els: [["l", "path", { d: "M12 4.5v15M4.5 12h15" }]] },
    minus: { els: [["l", "path", { d: "M4.5 12h15", anim: "draw" }]] },
    cross: { anim: "turn", deg: 90, els: [["l", "path", { d: "M6 6l12 12M18 6 6 18" }]] },
    check: { els: [["l", "path", { d: "M4.5 12.25l3.75 3.75q1.25 1.25 2.5 0l8.75-8.75", anim: "draw" }]] },

    "plus-circle": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M12 8v8M8 12h8", anim: "turn", deg: 90, origin: "12 12" }],
      ],
    },
    "minus-circle": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M8 12h8", anim: "draw" }],
      ],
    },
    "cross-circle": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M9.25 9.25l5.5 5.5M14.75 9.25l-5.5 5.5", anim: "turn", deg: 90, origin: "12 12" }],
      ],
    },
    "check-circle": {
      anim: "pop",
      s: 1.08,
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M8 12.25l2 2q.75.75 1.5 0L16 9.75", anim: "draw", delay: 0.12 }],
      ],
    },

    menu: {
      els: [
        ["l", "path", { d: "M4 6h16", anim: "nudge", x: 2.5 }],
        ["l", "path", { d: "M4 12h16", anim: "nudge", x: 2.5, delay: 0.07 }],
        ["l", "path", { d: "M4 18h16", anim: "nudge", x: 2.5, delay: 0.14 }],
      ],
    },
    "more-horizontal": {
      els: [
        ["s", "circle", { cx: 5, cy: 12, r: 1, anim: "typing" }],
        ["s", "circle", { cx: 12, cy: 12, r: 1, anim: "typing", delay: 0.1 }],
        ["s", "circle", { cx: 19, cy: 12, r: 1, anim: "typing", delay: 0.2 }],
      ],
    },
    "more-vertical": {
      els: [
        ["s", "circle", { cx: 12, cy: 5, r: 1, anim: "typing" }],
        ["s", "circle", { cx: 12, cy: 12, r: 1, anim: "typing", delay: 0.08 }],
        ["s", "circle", { cx: 12, cy: 19, r: 1, anim: "typing", delay: 0.16 }],
      ],
    },

    search: {
      anim: "inspect", origin: "12 12",
      els: [
        // Filled, the lens is solid glass with a glint cut into it; the handle is a touch heavier, like a real loupe.
        ["s", "circle", { cx: 10.5, cy: 10.5, r: 6.75 }],
        ["g", "path", { d: "M7.25 10.25a3.25 3.25 0 0 1 3-3", weight: .82 }],
        ["l", "path", { d: "M15.5 15.5l4.5 4.5", weight: 1.33 }],
      ],
    },
    filter: {
      els: [
        ["s", "path", { d: "M5.25 5h13.5c1.8 0 2.6 2.05 1.35 3.35l-5.3 5.3q-.8.8-.8 2v1.6a1.75 1.75 0 0 1-1.1 1.65l-1 .4A1.4 1.4 0 0 1 10 18v-2.35q0-1.2-.8-2l-5.3-5.3C2.65 7.05 3.45 5 5.25 5Z", anim: "squash", origin: "12 18" }],
      ],
    },
    settings: {
      els: [
        ["s", "path", { d: gear(6, 6.75, 9.25, 20, 11), anim: "turn", deg: 60, origin: "12 12" }],
        ["c", "circle", { cx: 12, cy: 12, r: 2.75 }],
      ],
    },
    sliders: {
      els: [
        ["l", "path", { d: "M3.5 7.5H18" }],
        ["l", "path", { d: "M6 16.5h14.5" }],
        ["k", "circle", { cx: 17, cy: 7.5, r: 2.5, anim: "nudge", x: -3 }],
        ["k", "circle", { cx: 7, cy: 16.5, r: 2.5, anim: "nudge", x: 3, delay: 0.06 }],
      ],
    },
    home: {
      els: [
        ["s", "path", { d: "M3.5 11.25c0-2.25.6-3.25 2.25-4.5L9 4.25q3-2.25 6 0l3.25 2.5c1.65 1.25 2.25 2.25 2.25 4.5v4.5q0 4.75-4.75 4.75h-7.5q-4.75 0-4.75-4.75Z" }],
        ["c", "path", { d: "M9 20.5v-5a3 3 0 0 1 6 0v5", anim: "fold", origin: "9 20" }],
      ],
    },

    trash: {
      els: [
        ["s", "path", { d: "M5.25 6.5h13.5l-.75 10Q17.75 21 13.5 21h-3Q6.25 21 6 16.5Z" }],
        // lid + handle hinge up from the right end
        ["s", "path", { d: "M8.75 6.5v-.75q0-3 3.25-3t3.25 3v.75Z", anim: "tilt", origin: "20.5 6.5", deg: 12 }],
        ["l", "path", { d: "M3.5 6.5h17", anim: "tilt", origin: "20.5 6.5", deg: 12 }],
        ["c", "path", { d: "M9.75 11l.25 5.25", weight: .8 }],
        ["c", "path", { d: "M14.25 11 14 16.25", weight: .8 }],
      ],
    },
    pencil: {
      anim: "write", origin: "5 19",
      els: [
        ["s", "path", { d: "M8.5 5a3.5 3.5 0 0 1 7 0v.5h-7Z", transform: "rotate(45 12 12) translate(0 1)" }],
        ["s", "path", { d: roundPoly([[8.5, 9, 1], [15.5, 9, 1], [15.5, 17, 1], [12, 21.58, 1.75], [8.5, 17, 1]]), transform: "rotate(45 12 12) translate(0 1)" }],
      ],
    },

    copy: {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 12, 12, 3.75) }],
        ["k", "path", { d: rr(8.5, 8.5, 12, 12, 3.75), anim: "nudge", x: 2, y: 2 }],
      ],
    },
    clipboard: {
      els: [
        ["s", "path", { d: rr(4.75, 4.75, 14.5, 16.25, 4.25) }],
        ["k", "path", { d: rr(8.5, 3, 7, 3.75, 1.75), anim: "lift", y: -2, origin: "12 6.75" }],
        ["c", "path", { d: "M9.25 13.5h5.5", anim: "draw", delay: .14 }],
      ],
    },
    link: {
      els: [
        ["l", "path", { d: "M10 7.5H7.5a4.5 4.5 0 0 0 0 9H10", transform: "rotate(-45 12 12)", anim: "nudge", x: 1.25, y: -1.25 }],
        ["l", "path", { d: "M14 7.5h2.5a4.5 4.5 0 0 1 0 9H14", transform: "rotate(-45 12 12)", anim: "nudge", x: -1.25, y: 1.25 }],
        ["l", "path", { d: "M8.5 12h7", transform: "rotate(-45 12 12)" }],
      ],
    },
    share: {
      els: [
        ["l", "path", { d: "M8.5 9.5H8a3 3 0 0 0-3 3v5a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-5a3 3 0 0 0-3-3h-.5", anim: "squash", origin: "12 20.5", delay: 0.12 }],
        ["l", "path", { d: "M12 14V3.5M8.5 7l3.5-3.5L15.5 7", anim: "nudge", y: -2.5 }],
      ],
    },
    "share-nodes": {
      els: [
        ["l", "path", { d: "M17.5 6 6.5 12l11 6" }],
        ["k", "circle", { cx: 17.5, cy: 6, r: 2.75, anim: "pop", s: 1.2, delay: 0.1 }],
        ["k", "circle", { cx: 6.5, cy: 12, r: 2.75, anim: "pop", s: 1.2 }],
        ["k", "circle", { cx: 17.5, cy: 18, r: 2.75, anim: "pop", s: 1.2, delay: 0.2 }],
      ],
    },

    grid: {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 6.25, 6.25, 2.25), anim: "pop", s: 1.14 }],
        ["s", "path", { d: rr(14.25, 3.5, 6.25, 6.25, 2.25), anim: "pop", s: 1.14, delay: 0.07 }],
        ["s", "path", { d: rr(14.25, 14.25, 6.25, 6.25, 2.25), anim: "pop", s: 1.14, delay: 0.14 }],
        ["s", "path", { d: rr(3.5, 14.25, 6.25, 6.25, 2.25), anim: "pop", s: 1.14, delay: 0.21 }],
      ],
    },
    list: {
      els: [
        ["s", "circle", { cx: 4.5, cy: 6, r: 0.75 }],
        ["s", "circle", { cx: 4.5, cy: 12, r: 0.75 }],
        ["s", "circle", { cx: 4.5, cy: 18, r: 0.75 }],
        ["l", "path", { d: "M9 6h11", anim: "draw" }],
        ["l", "path", { d: "M9 12h11", anim: "draw", delay: 0.1 }],
        ["l", "path", { d: "M9 18h11", anim: "draw", delay: 0.2 }],
      ],
    },

    download: {
      els: [
        ["l", "path", { d: "M12 3.5v11M8.5 11l3.5 3.5 3.5-3.5", anim: "nudge", y: 2.5 }],
        ["l", "path", { d: tray, anim: "squash", origin: "12 20.5", delay: 0.18 }],
      ],
    },
    upload: {
      els: [
        ["l", "path", { d: "M12 15V4.5M8.5 8 12 4.5 15.5 8", anim: "nudge", y: -3 }],
        ["l", "path", { d: tray, anim: "squash", origin: "12 20.5" }],
      ],
    },
    "log-in": {
      els: [
        ["l", "path", { d: "M14 3.5h3A3.5 3.5 0 0 1 20.5 7v10a3.5 3.5 0 0 1-3.5 3.5h-3" }],
        ["l", "path", { d: "M3.5 12h11M11 8.5l3.5 3.5-3.5 3.5", anim: "nudge", x: 3 }],
      ],
    },
    "log-out": {
      els: [
        ["l", "path", { d: "M10 3.5H7A3.5 3.5 0 0 0 3.5 7v10A3.5 3.5 0 0 0 7 20.5h3" }],
        ["l", "path", { d: "M9 12h11M16.5 8.5 20 12l-3.5 3.5", anim: "nudge", x: 3 }],
      ],
    },

    maximize: {
      els: [
        ["l", "path", { d: "M3.5 9V6.5a3 3 0 0 1 3-3H9", anim: "nudge", x: -1.5, y: -1.5 }],
        ["l", "path", { d: "M15 3.5h2.5a3 3 0 0 1 3 3V9", anim: "nudge", x: 1.5, y: -1.5 }],
        ["l", "path", { d: "M20.5 15v2.5a3 3 0 0 1-3 3H15", anim: "nudge", x: 1.5, y: 1.5 }],
        ["l", "path", { d: "M9 20.5H6.5a3 3 0 0 1-3-3V15", anim: "nudge", x: -1.5, y: 1.5 }],
      ],
    },
    minimize: {
      els: [
        ["l", "path", { d: "M9 3.5V6a3 3 0 0 1-3 3H3.5", anim: "nudge", x: 1, y: 1 }],
        ["l", "path", { d: "M20.5 9H18a3 3 0 0 1-3-3V3.5", anim: "nudge", x: -1, y: 1 }],
        ["l", "path", { d: "M15 20.5V18a3 3 0 0 1 3-3h2.5", anim: "nudge", x: -1, y: -1 }],
        ["l", "path", { d: "M3.5 15H6a3 3 0 0 1 3 3v2.5", anim: "nudge", x: 1, y: -1 }],
      ],
    },
  });
})();

})();
;(function () {
// Keys: bare Mac modifier glyphs, keycaps that press down, and combos.
(function () {
  const f = (v) => +v.toFixed(2);
  // Closed polygon with every corner filleted by an arc: pts = [[x, y, radius], ...] (same as actions.js).
  const soft = (pts) => {
    const n = pts.length;
    const c = pts.map(([x, y, r], i) => {
      const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - x, py - y), l2 = Math.hypot(nx - x, ny - y);
      const u1 = [(px - x) / l1, (py - y) / l1], u2 = [(nx - x) / l2, (ny - y) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      return { x, y, u1, u2, l2, tan: Math.tan(half), t: r / Math.tan(half), sweep: u1[0] * u2[1] - u1[1] * u2[0] < 0 ? 1 : 0 };
    });
    const k = c.map(() => 1);
    c.forEach((p, i) => {
      const q = c[(i + 1) % n], sc = Math.min(1, p.l2 / (p.t + q.t));
      k[i] = Math.min(k[i], sc); k[(i + 1) % n] = Math.min(k[(i + 1) % n], sc);
    });
    return c.map((p, i) => {
      const t = p.t * k[i], r = f(t * p.tan);
      const a = [p.x + p.u1[0] * t, p.y + p.u1[1] * t], b = [p.x + p.u2[0] * t, p.y + p.u2[1] * t];
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${r} ${r} 0 0 ${p.sweep} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  const rr = Icons.roundRect;
  // ⌘ centred on (cx, cy): inner square half-size h, corner loops radius r.
  const cmd = (cx, cy, h, r) => {
    const a = f(cx - h), b = f(cy - h), s = f(2 * h + 2 * r);
    return `M${a} ${b}v-${r}a${r} ${r} 0 1 0-${r} ${r}h${s}a${r} ${r} 0 1 0-${r}-${r}v${s}a${r} ${r} 0 1 0 ${r}-${r}h-${s}a${r} ${r} 0 1 0 ${r} ${r}Z`;
  };
  // Four window panes in a 2×2 grid, drawn in slight perspective (right side nearer, so taller).
  // Spans x xa→xb around row line cy; hl/hr = half-height at the left/right edge; g = gap between panes.
  const panes = (xa, xb, cy, hl, hr, g, r) => {
    const top = (x) => cy - hl - ((hr - hl) * (x - xa)) / (xb - xa);
    const xm = xa + (xb - xa) * 0.47;
    const cols = [[xa, xm - g / 2], [xm + g / 2, xb]];
    const out = [];
    for (const row of [-1, 1])
      for (const [x0, x1] of cols) {
        const edge = (x) => (row < 0 ? top(x) : 2 * cy - top(x)), mid = cy + (row * g) / 2;
        const pts = row < 0
          ? [[x0, edge(x0), r], [x1, edge(x1), r], [x1, mid, r], [x0, mid, r]]
          : [[x0, mid, r], [x1, mid, r], [x1, edge(x1), r], [x0, edge(x0), r]];
        out.push(soft(pts));
      }
    return out; // order: top-left, top-right, bottom-left, bottom-right
  };
  const N = (x, y, delay) => ({ anim: "nudge", x, y, ...(delay ? { delay } : {}) });

  // Keycap: a clean soft square; the whole key presses down and the glyph rides along.
  // Glyphs are the bare glyphs at about half size, centred on (12, 12), ~8.5 units tall.
  const CAP = rr(3.5, 3.5, 17, 17, 5.5);
  const press = { anim: "press", origin: "12 18" };
  const key = (...glyph) => ({ ...press, els: [["s", "path", { d: CAP }], ...glyph] });
  const g = (d, more) => ["c", "path", { d, weight: .88, ...more }];

  // Small counters need lighter strokes than the surrounding cap.
  const fine = { weight: .63 };
  const back = soft([[2, 12, 2.25], [8, 5, 2.5], [21, 5, 3.75], [21, 19, 3.75], [8, 19, 2.5]]);
  const SHIFT = [[12, 3.5, 2], [21, 12.5, 2], [15.5, 12.5, 1], [15.5, 20.5, 1.5], [8.5, 20.5, 1.5], [8.5, 12.5, 1], [3, 12.5, 2]];
  const CAPS = [[12, 3.5, 2], [20.5, 11.5, 2], [15.5, 11.5, 1], [15.5, 16, 1.25], [8.5, 16, 1.25], [8.5, 11.5, 1], [3.5, 11.5, 2]];
  const MINI_SHIFT = [[12, 7.5, 1.5], [16.75, 12.25, 1.25], [14, 12.25, 0.75], [14, 16.25, 1], [10, 16.25, 1], [10, 12.25, 0.75], [7.25, 12.25, 1.25]];
  // ⎋ ring, open at the top-left where the arrow leaves (centre 13.25, r 3.75, gap -195°…-75°)
  const ESC_RING = "M14.22 9.63A3.75 3.75 0 1 1 9.63 14.22";

  Icons.define("keys", {
    // ⌥: the lower track is the default path, the short upper bar flips up like the alternate switch
    option: {
      els: [
        ["l", "path", { d: "M3.5 6.5h5l7 11h5" }],
        ["l", "path", { d: "M14.5 6.5h6", anim: "tilt", origin: "20.5 6.5", deg: 22 }],
      ],
    },
    shift: { ...N(0, -2.5), els: [["s", "path", { d: soft(SHIFT) }]] },
    control: { els: [["l", "path", { d: "M4.5 15.5L12 8l7.5 7.5", ...N(0, -2.5) }]] },
    // ⎋: the arrow escapes out through the gap in the ring
    escape: {
      els: [
        ["l", "path", { d: "M11.69 6.74A7 7 0 1 1 6.74 11.69" }],
        ["l", "path", { d: "M12.5 12.5l-8-8M4.5 9V4.5H9", ...N(-2, -2) }],
      ],
    },
    tab: {
      els: [
        ["l", "path", { d: "M3.5 12H16M11 7l5 5-5 5", ...N(1.5, 0) }],
        ["l", "path", { d: "M20.5 5.5v13" }],
      ],
    },
    // Wide back key (arrow legend) and the unboxed reverse tab glyph.
    backspace: {
      ...press,
      els: [["s", "path", { d: back }], g("M17 12H9M12 9l-3 3 3 3", { anim: "glide", x: -.85, delay: .08 })],
    },
    "tab-back": {
      els: [
        ["l", "path", { d: "M20.5 12H8M13 7l-5 5 5 5", ...N(-1.5, 0) }],
        ["l", "path", { d: "M3.5 5.5v13" }],
      ],
    },
    "delete-forward": {
      ...press,
      els: [
        ["s", "path", { d: soft([[21, 12, 2], [15.5, 5, 2.5], [3, 5, 3.5], [3, 19, 3.5], [15.5, 19, 2.5]]) }],
        ["c", "path", { d: "M7 9.5l5 5M12 9.5l-5 5", anim: "turn", deg: 90, origin: "9.5 12" }],
      ],
    },
    "caps-lock": {
      els: [
        ["s", "path", { d: soft(CAPS), ...N(0, -2.5) }],
        ["l", "path", { d: "M8.5 20.5h7", ...N(0, 0.75, 0.12) }],
      ],
    },
    eject: {
      els: [
        ["s", "path", { d: soft([[12, 4, 2], [20.5, 13.5, 2], [3.5, 13.5, 2]]), anim: "lift", y: -3, origin: "12 13.5" }],
        ["l", "path", { d: "M3.5 19.5h17" }],
      ],
    },
    fn: {
      els: [
        ["l", "path", { d: "M7 18.5V8.5A3.5 3.5 0 0 1 10.5 5h.5M4 11h6", anim: "draw" }],
        ["l", "path", { d: "M13.5 11v7.5M13.5 14.5a3.25 3.25 0 0 1 6.5 0v4", anim: "draw", delay: 0.1 }],
      ],
    },
    windows: {
      els: panes(3.5, 20.5, 12, 6.5, 8.5, 4.5, 1.5).map((d, i) => ["s", "path", { d, anim: "pop", s: 1.15, delay: i * 0.07 }]),
    },

    keycap: key(),
    "key-back": {
      ...press,
      els: [["s", "path", { d: rr(3, 5, 18, 14, 5) }], g("M17 12H7.5M11 8.5L7.5 12l3.5 3.5", { anim: "glide", x: -1, delay: .08 })],
    },
    "key-enter": key(g("M16.5 7.75v1.5a2 2 0 0 1-2 2H8m2.75-2.75L8 11.25 10.75 14M7.5 16.75h9", fine)),
    "keycap-plus": key(g("M7.5 12h9M12 7.5v9")),
    "keycap-minus": key(g("M7.5 12h9")),
    "key-slash": key(g("M9.5 16.5l5-9")),
    "key-search": key(["c", "circle", { cx: 11, cy: 11, r: 3.5 }], g("M13.5 13.5l3 3")),
    "key-globe": key(["c", "circle", { cx: 12, cy: 12, r: 5, ...fine }],
      ["c", "ellipse", { cx: 12, cy: 12, rx: 1.9, ry: 5, ...fine }], g("M7 12h10", fine)),
    "key-command": key(g(cmd(12, 12, 1.75, 1.75), fine)),
    "key-option": key(g("M7.25 9h2.75l4 6h2.75M13.75 9h3")),
    "key-shift": key(g(soft(MINI_SHIFT), fine)),
    "key-control": key(g("M7.75 14.25L12 10l4.25 4.25")),
    "key-escape": key(g(ESC_RING, fine), g("M12.75 12.75l-4.5-4.5M8.25 11V8.25H11", fine)),
    "key-tab": key(g("M7.25 12h6.25M10.5 9l3 3-3 3M16.75 7.75v8.5", { ...fine, anim: "glide", x: .6, delay: .08 })),
    "key-return": key(g("M16.5 8v2.75a2 2 0 0 1-2 2H7.75M10.75 9.75l-3 3 3 3", { anim: "glide", x: -.85, delay: .08 })),
    "key-delete": key(g(soft([[6.5, 12, 1.5], [10.25, 7.5, 1.25], [17.5, 7.5, 1.75], [17.5, 16.5, 1.75], [10.25, 16.5, 1.25]]), fine), g("M12.25 10.75l2.5 2.5M14.75 10.75l-2.5 2.5", fine)),
    "key-space": key(g("M7.75 10.5v2.25a1.5 1.5 0 0 0 1.5 1.5h5.5a1.5 1.5 0 0 0 1.5-1.5V10.5", { anim: "glide", y: .85, delay: .08 })),
    "key-up": key(g("M12 16.25v-8.5M8.5 11.25L12 7.75l3.5 3.5", { anim: "glide", y: -.8, delay: .08 })),
    "key-down": key(g("M12 7.75v8.5M8.5 12.75L12 16.25l3.5-3.5", { anim: "glide", y: .8, delay: .08 })),
    "key-left": key(g("M16.25 12h-8.5M11.25 8.5L7.75 12l3.5 3.5", { anim: "glide", x: -.8, delay: .08 })),
    "key-right": key(g("M7.75 12h8.5M12.75 8.5L16.25 12l-3.5 3.5", { anim: "glide", x: .8, delay: .08 })),
    "key-windows": key(...panes(7.75, 16.25, 12, 3.75, 4.5, 1.5, 0.75).map((d) => ["d", "path", { d }])),
    "key-fn": key(g("M9 16.25V9.75a2 2 0 0 1 2-2M7.5 11h2.75", fine), g("M13 11v5.25M13 13a1.75 1.75 0 0 1 3.5 0v3.25", fine)),

    // a ⌘ key in front of a second key: the front key presses, then the one behind it
    shortcut: {
      els: [
        ["s", "path", { d: rr(7.5, 3, 13.5, 13.5, 4.5), ...press, delay: 0.22 }],
        ["k", "path", { d: rr(3, 7.5, 13.5, 13.5, 4.5), ...press }],
        ["c", "path", { d: cmd(9.75, 14.25, 1.4, 1.42), ...fine, ...press }],
      ],
    },
    touchpad: {
      els: [
        ["s", "path", { d: rr(3, 4, 18, 16, 5) }],
        ["c", "path", { d: "M3 15h18M12 15v5", anim: "press", origin: "12 20" }],
      ],
    },
  });
})();

})();
;(function () {
// Layout: windows, panels, shapes. All paths drawn from grid geometry. Block-scoped helpers.
{
const f = (v) => +v.toFixed(2);
// Rounded rect as a path (rect x/y attrs are reserved for motion params).
const rr = Icons.roundRect;
// Closed polygon, every corner filleted by a true arc: [[x, y, r], ...].
const poly = (pts) =>
  pts.map(([x, y, r], i) => {
    const [ax, ay] = pts[(i + pts.length - 1) % pts.length], [bx, by] = pts[(i + 1) % pts.length];
    const la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y);
    const ux = (ax - x) / la, uy = (ay - y) / la, vx = (bx - x) / lb, vy = (by - y) / lb;
    const t = r / Math.tan(Math.acos(ux * vx + uy * vy) / 2);
    const sweep = (x - ax) * (by - y) - (y - ay) * (bx - x) > 0 ? 1 : 0;
    return `${i ? "L" : "M"}${f(x + ux * t)} ${f(y + uy * t)}A${r} ${r} 0 0 ${sweep} ${f(x + vx * t)} ${f(y + vy * t)}`;
  }).join("") + "Z";
// Regular polygon around (cx, cy): n corners at radius R, first corner at angle a0, all filleted by rc.
const ngon = (cx, cy, n, R, rc, a0 = -90) =>
  poly(Array.from({ length: n }, (_, i) => {
    const a = ((a0 + (i * 360) / n) * Math.PI) / 180;
    return [cx + R * Math.cos(a), cy + R * Math.sin(a), rc];
  }));
// Flat isometric sheet centred on (cx, cy): side tips (radius rs) land at cx ± hw, slope s.
const sheet = (cx, cy, hw, s, rs, rt) => {
  const half = Math.atan(s), w = hw + rs * (1 / Math.sin(half) - 1), h = w * s;
  return poly([[cx, cy - h, rt], [cx + w, cy, rs], [cx, cy + h, rt], [cx - w, cy, rs]]);
};

// Dividers touching the frame: square caps end exactly on its outer edge at any stroke width.
const SQ = { "stroke-linecap": "square", weight: .84 };
const BOX = rr(3.5, 3.5, 17, 17, 5);
const box = ["s", "path", { d: BOX }];
const dot = (cx, cy, m = {}) => ["s", "circle", { cx, cy, r: 0.75, ...m }];
// Four soft corner brackets inside 3.5–20.5; arm = straight run after the corner arc.
const corners = (arm, r, inset, m) => {
  const a = 3.5, b = 20.5, L = arm + r;
  return [
    [`M${a} ${a + L}V${a + r}A${r} ${r} 0 0 1 ${a + r} ${a}H${a + L}`, -1, -1],
    [`M${b - L} ${a}H${b - r}A${r} ${r} 0 0 1 ${b} ${a + r}V${a + L}`, 1, -1],
    [`M${b} ${b - L}V${b - r}A${r} ${r} 0 0 1 ${b - r} ${b}H${b - L}`, 1, 1],
    [`M${a + L} ${b}H${a + r}A${r} ${r} 0 0 1 ${a} ${b - r}V${b - L}`, -1, 1],
  ].map(([d, sx, sy]) => ["l", "path", { d, ...(m && { anim: "nudge", x: sx * inset, y: sy * inset, ...m }) }]);
};

Icons.define("layout", {
  // Panels: the divider slides as if the panel is being pulled open, then springs back.
  sidebar: { els: [box, ["c", "path", { d: "M9.5 3.5v17", ...SQ, anim: "nudge", x: 2.5 }]] },
  "sidebar-right": { els: [box, ["c", "path", { d: "M14.5 3.5v17", ...SQ, anim: "nudge", x: -2.5 }]] },
  "panel-top": { els: [box, ["c", "path", { d: "M3.5 9.5h17", ...SQ, anim: "nudge", y: 2.5 }]] },
  "panel-bottom": { els: [box, ["c", "path", { d: "M3.5 14.5h17", ...SQ, anim: "nudge", y: -2.5 }]] },
  columns: {
    els: [
      box,
      ["c", "path", { d: "M9.25 3.5v17", ...SQ, anim: "draw" }],
      ["c", "path", { d: "M14.75 3.5v17", ...SQ, anim: "draw", delay: 0.12 }],
    ],
  },
  rows: {
    els: [
      box,
      ["c", "path", { d: "M3.5 9.25h17", ...SQ, anim: "draw" }],
      ["c", "path", { d: "M3.5 14.75h17", ...SQ, anim: "draw", delay: 0.12 }],
    ],
  },
  "app-window": {
    els: [
      box,
      ["c", "path", { d: "M3.5 9h17", ...SQ }],
      ["d", "circle", { cx: 7.25, cy: 6.25, r: 1, anim: "pop", s: 1.45 }],
      ["d", "circle", { cx: 10.5, cy: 6.25, r: 1, anim: "pop", s: 1.45, delay: 0.08 }],
      ["d", "circle", { cx: 13.75, cy: 6.25, r: 1, anim: "pop", s: 1.45, delay: 0.16 }],
    ],
  },
  layers: {
    // the stack fans upward, top sheet first
    els: [
      ["s", "path", { d: sheet(12, 15.9, 8.25, 0.4, 2, 2.5), anim: "lift", y: -2, origin: "12 20.6", delay: 0.16 }],
      ["k", "path", { d: sheet(12, 11.3, 8.25, 0.4, 2, 2.5), anim: "lift", y: -2.25, origin: "12 16", delay: 0.08 }],
      ["k", "path", { d: sheet(12, 6.7, 8.25, 0.4, 2, 2.5), anim: "lift", y: -2.5, origin: "12 11.4" }],
    ],
  },
  frame: {
    els: [
      ["l", "path", { d: "M3.5 8h17", anim: "nudge", y: -1.5 }],
      ["l", "path", { d: "M3.5 16h17", anim: "nudge", y: 1.5 }],
      ["l", "path", { d: "M8 3.5v17", anim: "nudge", x: -1.5 }],
      ["l", "path", { d: "M16 3.5v17", anim: "nudge", x: 1.5 }],
    ],
  },
  crop: {
    // both corners close in on the crop area
    els: [
      ["l", "path", { d: "M7 3.5V14a3 3 0 0 0 3 3h10.5", anim: "nudge", x: 1.25, y: -1.25 }],
      ["l", "path", { d: "M17 20.5V10a3 3 0 0 0-3-3H3.5", anim: "nudge", x: -1.25, y: 1.25 }],
    ],
  },
  focus: {
    els: [
      ...corners(2, 3.5, 1.25, {}),
      ["s", "circle", { cx: 12, cy: 12, r: 3, anim: "pop", s: 1.22, delay: 0.14 }],
    ],
  },
  scan: {
    els: [...corners(2, 3.5), ["l", "path", { d: "M7.5 12h9", anim: "nudge", y: 4.25 }]],
  },
  split: {
    // one path forks; each branch shoots out along its own diagonal
    els: [
      ["l", "path", { d: "M12 20.5v-6.5a4 4 0 0 0-1.17-2.83" }],
      ["l", "path", { d: "M12 14a4 4 0 0 1 1.17-2.83" }],
      ["l", "path", { d: "M10.83 11.17 5 5.34M5 9.5V5.34h4.16", anim: "nudge", x: -1.75, y: -1.75 }],
      ["l", "path", { d: "M13.17 11.17 19 5.34M19 9.5V5.34h-4.16", anim: "nudge", x: 1.75, y: -1.75 }],
    ],
  },
  kanban: {
    els: [
      box,
      ["c", "path", { d: "M7.5 8v8", anim: "typeset", origin: "7.5 16" }],
      ["c", "path", { d: "M12 8v4", anim: "typeset", origin: "12 12", delay: 0.09 }],
      ["c", "path", { d: "M16.5 8v6", anim: "typeset", origin: "16.5 14", delay: 0.18 }],
    ],
  },
  dock: {
    // App indicators light up in sequence.
    els: [
      box,
      ["d", "circle", { cx: 8, cy: 16.25, r: 1.25, anim: "typing" }],
      ["d", "circle", { cx: 12, cy: 16.25, r: 1.25, anim: "typing", delay: 0.1 }],
      ["d", "circle", { cx: 16, cy: 16.25, r: 1.25, anim: "typing", delay: 0.2 }],
    ],
  },
  gallery: {
    // thumbnails ripple, then the big picture takes the pick
    els: [
      ["s", "path", { d: rr(3.5, 3.5, 17, 11.5, 4.25), anim: "pop", s: 1.08, origin: "12 15", delay: 0.24 }],
      ["c", "path", { d: "M7.25 11.5l2.5-2.5 2.5 2.5", anim: "pop", s: 1.08, origin: "12 15", delay: 0.24 }],
      ["d", "circle", { cx: 15.75, cy: 8, r: 1.25, anim: "pop", s: 1.08, origin: "12 15", delay: 0.24 }],
      ["l", "path", { d: "M5 19.5h2.5", anim: "draw" }],
      ["l", "path", { d: "M10.75 19.5h2.5", anim: "draw", delay: 0.08 }],
      ["l", "path", { d: "M16.5 19.5h2.5", anim: "draw", delay: 0.16 }],
    ],
  },

  // Plain shapes: each does its own trick.
  square: { els: [["s", "path", { d: rr(4, 4, 16, 16, 5), anim: "turn", deg: 90, origin: "12 12" }]] },
  circle: { els: [["s", "circle", { cx: 12, cy: 12, r: 9, anim: "toss", origin: "12 12" }]] },
  triangle: { els: [["s", "path", { d: ngon(12, 13.875, 3, 12.5, 2.5), anim: "turn", deg: 120, origin: "12 13.875" }]] },
  hexagon: { els: [["s", "path", { d: ngon(12, 12, 6, 9.25, 2.5), anim: "turn", deg: 60, origin: "12 12" }]] },
  shapes: {
    els: [
      ["s", "path", { d: rr(3.5, 3.5, 6.75, 6.75, 2.25), anim: "pop", s: 1.15 }],
      ["s", "path", { d: ngon(12, 17.5, 3, 6, 1.75), anim: "pop", s: 1.15, origin: "12 17.5", delay: 0.1 }],
      ["s", "circle", { cx: 17, cy: 6.875, r: 3.5, anim: "pop", s: 1.15, delay: 0.2 }],
    ],
  },
  component: {
    // the four pieces breathe outward in a clockwise ripple
    els: [
      [12, 6, 0, -1], [18, 12, 1, 0], [12, 18, 0, 1], [6, 12, -1, 0],
    ].map(([cx, cy, sx, sy], i) => ["s", "path", {
      d: poly([[cx, cy - 3.25, 1.25], [cx + 3.25, cy, 1.25], [cx, cy + 3.25, 1.25], [cx - 3.25, cy, 1.25]]),
      anim: "nudge", ...(sx && { x: sx * 1.25 }), ...(sy && { y: sy * 1.25 }), delay: i * 0.06,
    }]),
  },
  blocks: {
    // The loose block folds toward its slot.
    els: [
      ["s", "path", { d: poly([[3.5, 3.5, 2], [9.75, 3.5, 2], [9.75, 14.25, 2], [20.5, 14.25, 2], [20.5, 20.5, 2], [3.5, 20.5, 2]]) }],
      ["s", "path", { d: rr(14.25, 3.5, 6.25, 6.25, 2.25), anim: "fold", origin: "17.375 9.75" }],
    ],
  },
  "layout-dashboard": {
    els: [
      ["s", "path", { d: rr(3.5, 3.5, 6.25, 9, 2.25), anim: "hinge", origin: "6.625 12.5" }],
      ["s", "path", { d: rr(14.25, 3.5, 6.25, 3.75, 1.75), anim: "hinge", origin: "17.375 7.25", delay: 0.07 }],
      ["s", "path", { d: rr(3.5, 17, 6.25, 3.5, 1.75), anim: "hinge", origin: "6.625 20.5", delay: 0.14 }],
      ["s", "path", { d: rr(14.25, 11.75, 6.25, 8.75, 2.25), anim: "hinge", origin: "17.375 20.5", delay: 0.21 }],
    ],
  },
  "picture-in-picture": {
    els: [box, ["d", "path", { d: rr(11, 11.5, 6, 5, 1.75), anim: "nudge", x: 1.5, y: 1.5 }]],
  },
  "rectangle-horizontal": {
    els: [["s", "path", { d: rr(3, 6.5, 18, 11, 4.25), anim: "fold", origin: "12 17.5" }]],
  },
  "grip-vertical": {
    // a ripple runs down the handle
    els: [6, 12, 18].flatMap((y, i) => [9.25, 14.75].map((x) => dot(x, y, { anim: "nudge", x: 1.5, delay: i * 0.1 }))),
  },
  "grip-horizontal": {
    els: [6, 12, 18].flatMap((x, i) => [9.25, 14.75].map((y) => dot(x, y, { anim: "glide", y: -1.75, delay: i * 0.1 }))),
  },
});
}

})();
;(function () {
// Media & devices. All paths drawn from grid geometry.
(function () {
  const f = (v) => +v.toFixed(2);
  // Radii are centerline radii; the stroke adds half its width to the visible tip.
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
  const rpoly = (pts, r) => soft(pts, r);
  // Rounded rect as a path (x/y attrs are reserved for motion params).
  const rr = Icons.roundRect;
  const flipX = (pts) => pts.map(([x, y]) => [24 - x, y]);
  // Arc of radius r around (cx, cy), symmetric about the vertical, spanning ±deg from the top.
  const topArc = (cx, cy, r, deg) => {
    const s = Math.sin((deg * Math.PI) / 180) * r, c = Math.cos((deg * Math.PI) / 180) * r;
    return `M${f(cx - s)} ${f(cy - c)}a${r} ${r} 0 0 1 ${f(2 * s)} 0`;
  };

  const PLAY = [[6.75, 3.5], [6.75, 20.5], [21, 12]];
  const SKIP = [[4.5, 5], [4.5, 19], [15, 12]];
  const FF1 = [[3, 5.5], [3, 18.5], [12, 12]];
  const FF2 = [[11.5, 5.5], [11.5, 18.5], [21, 12]];
  const SPK = rpoly([[3.5, 8.5], [7, 8.5], [11.5, 4.5], [11.5, 19.5], [7, 15.5], [3.5, 15.5]], 1.25);
  const WAVE1 = "M15.5 9.25q2 2.75 0 5.5";
  const WAVE2 = "M18.5 6q4.75 6 0 12";
  const BATT = { d: rr(3, 6.5, 15.5, 11, 3.75) };

  const head = (cx, cy, m) => ["s", "ellipse", { cx, cy, rx: 2.75, ry: 2.25, transform: `rotate(-20 ${cx} ${cy})`, ...m }];
  const CLAP = { transform: "rotate(-5 3.5 7.25)", anim: "tilt", origin: "3.5 7.25", deg: 5 };
  const KEYS = [[8, 9, 0], [12, 9, 0.18], [16, 9, 0.06], [8, 12, 0.24], [12, 12, 0.12], [16, 12, 0.3]];

  Icons.define("media", {
    play: { anim: "nudge", x: 2.5, els: [["s", "path", { d: rpoly(PLAY, 2.25) }]] },
    pause: {
      els: [
        ["s", "path", { d: rr(5.75, 4.5, 4.5, 15, 2.25), anim: "squash", origin: "8 19.5" }],
        ["s", "path", { d: rr(13.75, 4.5, 4.5, 15, 2.25), anim: "squash", origin: "16 19.5", delay: 0.1 }],
      ],
    },
    stop: {
      anim: "press", origin: "12 18",
      els: [["s", "path", { d: rr(4.5, 4.5, 15, 15, 5) }]] },
    "skip-forward": {
      els: [
        ["s", "path", { d: rpoly(SKIP, 1.5), anim: "nudge", x: 2.5 }],
        ["l", "path", { d: "M19.5 5v14", anim: "nudge", x: 1.5, delay: 0.12 }],
      ],
    },
    "skip-back": {
      els: [
        ["s", "path", { d: rpoly(flipX(SKIP), 1.5), anim: "nudge", x: -2.5 }],
        ["l", "path", { d: "M4.5 5v14", anim: "nudge", x: -1.5, delay: 0.12 }],
      ],
    },
    "fast-forward": {
      anim: "nudge",
      x: 2.5,
      els: [
        ["s", "path", { d: rpoly(FF1, 1.25) }],
        ["k", "path", { d: rpoly(FF2, 1.25) }],
      ],
    },
    rewind: {
      anim: "nudge",
      x: -2.5,
      els: [
        ["s", "path", { d: rpoly(flipX(FF1), 1.25) }],
        ["k", "path", { d: rpoly(flipX(FF2), 1.25) }],
      ],
    },
    "volume-high": {
      els: [
        ["s", "path", { d: SPK, anim: "squash", origin: "11.5 12" }],
        ["l", "path", { d: WAVE1, weight: .88, anim: "pulse", delay: 0.1 }],
        ["l", "path", { d: WAVE2, weight: .88, anim: "pulse", delay: 0.22 }],
      ],
    },
    "volume-low": {
      els: [["s", "path", { d: SPK, anim: "squash", origin: "11.5 12" }], ["l", "path", { d: WAVE1, weight: .88, anim: "pulse", delay: 0.1 }]],
    },
    "volume-off": {
      els: [["s", "path", { d: SPK }], ["l", "path", { d: "M15.5 9.5l5 5m0-5l-5 5", anim: "grow" }]],
    },
    "music-note": {
      // Keep the stems connected to the beam as the pair swings.
      anim: "swing", origin: "14 6", deg: 8,
      els: [
        ["s", "path", { d: rpoly([[8.9, 6.5], [18.9, 3.5], [18.9, 5.5], [8.9, 8.5]], 1) }],
        ["l", "path", { d: "M8.9 17V7.5" }],
        head(6.5, 17.5, {}),
        ["l", "path", { d: "M18.9 15V4.5" }],
        head(16.5, 15.5, {}),
      ],
    },
    headphones: {
      els: [
        ["l", "path", { d: "M4.5 13.5V11a7.5 7.5 0 0 1 15 0v2.5" }],
        ["s", "path", { d: rr(3, 12.5, 5, 8, 2.5), anim: "tilt", deg: -12, origin: "4.5 13.5" }],
        ["s", "path", { d: rr(16, 12.5, 5, 8, 2.5), anim: "tilt", deg: 12, origin: "19.5 13.5" }],
      ],
    },
    camera: {
      els: [
        ["s", "path", { d: "M3 12c0-3 1.5-5 4.25-5.25C9.25 6.5 8.5 4 12 4s2.75 2.5 4.75 2.75C19.5 7 21 9 21 12v2.5q0 5.5-5.5 5.5h-7Q3 20 3 14.5Z" }],
        ["c", "circle", { cx: 12, cy: 12.75, r: 3.5, anim: "blink" }],
      ],
    },
    image: {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 17, 17, 5) }],
        ["c", "path", { d: "M7 16.25l2.25-3q1.25-1.75 2.5 0l1 1.25q.5.5 1 0 1-1.25 2 .25L17 16.25", weight: .85 }],
        ["d", "circle", { cx: 15.25, cy: 8.75, r: 1.75, anim: "enter", y: 2 }],
      ],
    },
    film: {
      // clapperboard: the bar claps shut on its left hinge, the slate jolts
      els: [
        ["s", "path", { d: rr(3.5, 10.75, 17, 9.75, 3.75), anim: "squash", origin: "12 10.75", delay: 0.22 }],
        ["k", "path", { d: rr(3.5, 4.25, 17, 3, 1.5), ...CLAP }],
        ["c", "path", { d: "M8.5 7.25l1.75-3M13.5 7.25l1.75-3", ...CLAP }],
      ],
    },
    monitor: {
      els: [
        ["s", "path", { d: rr(3, 3.5, 18, 13, 3.75) }],
        ["c", "path", { d: "M6.75 9.5l2.75-2.75", anim: "glide", x: 5, y: 2.5 }],
        ["l", "path", { d: "M12 16.5v4M8 20.5h8" }],
      ],
    },
    laptop: {
      els: [
        ["s", "path", { d: rr(4.5, 4, 15, 11.5, 3.75), anim: "blink", origin: "12 15.5" }],
        ["l", "path", { d: "M3 19.5h18" }],
      ],
    },
    smartphone: {
      anim: "shake",
      x: 1.5,
      els: [
        ["s", "path", { d: rr(6, 3, 12, 18, 4.25) }],
        ["c", "path", { d: "M10.75 17.5h2.5" }],
      ],
    },
    tablet: {
      anim: "tilt",
      deg: -16,
      els: [
        ["s", "path", { d: rr(4, 3, 16, 18, 4.25) }],
        ["c", "path", { d: "M10.5 17.5h3" }],
      ],
    },
    watch: {
      els: [
        ["s", "path", { d: "M8.5 6.5l.6-2.35A1.5 1.5 0 0 1 10.55 3h2.9a1.5 1.5 0 0 1 1.45 1.15l.6 2.35" }],
        ["s", "path", { d: "M8.5 17.5l.6 2.35A1.5 1.5 0 0 0 10.55 21h2.9a1.5 1.5 0 0 0 1.45-1.15l.6-2.35" }],
        ["s", "path", { d: rr(6, 6, 12, 12, 4.25) }],
        ["c", "path", { d: "M12 9.25V12l1.75 1.25", anim: "turn", deg: 360, origin: "12 12" }],
      ],
    },
    keyboard: {
      els: [
        ["s", "path", { d: rr(3, 5, 18, 14, 4.25) }],
        ...KEYS.map(([cx, cy, delay]) => ["d", "circle", { cx, cy, r: 1, anim: "nudge", y: .5, delay }]),
        ["c", "path", { d: "M8.5 15.5h7", anim: "nudge", y: .5, delay: 0.38 }],
      ],
    },
    mouse: {
      els: [
        ["s", "path", { d: rr(5.5, 3, 13, 18, 6.5) }],
        ["c", "path", { d: "M12 7v3", anim: "nudge", y: 2 }],
      ],
    },
    printer: {
      els: [
        ["s", "path", { d: "M7 8V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" }],
        ["s", "path", { d: rr(3, 8, 18, 9.5, 3.75) }],
        ["k", "path", { d: rr(7, 13.5, 10, 7.5, 1.75), anim: "enter", y: -4 }],
      ],
    },
    speaker: {
      els: [
        ["s", "path", { d: rr(5, 3, 14, 18, 4.25) }],
        ["d", "circle", { cx: 12, cy: 7, r: 1.25 }],
        ["c", "circle", { cx: 12, cy: 14.5, r: 3.25, anim: "heartbeat", s: 1.2 }],
      ],
    },
    cast: {
      els: [
        ["l", "path", { d: "M3.5 8a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4v8.5a4 4 0 0 1-4 4h-1" }],
        ["s", "circle", { cx: 3.5, cy: 20.5, r: 0.5, anim: "pulse" }],
        ["l", "path", { d: "M3.5 16a4.5 4.5 0 0 1 4.5 4.5", anim: "pulse", delay: 0.1 }],
        ["l", "path", { d: "M3.5 11.5a9 9 0 0 1 9 9", anim: "pulse", delay: 0.2 }],
      ],
    },
    battery: {
      els: [
        ["s", "path", BATT],
        ["l", "path", { d: "M21 10.5v3" }],
        ["d", "path", { d: rr(6, 10, 6, 4, 1.25), anim: "grow", origin: "6 12" }],
      ],
    },
    "battery-charging": {
      els: [
        ["s", "path", BATT],
        ["l", "path", { d: "M21 10.5v3", anim: "pulse", delay: .21 }],
        ["c", "path", { d: "M11.75 9.5l-3 2.75 4-.5-3 2.75", weight: .68, anim: "trace" }],
      ],
    },
    wifi: {
      els: [
        ["s", "circle", { cx: 12, cy: 18.5, r: 0.5, anim: "pulse" }],
        ["l", "path", { d: topArc(12, 18.5, 4.5, 38), anim: "pulse", delay: 0.08 }],
        ["l", "path", { d: topArc(12, 18.5, 9, 38), anim: "pulse", delay: 0.16 }],
        ["l", "path", { d: topArc(12, 18.5, 13.5, 38), anim: "pulse", delay: 0.24 }],
      ],
    },
    bluetooth: {
      els: [["l", "path", { d: soft([[7, 7.5], [17, 16.5], [12, 21], [12, 3], [17, 7.5], [7, 16.5]], 0.75, false), anim: "trace" }]] },
    plug: {
      anim: "nudge",
      y: -2.5,
      els: [
        ["l", "path", { d: "M9 3v4M15 3v4M12 17.5V21" }],
        ["s", "path", { d: "M5.5 8.5A1.5 1.5 0 0 1 7 7h10a1.5 1.5 0 0 1 1.5 1.5V11a6.5 6.5 0 0 1-13 0Z" }],
      ],
    },
    power: {
      els: [
        ["l", "path", { d: "M12 3v8", anim: "nudge", y: -2, delay: 0.25 }],
        ["l", "path", { d: "M6.86 6.62a8 8 0 1 0 10.28 0", anim: "draw" }],
      ],
    },
  });
})();

})();
;(function () {
// Nature: weather, animals, awards.
(function () {
  const f = (v) => +v.toFixed(2);
  const P = (x, y) => `${f(x)} ${f(y)}`;
  const rad = (d) => (d * Math.PI) / 180;
  const rot = ([x, y], d, [cx, cy] = [12, 12]) => {
    const c = Math.cos(rad(d)), s = Math.sin(rad(d));
    return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
  };

  // Closed polygon with every corner filleted by an arc: pts = [[x, y, radius], ...] (same helper as fun.js).
  const soft = (pts) => {
    const n = pts.length;
    const c = pts.map(([x, y, r], i) => {
      const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - x, py - y), l2 = Math.hypot(nx - x, ny - y);
      const u1 = [(px - x) / l1, (py - y) / l1], u2 = [(nx - x) / l2, (ny - y) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      return { x, y, u1, u2, l2, tan: Math.tan(half), t: r / Math.tan(half), sweep: u1[0] * u2[1] - u1[1] * u2[0] < 0 ? 1 : 0 };
    });
    const k = c.map(() => 1);
    c.forEach((p, i) => {
      const q = c[(i + 1) % n], sc = Math.min(1, p.l2 / (p.t + q.t));
      k[i] = Math.min(k[i], sc); k[(i + 1) % n] = Math.min(k[(i + 1) % n], sc);
    });
    return c.map((p, i) => {
      const t = p.t * k[i], r = f(t * p.tan);
      return `${i ? "L" : "M"}${P(p.x + p.u1[0] * t, p.y + p.u1[1] * t)}A${r} ${r} 0 0 ${p.sweep} ${P(p.x + p.u2[0] * t, p.y + p.u2[1] * t)}`;
    }).join("") + "Z";
  };
  // Outline wrapping circles [cx, cy, r] in clockwise order; r < 0 is a concave scoop (same helper as fun.js).
  const hull = (C) => {
    const n = C.length, T = [];
    C.forEach(([ax, ay, sa], i) => {
      const [bx, by, sb] = C[(i + 1) % n], L = Math.hypot(bx - ax, by - ay);
      const th = -Math.acos((sa - sb) / L), ux = (bx - ax) / L, uy = (by - ay) / L;
      const nx = ux * Math.cos(th) - uy * Math.sin(th), ny = ux * Math.sin(th) + uy * Math.cos(th);
      T.push([[ax + sa * nx, ay + sa * ny], [bx + sb * nx, by + sb * ny]]);
    });
    return C.map(([cx, cy, r], i) => {
      const a = T[(i + n - 1) % n][1], b = T[i][0];
      let span = (Math.atan2(b[1] - cy, b[0] - cx) - Math.atan2(a[1] - cy, a[0] - cx)) * Math.sign(r);
      while (span < 0) span += 2 * Math.PI;
      return `${i ? "L" : "M"}${P(a[0], a[1])}A${Math.abs(r)} ${Math.abs(r)} 0 ${span > Math.PI ? 1 : 0} ${r > 0 ? 1 : 0} ${P(b[0], b[1])}`;
    }).join("") + "Z";
  };
  // Soft 4-point sparkle (same construction as fun.js).
  const sparkle = (x, y, R) => {
    const p = R * 0.2;
    const q = ([u, v], i) => [[u, v], [-v, u], [-u, -v], [v, -u]][i];
    const pt = (o, i) => { const [u, v] = q(o, i); return P(x + u, y + v); };
    let d = `M${pt([p, p - R], 0)}`;
    for (let i = 0; i < 4; i++) d += `Q${pt([p, -p], i)} ${pt([R - p, -p], i)}A${f(p)} ${f(p)} 0 0 1 ${pt([p, p - R], (i + 1) % 4)}`;
    return d + "Z";
  };
  // Five-point star with soft tips, as a filleted polygon.
  const star5 = (cx, cy, R, r, tip = 1, valley = 0.5) =>
    soft(Array.from({ length: 10 }, (_, i) => {
      const a = rad(-90 + i * 36), d = i % 2 ? r : R;
      return [cx + d * Math.cos(a), cy + d * Math.sin(a), i % 2 ? valley : tip];
    }));

  // The pack's two cloud silhouettes: files.js `cloud` (scalable copy) and fun.js `cloud-rain`.
  const cloud = (k = 1, ox = 0, oy = 0) => {
    const p = (x, y) => P(ox + k * x, oy + k * y), r = (v) => f(v * k);
    return `M${p(7, 19)}A${r(4)} ${r(4)} 0 0 1 ${p(7, 11)}A${r(5.5)} ${r(5.5)} 0 0 1 ${p(18, 11.1)}A${r(4)} ${r(4)} 0 0 1 ${p(17, 19)}Z`;
  };
  const RAIN_CLOUD = "M7 13.5a4 4 0 0 1 1-7.9 5 5 0 0 1 9 .9 3.5 3.5 0 0 1 0 7Z";
  // fun.js moon crescent; its bite circle is centred on (16.5, 7.5).
  const MOON = "M6.68 4.74A9 9 0 1 0 19.26 17.32A1.25 1.25 0 0 0 18.01 15.36A8 8 0 0 1 8.64 5.99A1.25 1.25 0 0 0 6.68 4.74Z";
  // fun.js sun rays, as a function of centre and radii.
  const rays = (cx, cy, r1, r2, angles) =>
    angles.map((a) => `M${P(cx + r1 * Math.cos(rad(a)), cy + r1 * Math.sin(rad(a)))}L${P(cx + r2 * Math.cos(rad(a)), cy + r2 * Math.sin(rad(a)))}`).join("");

  // Recycle: three bent arrows chasing round a soft triangle (centroid 12 13.5).
  const RC = [12, 13.5], RR = 12, RCORNER = 2.75, GAP = 3.5, HEAD = 3;
  const recycleArrow = (() => {
    const V = [-90, 30, 150].map((a) => [RC[0] + RR * Math.cos(rad(a)), RC[1] + RR * Math.sin(rad(a))]);
    const [V0, V1, V2] = V, side = Math.hypot(V1[0] - V0[0], V1[1] - V0[1]);
    const u = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const uA = u(V0, V2), uB = u(V0, V1), t = RCORNER / Math.tan(rad(30)), m = side / 2 - GAP / 2;
    const at = (uu, d) => [V0[0] + uu[0] * d, V0[1] + uu[1] * d];
    const tail = at(uA, m), a1 = at(uA, t), a2 = at(uB, t), head = at(uB, m);
    const arm = (s) => { const [x, y] = rot([head[0] - uB[0] * HEAD, head[1] - uB[1] * HEAD], s * 45, head); return P(x, y); };
    return `M${P(...tail)}L${P(...a1)}A${RCORNER} ${RCORNER} 0 0 1 ${P(...a2)}L${P(...head)}M${arm(1)}L${P(...head)}L${arm(-1)}`;
  })();

  // Leaf/lens between two points: soft tips (rt) and a wide middle (rm).
  const lens = ([ax, ay], [bx, by], rt, rm, e = 0.6) => {
    const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, mx = (ax + bx) / 2, my = (ay + by) / 2;
    return hull([[ax, ay, rt], [mx - uy * e, my + ux * e, rm], [bx, by, rt], [mx + uy * e, my - ux * e, rm]]);
  };

  // Fish: oval body (10, 12, 6.5×4.5) flowing into a forked tail as one outline, so line mode has no crossings.
  const FISH = "M15.5 9.6A6.5 4.5 0 1 0 15.5 14.4" +
    soft([[15.5, 14.4, 0], [21, 17.5, 1.25], [19.25, 12, 1], [21, 6.5, 1.25], [15.5, 9.6, 0]]).replace(/^M/, "L").replace(/Z$/, "") + "Z";


  // Snowflakes / confetti specks: a zero-length round-capped stroke, solid in both variants.
  const dot = (x, y, m = {}) => ["l", "path", { d: `M${x} ${y}h.01`, ...m }];

  Icons.define("nature", {
    "moon-star": {
      els: [
        ["s", "path", { d: MOON, anim: "tilt", deg: -12, origin: "12 12" }],
        ["s", "path", { d: star5(16.75, 7.5, 4.6, 2.05, 0.5, 0.25), anim: "twinkle", delay: 0.1 }],
      ],
    },
    cloudy: {
      els: [
        ["s", "path", { d: cloud(0.62, 9.6, -0.4), anim: "float", x: -1.5, y: 0, delay: 0.08 }],
        ["k", "path", { d: cloud(0.86, 0.3, 4.05), anim: "float", x: 1.25, y: 0 }],
      ],
    },
    "cloud-sun": {
      els: [
        ["s", "circle", { cx: 9, cy: 9, r: 3.25 }],
        ["l", "path", { d: rays(9, 9, 5.25, 6.5, [0, 45, 90, 135, 180, 225, 270, 315]), anim: "turn", deg: 45, origin: "9 9" }],
        ["k", "path", { d: cloud(0.72, 6.6, 6.9), anim: "float", x: 1.25, y: 0 }],
      ],
    },
    "cloud-snow": {
      els: [
        ["s", "path", { d: RAIN_CLOUD }],
        ...[[8, 17, 0], [12.5, 17, 0.12], [17, 17, 0.24], [10.25, 21, 0.06], [14.75, 21, 0.18]].map(([x, y, delay]) =>
          dot(x, y, { anim: "enter", x: -0.75, y: -2.5, delay })),
      ],
    },
    "cloud-lightning": {
      els: [
        ["s", "path", { d: RAIN_CLOUD, anim: "shake", x: 0.75, delay: 0.12 }],
        ["k", "path", { d: soft([[16.5, 0, 1.25], [4, 14, 1.25], [9.5, 14, 0.75], [7.5, 24, 1.25], [20, 10, 1.25], [14.5, 10, 0.75]].map(([x, y, r]) => [4.2 + 0.65 * x, 7.55 + 0.65 * y, 0.65 * r])), anim: "enter", y: -3 }],
      ],
    },
    sunrise: {
      els: [
        ["s", "path", { d: "M7 19a5 5 0 0 1 10 0", anim: "grow", origin: "12 19" }],
        ["l", "path", { d: rays(12, 19, 7.5, 9, [-150, -30]), anim: "grow", origin: "12 19", delay: 0.22 }],
        ["l", "path", { d: "M12 10V3.5M9.25 6.25 12 3.5l2.75 2.75", anim: "nudge", y: -2, delay: 0.1 }],
        ["l", "path", { d: "M3 19h18" }],
      ],
    },
    sunset: {
      els: [
        ["s", "path", { d: "M7 19a5 5 0 0 1 10 0", anim: "enter", y: -2.5, delay: 0.14 }],
        ["l", "path", { d: rays(12, 19, 7.5, 9, [-150, -30]), anim: "grow", origin: "12 19", delay: 0.3 }],
        ["l", "path", { d: "M12 3.5V10M9.25 7.25 12 10l2.75-2.75", anim: "nudge", y: 1.5 }],
        ["l", "path", { d: "M3 19h18" }],
      ],
    },
    rainbow: {
      els: [
        ["l", "path", { d: "M3 16.5a9 9 0 0 1 18 0", anim: "draw" }],
        ["l", "path", { d: "M7.5 16.5a4.5 4.5 0 0 1 9 0", anim: "draw", delay: 0.12 }],
      ],
    },
    tornado: {
      anim: "wiggle",
      deg: 8,
      origin: "12.5 21",
      els: [
        ["l", "path", { d: "M3 3.5h18", anim: "nudge", x: 1.5, delay: 0.16 }],
        ["l", "path", { d: "M5 8h12.5", anim: "nudge", x: -1.5, delay: 0.12 }],
        ["l", "path", { d: "M8.5 12.5h9", anim: "nudge", x: 1.5, delay: 0.08 }],
        ["l", "path", { d: "M8 17h5", anim: "nudge", x: -1.5, delay: 0.04 }],
        ["l", "path", { d: "M12 21h1.5", anim: "nudge", x: 1 }],
      ],
    },
    waves: {
      els: [6, 12, 18].map((y, i) => ["l", "path", {
        d: `M3 ${y}q2.25-2.5 4.5 0t4.5 0 4.5 0 4.5 0`, anim: "nudge", x: 2.5, delay: i * 0.1,
      }]),
    },
    "mountain-snow": {
      els: [
        ["s", "path", { d: "M3.25 16.5 10 5.25a2.3 2.3 0 0 1 4 0l6.75 11.25a2 2 0 0 1-1.75 3H5a2 2 0 0 1-1.75-3Z" }],
        ["c", "path", { d: "M7 10.5l2.5 2L12 11l2.5 1.5 2.5-2", weight: 0.85, anim: "trace" }],
      ],
    },
    earth: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M4 8.5l2.5.75q1 .25 1.25 1.25L8 12q.25 1.25 1.5 1.5l1.75.5q1.5.5.75 2l-2.25 4.5", weight: 0.83, anim: "draw" }],
        ["c", "path", { d: "M14.5 3.5l-1.75 3.25Q12 8 13.5 8.5l2 .5q1 .25 1.25 1.5l.25 1.75q.25 1.25 1.75 1.25h2", weight: 0.83, anim: "draw", delay: 0.08 }],
      ],
    },
    recycle: {
      els: [0, 120, 240].map((a) => ["l", "path", { d: recycleArrow, transform: `rotate(${a} ${RC[0]} ${RC[1]})`, anim: "turn", deg: 120, origin: `${RC[0]} ${RC[1]}` }]),
    },
    sprout: {
      els: [
        ["l", "path", { d: "M12 21v-8.5", anim: "grow", origin: "12 21" }],
        ["s", "path", { d: lens([11.25, 12.25], [4.75, 7], 1.1, 2.4, 0.5), anim: "grow", origin: "12 12.5", delay: 0.14 }],
        ["s", "path", { d: lens([12.75, 11.25], [19.5, 4.25], 1.1, 2.75, 0.5), anim: "grow", origin: "12 12.5", delay: 0.2 }],
        ["l", "path", { d: "M7.5 21h9" }],
      ],
    },
    clover: {
      els: [
        ["l", "path", { d: "M12 11.5q-.75 7 1.25 9.75" }],
        ...[0, 90, 180, 270].map((angle, i) => ["s", "path", {
          d: "M11 10C8 10 3.5 9.25 3.5 6.75A2.5 2.5 0 0 1 6 4.25 2.5 2.5 0 0 1 8.5 2.5C11.25 2.5 11 7.5 11 10Z",
          transform: `rotate(${angle} 12 11)`, weight: .84,
          anim: "unfurl", origin: "12 11", delay: i * .055,
        }]),
      ],
    },
    feather: {
      anim: "float",
      y: -1.5,
      els: [
        ["s", "path", { d: soft([[12, 1.5, 2.5], [16.25, 5.5, 3], [16.5, 10.5, 2], [14, 11.75, 0.5], [16, 13.5, 1.5], [13, 18, 1], [11, 18, 1], [8, 14.5, 2], [7.5, 9.5, 3], [9, 4.5, 2.5]]), transform: "rotate(45 12 12)", anim: "wiggle", deg: 12, origin: "12 12" }],
        ["c", "path", { d: "M12 8.5V16.75", transform: "rotate(45 12 12)", anim: "wiggle", deg: 12, origin: "12 12" }],
        ["l", "path", { d: "M12 18v4", transform: "rotate(45 12 12)", anim: "wiggle", deg: 12, origin: "12 12" }],
      ],
    },
    bird: {
      anim: "float", y: -1.25,
      els: [
        ["s", "path", { d: hull([[14.5, 8.5, 3], [20.25, 9.25, 1.25], [18, 12.5, -0.9], [11, 14, 6], [3.5, 8.75, 1], [8.5, 7, -1]]) }],
        ["c", "path", { d: "M14 13.25c-.5 2.5-3 4-6 3.5", anim: "hinge", origin: "14 13.25", delay: 0.08 }],
        ["d", "circle", { cx: 15.25, cy: 7.75, r: 1 }],
      ],
    },
    fish: {
      anim: "wiggle",
      deg: 8,
      origin: "4 12",
      els: [
        ["s", "path", { d: FISH, anim: "nudge", x: -2 }],
        ["d", "circle", { cx: 7, cy: 11.25, r: 1.1, anim: "nudge", x: -2 }],
        ["c", "path", { d: "M10.5 9.75c.75 1.4.75 3.1 0 4.5", anim: "nudge", x: -2 }],
      ],
    },
    rabbit: {
      els: [
        ["s", "path", { d: "M7.5 11C4.75 7.25 4 3 6.5 2.75S11 6.5 11 10Z", anim: "swing", deg: -16, origin: "10 10" }],
        ["s", "path", { d: "M13 10c0-3.5 2-7.5 4.5-7.25S19.25 7.25 16.5 11Z", anim: "swing", deg: 14, origin: "14 10", delay: 0.09 }],
        ["s", "path", { d: "M4.75 15.5c0-4 3.25-6.5 7.25-6.5s7.25 2.5 7.25 6.5c0 3.5-3.25 5.5-7.25 5.5s-7.25-2-7.25-5.5Z", fill: "#000" }],
        ["d", "circle", { cx: 8.5, cy: 13.25, r: 1.1, anim: "blink" }],
        ["d", "circle", { cx: 15.5, cy: 13.25, r: 1.1, anim: "blink" }],
        ["d", "path", { d: "M10.75 15.75q1.25-.45 2.5 0c.8.45 0 2-1.25 2s-2.05-1.55-1.25-2Z" }],
      ],
    },
    turtle: {
      anim: "glide", x: 1.75,
      els: [
        ["s", "path", { d: "M3 14.5a6.75 7 0 0 1 13.5 0Q16.5 16 15 16H4.5Q3 16 3 14.5Z" }],
        ["c", "path", { d: "M6.75 13l1.5-2h3l1.5 2", weight: 0.72 }],
        ["s", "path", { d: "M16.25 13.5C17.5 13 16.5 10 19 10a2.5 2.5 0 0 1 0 5h-2.5", anim: "nod", origin: "16 14" }],
        ["l", "path", { d: "M6.75 16 5.5 18.5", anim: "swing", deg: -28, origin: "6.75 16" }],
        ["l", "path", { d: "M13 16l1.25 2.5", anim: "swing", deg: 28, origin: "13 16", delay: 0.1 }],
      ],
    },
    snail: {
      els: [
        ["s", "path", { d: hull([[3.5, 19.75, 1], [18.75, 12.25, 2], [18.75, 18.75, 2]]), anim: "squash", origin: "3 20.5" }],
        ["l", "path", { d: "M18 10.5 17.25 7M19.75 10.5l.75-3.5", anim: "squash", origin: "3 20.5" }],
        ["k", "circle", { cx: 10, cy: 11.25, r: 6.25, anim: "nudge", x: 1, delay: 0.12 }],
        ["c", "path", { d: "M10 11.5a1.25 1.25 0 0 1 2.5 0 2.5 2.5 0 0 1-5 0", anim: "nudge", x: 1, delay: 0.12 }],
      ],
    },
    dog: {
      els: [
        ["s", "path", { d: "M5 11c0-4.5 2.75-6 7-6s7 1.5 7 6v3q0 6.5-7 6.5T5 14Z" }],
        ["s", "path", { d: "M9 5C4 2 3 5 2.75 11q0 3.25 2.75 1.5Q8 10 9 5Z", weight: 0.88, fill: "#000", anim: "swing", origin: "9 5", deg: -16 }],
        ["s", "path", { d: "M15 5c5-3 6 0 6.25 6q0 3.25-2.75 1.5Q16 10 15 5Z", weight: 0.88, fill: "#000", anim: "swing", origin: "15 5", deg: 16, delay: 0.06 }],
        ["d", "circle", { cx: 9, cy: 11.5, r: 1, anim: "blink" }],
        ["d", "circle", { cx: 15, cy: 11.5, r: 1, anim: "blink" }],
        ["d", "path", { d: "M10 15.25c0-1.25 4-1.25 4 0q0 1.5-2 2-2-.5-2-2Z" }],
      ],
    },
    cat: {
      anim: "tilt", deg: -11, origin: "12 17",
      els: [
        ["s", "path", { d: "M4 10V5.75c0-1.75 1.25-2.25 2.75-1.25L10 7q2-.5 4 0l3.25-2.5C18.75 3.5 20 4 20 5.75V10c3 6-1.5 10.5-8 10.5S1 16 4 10Z" }],
        ["d", "circle", { cx: 8.5, cy: 13.25, r: 1.1, anim: "blink" }],
        ["d", "circle", { cx: 15.5, cy: 13.25, r: 1.1, anim: "blink" }],
        ["d", "path", { d: "M10.75 15.75q1.25-.45 2.5 0c.8.45 0 2-1.25 2s-2.05-1.55-1.25-2Z" }],
      ],
    },
    award: {
      anim: "swing",
      deg: 12,
      origin: "12 3",
      els: [
        ["s", "path", { d: soft([[8.5, 12.5, 1], [11.75, 13.5, 1], [9.75, 21, 1], [8, 19.25, 0.5], [6, 20.25, 1]]) + soft([[15.5, 12.5, 1], [18, 20.25, 1], [16, 19.25, 0.5], [14.25, 21, 1], [12.25, 13.5, 1]]) }],
        ["k", "path", { d: hull(Array.from({ length: 16 }, (_, i) => {
          const a = rad(-90 + i * 22.5);
          return i % 2 ? [12 + 6.4 * Math.cos(a), 9 + 6.4 * Math.sin(a), -1] : [12 + 4.5 * Math.cos(a), 9 + 4.5 * Math.sin(a), 1.5];
        })) }],
        ["d", "path", { d: star5(12, 9.25, 2.9, 1.35, 0.5, 0.3), anim: "twinkle", delay: 0.15 }],
      ],
    },
    badge: {
      anim: "pop",
      s: 1.1,
      els: [
        ["s", "path", { d: hull(Array.from({ length: 16 }, (_, i) => i % 2
          ? [12 + 9.6 * Math.cos(rad(-90 + i * 22.5)), 12 + 9.6 * Math.sin(rad(-90 + i * 22.5)), -1.5]
          : [12 + 6.75 * Math.cos(rad(-90 + i * 22.5)), 12 + 6.75 * Math.sin(rad(-90 + i * 22.5)), 2.25])), anim: "turn", deg: 45, origin: "12 12" }],
      ],
    },
    gem: {
      els: [
        ["s", "path", { d: soft([[7.25, 4, 1.5], [16.75, 4, 1.5], [21, 9.25, 1.5], [12, 21, 2], [3, 9.25, 1.5]]), anim: "twinkle", origin: "12 12" }],
        ["c", "path", { d: "M3.75 9.25h16.5M8.5 9.25 12 19M15.5 9.25 12 19", anim: "twinkle", origin: "12 12" }],
      ],
    },
    "party-popper": {
      els: [
        ["s", "path", { d: "M3.25 18.25 6.75 8c.45-1.35 1.85-1.6 2.95-.5l6.8 6.8c1.1 1.1.85 2.5-.5 2.95L5.75 20.75c-1.65.55-3.05-.85-2.5-2.5Z", anim: "tilt", deg: -7, origin: "4 20" }],
        ["c", "path", { d: "M5.5 12.5l6 6", weight: 0.85, anim: "tilt", deg: -7, origin: "4 20" }],
        ["l", "path", { d: "M13 9q.25-2 2.5-2.25Q18 6.5 18 3", weight: 0.85, anim: "enter", x: -3, y: 3, delay: 0.07 }],
        ["l", "path", { d: "M17 11q1.5-1.5 4-1", weight: 0.85, anim: "enter", x: -3, y: 2, delay: 0.11 }],
        ["s", "circle", { cx: 11, cy: 3.5, r: 0.3, anim: "enter", x: -1, y: 4 }],
        ["s", "circle", { cx: 20.75, cy: 15, r: 0.25, anim: "enter", x: -3, y: .5, delay: 0.15 }],
      ],
    },
    egg: {
      anim: "wiggle", deg: 13, origin: "12 20",
      els: [
        ["s", "path", { d: "M12 3.25c4.25 0 7.25 6.65 7.25 10.5a7.25 7.25 0 0 1-14.5 0c0-3.85 3-10.5 7.25-10.5Z" }],
        ["c", "path", { d: "M8.5 11Q9 9 10.25 8", weight: 0.82, anim: "draw" }],
      ],
    },
  });
})();

})();
;(function () {
// Security: API keys, secrets, tokens. All paths drawn from grid geometry.
(function () {
  const f = (v) => +v.toFixed(2);
  const R2 = Math.SQRT1_2;
  // Polyline/polygon whose corners are true arcs: pts = [[x, y, r], ...] (r ignored on open ends). Same as dev.js.
  const soft = (pts, closed = true) => {
    const n = pts.length;
    let d = closed ? "" : `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
      const [vx, vy, r] = pts[i], [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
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
  const polar = (cx, cy, r, deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];

  // Shared silhouettes (status.js / files.js).
  const SHIELD =
    "M12 3.25c1.75 0 3.75 1.25 6 1.75q2.25.5 2.25 3v3.25c0 4.25-3.25 7.5-6.5 9q-1.75 1-3.5 0c-3.25-1.5-6.5-4.75-6.5-9V8Q3.75 5.5 6 5c2.25-.5 4.25-1.75 6-1.75Z";
  const SQUARE = Icons.roundRect(3, 3.5, 18, 17, 5);

  // Diagonal key like status `key`: bow centred on (c, c), shaft runs down-right to `end`, teeth stick out up-right.
  // teeth: [[t, len], ...] where (t, t) is the root on the shaft.
  const shaft = (from, end) => ["l", "path", { d: `M${f(from)} ${f(from)}L${end} ${end}` }];
  const teeth = (list) => list.map(([t, len]) => ["l", "path", { d: `M${t} ${t}l${f(len * R2)}-${f(len * R2)}` }]);
  const TURN = { anim: "tilt", deg: 30 }; // turned in the lock around the bow

  // Keyhole: round head + slot, both cut from what they sit on.
  const keyhole = (cx, cy, r, slot, motion = {}) => [
    ["d", "circle", { cx, cy, r, ...motion }],
    ["c", "path", { d: `M${cx} ${cy}v${slot}`, ...motion }],
  ];

  // Asterisk as a soft six-point flower (solid), so it stays crisp when small.
  const flower = (cx, cy, R, r) => {
    const pts = Array.from({ length: 12 }, (_, i) => {
      const [x, y] = polar(cx, cy, i % 2 ? r : R, -90 + i * 30);
      return [f(x), f(y), i % 2 ? 0.3 : 0.55];
    });
    return soft(pts);
  };

  // Ring arrow round (12, 12): arc from `a0` clockwise to `a1` (degrees, y down), open chevron head at a1.
  const ringArrow = (r, a0, a1, arm = 4) => {
    const s = polar(12, 12, r, a0), e = polar(12, 12, r, a1);
    const t = ((a1 + 90) * Math.PI) / 180; // clockwise tangent at the head
    const back = [-Math.cos(t), -Math.sin(t)];
    const rot = (v, deg) => { const a = (deg * Math.PI) / 180; return [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)]; };
    const p = rot(back, 45), q = rot(back, -45);
    return `M${f(s[0])} ${f(s[1])}A${r} ${r} 0 1 1 ${f(e[0])} ${f(e[1])}` +
      `M${f(e[0] + p[0] * arm)} ${f(e[1] + p[1] * arm)}L${f(e[0])} ${f(e[1])}L${f(e[0] + q[0] * arm)} ${f(e[1] + q[1] * arm)}`;
  };

  // Small eye lens: cubic halves meeting at ~102° tips, for secret.
  const EYE_S = "M3.5 7C5.5 4.5 8.5 3.25 12 3.25S18.5 4.5 20.5 7C18.5 9.5 15.5 10.75 12 10.75S5.5 9.5 3.5 7Z";
  // Safe wheel: hub ring + four diagonal spokes (90° symmetric, so it can turn a quarter).
  const wheel = (cx, cy, r, R) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0Z` +
    [45, 135, 225, 315].map((a) => { const [x1, y1] = polar(cx, cy, r, a), [x2, y2] = polar(cx, cy, R, a); return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`; }).join("");
  const turning = (els, origin, delay) => els.map((e) => (e[2] = { ...e[2], ...TURN, origin, ...(delay ? { delay } : {}) }, e));

  Icons.define("security", {
    api: {
      // letters jiggle in turn on their baseline (a hop would hit the badge)
      els: [
        ["s", "path", { d: rr(2.75, 5.75, 18.5, 12.5, 4.75) }],
        ["c", "path", { weight: .62, d: soft([[5.75, 15], [8, 9, 0.75], [10.25, 15]], false) + "M6.5 13.1h3", anim: "squash", origin: "8 15" }],
        ["c", "path", { weight: .62, d: "M12.75 15V9H14a1.75 1.75 0 0 1 0 3.5h-1.25", anim: "squash", origin: "14.25 15", delay: 0.08 }],
        ["c", "path", { weight: .62, d: "M18.25 9v6", anim: "squash", origin: "18.25 15", delay: 0.16 }],
      ],
    },
    "api-key": {
      els: [
        ["l", "path", { d: "M7.5 3.75l-4 3.5 4 3.5M16.5 3.75l4 3.5-4 3.5", anim: "draw" }],
        ["l", "path", { d: "M13 4 11 10.5", weight: 0.87, anim: "draw", delay: 0.08 }],
        ["s", "circle", { cx: 7, cy: 17.5, r: 3.25 }],
        ["g", "path", { d: "M7 17.5h.01", weight: 1.35 }],
        ["l", "path", { d: "M10.25 17.5h10.25v3m-4.25-3v2.25", anim: "tilt", deg: -12, origin: "7 17.5", delay: 0.09 }],
      ],
    },
    "key-round": {
      ...TURN,
      origin: "9 9",
      els: [
        ["s", "circle", { cx: 9, cy: 9, r: 6 }],
        ["d", "circle", { cx: 9, cy: 9, r: 2 }],
        shaft(9 + 6 * R2, 18.75),
        ...teeth([[18.75, 3], [15.25, 3]]),
      ],
    },
    "key-square": {
      ...TURN,
      origin: "8 8",
      els: [
        ["s", "path", { d: rr(3, 3, 10, 10, 4.25) }],
        ["d", "circle", { cx: 8, cy: 8, r: 1.6 }],
        shaft(9.5 + 3.5 * R2, 18.75),
        ...teeth([[18.75, 3], [15.25, 3]]),
      ],
    },
    "key-plus": {
      els: [
        ...turning([
          ["s", "circle", { cx: 8.25, cy: 8.25, r: 5.25 }],
          ["d", "circle", { cx: 8.25, cy: 8.25, r: 1.6 }],
          shaft(8.25 + 5.25 * R2, 18.75),
          ...teeth([[18.75, 3], [15.25, 3]]),
        ], "8.25 8.25"),
        ["k", "path", { d: "M18.5 3v5M16 5.5h5", anim: "grow", origin: "18.5 5.5", delay: 0.15 }],
      ],
    },
    "key-off": {
      // key turned a quarter so the standard slash crosses its shaft, clear of the bow
      els: [
        ["s", "circle", { cx: 6.75, cy: 17.25, r: 3.75 }],
        ["d", "circle", { cx: 6.75, cy: 17.25, r: 1.25 }],
        ["l", "path", { d: `M${f(6.75 + 3.75 * R2)} ${f(17.25 - 3.75 * R2)}L18.75 5.25` }],
        ["l", "path", { d: "M18.75 5.25l-2.12-2.12M15.25 8.75l-2.12-2.12" }],
        ["k", "path", { d: "M3.5 3.5l17 17", anim: "draw" }],
      ],
    },
    "key-rotate": {
      els: [
        ["l", "path", { d: ringArrow(9, 20, -40 + 360), anim: "turn", deg: 360, origin: "12 12" }],
        ...turning([
          ["s", "circle", { cx: 9.5, cy: 9.5, r: 2.5 }],
          shaft(9.5 + 2.5 * R2, 15.25),
          ...teeth([[15.25, 2], [13.25, 2]]),
        ], "9.5 9.5", 0.12),
      ],
    },
    token: {
      // coin flips: squashes while its hash spins a quarter
      anim: "squash",
      origin: "12 12",
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M10 7.5v9M14 7.5v9M7.5 10h9M7.5 14h9", anim: "turn", deg: 90, origin: "12 12" }],
      ],
    },
    secret: {
      // masked characters blink in turn
      els: [
        ["s", "path", { d: rr(3, 6.5, 18, 11, 4.25) }],
        ...[7.5, 12, 16.5].map((cx, i) => ["d", "circle", { cx, cy: 12, r: 1.6, anim: "pulse", delay: i * 0.1 }]),
      ],
    },
    password: {
      els: [
        ["s", "path", { d: rr(3, 6.5, 18, 11, 4.25) }],
        ...[7, 10.75, 14.5].map((cx, i) => ["d", "path", { d: flower(cx, 12, 1.9, 0.95), anim: "pop", s: 1.3, origin: `${cx} 12`, delay: i * 0.08 }]),
        ["c", "path", { d: "M18 9.5v5", anim: "pulse", delay: 0.3 }],
      ],
    },
    "shield-key": {
      els: [
        ["s", "path", { d: SHIELD }],
        ...keyhole(12, 10.5, 2, 4.5, { anim: "tilt", deg: 35, origin: "12 10.5" }),
      ],
    },
    vault: {
      els: [
        ["s", "path", { d: rr(3, 3, 18, 16, 4.25) }],
        ["l", "path", { d: "M7 19v2M17 19v2" }],
        ["c", "path", { d: wheel(10.25, 11, 2, 4.25), anim: "turn", deg: 90, origin: "10.25 11" }],
        ["c", "path", { d: "M17 8.5v5" }],
      ],
    },
    "lock-keyhole": {
      els: [
        ["l", "path", { d: "M8 10.5V7.5a4 4 0 0 1 8 0v3" }],
        ["s", "path", { d: rr(4.5, 10.5, 15, 10.5, 3.75) }],
        ...keyhole(12, 14.75, 1.75, 2.75, { anim: "tilt", deg: 58, origin: "12 14.75" }),
      ],
    },
    "terminal-key": {
      els: [
        ["s", "path", { d: rr(3, 4, 17, 14.5, 5) }],
        ["c", "path", { d: "M7 8l2.75 2.75L7 13.5", anim: "draw" }],
        ["k", "path", { d: "M16 17.75a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 0h5v2.5", anim: "tilt", deg: -16, origin: "13 17.75", delay: 0.1 }],
        ["g", "path", { d: "M13 17.75h.01", weight: 1.3 }],
      ],
    },
    curl: {
      els: [
        ["s", "circle", { cx: 5, cy: 9, r: 1 }],
        ["s", "circle", { cx: 5, cy: 15.5, r: 1 }],
        ["l", "path", { d: "M9.5 20l4.25-16", anim: "nudge", x: 2 }],
        ["l", "path", { d: "M15.5 20l4.25-16", anim: "nudge", x: 2, delay: 0.09 }],
      ],
    },
  });
})();

})();
;(function () {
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

})();
;(function () {
// Status icons: locks, visibility, marks, alerts, toggles, feedback.
(function () {
  const f = (v) => +v.toFixed(2);
  // Closed polygon with every corner filleted by a true arc of radius r (no sharp tips). rs: one radius or one per vertex.
  const roundPoly = (pts, rs) => {
    const n = pts.length;
    const unit = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
    return pts.map((p, i) => {
      const r = Array.isArray(rs) ? rs[i] : rs, a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      const u1 = unit(p, a), u2 = unit(p, b);
      const t = r / Math.tan(Math.acos(u1[0] * u2[0] + u1[1] * u2[1]) / 2);
      const cross = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
      return `${i ? "L" : "M"}${f(p[0] + u1[0] * t)} ${f(p[1] + u1[1] * t)}A${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${f(p[0] + u2[0] * t)} ${f(p[1] + u2[1] * t)}`;
    }).join("") + "Z";
  };
  // Star-like ring of points alternating between radius R and r.
  const ring = (cx, cy, count, R, r, rot = -90) =>
    Array.from({ length: count * 2 }, (_, i) => {
      const a = ((rot + (i * 180) / count) * Math.PI) / 180, d = i % 2 ? r : R;
      return [cx + d * Math.cos(a), cy + d * Math.sin(a)];
    });

  // Lens with r=2 arcs at both corners, so the eye has no points.
  const EYE = "M4 10.27C6.6 8.77 8 5.75 12 5.75s5.4 3.02 8 4.52a2 2 0 0 1 0 3.46c-2.6 1.5-4 4.52-8 4.52s-5.4-3.02-8-4.52a2 2 0 0 1 0-3.46Z";
  const BELL = "M12 3.25c3.75 0 6 2.5 6.25 6.25.25 3 2 3.5 2 5.25 0 2.25-2.75 2.5-8.25 2.5s-8.25-.25-8.25-2.5c0-1.75 1.75-2.25 2-5.25C6 5.75 8.25 3.25 12 3.25Z";
  const BELL_CLAPPER = "M10 20.5q2 1.5 4 0";
  const SHIELD =
    "M12 3.25c1.75 0 3.75 1.25 6 1.75q2.25.5 2.25 3v3.25c0 4.25-3.25 7.5-6.5 9q-1.75 1-3.5 0c-3.25-1.5-6.5-4.75-6.5-9V8Q3.75 5.5 6 5c2.25-.5 4.25-1.75 6-1.75Z";
  const HAND =
    "M5.5 10.5H8.5L11.1 4.75a1.9 1.9 0 0 1 3.55 1.2L13.9 9.75h4.35a2.5 2.5 0 0 1 2.45 2.95l-1.15 5.85A3 3 0 0 1 16.6 21H5.5Z";
  // Rounded rect as a path (rect x/y attrs are reserved for motion params).
  const rr = Icons.roundRect;
  const flip = "rotate(180 12 12)";
  const slash = ["k", "path", { d: "M3.5 3.5l17 17", anim: "draw" }];
  const HEART =
    "M10.7 19.1C4.9 15.2 3 12.2 3 8.9 3 6.1 5.1 4 7.8 4c1.8 0 3.3 1 4.2 2.5C12.9 5 14.4 4 16.2 4 18.9 4 21 6.1 21 8.9c0 3.3-1.9 6.3-7.7 10.2Q12 20 10.7 19.1Z";
  const PIN = "rotate(45 12 12) translate(0 -1)";

  Icons.define("status", {
    lock: {
      // A locked shackle stays seated when the lock rattles.
      anim: "shake", x: 1.3,
      els: [
        ["l", "path", { d: "M8 10.5V7.5a4 4 0 0 1 8 0v3" }],
        ["s", "path", { d: rr(4.5, 10.5, 15, 10.5, 3.75) }],
        ["c", "path", { d: "M12 14.5v2.5" }],
      ],
    },
    unlock: {
      els: [
        ["l", "path", { d: "M8 10.5V7a4 4 0 0 1 7.75-1.4", anim: "tilt", deg: -30, origin: "8 10.5" }],
        ["s", "path", { d: rr(4.5, 10.5, 15, 10.5, 3.75) }],
        ["c", "path", { d: "M12 14.5v2.5" }],
      ],
    },
    eye: {
      els: [
        ["s", "path", { d: EYE }],
        // pupil glances left and springs back
        ["d", "circle", { cx: 12, cy: 12, r: 2.75, anim: "nudge", x: -2.5 }],
      ],
    },
    "eye-off": {
      els: [
        ["s", "path", { d: EYE }],
        ["k", "path", { d: "M3.5 3.5l17 17", anim: "draw", delay: 0.12 }],
        // pupil sits on top of the slash so the knockout doesn't erase it
        ["d", "circle", { cx: 12, cy: 12, r: 2.75, anim: "nudge", x: -2.5 }],
      ],
    },
    bookmark: {
      anim: "fold", origin: "6 12",
      els: [
        ["s", "path", { d: "M5.25 8.25q0-4.75 4.75-4.75h4q4.75 0 4.75 4.75v10c0 2.5-1.75 3.25-3.75 1.75-2.25-1.75-3.75-1.75-6 0-2 1.5-3.75.75-3.75-1.75Z" }],
        ["c", "path", { d: "M10 8.5h4", anim: "draw" }],
      ],
    },
    star: {
      els: [["s", "path", { d: roundPoly(ring(12, 12.4, 5, 11.25, 5.3), [2, 1, 2, 1, 2, 1, 2, 1, 2, 1]), anim: "twinkle", origin: "12 12.4" }]],
    },
    heart: {
      els: [["s", "path", { d: HEART, anim: "heartbeat", s: 1.16, origin: "12 12" }]],
    },
    pin: {
      // pushed in along the needle
      anim: "nudge",
      x: -2,
      y: 2,
      els: [
        ["s", "path", { d: "M9 3.5h6a1 1 0 0 1 .9 1.4L15 7v3.5l2.7 2.4a1.2 1.2 0 0 1-.8 2.1H7.1a1.2 1.2 0 0 1-.8-2.1L9 10.5V7l-.9-2.1A1 1 0 0 1 9 3.5Z", transform: PIN }],
        ["l", "path", { d: "M12 15v6", transform: PIN }],
      ],
    },
    flag: {
      els: [
        ["s", "path", { d: "M5 4c2.5-1.25 5-1.25 7 0s4.5 1.25 7 0v9c-2.5 1.25-5 1.25-7 0s-4.5-1.25-7 0Z", anim: "flutter", origin: "5 8.5" }],
        ["l", "path", { d: "M5 4v17" }],
      ],
    },
    bell: {
      anim: "swing", origin: "12 4", deg: -16,
      els: [
        ["s", "path", { d: BELL }],
        ["l", "path", { d: BELL_CLAPPER, anim: "swing", deg: 24, origin: "12 17", delay: 0.08 }],
      ],
    },
    "bell-off": {
      els: [
        ["s", "path", { d: BELL }],
        ["l", "path", { d: BELL_CLAPPER }],
        slash,
      ],
    },
    "info-circle": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M12 11v5.5", anim: "draw" }],
        ["d", "circle", { cx: 12, cy: 7.75, r: 1.25, anim: "typing", delay: .16 }],
      ],
    },
    "alert-triangle": {
      els: [
        ["s", "path", { d: roundPoly([[12, 0.75], [23, 20], [1, 20]], 2.5) }],
        ["c", "path", { d: "M12 9.25v3.5", anim: "typeset", origin: "12 12.75" }],
        ["d", "circle", { cx: 12, cy: 16.5, r: 1.25, anim: "typing", delay: .11 }],
      ],
    },
    "alert-circle": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M12 7.5v5", anim: "shake", x: 1.5 }],
        ["d", "circle", { cx: 12, cy: 16.25, r: 1.25, anim: "shake", x: 1.5, delay: 0.06 }],
      ],
    },
    "help-circle": {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M9.5 9.5a2.5 2.5 0 1 1 3.6 2.25c-.65.35-1.1.9-1.1 1.6v.4", anim: "draw" }],
        ["d", "circle", { cx: 12, cy: 16.75, r: 1.25, anim: "typing", delay: .25 }],
      ],
    },
    shield: {
      anim: "sheen",
      els: [["s", "path", { d: SHIELD }]],
    },
    "shield-check": {
      els: [
        ["s", "path", { d: SHIELD }],
        ["c", "path", { d: "M8.75 12.25l2.25 2.25 4.25-4.5", anim: "draw" }],
      ],
    },
    key: {
      // turned in the lock around the bow
      anim: "tilt",
      deg: 30,
      origin: "8.25 8.25",
      els: [
        ["s", "circle", { cx: 8.25, cy: 8.25, r: 5.25 }],
        ["d", "circle", { cx: 8.25, cy: 8.25, r: 1.6 }],
        ["l", "path", { d: "M11.96 11.96l6.79 6.79" }],
        ["l", "path", { d: "M18.75 18.75l2.12-2.12" }],
        ["l", "path", { d: "M15.25 15.25l2.12-2.12" }],
      ],
    },
    "toggle-on": {
      els: [
        ["s", "path", { d: rr(3, 6.5, 18, 11, 5.5) }],
        ["d", "circle", { cx: 15.25, cy: 12, r: 2.5, anim: "glide", x: -6.5 }],
      ],
    },
    "toggle-off": {
      els: [
        ["s", "path", { d: rr(3, 6.5, 18, 11, 5.5) }],
        ["d", "circle", { cx: 8.75, cy: 12, r: 2.5, anim: "glide", x: 6.5 }],
      ],
    },
    loader: {
      els: [["l", "path", { d: "M21 12a9 9 0 1 1-9-9", anim: "spin", deg: 360, origin: "12 12" }]],
    },
    "thumbs-up": {
      anim: "tilt",
      deg: -15,
      origin: "5 21",
      els: [
        ["s", "path", { d: HAND }],
        ["k", "path", { d: rr(3, 10.5, 4, 10.5, 1.75) }],
      ],
    },
    "thumbs-down": {
      anim: "tilt",
      deg: -15,
      origin: "19 3",
      els: [
        ["s", "path", { d: HAND, transform: flip }],
        ["k", "path", { d: rr(3, 10.5, 4, 10.5, 1.75), transform: flip }],
      ],
    },
    ban: {
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "path", { d: "M6.35 6.35l11.3 11.3", anim: "draw" }],
      ],
    },
    verified: {
      els: [
        ["s", "path", { d: roundPoly(ring(12, 12, 8, 10, 7.6, -90), [2, 1.5, 2, 1.5, 2, 1.5, 2, 1.5, 2, 1.5, 2, 1.5, 2, 1.5, 2, 1.5]), anim: "turn", deg: 45, origin: "12 12" }],
        ["c", "path", { d: "M8.75 12.25l2.25 2.25 4.25-4.5", anim: "draw", delay: 0.15 }],
      ],
    },
    fingerprint: {
      els: [
        ["l", "path", { d: "M3.5 15.5V12a8.5 8.5 0 0 1 15.4-5", anim: "draw" }],
        ["l", "path", { d: "M20.5 11v2.5c0 2.6-.6 5-1.75 7", anim: "draw", delay: 0.08 }],
        ["l", "path", { d: "M7.5 19V12a4.5 4.5 0 0 1 9 0v2c0 2.2-.6 4.3-1.75 6", anim: "draw", delay: 0.16 }],
        ["l", "path", { d: "M12 12v2.5c0 2-.6 4-1.75 5.75", anim: "draw", delay: 0.24 }],
      ],
    },
    "circle-dashed": {
      // 8 equal dashes (pathLength 24, dash 1 gap 2): one period = 45deg, so the loop is seamless
      els: [
        ["l", "circle", { cx: 12, cy: 12, r: 9, pathLength: 24, "stroke-dasharray": "1 2", "stroke-dashoffset": 0.5, anim: "spin", deg: 45, origin: "12 12" }],
      ],
    },
  });
})();

})();
;(function () {
// Tools: tools and everyday objects.
(function () {
  const f = (v) => +v.toFixed(2);
  // Rounded rect as a path (x/y attrs are reserved for motion params).
  const rr = Icons.roundRect;
  // Closed polygon with every corner filleted by an arc: pts = [[x, y, radius], ...] (concave corners too).
  // Fillets that don't fit an edge are scaled down to share it, so tips are always soft nubs.
  const soft = (pts) => {
    const n = pts.length;
    const c = pts.map(([x, y, r], i) => {
      const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - x, py - y), l2 = Math.hypot(nx - x, ny - y);
      const u1 = [(px - x) / l1, (py - y) / l1], u2 = [(nx - x) / l2, (ny - y) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      return { x, y, u1, u2, l2, tan: Math.tan(half), t: r / Math.tan(half), sweep: u1[0] * u2[1] - u1[1] * u2[0] < 0 ? 1 : 0 };
    });
    const k = c.map(() => 1);
    c.forEach((p, i) => {
      const q = c[(i + 1) % n], sc = Math.min(1, p.l2 / (p.t + q.t));
      k[i] = Math.min(k[i], sc); k[(i + 1) % n] = Math.min(k[(i + 1) % n], sc);
    });
    return c.map((p, i) => {
      const t = p.t * k[i], r = f(t * p.tan);
      const a = [p.x + p.u1[0] * t, p.y + p.u1[1] * t], b = [p.x + p.u2[0] * t, p.y + p.u2[1] * t];
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${r} ${r} 0 0 ${p.sweep} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Outline wrapping circles [cx, cy, r] in clockwise order, joined by tangent lines (tapered capsules).
  const hull = (C) => {
    const n = C.length, T = [];
    C.forEach(([ax, ay, sa], i) => {
      const [bx, by, sb] = C[(i + 1) % n], L = Math.hypot(bx - ax, by - ay);
      const th = -Math.acos((sa - sb) / L), ux = (bx - ax) / L, uy = (by - ay) / L;
      const nx = ux * Math.cos(th) - uy * Math.sin(th), ny = ux * Math.sin(th) + uy * Math.cos(th);
      T.push([[ax + sa * nx, ay + sa * ny], [bx + sb * nx, by + sb * ny]]);
    });
    return C.map(([cx, cy, r], i) => {
      const a = T[(i + n - 1) % n][1], b = T[i][0];
      let span = (Math.atan2(b[1] - cy, b[0] - cx) - Math.atan2(a[1] - cy, a[0] - cx)) * Math.sign(r);
      while (span < 0) span += 2 * Math.PI;
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${Math.abs(r)} ${Math.abs(r)} 0 ${span > Math.PI ? 1 : 0} ${r > 0 ? 1 : 0} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Where an upright-drawn point lands after `rotate(deg 12 12)` then a shift: used for motion origins.
  const at = (x, y, deg, dx = 0, dy = 0) => {
    const a = (deg * Math.PI) / 180, u = x - 12, v = y - 12;
    return `${f(12 + u * Math.cos(a) - v * Math.sin(a) + dx)} ${f(12 + u * Math.sin(a) + v * Math.cos(a) + dy)}`;
  };

  // Wrench, drawn upright (jaw up) then laid on the diagonal.
  const WRENCH = soft([
    [6.5, 4.5, 2.25], [10.25, 4.5, 1], [10.25, 8.75, 1.75], [13.75, 8.75, 1.75], [13.75, 4.5, 1], [17.5, 4.5, 2.25],
    [17.5, 9.5, 3], [14, 13.5, 1], [14, 22, 2], [10, 22, 2], [10, 13.5, 1], [6.5, 9.5, 3],
  ]);
  const W_T = "rotate(45 12 12)";
  // Hammer, drawn upright (head up) then laid on the diagonal: blunt face left, tapered claw right.
  const H_T = "translate(-1 1) rotate(45 12 12)";
  // Gavel: head across the up-left end of a diagonal handle; block below for it to strike.
  const G_T = "rotate(-45 12 12)";

  Icons.define("tools", {
    wrench: {
      // cranks round the nut held in its jaw
      els: [["s", "path", { d: WRENCH, transform: W_T, anim: "tilt", deg: -24, origin: at(12, 8, 45) }]],
    },
    hammer: {
      // claw hammer: swings from the grip end and strikes down
      els: [
        ["l", "path", { d: "M12 8v13", transform: H_T, anim: "tilt", deg: 22, origin: at(12, 21, 45, -1, 1) }],
        ["s", "path", { d: soft([[6.5, 3.5, 1.25], [13.5, 3.5, 1], [17.5, 5, 1], [17.5, 7, 1], [13.5, 8, 1], [6.5, 8, 1.25]]), transform: H_T, anim: "tilt", deg: 22, origin: at(12, 21, 45, -1, 1) }],
      ],
    },
    scissors: {
      // each blade turns with the ring across from it: snip-snip around the pivot
      els: [
        ["l", "path", { d: "M7.95 15.6 17.25 3.85", anim: "wiggle", deg: 12, origin: "12 10.5" }],
        ["s", "circle", { cx: 6.25, cy: 17.75, r: 2.75, anim: "wiggle", deg: 12, origin: "12 10.5" }],
        ["l", "path", { d: "M16.05 15.6 6.75 3.85", anim: "wiggle", deg: -12, origin: "12 10.5" }],
        ["s", "circle", { cx: 17.75, cy: 17.75, r: 2.75, anim: "wiggle", deg: -12, origin: "12 10.5" }],
      ],
    },
    ruler: {
      els: [
        ["s", "path", { d: rr(8.25, 2.25, 7.5, 19.5, 2.25), transform: "rotate(45 12 12)" }],
        ...[[5.75, 3], [10.25, 4], [14.75, 3]].map(([y, l], i) =>
          ["c", "path", { d: `M8.25 ${y}h${l}`, transform: "rotate(45 12 12)", anim: "draw", delay: i * 0.1 }]),
      ],
    },
    pipette: {
      anim: "tilt", deg: -16, origin: "4 20",
      els: [
        ["s", "path", { d: "M10.25 9.25 4.75 14.75Q4 15.5 4 17v1.25L3.25 20q-.5 1.25.75.75L5.75 20H7q1.5 0 2.25-.75L14.75 13.75Z" }],
        ["l", "path", { d: "M9 8l7 7" }],
        ["s", "path", { d: "M11 10l6-6a2.83 2.83 0 0 1 4 4l-6 6Z" }],
        ["c", "path", { d: "M10.25 9.25l4.5 4.5", weight: 0.85 }],
        ["c", "path", { d: "M7.5 16.5l2.25-2.25", weight: 0.72, anim: "trace" }],
      ],
    },
    "paint-bucket": {
      // tipped can pouring: it tips further round its lip, then the drop falls off the stream
      els: [
        ["s", "path", { d: rr(8, 9, 10, 10, 3), transform: "rotate(-30 13 14)", anim: "tilt", deg: -12, origin: "6.6 12" }],
        ["l", "path", { d: "M9 9a4 4 0 0 1 8 0", transform: "rotate(-30 13 14)", anim: "tilt", deg: -12, origin: "6.6 12" }],
        ["l", "path", { d: "M6.6 12C5.25 13 4.5 14.25 4.5 16" }],
        ["s", "path", { d: hull([[4.5, 17.5, 0.9], [4.5, 19.5, 1.5]]), anim: "enter", y: -3, delay: 0.3 }],
      ],
    },
    magnet: {
      anim: "shake",
      x: 1,
      els: [
        ["s", "path", { d: "M4 11a8 8 0 0 1 16 0v8.5a1 1 0 0 1-1 1h-2.5a1 1 0 0 1-1-1V11a3.5 3.5 0 0 0-7 0v8.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" }],
        ["c", "path", { d: "M4 16h4.5M15.5 16H20" }],
      ],
    },
    briefcase: {
      els: [
        ["s", "path", { d: rr(3, 7, 18, 13.5, 4.25) }],
        ["l", "path", { d: "M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7", anim: "hinge", origin: "12 7" }],
        ["d", "path", { d: rr(10.5, 11.75, 3, 3, 1.25), anim: "pop", s: 1.35, delay: 0.3 }],
      ],
    },
    calculator: {
      els: [
        ["s", "path", { d: rr(4.5, 2.5, 15, 19, 4.25) }],
        ["c", "path", { d: "M8.5 7h7", anim: "draw", delay: 0.45 }],
        ...[[8.5, 12.25, 0], [12, 12.25, 0.2], [15.5, 12.25, 0.1], [8.5, 16.75, 0.3], [12, 16.75, 0.05], [15.5, 16.75, 0.15]].map(([cx, cy, delay]) =>
          ["d", "circle", { cx, cy, r: 1.15, anim: "pop", s: 0.55, delay }]),
      ],
    },
    book: {
      // slides off the shelf: tips back on its bottom corner
      anim: "tilt",
      deg: -10,
      origin: "5 21.5",
      els: [
        ["s", "path", { d: "M5 19V5.5A3 3 0 0 1 8 2.5h10a1.5 1.5 0 0 1 1.5 1.5v17.5h-12A2.5 2.5 0 0 1 5 19Z" }],
        ["c", "path", { d: "M19.5 16.5H7.5a2.5 2.5 0 0 0-2.5 2.5" }],
        ["c", "path", { d: "M9.5 7h5.5", anim: "draw", delay: 0.2 }],
      ],
    },
    "book-open": {
      els: [
        ["s", "path", { d: soft([[12, 6.5, 1], [3, 4.5, 1.5], [3, 18, 1.5], [12, 20.5, 1.25]]), anim: "tilt", deg: 10, origin: "12 6.5", delay: 0.12 }],
        ["s", "path", { d: soft([[12, 6.5, 1], [12, 20.5, 1.25], [21, 18, 1.5], [21, 4.5, 1.5]]), anim: "tilt", deg: -10, origin: "12 6.5" }],
        ["c", "path", { d: "M12 7v13" }],
      ],
    },
    notebook: {
      els: [
        ["s", "path", { d: rr(6, 2.5, 13.5, 19, 3.75) }],
        ["l", "path", { d: "M3.5 7.5h4.5M3.5 12h4.5M3.5 16.5h4.5", anim: "wiggle", deg: 8, origin: "6 12" }],
        ["c", "path", { d: "M10.5 8h5", anim: "draw" }],
        ["c", "path", { d: "M10.5 12.5h5", anim: "draw", delay: 0.12 }],
      ],
    },
    newspaper: {
      els: [
        ["s", "path", { d: rr(3, 4, 18, 16, 4.25) }],
        ["c", "path", { d: "M7 8.25h10", anim: "draw" }],
        ["d", "path", { d: rr(6.25, 11.25, 5, 5, 1.25), anim: "grow", delay: 0.12 }],
        ["c", "path", { d: "M14.5 12.25h3", anim: "draw", delay: 0.2 }],
        ["c", "path", { d: "M14.5 15.75h3", anim: "draw", delay: 0.28 }],
      ],
    },
    library: {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 4.5, 17, 1.75), anim: "lift", y: -2, origin: "5.75 20.5" }],
        ["s", "path", { d: rr(10.5, 7.5, 4.5, 13, 1.75), anim: "lift", y: -2, origin: "12.75 20.5", delay: 0.1 }],
        ["k", "path", { d: rr(16.25, 6, 4.5, 14.5, 1.75), transform: "rotate(-14 20.75 20.5)", anim: "lift", y: -2, origin: "18.5 20.5", delay: 0.1 }],
      ],
    },
    "graduation-cap": {
      // tossed in the air; the tassel swings after
      anim: "lift", y: -2.5,
      els: [
        ["s", "path", { d: "M7.5 12v4c0 1.66 2 3 4.5 3s4.5-1.34 4.5-3v-4Z" }],
        ["k", "path", { d: soft([[3, 9, 2], [12, 4.5, 1.5], [21, 9, 2], [12, 13.5, 1.5]]) }],
        ["l", "path", { d: "M19.75 9.75v5.5", anim: "swing", deg: -16, origin: "19.75 9.75", delay: 0.18 }],
        ["s", "circle", { cx: 19.75, cy: 16.75, r: 1.25, anim: "swing", deg: -16, origin: "19.75 9.75", delay: 0.18 }],
      ],
    },
    glasses: {
      els: [
        ["s", "circle", { cx: 7, cy: 14.5, r: 3.75 }],
        ["s", "circle", { cx: 17, cy: 14.5, r: 3.75 }],
        ["l", "path", { d: "M10.5 13.25a2 2 0 0 1 3 0" }],
        ["l", "path", { d: "M3.25 14.5V10.5a3 3 0 0 1 2.25-2.9", anim: "tilt", deg: -12, origin: "3.25 14.5", delay: 0.2 }],
        ["l", "path", { d: "M20.75 14.5V10.5a3 3 0 0 0-2.25-2.9", anim: "tilt", deg: 12, origin: "20.75 14.5", delay: 0.2 }],
      ],
    },
    anchor: {
      anim: "swing",
      deg: 14,
      origin: "12 3",
      els: [
        ["l", "circle", { cx: 12, cy: 5, r: 2 }],
        ["l", "path", { d: "M12 7v14M8.5 10.5h7" }],
        ["l", "path", { d: "M4.5 13.5a7.5 7.5 0 0 0 15 0M3 15.25l1.5-1.75 1.75 1.5M21 15.25l-1.5-1.75-1.75 1.5" }],
      ],
    },
    "life-buoy": {
      anim: "turn",
      deg: 90,
      origin: "12 12",
      els: [
        ["s", "circle", { cx: 12, cy: 12, r: 9 }],
        ["c", "circle", { cx: 12, cy: 12, r: 4 }],
        ["c", "path", { d: "M14.83 9.17l3.53-3.53M9.17 9.17 5.64 5.64M9.17 14.83l-3.53 3.53M14.83 14.83l3.53 3.53" }],
      ],
    },
    flashlight: {
      els: [
        ["s", "path", { d: "M3.75 16.5 10 10.25V8.5q0-.75.75-1.5l1-1a1.5 1.5 0 0 1 2 0L18 10.25a1.5 1.5 0 0 1 0 2l-1 1q-.75.75-1.5.75h-1.75L7.5 20.25a2.65 2.65 0 0 1-3.75-3.75Z" }],
        ["c", "path", { d: "M10 10.25 13.75 14", weight: 0.82 }],
        ["d", "circle", { cx: 8.25, cy: 15.75, r: 1 }],
        ["l", "path", { d: "M16.25 3.25v-.5M20.75 7.75h.5", anim: "typing", delay: .14, weight: .78 }],
        ["l", "path", { d: "M18.5 5.5l2-2", weight: 0.84, anim: "enter", x: -2, y: 2, delay: 0.1 }],
      ],
    },
    toolbox: {
      els: [
        ["s", "path", { d: rr(3, 10.5, 18, 10, 3.75) }],
        ["k", "path", { d: "M3 13V10a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v3Z", anim: "lift", y: -2.5, origin: "12 13" }],
        ["l", "path", { d: "M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2", anim: "lift", y: -2.5, origin: "12 13" }],
        ["d", "path", { d: rr(10.5, 14.5, 3, 2.5, 1.25) }],
      ],
    },
    bed: {
      // side view: headboard post on the left, mattress, right leg; the pillow drops in and the mattress gives
      els: [
        ["l", "path", { d: "M3.5 5.5v15" }],
        ["s", "path", { d: "M3.5 12.5h15.5a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1-1.5 1.5H3.5Z", anim: "squash", origin: "12 16.5", delay: 0.28 }],
        ["l", "path", { d: "M20.5 16.5v4" }],
        ["s", "path", { d: "M7.5 7h3.5a1.5 1.5 0 0 1 1.5 1.5v.25a1.5 1.5 0 0 1-1.5 1.5H7.5A1.5 1.5 0 0 1 6 8.75V8.5A1.5 1.5 0 0 1 7.5 7Z", anim: "enter", y: -3 }],
      ],
    },
    sofa: {
      els: [
        ["s", "path", { d: rr(5, 4.5, 14, 9, 3.75), anim: "hinge", origin: "12 13.5", delay: 0.12 }],
        ["k", "path", { d: "M3 12a2 2 0 0 1 4 0v2.5h10V12a2 2 0 0 1 4 0v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z", anim: "squash", origin: "12 20" }],
        ["l", "path", { d: "M6 20v1.25M18 20v1.25" }],
      ],
    },
    "door-open": {
      els: [
        ["l", "path", { d: "M5 21V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v15M3 21h18" }],
        ["s", "path", { d: soft([[5, 6, 0.5], [13.5, 7.5, 1.25], [13.5, 19.5, 1.25], [5, 21, 0.5]]), anim: "fold", origin: "5 13.5" }],
        ["d", "circle", { cx: 10.75, cy: 13.5, r: 1, anim: "fold", origin: "5 13.5" }],
      ],
    },
    shirt: {
      anim: "swing",
      deg: 10,
      origin: "12 3.5",
      els: [
        ["s", "path", { d: soft([[8.75, 3.5, 1], [12, 5.75, 3], [15.25, 3.5, 1], [21, 7.5, 1.5], [19, 11.5, 1.25], [17, 10.5, 0.75], [17, 20.5, 2], [7, 20.5, 2], [7, 10.5, 0.75], [5, 11.5, 1.25], [3, 7.5, 1.5]]) }],
      ],
    },
    backpack: {
      anim: "swing",
      deg: 10,
      origin: "12 3",
      els: [
        ["s", "path", { d: rr(4.5, 6, 15, 15, 5.5) }],
        ["l", "path", { d: "M9.5 6V5.5a2.5 2.5 0 0 1 5 0V6" }],
        ["c", "path", { d: "M8 13.5h8v2.5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2Z", anim: "squash", origin: "12 13.5", delay: 0.15 }],
      ],
    },
    lamp: {
      els: [
        ["s", "path", { d: soft([[9, 3, 1.25], [15, 3, 1.25], [19, 11, 1.5], [5, 11, 1.5]]), anim: "squash", origin: "12 3" }],
        ["l", "path", { d: "M12 11v9.5M7.5 20.5h9" }],
        ["l", "path", { d: "M7.75 14.25 6.5 16.75", anim: "pulse", delay: 0.12 }],
        ["l", "path", { d: "M16.25 14.25l1.25 2.5", anim: "pulse", delay: 0.2 }],
      ],
    },
    scale: {
      els: [
        ["s", "circle", { cx: 12, cy: 4.25, r: 1.25 }],
        ["l", "path", { d: "M12 5.5v15M7.5 20.5h9" }],
        ...[[0, "l", "M5.75 7.5h12.5M5.75 7.5 3.25 13.5M5.75 7.5l2.5 6M18.25 7.5l-2.5 6M18.25 7.5l2.5 6"], [0, "s", "M3 13.5h5.5a2.75 2.75 0 0 1-5.5 0ZM15.5 13.5H21a2.75 2.75 0 0 1-5.5 0Z"]].map(([, k, d]) =>
          [k, "path", { d, anim: "wiggle", deg: 8, origin: "12 7.5" }]),
      ],
    },
    gavel: {
      els: [
        ["s", "path", { d: rr(4.5, 17.25, 9.5, 3.75, 1.875) }],
        ["l", "path", { d: "M12 9v12", transform: `translate(1.5 -1.5) ${G_T}`, anim: "tilt", deg: -14, origin: at(12, 21, -45, 1.5, -1.5) }],
        ["s", "path", { d: rr(6.75, 3.5, 10.5, 5.5, 2.25), transform: `translate(1.5 -1.5) ${G_T}`, anim: "tilt", deg: -14, origin: at(12, 21, -45, 1.5, -1.5) }],
      ],
    },
  });
})();

})();
;(function () {
// Travel: transport, places, food.
(function () {
  const f = (v) => +v.toFixed(2);
  // Rounded rect as a path (x/y attrs are reserved for motion params).
  const rr = Icons.roundRect;
  // Closed polygon with every corner filleted by an arc: pts = [[x, y, radius], ...].
  // Fillets that don't fit an edge are scaled down to share it, so tips are always soft nubs.
  const soft = (pts) => {
    const n = pts.length;
    const c = pts.map(([x, y, r], i) => {
      const [px, py] = pts[(i + n - 1) % n], [nx, ny] = pts[(i + 1) % n];
      const l1 = Math.hypot(px - x, py - y), l2 = Math.hypot(nx - x, ny - y);
      const u1 = [(px - x) / l1, (py - y) / l1], u2 = [(nx - x) / l2, (ny - y) / l2];
      const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
      return { x, y, u1, u2, l2, tan: Math.tan(half), t: r / Math.tan(half), sweep: u1[0] * u2[1] - u1[1] * u2[0] < 0 ? 1 : 0 };
    });
    const k = c.map(() => 1);
    c.forEach((p, i) => {
      const q = c[(i + 1) % n], sc = Math.min(1, p.l2 / (p.t + q.t));
      k[i] = Math.min(k[i], sc); k[(i + 1) % n] = Math.min(k[(i + 1) % n], sc);
    });
    return c.map((p, i) => {
      const t = p.t * k[i], r = f(t * p.tan);
      const a = [p.x + p.u1[0] * t, p.y + p.u1[1] * t], b = [p.x + p.u2[0] * t, p.y + p.u2[1] * t];
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${r} ${r} 0 0 ${p.sweep} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Outline wrapping circles [cx, cy, r] in clockwise order, joined by tangent lines.
  const hull = (C) => {
    const n = C.length, T = [];
    C.forEach(([ax, ay, sa], i) => {
      const [bx, by, sb] = C[(i + 1) % n], L = Math.hypot(bx - ax, by - ay);
      const th = -Math.acos((sa - sb) / L), ux = (bx - ax) / L, uy = (by - ay) / L;
      const nx = ux * Math.cos(th) - uy * Math.sin(th), ny = ux * Math.sin(th) + uy * Math.cos(th);
      T.push([[ax + sa * nx, ay + sa * ny], [bx + sb * nx, by + sb * ny]]);
    });
    return C.map(([cx, cy, r], i) => {
      const a = T[(i + n - 1) % n][1], b = T[i][0];
      let span = (Math.atan2(b[1] - cy, b[0] - cx) - Math.atan2(a[1] - cy, a[0] - cx)) * Math.sign(r);
      while (span < 0) span += 2 * Math.PI;
      return `${i ? "L" : "M"}${f(a[0])} ${f(a[1])}A${Math.abs(r)} ${Math.abs(r)} 0 ${span > Math.PI ? 1 : 0} ${r > 0 ? 1 : 0} ${f(b[0])} ${f(b[1])}`;
    }).join("") + "Z";
  };
  // Circle (cx, cy, R) with a round bite (bx, by, br) taken out; the two lips get fillets of radius fr.
  const bitten = (cx, cy, R, bx, by, br, fr) => {
    const d = Math.hypot(bx - cx, by - cy), ux = (bx - cx) / d, uy = (by - cy) / d;
    const r1 = R - fr, r2 = br + fr, a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(r1 * r1 - a * a);
    const lip = (s) => {
      const F = [cx + a * ux - s * h * uy, cy + a * uy + s * h * ux];
      const o = [cx + (R * (F[0] - cx)) / r1, cy + (R * (F[1] - cy)) / r1];
      const b = [bx + (br * (F[0] - bx)) / r2, by + (br * (F[1] - by)) / r2];
      return { o: o.map(f), b: b.map(f) };
    };
    const P = lip(1), M = lip(-1);
    return `M${P.o}A${R} ${R} 0 1 1 ${M.o}A${fr} ${fr} 0 0 1 ${M.b}A${br} ${br} 0 0 0 ${P.b}A${fr} ${fr} 0 0 1 ${P.o}Z`.replace(/,/g, " ");
  };
  // Union of a row of overlapping circles (left to right) above a flat base at y = yb: foam, clouds.
  const puffs = (C, yb) => {
    const meet = ([x1, y1, r1], [x2, y2, r2]) => {
      const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(r1 * r1 - a * a);
      return [x1 + a * ux + h * uy, y1 + a * uy - h * ux]; // the upper intersection
    };
    const [x0, y0, r0] = C[0], [xn, yn, rn] = C[C.length - 1];
    let d = `M${f(x0 - Math.sqrt(r0 * r0 - (yb - y0) ** 2))} ${yb}`;
    C.forEach(([, , r], i) => {
      const p = i < C.length - 1 ? meet(C[i], C[i + 1]) : [xn + Math.sqrt(rn * rn - (yb - yn) ** 2), yb];
      d += `A${r} ${r} 0 0 1 ${f(p[0])} ${f(p[1])}`;
    });
    return d + "Z";
  };
  // Croissant: a crescent of puffy segments around (12, 17). Each segment's outer edge bulges between notches,
  // the horn tips are half-round caps, the inner edge is one smooth arc.
  const pol = (a, r) => `${f(12 + r * Math.cos((a * Math.PI) / 180))} ${f(17 + r * Math.sin((a * Math.PI) / 180))}`;
  const CRO_A = [-195, -125, -55, 15], CRO_RO = [6, 9.5, 9.5, 6], CRO_RI = 4.5;
  const CROISSANT = (() => {
    const cap = (CRO_RO[0] - CRO_RI) / 2, n = CRO_A.length - 1;
    let d = `M${pol(CRO_A[0], CRO_RI)}A${cap} ${cap} 0 0 1 ${pol(CRO_A[0], CRO_RO[0])}`;
    for (let i = 0; i < n; i++) {
      const chord = 2 * Math.sin(((CRO_A[i + 1] - CRO_A[i]) * Math.PI) / 360) * (CRO_RO[i] + CRO_RO[i + 1]) / 2;
      d += `A${f(chord * 0.62)} ${f(chord * 0.62)} 0 0 1 ${pol(CRO_A[i + 1], CRO_RO[i + 1])}`;
    }
    return d + `A${cap} ${cap} 0 0 1 ${pol(CRO_A[n], CRO_RI)}A${CRO_RI} ${CRO_RI} 0 1 0 ${pol(CRO_A[0], CRO_RI)}Z`;
  })();
  const wheel = (cx) => ["k", "circle", { cx, cy: 18.75, r: 2 }];
  const ride = (delay) => ({ anim: "ride", origin: "12 16", delay });

  Icons.define("travel", {
    bus: {
      // side view, nose to the right: body rides on its springs while the wheels roll forward
      anim: "nudge",
      x: 2.5,
      els: [
        ["s", "path", { d: rr(3, 4.5, 18, 11.5, 3.75), ...ride(0.1) }],
        ["d", "path", { d: rr(5.75, 7.5, 3.25, 3.5, 1.25), ...ride(0.1) }],
        ["d", "path", { d: rr(10.75, 7.5, 3.25, 3.5, 1.25), ...ride(0.1) }],
        ["d", "path", { d: rr(15.75, 7.5, 2.5, 3.5, 1.25), ...ride(0.1) }],
        wheel(6.75),
        wheel(17.25),
      ],
    },
    bike: {
      anim: "nudge",
      x: 2,
      els: [
        ["l", "path", { d: "M6.5 16.5h5l4-6.5 2 6.5M11.5 16.5 9.25 9M7.5 9h3.5M15.5 10 14.75 7h2.25" }],
        ["l", "circle", { cx: 6.5, cy: 16.5, r: 3.5 }],
        ["l", "circle", { cx: 17.5, cy: 16.5, r: 3.5 }],
        ["l", "path", { d: "M6.5 13.5v6", anim: "turn", deg: 180, origin: "6.5 16.5" }],
        ["l", "path", { d: "M17.5 13.5v6", anim: "turn", deg: 180, origin: "17.5 16.5" }],
      ],
    },
    train: {
      // front view like `car`: the body rocks on its bogies, the rails stay put
      els: [
        ["s", "path", { d: rr(5, 3, 14, 14.5, 5.5), anim: "ride", origin: "12 17.5" }],
        ["d", "path", { d: rr(8, 6, 8, 4.5, 1.75), anim: "ride", origin: "12 17.5" }],
        ["d", "circle", { cx: 8.75, cy: 14, r: 1.25, anim: "ride", origin: "12 17.5" }],
        ["d", "circle", { cx: 15.25, cy: 14, r: 1.25, anim: "ride", origin: "12 17.5" }],
        ["l", "path", { d: "M8.75 17.5 7 20.75M15.25 17.5 17 20.75" }],
      ],
    },
    ship: {
      els: [
        ["s", "path", { d: rr(8, 4.5, 8, 7, 2.25), anim: "wiggle", deg: 8, origin: "12 16" }],
        ["k", "path", { d: soft([[3, 10.5, 1.25], [21, 10.5, 1.25], [18, 16, 2], [6, 16, 2]]), anim: "wiggle", deg: 8, origin: "12 16" }],
        ["d", "circle", { cx: 8.5, cy: 13, r: 1, anim: "wiggle", deg: 8, origin: "12 16" }],
        ["d", "circle", { cx: 12, cy: 13, r: 1, anim: "wiggle", deg: 8, origin: "12 16" }],
        ["d", "circle", { cx: 15.5, cy: 13, r: 1, anim: "wiggle", deg: 8, origin: "12 16" }],
        ["l", "path", { d: "M3 20q1.5-1.5 3 0t3 0 3 0 3 0 3 0 3 0", anim: "nudge", x: -1.5, delay: 0.1 }],
      ],
    },
    sailboat: {
      anim: "wiggle",
      deg: 8,
      origin: "12 20.5",
      els: [
        ["s", "path", { d: "M12.75 13V4.6a1.25 1.25 0 0 1 2.2-.8A16 16 0 0 1 20.4 11.6 1.25 1.25 0 0 1 19.2 13Z", anim: "squash", origin: "12.75 13", delay: 0.12 }],
        ["s", "path", { d: "M8.75 13V7.35a1.1 1.1 0 0 0-1.95-.7A13 13 0 0 0 3.85 11.7 1.1 1.1 0 0 0 4.9 13Z", anim: "squash", origin: "8.75 13", delay: 0.18 }],
        ["k", "path", { d: soft([[3, 16, 1.25], [21, 16, 1.25], [18, 20.5, 2], [6, 20.5, 2]]) }],
      ],
    },
    fuel: {
      els: [
        ["s", "path", { d: rr(4, 3.5, 10, 17, 3) }],
        ["c", "path", { d: rr(7, 6.5, 4, 3.5, 1.25), anim: "pulse", delay: 0.1 }],
        ["l", "path", { d: "M14 12.5a2 2 0 0 1 2 2V17a1.875 1.875 0 0 0 3.75 0V8.5" }],
        // the nozzle hangs on its hook and sways
        ["k", "path", { d: rr(18.5, 5, 2.5, 5, 1.25), anim: "swing", deg: 10, origin: "19.75 5" }],
      ],
    },
    parking: {
      els: [
        ["s", "path", { d: rr(3.5, 3.5, 17, 17, 5) }],
        // the P pulls into its bay and settles
        ["c", "path", { d: "M9.5 16.5v-9h3.25a2.75 2.75 0 0 1 0 5.5H9.5", anim: "enter", x: -3 }],
      ],
    },
    hotel: {
      els: [
        ["s", "path", { d: "M4.5 21V9.5a2 2 0 0 1 2-2h1.75a.75.75 0 0 0 .75-.75V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.75a.75.75 0 0 0 .75.75h1.75a2 2 0 0 1 2 2V21Z" }],
        ["l", "path", { d: "M3 21h18" }],
        // lights come on, room by room
        ["d", "path", { d: rr(7.5, 10.5, 2.5, 2.5, 0.75), anim: "grow" }],
        ["d", "path", { d: rr(14, 10.5, 2.5, 2.5, 0.75), anim: "grow", delay: 0.08 }],
        ["d", "path", { d: rr(7.5, 14.75, 2.5, 2.5, 0.75), anim: "grow", delay: 0.16 }],
        ["d", "path", { d: rr(14, 14.75, 2.5, 2.5, 0.75), anim: "grow", delay: 0.24 }],
        ["c", "path", { d: "M10.75 21v-2.5a1.25 1.25 0 0 1 2.5 0V21" }],
      ],
    },
    tent: {
      els: [
        ["s", "path", { d: soft([[12, 5, 2], [19.5, 19.5, 1], [4.5, 19.5, 1]]) }],
        ["l", "path", { d: "M3 19.5h18" }],
        // the door flap lifts open from the ridge
        ["d", "path", { d: soft([[12, 10, 1.5], [14.75, 19.5, 0.5], [9.25, 19.5, 0.5]]), anim: "tilt", deg: -18, origin: "12 10" }],
      ],
    },
    mountain: {
      els: [
        ["s", "circle", { cx: 18.75, cy: 5.25, r: 1.95, anim: "lift", y: -2.5 }],
        ["s", "path", { d: "M3 17 8.5 6.5c.85-1.6 3-1.6 3.85 0L15 11.75c.85-1.65 2.85-1.75 3.75 0L21 17c.6 1.4-.25 2.5-1.75 2.5H4.75C3.25 19.5 2.4 18.4 3 17Z" }],
        ["c", "path", { d: "M15 11.75 12.75 16", weight: 0.85, anim: "draw", delay: 0.08 }],
      ],
    },
    school: {
      els: [
        ["s", "path", { d: soft([[3.5, 20.5, 1.25], [3.5, 12, 1.25], [7.5, 12, 0.75], [12, 7.5, 1.75], [16.5, 12, 0.75], [20.5, 12, 1.25], [20.5, 20.5, 1.25]]) }],
        ["l", "path", { d: "M12 8V3" }],
        ["s", "path", { d: soft([[12, 3, 0.5], [16, 3, 1], [16, 6, 1], [12, 6, 0.5]]), anim: "flutter", origin: "12 4.5" }],
        ["d", "circle", { cx: 12, cy: 12.75, r: 1.25 }],
        ["d", "circle", { cx: 6.5, cy: 16, r: 1 }],
        ["d", "circle", { cx: 17.5, cy: 16, r: 1 }],
        ["c", "path", { d: "M10.25 20.5v-2.25a1.75 1.75 0 0 1 3.5 0v2.25", anim: "fold", origin: "10.25 18", delay: .1 }],
      ],
    },
    factory: {
      els: [
        ["s", "path", { d: soft([[3, 20.5, 1.25], [3, 6, 1], [6.5, 6, 1], [6.5, 12.5, 0.25], [11.25, 9, 1.25], [11.25, 12.5, 0.25], [16, 9, 1.25], [16, 12.5, 0.25], [21, 9, 1.25], [21, 20.5, 1.25]]) }],
        ["d", "path", { d: rr(8.75, 15.25, 2.75, 2.75, 0.75) }],
        ["d", "path", { d: rr(14.5, 15.25, 2.75, 2.75, 0.75) }],
        // smoke puffs rise out of the chimney
        ["s", "circle", { cx: 8.75, cy: 4.5, r: 0.5, anim: "enter", x: -1.5, y: 1.5 }],
        ["s", "circle", { cx: 11.5, cy: 3, r: 0.75, anim: "enter", x: -1.5, y: 1.5, delay: 0.12 }],
      ],
    },
    route: {
      els: [
        ["s", "circle", { cx: 5.5, cy: 18.5, r: 2 }],
        ["l", "path", { d: "M10.5 18.5h4a3.25 3.25 0 0 0 0-6.5h-5a3.25 3.25 0 0 1 0-6.5h4", anim: "draw" }],
        ["s", "circle", { cx: 18.5, cy: 5.5, r: 2, anim: "grow", delay: 0.35 }],
      ],
    },
    signpost: {
      els: [
        ["l", "path", { d: "M12 8v4.5M12 17v4" }],
        ["s", "path", { d: soft([[4.5, 3.5, 1.25], [16, 3.5, 1], [20.5, 5.75, 1.5], [16, 8, 1], [4.5, 8, 1.25]]), anim: "swing", deg: 10, origin: "12 5.75" }],
        ["s", "path", { d: soft([[19.5, 12.5, 1.25], [19.5, 17, 1.25], [8, 17, 1], [3.5, 14.75, 1.5], [8, 12.5, 1]]), anim: "swing", deg: 10, origin: "12 14.75", delay: 0.07 }],
      ],
    },
    luggage: {
      // tips back onto its wheel, ready to roll
      anim: "tilt",
      deg: -12,
      origin: "8.5 20.5",
      els: [
        ["s", "path", { d: rr(5, 6.5, 14, 12.5, 3.75) }],
        ["l", "path", { d: "M9.5 6.5V5a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v1.5" }],
        ["c", "path", { d: "M9 10v5.5M15 10v5.5" }],
        ["l", "path", { d: "M8.5 19v1.5M15.5 19v1.5" }],
      ],
    },
    "traffic-cone": {
      els: [
        ["s", "path", { d: soft([[10.5, 3, 1.5], [13.5, 3, 1.5], [17.25, 18, 1], [6.75, 18, 1]]), anim: "wiggle", deg: 10, origin: "12 18" }],
        ["c", "path", { d: "M8.95 9h6.1M7.78 13.5h8.44", anim: "wiggle", deg: 10, origin: "12 18" }],
        ["k", "path", { d: rr(3.5, 17.5, 17, 3, 1.5) }],
      ],
    },
    pizza: {
      anim: "tilt", deg: 9, origin: "4.5 7",
      els: [
        ["s", "path", { d: hull([[5, 6, 1.5], [19, 6, 1.5], [12, 19.5, 1.5]]) }],
        ["c", "path", { d: "M4.25 9.25h15.5" }],
        ["d", "circle", { cx: 10, cy: 12.25, r: 1.25, anim: "typing", delay: 0.0 }],
        ["d", "circle", { cx: 14, cy: 13, r: 1, anim: "typing", delay: 0.12 }],
        ["d", "circle", { cx: 12, cy: 16, r: 0.9, anim: "typing", delay: 0.24 }],
      ],
    },
    cake: {
      els: [
        ["s", "path", { d: hull([[12, 4, 0.75], [12, 6, 1.5]]), anim: "wiggle", deg: 14, origin: "12 7.5" }],
        ["l", "path", { d: "M12 10.5v2" }],
        ["s", "path", { d: rr(4, 12.5, 16, 8, 3) }],
        ["c", "path", { d: "M4 15.5q2 2 4 0q2 2 4 0q2 2 4 0q2 2 4 0", anim: "draw", delay: .1 }],
        ["l", "path", { d: "M3 20.5h18" }],
      ],
    },
    apple: {
      // hangs from its stem like it's still on the branch
      anim: "swing",
      deg: 10,
      origin: "13.25 4",
      els: [
        ["s", "path", { d: "M12 8.75C13.5 7.25 16 6.75 17.75 7.75 20 9 20.5 12 19.75 14.75 19 17.75 16.75 20.75 14.5 20.75 13.5 20.75 13 20.25 12 20.25 11 20.25 10.5 20.75 9.5 20.75 7.25 20.75 5 17.75 4.25 14.75 3.5 12 4 9 6.25 7.75 8 6.75 10.5 7.25 12 8.75Z" }],
        ["l", "path", { d: "M12 8.75C12 7 12.25 5.5 13.25 4" }],
        ["k", "path", { d: soft([[14, 5.5, 1.25], [16.75, 5.25, 3], [19.5, 3, 1.25], [16.5, 3.25, 3]]) }],
      ],
    },
    utensils: {
      els: [
        ["l", "path", { d: "M4 3v4a3 3 0 0 0 6 0V3M7 3v18", anim: "wiggle", deg: 8, origin: "7 21" }],
        ["s", "path", { d: "M16 13.5V4.5a1.5 1.5 0 0 1 2.3-1.27C19.6 4.1 20 6.5 20 9.5v3a1 1 0 0 1-1 1Z", anim: "wiggle", deg: 8, origin: "16 21", delay: 0.08 }],
        ["l", "path", { d: "M16 13.5V21", anim: "wiggle", deg: 8, origin: "16 21", delay: 0.08 }],
      ],
    },
    wine: {
      // cheers: the glass tips, the wine stays level
      anim: "tilt",
      deg: 15,
      origin: "12 20.5",
      els: [
        ["s", "path", { d: "M7.5 3h9a1 1 0 0 1 1 1v3.5a5.5 5.5 0 0 1-11 0V4a1 1 0 0 1 1-1Z" }],
        ["c", "path", { d: "M9.5 8.5h5", anim: "tilt", deg: -15, origin: "12 8.5" }],
        ["l", "path", { d: "M12 13v7.5M8 20.5h8" }],
      ],
    },
    beer: {
      els: [
        ["s", "path", { d: rr(4.5, 9.5, 11, 11.5, 3) }],
        ["l", "path", { d: "M15.5 13h1.5a2.5 2.5 0 0 1 2.5 2.5v1a2.5 2.5 0 0 1-2.5 2.5h-1.5" }],
        ["c", "path", { d: "M8.25 14.5v3.5M11.75 14.5v3.5" }],
        ["k", "path", { d: puffs([[6.75, 8.5, 2.5], [10.5, 6.75, 3], [14.25, 8.5, 2.5]], 10.5), anim: "squash", origin: "10.5 10.5" }],
      ],
    },
    "ice-cream": {
      els: [
        ["s", "path", { d: soft([[7, 13.5, 1], [17, 13.5, 1], [12, 22.75, 1.5]]) }],
        ["c", "path", { d: "M9.5 16.25h5" }],
        ["k", "path", { d: "M7.1 9A5 5 0 1 1 16.9 9a1.63 1.63 0 0 1-3.27 0 1.63 1.63 0 0 1-3.26 0A1.63 1.63 0 0 1 7.1 9Z", anim: "wiggle", deg: 10, origin: "12 10.5" }],
      ],
    },
    cookie: {
      els: [
        ["s", "path", { d: bitten(12, 12, 9, 19.5, 4.5, 4.25, 1.25), anim: "wiggle", deg: 8, origin: "12 12" }],
        ...[[8, 9.5, 1.25], [12.5, 12.5, 1.1], [8.5, 15.5, 1.1], [15, 16.5, 1.25]].map(([cx, cy, r]) =>
          ["d", "circle", { cx, cy, r, anim: "wiggle", deg: 8, origin: "12 12" }]),
        ["s", "circle", { cx: 19.5, cy: 4.5, r: 0.5, anim: "enter", y: -2, delay: 0.15 }],
      ],
    },
    croissant: {
      els: [
        ["s", "path", { d: CROISSANT }],
        ["c", "path", { d: `M${pol(CRO_A[1], CRO_RI)}A9 9 0 0 0 ${pol(CRO_A[1], CRO_RO[1])}M${pol(CRO_A[2], CRO_RI)}A9 9 0 0 1 ${pol(CRO_A[2], CRO_RO[2])}`, anim: "trace" }],
      ],
    },
    carrot: {
      els: [
        ["l", "path", { d: "M17.9 6.1 17.5 2.75", anim: "wiggle", deg: 15, origin: "17.9 6.1" }],
        ["l", "path", { d: "M17.9 6.1 20.75 3.25", anim: "wiggle", deg: 15, origin: "17.9 6.1", delay: 0.06 }],
        ["l", "path", { d: "M17.9 6.1 21.25 6.5", anim: "wiggle", deg: 15, origin: "17.9 6.1", delay: 0.12 }],
        ["k", "path", { d: hull([[15.75, 8.25, 3.75], [5.25, 18.75, 1.5]]) }],
        ["c", "path", { d: "M14.33 13.91 12.9 12.48M7.7 12.92 8.76 13.98", anim: "draw", delay: .12 }],
      ],
    },
    soup: {
      els: [
        ["s", "path", { d: "M4.06 11.5H19.94A1 1 0 0 1 20.93 12.63A9 9 0 0 1 3.07 12.63A1 1 0 0 1 4.06 11.5Z" }],
        ["l", "path", { d: "M8 7.75q-1.25-1 0-2.125t0-2.125", anim: "enter", y: 1.25 }],
        ["l", "path", { d: "M12 7.75q-1.25-1 0-2.125t0-2.125", anim: "enter", y: 1.25, delay: 0.1 }],
        ["l", "path", { d: "M16 7.75q-1.25-1 0-2.125t0-2.125", anim: "enter", y: 1.25, delay: 0.2 }],
      ],
    },
    "cup-soda": {
      els: [
        ["l", "path", { d: "M13 8 14.5 3h3", anim: "wiggle", deg: 12, origin: "13 7", delay: 0.1 }],
        ["s", "path", { d: soft([[6, 8, 1], [18, 8, 1], [16.5, 20.5, 1.75], [7.5, 20.5, 1.75]]) }],
        ["k", "path", { d: rr(4.5, 6, 15, 3.5, 1.75) }],
        // fizz rises
        ["d", "circle", { cx: 10.25, cy: 16.75, r: 1, anim: "enter", y: 1.5 }],
        ["d", "circle", { cx: 13.75, cy: 14, r: 1, anim: "enter", y: 1.5, delay: 0.12 }],
      ],
    },
  });
})();

})();