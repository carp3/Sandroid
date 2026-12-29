"""Compact sand table (mm). Builds SolidCraft command scripts.
  python3 table.py assembly SHOULDER ELBOW out.json [--plain]   full layout (--plain: no belt teeth, faster)
  python3 table.py moving out.json                          jointed version, belts linked
  python3 table.py part NAME out.json                           one part, lying as it prints
Parts: shell tray elbow_drive lower_arm elbow_block upper_arm sleeve sleeves gear_spacer rail_test bearing_test test socket_test nut_test"""
import json, math, sys

# ---- sizes you may want to change ----
ARM = 41.0            # both arms; fixed by the 122 mm belt on 20T:20T
M1, M2 = 58.6, 36.8   # motor shafts from centre: 200 mm and 158 mm belts on 20T:60T
# ---- ball bearings: hole, outside, height ----
B_POST, B_ARM, B_ELBOW = (15, 21, 4), (25, 32, 4), (3, 8, 4)      # 6702ZZ, 6705ZZ, 693ZZ, two of each
POCKET = 0.15         # pockets are this much wider than the bearing: printed holes come out small
POST_HOLE = 12.3      # hole of the sleeve: fit it to your post
MAG_D, MAG_POCKET = 15.3, 4.8
ESP_W, ULN = 29.4, (35.6, 32.6)
SENSOR_HOLES = 15     # spacing of the two holes on the slot sensor
# ---- shell ----
R, WALL, FLOOR = 97.5, 1.2, 1.6
RI = R - WALL
TRAY_Z = 66.3; H = 79
# ---- layers ----
Z_A1, Z_A2 = 28.4, 42.0      # bearings of the elbow drive on the sleeve
Z_B1, Z_B2 = 36.9, 47.2      # bearings of the lower arm on the elbow drive
Z_C1, Z_C2 = 54.3, 58.3      # bearings of the upper arm, directly on each other, on the M3 x 16 elbow screw
Z_TAB = 47.8                 # shoulder tab, 1.8 thick: 2.4 mm below the upper fork, 2.2 mm above the motor pulley
Z_HEAD = 48.7                # the elbow screw points up: its head sits below this, then washer, 2.2 mm of block, washer, nut, bearings, nut
Z_EL = 28.0           # elbow drive flange
Z_SH = 36.4           # shoulder pulley flange
Z_ARM = 44.4; ARM_T = 7   # lower arm plate: thick, because its bending is multiplied by the full reach
Z_TOP = Z_ARM + ARM_T; Z_D = Z_TOP + .5; Z_UP = Z_TOP + 8.9; UP_T = 5.2
# ---- split lower arm: the elbow block slides in a V rail, two M3 x 25 screws push it away from the hub ----
RAIL = 0.15           # gap on each side of the rail: more if the block jams, less if it wobbles
Y_T, Z_T = 6.8, 47.7  # tension screws: sideways, height
X_ROOT, X_TIP, X_RAIL = 26, 21.8, 44     # solid part of the hub, where the screw tips push, end of the rails
B_IN, B_OUT = 14, 7   # block: from the elbow inwards and outwards
FACE2, FACE1 = 20.2, 28.6     # motor shaft faces
SOCK, SOCK_Z = 298, 16   # power jack: direction and height
Z_CONE = 46.6         # centre pivot: straight below, 45 degree cone above
S1, S2 = 45, 90       # sensor directions (shoulder, elbow)

cmds = []; PLAIN = False; FLIP = None; n = 0
rad = math.radians
pol = lambda r, d: (r*math.cos(rad(d)), r*math.sin(rad(d)))
od = lambda t: 2*t/math.pi - 0.508
def zmap(z, h): return z if FLIP is None else FLIP - z - h
def ymap(y): return y if FLIP is None else -y
def add(c, **p): cmds.append(dict(command=c, params=p))
def cyl(body, d, z, h, at=(0, 0), op="join"):
    p = dict(diameter=round(d, 4), height=round(h, 4), base=[round(at[0], 4), round(ymap(at[1]), 4), round(zmap(z, h), 4)], operation=op)
    p.update({"body_name": body} if op == "new" else {"targets": [body]}); add("solid.cylinder", **p)
def cone(body, d0, d1, z, h, at=(0, 0), op="join"):      # d0 at z, d1 at z+h
    if FLIP is not None: d0, d1 = d1, d0
    p = dict(diameter=round(d0, 4), top_diameter=round(d1, 4), height=round(h, 4), base=[round(at[0], 4), round(ymap(at[1]), 4), round(zmap(z, h), 4)], operation=op)
    p.update({"body_name": body} if op == "new" else {"targets": [body]}); add("solid.cone", **p)
