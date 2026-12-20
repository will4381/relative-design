"""Round exposed line corners in unhinted, single-axis TrueType sources."""
from array import array
from math import hypot

from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates, flagOnCurve


def round_terminals(font, reach):
    """Use the same point layout at every weight, limiting each cut to half the stem."""
    glyf, metrics = font["glyf"], font["hmtx"].metrics
    for name in font.getGlyphOrder():
        glyph = glyf[name]
        if glyph.numberOfContours <= 0:
            continue
        raw, ctrl = glyf._getCoordinatesAndControls(name, metrics, None)
        # TrueType exterior contours run clockwise. Leave interior joins and
        # existing quadratic curves intact, including the bowls and counters.
        corners, ends = {}, []
        start = 0
        for end in glyph.endPtsOfContours:
            for i in range(start, end + 1):
                a, b = (i - 1 if i > start else end), (i + 1 if i < end else start)
                if not all(glyph.flags[j] & flagOnCurve for j in (a, i, b)):
                    continue
                x, y = raw[i]
                u, v = raw[a][0] - x, raw[a][1] - y
                p, q = raw[b][0] - x, raw[b][1] - y
                if u * q - v * p > .75 * hypot(u, v) * hypot(p, q):
                    corners[i] = (a, b)
            ends.append(end + 2 * len(corners))
            start = end + 1
        if not corners:
            continue
        assert not glyph.program, "rounding changes point indices, remove instructions first"

        def rounded(points):
            out = []
            for i, (x, y) in enumerate(points):
                if i not in corners:
                    out.append((x, y))
                    continue
                a, b = corners[i]
                def tangent(j):
                    dx, dy = points[j][0] - x, points[j][1] - y
                    k = min(.47, reach / max(1, hypot(dx, dy)))
                    return round(x + k * dx), round(y + k * dy)
                out.extend((tangent(a), (x, y), tangent(b)))
            return out

        # The sources have a default master and independent deltas at both ends.
        # Preserve the last four phantom points for the advance and bearings.
        base = rounded(raw)
        variations = font["gvar"].variations.get(name, [])
        for var in variations:
            assert var.axes["wght"][1] in (-1, 1)
            var.calcInferredDeltas(raw, ctrl.endPts)
            master = rounded([(x + dx, y + dy) for (x, y), (dx, dy) in zip(raw, var.coordinates)])
            var.coordinates = [(x - u, y - v) for (x, y), (u, v) in zip(master, base)]
            var.roundDeltas()
        glyph.coordinates = GlyphCoordinates(base[:-4])
        glyph.flags = array("B", (flag for i, old in enumerate(glyph.flags)
                                  for flag in ((old, 0, flagOnCurve) if i in corners else (old,))))
        glyph.endPtsOfContours = ends
        for var in variations:
            var.optimize(GlyphCoordinates(base), ends)
