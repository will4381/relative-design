// node tools/readme.cjs
// Draws the README showcase cards into .github/readme/. Text is converted to outlines with FontTools,
// so the cards render in the real typefaces wherever the image is shown.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
const out = path.join(root, ".github/readme");
fs.mkdirSync(out, { recursive: true });

vm.runInThisContext(fs.readFileSync(path.join(root, "src/core.js"), "utf8"));
for (const f of fs.readdirSync(path.join(root, "src/icons")).filter((f) => !f.startsWith("_")))
  vm.runInThisContext(`;(function () {\n${fs.readFileSync(path.join(root, "src/icons", f), "utf8")}\n})();`, { filename: f });
const byCat = {};
for (const [n, i] of Object.entries(Icons.ICONS)) (byCat[i.category] ??= []).push(n);

const C = { paper: "#f4efe7", ink: "#1c1917", muted: "#8a8178", rule: "#e3dace", blue: "#2f6ee5" };
const W = 880;

// ---- type: every run is shaped once by the Python helper below ----
const F = {
  round: ["allo/AlloVariable.ttf", { ROND: 72 }, ["ss03", "ss04", "ss05"]],
  grotesque: ["relative-grotesque/RelativeGrotesque-Variable.ttf"],
  grotesqueItalic: ["relative-grotesque/RelativeGrotesque-Italic-Variable.ttf"],
  serif: ["relative-serif/RelativeSerif-Regular.ttf"],
  mono: ["relative-mono/RelativeMono-Variable.ttf"],
  newsreader: ["newsreader/Newsreader-Variable.ttf"],
  newsreaderItalic: ["newsreader/Newsreader-Italic-Variable.ttf"],
  inter: ["inter/Inter-Variable.ttf"],
  plex: ["ibmplexmono/IBMPlexMono-Regular.ttf"],
  plexMedium: ["ibmplexmono/IBMPlexMono-Medium.ttf"],
};
const runs = [], seen = new Map();
let shaped = null;
// text(font, size, string, { wght, opsz, track, x, y, anchor, fill }) → a run, drawn by place() once shaped
function text(font, size, str, o = {}) {
  const [file, loc = {}, feat = []] = F[font];
  const axes = { ...loc, ...(o.wght && { wght: o.wght }), ...(o.opsz && { opsz: o.opsz }) };
  const run = { file: path.join(root, "fonts", file), loc: axes, feat, size, text: str, track: o.track || 0 };
  const key = JSON.stringify(run);
  if (!seen.has(key)) seen.set(key, runs.push(run) - 1);
  return { i: seen.get(key), ...o };
}
function place(t) {
  if (!shaped) return "";
  const { d, width } = shaped[t.i];
  const x = (t.x || 0) - (t.anchor === "end" ? width : t.anchor === "middle" ? width / 2 : 0);
  return `<path transform="translate(${+x.toFixed(1)} ${t.y || 0})" fill="${t.fill || C.ink}" d="${d}"/>`;
}