def wall_cut(body, d, r0, l, pts):      # cut through a wall facing direction d; pts = (sideways, height)
    global n; n += 1; o = pol(r0, d)
    add("sketch.create", plane=dict(origin=[round(o[0], 4), round(o[1], 4), 0], x_dir=[round(-math.sin(rad(d)), 6), round(math.cos(rad(d)), 6), 0], y_dir=[0, 0, 1]), name=f"sk{n}")
    add("sketch.line", points=[[round(x, 4), round(y, 4)] for x, y in pts], closed=True); add("sketch.finish")
    add("solid.extrude", sketch=f"sk{n}", distance=l, operation="cut", targets=[body], name=f"ex{n}")
def along(body, d, r0, l, pts, op="join"):      # profile (sideways, height) pushed outwards in direction d
    global n; n += 1; o = pol(r0, d); f = 1 if FLIP is None else -1
    add("sketch.create", plane=dict(origin=[round(o[0], 4), round(o[1], 4), 0], x_dir=[round(-math.sin(rad(d)), 6), round(math.cos(rad(d)), 6), 0], y_dir=[0, 0, 1]), name=f"sk{n}")
    add("sketch.line", points=[[round(f*y, 4), round(z if FLIP is None else FLIP-z, 4)] for y, z in pts], closed=True); add("sketch.finish")
    p = dict(sketch=f"sk{n}", distance=round(l, 4), operation=op, name=f"ex{n}")
    p.update({"body_name": body} if op == "new" else {"targets": [body]}); add("solid.extrude", **p)
def rail(g=0, over=0):      # cross-section of the block; g = gap, over = longer above and below for the cut
    a, b, m = 10.6+g, 12+g, Z_ARM+ARM_T/2
    return [(-a, Z_ARM-over), (a, Z_ARM-over), (a, Z_ARM), (b, m), (a, Z_TOP), (a, Z_TOP+over), (-a, Z_TOP+over), (-a, Z_TOP), (-b, m), (-a, Z_ARM)] if over else [(-a, Z_ARM), (a, Z_ARM), (b, m), (a, Z_TOP), (-a, Z_TOP), (-b, m)]
def poly(body, pts, z, h, op="join"):
    global n; n += 1
    add("sketch.create", plane="XY", offset=round(zmap(z, h), 4), name=f"sk{n}")
    add("sketch.line", points=[[round(x, 4), round(ymap(y), 4)] for x, y in pts], closed=True)
    add("sketch.finish")
    p = dict(sketch=f"sk{n}", distance=round(h, 4), operation=op, name=f"ex{n}")
    p.update({"body_name": body} if op == "new" else {"targets": [body]}); add("solid.extrude", **p)
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def turned(pts, d):       # local x = radial, y = tangential
    c, s = math.cos(rad(d)), math.sin(rad(d)); return [(x*c-y*s, x*s+y*c) for x, y in pts]
def bar(a, b, w):
    dx, dy = b[0]-a[0], b[1]-a[1]; L = math.hypot(dx, dy); x, y = -dy/L*w/2, dx/L*w/2
    return [(a[0]+x, a[1]+y), (b[0]+x, b[1]+y), (b[0]-x, b[1]-y), (a[0]-x, a[1]-y)]
def arc(r, a, b, k=24): return [pol(r, a+(b-a)*i/k) for i in range(k+1)]
def pulley(body, teeth, z, h, at=(0, 0), op="join", phase=0):
    ro = od(teeth)/2
    if PLAIN: return cyl(body, 2*ro, z, h, at, op)
    rc = ro - 0.8 + 0.6
    g = [(-.78, math.sqrt(ro*ro-.78**2)), (-.6, rc), (-.42, rc-.42), (0, rc-.6), (.42, rc-.42), (.6, rc), (.78, math.sqrt(ro*ro-.78**2))]
    pts = []
    for i in range(teeth):
        a = rad(phase) - 2*math.pi*i/teeth
        pts += [(at[0]+t*math.cos(a)-r*math.sin(a), at[1]+t*math.sin(a)+r*math.cos(a)) for t, r in g]
    poly(body, pts, z, h, op)
def hull(a, ra, b, rb, k=28):
    dx, dy = b[0]-a[0], b[1]-a[1]; L = math.hypot(dx, dy); d = math.degrees(math.atan2(dy, dx)); t = math.degrees(math.acos((ra-rb)/L))
    f = lambda c, r, s, e: [(c[0]+x, c[1]+y) for x, y in arc(r, s, e, k)]
    return f(b, rb, d-t, d+t) + f(a, ra, d+t, d+360-t)
