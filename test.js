// node test.js (after a build). Checks every icon renders cleanly through the public API and every export resolves.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { toSvg, css } from "./dist/index.js";
import { icons, names } from "./dist/all.js";
import * as named from "./dist/icons/index.js";

assert.ok(names.length >= 770, `expected at least 770 icons, got ${names.length}`);
assert.match(css, /prefers-reduced-motion:reduce/);
assert.match(css, /\.ic-trigger:is\(:hover,:focus-visible\) \.ic\.ic-hover/);
// Keep the Round studies and their gestures consistent across both variants.
for (const [name, motion] of Object.entries({
  home: "fold", camera: "blink", bell: "swing", chat: "draw", bookmark: "fold", user: "nod",
})) {
  for (const variant of ["line", "fill"]) {
    assert.ok(icons[name][variant].includes(`ic-a-${motion}`), `${name}/${variant} gesture`);
  }
}
assert.match(icons["key-fn"].line, /stroke-width:calc\(var\(--ic-stroke,2\.45px\) \* 0\.63\)/);
assert.match(icons.backspace.line, /ic-a-press/);
assert.match(icons["key-return"].line, /ic-a-glide/);
assert.match(icons["coin-yen"].fill, /ic-a-toss/);
assert.match(icons["flag-ca"].line, /ic-a-flutter/);
assert.match(icons["audio-waveform"].line, /ic-a-meter/);
assert.match(icons.pencil.line, /ic-a-write/);
assert.ok(names.filter(n => icons[n].category === "editing").length >= 32);
for (const [name, motion] of Object.entries({
  "track-plus": "enter", "timeline-marker": "lift", "ripple-delete": "glide", "loop-playback": "turn",
  "flip-horizontal": "fold", "flip-vertical": "hinge", "speed-ramp": "glide", crossfade: "draw",
})) {
  assert.equal(icons[name].category, "editing");
  for (const variant of ["line", "fill"]) assert.ok(icons[name][variant].includes(`ic-a-${motion}`), name);
}
assert.match(icons.clapperboard.fill, /ic-a-tilt/);
assert.match(icons["user-camera"].line, /ic-a-blink/);
assert.match(icons.truck.fill, /ic-a-ride/);
assert.match(icons.openai.line, /ic-a-turn/);
assert.match(icons["trim-start"].line, /--ic-x:3px/);
assert.match(icons["trim-end"].line, /--ic-x:-3px/);
assert.ok(names.filter(n => icons[n].category === "flags").length >= 66);
assert.ok(css.includes("@keyframes ic-nudge"), "animation css missing");

const ids = new Set();
for (const name of names) {
  for (const variant of ["line", "fill"]) {
    const s = toSvg(icons[name], { variant, size: 20, stroke: 1.5, title: `${name} <icon>` });
    assert.ok(!/__ID__|NaN|undefined/.test(s), `${name}/${variant} has a bad token`);
    assert.ok(s.includes("--ic-stroke:1.5px") && s.includes("&lt;icon&gt;"), `${name}/${variant} options not applied`);
    assert.doesNotMatch(s, / weight="|--ic-stroke, ?2px/, `${name} leaked authoring data or a stale pen width`);
    if (icons[name].category !== "flags") {
      const isMark = ["brands", "companies", "social"].includes(icons[name].category);
      const pen = isMark ? "calc(var(--ic-stroke,2.45px) * 0.82)" : "var(--ic-stroke,2.45px)";
      assert.ok(s.includes(`stroke-width:${pen}`), `${name}/${variant} default weight`);
    }
    const id = s.match(/mask id="([^"]+)"/)[1];
    assert.ok(!ids.has(id), `duplicate mask id ${id}`);
    ids.add(id);
    assert.ok(s.includes(`mask="url(#${id})"`), `${name}: broken mask reference`);
    assert.match(s, /--ic-time:[1-9]\d+ms/, name);
    assert.doesNotMatch(s, /ic-a-bounce/, name);
    const motions = [...s.matchAll(/ic-a-([a-z]+)/g)];
    assert.ok(motions.length, `${name}: missing motion`);
    for (const [, motion] of motions) assert.ok(css.includes(`@keyframes ic-${motion}{`), motion);
    if (icons[name].category === "flags") {
      assert.equal(icons[name].line, icons[name].fill, name);
      assert.match(s, /<rect [^>]*rx="3.25" fill="#fff"/, name);
      assert.doesNotMatch(s, /currentColor/, name);
    }
  }
}
assert.equal(Object.keys(named).length, names.length, "named icon exports out of sync");

const pkg = JSON.parse(readFileSync("./package.json", "utf8"));
for (const [key, target] of Object.entries(pkg.exports)) {
  const files = typeof target === "string" ? [target] : Object.values(target);
  for (const f of files) if (!f.includes("*")) assert.ok(existsSync(f), `export ${key} → missing ${f}`);
}
const bundle = readFileSync("./fonts/fonts.css", "utf8");
for (const css of readdirSync("./fonts").filter(f => f.endsWith(".css"))) {
  if (css !== "fonts.css") assert.ok(bundle.includes(`"./${css}"`), `missing font import ${css}`);
  const src = readFileSync(`./fonts/${css}`, "utf8");
  for (const [, f] of src.matchAll(/(?:url\(|@import )"\.\/([^"]+)"/g)) assert.ok(existsSync(`./fonts/${f}`), `${css} → missing ${f}`);
}

for (const folder of ["allo", "inter", "newsreader", "ibmplexmono", "relative-grotesque", "relative-serif", "relative-mono"]) {
  assert.match(readFileSync(`./fonts/${folder}/OFL.txt`, "utf8"), /SIL Open Font License/i);
  for (const file of readdirSync(`./fonts/${folder}`).filter(f => f.endsWith(".woff2"))) {
    const path = `./fonts/${folder}/${file}`;
    assert.equal(readFileSync(path).toString("ascii", 0, 4), "wOF2", path);
    assert.ok(existsSync(path.replace(".woff2", ".ttf")), path);
  }
}

console.log(`ok: ${names.length} icons × 2 variants, ${Object.keys(pkg.exports).length} exports, fonts resolved`);
