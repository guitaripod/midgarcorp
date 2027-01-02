"""room.py [--try] [PART...]: renders the living room of Crucible's page, once for each thing that lights it.

One sits on the sofa and the page plays on the television. Its picture lights the room, so the room is rendered once for
each third of the screen and the strip of light behind it, and the live room (`src/lib/cinema/room.ts`) gives each the
colours of what is on. The lamp, the sky in the window and the last of the sun are renders of their own, since they go out on
the way. They are kept as light in `~/.cache/crucible-room/full`, and `pack.py` makes the page's pictures of them.

Needs `blender`, ImageMagick and `avifenc`. `--try` renders small and coarse into the current folder; naming parts renders
only those and packs them with the others of the last run, which are kept in `~/.cache/crucible-room`.
"""

import importlib.util
import math
import pathlib
import random
import subprocess
import sys

try:
    import bpy
    import mathutils
except ImportError:
    bpy = None

HERE = pathlib.Path(__file__).resolve()
SITE = HERE.parents[2]
STAGE = SITE / "public/screenshots/crucible/stage"
KEPT = pathlib.Path.home() / ".cache/crucible-room"
POSTER = HERE.with_name("poster.png")

spec = importlib.util.spec_from_file_location("livingroom", HERE.parents[1] / "solarbeam-stage/room.py")
livingroom = importlib.util.module_from_spec(spec)
spec.loader.exec_module(livingroom)

TV = (1.88, 1.0575)
MIDDLE = (0.0, -0.13, 1.24)
FRONT = MIDDLE[1] - 0.021
EYE = (0.0, -4.7, 1.24)
SIDE, HIGH, DEEP = (-3.5, 3.35), 2.62, 6.4
REACH = {"left": 2.0, "right": 1.8, "up": 0.74, "down": 1.66}
TELEVISION = 900
WIDE = round(TELEVISION * (REACH["left"] + REACH["right"]))
TALL = round(TELEVISION * (REACH["up"] + REACH["down"]))
THIRDS = ("left", "middle", "right")
PARTS = (*THIRDS, "lamp", "dusk", "sun")