def slot(a, c, r):
    d = math.degrees(math.atan2(c[1]-a[1], c[0]-a[0]))
    return [(c[0]+x, c[1]+y) for x, y in arc(r, d-90, d+90, 16)] + [(a[0]+x, a[1]+y) for x, y in arc(r, d+90, d+270, 16)]
def bore(body, dia, l, at, z, ax):      # sideways hole
    zz = z if FLIP is None else FLIP - z
    add("solid.cylinder", diameter=dia, height=l, base=[round(at[0], 4), round(ymap(at[1]), 4), round(zz, 4)], axis=[ax[0], ymap(ax[1]), 0], operation="cut", targets=[body])
def belt(name, a, ta, b, tb, z):
    ra, rb = od(ta)/2, od(tb)/2
    poly(name, hull(a, ra+.7, b, rb+.7), z, 6, "new"); poly(name, hull(a, ra+.05, b, rb+.05), z-1, 8, "cut")

# ================= printed parts =================
def jack_hole(b, d, z):      # 11.6 mm round for the 5.5 x 2.1 mm barrel jack (about M11); cut-off pointed roof with a 5 mm bridge, hidden by the jack's 12.5 mm rim
    wall_cut(b, d, 91, 10, [(x, z+y) for x, y in arc(5.8, 135, 405, 40) + [(2.5, 5.7), (-2.5, 5.7)]])
def socket_test(b="Socket test"):      # same wall and hole as the shell
    poly(b, rect(94.3, -11, 97.5, 11), 0, 24, "new"); poly(b, rect(89, -11, 103, 11), 0, 2); jack_hole(b, 0, 13.5)
def motor_posts(b, d, r, top, z0=FLOOR-.5):      # screws sit 0.5 mm outside the ear centres: leaves a wall between nut and motor
    c = r + 8; side = lambda s, a, e: sorted((s*a, s*e))
    for s in (-1, 1):
        y0, y1 = side(s, 14.4, 23); poly(b, turned(rect(c-7, y0, c+7, y1), d), z0, top-z0)
    for s in (-1, 1):
        y0, y1 = side(s, 16.35, 19.65); q = turned(rect(c-4.1, y0, c+4.1, y1), d)
        poly(b, q, top-2.2, 3, "cut"); poly(b, q, top-11, 6, "cut")      # screw slot; a 0.3 mm skin stays as a bridge above the nut
        y0, y1 = side(s, 15.15, 20.95); poly(b, turned(rect(c-5.8, y0, c+15.8, y1), d), top-5.3, 2.8, "cut")      # nut pocket, open at the outer end
def nut_test(b="Nut test"):      # both posts of one motor on a thin strip
    poly(b, rect(-7, -23, 7, 23), 0, 1.6, "new"); motor_posts(b, 0, -8, 21.5, 1)
