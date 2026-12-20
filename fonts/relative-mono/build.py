"""Build Relative Mono from JetBrains Mono (SIL OFL 1.1).

Drawing choices:
- open up the bowls, soften the terminals and retain the fixed 600-unit cell
- keep the stroke rhythm consistent across upright and italic
- the zero's centre dot becomes a short diagonal slash floating inside the bowl
- coding ligatures removed (`!=` stays `!=`)
Usage: python3 build.py <src_dir>  (src_dir holds JetBrainsMono[wght].ttf + -Italic)
Needs: pip install fonttools brotli
"""
import math
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import ttProgram

OUT = Path(__file__).resolve().parent
sys.path.insert(0, str(OUT.parent))
from terminals import round_terminals
SLASH_DEGREES = 29  # leans right, like "/"
SLASH_EXTEND = 74  # font units added to each end of the dot
SLASH_WIDTH = 0.72  # slimmer across, near stem weight
SQUARE = float(sys.argv[2]) if len(sys.argv) > 2 else 0.035  # how far quarter-curves move toward their corner
NARROW = float(sys.argv[3]) if len(sys.argv) > 3 else 1.00  # horizontal scale about the cell centre
CELL_CENTER = 300
MAX_TANGENT_SKEW = 14  # degrees from horizontal/vertical still counted as axis-aligned (italics lean ~9)


def contours_of(glyph):
    start = 0
    for end in glyph.endPtsOfContours:
        yield list(range(start, end + 1))
        start = end + 1


def expanded(font, name):
    """Glyph coordinates (with phantom points) and its variations with every delta made explicit."""
    glyf, gvar = font["glyf"], font["gvar"]
    coords, ctrl = glyf._getCoordinatesAndControls(name, font["hmtx"].metrics, None)
    variations = gvar.variations.get(name, [])
    for var in variations:
        var.calcInferredDeltas(coords, ctrl.endPts)
    return coords, ctrl, variations


def slash_zero(font):
    glyph = font["glyf"]["zero"]
    coords, _, variations = expanded(font, "zero")

    def area(idx):
        xs, ys = [coords[i][0] for i in idx], [coords[i][1] for i in idx]
        return (max(xs) - min(xs)) * (max(ys) - min(ys))

    dot = min(contours_of(glyph), key=area)
    xs, ys = [coords[i][0] for i in dot], [coords[i][1] for i in dot]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    th = math.radians(SLASH_DEGREES)
    axis = (math.sin(th), math.cos(th))  # along the slash
    perp = (math.cos(th), -math.sin(th))  # across it

    def split(dx, dy):
        return dx * axis[0] + dy * axis[1], dx * perp[0] + dy * perp[1]

    def join(along, across):
        return along * axis[0] + across * perp[0], along * axis[1] + across * perp[1]

    # Turn the round dot into a pill: slim it across, push each half outward along the axis.
    for i in dot:
        along, across = split(coords[i][0] - cx, coords[i][1] - cy)
        sign = 1 if along >= 0 else -1
        x, y = join(along + sign * SLASH_EXTEND, across * SLASH_WIDTH)
        glyph.coordinates[i] = (round(cx + x), round(cy + y))
    for var in variations:
        for i in dot:
            d = var.coordinates[i]
            if d is not None:
                along, across = split(*d)
                var.coordinates[i] = join(along, across * SLASH_WIDTH)
        var.roundDeltas()


def axis_of(dx, dy):
    """'h' or 'v' if the direction is close to an axis, else None."""
    if dx == 0 and dy == 0:
        return None
    angle = abs(math.degrees(math.atan2(dy, dx))) % 180
    if angle <= MAX_TANGENT_SKEW or angle >= 180 - MAX_TANGENT_SKEW:
        return "h"
    if abs(angle - 90) <= MAX_TANGENT_SKEW:
        return "v"
    return None


def intersect(a, da, b, db):
    det = da[0] * db[1] - da[1] * db[0]
    if abs(det) < 1e-6:
        return None
    t = ((b[0] - a[0]) * db[1] - (b[1] - a[1]) * db[0]) / det
    return a[0] + t * da[0], a[1] + t * da[1]


def quarter_arcs(glyph, coords):
    """(start, interior indices, end) for each curve between two on-curve points whose tangents turn ~90°."""
    arcs = []
    for contour in contours_of(glyph):
        n = len(contour)
        if n < 4:
            continue
        on = [glyph.flags[i] & 1 for i in contour]
        pts = [coords[i] for i in contour]

        def direction(a, b):
            return pts[b % n][0] - pts[a % n][0], pts[b % n][1] - pts[a % n][1]

        anchors = {}  # position in contour -> axis of its smooth tangent
        for k in range(n):
            if on[k]:
                ax_in, ax_out = axis_of(*direction(k - 1, k)), axis_of(*direction(k, k + 1))
                if ax_in and ax_in == ax_out:
                    anchors[k] = ax_in
        def is_smooth_curve(start, end):
            """True only for a pure curve: no straight segments and no corners between the two anchors."""
            for m in range(start, end):
                if on[m % n] and on[(m + 1) % n]:
                    return False  # a straight edge, so this is a stem or a terminal
            for m in range(start + 1, end):
                if on[m % n]:
                    ax, ay = direction(m - 1, m)
                    bx, by = direction(m, m + 1)
                    turn = abs(math.degrees(math.atan2(ax * by - ay * bx, ax * bx + ay * by)))
                    if turn > 25:
                        return False  # a corner
            return True

        for k, ax in anchors.items():
            interior, j, has_curve = [], k + 1, False
            while (j % n) not in anchors and j < k + n:
                interior.append(j % n)
                has_curve = has_curve or not on[j % n]
                j += 1
            if interior and has_curve and j < k + n and anchors[j % n] != ax and is_smooth_curve(k, j):
                arcs.append((contour[k], [contour[i] for i in interior], contour[j % n]))
    return arcs


