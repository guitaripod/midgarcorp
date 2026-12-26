"""Renders the lake of Tailscode's landing page: still water, hills far off and the app's own origami lanterns on it.

  blender -b -P render.py -- TAILSCODE PIECES VIEW STATE OUT.png WIDTH SAMPLES [PHONE.png]

TAILSCODE is a checkout of the app, whose `scripts/cast/sculpt` folds the lanterns and knows how paper, water and a lit
screen are made. PIECES is what its `fold.py` left (`fold.py -- PIECES 0 snowCrane roseDragon ...`). VIEW and STATE are
names in `src/data/tailscode-lake.json`, which the page reads the lanterns' places from too; the state `mask` is white
where water shows and black elsewhere, so the page moves the water and nothing that stands in it. With the state `face`
VIEW names one lantern instead, which is drawn alone on nothing. PHONE is the framed phone that stands in the middle,
for its reflection: the page lays the real one over it.
"""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index("--") + 1:]
SCULPT = os.path.join(os.path.abspath(ARGS[0]), "scripts/cast/sculpt")


def workshop():
    """The app's own scene builder with everything in it but its last line, which would build a scene of its own."""
    sys.path.insert(0, SCULPT)
    path = os.path.join(SCULPT, "tableau.py")
    source = open(path).read().rstrip()
    assert source.endswith("main()")
    names = {"__file__": path, "__name__": "tableau"}
    exec(compile(source[: -len("main()")], path, "exec"), names)
    return names


SHOP = workshop()
KILN = SHOP["kiln"]


def linear(colour): return (*KILN.linear(colour), 1)


class Wires:
    """A node tree with the few things done to one all the time."""

    def __init__(self, tree): self.tree, self.nodes, self.links = tree, tree.nodes, tree.links

    def add(self, kind, **settings):
        node = self.nodes.new(kind)
        for name, value in settings.items(): setattr(node, name, value)
        return node

    def join(self, source, target): self.links.new(source, target)

    def scaled(self, value, by):
        node = self.add("ShaderNodeMath", operation="MULTIPLY")
        self.join(value, node.inputs[0])
        if isinstance(by, (int, float)): node.inputs[1].default_value = by
        else: self.join(by, node.inputs[1])
        return node.outputs[0]

    def ranged(self, value, low, high, soft=False):
        node = self.add("ShaderNodeMapRange")
        if soft: node.interpolation_type = "SMOOTHERSTEP"
        node.inputs["From Min"].default_value, node.inputs["From Max"].default_value = low, high
        self.join(value, node.inputs["Value"])
        return node.outputs[0]

    def lit(self, base, share, colour):
        """`base` with `share` of a light of `colour` added to it."""
        node = self.add("ShaderNodeMix", data_type="RGBA", blend_type="ADD")
        self.join(share, node.inputs["Factor"])
        self.join(base, node.inputs[6])
        node.inputs[7].default_value = colour
        return node.outputs[2]


def sky(scene, look):
    """The sky by how high the eye looks, with the light of a sun under or over the hills and stars where there are any."""
    world = bpy.data.worlds.new("sky")
    scene.world, world.use_nodes = world, True
    w = Wires(world.node_tree)
    w.nodes.clear()
    where, split, ramp = w.add("ShaderNodeTexCoord"), w.add("ShaderNodeSeparateXYZ"), w.add("ShaderNodeValToRGB")
    way = where.outputs["Generated"]
    w.join(way, split.inputs[0])
    stops = ramp.color_ramp.elements
    while len(stops) < len(look["sky"]): stops.new(0.5)
    for stop, (at, colour) in zip(stops, look["sky"]): stop.position, stop.color = at, linear(colour)
    w.join(split.outputs["Z"], ramp.inputs[0])
    colour = ramp.outputs[0]
    if "sun" in look:
        toward, plain = w.add("ShaderNodeVectorMath", operation="DOT_PRODUCT"), w.add("ShaderNodeVectorMath", operation="NORMALIZE")
        w.join(way, plain.inputs[0])
        w.join(plain.outputs[0], toward.inputs[0])
        toward.inputs[1].default_value = Vector(look["sun"]["at"]).normalized()
        for wide, much in look["sun"]["glow"]:
            near = w.ranged(toward.outputs["Value"], math.cos(math.radians(wide)), 1, soft=True)
            colour = w.lit(colour, w.scaled(near, much), linear(look["sun"]["color"]))
    if look.get("stars"): colour = starry(w, way, split.outputs["Z"], colour, look["stars"])
    shine, out = w.add("ShaderNodeBackground"), w.add("ShaderNodeOutputWorld")
    shine.inputs[1].default_value = look.get("strength", 1.0)
    w.join(colour, shine.inputs[0])
    w.join(shine.outputs[0], out.inputs[0])