def shell(b="Shell"):
    cyl(b, 2*R, 0, H, op="new"); cyl(b, 2*RI, FLOOR, H, op="cut")
    # floor openings: lighter, and room for the low motor
    poly(b, rect(-66, -14.2, -27.5, 14.2), -1, 4, "cut")
    for a0, a1, r0, r1 in ((99, 155, 53.5, 86),):
        poly(b, arc(r1, a0, a1) + arc(r0, a1, a0), -1, 4, "cut")
    poly(b, arc(86, 62, 85) + arc(53.5, 85, 62), -1, 4, "cut")
    poly(b, rect(-10.5, -86, 10.5, -46), -1, 4, "cut")
    for x in (-36.5, 36.5): poly(b, rect(x-12, -56, x+12, -31), -1, 4, "cut")
    # ribs that carry the tray
    for a in range(15, 360, 60): poly(b, turned(rect(RI-3.3, -1.5, RI+.5, 1.5), a), FLOOR-.5, TRAY_Z-FLOOR+.5)
    # stiffening beams: tie both motors to the centre post so belt tension cannot tilt them
    for s in (-1, 1):
        y0, y1 = sorted((s*17, s*19.4)); poly(b, rect(-60, y0, 74, y1), FLOOR-.5, 14.9)
    poly(b, rect(-1.2, -18, 1.2, 18), FLOOR-.5, 14.9)
    # centre post
    cyl(b, 18, 0, Z_EL-.1); cyl(b, 12, Z_EL-1, Z_CONE-.4-Z_EL+1); cone(b, 12, 2, Z_CONE-.4, 5)
    # motor pillars: M3 nuts slide in from the outer end, the motors slide for belt tension
    for d, r, face in ((0, M1, FACE1), (180, M2, FACE2)): motor_posts(b, d, r, face - .8)
    # ESP32: chip side down, pins up, USB-C at the wall; ledges fit 25-29 mm boards, stop fits boards up to 53 mm
    w = ESP_W/2
    for s in (-1, 1):
        x0, x1 = sorted((s*(w-2.6), s*(w+1.6))); poly(b, rect(x0, -93, x1, -41), FLOOR-.5, 6.5)
        x0, x1 = sorted((s*w, s*(w+1.6))); poly(b, rect(x0, -93, x1, -41), FLOOR+5.5, 3.5)
    poly(b, rect(-w-1.6, -41, w+1.6, -39), FLOOR-.5, 10)
    wall_cut(b, 270, 92.3, 8, [(-7, FLOOR), (7, FLOOR), (7, 9.6), (1, 15.6), (-1, 15.6), (-7, 9.6)])      # USB-C plug opening, pointed roof
    # ULN2003 boards: four corner seats each
    for cx in (-36.5, 36.5):
        cy = -43.5; a, c = ULN[0]/2, ULN[1]/2
        for sx in (-1, 1):
            for sy in (-1, 1):
                X, Y = cx+sx*a, cy+sy*c; o = 1.6
                q = lambda u, v, p, r_: rect(min(u, p), min(v, r_), max(u, p), max(v, r_))
                poly(b, q(X+sx*o, Y+sy*o, X-sx*3, Y-sy*3), FLOOR-.5, 3.5)
                poly(b, q(X+sx*o, Y+sy*o, X-sx*7, Y), FLOOR-.5, 7.5); poly(b, q(X+sx*o, Y+sy*o, X, Y-sy*7), FLOOR-.5, 7.5)
    # barrel jack for 5 V: flat pad inside for the washer and nut
    poly(b, turned(rect(94.3, -10, 96.5, 10), SOCK), FLOOR-.5, SOCK_Z+10.5-FLOOR); jack_hole(b, SOCK, SOCK_Z)
    # zip ties: slots beside each board, joined by grooves under the floor so the ties do not touch the table; thicker floor above
    for x in (-36.5, 36.5):
        for y, y0, y1, g0, g1 in ((-63.5, -66.5, -56, -64.6, -55), (-23.4, -31, -20.4, -32, -22.3)):
            poly(b, rect(x-5, y0, x+5, y1), FLOOR-.5, 1.5)
            poly(b, rect(x-2.5, y-1.1, x+2.5, y+1.1), -1, 5, "cut"); poly(b, rect(x-2.2, g0, x+2.2, g1), -1, 2.2, "cut")
    # sensor plates: board screws on the inner side, forks point at the centre
    for d, r, zc in ((S1, 69.5, 47.0), (S2, 39.5, 28.5)):
        top = zc + 11.5
        poly(b, turned(rect(r, -12, r+2.6, 12), d), FLOOR-.5, top-FLOOR+.5)
        poly(b, turned(rect(r+2, -12, r+10, -9.4), d), FLOOR-.5, (zc-10)-FLOOR)
        poly(b, turned(rect(r+2, 9.4, r+10, 12), d), FLOOR-.5, (zc-10)-FLOOR)
        for s in (-1, 1):                                          # horizontal slots, bored through the plate
            z = zc+s*SENSOR_HOLES/2; wall_cut(b, d, r-1, 5, [(-10.05, z-1.65), (-3.15, z-1.65), (-3.15, z), (-5.35, z+2.2), (-7.85, z+2.2), (-10.05, z)])
def tray(b="Tray"):
    cyl(b, 2*95.5, TRAY_Z, 11.7, op="new"); cyl(b, 2*94.3, TRAY_Z+1.6, 12, op="cut")
def ring(b, d0, d1, z, h, at=(0, 0), op="new"):
    cyl(b, d1, z, h, at, op); cyl(b, d0, z-1, h+2, at, "cut")
def sleeve(b="Sleeve"):                      # stays on the post; collar carries the inner ring only
    cyl(b, B_POST[0]-.05, 27.9, 18, op="new"); cyl(b, 16.8, 27.9, Z_A1-27.9); cyl(b, POST_HOLE, 27, 20, op="cut")
def sleeves():                               # three hole sizes to try, marked with 1, 2, 3 notches
    for i, d in enumerate((12.1, 12.3, 12.5)):
        b, x = f"Sleeve {d}", 22*i
        cyl(b, B_POST[0]-.05, 27.9, 18, (x, 0), "new"); cyl(b, 16.8, 27.9, Z_A1-27.9, (x, 0)); cyl(b, d, 27, 20, (x, 0), "cut")
        for k in range(i+1): cyl(b, .9, Z_A1+17, 2, (x+pol(6.9, 90+25*k)[0], pol(6.9, 90+25*k)[1]), "cut")