const py = String.raw`
import sys, json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib.instancer import instantiateVariableFont

fonts = {}
def load(file, loc):
    key = (file, json.dumps(loc, sort_keys=True))
    if key not in fonts:
        f = TTFont(file)
        if 'fvar' in f:
            f = instantiateVariableFont(f, {a.axisTag: loc.get(a.axisTag, a.defaultValue) for a in f['fvar'].axes})
        fonts[key] = f
    return fonts[key]

def lookups(table, tags):
    if table not in f: return []
    t = f[table].table
    idx = sorted({i for r in t.FeatureList.FeatureRecord if r.FeatureTag in tags for i in r.Feature.LookupListIndex})
    subs = []
    for i in idx:
        for st in t.LookupList.Lookup[i].SubTable:
            subs.append(st.ExtSubTable if hasattr(st, 'ExtSubTable') else st)
    return subs

def kern(subs, a, b):
    for st in subs:
        if getattr(st, 'Format', 0) == 1 and a in st.Coverage.glyphs:
            for r in st.PairSet[st.Coverage.glyphs.index(a)].PairValueRecord:
                if r.SecondGlyph == b: return getattr(r.Value1, 'XAdvance', 0) or 0
        elif getattr(st, 'Format', 0) == 2 and a in st.Coverage.glyphs:
            c1, c2 = st.ClassDef1.classDefs.get(a, 0), st.ClassDef2.classDefs.get(b, 0)
            v = st.Class1Record[c1].Class2Record[c2].Value1
            if v and getattr(v, 'XAdvance', 0): return v.XAdvance
    return 0

out = []
for run in json.load(sys.stdin):
    f = load(run['file'], run['loc'])
    cmap, gs = f.getBestCmap(), f.getGlyphSet()
    s = run['size'] / f['head'].unitsPerEm
    glyphs = [cmap.get(ord(ch), '.notdef') for ch in run['text']]
    for st in lookups('GSUB', run['feat']):
        m = getattr(st, 'mapping', None)
        if m: glyphs = [m.get(g, g) for g in glyphs]
    pairs = [st for st in lookups('GPOS', ['kern']) if hasattr(st, 'Coverage')]
    pen = SVGPathPen(gs, ntos=lambda v: ('%.1f' % v).rstrip('0').rstrip('.'))
    x = 0
    for i, g in enumerate(glyphs):
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, 0)))
        x += gs[g].width * s + run['track']
        if i + 1 < len(glyphs): x += kern(pairs, g, glyphs[i + 1]) * s
    out.append({'d': pen.getCommands(), 'width': x - run['track']})
json.dump(out, sys.stdout)
`;

// ---- icons ----
const ink = (s) => s.replaceAll("currentColor", C.ink);
let animated = false;
function icon(name, x, y, size, o = {}) {
  const svg = Icons.svg(name, { size, trigger: "none", ...o, css: false });
  if (o.trigger && o.trigger !== "none") animated = true;
  return ink(svg).replace("<svg ", `<svg x="${x}" y="${y}" `);
}
function grid(names, { cols, cell, size, x0 = 0, y0 = 0, rowH = cell, ...o }) {
  return names.map((n, i) => icon(n, x0 + (i % cols) * cell + (cell - size) / 2, y0 + Math.floor(i / cols) * rowH + (cell - size) / 2, size, o)).join("");
}
function card(h, body) {
  const style = animated ? `<style>${Icons.css()}</style>` : "";
  animated = false;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" fill="none">${style}` +
    `<rect width="${W}" height="${h}" rx="28" fill="${C.paper}"/>${body}</svg>\n`;
}
const label = (str, x, y, o = {}) => text("mono", o.size || 11, str.toUpperCase(), { wght: 500, track: 1.1, x, y, fill: C.muted, ...o });
const rule = (y, x1 = 40, x2 = W - 40) => `<path d="M${x1} ${y}H${x2}" stroke="${C.rule}"/>`;

const cards = {};

// hero: two looping rows, line over fill
const heroNames = ["bell", "send", "heart", "search", "settings", "rocket", "sparkle", "zap", "trash", "mail", "lock", "download", "camera", "gift",
  "star", "thumbs-up", "flame", "music-note", "magic-wand", "trophy", "refresh", "cloud-upload", "chat-dots", "sun", "wifi", "eye", "coin-euro", "key-enter"];
cards.hero = () => card(232,
  grid(heroNames.slice(0, 14), { cols: 14, cell: 57, size: 30, x0: 41, y0: 40, trigger: "loop" }) +
  grid(heroNames.slice(14), { cols: 14, cell: 57, size: 30, x0: 41, y0: 135, variant: "fill", trigger: "loop" }) +
  rule(116));

// a cross-section of every monochrome category
const sample = ["interface", "arrows", "actions", "status", "communication", "media", "files", "dev", "editor", "layout", "commerce", "currency",
  "devices", "fun", "nature", "health", "tools", "travel", "security", "keys"].flatMap((c) => byCat[c].slice(0, 6));