def starry(w, way, height, colour, much):
    """Stars over `colour`: a few bright ones, many faint, and a thin cloud of them across the sky, all lost near the hills."""
    clear = w.ranged(height, 0.02, 0.2)
    for scale, wide, rare, share in ((150, 0.085, 0.90, 1.0), (330, 0.12, 0.72, 0.34)):
        cells, pick = w.add("ShaderNodeTexVoronoi"), w.add("ShaderNodeSeparateColor")
        cells.inputs["Scale"].default_value = scale
        w.join(way, cells.inputs["Vector"])
        w.join(cells.outputs["Color"], pick.inputs[0])
        bright = w.add("ShaderNodeMath", operation="POWER")
        bright.inputs[1].default_value = 2.4
        w.join(w.ranged(pick.outputs[0], rare, 1.0), bright.inputs[0])
        point = w.scaled(w.ranged(cells.outputs["Distance"], wide, wide * 0.2, soft=True), bright.outputs[0])
        colour = w.lit(colour, w.scaled(w.scaled(point, clear), much * share), (0.86, 0.9, 1, 1))
    across, cloud = w.add("ShaderNodeVectorMath", operation="DOT_PRODUCT"), w.add("ShaderNodeTexNoise")
    across.inputs[1].default_value = Vector((0.80, 0.12, -0.62)).normalized()
    w.join(way, across.inputs[0])
    cloud.inputs["Scale"].default_value, cloud.inputs["Detail"].default_value, cloud.inputs["Roughness"].default_value = 7, 8, 0.62
    w.join(way, cloud.inputs["Vector"])
    away = w.add("ShaderNodeMath", operation="ABSOLUTE")
    w.join(across.outputs["Value"], away.inputs[0])
    band = w.scaled(w.ranged(away.outputs[0], 0.24, 0.0, soft=True), w.ranged(cloud.outputs[0], 0.38, 0.78, soft=True))
    return w.lit(colour, w.scaled(w.scaled(band, clear), 0.05 * much), (0.55, 0.62, 1, 1))


def firs(xs, ys, seed):
    """The tips of a wood along a line of hills, as the corners and triangles of three skirts to a tree."""
    r, at, points, faces = random.Random(seed), 0, [], []
    x, last = xs[0], xs[-1]
    while x < last:
        while at < len(xs) - 2 and xs[at + 1] < x: at += 1
        share = (x - xs[at]) / (xs[at + 1] - xs[at])
        foot, tall = ys[at] * (1 - share) + ys[at + 1] * share - 1.5, r.uniform(3.2, 8.4) * (0.7 + 0.5 * math.sin(x * 0.013 + seed))
        for k in range(3):
            low, high, wide = foot + tall * 0.28 * k, foot + tall * (0.52 + 0.24 * k), tall * (0.21 - 0.05 * k)
            faces.append((len(points), len(points) + 1, len(points) + 2))
            points += [(x - wide, low), (x + wide, low), (x, high)]
        x += r.uniform(0.7, 2.3)
    return points, faces