def gear_spacer(b="Gear spacer"): ring(b, B_POST[0]+.2, 16.8, Z_A1+4, Z_A2-Z_A1-4)      # between the two inner rings
def elbow_drive(b="Elbow drive", ph=0):
    cyl(b, 41, Z_EL, 1, op="new"); poly(b, turned(rect(15, -3, 27.5, 3), ph), Z_EL, 1)
    pulley(b, 60, Z_EL+1, 7, phase=ph)
    cyl(b, 27.4, Z_EL+7.5, Z_B1-Z_EL-7.5); cyl(b, B_ARM[0]-.1, Z_EL+7, Z_TOP+.1-Z_EL-7)
    pulley(b, 20, Z_TOP, 7.7, phase=ph)                 # ends 1.2 mm below the upper arm, which passes over it
    d = B_POST[1]+POCKET
    cyl(b, d, Z_EL-1, Z_A2+4-Z_EL+1, op="cut"); cone(b, d+1.2, d, Z_EL, .6, op="cut")
    cone(b, 19, 0, Z_A2+4, 9.5, op="cut")               # ledge for the outer ring, then room for the tip of the post
def fork(b, sh, x0, op="join"):                         # root and the two rails; the block slides between them
    poly(b, turned(rect(x0, -15, X_RAIL, 15), sh), Z_ARM, ARM_T, op)
def fork_cuts(b, sh):
    along(b, sh, X_ROOT, X_RAIL-X_ROOT+1, rail(RAIL, 1), "cut")
    for s in (-1, 1): bore(b, 3.6, X_ROOT-X_TIP+1, turned([(X_TIP, s*Y_T)], sh)[0], Z_T, pol(1, sh))      # blind holes: the screw tips push on their ends
def lower_arm(b="Lower arm", sh=0):
    cone(b, 39.5, 37.3, Z_SH, 1.1, op="new"); pulley(b, 60, Z_SH+1, 7.2, phase=sh); cyl(b, 41, Z_ARM, ARM_T)
    fork(b, sh, 10)
    d = B_ARM[1]+POCKET
    cyl(b, d, Z_SH-1, Z_B1+4-Z_SH+1, op="cut"); cyl(b, 30, Z_SH-1, 17, op="cut"); cyl(b, d, Z_B2, 6, op="cut")
    fork_cuts(b, sh)
def elbow_block(b="Elbow block", sh=0, x=ARM):
    e = pol(x, sh); t = lambda p: turned([(x+u, v) for u, v in p], sh)
    along(b, sh, x-B_IN, B_IN+B_OUT, rail(), "new")
    for s in (-1, 1): poly(b, t([(B_OUT-3, s*12.5), (B_OUT+1, s*12.5), (B_OUT+1, s*10.2), (B_OUT, s*10.2)]), Z_ARM-1, ARM_T+2, "cut")      # corners, clear of the motor pulley
    poly(b, bar(pol(x+B_OUT-1, sh), pol(x+18, sh), 6), Z_TAB, 1.8)      # tab for the shoulder sensor; needs support when printed
    cyl(b, 7.6, Z_ARM-1, Z_HEAD+.5-Z_ARM+1, e, "cut"); cyl(b, 3.2, Z_ARM-1, 10, e, "cut")      # screw head and washer from below; the hole is snug
    for s in (-1, 1):
        q = t([(-B_IN-1, s*Y_T)])[0]
        bore(b, 3.4, B_IN+B_OUT+2, q, Z_T, pol(1, sh))
        along(b, sh, x+B_OUT-2, 4, [(s*Y_T+u, Z_T+v) for u, v in arc(3.15, 0, 180)+[(-3.15, Z_ARM-1-Z_T), (3.15, Z_ARM-1-Z_T)]], "cut")      # head recess, open below
        poly(b, t(rect(-11.2, s*Y_T-2.85, -8.4, s*Y_T+2.85)), Z_ARM-1, Z_T+3.3-Z_ARM+1, "cut")       # nut drops in from below
def rail_test(b="Rail test"):                # short copy of the rails: slide the real elbow block in
    fork(b, 0, 19, "new"); fork_cuts(b, 0)
def upper_arm(b="Upper arm", e=(0, 0), d=0):
    m = (e[0]+pol(ARM, d)[0], e[1]+pol(ARM, d)[1])
    cyl(b, 17, Z_UP, UP_T, e, "new"); poly(b, bar(e, m, 16), Z_UP, UP_T); cyl(b, MAG_D+3.2, Z_UP, UP_T, m)
    pulley(b, 20, Z_D+.4, Z_UP-Z_D-.1, e, phase=d)
    cyl(b, 7.1, Z_D-1, 16, e, "cut"); cyl(b, B_ELBOW[1]+POCKET, Z_C1, 14, e, "cut")      # both bearings go in from above, onto a lip
    cyl(b, 10, Z_C2+4, 9, e, "cut")                                                      # room for the nut and its tool
    cyl(b, MAG_D, Z_UP-1, MAG_POCKET+1, m, "cut")                   # opens downwards, 0.4 mm skin on top
    return m