cards.icons = () => card(36 + 8 * 58 + 22, grid(sample.slice(0, 120), { cols: 15, cell: 53, size: 26, x0: 42.5, y0: 36, rowH: 58 }));

// variants: same drawings at three pens plus fill
const varNames = ["bell", "chat", "folder", "camera", "heart", "settings", "cloud", "lock", "map-pin", "rocket", "user", "home"];
const rows = [["Line · 1.5", { stroke: 1.5 }], ["Line · 2.45", {}], ["Line · 3", { stroke: 3 }], ["Fill", { variant: "fill" }]];
cards.variants = () => card(40 + rows.length * 64,
  rows.map(([name, o], r) => {
    const y = 40 + r * 64;
    return place(label(name, 40, y + 28)) + grid(varNames, { cols: 12, cell: 56, size: 28, x0: 176, y0: y, ...o }) + (r ? rule(y - 4) : "");
  }).join(""));

const logos = [...byCat.companies, ...byCat.social, ...byCat.brands];
cards.logos = () => card(40 + 6 * 58 + 18, grid(logos, { cols: 14, cell: 57, size: 28, x0: 41, y0: 36, rowH: 58 }));

cards.flags = () => card(40 + 6 * 64 + 16, grid(byCat.flags, { cols: 11, cell: 72, size: 34, x0: 44, y0: 36, rowH: 64 }));

cards.editing = () => card(40 + 4 * 104 + 8,
  byCat.editing.map((n, i) => {
    const x = 40 + (i % 8) * 100, y = 36 + Math.floor(i / 8) * 104;
    return icon(n, x + 34, y + 12, 32, { trigger: "loop" }) + place(label(n.replaceAll("-", " "), x + 50, y + 76, { anchor: "middle", size: 9.5, track: 0.5 }));
  }).join(""));

// type specimens
const families = [
  ["Relative Round", "Allo · 100–900 · ROND 0–100", text("round", 52, "Softly rounded, clearly read.", { wght: 680, opsz: 32, track: -1.3 })],
  ["Relative Grotesque", "Variable 100–900 · italic", text("grotesque", 44, "Quiet interfaces & honest labels", { wght: 470, track: -0.6 })],
  ["Relative Serif", "300 · 400 · 500 · 600 · 700", text("serif", 46, "Considered words for long reads.", { track: -0.3 })],
  ["Relative Mono", "Variable 100–800 · italic", text("mono", 34, "<Bell variant=\"fill\" /> // 0O1lI", { wght: 460, track: -0.3 })],
  ["Newsreader", "200–800 · italic", text("newsreaderItalic", 48, "An editorial voice, in italic.", { wght: 420, opsz: 48, track: -0.4 })],
  ["Inter", "Variable 100–900 · italic", text("inter", 42, "Interfaces at every size 0123", { wght: 560, opsz: 32, track: -0.9 })],
  ["IBM Plex Mono", "400 · 500 · italic", text("plex", 32, "npm install @relative/design", { track: -0.2 })],
];
cards.type = () => card(24 + families.length * 116 + 16,
  families.map(([name, meta, sample], i) => {
    const y = 24 + i * 116;
    return (i ? rule(y) : "") + place(label(name, 40, y + 34, { fill: C.blue })) + place(label(meta, W - 40, y + 34, { anchor: "end" })) +
      place({ ...sample, x: 38, y: y + 90 });
  }).join(""));

// Build once to collect the text runs, shape them all in one Python call, then build for real.
for (const k in cards) cards[k]();
shaped = JSON.parse(execFileSync("python3", ["-I", "-c", py], { input: JSON.stringify(runs), maxBuffer: 1 << 28 }));
for (const [k, build] of Object.entries(cards)) {
  fs.writeFileSync(path.join(out, `${k}.svg`), build());
  console.log(`${k}.svg`);
}