def ridge(far, tall, rough, seed, foot, top, wooded=False):
    """A line of hills far off, paler toward its foot where the mist lies, with a wood on it where it is near enough to
    be seen."""
    r, wide, count = random.Random(seed), far * 1.6, int(far * 1.6 / 3)
    waves = [(r.uniform(0.6, 1.4) * rough * 2 ** k / 1000, r.uniform(0, 2 * math.pi), 0.62 ** k) for k in range(8)]
    xs = [-wide + 2 * wide * i / count for i in range(count + 1)]
    ys = [max(4, tall * (0.55 + 0.32 * sum(a * math.sin(x * f + p) for f, p, a in waves))) for x in xs]
    mesh = bpy.data.meshes.new("ridge")
    points, trees = firs(xs, ys, seed) if wooded else ([], [])
    corners = [(x, far, -2) for x in xs] + [(x, far, y) for x, y in zip(xs, ys)]
    hills = [(i, i + 1, count + 2 + i, count + 1 + i) for i in range(count)]
    mesh.from_pydata(corners + [(x, far - 1, z) for x, z in points], [], hills + [tuple(len(corners) + i for i in tree) for tree in trees])
    m = bpy.data.materials.new("ridge")
    m.use_nodes = True
    w = Wires(m.node_tree)
    w.nodes.clear()
    where, split, mix, shine, out = (w.add(k) for k in ("ShaderNodeNewGeometry", "ShaderNodeSeparateXYZ", "ShaderNodeMix", "ShaderNodeEmission", "ShaderNodeOutputMaterial"))
    mix.data_type = "RGBA"
    w.join(where.outputs["Position"], split.inputs[0])
    w.join(w.ranged(split.outputs["Z"], 0, tall), mix.inputs["Factor"])
    mix.inputs[6].default_value, mix.inputs[7].default_value = linear(foot), linear(top)
    w.join(mix.outputs[2], shine.inputs[0])
    w.join(shine.outputs[0], out.inputs[0])
    mesh.materials.append(m)
    bpy.context.collection.objects.link(bpy.data.objects.new("ridge", mesh))


