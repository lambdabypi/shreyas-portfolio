# blender/relay_ruin.py
# Generates the "Relay Ruin" world for the portfolio's 3D mode and exports it as glTF.
#
#   "E:/Blender/blender.exe" -b --factory-startup -P blender/relay_ruin.py -- public/assets/world/relay-ruin.glb
#
# Art pass (step 2): a sculpted floating island, masonry built from blocks and drums,
# ruined walls, pines and crystals. Colour lives in painted vertex colours (stone, moss,
# weathering, contact shadow), and ambient occlusion is baked into them with Cycles,
# so the browser needs no textures. Static meshes are merged per material to keep draw
# calls low; anything the website animates or lights keeps its own named object.
#
# The website reads these named empties from the file, so keep the names:
#   cam_<id>     where the camera stands for a station
#   look_<id>    what the camera looks at
#   beacon_<id>  where the floating pointer for a station sits
# Station ids: overview, about, projects, experience, skills, workshop, contact.
#
# Blender is Z-up; the glTF exporter converts to Y-up for the web.

import math
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "relay-ruin.glb"
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = scene.collection
TAU = math.tau


# ── Small maths helpers ──────────────────────────────────────────────────────
def clamp01(t):
    return max(0.0, min(1.0, t))


def smooth(e0, e1, x):
    t = clamp01((x - e0) / (e1 - e0))
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = clamp01(t)
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def sc(c, k):
    return tuple(x * k for x in c)


def n3(x, y, z):
    return noise.noise(Vector((x, y, z)))


def rnd(a):
    return random.uniform(-a, a)


def dist_to_segment(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-6)))
    return (a + ab * t - p).length


# ── Palette (linear colour) ──────────────────────────────────────────────────
STONE = (0.25, 0.235, 0.24)
STONE_WARM = (0.27, 0.23, 0.2)
STONE_DARK = (0.13, 0.125, 0.14)
MOSS = (0.06, 0.1, 0.045)
MOSS_LIGHT = (0.11, 0.15, 0.06)
GRASS = (0.055, 0.08, 0.045)
GRASS_LIGHT = (0.09, 0.115, 0.055)
DIRT = (0.1, 0.08, 0.065)
ROCK = (0.1, 0.092, 0.1)
ROCK_DEEP = (0.04, 0.036, 0.052)
METAL = (0.1, 0.105, 0.12)
RUST = (0.16, 0.075, 0.04)
BARK = (0.06, 0.045, 0.035)
NEEDLES = (0.03, 0.06, 0.045)
NEEDLES_LIGHT = (0.06, 0.09, 0.055)


# ── Materials ────────────────────────────────────────────────────────────────
def material(name, color=(1, 1, 1), emit=None, strength=0.0, rough=0.9, metal=0.0, painted=False):
    m = bpy.data.materials.new(name)
    if m.node_tree is None:  # Blender 5 materials come with a node tree
        m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if painted:  # base colour comes from the painted "Col" vertex colours
        vc = nt.nodes.new("ShaderNodeVertexColor")
        vc.layer_name = "Col"
        nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1)
        bsdf.inputs["Emission Strength"].default_value = strength
    return m


M = {
    "ground": material("Ground", painted=True, rough=1.0),
    "stone": material("Stone", painted=True, rough=0.92),
    "rock": material("Rock", painted=True, rough=1.0),
    "metal": material("Metal", painted=True, rough=0.45, metal=0.75),
    "bark": material("Bark", painted=True, rough=1.0),
    "needles": material("Needles", painted=True, rough=1.0),
    "conduit": material("Conduit", (0.04, 0.06, 0.16), emit=(0.25, 0.45, 1.0), strength=1.8),
    "holo": material("Holo", (0.04, 0.1, 0.2), emit=(0.25, 0.65, 1.0), strength=1.5),
    "violet": material("Violet", (0.06, 0.02, 0.14), emit=(0.5, 0.16, 1.0), strength=1.4),
    "crystal": material("Crystal", (0.05, 0.12, 0.16), emit=(0.3, 0.85, 1.0), strength=1.6, rough=0.2),
    "ember": material("Ember", (0.4, 0.15, 0.05), emit=(1.0, 0.38, 0.08), strength=2.6),
    "path": material("Path", (0.03, 0.05, 0.12), emit=(0.25, 0.45, 1.0), strength=0.8),
    "beam": material("Beam", (0.1, 0.15, 0.4), emit=(0.4, 0.55, 1.0), strength=4.0),
    "window": material("Window", (0.2, 0.12, 0.05), emit=(1.0, 0.6, 0.25), strength=2.0),
}
BANNER_COLORS = [(0.85, 0.3, 0.75), (0.25, 0.55, 1.0), (0.2, 0.8, 0.6), (1.0, 0.65, 0.2), (0.6, 0.6, 0.7)]
HOLO_COLORS = [(0.2, 0.85, 0.75), (1.0, 0.55, 0.2), (0.95, 0.35, 0.45), (0.3, 0.85, 0.45), (0.7, 0.45, 1.0), (0.4, 0.6, 1.0)]


# ── Painters: (world position, world face normal, local scaled position) -> colour ─
def p_stone(base=STONE, mossy=1.0, courses=None):
    """Weathered stone: tone noise, rain streaks, moss on tops and near the ground,
    contact shadow at the base. `courses` = (row height, block length) draws mortar."""

    def f(co, n, lc):
        v = n3(co.x * 0.7, co.y * 0.7, co.z * 0.7)
        c = mix(base, sc(base, 0.68), 0.5 + 0.5 * v)
        c = sc(c, 0.92 + 0.16 * n3(co.x * 3.1, co.y * 3.1, co.z * 3.1))
        if abs(n.z) < 0.5:
            c = mix(c, sc(c, 0.7), smooth(0.05, 0.6, n3(co.x * 2.2, co.y * 2.2, co.z * 0.22)))
            if courses:
                row_h, blk = courses
                row = math.floor(lc.z / row_h)
                fz = lc.z / row_h - row
                along = lc.x if abs(n.x) < abs(n.y) else lc.y
                fx = (along / blk + row * 0.5) % 1.0
                if fz < 0.07 or fx < 0.035:
                    c = sc(c, 0.55)
        moss = 0.0
        if n.z > 0.55:
            moss = smooth(-0.25, 0.3, n3(co.x * 0.9 + 5, co.y * 0.9, co.z * 0.9))
        moss = max(moss, smooth(1.1, 0.0, co.z) * smooth(-0.35, 0.25, n3(co.x * 1.3, co.y * 1.3, 7.0)))
        c = mix(c, mix(MOSS, MOSS_LIGHT, 0.5 + 0.5 * v), moss * mossy)
        return sc(c, 0.45 + 0.55 * smooth(-0.1, 1.5, co.z))

    return f


