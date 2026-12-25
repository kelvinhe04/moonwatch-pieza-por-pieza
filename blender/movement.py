"""Calibre 3861 visto por detras.

Las siluetas estan trazadas sobre la foto del fondo de zafiro. q(cuadrante, x, y)
pasa de pixeles de esa foto a milimetros en coordenadas frontales.
"""
import math
from kit import *

_OFF = {1: (440, 620), 2: (780, 620), 3: (440, 930), 4: (780, 930)}


def q(n, sx, sy):
    ox, oy = _OFF[n]
    ix, iy = ox + sx / 2.838, oy + sy / 2.838
    return (-(ix - 801) / 25.04, -(iy - 979) / 25.04)


def Q(n, pts):
    return [q(n, *p) for p in pts]


PX = 1 / (2.838 * 25.04)

BALANCE = q(2, 205, 530)
MINUTE = (6.75, 0.0)
SECOND = (-6.75, 0.0)
DRIVE = q(4, 318, 437)


def screw(c, r, z_top, ang=0, m="steel_polished", h=0.45):
    """Tornillo de cabeza ranurada mirando hacia -Z."""
    w = 0.13 * r / 0.8
    half = []
    a = math.asin(w / r)
    top = arc((0, 0), r, a, math.pi - a, 18)
    bottom = [(x, -y) for x, y in top][::-1]
    out = []
    for lp in (top, bottom):
        out.append(extrude("s", lp, z_top, z_top + h * 0.45, (m, m), 0.045, 1))
    out.append(cyl("s", r, z_top + h * 0.45, z_top + h, (m, m), seg=36, bevel=0.01))
    ob = join("screw", out)
    ob.data.transform(Matrix.Translation((c[0], c[1], 0)) @ Matrix.Rotation(math.radians(ang), 4, "Z"))
    return ob


def jewel(c, r, z_top, cup=True):
    """Rubi con cubeta pulida y punta de pivote, mirando hacia -Z."""
    out = []
    prof = fillet([(r * 0.22, z_top + 0.10), (r * 0.62, z_top + 0.02), (r * 0.98, z_top + 0.05), (r, z_top + 0.4), (r * 0.22, z_top + 0.4)], 0.05, 2)
    out.append(lathe("j", prof, ["ruby"], 32))
    out.append(lathe("j", [(0, z_top + 0.03), (r * 0.12, z_top + 0.05), (r * 0.2, z_top + 0.12), (r * 0.2, z_top + 0.4), (0, z_top + 0.4)], ["steel_polished"], 20))
    if cup:
        out.append(lathe("j", fillet([(r * 1.02, z_top + 0.10), (r * 1.55, z_top - 0.03), (r * 1.62, z_top - 0.03), (r * 1.62, z_top + 0.35), (r * 1.02, z_top + 0.35)], 0.03, 2), ["steel_polished"], 40))
    ob = join("jewel", out)
    ob.data.transform(Matrix.Translation((c[0], c[1], 0)))
    return ob


def spiral(name, r0, r1, turns, w, z0, z1, m):
    pts = []
    n = int(turns * 40)
    for i in range(n + 1):
        t = i / n
        a = TAU * turns * t
        r = r0 + (r1 - r0) * t
        pts.append((r * math.cos(a), r * math.sin(a)))
    return extrude(name, stroke(pts, w), z0, z1, (m, m), 0.005, 0)