def mist(far, tall, thick, colour):
    """Mist that lies on the water before a line of hills, thick at its foot and torn along its top."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, far, tall / 2))
    o = bpy.context.object
    o.scale, o.rotation_euler, o.visible_shadow = (far * 4, tall, 1), (math.pi / 2, 0, 0), False
    m = bpy.data.materials.new("mist")
    m.use_nodes = True
    w = Wires(m.node_tree)
    w.nodes.clear()
    where, split, stretch, cloud = (w.add(k) for k in ("ShaderNodeNewGeometry", "ShaderNodeSeparateXYZ", "ShaderNodeVectorMath", "ShaderNodeTexNoise"))
    w.join(where.outputs["Position"], split.inputs[0])
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (0.9 / far, 1, 7 / far)
    w.join(where.outputs["Position"], stretch.inputs[0])
    cloud.inputs["Scale"].default_value, cloud.inputs["Detail"].default_value = 3.2, 6
    w.join(stretch.outputs[0], cloud.inputs["Vector"])
    fall = w.add("ShaderNodeMath", operation="POWER")
    fall.inputs[1].default_value = 2.2
    w.join(w.ranged(split.outputs["Z"], tall, 0), fall.inputs[0])
    much = w.scaled(w.scaled(fall.outputs[0], w.ranged(cloud.outputs[0], 0.25, 0.7, soft=True)), thick)
    through, shine, mix, out = (w.add(k) for k in ("ShaderNodeBsdfTransparent", "ShaderNodeEmission", "ShaderNodeMixShader", "ShaderNodeOutputMaterial"))
    shine.inputs[0].default_value = linear(colour)
    w.join(much, mix.inputs[0])
    w.join(through.outputs[0], mix.inputs[1])
    w.join(shine.outputs[0], mix.inputs[2])
    w.join(mix.outputs[0], out.inputs["Surface"])
    o.data.materials.append(m)


def papery(base, look, dim=1.0):
    """Has the light in a lantern take on the paper it comes through, its print and its pale reverse, and go nearly white
    where a lamp hangs close behind. The print is drawn larger than on the app's own, whose lanterns are seen closer to."""
    for m in {m for o in base.children if o.type == "MESH" for m in o.data.materials if m}:
        w = Wires(m.node_tree)
        shader = next(n for n in w.nodes if n.type == "BSDF_PRINCIPLED")
        paper, shine = shader.inputs["Base Color"].links[0].from_socket, shader.inputs["Emission Color"]
        lamp = tuple(shine.default_value)
        strength = shader.inputs["Emission Strength"].links[0]
        amount = strength.from_node.inputs[0].links[0].from_socket
        w.join(w.scaled(strength.from_socket, dim), shader.inputs["Emission Strength"])
        deep, hot = w.add("ShaderNodeMix", data_type="RGBA", blend_type="MIX"), w.add("ShaderNodeMix", data_type="RGBA", blend_type="MIX")
        bright = w.add("ShaderNodeVectorMath", operation="MULTIPLY")
        bright.inputs[1].default_value = [look["paper"] * (0.35 + 0.65 * c / max(lamp[:3])) for c in lamp[:3]]
        w.join(paper, bright.inputs[0])
        deep.inputs["Factor"].default_value = look["dye"]
        deep.inputs[6].default_value = lamp
        w.join(bright.outputs[0], deep.inputs[7])
        w.join(w.scaled(w.ranged(amount, *look["core"], soft=True), look["pale"]), hot.inputs["Factor"])
        w.join(deep.outputs[2], hot.inputs[6])
        hot.inputs[7].default_value = tuple(0.35 * a + 0.65 * b for a, b in zip(lamp, linear(look["flame"])))
        w.join(hot.outputs[2], shine)
        for picture in [n for n in w.nodes if n.type == "TEX_IMAGE"]:
            source, large = picture.inputs[0].links[0].from_socket, w.add("ShaderNodeVectorMath", operation="SCALE")
            large.inputs["Scale"].default_value = 1 / look["print"]
            w.join(source, large.inputs[0])
            w.join(large.outputs[0], picture.inputs[0])


def eye(scene, view):
    """Looks straight ahead and takes the picture off its middle, so what stands upright stays upright and the page can
    lay a flat phone over the one in the scene."""
    left, right, low, top = view["frame"]
    wide, tall = right - left, top - low
    most = max(wide, tall)
    lens = bpy.data.cameras.new("eye")
    lens.sensor_fit = "HORIZONTAL" if wide >= tall else "VERTICAL"
    lens.sensor_width = lens.sensor_height = 36
    lens.lens = 36 * view["away"] / most
    lens.shift_x, lens.shift_y = (left + right) / 2 / most, ((low + top) / 2 - view["high"]) / most
    lens.clip_end = 20000
    lens.dof.use_dof, lens.dof.focus_distance, lens.dof.aperture_fstop = True, view["away"], 0.09
    o = bpy.data.objects.new("eye", lens)
    o.location, o.rotation_euler = (0, -view["away"], view["high"]), (math.pi / 2, 0, 0)
    bpy.context.collection.objects.link(o)
    scene.camera = o
    return tall / wide


def flat(name, light):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    w = Wires(m.node_tree)
    w.nodes.clear()
    shine, out = w.add("ShaderNodeEmission"), w.add("ShaderNodeOutputMaterial")
    shine.inputs[0].default_value = (light, light, light, 1)
    w.join(shine.outputs[0], out.inputs[0])
    return m


def masked():
    """Paints the water white and all that stands in it or behind it black."""
    white, black = flat("white", 1), flat("black", 0)
    for o in [o for o in bpy.data.objects if o.type == "MESH"]:
        mine = white if any(m and m.name == "water" for m in o.data.materials) else black
        for slot in range(len(o.data.materials)): o.data.materials[slot] = mine