def bearing_test(b="Bearing test"):          # each bearing must push in by hand; the two big ones also fit over a stub
    cyl(b, 38, 0, 1.6, (0, 0), "new"); poly(b, rect(0, -19, 40, 19), 0, 1.6); cyl(b, 38, 0, 1.6, (40, 0))
    for x, (d0, d1, h), g in ((0, B_ARM, .1), (40, B_POST, .05)):
        cyl(b, d1+5, 1, 4, (x, 0)); cyl(b, d1+POCKET, 1.6, 6, (x, 0), "cut"); cyl(b, (d0+d1)/2+.6, 1.5, .6, (x, 0)); cyl(b, (d0+d1)/2+.6, 1.6, 6, (x, 0), "cut")
        cyl(b, d0-g, 1, 6, (x, 0)); cyl(b, d0-6, -1, 10, (x, 0), "cut")
    cyl(b, 13, 1, 4, (20, 13.5)); cyl(b, B_ELBOW[1]+POCKET, 1.6, 6, (20, 13.5), "cut"); cyl(b, 5, -1, 6, (20, 13.5), "cut")
def test():
    b = "Test plate"
    poly(b, rect(-9, -9, 50, 9), 0, 3, "new"); poly(b, rect(-9, 8, 50, 30), 0, 3)
    for x in (0, 41): cyl(b, 7, 2, 11, (x, 0))
    for x in (3, 38):
        poly(b, rect(x-4, 12, x+4, 26), 2, 13); poly(b, rect(x-1.3, 15, x+1.3, 23), 4, 12, "cut")
    cyl(b, MAG_D, .4, 5, (20.5, 19), "cut")
    for i, x in enumerate((-2, 20)):
        q = f"Test pulley {i+1}"; cyl(q, 17, 0, 1, (x, -24), "new"); pulley(q, 20, .8, 7.2, (x, -24)); cyl(q, 7+(.25, .35)[i], -1, 12, (x, -24), "cut")
        if i: cyl(q, 1.4, -1, 1.7, (x+7.3, -24), "cut")

# ================= bought parts =================
STEEL = ["Elbow screw", "Washer low", "Washer high", "Elbow nut low", "Elbow nut high", "Tension screw left", "Tension screw right", "Tension nut left", "Tension nut right"]
def motor(name, d, r, face):
    c = pol(r+8, d); s = pol(r, d)
    cyl(name, 28, face-19, 19, c, "new"); poly(name, turned(rect(r+8+10, -8.7, r+8+17, 8.7), d), face-17.2, 17.2)
    poly(name, turned(rect(r+8+16, -3.25, r+8+26.5, 3.25), d), face-2.35, 1.5)   # wires
    poly(name, turned(rect(r+8-3.5, -21, r+8+3.5, 21), d), face-.8, .8)
    cyl(name, 9, face-.5, 2, s); cyl(name, 5, face, 10, s)
    p = name+" pulley"; cyl(p, 16, face+2, 7.05, s, "new"); pulley(p, 20, face+9, 7, s); cyl(p, 16, face+16, 1, s); cyl(p, 5.02, face-1, 12, s, "cut")
def sensor(name, d, r, zc):
    poly(name, turned(rect(r-1.6, -10, r, 10), d), zc-11.5, 23, "new")
    for z in (zc-11, zc+5): poly(name, turned(rect(r-18, 0, r-1.5, 8), d), z, 6)
