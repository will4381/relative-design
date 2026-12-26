<div align="center">

<img src=".github/readme/relative-mark.svg" width="84" alt="Relative Companies">

<h1>Relative Design</h1>

<p><b>770 animated icons</b> &nbsp;·&nbsp; <b>seven type families</b> &nbsp;·&nbsp; <b>zero runtime dependencies</b></p>

<p>The Relative Companies design system: rounded line and fill icons with motion built in,<br>and the typefaces made to sit beside them.</p>

<img src=".github/readme/hero.svg" width="100%" alt="Two rows of animated Relative icons, line above and fill below">

<p>
<a href="#install">Install</a> &nbsp;·&nbsp;
<a href="#icons">Icons</a> &nbsp;·&nbsp;
<a href="#logos">Logos</a> &nbsp;·&nbsp;
<a href="#flags">Flags</a> &nbsp;·&nbsp;
<a href="#editing-controls">Editing</a> &nbsp;·&nbsp;
<a href="#type">Type</a> &nbsp;·&nbsp;
<a href="#icons-in-react">React</a> &nbsp;·&nbsp;
<a href="#fonts">Fonts</a> &nbsp;·&nbsp;
<a href="#swift">Swift</a>
</p>

</div>

<br>

## Install

```bash
npm install github:will4381/relative-design      # or pnpm / bun / yarn add github:will4381/relative-design
```

Open `preview.html` or `dist/gallery.html` to browse by category, country or name. Select an icon to play it,
compare variants and copy SVG or JSX. The Type tab has editable examples and CSS for Relative Round, Grotesque,
Serif and Mono.

<br>

## Icons

The 704 monochrome icons use the rounded contours of Relative Round in both line and fill, across 24 categories.
The default pen is 2.45 units on a 24-unit grid.

<img src=".github/readme/icons.svg" width="100%" alt="A grid of 120 Relative icons sampled from every category">

### Line and fill, at any weight

Every drawing ships in both variants and holds its shape from a hairline 1.5 to a heavy 3. Small details such as
key legends use a lighter pen, so they stay crisp at every weight.

<img src=".github/readme/variants.svg" width="100%" alt="Twelve icons drawn at stroke 1.5, 2.45 and 3, then filled">

<br>

## Logos

84 brand marks across **Companies**, **Social** and **Brands**. They draw with 82% of the selected pen width to keep their
interior spaces open. Search **brand** in the gallery to browse them all.

<img src=".github/readme/logos.svg" width="100%" alt="84 company, social and developer brand marks">

<br>

## Flags

66 flags keep their colors in both variants. They are compact UI drawings with simplified emblems, named by
lowercase region code: `flag-us`, `flag-gb`, `flag-jp`, `flag-eu`. Color and stroke overrides leave their artwork intact.

<img src=".github/readme/flags.svg" width="100%" alt="66 full-color country flags">

<br>

## Editing controls

32 video and audio controls, including clip trims, timeline markers, ripple delete, playback loops, flips, speed
ramps and audio crossfades. Choose **Editing** in the gallery.

<img src=".github/readme/editing.svg" width="100%" alt="32 labelled video and audio editing icons">

<br>

## Type

Four Relative families and three companions, all shipped locally with their OFL licenses.

<img src=".github/readme/type.svg" width="100%" alt="Specimens of Relative Round, Grotesque, Serif, Mono, Newsreader, Inter and IBM Plex Mono">

<br>

## Icons in React

```tsx
import { Bell, ArrowRight, Send, KeyBack, Backspace, CoinEuro, FlagCa } from "@relative/design/react";

<Bell />
<KeyBack title="Back" />
<Backspace title="Backspace" />
<CoinEuro />
<FlagCa title="Canada" />
<Bell variant="fill" size={20} stroke={1.5} />
<Send trigger="loop" color="#3451d1" title="Send message" />
<button className="ic-trigger"><ArrowRight /> Next</button>   {/* animates when the button is hovered */}
```

| Prop | Default | |
|---|---|---|
| `variant` | `"line"` | `"line"` or `"fill"` |
| `size` | `24` | px or any CSS length |
| `stroke` | `2.45` | base stroke width on the 24 grid (1–3 recommended) |
| `trigger` | `"hover"` | `"hover"`, `"loop"`, `"play"` (once on mount), `"none"` |
| `title` | none | accessible label; without it the icon is `aria-hidden` |
| `color` | `currentColor` | any CSS color |

All other SVG props (`className`, `style`, `onClick`, `ref`…) pass through.

Every icon is also exported with an `Icon` suffix (`BellIcon`), handy where a name would shadow a global
(`Map`, `Function`, `Image`).

Name only known at runtime? `import { DynamicIcon } from "@relative/design/react/dynamic"` then
`<DynamicIcon name={iconName} />`. This pulls in every icon, so prefer named imports.

## Icons anywhere else

```js
import { toSvg } from "@relative/design";
import { bellIcon } from "@relative/design/icons";        // or: import bell from "@relative/design/icons/bell"

el.innerHTML = toSvg(bellIcon, { variant: "fill", size: 20, trigger: "loop" });
```

Plain files: `@relative/design/svg/line/bell.svg`, `@relative/design/svg/fill/bell.svg`.

## Theming with CSS