def dimmed(name, look): return next((dim for paper, dim in look["dim"].items() if name.startswith(paper)), 1.0)


def portrait(scene, pieces, name, plan, picture, width):
    """One lantern by itself on nothing, as a face in the app."""
    look = plan["portrait"]
    base = SHOP["stand"](f"{pieces}/{name}", (0, 0, 0), look["turn"].get(name, 10), 1, 5, look["burn"])
    papery(base, plan["lantern"], dimmed(name, plan["lantern"]))
    for lamp in look["lamps"]: KILN.lamp(*lamp)
    bpy.context.view_layer.update()
    spots = [o.matrix_world @ v.co for o in base.children if o.type == "MESH" for v in o.data.vertices]
    (left, right), (low, top) = [(min(p[i] for p in spots), max(p[i] for p in spots)) for i in (0, 2)]
    lens = bpy.data.cameras.new("eye")
    lens.type, lens.ortho_scale = "ORTHO", max(right - left, top - low) * 1.04
    o = bpy.data.objects.new("eye", lens)
    o.location, o.rotation_euler = ((left + right) / 2, -200, (low + top) / 2), (math.pi / 2, 0, 0)
    bpy.context.collection.objects.link(o)
    scene.camera, scene.render.film_transparent = o, True
    scene.render.resolution_x = scene.render.resolution_y = width
    filmed(scene, plan["film"], picture, look["exposure"])


def filmed(scene, film, picture, exposure=None):
    """Takes the picture with the curve of a film, so what burns goes pale in its middle and darks stay soft."""
    scene.view_settings.view_transform, scene.view_settings.look = "AgX", film["look"]
    scene.view_settings.exposure = film["exposure"] if exposure is None else exposure
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = os.path.abspath(picture)
    bpy.ops.render.render(write_still=True)
    print("LAKE", picture, flush=True)


def main():
    _, pieces, name, state, picture, width, samples, *phone = ARGS
    plan = json.load(open(os.path.join(HERE, "../../src/data/tailscode-lake.json")))
    scene = KILN.cycles(int(samples))
    aim = bpy.data.objects.new("aim", None)
    aim.location = (0, 0, 0 if state == "face" else 38)
    bpy.context.collection.objects.link(aim)
    if state == "face": return portrait(scene, pieces, name, plan, picture, int(width))
    view, mask = plan["views"][name], state == "mask"
    look = plan["states"]["asleep" if mask else state]
    SHOP["water"]({"water": {"ring": 0.35, "swell": 2.0, **look["water"]}, "stand": view["stand"]})
    for who in view["stand"]:
        size = who.get("size", 1)
        base = SHOP["stand"](f"{pieces}/{who['name']}", (*who["at"], SHOP["FOOT"] * size + who.get("up", 0)), who.get("turn", 0), 1, 5 if look.get("lit") else 0, look["burn"])
        base.scale = (size,) * 3
        papery(base, plan["lantern"], dimmed(who["name"], plan["lantern"]))
    if phone and view.get("phone"):
        SHOP["screen"]({"file": os.path.basename(phone[0]), "at": [0, 0], "tall": 90, "lift": 3}, os.path.dirname(os.path.abspath(phone[0])))
    if mask: masked()
    else:
        for line in look["ridges"]: ridge(*line)
        for line in look.get("mist", []): mist(*line)
        sky(scene, look)
        for at, size, power, colour in look["lamps"]: KILN.lamp(at, size, power, colour).visible_glossy = False
        SHOP["halo"](scene, look["halo"])
    scene.render.resolution_x, scene.render.resolution_y = int(width), round(int(width) * eye(scene, view))
    if not mask: return filmed(scene, plan["film"], picture, look.get("exposure"))
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = os.path.abspath(picture)
    bpy.ops.render.render(write_still=True)


main()