def assembly(sh, el):
    e = pol(ARM, sh)
    shell(); tray(); sleeve(); gear_spacer(); elbow_drive(ph=sh+el); lower_arm(sh=sh); elbow_block(sh=sh); m = upper_arm(e=e, d=sh+el)
    for q, (d0, d1, h), z, at in (("Bearing 6702 low", B_POST, Z_A1, (0, 0)), ("Bearing 6702 high", B_POST, Z_A2, (0, 0)), ("Bearing 6705 low", B_ARM, Z_B1, (0, 0)),
                                  ("Bearing 6705 high", B_ARM, Z_B2, (0, 0)), ("Bearing 693 low", B_ELBOW, Z_C1, e), ("Bearing 693 high", B_ELBOW, Z_C2, e)): ring(q, d0, d1, z, h, at)
    cyl("Elbow screw", 3, Z_HEAD, 16, e, "new"); cyl("Elbow screw", 5.7, Z_HEAD-1.65, 1.65, e)
    hexa = lambda q, z: (poly(q, [(e[0]+x, e[1]+y) for x, y in (pol(5.5/math.sqrt(3), sh+60*k) for k in range(6))], z, 2.4, "new"), cyl(q, 3, z-1, 5, e, "cut"))
    ring("Washer low", 3, 7, Z_HEAD, .5, e); ring("Washer high", 3, 7, Z_TOP, .5, e); hexa("Elbow nut low", Z_TOP+.5); hexa("Elbow nut high", Z_C2+4)
    for s, q in ((-1, "right"), (1, "left")):
        o = turned([(X_TIP, s*Y_T)], sh)[0]; h = turned([(X_TIP+25, s*Y_T)], sh)[0]
        for k, (dia, l, at) in enumerate(((3, 25, o), (5.7, 1.65, h))):
            p = dict(diameter=dia, height=l, base=[round(at[0], 4), round(at[1], 4), Z_T], axis=[*[round(v, 6) for v in pol(1, sh)], 0], operation="join" if k else "new"); p.update({"targets": [f"Tension screw {q}"]} if k else {"body_name": f"Tension screw {q}"}); add("solid.cylinder", **p)
        along(f"Tension nut {q}", sh, ARM-10.8, 2.4, [(s*Y_T+x, Z_T+y) for x, y in (pol(5.5/math.sqrt(3), 90+60*k) for k in range(6))], "new")
        bore(f"Tension nut {q}", 3, 6, turned([(ARM-13, s*Y_T)], sh)[0], Z_T, pol(1, sh))
    motor("Motor shoulder", 0, M1, FACE1); motor("Motor elbow", 180, M2, FACE2)
    belt("Belt 200", (0, 0), 60, pol(M1, 0), 20, Z_SH+1.5); belt("Belt 158", (0, 0), 60, pol(M2, 180), 20, Z_EL+1.5); belt("Belt 122", (0, 0), 20, e, 20, Z_D+.5)
    cyl("Magnet", 15, Z_UP+.2, 4.5, m, "new")
    add("solid.sphere", diameter=8, center=[round(m[0], 3), round(m[1], 3), TRAY_Z+1.6+4.05], operation="new", body_name="Ball")
    sensor("Sensor shoulder", S1, 69.45, 47); sensor("Sensor elbow", S2, 39.45, 28.5)
    z = FLOOR+6.02; y0 = -41.1-51.5                                  # chip side down, pins up
    poly("ESP32", rect(-14.25, y0, 14.25, -41.1), z, 1.65, "new"); poly("ESP32", rect(-4.82, y0-1.8, 4.82, y0+5.55), z-3.26, 3.4)
    poly("ESP32", rect(-9.8, y0+27, 9.8, -41.2), z-3.1, 3.2)
    for t in (-1, 1): x0, x1 = sorted((t*10.2, t*12.65)); poly("ESP32", rect(x0, y0+1.7, x1, y0+49.9), z+1.6, 20)      # pins with plugs
    # ULN2003 boards: 34.5 x 31.7, solder 1.8 below, parts and plugs above
    for i, x in enumerate((-36.5, 36.5)):
        q = f"Driver {i+1}"; z = FLOOR+3.02
        poly(q, rect(x-17.25, -43.5-15.85, x+17.25, -43.5+15.85), z, 1.6, "new"); poly(q, rect(x-13.2, -43.5-15.4, x+13.2, -43.5+12.75), z+1.5, 22); poly(q, rect(x-13.2, -43.5-15.3, x+13.2, -43.5+12.75), z-1.8, 1.9)
    q = "Power jack"; ax = [round(v, 5) for v in pol(1, SOCK)]+[0]
    for k, (dia, r0, l) in enumerate(((9.5, 83.1, 14.5), (10.7, 87.4, 10.2), (12.5, 97.6, 2), (14.5, 93.2, 1), (16.2, 90.6, 2.5), (5, 73, 10.5))):      # body, thread, rim, washer, nut, wires
        p = dict(diameter=dia, height=l, base=[*[round(v, 4) for v in pol(r0, SOCK)], SOCK_Z], axis=ax, operation="join" if k else "new"); p.update({"targets": [q]} if k else {"body_name": q}); add("solid.cylinder", **p)
    col = {"Shell": "#d8d2c4", "Tray": "#e8d5a8", "Elbow drive": "#2f8f83", "Lower arm": "#d9713c", "Upper arm": "#3d6fb6", "Sleeve": "#eeeeee", "Gear spacer": "#eeeeee", "Elbow block": "#e8a33d", **{k: "#9aa3ad" for k in STEEL},
           **{f"Bearing {k}": "#b9c2cc" for k in ("6702 low", "6702 high", "6705 low", "6705 high", "693 low", "693 high")},
           "Magnet": "#c02020", "Ball": "#b0b0b0", "ESP32": "#303540", "Driver 1": "#2d7d46", "Driver 2": "#2d7d46", "Sensor shoulder": "#252525", "Sensor elbow": "#252525",
           "Motor shoulder": "#8a97a5", "Motor elbow": "#8a97a5", "Motor shoulder pulley": "#c8c8c8", "Motor elbow pulley": "#c8c8c8", "Belt 200": "#111111", "Belt 158": "#111111", "Belt 122": "#111111", "Power jack": "#202020"}
    for b, c in col.items(): add("appearance.assign", bodies=[b], color=c)