def p_metal(co, n, lc):
    v = n3(co.x * 1.5, co.y * 1.5, co.z * 1.5)
    c = mix(METAL, RUST, smooth(0.15, 0.7, v) * 0.7)
    return sc(c, 0.55 + 0.45 * smooth(-0.1, 1.2, co.z))


def p_rock(co, n, lc):
    v = n3(co.x * 0.5, co.y * 0.5, co.z * 0.5)
    c = mix(ROCK, sc(ROCK, 0.6), 0.5 + 0.5 * v)
    if n.z > 0.5:
        c = mix(c, mix(MOSS, MOSS_LIGHT, 0.5 + 0.5 * v), smooth(0.5, 0.85, n.z))
    elif n.z < -0.3:
        c = sc(c, 0.6)
    return c


def p_bark(co, n, lc):
    return sc(BARK, 0.8 + 0.3 * n3(co.x * 4, co.y * 4, co.z * 1.2))


def p_needles(co, n, lc):
    v = n3(co.x * 1.2, co.y * 1.2, co.z * 1.2)
    c = mix(NEEDLES, NEEDLES_LIGHT, 0.5 + 0.5 * v)
    return sc(c, 0.55 + 0.45 * clamp01(n.z * 0.5 + 0.5))


PAINTS = []  # (object, painter)


def paint_all():
    bpy.context.view_layer.update()
    for o, fn in PAINTS:
        me = o.data
        attr = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        mw = o.matrix_world
        rot = mw.to_3x3()
        rot_n = rot.inverted_safe().transposed()
        origin = mw.translation
        loc_rot = mw.to_quaternion().to_matrix().inverted_safe()
        for poly in me.polygons:
            nrm = (rot_n @ poly.normal).normalized()
            for li in poly.loop_indices:
                co = mw @ me.vertices[me.loops[li].vertex_index].co
                lc = loc_rot @ (co - origin)
                attr.data[li].color = (*fn(co, nrm, lc), 1.0)
        me.color_attributes.active_color = attr


# ── Mesh building ────────────────────────────────────────────────────────────
def xform(loc=(0, 0, 0), rot=(0, 0, 0), size=(1, 1, 1)):
    return Matrix.Translation(Vector(loc)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1.0))


class Mesh:
    """Collects primitives into one bmesh, then becomes a single object."""

    def __init__(self):
        self.bm = bmesh.new()

    def cube(self, size, loc, rot=(0, 0, 0), bevel=0.05, chip=0.0):
        verts = bmesh.ops.create_cube(self.bm, size=1.0, matrix=xform(loc, rot, size))["verts"]
        if chip:
            for v in verts:
                v.co += Vector((rnd(chip), rnd(chip), rnd(chip)))
        if bevel:
            edges = list({e for v in verts for e in v.link_edges})
            bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect="EDGES", profile=0.5)
        return verts

    def cyl(self, r1, r2, depth, loc, rot=(0, 0, 0), seg=12, size=(1, 1, 1)):
        return bmesh.ops.create_cone(
            self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=depth, matrix=xform(loc, rot, size)
        )["verts"]

    def ico(self, r, loc, sub=1, jitter=0.0, size=(1, 1, 1), rot=(0, 0, 0)):
        verts = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r, matrix=Matrix())["verts"]
        for v in verts:
            v.co *= 1 + rnd(jitter)
        m = xform(loc, rot, size)
        for v in verts:
            v.co = m @ v.co
        return verts

    def build(self, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, paint=None):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        o = bpy.data.objects.new(name, me)
        root.objects.link(o)
        o.location = loc
        o.rotation_euler = rot
        me.materials.append(mat)
        if parent:
            o.parent = parent
        if paint:
            PAINTS.append((o, paint))
        return o


def single(name, mat, loc, parent=None, paint=None, rot=(0, 0, 0)):
    """Helper for one-primitive objects: returns (Mesh, finisher)."""
    m = Mesh()
    return m, lambda: m.build(name, mat, loc, rot, parent, paint)


def finish(obj, name, mat, parent=None):
    obj.name = name
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def torus(name, major, minor, loc, mat, parent=None, rot=(0, 0, 0), seg=48):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=seg, minor_segments=8, location=loc, rotation=rot)
    return finish(bpy.context.active_object, name, mat, parent)