class Room(livingroom.Room):
    """Everything that stands in the room, in its own colours."""

    def __init__(self):
        self.things = bpy.context.scene.collection.objects
        self.dice = random.Random(11)
        self.lights = []
        self.wall = self.stuff("wall", (0.20, 0.155, 0.125), 0.85, rough=(0.10, 240))
        self.white = self.stuff("white", (0.46, 0.42, 0.37), 0.9)
        self.floor = self.stuff("floor", (0.17, 0.095, 0.052), 0.26, rough=(0.06, 60), boards=True)
        self.sofa = self.stuff("sofa", (0.10, 0.135, 0.14), 0.95, rough=(0.5, 420), sheen=0.5)
        self.oak = self.stuff("oak", (0.25, 0.135, 0.07), 0.42, rough=(0.12, 50))
        self.black = self.stuff("black", (0.012, 0.012, 0.013), 0.32)
        self.leaf = self.stuff("leaf", (0.055, 0.14, 0.05), 0.42)
        self.clay = self.stuff("clay", (0.48, 0.20, 0.10), 0.6, rough=(0.2, 70))
        self.cloth = self.stuff("cloth", (0.62, 0.50, 0.36), 0.95, sheen=0.3)
        self.metal = self.stuff("metal", (0.55, 0.40, 0.22), 0.28, metal=1.0)
        self.wool = self.stuff("wool", (0.27, 0.20, 0.15), 1.0, rough=(1.0, 300), sheen=0.4)
        self.rust = self.stuff("rust", (0.38, 0.12, 0.045), 0.95, rough=(0.8, 260), sheen=0.5)
        self.cream = self.stuff("cream", (0.70, 0.62, 0.50), 0.5)

    def shell(self):
        """Walls, floor and ceiling, with a window at the left."""
        (left, right), along = SIDE, -DEEP / 2
        wide, middle = right - left, (left + right) / 2
        self.block((wide + 0.4, 0.1, HIGH), (middle, 0.05, HIGH / 2), self.wall)
        self.block((wide + 0.4, DEEP, 0.1), (middle, along, -0.05), self.floor)
        self.block((wide + 0.4, DEEP, 0.1), (middle, along, HIGH + 0.05), self.white)
        self.block((0.1, DEEP, HIGH), (right + 0.05, along, HIGH / 2), self.wall)
        for size, at in (((0.1, 0.75, HIGH), (left - 0.05, -0.375, HIGH / 2)), ((0.1, 2.3, 0.35), (left - 0.052, -1.9, 0.175)),
                         ((0.1, 2.3, 0.3), (left - 0.052, -1.9, HIGH - 0.15)), ((0.1, DEEP - 3.05, HIGH), (left - 0.05, -3.05 - (DEEP - 3.05) / 2, HIGH / 2))):
            self.block(size, at, self.wall)
        for y in (-0.75, -1.9, -3.05):
            self.block((0.05, 0.05, 1.98), (left - 0.03, y, 1.335), self.white)
        for z in (0.36, 2.31):
            self.block((0.07, 2.35, 0.05), (left - 0.03, -1.9, z), self.white)
        self.block((wide, 0.018, 0.11), (middle, -0.009, 0.055), self.white)

    def bench(self):
        """The television, its bench and what stands on it."""
        self.block((TV[0] + 0.02, 0.035, TV[1] + 0.02), MIDDLE, self.black, 0.004)
        self.block((3.3, 0.44, 0.36), (0, -0.25, 0.33), self.oak, 0.008)
        self.block((3.3, 0.44, 0.02), (0, -0.25, 0.545), self.oak, 0.006)
        for number in range(50):
            self.block((0.03, 0.012, 0.33), (-1.62 + number * 0.0661, -0.474, 0.33), self.oak, 0.004)
        self.block((1.1, 0.09, 0.06), (0, -0.30, 0.586), self.black, 0.02)
        self.block((0.098, 0.098, 0.031), (0.82, -0.28, 0.571), self.black, 0.012, 5)
        for index, (high, wide) in enumerate(((0.20, 0.03), (0.23, 0.035), (0.19, 0.028), (0.215, 0.03), (0.2, 0.024))):
            self.block((wide, 0.15, high), (-1.45 + index * 0.037, -0.24, 0.557 + high / 2), (self.clay, self.cream, self.oak, self.sofa, self.rust)[index], 0.002)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.085, location=(-1.14, -0.25, 0.636), segments=48, ring_count=24)
        bpy.context.object.data.materials.append(self.clay)
        bpy.ops.object.shade_smooth()

    def tablelamp(self, x=1.36, y=-0.26):
        """The lamp on the bench. Its shade gives the light."""
        self.rod(0.075, 0.02, (x, y, 0.566), self.metal, 64)
        self.rod(0.011, 0.24, (x, y, 0.69), self.metal)
        shade = self.glow("lamp", (1.0, 0.56, 0.24), 14.0, self.cloth)
        bpy.ops.mesh.primitive_cone_add(radius1=0.145, radius2=0.10, depth=0.20, location=(x, y, 0.90), vertices=96, end_fill_type="NOTHING")
        bpy.context.object.data.materials.append(shade)
        bpy.ops.object.shade_smooth()

    def shelves(self, x=2.72, y=-0.2):
        """A case of books and films at the right."""
        wide, high, deep = 1.06, 2.05, 0.30
        for at in (-wide / 2, wide / 2):
            self.block((0.028, deep, high), (x + at, y, high / 2), self.oak, 0.003)
        levels = (0.06, 0.48, 0.88, 1.28, 1.68, 2.04)
        for z in levels:
            self.block((wide, deep, 0.026), (x, y, z), self.oak, 0.003)
        self.block((wide, 0.01, high), (x, y + deep / 2 - 0.006, high / 2), self.oak)
        colours = [self.stuff(f"spine{i}", shade, 0.5) for i, shade in enumerate((
            (0.03, 0.05, 0.07), (0.36, 0.09, 0.03), (0.5, 0.42, 0.30), (0.05, 0.11, 0.13), (0.55, 0.28, 0.08), (0.02, 0.02, 0.02),
            (0.10, 0.03, 0.03), (0.28, 0.26, 0.22), (0.07, 0.09, 0.04), (0.62, 0.56, 0.46)))]
        for level, (floor, ceiling) in enumerate(zip(levels, levels[1:])):
            at, room = -wide / 2 + 0.03, ceiling - floor - 0.05
            end = wide / 2 - self.dice.choice((0.05, 0.22, 0.34))
            films = level in (1, 3)
            while at < end:
                thick = 0.0145 if films else self.dice.uniform(0.016, 0.046)
                tall = 0.172 if films else room * self.dice.uniform(0.66, 0.96)
                lean = 0.0 if films or self.dice.random() < 0.93 else 0.16
                self.block((thick * 0.93, deep * self.dice.uniform(0.55, 0.72), tall), (x + at + thick / 2, y - 0.02, floor + 0.013 + tall / 2),
                           self.dice.choice(colours), 0.0015, 2, (0, lean, 0))
                at += thick + lean * 0.1
            if end < wide / 2 - 0.2:
                self.rod(0.055, 0.15, (x + wide / 2 - 0.13, y - 0.03, floor + 0.088), self.dice.choice((self.clay, self.cream, self.metal)), 48)

    def picture(self, file, x, z, wide=0.46):
        """A film's poster in a frame on the wall."""
        high = wide * 1.5
        self.block((wide + 0.05, 0.022, high + 0.05), (x, -0.011, z), self.black, 0.003)
        bpy.ops.mesh.primitive_plane_add(size=1, location=(x, -0.0235, z), rotation=(math.pi / 2, 0, 0))
        made = bpy.context.object
        made.scale = (wide, high, 1)
        paper = self.stuff(f"paper{x}", 0.5, 0.35)
        tree = paper.node_tree
        image = tree.nodes.new("ShaderNodeTexImage")
        image.image = bpy.data.images.load(str(file))
        dim = tree.nodes.new("ShaderNodeHueSaturation")
        dim.inputs["Value"].default_value = 0.72
        tree.links.new(image.outputs[0], dim.inputs["Color"])
        tree.links.new(dim.outputs[0], tree.nodes["Principled BSDF"].inputs["Base Color"])
        made.data.materials.append(paper)

    def table(self, x=0.12, y=-2.0):
        """The low table, with an evening on it."""
        self.rod(0.60, 0.036, (x, y, 0.37), self.oak, 160)
        for leg in range(4):
            turn = leg * math.pi / 2 + .5
            self.rod(0.017, 0.36, (x + 0.42 * math.cos(turn), y + 0.42 * math.sin(turn), 0.18), self.oak)
        self.block((0.27, 0.20, 0.022), (x - 0.26, y + 0.02, 0.400), self.cream, 0.003, turn=(0, 0, 0.35))
        self.block((0.24, 0.17, 0.02), (x - 0.26, y + 0.02, 0.421), self.rust, 0.003, turn=(0, 0, 0.55))
        self.rod(0.042, 0.095, (x + 0.34, y + 0.16, 0.436), self.cream, 64)
        self.rod(0.036, 0.004, (x + 0.34, y + 0.16, 0.484), self.black, 64)
        self.block((0.037, 0.137, 0.009), (x + 0.02, y - 0.25, 0.3935), self.metal, 0.004, 4, (0, 0, -0.42))
        self.bowl(x + 0.18, y - 0.06)

    def bowl(self, x, y):
        """A bowl of popcorn."""
        turns, rings = 64, ((0.06, 0.0), (0.105, 0.02), (0.135, 0.055), (0.142, 0.085), (0.134, 0.083), (0.10, 0.03))
        corners = [(x + r * math.cos(a), y + r * math.sin(a), 0.390 + z) for r, z in rings for a in (2 * math.pi * i / turns for i in range(turns))]
        faces = [(ring * turns + i, ring * turns + (i + 1) % turns, (ring + 1) * turns + (i + 1) % turns, (ring + 1) * turns + i)
                 for ring in range(len(rings) - 1) for i in range(turns)]
        self.sheet("bowl", corners, faces, self.sofa, 2)
        corn = self.stuff("corn", (0.78, 0.63, 0.36), 0.8, rough=(0.8, 90))
        for _ in range(150):
            far, turn = 0.118 * self.dice.random() ** 0.5, self.dice.uniform(0, 6.28)
            size = self.dice.uniform(0.010, 0.017)
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=size, location=(
                x + far * math.cos(turn), y + far * math.sin(turn), 0.465 + 0.035 * (1 - (far / 0.12) ** 2) + self.dice.uniform(-.006, .01)))
            made = bpy.context.object
            for corner in made.data.vertices:
                corner.co *= self.dice.uniform(0.72, 1.25)
            made.data.materials.append(corn)
            bpy.ops.object.shade_smooth()

    def chair(self, x=2.15, y=-1.85, turn=-0.75):
        """An armchair at the right, turned to the television, with a blanket over its arm."""
        made_before = set(bpy.data.objects)
        self.block((0.78, 0.74, 0.20), (0, 0, 0.33), self.rust, 0.07, 6)
        self.cushion((0.66, 0.62, 0.16), (0, -0.02, 0.47), self.rust, 0.02, (0, 0, 0))
        self.block((0.80, 0.18, 0.62), (0, -0.36, 0.62), self.rust, 0.08, 6, (0.16, 0, 0))
        for side in (-0.42, 0.42):
            self.block((0.14, 0.76, 0.40), (side, -0.02, 0.46), self.rust, 0.06, 6)
        for side in (-0.34, 0.34):
            for deep in (-0.30, 0.30):
                self.rod(0.016, 0.22, (side, deep, 0.11), self.oak)
        self.cushion((0.42, 0.14, 0.38), (0.02, -0.20, 0.72), self.cloth, 0.03, (0.3, 0, 0.1))
        self.blanket()
        turned = mathutils.Matrix.Translation((x, y, 0)) @ mathutils.Matrix.Rotation(turn + math.pi, 4, "Z")
        bpy.context.view_layer.update()
        for made in set(bpy.data.objects) - made_before:
            made.matrix_world = turned @ made.matrix_world

    def blanket(self):
        corners, steps, folds = [], 24, 30
        for step in range(steps + 1):
            over = (step / steps - 0.5) * 0.95
            for fold in range(folds + 1):
                wave = 0.012 * math.sin(fold * 1.1 + step * 0.12) + 0.006 * math.sin(fold * 2.3)
                far = max(abs(over) - 0.085, 0)
                x = -0.42 + math.copysign(min(abs(over), 0.085) + wave * (far > 0), over)
                corners.append((x, -0.24 + 0.44 * fold / folds + 0.02 * math.sin(step * 0.3), 0.672 - far * 0.97 + wave * (far == 0) * 0.4))
        faces = [(s * (folds + 1) + f, s * (folds + 1) + f + 1, (s + 1) * (folds + 1) + f + 1, (s + 1) * (folds + 1) + f) for s in range(steps) for f in range(folds)]
        self.sheet("blanket", corners, faces, self.cloth, 2)

    def sofa_left(self, x=-2.5, y=-2.35):
        """The other sofa, along the window."""
        self.block((0.92, 2.0, 0.24), (x, y, 0.27), self.sofa, 0.06, 5)
        self.block((0.22, 2.0, 0.56), (x - 0.40, y, 0.52), self.sofa, 0.09, 6)
        self.block((0.94, 0.20, 0.42), (x, y + 1.02, 0.36), self.sofa, 0.08, 6)
        for deep in (-0.48, 0.46):
            self.cushion((0.74, 0.90, 0.18), (x + 0.06, y + deep, 0.44), self.sofa, 0.02, (0, 0, self.dice.uniform(-.01, .01)))
        self.cushion((0.14, 0.46, 0.42), (x - 0.20, y + 0.62, 0.68), self.rust, 0.03, (0.1, -0.28, 0.12))
        self.cushion((0.13, 0.42, 0.38), (x - 0.14, y + 0.22, 0.66), self.cloth, 0.03, (-0.06, -0.34, -0.1))

    def rug(self):
        self.block((3.5, 2.5, 0.022), (0.1, -1.95, 0.011), self.wool, 0.009)
        band = self.stuff("band", (0.27, 0.11, 0.055), 1.0, rough=(1.0, 300), sheen=0.4)
        for y in (-0.84, -0.90, -3.0):
            self.block((3.46, 0.022, 0.023), (0.1, y, 0.0118), band, 0.002)

    def glow(self, part, colour, strength, over=None):
        """A stuff that gives light of its own while the room is rendered in the light of `part`, and is like `over` else."""
        light = over.copy() if over else bpy.data.materials.new(part)
        light.use_nodes = True
        tree = light.node_tree
        if over:
            skin = tree.nodes["Principled BSDF"]
            skin.inputs["Emission Color"].default_value = (*colour, 1)
            self.lights.append((part, skin.inputs["Emission Strength"], strength))
            return light
        tree.nodes.clear()
        lit, out = tree.nodes.new("ShaderNodeEmission"), tree.nodes.new("ShaderNodeOutputMaterial")
        lit.inputs[0].default_value = (*colour, 1)
        self.lights.append((part, lit.inputs[1], strength))
        tree.links.new(lit.outputs[0], out.inputs[0])
        return light

    def light(self, part):
        """Lets only `part` shine."""
        for name, knob, strength in self.lights:
            setattr(knob, "energy" if name == "sun" else "default_value", strength if name == part else 0.0)

    def screen(self):
        """The picture of the television, in thirds."""
        third = TV[0] / 3
        for number, name in enumerate(THIRDS, -1):
            bpy.ops.mesh.primitive_plane_add(size=1, location=(number * third, FRONT, MIDDLE[2]), rotation=(math.pi / 2, 0, 0))
            bpy.context.object.scale = (third, TV[1], 1)
            bpy.context.object.data.materials.append(self.glow(name, (1, 1, 1), 5.0))

    def strip(self):
        """The strip of light stuck behind the television, which takes the colours of the picture's edge."""
        third = TV[0] / 3
        for number, name in enumerate(THIRDS, -1):
            on = self.glow(name, (1, 1, 1), 85.0)
            for up in (-1, 1):
                self.block((third * 0.94, 0.008, 0.010), (number * third, -0.085, MIDDLE[2] + up * TV[1] * 0.455), on)
            if number:
                self.block((0.010, 0.008, TV[1] * 0.84), (number * TV[0] * 0.475, -0.085, MIDDLE[2]), on)

    def evening(self, strength=9.0):
        """What is outside the window after the sun has gone: an orange edge under a deep blue."""
        bpy.ops.mesh.primitive_plane_add(size=1, location=(SIDE[0] - 2.2, -2.2, 1.6), rotation=(0, math.pi / 2, 0))
        made = bpy.context.object
        made.scale = (6.4, 11.0, 1)
        sky = self.glow("dusk", (1, 1, 1), strength)
        tree = sky.node_tree
        place, ramp = tree.nodes.new("ShaderNodeTexCoord"), tree.nodes.new("ShaderNodeValToRGB")
        split = tree.nodes.new("ShaderNodeSeparateXYZ")
        stops = ramp.color_ramp.elements
        stops[0].position, stops[0].color = 0.40, (0.05, 0.09, 0.22, 1)
        stops[1].position, stops[1].color = 0.74, (0.02, 0.018, 0.03, 1)
        for at, colour in ((0.55, (0.20, 0.20, 0.34, 1)), (0.64, (0.95, 0.42, 0.18, 1)), (0.69, (1.0, 0.30, 0.07, 1))):
            stop = stops.new(at)
            stop.color = colour
        tree.links.new(place.outputs["Generated"], split.inputs[0])
        tree.links.new(split.outputs[0], ramp.inputs[0])
        tree.links.new(ramp.outputs[0], tree.nodes["Emission"].inputs[0])
        made.data.materials.append(sky)
        made.visible_shadow = False

    def sunset(self):
        """The last of the sun, which falls past the curtain onto the wall and the shelves at the right."""
        low = bpy.data.lights.new("sun", "SUN")
        low.angle, low.color = math.radians(1.2), (1.0, 0.43, 0.15)
        self.lights.append(("sun", low, 9.0))
        sun = bpy.data.objects.new("sun", low)
        self.things.link(sun)
        sun.rotation_euler = mathutils.Vector((1, 0.42, -0.13)).to_track_quat("-Z", "Y").to_euler()