# ================= moving version =================
def moving():
    """Joints and belt links. Shoulder angle = motor 1 / 3, upper arm direction = motor 2 / 3."""
    assembly(0, 0)
    comps = {"Frame": ["Shell", "Tray", "Motor shoulder", "Motor elbow", "Belt 200", "Belt 158", "Sensor shoulder", "Sensor elbow", "ESP32", "Driver 1", "Driver 2", "Power jack", "Sleeve", "Gear spacer", "Bearing 6702 low", "Bearing 6702 high"],
             "Motor 1 wheel": ["Motor shoulder pulley"], "Motor 2 wheel": ["Motor elbow pulley"], "Centre drive": ["Elbow drive", "Bearing 6705 low", "Bearing 6705 high"],
             "Arm 1": ["Lower arm", "Elbow block", "Belt 122", *STEEL], "Elbow axle": ["Bearing 693 low", "Bearing 693 high"], "Arm 2": ["Upper arm", "Magnet", "Ball"]}
    for c, bodies in comps.items():
        add("component.create", name=c, parent="root", activate=False); add("component.move_bodies", bodies=bodies, component=c)
    add("occurrence.ground", occurrence="Frame:1", grounded=True)
    def rev(name, a, b, x):
        o = lambda c: dict(occurrence=c, point=[x, 0, 0], z=[0, 0, 1])
        add("joint.create", type="revolute", name=name, flip=True, a=o(a), b=o(b))
    rev("Motor 1", "Frame", "Motor 1 wheel", M1); rev("Motor 2", "Frame", "Motor 2 wheel", -M2)
    rev("Shoulder", "Frame", "Arm 1", 0); rev("Centre", "Frame", "Centre drive", 0)
    # the axle keeps a fixed direction, so arm 2 follows the centre drive only, as the 1:1 arm belt makes it
    rev("Axle", "Arm 1", "Elbow axle", ARM); rev("Elbow", "Elbow axle", "Arm 2", ARM)
    for a, b, k in (("Motor 1", "Shoulder", 1/3), ("Shoulder", "Axle", -1), ("Motor 2", "Centre", 1/3), ("Centre", "Elbow", 1)):
        add("joint.motion_link", a=a, b=b, ratio=k)
    def study(name, path):                      # path: list of (radius, angle deg) -> both motors, continuous
        k1, k2 = [], []; last = None
        for i, (r, f) in enumerate(path):
            h = math.degrees(math.acos(max(-1, min(1, r/(2*ARM)))))
            a = [f-h, f+h]
            if last: a = [v+360*round((l-v)/360) for v, l in zip(a, last)]
            last = a; k1.append([i, round(3*a[0], 4)]); k2.append([i, round(3*a[1], 4)])
        add("motion.study", name=name, steps=len(path)-1, keys=[dict(joint="Motor 1", points=k1), dict(joint="Motor 2", points=k2)])
    add("motion.study", name="1 Only motor 1", steps=72, keys=[dict(joint="Motor 1", points=[[0, 0], [72, 1080]])])
    add("motion.study", name="2 Only motor 2", steps=72, keys=[dict(joint="Motor 2", points=[[0, 0], [72, 1080]])])
    add("motion.study", name="3 Both together", steps=72, keys=[dict(joint=j, points=[[0, 0], [72, 1080]]) for j in ("Motor 1", "Motor 2")])
    study("4 Spiral", [(82*(1-i/240), 360*5*i/240) for i in range(241)])
    study("5 Flower", [(53+27*math.cos(math.radians(6*1.5*i)), 1.5*i) for i in range(241)])

if __name__ == "__main__":
    a = sys.argv
    if a[1] == "assembly":
        PLAIN = "--plain" in a; assembly(float(a[2]), float(a[3])); out = a[4]; add("inspect.interference")
    elif a[1] == "moving": moving(); out = a[2]
    else:
        FLIP = {"lower_arm": Z_TOP, "elbow_block": Z_TOP, "rail_test": Z_TOP, "upper_arm": Z_UP+UP_T}.get(a[2]); globals()[a[2]](); out = a[3]
    json.dump(dict(commands=cmds), open(out, "w"))