def plane(name, size, loc, mat, parent=None, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = (size[0], size[1], 1)
    return finish(o, name, mat, parent)


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.5
    e.location = loc
    if parent:
        e.parent = parent
    root.objects.link(e)
    return e


def group(name, center, face):
    """A station's parent: at `center`, rotated so its local -Y (the front) points along `face`."""
    g = empty(name, (center[0], center[1], 0))
    g.rotation_euler = (0, 0, math.atan2(face[0], -face[1]))
    return g


# Reusable pieces, added into a Mesh ------------------------------------------
def add_drum_pillar(m, x, y, h, r=0.6, z0=0.0, broken=True, seg=10):
    """A column of stacked drums on a square plinth; the top drum is snapped off."""
    m.cube((r * 3.2, r * 3.2, 0.45), (x, y, z0 + 0.22), rot=(0, 0, rnd(0.3)), bevel=0.06, chip=0.03)
    z = z0 + 0.45
    top = z0 + h
    while z < top - 0.2:
        dh = min(random.uniform(0.8, 1.25), top - z)
        verts = m.cyl(r, r, dh - 0.03, (x + rnd(0.05), y + rnd(0.05), z + dh / 2), rot=(rnd(0.03), rnd(0.03), random.random()), seg=seg)
        z += dh
        if broken and z >= top - 0.2:
            for v in verts:
                if v.co.z > z - 0.05:
                    v.co.z -= random.uniform(0.0, min(0.6, dh * 0.6))
    if not broken:
        m.cube((r * 2.8, r * 2.8, 0.4), (x, y, top + 0.2), bevel=0.06)


def add_block_pillar(m, x, y, h, w=1.8, z0=0.0):
    """A square column of stacked, slightly misaligned blocks with plinth and capital."""
    m.cube((w + 0.6, w + 0.6, 0.7), (x, y, z0 + 0.35), bevel=0.08, chip=0.04)
    z = z0 + 0.7
    while z < z0 + h - 0.3:
        dh = min(random.uniform(1.0, 1.5), z0 + h - z)
        m.cube((w, w, dh - 0.05), (x + rnd(0.06), y + rnd(0.06), z + dh / 2), rot=(0, 0, rnd(0.04)), bevel=0.07, chip=0.04)
        z += dh
    m.cube((w + 0.5, w + 0.5, 0.55), (x, y, z0 + h + 0.27), bevel=0.08, chip=0.04)


def add_wall(m, length, h, thick=1.0, broken=0.6, row_h=0.75, blk=1.4, seed=0.0):
    """A wall of block courses along local X, centred on the origin, with a broken top."""
    rows = max(1, int(h / row_h))
    for r in range(rows):
        z = r * row_h
        x = -length / 2 - (blk / 2 if r % 2 else 0)
        while x < length / 2 - 0.1:
            w = min(blk * random.uniform(0.8, 1.15), length / 2 - x)
            cx = x + w / 2
            # height profile: the wall crumbles toward one end and in noisy gaps
            limit = h * (1 - broken * smooth(-0.2, 1.0, n3(cx * 0.25 + seed, seed, 0.5) + 0.35 * (cx / length)))
            if z + row_h <= limit + 0.2 and w > 0.25:
                m.cube((w - 0.06, thick, row_h - 0.05), (cx, rnd(0.04), z + row_h / 2), bevel=0.05, chip=0.03)
            x += w


# ── Stations ─────────────────────────────────────────────────────────────────
STATIONS = {}
SIGHTLINES = []  # (camera xy, station xy): kept clear of scattered ruins
PATHS = []  # plaza -> station segments (flat ground, dirt paths)


def station(sid, center, face, dist=12.0, cam_h=5.0, look_h=2.2, beacon_h=6.0, fido=(5.0, 2.6)):
    face = Vector(face).normalized()
    c = Vector((center[0], center[1], 0))
    cam = c + Vector((face.x, face.y, 0)) * dist + Vector((0, 0, cam_h))
    empty(f"cam_{sid}", cam)
    empty(f"look_{sid}", c + Vector((0, 0, look_h)))
    empty(f"beacon_{sid}", c + Vector((0, 0, beacon_h)))
    STATIONS[sid] = c
    # where Fido sits: in front of the station, a little left as the camera sees it
    right = Vector((-face.y, face.x, 0))  # camera looks along -face; this is its right
    spot = c + Vector((face.x, face.y, 0)) * fido[0] - right * fido[1]
    empty(f"fido_{sid}", (spot.x, spot.y, 0))
    SIGHTLINES.append((Vector((cam.x, cam.y, 0)), c))
    PATHS.append((Vector((0, 0, 0)), c))
    # a glowing conduit from the plaza to the station
    d = Vector((c.x, c.y, 0))
    length = d.length - 8.5
    mid = d.normalized() * (6.9 + length / 2)
    m = Mesh()
    m.cube((0.14, length, 0.06), (0, 0, 0.03), bevel=0)
    m.build(f"Conduit_{sid}", M["path"], (mid.x, mid.y, 0), (0, 0, math.atan2(-d.x, d.y)))
    # kerb stones either side of the conduit
    m = Mesh()
    s = -length / 2
    while s < length / 2 - 0.5:
        w = random.uniform(0.9, 1.4)
        for side in (-1, 1):
            if random.random() < 0.85:
                m.cube((0.35, w - 0.1, 0.16), (side * 0.45, s + w / 2, 0.05), rot=(0, 0, rnd(0.05)), bevel=0.04)
        s += w
    m.build(f"Kerb_{sid}", M["stone"], (mid.x, mid.y, 0), (0, 0, math.atan2(-d.x, d.y)), paint=p_stone(STONE_DARK, 0.7))
    return group(f"Station_{sid}", center, face)


def inward(center):
    return (-center[0], -center[1])


# The Gate (About): faces out, toward the visitor arriving from the south ------
g = station("about", (0, -23), (0, -1), dist=15, cam_h=4.5, look_h=4.0, beacon_h=13.5, fido=(4.4, 2.8))
m = Mesh()
m.cube((12.5, 5.5, 0.45), (0, 0.6, 0.12), bevel=0.06)  # platform
m.cube((13.5, 1.1, 0.3), (0, -2.6, 0.06), bevel=0.05, chip=0.03)  # steps
m.cube((14.5, 1.1, 0.18), (0, -3.6, 0.0), bevel=0.05, chip=0.03)
for side in (-1, 1):
    add_block_pillar(m, side * 4.6, 0, 9.6, z0=0.35)
m.cube((4.4, 2.2, 1.5), (-3.9, 0, 11.35), rot=(0, 0.02, 0), bevel=0.08, chip=0.05)  # lintel, three blocks
m.cube((3.0, 2.5, 1.9), (0, 0, 11.4), bevel=0.08, chip=0.04)
m.cube((4.4, 2.2, 1.5), (3.9, 0, 11.15), rot=(0, 0.07, 0.03), bevel=0.08, chip=0.06)  # the cracked one sags
m.cube((1.8, 1.6, 1.1), (7.6, -2.2, 0.45), rot=(0.25, 0.18, 0.7), bevel=0.07, chip=0.08)  # fallen blocks
m.cube((1.1, 1.0, 0.8), (-7.4, -1.6, 0.3), rot=(0.1, 0.4, 0.3), bevel=0.06, chip=0.06)
m.cube((2.8, 0.9, 4.6), (0, 3.6, 2.6), bevel=0.06, chip=0.02)  # monolith behind the arch
m.cube((3.6, 1.6, 0.4), (0, 3.6, 0.45), bevel=0.06)
m.build("Gate_Stone", M["stone"], parent=g, paint=p_stone(STONE, 1.0))
plane("Gate_HoloPortrait", (1.7, 2.3), (0, 3.08, 2.9), M["holo"], g)
torus("Gate_Arc", 4.0, 0.07, (0, -0.1, 6.6), M["conduit"], g, rot=(math.pi / 2, 0, 0), seg=64)
m = Mesh()  # lantern posts flanking the steps
for side in (-1, 1):
    m.cyl(0.12, 0.1, 3.2, (side * 6.6, -3.2, 1.6), seg=6)
    m.cube((0.6, 0.6, 0.15), (side * 6.6, -3.2, 3.25), bevel=0.02)
m.build("Gate_Posts", M["metal"], parent=g, paint=p_metal)
m = Mesh()
for side in (-1, 1):
    m.ico(0.24, (side * 6.6, -3.2, 3.6), sub=1)
m.build("Gate_Lamps", M["holo"], parent=g)

# The Shrine Circle (Projects): six pedestals, each crowned with a hologram ----
c = (-16, -4)
g = station("projects", c, inward(c), dist=13, cam_h=6.5, look_h=1.6, beacon_h=7.0, fido=(4.2, 2.8))
m = Mesh()
m.cyl(2.8, 2.8, 0.3, (0, 0, 0.12), seg=24)
m.cyl(2.1, 2.0, 0.35, (0, 0, 0.42), seg=24)
for i in range(28):  # a ring of paving stones, some missing
    a = i / 28 * TAU
    if random.random() < 0.25:
        continue
    m.cube((1.25, 0.75, 0.14), (math.cos(a) * 7.4, math.sin(a) * 7.4, 0.02), rot=(0, 0, a + math.pi / 2 + rnd(0.08)), bevel=0.04, chip=0.03)
for i in range(6):
    a = i / 6 * TAU + math.pi / 6
    x, y = math.cos(a) * 5.5, math.sin(a) * 5.5
    m.cube((1.9, 1.9, 0.3), (x, y, 0.15), rot=(0, 0, a), bevel=0.05, chip=0.03)
    m.cyl(0.62, 0.55, 1.15, (x, y, 0.87), seg=10)
    m.cube((1.4, 1.4, 0.22), (x, y, 1.55), rot=(0, 0, a), bevel=0.05)
m.build("Shrine_Stone", M["stone"], parent=g, paint=p_stone(STONE_WARM, 0.8))
for i in range(6):
    a = i / 6 * TAU + math.pi / 6
    torus(f"Shrine_Glow{i}", 0.5, 0.025, (math.cos(a) * 5.5, math.sin(a) * 5.5, 1.68), M["conduit"], g, seg=32)
for i in range(6):
    a = i / 6 * TAU + math.pi / 6
    x, y = math.cos(a) * 5.5, math.sin(a) * 5.5
    holo = material(f"ShrineHolo{i}", sc(HOLO_COLORS[i], 0.15), emit=HOLO_COLORS[i], strength=0.9)
    hm = Mesh()
    hm.ico(0.48, (0, 0, 0), sub=1)
    hm.build(f"Shrine_Holo{i}", holo, (x, y, 2.45), parent=g)

# The Contract Hall (Experience): a wall of role banners ----------------------
c = (16, -5)
g = station("experience", c, inward(c), dist=14.0, cam_h=4.8, look_h=3.6, beacon_h=10.5, fido=(3.6, 2.2))
m = Mesh()
add_wall(m, 13.0, 6.8, thick=1.1, broken=0.35, seed=3.0)
m.build("Hall_Wall", M["stone"], (0, 2.2, 0), parent=g, paint=p_stone(STONE, 0.9))
m = Mesh()
add_block_pillar(m, -7, 1.6, 7.6, w=1.4)
add_block_pillar(m, 7, 1.6, 6.2, w=1.4)
m.cube((5.4, 1.7, 0.9), (-5.2, 1.6, 8.6), rot=(0, -0.03, 0), bevel=0.08, chip=0.05)  # surviving entablature
m.cube((13.8, 3.6, 0.3), (0, 0.6, 0.08), bevel=0.05, chip=0.02)  # floor
m.cube((1.5, 1.5, 1.4), (5.2, -2.6, 0.55), rot=(0.2, 0.5, 0.4), bevel=0.08, chip=0.07)  # rubble
m.cyl(0.65, 0.65, 2.4, (-4.6, -3.0, 0.62), rot=(0, math.pi / 2, 0.5), seg=10)  # fallen drum
m.build("Hall_Masonry", M["stone"], parent=g, paint=p_stone(STONE_DARK, 0.9))
m = Mesh()
m.cube((14.4, 0.3, 0.3), (0, 1.35, 6.35), bevel=0.03)
for i in range(5):
    m.cyl(0.05, 0.05, 0.5, (-5.2 + i * 2.6, 1.35, 6.05), seg=6)
m.build("Hall_Rail", M["metal"], parent=g, paint=p_metal)
for i, col in enumerate(BANNER_COLORS):
    bm_ = material(f"Banner{i}", sc(col, 0.3), emit=sc(col, 0.6), strength=0.35, rough=1.0)
    bm = bmesh.new()
    nx, nz = 6, 12
    grid = []
    for k in range(nz + 1):
        row = []
        for j in range(nx + 1):
            u = j / nx - 0.5
            w = k / nz
            z = 1.8 - w * 3.6
            if k == nz:  # swallowtail
                z += 0.5 * (1 - abs(u) * 2)
            y = 0.08 * math.sin(u * 7 + w * 3 + i) + 0.05 * w
            row.append(bm.verts.new((u * 1.5, y, z)))
        grid.append(row)
    for k in range(nz):
        for j in range(nx):
            bm.faces.new((grid[k][j], grid[k][j + 1], grid[k + 1][j + 1], grid[k + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(f"Hall_Banner{i}")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(f"Hall_Banner{i}", me)
    root.objects.link(o)
    o.location = (-5.2 + i * 2.6, 1.45, 4.05)
    o.parent = g
    me.materials.append(bm_)

# The Forge (Skills): anvil, brazier and floating skill runes -----------------
c = (13, 13)
g = station("skills", c, inward(c), dist=11, cam_h=4.5, look_h=1.8, beacon_h=7.0, fido=(3.2, 2.6))
m = Mesh()
m.cyl(4.6, 4.6, 0.18, (0, 0.6, 0.04), seg=20)
m.cyl(1.0, 1.25, 0.7, (3.2, 1.2, 0.35), seg=10)  # brazier stand
m.cyl(1.35, 0.75, 0.55, (3.2, 1.2, 0.95), seg=12)  # bowl
add_drum_pillar(m, -3.4, 2.2, 4.2, r=0.55)
add_drum_pillar(m, -1.0, 4.0, 2.2, r=0.5)
m.build("Forge_Stone", M["stone"], parent=g, paint=p_stone(STONE_WARM, 0.6))
m = Mesh()
m.cyl(0.85, 0.55, 0.9, (0, 0, 0.45), rot=(0, 0, math.pi / 4), seg=4)  # anvil
m.cube((2.2, 0.9, 0.45), (0, 0, 1.12), bevel=0.04)
m.cyl(0.42, 0.04, 1.1, (1.65, 0, 1.15), rot=(0, math.pi / 2, 0), seg=8)
m.cube((0.25, 0.25, 1.1), (-1.4, -0.9, 0.5), rot=(0, 0.35, 0), bevel=0.02)  # hammer leaning on it
m.cube((0.7, 0.4, 0.35), (-1.6, -0.9, 1.05), rot=(0, 0.35, 0), bevel=0.03)
for i in range(3):  # ingots
    m.cube((0.7, 0.3, 0.2), (-0.6 + i * 0.4, -1.6, 0.1 + (i % 2) * 0.2), rot=(0, 0, rnd(0.3)), bevel=0.03)
m.build("Forge_Metal", M["metal"], parent=g, paint=p_metal)
m = Mesh()
m.cyl(1.05, 1.05, 0.12, (0, 0, 0), seg=12)
for k in range(5):
    a = k / 5 * TAU
    m.cyl(0.32, 0.0, random.uniform(0.7, 1.3), (math.cos(a) * 0.45, math.sin(a) * 0.45, 0.45), rot=(rnd(0.25), rnd(0.25), 0), seg=5)
m.build("Forge_Fire", M["ember"], (3.2, 1.2, 1.25), parent=g)
for i in range(9):
    a = -0.9 + i * 0.22
    rm = Mesh()
    rm.cube((0.34, 0.34, 0.34), (0, 0, 0), bevel=0.04)
    rm.build(f"Forge_Rune{i}", M["violet"], (math.sin(a) * 3.2, math.cos(a) * 1.5 + 0.8, 2.6 + (i % 3) * 0.55), rot=(0.6, 0.4, i), parent=g)

# The Workshop (VR + Outreach): a glowing portal arch -------------------------
c = (-13, 15)
g = station("workshop", c, inward(c), dist=12, cam_h=4.0, look_h=3.4, beacon_h=8.5, fido=(2.4, 3.0))
PAINTS.append((torus("Workshop_Portal", 3.2, 0.3, (0, 1, 3.7), M["metal"], g, rot=(math.pi / 2, 0, 0), seg=64), p_metal))
torus("Workshop_PortalGlow", 2.88, 0.07, (0, 0.9, 3.7), M["violet"], g, rot=(math.pi / 2, 0, 0), seg=64)
plane("Workshop_Veil", (5.4, 5.4), (0, 1.05, 3.7), M["holo"], g)
m = Mesh()
for k in range(12):  # keystones around the ring, two lost
    if k in (2, 7):
        continue
    a = k / 12 * TAU
    m.cube((0.7, 1.1, 1.05), (math.cos(a) * 3.85, 1.0, 3.7 + math.sin(a) * 3.85), rot=(0, -a, 0), bevel=0.06, chip=0.04)
m.cube((1.4, 1.8, 0.9), (-3.4, 1.0, 0.45), bevel=0.06, chip=0.04)
m.cube((1.4, 1.8, 0.9), (3.4, 1.0, 0.45), bevel=0.06, chip=0.04)
m.cube((9.5, 3.2, 0.25), (0, 1.0, 0.06), bevel=0.05)
m.cube((1.0, 1.0, 0.7), (3.0, 2.6, 7.0 - 6.7), rot=(0.4, 0.3, 0.6), bevel=0.06, chip=0.06)  # a fallen keystone
add_drum_pillar(m, 5.2, 2.6, 3.2, r=0.5)
add_drum_pillar(m, -5.4, 3.0, 4.6, r=0.5)
m.build("Workshop_Stone", M["stone"], parent=g, paint=p_stone(STONE, 0.9))
m = Mesh()  # cables from the plinths to the ring
for side in (-1, 1):
    for k in range(6):
        t0 = k / 6
        x = side * (3.4 - t0 * 0.2)
        m.cyl(0.06, 0.06, 0.65, (x, 1.0, 0.9 + t0 * 3.6), seg=5)
m.build("Workshop_Cables", M["metal"], parent=g, paint=p_metal)

# The Signal Tower (Contact): a tower with a beam into the sky ----------------
c = (0, 25)
g = station("contact", c, inward(c), dist=27, cam_h=9.0, look_h=12.0, beacon_h=24.0, fido=(5.6, 3.2))
m = Mesh()
z = 0.0
for i in range(5):
    r1 = 2.6 - i * 0.24
    h = 3.8
    m.cyl(r1, r1 - 0.18, h, (0, 0, z + h / 2), rot=(0, 0, math.pi / 8), seg=8)
    m.cyl(r1 + 0.18, r1 + 0.18, 0.3, (0, 0, z + h), rot=(0, 0, math.pi / 8), seg=8)
    z += h
m.cyl(2.3, 2.3, 0.5, (0, 0, z + 0.25), rot=(0, 0, math.pi / 8), seg=8)
for k in range(8):  # crenels, one fallen
    if k == 5:
        continue
    a = k / 8 * TAU
    m.cube((0.7, 0.5, 0.7), (math.cos(a) * 1.95, math.sin(a) * 1.95, z + 0.85), rot=(0, 0, a), bevel=0.05, chip=0.04)
for k in range(4):  # buttresses
    a = k / 4 * TAU + math.pi / 4
    m.cube((0.9, 2.4, 3.0), (math.cos(a) * 2.9, math.sin(a) * 2.9, 1.3), rot=(0.35, 0, a + math.pi / 2), bevel=0.06, chip=0.05)
m.cube((7.5, 7.5, 0.3), (0, 0, 0.08), rot=(0, 0, math.pi / 8), bevel=0.06)
m.build("Tower_Stone", M["stone"], parent=g, paint=p_stone(STONE, 1.0))
TOWER_TOP = z
m = Mesh()
for i in range(1, 5):
    for k in (0, 2, 5):
        a = k / 8 * TAU + math.pi / 8 * 0
        r = 2.6 - i * 0.24 - 0.05
        m.cube((0.22, 0.25, 0.9), (math.cos(a) * r, math.sin(a) * r, i * 3.8 + 1.7), rot=(0, 0, a), bevel=0)
m.build("Tower_Windows", M["window"], parent=g)
torus("Tower_Ring", 1.9, 0.09, (0, 0, TOWER_TOP + 0.7), M["conduit"], g)
m = Mesh()
m.cyl(0.26, 0.26, 44, (0, 0, 0), seg=8)
m.build("Tower_Beam", M["beam"], (0, 0, TOWER_TOP + 22.6), parent=g)

# Overview: the camera's opening view, from beyond the gate
empty("cam_overview", (14, -72, 34))
empty("look_overview", (0, 0, 2))
empty("beacon_overview", (0, 0, 0))
empty("fido_overview", (1.6, -8.0, 0))


# ── Island ───────────────────────────────────────────────────────────────────
FLAT = [(Vector((0, 0, 0)), 10.5)] + [(s, 9.0) for s in STATIONS.values()]


def edge_radius(th):
    cx, cy = math.cos(th), math.sin(th)
    return 34 * (1 + 0.06 * n3(cx * 1.8, cy * 1.8, 0.7) + 0.025 * n3(cx * 6, cy * 6, 1.3))


def flat_dist(x, y):
    p = Vector((x, y, 0))
    d = min((p - c).length - r for c, r in FLAT)
    return min(d, min(dist_to_segment(p, a, b) - 1.6 for a, b in PATHS))


def ground_h(x, y):
    p = Vector((x, y, 0))
    mask = smooth(0.0, 5.0, flat_dist(x, y))
    bump = n3(x * 0.09, y * 0.09, 0.3) * 1.1 + n3(x * 0.3, y * 0.3, 2.1) * 0.3
    rim = smooth(24, 33, p.length) * 0.7
    return (bump * 0.8 + 0.3 + rim) * mask - 0.04


def p_ground(co, n, lc):
    if co.z > -0.9 and n.z > 0.35:
        v = n3(co.x * 0.08, co.y * 0.08, 0.5)
        v2 = n3(co.x * 0.4, co.y * 0.4, 1.5)
        c = mix(GRASS, GRASS_LIGHT, 0.5 + 0.5 * v2)
        path = 1 - smooth(1.0, 4.0, flat_dist(co.x, co.y) + 1.6) if flat_dist(co.x, co.y) < 3 else 0
        c = mix(c, DIRT, max(smooth(0.25, 0.7, v), path * 0.8))
        return sc(c, 0.85 + 0.25 * n3(co.x * 1.7, co.y * 1.7, 3.3))
    th = math.atan2(co.y, co.x)
    streak = n3(th * 7, 0.5, co.z * 0.12)
    c = mix(ROCK, ROCK_DEEP, smooth(-1.5, -24, co.z))
    c = sc(c, 0.8 + 0.3 * streak)
    if co.z > -3.0:
        c = mix(c, MOSS, smooth(-3.0, -0.6, co.z) * 0.7)
    return c


def build_island():
    seg = 112
    radii = [i * 1.5 for i in range(1, 23)]  # top surface rings, out to the rim
    under = [(1.0, -0.8), (1.02, -1.9), (0.98, -3.3), (0.9, -5.6), (0.8, -8.6), (0.66, -12.5), (0.5, -17), (0.35, -22), (0.22, -27), (0.11, -31.5)]
    bm = bmesh.new()
    centre = bm.verts.new((0, 0, ground_h(0, 0)))
    rings = []
    for r in radii:
        ring = []
        for s in range(seg):
            th = s / seg * TAU
            rr = r * edge_radius(th) / 34
            x, y = math.cos(th) * rr, math.sin(th) * rr
            ring.append(bm.verts.new((x, y, ground_h(x, y))))
        rings.append(ring)
    for fr, z in under:
        ring = []
        for s in range(seg):
            th = s / seg * TAU
            cx, cy = math.cos(th), math.sin(th)
            jit = 1 + 0.14 * n3(cx * 1.5, cy * 1.5, z * 0.15) * smooth(-1, -6, z) + 0.05 * n3(cx * 9, cy * 9, z * 0.4)
            rr = edge_radius(th) * fr * jit
            ring.append(bm.verts.new((cx * rr, cy * rr, z + 0.7 * n3(cx * 3, cy * 3, z * 0.2))))
        rings.append(ring)
    tip = bm.verts.new((0.8, -0.6, -36))
    for s in range(seg):
        bm.faces.new((centre, rings[0][s], rings[0][(s + 1) % seg]))
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for s in range(seg):
            bm.faces.new((a[s], b[s], b[(s + 1) % seg], a[(s + 1) % seg]))
    last = rings[-1]
    for s in range(seg):
        bm.faces.new((last[s], tip, last[(s + 1) % seg]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Island")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("Island", me)
    root.objects.link(o)
    me.materials.append(M["ground"])
    PAINTS.append((o, p_ground))


build_island()

# Floating chunks: flat mossy tops, long rocky undersides
for i in range(11):
    a = random.uniform(0, TAU)
    d = random.uniform(44, 66)
    r = random.uniform(1.6, 4.8)
    m = Mesh()
    verts = m.ico(r, (0, 0, 0), sub=2, jitter=0.22)
    for v in verts:
        if v.co.z > r * 0.3:
            v.co.z = r * 0.3 + rnd(0.08)
        elif v.co.z < 0:
            v.co.z *= 1.7
    m.build(f"FloatingRock{i}", M["rock"], (math.cos(a) * d, math.sin(a) * d, random.uniform(-14, 9)), rot=(rnd(0.15), rnd(0.15), random.random() * TAU), paint=p_rock)

# ── Plaza and the relay core ─────────────────────────────────────────────────
m = Mesh()
m.cyl(6.7, 6.5, 0.3, (0, 0, 0.0), seg=48)
m.build("Plaza_Base", M["stone"], paint=p_stone(STONE_DARK, 0.4))
m = Mesh()
for ring_r, count in ((2.2, 8), (3.6, 14), (5.0, 20), (6.1, 26)):
    for k in range(count):
        if random.random() < 0.08:
            continue
        a = (k + (0.5 if count % 4 else 0)) / count * TAU
        w = TAU * ring_r / count - 0.12
        m.cube((1.25, w, 0.14), (math.cos(a) * ring_r, math.sin(a) * ring_r, 0.2), rot=(rnd(0.02), rnd(0.02), a), bevel=0.04, chip=0.02)
m.cyl(1.4, 1.2, 0.9, (0, 0, 0.6), seg=12)
m.cyl(1.0, 0.8, 0.8, (0, 0, 1.4), seg=12)
m.build("Plaza_Tiles", M["stone"], paint=p_stone(STONE, 0.5))
torus("PlazaRing", 6.75, 0.08, (0, 0, 0.3), M["conduit"], seg=96)
m = Mesh()
m.ico(0.6, (0, 0, 0), sub=2)
m.build("Relay_Core", M["holo"], (0, 0, 3.2))
torus("Relay_RingA", 1.25, 0.05, (0, 0, 3.2), M["violet"])
torus("Relay_RingB", 1.6, 0.04, (0, 0, 3.2), M["conduit"], rot=(math.pi / 2, 0, 0))

# Plaza pillar ring, leaving every station's sightline open
for i in range(8):
    a = i / 8 * TAU + 0.2
    p = Vector((math.cos(a) * 9.6, math.sin(a) * 9.6, 0))
    if any(dist_to_segment(p, s0, s1) < 4.0 for s0, s1 in SIGHTLINES):
        continue
    m = Mesh()
    add_drum_pillar(m, 0, 0, random.uniform(2.5, 6.0), r=0.6)
    m.build(f"PlazaPillar{i}", M["stone"], (p.x, p.y, ground_h(p.x, p.y) - 0.1), paint=p_stone(STONE, 1.0))


# ── Scatter: ruined walls, pillars, boulders, pines, crystals ────────────────
def clear_spot(p, station_r=7.0, sight=4.5):
    if any((p - s).length < station_r for s in STATIONS.values()):
        return False
    if p.length < 12:
        return False
    return not any(dist_to_segment(p, a, b) < sight for a, b in SIGHTLINES)


placed = []


def free(p, gap):
    return all((p - q).length > gap for q in placed)


tries = 0
walls = 0
while walls < 7 and tries < 200:
    tries += 1
    a = random.uniform(0, TAU)
    d = random.uniform(18, 29)
    p = Vector((math.cos(a) * d, math.sin(a) * d, 0))
    if not clear_spot(p, 8.0, 5.5) or not free(p, 8):
        continue
    m = Mesh()
    add_wall(m, random.uniform(5, 9), random.uniform(2.2, 4.5), thick=0.9, broken=0.75, seed=walls * 4.1)
    m.build(f"RuinWall{walls}", M["stone"], (p.x, p.y, ground_h(p.x, p.y) - 0.15), rot=(0, 0, a + math.pi / 2 + rnd(0.4)), paint=p_stone(STONE, 1.0, courses=(0.75, 1.4)))
    placed.append(p)
    walls += 1

tries = 0
count = 0
while count < 12 and tries < 300:
    tries += 1
    a = random.uniform(0, TAU)
    d = random.uniform(12, 31)
    p = Vector((math.cos(a) * d, math.sin(a) * d, 0))
    if not clear_spot(p) or not free(p, 3.5):
        continue
    m = Mesh()
    if random.random() < 0.55:
        add_drum_pillar(m, 0, 0, random.uniform(1.5, 5.0), r=random.uniform(0.45, 0.65))
        m.build(f"Ruin{count}", M["stone"], (p.x, p.y, ground_h(p.x, p.y) - 0.15), paint=p_stone(STONE, 1.0))
    else:
        for k in range(random.randint(1, 3)):
            m.ico(random.uniform(0.5, 1.4), (rnd(1.2), rnd(1.2), 0.2), sub=2, jitter=0.25, size=(1, random.uniform(0.8, 1.2), random.uniform(0.55, 0.8)), rot=(random.random(), random.random(), random.random()))
        m.build(f"Boulder{count}", M["rock"], (p.x, p.y, ground_h(p.x, p.y)), paint=p_rock)
    placed.append(p)
    count += 1

tries = 0
pines = 0
while pines < 16 and tries < 400:
    tries += 1
    a = random.uniform(0, TAU)
    d = random.uniform(20, 31)
    p = Vector((math.cos(a) * d, math.sin(a) * d, 0))
    if not clear_spot(p, 7.5, 3.5) or not free(p, 2.6) or any(dist_to_segment(p, s, s + (s - c0).normalized() * 22) < 7 for c0, s in SIGHTLINES):
        continue
    h = random.uniform(4.5, 8.5)
    base = ground_h(p.x, p.y) - 0.2
    m = Mesh()
    m.cyl(0.22, 0.12, h * 0.45, (0, 0, h * 0.22), seg=6)
    m.build(f"PineTrunk{pines}", M["bark"], (p.x, p.y, base), paint=p_bark)
    m = Mesh()
    tiers = 4
    for k in range(tiers):
        t = k / tiers
        r = (1.0 - t * 0.7) * h * 0.24
        verts = m.cyl(r, 0.0, h * 0.42, (0, 0, h * (0.3 + t * 0.5)), rot=(0, 0, random.random()), seg=7)
        for v in verts:
            v.co += Vector((rnd(0.12), rnd(0.12), rnd(0.08)))
    m.build(f"PineCrown{pines}", M["needles"], (p.x, p.y, base), rot=(rnd(0.04), rnd(0.04), 0), paint=p_needles)
    placed.append(p)
    pines += 1


def crystal_cluster(m, x, y, z, n, size, down=False):
    for _ in range(n):
        tilt = (rnd(0.5), rnd(0.5), 0)
        L = random.uniform(0.6, 1.0) * size
        r = L * 0.16
        sgn = -1 if down else 1
        cz = z + sgn * L * 0.5
        rot = (tilt[0] + (math.pi if down else 0), tilt[1], random.random())
        m.cyl(r, 0.0, L * 0.7, (x + rnd(size * 0.25), y + rnd(size * 0.25), cz), rot=rot, seg=5)
        m.cyl(r, 0.0, L * 0.25, (x, y, z), rot=(rot[0] + math.pi, rot[1], rot[2]), seg=5)


m = Mesh()
tries = 0
count = 0
while count < 7 and tries < 200:
    tries += 1
    a = random.uniform(0, TAU)
    d = random.uniform(14, 30)
    p = Vector((math.cos(a) * d, math.sin(a) * d, 0))
    if not clear_spot(p, 7.0, 3.0) or not free(p, 3):
        continue
    crystal_cluster(m, p.x, p.y, ground_h(p.x, p.y), random.randint(3, 6), random.uniform(1.0, 2.0))
    placed.append(p)
    count += 1
for i in range(14):  # hanging under the island
    a = random.uniform(0, TAU)
    fr = random.uniform(0.35, 0.85)
    z = -3 - (1 - fr) * 26
    rr = edge_radius(a) * fr * 0.85
    crystal_cluster(m, math.cos(a) * rr, math.sin(a) * rr, z, random.randint(3, 6), random.uniform(1.5, 3.2), down=True)
m.build("Crystals", M["crystal"])


# ── Fido, the companion ──────────────────────────────────────────────────────
# Fido is a Siberian husky (as in real life): dark grey saddle and cap, white face,
# chest, belly and legs, the dark "goggles" around ice-blue eyes with a white stripe up
# the forehead, tall triangular ears, a fluffy neck ruff and a bushy tail curled over
# the back. Built from separate parts with origins at the joints so the website can
# animate him without a rig: legs swing at shoulder/hip, the body pitches about the rear
# hips to sit, the head nods and tilts, the tail wags. Front is -Y; ground is z = 0.
FUR_DARK = (0.035, 0.036, 0.045)
FUR_GREY = (0.12, 0.12, 0.135)
FUR_WHITE = (0.8, 0.79, 0.76)
EAR_INNER = (0.36, 0.27, 0.27)
NOSE = (0.012, 0.012, 0.015)


def p_fur_body(co, n, lc):
    if n.y < -0.45 and co.z < 0.86:  # chest and the front of the ruff
        return FUR_WHITE
    v = co.z + 0.12 * n.z + 0.03 * n3(co.x * 9, co.y * 9, co.z * 9)
    if v > 0.76:
        return FUR_DARK
    if v > 0.66:
        return mix(FUR_GREY, FUR_DARK, smooth(0.66, 0.76, v))
    return mix(FUR_WHITE, FUR_GREY, smooth(0.58, 0.66, v))


def p_fur_head(co, n, lc):
    if co.y < -0.945 and co.z > 0.862:  # the nose sits on top of the muzzle tip
        return NOSE
    if co.z > 1.0 and (co - SKULL).length > 0.2:  # ears: dark outside, warm inside
        return EAR_INNER if n.y < -0.55 else FUR_DARK
    if co.y < -0.77:  # muzzle: white, a little grey along the bridge
        return mix(FUR_WHITE, FUR_GREY, 0.5) if n.z > 0.7 and co.y > -0.88 else FUR_WHITE
    stripe = abs(co.x) < 0.032 and co.y < -0.7  # the white blaze up the forehead
    goggles = 0.035 < abs(co.x) < 0.16 and 0.92 < co.z < 0.99 and co.y < -0.72
    cap = co.z > 0.96 or co.y > -0.6
    if goggles or (cap and not stripe):
        return FUR_DARK
    return FUR_WHITE


def p_fur_tail(co, n, lc):
    return mix(FUR_WHITE, FUR_DARK, smooth(-0.15, 0.45, n.z))


def p_fur_leg(co, n, lc):
    return mix(FUR_WHITE, FUR_GREY, smooth(0.5, 0.6, co.z))


SKULL = Vector((0, -0.67, 0.93))
M["fur"] = material("Fur", painted=True, rough=1.0)
M["eye"] = material("FidoEye", (0.1, 0.3, 0.45), emit=(0.55, 0.85, 1.0), strength=1.3)

fido = empty("Fido", (0, 0, 0))
HIP = Vector((0, 0.3, 0.5))


def fido_part(name, pivot, parent, parent_pivot, mesh, mat, painter):
    return mesh.build(name, mat, tuple(Vector(pivot) - Vector(parent_pivot)), parent=parent, paint=painter)


def at_hip(x, y, z):
    return (x - HIP.x, y - HIP.y, z - HIP.z)


m = Mesh()  # body: deep chest, barrel, rump and the fluffy ruff, around the rear-hip pivot
m.ico(0.28, at_hip(0, -0.36, 0.62), sub=1, size=(1.0, 1.0, 1.05))
m.cube((0.4, 0.6, 0.36), at_hip(0, -0.05, 0.6), bevel=0.09)
m.ico(0.25, at_hip(0, 0.26, 0.6), sub=1, size=(1.0, 1.0, 0.95))
m.ico(0.25, at_hip(0, -0.5, 0.78), sub=1, size=(1.08, 0.85, 1.0), jitter=0.08)  # ruff
body = fido_part("Fido_Body", HIP, fido, (0, 0, 0), m, M["fur"], p_fur_body)

NECK = Vector((0, -0.56, 0.86))


def at_neck(x, y, z):
    return (x - NECK.x, y - NECK.y, z - NECK.z)


m = Mesh()
m.ico(0.19, at_neck(0, -0.67, 0.93), sub=2, size=(1.0, 1.05, 0.92))  # skull (finer, to carry the mask)
for side in (-1, 1):
    m.ico(0.09, at_neck(side * 0.12, -0.7, 0.86), sub=1, jitter=0.1)  # cheek fluff
    m.cyl(0.095, 0.0, 0.26, at_neck(side * 0.095, -0.63, 1.13), rot=(0.08, side * -0.22, 0), seg=4, size=(1.0, 0.45, 1.0))  # ears
m.cyl(0.095, 0.06, 0.2, at_neck(0, -0.85, 0.86), rot=(math.pi / 2, 0, 0), seg=8)  # muzzle
m.cube((0.07, 0.04, 0.05), at_neck(0, -0.95, 0.89), bevel=0.012)  # nose
head = fido_part("Fido_Head", NECK, body, HIP, m, M["fur"], p_fur_head)
m = Mesh()
for side in (-1, 1):
    m.ico(0.026, at_neck(side * 0.072, -0.835, 0.955), sub=1, size=(1.2, 0.7, 0.8))
fido_part("Fido_Eyes", NECK, head, NECK, m, M["eye"], None)

TAIL = Vector((0, 0.5, 0.7))
m = Mesh()
for y, z, r in ((0.04, 0.07, 0.1), (0.06, 0.2, 0.12), (-0.02, 0.3, 0.12), (-0.13, 0.34, 0.1), (-0.23, 0.31, 0.075)):
    m.ico(r, (0, y, z), sub=1, jitter=0.1)  # curled over the back, the husky way
fido_part("Fido_Tail", TAIL, body, HIP, m, M["fur"], p_fur_tail)

for name, x, y in (("FL", -0.12, -0.36), ("FR", 0.12, -0.36), ("BL", -0.12, 0.28), ("BR", 0.12, 0.28)):
    pivot = Vector((x, y, 0.48))
    m = Mesh()
    if name.startswith("B"):
        m.ico(0.13, (0, 0.02, -0.04), sub=1, size=(0.8, 1.1, 1.0))  # haunch
    m.cyl(0.075, 0.058, 0.44, (0, 0, -0.23), seg=6)
    m.ico(0.07, (0, -0.03, -0.45), sub=1, size=(1.0, 1.3, 0.7))  # paw
    fido_part(f"Fido_Leg{name}", pivot, body, HIP, m, M["fur"], p_fur_leg)

bpy.ops.mesh.primitive_torus_add(major_radius=0.2, minor_radius=0.022, major_segments=24, minor_segments=6, location=at_hip(0, -0.47, 0.7), rotation=(math.radians(60), 0, 0))
finish(bpy.context.active_object, "Fido_Collar", M["crystal"], body)

# ── Merge static meshes per material ─────────────────────────────────────────
KEEP = ("Shrine_Holo", "Forge_Rune", "Forge_Fire", "Gate_HoloPortrait", "Workshop_Veil", "Workshop_Portal",
        "Tower_Beam", "Tower_Ring", "Relay_", "FloatingRock", "Hall_Banner", "Fido")

paint_all()
# Fido is built at the origin (his painters read those coordinates), which is inside the
# plaza core; lift him into open sky so the AO bake doesn't darken him. The site places him.
fido.location = (0, 0, 300)
bpy.context.view_layer.update()
meshes = [o for o in scene.objects if o.type == "MESH"]
for o in meshes:  # unparent, keeping where everything is (Fido keeps his skeleton)
    if o.name.startswith("Fido"):
        continue
    mw = o.matrix_world.copy()
    o.parent = None
    o.matrix_world = mw
bpy.context.view_layer.update()

groups = {}
for o in meshes:
    if o.name.startswith(KEEP):
        continue
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix()
    groups.setdefault(o.data.materials[0].name, []).append(o)

for mat_name, objs in groups.items():
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
            bpy.ops.object.join()
    objs[0].name = f"Static_{mat_name}"
    objs[0].data.name = f"Static_{mat_name}"

# ── Bake ambient occlusion into the painted colours ──────────────────────────
painted = [o for o in scene.objects if o.type == "MESH" and o.data.color_attributes.get("Col")]
try:
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 64
    world = bpy.data.worlds.new("BakeWorld")
    scene.world = world
    world.light_settings.distance = 3.0
    scene.render.bake.target = "VERTEX_COLORS"
    for o in painted:
        ao = o.data.color_attributes.new("AO", "FLOAT_COLOR", "CORNER")
        o.data.color_attributes.active_color = ao
    bpy.ops.object.select_all(action="DESELECT")
    for o in painted:
        o.select_set(True)
    bpy.context.view_layer.objects.active = painted[0]
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    for o in painted:
        col = o.data.color_attributes["Col"]
        ao = o.data.color_attributes["AO"]
        for i, d in enumerate(col.data):
            k = 0.3 + 0.7 * ao.data[i].color[0]
            c = d.color
            d.color = (c[0] * k, c[1] * k, c[2] * k, 1.0)
        o.data.color_attributes.remove(ao)
        o.data.color_attributes.active_color = o.data.color_attributes["Col"]
    print("Baked AO into", len(painted), "meshes")
except Exception as err:  # the painted contact shadow still reads without it
    print("AO bake skipped:", err)

# ── Export ───────────────────────────────────────────────────────────────────
opts = dict(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True, export_cameras=False, export_lights=False)
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
if "export_vertex_color" in props:
    opts["export_vertex_color"] = "MATERIAL"
# Draco cuts the file roughly tenfold; the site serves three's decoder from /assets/world/draco/
opts.update(export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
            export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_color_quantization=8)
bpy.ops.export_scene.gltf(**opts)
verts = sum(len(o.data.vertices) for o in scene.objects if o.type == "MESH")
print(f"Exported {OUT}: {len(bpy.data.objects)} objects, {sum(1 for o in scene.objects if o.type == 'MESH')} meshes, {verts} verts")