def draw(parts, folder, scale, samples, device):
    """Inside Blender: the room in each of these lights."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = samples, True, 12
    if device == "GPU":
        chosen = bpy.context.preferences.addons["cycles"].preferences
        chosen.compute_device_type = "OPTIX"
        chosen.get_devices()
        for one in chosen.devices:
            one.use = one.type == "OPTIX"
    scene.cycles.device = device
    scene.view_settings.view_transform = "Raw"
    room = Room()
    room.shell()
    room.bench()
    room.tablelamp()
    room.shelves()
    room.picture(POSTER, 1.62, 1.72, 0.40)
    room.plant(-2.72, -0.55)
    room.rug()
    room.table()
    room.chair()
    room.sofa_left()
    for begins, ends in ((-0.40, -1.86), (-3.1, -3.55)):
        room.curtain(begins, ends)
    room.strip()
    room.screen()
    room.evening()
    room.sunset()
    world = bpy.data.worlds.new("dark")
    scene.world, world.use_nodes = world, True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)
    lens = bpy.data.cameras.new("camera")
    wide = (REACH["left"] + REACH["right"]) * TV[0]
    tall = (REACH["up"] + REACH["down"]) * TV[0]
    lens.sensor_fit, lens.sensor_width = "HORIZONTAL", 36
    lens.lens = 36 * (FRONT - EYE[1]) / wide
    lens.shift_x = (REACH["right"] - REACH["left"]) / 2 * TV[0] / wide
    lens.shift_y = (REACH["up"] - REACH["down"]) / 2 * TV[0] / wide
    camera = bpy.data.objects.new("camera", lens)
    room.things.link(camera)
    scene.camera, camera.location, camera.rotation_euler = camera, mathutils.Vector(EYE), (math.pi / 2, 0, 0)
    scene.render.resolution_x, scene.render.resolution_y = round(WIDE * scale), round(TALL * scale)
    scene.render.use_persistent_data = True
    scene.view_layers[0].use_pass_z = True
    shape = scene.render.image_settings
    for part in parts:
        room.light(part)
        shape.media_type = "MULTI_LAYER_IMAGE" if part == "middle" else "IMAGE"
        shape.file_format = "OPEN_EXR_MULTILAYER" if part == "middle" else "OPEN_EXR"
        shape.color_depth = "32" if part == "middle" else "16"
        scene.render.filepath = f"{folder}/{part}.exr"
        bpy.ops.render.render(write_still=True)


def main(words):
    """Outside Blender: the lights one after another, and what comes of them."""
    small = "--try" in words
    asked = [word for word in words if word in PARTS] or list(PARTS)
    scale, samples, device = (0.3, 48, "GPU") if small else (1.0, 110, "GPU")
    kept = KEPT / ("try" if small else "full")
    kept.mkdir(parents=True, exist_ok=True)
    subprocess.run(["blender", "-b", "--disable-autoexec", "--python-exit-code", "1", "-P", HERE, "--",
                    ",".join(asked), kept, str(scale), str(samples), device], check=True, stdout=subprocess.DEVNULL)


if __name__ == "__main__":
    if bpy:
        parts, folder, scale, samples, device = sys.argv[sys.argv.index("--") + 1:]
        draw(parts.split(","), folder, float(scale), int(samples), device)
    else:
        main(sys.argv[1:])
