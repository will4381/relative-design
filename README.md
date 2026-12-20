# Relative Design

Relative Design includes **770 animated icons** and **seven type families**. The 704 monochrome icons
use the rounded contours of Relative Round in both line and fill. The default pen is 2.45 units
on a 24-unit grid. Small details such as key legends use a lighter pen, and brand marks use
82% of the selected width to keep their interior spaces open. The 66 flags keep their colors in both variants.
The core package has no runtime dependencies.

```bash
npm install github:will4381/relative-design      # or pnpm / bun / yarn add github:will4381/relative-design
```

Open `preview.html` or `dist/gallery.html` to browse by category, country or name. Select an icon
to play it, compare variants and copy SVG or JSX. The Type tab has editable examples and CSS for
Relative Round, Grotesque, Serif and Mono.

Choose **Editing** for 32 video and audio controls, including clip trims, timeline markers,
ripple delete, playback loops, flips, speed ramps and audio crossfades. Search **brand** to browse logos across Brands, Companies and Social.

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

Every icon is also exported with an `Icon` suffix (`BellIcon`), handy where a name would shadow a global
(`Map`, `Function`, `Image`).

| Prop | Default | |
|---|---|---|
| `variant` | `"line"` | `"line"` or `"fill"` |
| `size` | `24` | px or any CSS length |
| `stroke` | `2.45` | base stroke width on the 24 grid (1–3 recommended) |
| `trigger` | `"hover"` | `"hover"`, `"loop"`, `"play"` (once on mount), `"none"` |
| `title` | none | accessible label; without it the icon is `aria-hidden` |
| `color` | `currentColor` | any CSS color |

All other SVG props (`className`, `style`, `onClick`, `ref`…) pass through.

Flag names use a lowercase region code, e.g. `flag-us`, `flag-gb`, `flag-jp` and `flag-eu`.
These are compact UI drawings with simplified emblems. Color and stroke overrides leave their artwork intact.

Name only known at runtime? `import { DynamicIcon } from "@relative/design/react/dynamic"` then
`<DynamicIcon name={iconName} />`. This pulls in every icon, so prefer named imports.

## Icons anywhere else

```js
import { toSvg } from "@relative/design";
import { bellIcon } from "@relative/design/icons";        // or: import bell from "@relative/design/icons/bell"

el.innerHTML = toSvg(bellIcon, { variant: "fill", size: 20, trigger: "loop" });
```

Plain files: `@relative/design/svg/line/bell.svg`, `@relative/design/svg/fill/bell.svg`.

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

## Theming with CSS

```css
.toolbar { --ic-stroke: 1.5px; }          /* stroke width for every icon inside */
.ic { --ic-gap: 1.5px; }                 /* clearance around overlapping parts */
.ic { --ic-dur: .6s; --ic-ease: ease-out; } /* animation speed and easing */
.ic-loop { --ic-iter: 3; }                  /* repeat count */
```

## Fonts

### Rounded display and editorial text

`Relative Round` is a CSS preset for Josh Puckett’s [Allo](https://github.com/joshpuckett/allo).
It uses the original variable font with roundness 72, open figures, broken currency bars and round
dots. Set `font-variation-settings: "ROND" 0` through `100` to tune it. Optical sizing stays automatic.

```css
@import "@relative/design/fonts/round.css";
@import "@relative/design/fonts/serif.css";
@import "@relative/design/fonts/grotesque.css";
@import "@relative/design/fonts/mono.css";

.title { font: 680 48px/1.05 var(--font-relative-round); letter-spacing: -.025em; }
.quote { font: 400 36px/1.12 var(--font-relative-serif); letter-spacing: -.008em; }
.body  { font: 440 16px/1.55 var(--font-relative-grotesque); letter-spacing: .008em; }
.label { font: 500 12px var(--font-relative-mono); letter-spacing: .06em; }
```

Grotesque pairs a single-storey a with a curved lowercase l and softened stroke ends.
Mono keeps a fixed advance across weights and italics, with a shorter slash in the zero.
Serif has open spacing and gently rounded joins.

Round includes upright weights 100–900. Newsreader (200–800), Inter (100–900) and IBM Plex Mono
(400 and 500) include italics. The TTFs, WOFF2s and OFL licenses are shipped locally. Run
`python3 fonts/fetch.py` with FontTools and Brotli to refresh these files from pinned sources.

### Original families and full bundle

```css
@import "@relative/design/fonts.css";            /* all families */
@import "@relative/design/fonts/grotesque.css";  /* or just one */
@import "@relative/design/fonts/serif.css";
@import "@relative/design/fonts/mono.css";

body { font-family: var(--font-relative-grotesque); }   /* variable, 100–900, + italic */
h1   { font-family: var(--font-relative-serif); }       /* 300, 400, 500, 600, 700 */
code { font-family: var(--font-relative-mono); }        /* variable, 100–800, + italic */
```
From JS: `import "@relative/design/fonts.css";`

Tailwind v4:
```css
@import "tailwindcss";
@import "@relative/design/fonts.css";
@theme {
  --font-sans: var(--font-relative-grotesque);
  --font-serif: var(--font-relative-serif);
  --font-mono: var(--font-relative-mono);
}
```

Next.js with `next/font/local`: point `src` at
`node_modules/@relative/design/fonts/relative-grotesque/RelativeGrotesque-Variable.woff2`.
Desktop `.ttf` files sit next to the `.woff2`s. The original three families are derived from SIL OFL 1.1 fonts
(Inter Tight, Sorts Mill Goudy and JetBrains Mono). Their licenses and build scripts are in `fonts/*/`.

To rebuild the three Relative families, install FontTools, Brotli and skia-pathops. Use the
`ofl` directory of the Google Fonts revision pinned in `fonts/fetch.py` as `$OFL`.

```bash
python3 -B fonts/relative-grotesque/build.py "$OFL/intertight"
python3 -B fonts/relative-mono/build.py "$OFL/jetbrainsmono"
python3 -B fonts/relative-serif/build.py "$OFL/sortsmillgoudy/SortsMillGoudy-Regular.ttf"
```

## Working on the icons

Icons are authored in `src/icons/<category>.js` with the engine in `src/core.js`. Read `STYLE.md` first.

```bash
npm run build                                  # → dist/
npm test                                       # build + render every icon through the public API
npm run sheet -- out.png src/icons/fun.js      # contact sheet: line + fill at 3 stroke widths
npm run film -- out.png src/icons/fun.js       # animation filmstrips, frame by frame
```

`dist/` is committed so git installs work without a build step. Rebuild and commit it with your changes.

## Swift

The native package lives in [relative-design-swift](https://github.com/will4381/relative-design-swift)
and uses the same 770 drawings, including color flags. The v2 exporter writes the Swift
names, geometry, motion presets, timings, TTFs and licenses. Run these commands to refresh
the native resources and test the package locally.

```bash
npm run export:swift -- ../relative-design-swift
cd ../relative-design-swift && swift test
```