```css
.toolbar { --ic-stroke: 1.5px; }             /* stroke width for every icon inside */
.ic { --ic-gap: 1.5px; }                     /* clearance around overlapping parts */
.ic { --ic-dur: .6s; --ic-ease: ease-out; }  /* animation speed and easing */
.ic-loop { --ic-iter: 3; }                   /* repeat count */
```

## Performance

- **Precompiled.** Each icon ships as a tiny module holding its finished line and fill markup. Rendering is
  string insertion, with no path math or parsing at runtime.
- **Tree-shakable.** One module per icon, `sideEffects: false`, `/*#__PURE__*/` components. You ship only
  what you import.
- **Motion.** CSS keyframes share a timeline for each icon. The default duration follows the gesture.
  A key press takes 340 ms and a coin toss takes 640 ms. Staggers scale with duration.
  Hover and keyboard focus work on `.ic-trigger` parents. A single browser listener lets finite
  animations finish after pointer exit or blur. Standalone SVG files use CSS alone.
  All modes respect reduced motion. For SSR, import `@relative/design/icons.css` up front.

<br>

## Fonts

```css
@import "@relative/design/fonts.css";            /* all seven families */
@import "@relative/design/fonts/round.css";      /* or just one */
@import "@relative/design/fonts/grotesque.css";
@import "@relative/design/fonts/serif.css";
@import "@relative/design/fonts/mono.css";

.title { font: 680 48px/1.05 var(--font-relative-round); letter-spacing: -.025em; }
.quote { font: 400 36px/1.12 var(--font-relative-serif); letter-spacing: -.008em; }
.body  { font: 440 16px/1.55 var(--font-relative-grotesque); letter-spacing: .008em; }
.label { font: 500 12px var(--font-relative-mono); letter-spacing: .06em; }
```

From JS: `import "@relative/design/fonts.css";`

| Family | Variable | Weights | Character |
|---|---|---|---|
| **Relative Round** | `--font-relative-round` | 100–900 | Allo at roundness 72, open figures, broken currency bars, round dots |
| **Relative Grotesque** | `--font-relative-grotesque` | 100–900 + italic | single-storey a, curved lowercase l, softened stroke ends |
| **Relative Serif** | `--font-relative-serif` | 300, 400, 500, 600, 700 | open spacing, gently rounded joins |
| **Relative Mono** | `--font-relative-mono` | 100–800 + italic | fixed advance across weights and italics, shorter slash in the zero |
| Newsreader | `--font-newsreader` | 200–800 + italic | editorial companion |
| Inter | `--font-inter` | 100–900 + italic | interface companion |
| IBM Plex Mono | `--font-plex-mono` | 400, 500 + italic | code companion |

`Relative Round` is a CSS preset for Josh Puckett’s [Allo](https://github.com/joshpuckett/allo), using the original
variable font. Set `font-variation-settings: "ROND" 0` through `100` to tune it. Optical sizing stays automatic.

<details>
<summary><b>Tailwind v4</b></summary>

```css
@import "tailwindcss";
@import "@relative/design/fonts.css";
@theme {
  --font-sans: var(--font-relative-grotesque);
  --font-serif: var(--font-relative-serif);
  --font-mono: var(--font-relative-mono);
}
```
</details>

<details>
<summary><b>Next.js</b></summary>

With `next/font/local`, point `src` at
`node_modules/@relative/design/fonts/relative-grotesque/RelativeGrotesque-Variable.woff2`.
Desktop `.ttf` files sit next to the `.woff2`s.
</details>

<details>
<summary><b>Sources and rebuilding</b></summary>

The TTFs, WOFF2s and OFL licenses are shipped locally. Run `python3 fonts/fetch.py` with FontTools and Brotli to
refresh them from pinned sources.

Relative Grotesque, Serif and Mono are derived from SIL OFL 1.1 fonts (Inter Tight, Sorts Mill Goudy and
JetBrains Mono). Their licenses and build scripts are in `fonts/*/`. To rebuild them, install FontTools, Brotli and
skia-pathops, and use the `ofl` directory of the Google Fonts revision pinned in `fonts/fetch.py` as `$OFL`.

```bash
python3 -B fonts/relative-grotesque/build.py "$OFL/intertight"
python3 -B fonts/relative-mono/build.py "$OFL/jetbrainsmono"
python3 -B fonts/relative-serif/build.py "$OFL/sortsmillgoudy/SortsMillGoudy-Regular.ttf"
```
</details>

<br>

## Working on the icons

Icons are authored in `src/icons/<category>.js` with the engine in `src/core.js`. Read `STYLE.md` first.

```bash
npm run build                                  # → dist/
npm test                                       # build + render every icon through the public API
npm run sheet -- out.png src/icons/fun.js      # contact sheet: line + fill at 3 stroke widths
npm run film -- out.png src/icons/fun.js       # animation filmstrips, frame by frame
npm run readme                                 # redraw the showcase cards in this README
```

`dist/` is committed so git installs work without a build step. Rebuild and commit it with your changes.

## Swift

The native package lives in [relative-design-swift](https://github.com/will4381/relative-design-swift) and uses
the same 770 drawings, including color flags. The v2 exporter writes the Swift names, geometry, motion presets,
timings, TTFs and licenses. Run these commands to refresh the native resources and test the package locally.

```bash
npm run export:swift -- ../relative-design-swift
cd ../relative-design-swift && swift test
```

<br>

<div align="center">
<img src=".github/readme/relative-mark.svg" width="28" alt="">
<br>
<sub>Made by Relative Companies</sub>
</div>
