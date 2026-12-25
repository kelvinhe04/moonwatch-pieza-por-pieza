"""Omega Speedmaster Professional Moonwatch (310.30.42.50.01.001).

Uso:  blender -b --factory-startup -P blender/watch.py
Genera blender/speedmaster.blend con cada pieza como objeto independiente.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from kit import *  # noqa: E402,F403
import movement  # noqa: E402

SUB = {"min": (6.75, 0.0), "sec": (-6.75, 0.0), "hr": (0.0, -6.75)}


# --------------------------------------------------------------------------
# Logotipo
# --------------------------------------------------------------------------
def omega_outline(height=1.0):
    """Silueta de la letra omega, trazada sobre la foto y centrada en 0."""
    def bez(p0, p1, p2, p3, n=10):
        out = []
        for i in range(n):
            t = i / n
            u = 1 - t
            out.append(tuple(u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)))
        return out
    p = []
    p += bez((572, 216), (548, 216), (524, 216), (500, 216), 3)
    p += bez((500, 216), (497, 205), (490, 195), (484, 186), 4)
    p += [(492, 183)]
    p += bez((492, 183), (500, 195), (510, 198), (528, 196), 5)[1:]
    p += bez((528, 196), (503, 175), (490, 150), (490, 117))
    p += bez((490, 117), (490, 60), (535, 25), (595, 25))
    p += bez((595, 25), (655, 25), (700, 60), (700, 117))
    p += bez((700, 117), (700, 150), (687, 175), (662, 196))
    p += bez((662, 196), (680, 198), (690, 195), (698, 183), 5)
    p += [(698, 183), (706, 186)]
    p += bez((706, 186), (700, 195), (693, 205), (690, 216), 4)[1:]
    p += bez((690, 216), (666, 216), (642, 216), (618, 216), 3)
    p += [(618, 210)]
    p += bez((618, 210), (642, 195), (664, 165), (664, 120))
    p += bez((664, 120), (664, 72), (640, 42), (595, 42))
    p += bez((595, 42), (550, 42), (526, 72), (526, 120))
    p += bez((526, 120), (526, 165), (548, 195), (572, 210))
    p += [(572, 210)]
    k = height / 191
    return [((x - 595) * k, (120.5 - y) * k) for x, y in p]


# --------------------------------------------------------------------------
# Caja
# --------------------------------------------------------------------------
def interp(table, y):
    for (y0, x0), (y1, x1) in zip(table, table[1:]):
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            return x0 + (x1 - x0) * t
    return table[-1][1]


def smooth_table(pts):
    dense = catmull(pts, 12)
    return [(p[0], p[1]) for p in dense]


TIP = 23.45
LEFT = smooth_table([(0, 20.35), (3, 20.25), (6, 19.45), (9, 18.25), (14, 16.05), (19, 13.95), (TIP - 0.5, 12.65)])
RIGHT = smooth_table([(0, 20.0), (3.4, 20.0), (3.9, 20.2), (4.3, 21.05), (5.4, 21.0), (6.6, 20.2), (8.6, 18.9), (12, 17.0), (16, 15.1), (20, 13.55), (TIP - 0.5, 12.65)])


def z_top(x, y):
    ay = abs(y)
    base = 2.45 - 0.035 * max(0, math.hypot(x, min(ay, 14)) - 17.4) ** 2
    return base - 3.0 * (max(0, ay - 12.0) / 11.4) ** 1.75


def z_bot(y):
    return -4.4 - 0.9 * (max(0, abs(y) - 13) / 10.4) ** 1.6


def facet(y):
    """Ancho y caida del bisel lira: casi nada en el flanco, todo en la punta."""
    t = min(1, max(0, (abs(y) - 3) / (TIP - 3.5)))
    return 0.34 + 2.15 * t ** 1.55, 0.42 + 1.35 * t ** 1.3


def build_case():
    # Contorno en sentido antihorario; cada punto lleva el angulo del asiento.
    GAP = 19.15
    pts = []

    def quarter(table, sx, sy):
        """Del centro del hueco entre asas al flanco (x = 0 -> y = 0)."""
        out = []
        seat_a = math.asin(10.0 / 17.2)
        for i in range(8):
            x = 10.0 * i / 8
            out.append((x, GAP, math.pi / 2 - math.asin(x / 17.2), 0.0, 0.0, "gap"))
        for i in range(8):
            y = GAP + (TIP - GAP) * i / 8
            out.append((10.0, y, math.pi / 2 - seat_a - 0.02 * i / 8, 0.0, 0.0, "in"))
        x_end, y_end = table[-1][1], table[-1][0]
        for i in range(6):
            t = i / 6
            out.append((10.0 + (x_end - 10.0) * t, TIP + (y_end - TIP) * t, math.pi / 2 - seat_a - 0.02 - 0.05 * t, t, t, "tip"))
        n = 64
        a0 = math.pi / 2 - seat_a - 0.07
        for i in range(n + 1):
            y = y_end * (1 - i / n)
            out.append((interp(table, y), y, a0 * (1 - i / n), 1, 1, "side"))
        return [(sx * p[0], sy * p[1], math.atan2(sy * math.sin(p[2]), sx * math.cos(p[2])), *p[3:]) for p in out]

    tr = quarter(RIGHT, 1, 1)
    br = quarter(RIGHT, 1, -1)
    bl = quarter(LEFT, -1, -1)
    tl = quarter(LEFT, -1, 1)
    pts = tr + br[::-1][1:] + bl[1:] + tl[::-1][1:-1]
    n = len(pts)

    # Normal exterior del contorno para desplazar el bisel hacia dentro
    def inward(i):
        x, y, a, w, d, tag = pts[i]
        wid, _ = facet(y)
        if tag in ("gap", "in"):
            return x, y
        s = 1 if y >= 0 else -1
        sx = 1 if x >= 0 else -1
        if tag == "tip":
            return sx * (10.0 + (abs(x) - 10.0) * 0.06), y - s * 0.10 * w
        nx, ny = x, y * 0.35
        ln = math.hypot(nx, ny)
        px, py = x - nx / ln * wid, y - ny / ln * wid
        px = sx * max(abs(px), 10.12) if abs(py) > GAP - 0.4 else px
        return px, py

    rings = []
    seat = [(17.2 * math.cos(p[2]), 17.2 * math.sin(p[2])) for p in pts]
    inner = [inward(i) for i in range(n)]
    rings.append([(x, y, 2.45) for x, y in seat])
    for t in (0.33, 0.66):
        r = []
        for (sx, sy), (ix, iy) in zip(seat, inner):
            x, y = sx + (ix - sx) * t, sy + (iy - sy) * t
            r.append((x, y, z_top(x, y)))
        rings.append(r)
    rings.append([(x, y, z_top(x, y)) for x, y in inner])
    edge = []
    for i, p in enumerate(pts):
        _, dep = facet(p[1])
        edge.append((p[0], p[1], z_top(*inner[i]) - dep * p[4]))
    rings.append(edge)
    rings.append([(p[0], p[1], z_bot(p[1]) + 0.35) for p in pts])
    rings.append([(p[0] * 0.985, p[1] * 0.99, z_bot(p[1])) for p in pts])
    r = []
    bseat = [(18.75 * math.cos(p[2]), 18.75 * math.sin(p[2])) for p in pts]
    for (sx, sy), p in zip(bseat, pts):
        if p[5] == "gap":
            sx, sy = p[0] * 0.97, math.copysign(math.sqrt(18.75 ** 2 - (p[0] * 0.97) ** 2), p[1])
        x, y = (sx + p[0] * 0.985) / 2, (sy + p[1] * 0.99) / 2
        r.append((x, y, (z_bot(p[1]) - 4.4) / 2))
    rings.append(r)

    def seat_ring(rad, z):
        out = []
        for p in pts:
            if p[5] == "gap":
                x = p[0] * rad / 19.4
                out.append((x, math.copysign(math.sqrt(rad * rad - x * x), p[1]), z))
            else:
                out.append((rad * math.cos(p[2]), rad * math.sin(p[2]), z))
        return out

    # Interior: asiento de la tapa, hueco del calibre y asiento del cristal
    for rad, z in ((18.7, -4.4), (18.7, -4.15), (17.9, -4.15), (17.9, -3.3), (16.6, -3.3), (16.6, 1.5), (17.2, 1.5)):
        rings.append([(rad * math.cos(p[2]), rad * math.sin(p[2]), z) for p in pts])

    verts = [v for r in rings for v in r]
    faces, fm = [], []
    m = len(rings)
    for i in range(m):
        j = (i + 1) % m
        for k in range(n):
            k2 = (k + 1) % n
            faces.append((i * n + k, i * n + k2, j * n + k2, j * n + k))
            # el bisel lira (3 -> 4) y los cantos bajos van pulidos
            fm.append(1 if i in (3, 5) or i >= 8 else 0)
    ob = new_obj("case", verts, faces, ["steel_brushed", "steel_polished"], fm)

    extra = []
    for s in (1, -1):
        tube = lathe("tube", fillet([(1.15, 17.6), (1.95, 17.6), (1.95, 19.75), (1.7, 19.95), (1.15, 19.95)], 0.06, 2), ["steel_polished"], 40, axis="x")
        tube.data.transform(Matrix.Translation((0, 0, -0.9)))
        tube.data.transform(Matrix.Rotation(s * math.radians(22.5), 4, "Z"))
        extra.append(tube)
    tube = lathe("tube", fillet([(1.0, 17.6), (1.9, 17.6), (1.9, 20.5), (1.0, 20.5)], 0.06, 2), ["steel_polished"], 40, axis="x")
    tube.data.transform(Matrix.Translation((0, 0, -0.9)))
    extra.append(tube)

    bpy.context.view_layer.objects.active = ob
    bv = ob.modifiers.new("bv", "BEVEL")
    bv.width = 0.09
    bv.segments = 2
    bv.limit_method = "ANGLE"
    bv.angle_limit = math.radians(38)
    bv.use_clamp_overlap = True
    bv.harden_normals = False
    bv.material = 1
    bpy.ops.object.modifier_apply(modifier="bv")
    return finish(join("case", [ob] + extra), 30, grain="y")


# --------------------------------------------------------------------------
# Esfera, agujas y cristal
# --------------------------------------------------------------------------
def build_dial():
    prof = fillet([(0.75, 2.2), (12.15, 2.2, 0.05), (12.5, 1.95, 0.12), (16.35, 1.86, 0.03), (16.35, 1.55, 0.03), (0.75, 1.55)], 0.03, 2)
    dial = lathe("dial", prof, ["dial"], 192)
    cutters = []
    for c in SUB.values():
        k = lathe("k", [(0, 1.93), (4.05, 1.93), (4.62, 2.22), (4.62, 3), (0, 3)], ["dial"], 128)
        k.data.transform(Matrix.Translation((c[0], c[1], 0)))
        cutters.append(k)
    boolean(dial, cutters)
    finish(dial, 14)

    lume = []
    for i in range(12):
        a = math.pi / 2 - TAU * i / 12
        w = 0.30 if i else 0.31
        r0, r1 = (11.55, 14.2) if i else (11.45, 14.2)
        b = extrude("l", fillet(rect(r0, -w, r1, w), 0.12, 3), 1.80, 2.36, ("lume", "lume"), 0.11, 2)
        b.data.transform(Matrix.Rotation(a, 4, "Z"))
        lume.append(b)
    for s in (-1, 1):
        lume.append(cyl("l", 0.32, 2.05, 2.36, ("lume", "lume"), (s * 0.82, 11.78), 24, 0.10))
    lume = finish(join("dial_lume", lume), 50)
    return [dial, lume]


def build_hands():
    out = []

    def baton(name, tip, w, slot0, slot1, z, hub, bore, shoulder):
        h = w / 2
        body = [(-h * 0.86, 0), (-h, slot0), (-h, shoulder), (-0.03, tip), (0.03, tip), (h, shoulder), (h, slot0), (h * 0.86, 0)]
        slot = fillet([(-h * 0.42, slot0), (-h * 0.42, slot1), (h * 0.42, slot1), (h * 0.42, slot0)], 0.05, 2)
        a = extrude("a", [fillet(body, 0.06, 2), slot], z, z + 0.2, ("white", "white"), 0.05, 1)
        lm = extrude("a", slot, z + 0.03, z + 0.17, ("lume", "lume"), 0.02, 0)
        hb = lathe("a", fillet([(bore, z - 0.12), (hub, z - 0.12), (hub, z + 0.24), (hub - 0.08, z + 0.3), (bore, z + 0.3)], 0.05, 2), ["white"], 56)
        return finish(join(name, [a, lm, hb]), 32)

    out.append(baton("hand_hour", 9.45, 1.04, 1.95, 8.1, 2.62, 1.42, 0.7, 8.55))
    out.append(baton("hand_minute", 14.0, 0.98, 1.95, 12.75, 3.12, 1.12, 0.5, 13.05))

    # Segundero central del cronografo
    z = 3.62
    body = [(-0.17, 0), (-0.14, 8.25), (-0.62, 8.85), (-0.14, 11.55), (-0.045, 11.9), (-0.035, 14.5), (0.035, 14.5), (0.045, 11.9), (0.14, 11.55), (0.62, 8.85), (0.14, 8.25), (0.17, 0),
            (0.24, -1.0), (0.44, -3.2), (0.40, -3.75), (-0.10, -3.95), (-0.42, -3.35), (-0.24, -1.0)]
    slot = [(-0.40, 8.9), (-0.06, 11.0), (0.06, 11.0), (0.40, 8.9), (0.06, 8.52), (-0.06, 8.52)]
    a = extrude("c", [body, slot], z, z + 0.16, ("white", "white"), 0.03, 1)
    lm = extrude("c", slot, z + 0.02, z + 0.13, ("lume", "lume"), 0.015, 0)
    hub = lathe("c", fillet([(0, z - 0.2), (0.78, z - 0.2), (0.78, z + 0.2), (0.70, z + 0.28), (0.34, z + 0.28), (0.30, z + 0.22), (0, z + 0.22)], 0.05, 2), ["white"], 48)
    pin = lathe("c", fillet([(0, z), (0.24, z), (0.24, z + 0.30), (0.1, z + 0.36), (0, z + 0.36)], 0.05, 2), ["steel_polished"], 28)
    out.append(finish(join("hand_chrono", [a, lm, hub, pin]), 32))

    for key, name in (("sec", "hand_sub_sec"), ("min", "hand_sub_min"), ("hr", "hand_sub_hr")):
        z = 2.28
        b = extrude("s", [(-0.15, 0), (-0.17, 3.35), (-0.05, 3.62), (-0.035, 4.0), (0.035, 4.0), (0.05, 3.62), (0.17, 3.35), (0.15, 0)], z, z + 0.13, ("white", "white"), 0.03, 1)
        hb = lathe("s", fillet([(0.24, z - 0.1), (0.66, z - 0.1), (0.66, z + 0.14), (0.6, z + 0.19), (0.24, z + 0.19)], 0.04, 2), ["white"], 40)
        pn = lathe("s", fillet([(0, z - 0.1), (0.21, z - 0.1), (0.21, z + 0.2), (0.12, z + 0.25), (0, z + 0.25)], 0.04, 2), ["steel_polished"], 24)
        o = join(name, [b, hb, pn])
        o.location = (*SUB[key], 0)
        out.append(finish(o, 32))
    return out


def build_crystal():
    def dome(r0, z0, z1, n=22):
        """Casquete: de r0 al eje, subiendo de z0 a z1."""
        h = z1 - z0
        R = (r0 * r0 + h * h) / (2 * h)
        a = math.asin(r0 / R)
        return [(R * math.sin(a * (1 - i / n)), z1 - R + R * math.cos(a * (1 - i / n))) for i in range(n + 1)]
    outer = fillet([(16.95, 2.6), (16.95, 4.75), (16.45, 5.45)], 0.45, 5, closed=False)
    prof = [(15.85, 2.6)] + outer + dome(15.9, 5.62, 6.75)
    inner = dome(15.0, 4.75, 5.75)[::-1]
    prof += inner + fillet([(15.0, 4.75), (15.55, 4.45), (15.85, 3.9), (15.85, 2.6)], 0.3, 4, closed=False)[1:-1]
    c = lathe("crystal", prof, ["hesalite"], 192)
    shade(c, 60, False)
    uv(c)
    mark = extrude("crystal_mark", omega_outline(0.62), 5.72, 5.735, ("mark", "mark"), 0.001, 0)
    finish(mark)
    ring = lathe("rehaut", fillet([(16.0, 2.0), (16.9, 2.0), (16.9, 2.55), (15.9, 2.55)], 0.05, 2), ["black"], 160)
    finish(ring, 30)
    return [c, mark, ring]


def build_bezel():
    ring = lathe("bezel_ring", fillet([(16.98, 2.5), (19.0, 2.5), (19.75, 2.85, 0.25), (20.0, 3.3, 0.2), (19.72, 3.78, 0.14), (19.42, 3.78, 0.05), (19.36, 3.42, 0.02), (17.05, 3.62, 0.02), (17.05, 3.95, 0.03), (16.98, 3.95, 0.02)], 0.08, 3), ["steel_polished"], 224)
    finish(ring, 30)
    ins = lathe("bezel_insert", fillet([(17.08, 3.64), (19.34, 3.44), (19.34, 3.74, 0.05), (17.08, 4.06, 0.08)], 0.04, 2), ["bezel"], 224)
    finish(ins, 30)
    return [ring, ins]


# --------------------------------------------------------------------------
# Corona, pulsadores, tapa y brazalete
# --------------------------------------------------------------------------
def build_crown():
    teeth = 26
    pts = []
    for i in range(teeth):
        a = TAU * i / teeth
        s = TAU / teeth
        for f, r in ((0.0, 3.06), (0.12, 3.06), (0.3, 3.4), (0.7, 3.4), (0.88, 3.06)):
            pts.append((r * math.cos(a + s * f), r * math.sin(a + s * f)))
    body = extrude("crown", pts, 20.35, 23.15, ("steel_polished", "steel_polished"), 0.22, 2)
    skirt = lathe("crown", fillet([(1.92, 20.25), (3.0, 20.25), (3.0, 20.8), (1.92, 20.8)], 0.08, 2), ["steel_polished"], 64)
    cap = lathe("crown", fillet([(0, 23.0), (2.92, 23.0), (2.92, 23.22), (2.5, 23.5), (1.3, 23.68), (0, 23.72)], 0.12, 3), ["steel_brushed"], 72)
    om = extrude("crown", omega_outline(2.5), 23.45, 23.82, ("steel_polished", "steel_polished"), 0.05, 1)
    for o in (body, skirt, cap):
        o.data.transform(Matrix.Rotation(math.pi / 2, 4, "Y"))
    # El logotipo queda de pie visto desde las 3, con el cristal arriba
    om.data.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    ob = join("crown", [body, skirt, cap, om])
    ob.data.transform(Matrix.Translation((0, 0, 0)))
    ob.location = (0, 0, -0.9)
    return finish(ob, 30)


def build_pushers():
    out = []
    for s, name in ((1, "pusher_start"), (-1, "pusher_reset")):
        prof = fillet([(0, 18.6), (1.08, 18.6), (1.08, 20.35), (1.6, 20.35), (1.6, 20.95), (2.2, 20.95, 0.12), (2.2, 23.5, 0.22), (0, 23.62)], 0.06, 3)
        p = lathe(name, prof, ["steel_polished"], 64, axis="x")
        p.data.transform(Matrix.Rotation(s * math.radians(22.5), 4, "Z"))
        p.location = (0, 0, -0.9)
        out.append(finish(p, 30))
    return out


def build_caseback():
    prof = fillet([(0, -6.18), (6.95, -6.18, 0.02), (7.25, -6.06, 0.1), (7.6, -6.5, 0.12), (8.05, -6.62, 0.12), (8.4, -6.36, 0.04), (14.5, -6.22, 0.05), (14.75, -6.22, 0.03), (18.35, -5.05, 0.12), (18.7, -4.75, 0.12), (18.7, -4.42),
                   (17.85, -4.42), (17.85, -3.6), (16.9, -3.6), (16.9, -5.1), (0, -5.1)], 0.06, 3)
    ob = lathe("caseback", prof, ["caseback", "steel_polished"], 224)
    for p in ob.data.polygons:
        r = math.hypot(p.center.x, p.center.y)
        p.material_index = 0 if r < 18.4 and p.normal.z < -0.5 else 1
    cutters = []
    for i in range(6):
        c = extrude("k", fillet(rect(15.55, -1.22, 19.5, 1.22), 0.18, 3), -8, -5.18, ("steel_polished", "steel_polished"), 0.001, 0)
        c.data.materials.clear()
        c.data.materials.append(mat("caseback"))
        c.data.materials.append(mat("steel_polished"))
        c.data.transform(Matrix.Rotation(TAU * i / 6, 4, "Z"))
        cutters.append(c)
    boolean(ob, cutters)
    finish(ob, 24)
    gasket = lathe("gasket", [(17.35 + 0.28 * math.cos(TAU * i / 12), -3.55 + 0.28 * math.sin(TAU * i / 12)) for i in range(12)], ["rubber"], 160)
    finish(gasket, 60)
    ring = lathe("mv_ring", fillet([(13.62, -1.0), (16.3, -1.0), (16.3, 0.3), (16.0, 0.3), (16.0, 1.1), (15.2, 1.45), (13.62, 1.45)], 0.08, 2), ["steel_brushed"], 160)
    finish(ring, 30, polar=True)
    return [ob, gasket, ring]


PITCH = 4.72


def bar(x0, x1, length, thick, m, cy=0.0, cz=0.0, power=2.5, end=0.16):
    """Eslabon: seccion superelipse en el plano Y-Z extruida a lo ancho."""
    prof = []
    n = 34
    for i in range(n):
        a = TAU * i / n
        c, s = math.cos(a), math.sin(a)
        prof.append((math.copysign(abs(c) ** (2 / power), c) * length / 2, math.copysign(abs(s) ** (2 / power), s) * thick / 2))
    ob = extrude("bar", prof, x0, x1, m, end, 2)
    ob.data.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, cy), (0, 1, 0, cz), (0, 0, 0, 1))))
    for p in ob.data.polygons:
        p.material_index = 1 if abs(p.normal.x) > 0.3 else 0
    return ob


SPLIT = ((-9.95, -4.42, "steel_brushed", 0.0, 2.75), (-4.36, -2.98, "steel_polished", 0.0, 2.6), (-2.92, 2.92, "steel_brushed", -PITCH / 2, 2.75),
         (2.98, 4.36, "steel_polished", 0.0, 2.6), (4.42, 9.95, "steel_brushed", 0.0, 2.75))


def build_bracelet():
    row = [bar(a, b, PITCH * 1.015, th, (m, "steel_polished"), cy) for a, b, m, cy, th in SPLIT]
    # Pasadores que asoman entre eslabones
    row = finish(join("link_row", row), 40, grain="y")

    out = [row]
    for s, name in ((1, "endlink_top"), (-1, "endlink_bottom")):
        segs = []
        for a, b, m, cy, th in SPLIT:
            y1 = 24.55 if cy == 0 else 22.3
            prof = fillet([(18.95, 1.75, 0.2), (20.6, 1.5, 0.6), (y1 - 0.9, 0.55 if cy == 0 else 1.05, 0.7), (y1, -0.5, 0.6), (y1 - 0.1, -2.0, 0.5), (y1 - 1.3, -2.9, 0.4), (18.95, -2.9, 0.2)], 0.3, 4)
            o = extrude("e", prof, a, b, (m, "steel_polished"), 0.12, 2)
            o.data.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
            for p in o.data.polygons:
                p.material_index = 1 if abs(p.normal.x) > 0.3 else 0
            segs.append(o)
        ob = join(name, segs)
        if s < 0:
            ob.data.transform(Matrix.Rotation(math.pi, 4, "Z"))
        out.append(finish(ob, 36, grain="y"))

    # Cierre desplegable
    L = 33.0
    prof = fillet([(-L / 2, -1.2, 0.5), (-L / 2, 0.9, 0.8), (-L / 4, 1.75, 6), (L / 4, 1.75, 6), (L / 2, 0.9, 0.8), (L / 2, -1.2, 0.5), (0, -0.55, 9)], 0.3, 6)
    plate = extrude("clasp", prof, -7.9, 7.9, ("steel_brushed", "steel_polished"), 0.28, 3)
    plate.data.transform(Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    for p in plate.data.polygons:
        p.material_index = 1 if abs(p.normal.x) > 0.3 else 0
    logo = extrude("clasp", omega_outline(4.2), 1.6, 1.88, ("steel_polished", "steel_polished"), 0.05, 1)
    btn = [cyl("clasp", 1.15, x - 0.35, x + 0.35, ("steel_polished", "steel_polished"), (0, 0), 28, 0.12) for x in (-8.0, 8.0)]
    for b in btn:
        b.data.transform(Matrix.Rotation(math.pi / 2, 4, "Y"))
        b.data.transform(Matrix.Translation((0, 7.5, 0.1)))
    out.append(finish(join("clasp", [plate, logo] + btn), 34, grain="y"))
    return out


# --------------------------------------------------------------------------
def main():
    reset()
    parts = []
    parts.append(build_case())
    parts += build_bezel()
    parts += build_crystal()
    parts += build_dial()
    parts += build_hands()
    parts.append(build_crown())
    parts += build_pushers()
    parts += build_caseback()
    parts += build_bracelet()
    parts += movement.build()
    tot = 0
    for p in parts:
        p.data.calc_loop_triangles()
        t = len(p.data.loop_triangles)
        tot += t
        d = p.dimensions
        print(f"{p.name:22s} {t:7d} tris  {d.x:6.2f} x {d.y:6.2f} x {d.z:6.2f}")
    print("TOTAL", tot)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "speedmaster.blend"), compress=True)


main()