def square_glyph(coords, arcs):
    out = list(coords)
    for a, interior, b in arcs:
        first, last = coords[interior[0]], coords[interior[-1]]
        corner = intersect(coords[a], (first[0] - coords[a][0], first[1] - coords[a][1]),
                           coords[b], (last[0] - coords[b][0], last[1] - coords[b][1]))
        if corner is None:
            continue
        for i in interior:
            out[i] = (coords[i][0] + SQUARE * (corner[0] - coords[i][0]),
                      coords[i][1] + SQUARE * (corner[1] - coords[i][1]))
    return out


def reshape(font):
    """Adjust the bowls and stroke width, in the default outline and in every weight master."""
    glyf, hmtx = font["glyf"], font["hmtx"]
    narrow = lambda p: (CELL_CENTER + (p[0] - CELL_CENTER) * NARROW, p[1])

    for name in font.getGlyphOrder():
        glyph = glyf[name]
        if glyph.numberOfContours == 0:
            continue
        coords, ctrl, variations = expanded(font, name)
        coords = [tuple(p) for p in coords]

        if glyph.isComposite():  # components are already reshaped; only their offsets scale
            for comp in glyph.components:
                comp.x = round(comp.x * NARROW)
            for var in variations:
                var.coordinates = [None if d is None else (d[0] * NARROW, d[1]) for d in var.coordinates]
                var.roundDeltas()
        else:
            count = len(glyph.coordinates)
            base = coords[:count]
            arcs = quarter_arcs(glyph, base)
            new_base = [narrow(p) for p in square_glyph(base, arcs)]
            for var in variations:
                master = [(p[0] + d[0], p[1] + d[1]) for p, d in zip(base, var.coordinates[:count])]
                new_master = [narrow(p) for p in square_glyph(master, arcs)]
                var.coordinates = [(m[0] - b[0], m[1] - b[1]) for m, b in zip(new_master, new_base)] + var.coordinates[count:]
                var.roundDeltas()
            for i, p in enumerate(new_base):
                glyph.coordinates[i] = (round(p[0]), round(p[1]))
        glyph.recalcBounds(glyf)
        hmtx[name] = (hmtx[name][0], getattr(glyph, "xMin", 0))
        new_coords, new_ctrl = glyf._getCoordinatesAndControls(name, hmtx.metrics, None)
        for var in variations:
            var.optimize(new_coords, new_ctrl.endPts, isComposite=glyph.isComposite())

    for name in font.getGlyphOrder():  # composites depend on their components, so settle bounds last
        glyph = glyf[name]
        if glyph.numberOfContours != 0:
            glyph.recalcBounds(glyf)
            hmtx[name] = (hmtx[name][0], getattr(glyph, "xMin", 0))


def drop_ligatures(font):
    for rec in font["GSUB"].table.FeatureList.FeatureRecord:
        if rec.FeatureTag == "calt":
            rec.Feature.LookupListIndex = []
            rec.Feature.LookupCount = 0


src = Path(sys.argv[1])
for style in ("", "-Italic"):
    font = TTFont(src / f"JetBrainsMono{style}[wght].ttf", recalcTimestamp=False)
    peaks = {tuple(sorted(v.axes.items())) for vs in font["gvar"].variations.values() for v in vs}
    assert all(p[0][1][0] in (0, -1) and p[0][1][2] in (0, 1) for p in peaks), f"expected simple masters, got {peaks}"
    slash_zero(font)
    reshape(font)
    round_terminals(font, reach=32)
    drop_ligatures(font)

    font["name"].removeNames(nameID=7)  # upstream's trademark line does not apply
    if "DSIG" in font:
        del font["DSIG"]
    for rec in font["name"].names:
        s = rec.toUnicode().replace("JetBrains Mono", "Relative Mono").replace("JetBrainsMono", "RelativeMono")
        if rec.nameID == 0:
            s += " Relative Mono modifications Copyright 2026 Will Kusch."
        rec.string = s

    stem = f"RelativeMono{style}-Variable"
    font.save(OUT / f"{stem}.ttf")
    font.flavor = "woff2"
    font.save(OUT / f"{stem}.woff2")
    print("built", stem)
