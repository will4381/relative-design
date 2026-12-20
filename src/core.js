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