def build():
    parts = []

    # ---- Platina: disco con perlage, resaltes y rubies del tren -------------
    prof = fillet([(0.35, 1.5), (12.9, 1.5), (13.0, 1.2), (13.5, 1.2), (13.5, 0.45), (13.2, 0.45), (13.2, 0.1), (0.35, 0.1)], 0.06, 2)
    plate = lathe("plate", prof, ["steel_brushed"], 160)
    for p in plate.data.polygons:
        if p.normal.z < -0.9 and p.center.z < 0.3:
            p.material_index = 0
    plate.data.materials.append(mat("perlage"))
    for p in plate.data.polygons:
        if abs(p.normal.z) > 0.95:
            p.material_index = 1
    bits = [plate]
    for c, r in ((q(1, 1170, 530), 1.1), (q(2, 552, 785), 0.7), ((3.4, -7.2), 0.9), ((8.4, 5.2), 1.2), ((-8.3, -6.2), 0.9)):
        bits.append(cyl("post", r, 0.1, -0.35, ("steel_brushed", "steel_polished"), c, 36))
    for c in ((4.6, 9.8), (-10.2, 5.6), (10.6, -4.4), (-4.2, -11.2)):
        bits.append(screw(c, 0.75, -0.12, 25))
    # Caras frontales: ejes que atraviesan la esfera
    for c, r in (((0, 0), 0.62), (MINUTE, 0.22), (SECOND, 0.22), ((0, -6.75), 0.22)):
        bits.append(cyl("post", r, 1.5, 2.3, ("steel_polished", "steel_polished"), c, 24, 0.03))
    parts.append(finish(join("mv_plate", bits), 30))

    # ---- Barrilete y tren de ruedas ------------------------------------------
    barrel_c = (6.3, 6.1)
    b = [gear("b", 78, 5.1, 0.22, -0.55, -0.85, "gold", 0),
         lathe("b", fillet([(0, -0.55), (4.55, -0.55), (4.55, 0.02), (0, 0.02)], 0.12, 3), ["gold"], 96),
         lathe("b", fillet([(0, -0.95), (0.8, -0.95), (0.8, -0.5), (0, -0.5)], 0.05, 2), ["steel_polished"], 36)]
    o = join("mv_barrel", b)
    o.location = (*barrel_c, 0)
    parts.append(finish(o, 30, polar=True))

    def wheel(name, c, teeth, r, z0, z1, spokes, pinion=0.55, arbor=(0.05, -1.0), m="gold", solid=None, rim=0.42, depth=0.16, hub=0.6):
        w = [gear("w", teeth, r, depth, z0, z1, m, spokes, rim=rim, hub=hub)]
        w.append(gear("w", 12, pinion, 0.16, z0, z0 + 0.45, "steel_polished", 0, bevel=0.02))
        w.append(lathe("w", fillet([(0, arbor[0]), (0.17, arbor[0]), (0.17, arbor[1]), (0, arbor[1])], 0.04, 1), ["steel_polished"], 20))
        w.append(lathe("w", fillet([(0, z1 - 0.14), (hub * 0.8, z1 - 0.14), (hub * 0.86, z1), (0, z1)], 0.03, 2), [m], 32))
        if solid:
            w += solid
        ob = join(name, w)
        ob.location = (c[0], c[1], 0)
        return finish(ob, 30, polar=True)

    parts.append(wheel("mv_center_wheel", (0.0, 0.0), 80, 4.1, -0.35, -0.55, 5, arbor=(0.1, -0.9)))
    parts.append(wheel("mv_third_wheel", (-3.75, -3.1), 72, 3.2, -0.62, -0.80, 5, arbor=(0.1, -0.95)))
    parts.append(wheel("mv_fourth_wheel", SECOND, 70, 2.9, -0.30, -0.48, 5, arbor=(0.1, -2.5)))
    parts.append(wheel("mv_escape_wheel", q(2, 390, 625), 24, 1.75, -0.5, -0.66, 4, pinion=0.42, depth=0.34, rim=0.2, hub=0.36, arbor=(0.1, -0.95)))

    # ---- Puente base con Cotes de Geneve --------------------------------------
    R, cut = 13.2, 6.35
    bx, by = BALANCE
    d = math.hypot(bx, by)
    aa = (R * R - cut * cut + d * d) / (2 * d)
    hh = math.sqrt(max(R * R - aa * aa, 0))
    th = math.atan2(by, bx)
    spread = math.atan2(hh, aa)
    outer = arc((0, 0), R, th + spread, th - spread + TAU, 150)
    phi = math.pi - math.atan2(hh, d - aa) if d > aa else math.atan2(hh, aa - d)
    inner = arc(BALANCE, cut, th - phi, th - (TAU - phi), 72)
    holes = [circle(r * PX, 28, q(*c)) for c, r in (
        ((1, 290, 690), 62), ((3, 262, 95), 55), ((3, 292, 425), 62), ((3, 560, 330), 60),
        ((3, 690, 560), 52), ((4, 660, 850), 40), ((4, 545, 890), 30), ((3, 1165, 825), 30))]
    # Separacion entre los puentes de barrilete, tren y cronografo
    for line in ([(4, 190, 600), (4, 260, 640), (4, 335, 668)], [(2, 640, 300), (2, 625, 430), (2, 660, 640), (2, 800, 740), (2, 960, 712)],
                 [(3, 100, 300), (3, 118, 470), (3, 180, 640), (3, 240, 700)]):
        pts = [p for p in catmull([q(*c) for c in line], 8)
               if math.hypot(*p) < R - 0.45 and math.dist(p, BALANCE) > cut + 0.4]
        holes.append(stroke(pts, 0.24))
    # Ningun hueco puede tocar el borde: rompe el relleno de la cara
    holes = [h for h in holes if all(math.hypot(*p) < R - 0.2 and math.dist(p, BALANCE) > cut + 0.2 for p in h)]
    bridge = [extrude("br", [fillet(outer + inner, 0.12, 2)] + holes, -0.95, -1.9, ("rhodium", "steel_polished"), 0.10, 2)]
    for n, x, y, r, a in ((2, 770, 585, 62, 20), (1, 280, 515, 68, -5), (1, 418, 703, 60, -35), (4, 562, 455, 64, 15),
                          (4, 665, 738, 56, 70), (4, 960, 195, 45, -80), (3, 215, 515, 42, 0), (4, 220, 735, 42, 40), (4, 825, 650, 65, -45)):
        c = q(n, x, y)
        if math.hypot(*c) + r * PX < 13.1:
            bridge.append(screw(c, r * PX, -2.16, a))
    for n, x, y, r in ((2, 552, 785, 36), (4, 335, 295, 36), (1, 785, 1240, 26)):
        bridge.append(jewel(q(n, x, y), r * PX, -1.93, True))
    parts.append(finish(join("mv_bridge", bridge), 30))

    # ---- Volante -------------------------------------------------------------
    rim_o, rim_i = 5.55, 5.05
    loops = [circle(rim_o, 140)]
    for i in range(4):
        a0 = math.pi / 4 + i * math.pi / 2
        do, di = math.asin(0.21 / rim_i), math.asin(0.21 / 0.75)
        loops.append(fillet(arc((0, 0), rim_i, a0 + do, a0 + math.pi / 2 - do, 26) + arc((0, 0), 0.75, a0 + math.pi / 2 - di, a0 + di, 5), 0.12, 2))
    bal = [extrude("bal", loops, -1.55, -2.0, ("gold", "gold"), 0.07, 1)]
    for i in range(4):
        a = i * math.pi / 2
        lug = extrude("bal", fillet(rect(-0.42, 4.55, 0.42, 5.2), 0.12, 2), -1.55, -2.0, ("gold", "gold"), 0.05)
        pin = lathe("bal", fillet([(0, 0), (0.17, 0), (0.17, 0.62), (0, 0.62)], 0.04, 1), ["steel_polished"], 16)
        pin.data.transform(Matrix.Translation((0, 4.55, -1.78)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
        for x in (lug, pin):
            x.data.transform(Matrix.Rotation(a, 4, "Z"))
            bal.append(x)
    bal.append(lathe("bal", fillet([(0, 0.0), (0.28, 0.0), (0.34, -1.0), (0.75, -1.35), (0.75, -2.05), (0.3, -2.3), (0.14, -2.75), (0, -2.75)], 0.05, 2), ["steel_polished"], 32))
    o = join("mv_balance", bal)
    o.location = (*BALANCE, 0)
    parts.append(finish(o, 30, polar=True))
    o = spiral("mv_hairspring", 0.45, 3.0, 11, 0.05, -1.18, -1.36, "silicon")
    o.location = (*BALANCE, 0)
    parts.append(finish(o, 40))

    # ---- Puente del volante -----------------------------------------------------
    cock = Q(1, [(385, 318), (440, 285), (520, 232), (640, 172), (760, 126), (903, 96), (930, 185), (985, 278), (1055, 350), (1120, 392),
                 (1200, 420), (1260, 500), (1260, 570), (1200, 640), (1120, 640), (1030, 578), (950, 535), (850, 480), (700, 424), (560, 396), (455, 380), (408, 352)])
    ck = [extrude("ck", fillet(cock, 0.28, 3), -2.55, -3.2, ("rhodium", "steel_polished"), 0.10, 2)]
    # Pie del puente
    ck.append(extrude("ck", fillet(Q(1, [(410, 318), (520, 240), (640, 180), (760, 136), (890, 110), (920, 200), (940, 300), (700, 400), (560, 380), (455, 365)]), 0.3, 2), -1.9, -2.6, ("steel_brushed", "steel_polished"), 0.04))
    ring_c = BALANCE
    ck.append(lathe("ck", fillet([(1.02, 0.02), (1.72, 0.02), (1.82, -0.04), (1.82, -0.42), (1.02, -0.42)], 0.06, 2), ["steel_brushed"], 72))
    ck[-1].data.transform(Matrix.Translation((ring_c[0], ring_c[1], -3.2)))
    ear = Q(2, [(300, 445), (345, 470), (405, 470), (452, 500), (452, 545), (400, 575), (345, 580), (300, 620)])
    ck.append(extrude("ck", fillet(ear, 0.2, 3), -3.22, -3.6, ("steel_brushed", "steel_polished"), 0.07, 2))
    ck.append(cyl("ck", 0.32, -3.3, -3.68, ("steel_brushed", "steel_polished"), q(2, 392, 520), 28))
    ck.append(lathe("ck", fillet([(0.60, -0.05), (0.92, -0.05), (0.98, -0.12), (0.98, 0.1), (0.60, 0.1)], 0.03, 2), ["gold"], 48))
    ck[-1].data.transform(Matrix.Translation((ring_c[0], ring_c[1], -3.42)))
    ck.append(jewel(BALANCE, 0.52, -3.46, False))
    ck.append(screw(q(1, 720, 232), 62 * PX, -3.36, 0))
    parts.append(finish(join("mv_cock", ck), 30))

    # ---- Puente de cronografo (Omega 3861) ----------------------------------------
    cb = Q(1, [(420, 432), (540, 442), (640, 470), (738, 502), (800, 572), (880, 650), (952, 705), (975, 800), (988, 890), (1015, 928),
               (1080, 945), (1114, 1005), (1104, 1075), (1045, 1112), (985, 1104), (938, 1066), (880, 1020), (800, 960), (742, 912), (695, 900),
               (655, 925), (640, 975), (622, 1050), (582, 1100), (535, 1110), (480, 1086), (452, 1030), (446, 965), (425, 935), (370, 905),
               (330, 885), (322, 845), (342, 800), (402, 772), (470, 742), (497, 692), (490, 640), (450, 590), (408, 540), (384, 490), (392, 450)])
    ch = [extrude("cb", chaikin(cb, 2), -3.0, -3.6, ("rhodium", "steel_polished"), 0.11, 2)]
    ch.append(cyl("cb", 0.7, -1.9, -3.05, ("steel_brushed", "steel_polished"), q(1, 672, 658), 32))
    ch.append(cyl("cb", 0.42, -1.9, -3.05, ("steel_brushed", "steel_polished"), q(1, 366, 822), 24))
    ch.append(screw(q(1, 672, 658), 58 * PX, -3.76, 90))
    for x, y, r in ((366, 822, 22), (643, 503, 22)):
        ch.append(cyl("cb", r * PX, -3.4, -3.78, ("steel_polished", "steel_polished"), q(1, x, y), 24, 0.06))
    ch.append(jewel(q(3, 537, 140), 44 * PX, -3.64))
    ch.append(jewel(q(3, 1025, 140), 44 * PX, -3.64))
    ch.append(jewel(q(1, 785, 880), 33 * PX, -3.62, False))
    ch.append(cyl("cb", 40 * PX, -3.3, -3.63, ("gold", "gold"), q(3, 895, 57), 32, 0.03))
    parts.append(finish(join("mv_chrono_bridge", ch), 30))

    # ---- Ruedas del cronografo ---------------------------------------------------
    o = [gear("mw", 32, 2.52, 0.42, -2.5, -2.78, "gold", 0, bevel=0.05),
         lathe("mw", fillet([(0, -2.6), (1.55, -2.6), (1.7, -2.9), (1.95, -2.9), (1.95, -2.55), (0, -2.55)], 0.05, 2), ["gold"], 64),
         lathe("mw", fillet([(0, -1.9), (0.2, -1.9), (0.2, -3.3), (0, -3.3)], 0.03, 1), ["steel_polished"], 20)]
    o = join("mv_minute_wheel", o)
    o.location = (*MINUTE, 0)
    parts.append(finish(o, 30, polar=True))

    heart = [((0.55 + 0.75 * abs(math.sin(a / 2))) * math.cos(a), (0.55 + 0.75 * abs(math.sin(a / 2))) * math.sin(a)) for a in [TAU * i / 60 for i in range(60)]]
    parts.append(wheel("mv_chrono_wheel", (0, 0), 130, 3.15, -2.15, -2.35, 4, arbor=(0.1, -3.2), rim=0.62, depth=0.11, hub=1.25,
                       solid=[extrude("h", heart, -2.42, -2.72, ("steel_polished", "steel_polished"), 0.05)]))
    parts.append(wheel("mv_coupling_wheel", SECOND, 96, 3.12, -2.62, -2.84, 5, arbor=(-2.0, -3.0), rim=0.5, depth=0.17, hub=0.95,
                       solid=[lathe("h", fillet([(0.2, -2.84), (0.62, -2.84), (0.62, -3.0), (0.4, -3.12), (0.2, -3.12)], 0.04, 2), ["gold"], 40)]))
    parts.append(wheel("mv_drive_wheel", DRIVE, 64, 2.25, -2.4, -2.6, 5, arbor=(-1.9, -2.9), rim=0.34, depth=0.17, hub=0.5))

    # ---- Puente triangular -------------------------------------------------------
    tri = Q(4, [(258, 440), (262, 405), (288, 378), (328, 368), (372, 388), (470, 482), (582, 580), (566, 640), (480, 712), (380, 778), (345, 768), (328, 715), (335, 640), (318, 545), (280, 495)])
    t = [extrude("t", fillet(tri, 0.18, 3), -2.95, -3.4, ("steel_brushed", "steel_polished"), 0.09, 2),
         cyl("t", 0.7, -1.9, -3.0, ("steel_brushed", "steel_polished"), q(4, 440, 660), 28),
         jewel(DRIVE, 34 * PX, -3.44), screw(q(4, 452, 640), 38 * PX, -3.52, 90)]
    parts.append(finish(join("mv_clutch_bridge", t), 30))

    # ---- Palancas de acero ---------------------------------------------------------
    hammer = Q(3, [(140, -240), (160, -272), (200, -290), (245, -262), (246, -140), (226, -10), (220, 80), (230, 132), (275, 185), (312, 235), (388, 290), (396, 350),
                   (440, 430), (500, 456), (560, 445), (610, 405), (670, 315), (715, 220), (760, 95), (855, 150), (800, 215), (750, 280), (728, 335), (745, 368),
                   (825, 392), (826, 414), (740, 425), (660, 445), (638, 480), (650, 540), (760, 640), (850, 745), (836, 780), (815, 802), (830, 860), (800, 912),
                   (740, 930), (690, 900), (680, 850), (690, 790), (680, 710), (640, 620), (560, 560), (450, 510), (380, 510), (300, 550), (245, 595), (230, 580),
                   (240, 530), (275, 455), (345, 468), (357, 440), (345, 375), (290, 330), (180, 280), (90, 265), (60, 220), (55, 100), (75, -20), (110, -160)])
    h = [extrude("h", chaikin(hammer, 1), -2.0, -2.42, ("steel_dark", "steel_polished"), 0.07, 1),
         screw(q(3, 205, 215), 70 * PX, -2.78, 42),
         lathe("h", fillet([(0.22, -2.42), (0.7, -2.42), (0.7, -2.72), (0.5, -2.82), (0.22, -2.82)], 0.04, 2), ["gold"], 40),
         cyl("h", 24 * PX, -2.3, -2.75, ("steel_polished", "steel_polished"), q(1, 195, 645), 24, 0.05)]
    h[2].data.transform(Matrix.Translation((*q(3, 748, 843), 0)))
    parts.append(finish(join("mv_hammer", h), 30))

    lever = Q(4, [(880, 45), (900, 5), (940, -6), (976, 20), (980, 62), (946, 112), (936, 200), (902, 300), (852, 400), (835, 470), (828, 525), (786, 582), (700, 632),
                  (600, 730), (480, 822), (350, 892), (270, 918), (172, 912), (165, 880), (230, 838), (330, 800), (420, 768), (540, 690), (620, 590), (648, 520), (662, 460), (702, 418), (790, 340), (850, 230), (874, 140)])
    l = [extrude("l", chaikin(lever, 2), -2.0, -2.45, ("steel_dark", "steel_polished"), 0.08, 1),
         screw(q(4, 745, 495), 70 * PX, -2.82, 90), cyl("l", 26 * PX, -2.3, -2.62, ("steel_polished", "steel_polished"), q(4, 930, 47), 28)]
    parts.append(finish(join("mv_coupling_lever", l), 30))

    block = Q(3, [(780, 220), (812, 214), (835, 300), (842, 370), (866, 420), (960, 441), (1060, 441), (1102, 490), (1150, 580), (1130, 615), (1040, 592), (960, 560), (850, 512), (790, 480), (768, 440), (786, 380), (775, 300)])
    cam = Q(3, [(915, 640), (940, 625), (1050, 620), (1068, 650), (1085, 720), (1130, 830), (1120, 870), (1060, 885), (1000, 892), (940, 905), (880, 900), (855, 850), (850, 805), (884, 790), (892, 740), (925, 690)])
    oper = Q(3, [(445, 690), (470, 655), (510, 650), (550, 660), (620, 630), (660, 680), (685, 740), (670, 790), (600, 822), (560, 850), (520, 900), (470, 905), (445, 870), (460, 800), (470, 740)])
    spring = catmull(Q(3, [(500, 665), (480, 610), (440, 570), (370, 548), (300, 575), (255, 640), (265, 730), (320, 815), (380, 850), (450, 838)]), 6)
    k = [extrude("k", fillet(block, 0.16, 2), -1.95, -2.3, ("steel_brushed", "steel_polished"), 0.07, 1),
         extrude("k", fillet(cam, 0.12, 2), -1.95, -2.5, ("steel_dark", "steel_polished"), 0.08, 1),
         extrude("k", fillet(oper, 0.2, 2), -1.95, -2.35, ("steel_brushed", "steel_polished"), 0.07, 1),
         extrude("k", stroke(spring, 0.2), -1.95, -2.2, ("steel_polished", "steel_polished"), 0.03, 0),
         screw(q(3, 1022, 510), 70 * PX, -2.66, 52), screw(q(3, 992, 773), 75 * PX, -2.86, 55), screw(q(3, 590, 730), 70 * PX, -2.7, -55),
         cyl("k", 24 * PX, -2.2, -2.62, ("steel_polished", "steel_polished"), q(3, 817, 442), 24, 0.05),
         cyl("k", 22 * PX, -2.3, -2.62, ("steel_polished", "steel_polished"), q(3, 942, 880), 24, 0.05),
         cyl("k", 20 * PX, -2.2, -2.5, ("steel_polished", "steel_polished"), q(3, 490, 692), 24, 0.05)]
    side = Q(4, [(872, 385), (985, 382), (962, 480), (920, 560), (880, 580), (842, 550), (850, 470)])
    foot = Q(4, [(560, 772), (700, 640), (762, 760), (742, 822), (650, 880), (575, 872)])
    k.append(extrude("k", fillet(side, 0.16, 2), -1.92, -2.2, ("steel_dark", "steel_polished"), 0.06, 1))
    k.append(extrude("k", fillet(foot, 0.16, 2), -1.92, -2.12, ("steel_brushed", "steel_polished"), 0.06, 1))
    k.append(screw(q(4, 890, 455), 48 * PX, -2.5, -50))
    # Muelle de rueda y excentrica superior
    k.append(lathe("k", fillet([(0.55, -2.0), (1.12, -2.0), (1.12, -2.4), (0.55, -2.4)], 0.05, 2), ["steel_brushed"], 48))
    k[-1].data.transform(Matrix.Translation((*q(2, 733, 775), 0)))
    k.append(screw(q(2, 733, 775), 44 * PX, -2.3, -50))
    parts.append(finish(join("mv_levers", k), 30))

    # Tija de remontuar
    stem = lathe("mv_stem", fillet([(0, 11.5), (0.62, 11.5), (0.62, 12.6), (0.42, 12.8), (0.42, 20.2), (0, 20.2)], 0.05, 2), ["steel_polished"], 28, axis="x")
    stem.data.transform(Matrix.Translation((0, 0, -0.9)))
    parts.append(finish(stem, 30))
    return parts
