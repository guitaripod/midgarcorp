"""room.py [--try]: renders the dark living room at the end of Solar Beam's page, lit by nothing but its television.

The page plays a picture on that television, so the room is rendered once for each third of the screen: red, green and
blue of `room` say how much of the light of the left, the middle and the right third falls on every spot, and the live
stage gives them the colours of what is on. `room-night` is what the window gives when the television is off. Both go to
`public/screenshots/solarbeam/stage`. Needs `blender`, ImageMagick and `avifenc`; `--try` renders small and coarse on the
processor into the current folder, to see that everything still works.
"""

import math
import pathlib
import random
import subprocess
import sys
import tempfile

try:
    import bpy
    import mathutils
except ImportError:
    bpy = None

SITE = pathlib.Path(__file__).resolve().parents[2]
STAGE = SITE / "public/screenshots/solarbeam/stage"

WIDE, SHAPE = 2200, 0.68
ROOM = (7.4, 6.4, 2.75)
BACK = 3.1
SCREEN = (2.24, 1.26)
MIDDLE = (0.0, BACK - 0.045, 1.50)
FRONT = MIDDLE[1] - 0.0185
EYE = (0.0, -2.85, 1.50)
LENS, FILM, LOWER = 24.0, 36, 0.035
THIRDS = ("left", "middle", "right")


class Room:
    """Everything that stands in the room."""

    def __init__(self):
        self.things = bpy.context.scene.collection.objects
        self.dice = random.Random(4)
        self.wall = self.stuff("wall", 0.42, 0.75, rough=(0.10, 220))
        self.white = self.stuff("white", 0.62, 0.9)
        self.floor = self.stuff("floor", 0.20, 0.30, rough=(0.08, 60), boards=True)
        self.sofa = self.stuff("sofa", 0.16, 0.95, rough=(0.5, 420), sheen=0.5)
        self.oak = self.stuff("oak", 0.26, 0.45, rough=(0.12, 50))
        self.black = self.stuff("black", 0.012, 0.35)
        self.leaf = self.stuff("leaf", 0.14, 0.42)
        self.clay = self.stuff("clay", 0.5, 0.6, rough=(0.2, 70))
        self.cloth = self.stuff("cloth", 0.45, 0.95, sheen=0.3)
        self.metal = self.stuff("metal", 0.5, 0.28, metal=1.0)
        self.wool = self.stuff("wool", 0.36, 1.0, rough=(1.0, 300), sheen=0.4)

    @staticmethod
    def stuff(name, grey, smooth, metal=0.0, rough=None, sheen=0.0, boards=False):
        """A material, grey where the colour in the room is the television's and else a colour: `smooth` is its roughness,
        `rough` how strongly and how finely its surface is uneven."""
        made = bpy.data.materials.new(name)
        made.use_nodes = True
        tree = made.node_tree
        skin, place = tree.nodes["Principled BSDF"], tree.nodes.new("ShaderNodeTexCoord")
        shade = grey if isinstance(grey, tuple) else (grey, grey, grey)
        skin.inputs["Base Color"].default_value = (*shade, 1)
        skin.inputs["Roughness"].default_value, skin.inputs["Metallic"].default_value = smooth, metal
        skin.inputs["Sheen Weight"].default_value = sheen
        if boards:
            turned, plank = tree.nodes.new("ShaderNodeMapping"), tree.nodes.new("ShaderNodeTexBrick")
            turned.inputs["Rotation"].default_value = (0, 0, math.pi / 2)
            for told, value in (("Scale", 1.0), ("Brick Width", 1.9), ("Row Height", 0.17), ("Mortar Size", 0.0022)):
                plank.inputs[told].default_value = value
            for told, much in (("Color1", 1.2), ("Color2", 0.66), ("Mortar", 0.05)):
                plank.inputs[told].default_value = (*(value * much for value in shade), 1)
            tree.links.new(place.outputs["Object"], turned.inputs[0])
            tree.links.new(turned.outputs[0], plank.inputs[0])
            tree.links.new(plank.outputs[0], skin.inputs["Base Color"])
        if rough:
            noise, bump = tree.nodes.new("ShaderNodeTexNoise"), tree.nodes.new("ShaderNodeBump")
            noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = rough[1], 6
            bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = rough[0], 0.01
            tree.links.new(place.outputs["Object"], noise.inputs[0])
            tree.links.new(noise.outputs[0], bump.inputs["Height"])
            tree.links.new(bump.outputs[0], skin.inputs["Normal"])
        return made

    def block(self, size, at, stuff, round_=0.0, steps=3, turn=(0, 0, 0)):
        """A box, with its edges rounded where that shows."""
        bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=turn)
        made = bpy.context.object
        made.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        made.data.materials.append(stuff)
        if round_:
            edge = made.modifiers.new("edge", "BEVEL")
            edge.width, edge.segments = round_, steps
            made.data.polygons.foreach_set("use_smooth", [True] * len(made.data.polygons))
            made.modifiers.new("light", "WEIGHTED_NORMAL")
        return made

    def cushion(self, size, at, stuff, puff, turn):
        """A cushion that someone has leaned on."""
        made = self.block(size, at, stuff, min(size) * 0.34, 5, turn)
        made.modifiers.remove(made.modifiers["light"])
        soft = made.modifiers.new("soft", "SUBSURF")
        soft.levels = soft.render_levels = 3
        clouds = bpy.data.textures.new("creases", "CLOUDS")
        clouds.noise_scale = 0.35
        creased = made.modifiers.new("creased", "DISPLACE")
        creased.texture, creased.strength, creased.mid_level = clouds, puff, 0.5

    def rod(self, radius, long, at, stuff, sides=32):
        bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=long, location=at, vertices=sides)
        bpy.context.object.data.materials.append(stuff)
        bpy.ops.object.shade_smooth_by_angle()

    def sheet(self, name, corners, faces, stuff, finer=0):
        """A thin thing out of its corners."""
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(corners, [], faces)
        mesh.materials.append(stuff)
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        made = bpy.data.objects.new(name, mesh)
        self.things.link(made)
        if finer:
            made.modifiers.new("soft", "SUBSURF").render_levels = finer
        return made

    def shell(self):
        """Walls, floor and ceiling, with a window at the left."""
        wide, deep, high = ROOM
        side, along = -wide / 2 - 0.05, BACK - deep / 2
        self.block((wide, 0.1, high), (0, BACK + 0.05, high / 2), self.wall)
        self.block((wide, deep, 0.1), (0, along, -0.05), self.floor)
        self.block((wide, deep, 0.1), (0, along, high + 0.05), self.white)
        self.block((0.1, deep, high), (wide / 2 + 0.05, along, high / 2), self.wall)
        for size, at in (((0.1, 1.2, high), (side, BACK - 0.6, high / 2)), ((0.1, deep, 0.42), (side - 0.002, along, 0.21)),
                         ((0.1, deep, 0.25), (side - 0.002, along, high - 0.12)), ((0.1, 1.6, high), (side, BACK - deep + 0.8, high / 2))):
            self.block(size, at, self.wall)
        self.block((wide, 0.02, 0.09), (0, BACK - 0.01, 0.045), self.white)

    def bench(self):
        """The television's bench, and what stands on it."""
        self.block((SCREEN[0] + 0.022, 0.035, SCREEN[1] + 0.022), MIDDLE, self.black, 0.004)
        self.block((2.9, 0.42, 0.36), (0, BACK - 0.24, 0.34), self.oak, 0.008)
        for number in range(44):
            self.block((0.028, 0.012, 0.33), (-1.42 + number * 0.0660, BACK - 0.455, 0.34), self.oak, 0.004)
        self.block((1.06, 0.09, 0.06), (0, BACK - 0.24, 0.553), self.black, 0.02)
        for at, high, wide in ((-1.12, 0.20, 0.03), (-1.075, 0.23, 0.035), (-1.03, 0.19, 0.028), (-0.995, 0.215, 0.03)):
            book = self.dice.choice((self.clay, self.oak, self.cloth))
            self.block((wide, 0.15, high), (at, BACK - 0.22, 0.52 + high / 2), book, 0.002)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.095, location=(1.16, BACK - 0.24, 0.615), segments=48, ring_count=24)
        bpy.context.object.data.materials.append(self.clay)
        bpy.ops.object.shade_smooth()

    def plant(self, x=2.55, y=BACK - 0.5):
        """A plant at the right of the set."""
        dice = self.dice
        self.rod(0.19, 0.36, (x, y, 0.18), self.clay, 64)
        self.rod(0.022, 1.1, (x, y, 0.8), self.oak)
        for _ in range(26):
            high = 0.36 + 0.95 * dice.random() ** 0.8
            root = (x + dice.uniform(-.05, .05), y + dice.uniform(-.05, .05), high)
            turn, rise, long, wide = dice.uniform(0, 6.28), dice.uniform(.25, .62), dice.uniform(.34, .62), dice.uniform(.045, .085)
            corners, steps = [], 9
            for step in range(steps + 1):
                part = step / steps
                out, drop = long * part, rise * part - 0.55 * long * part * part * (0.6 + 0.4 * dice.random())
                half = wide * math.sin(math.pi * min(part * 0.92 + 0.06, 1)) ** 0.75
                corners += [(out * math.cos(turn) - side * half * math.sin(turn), out * math.sin(turn) + side * half * math.cos(turn),
                             drop - abs(side) * half * 0.28) for side in (-1, 0, 1)]
            faces = [(at, at + 1, at + 4, at + 3) for step in range(steps) for at in (step * 3, step * 3 + 1)]
            self.sheet("leaf", corners, faces, self.leaf, 2).location = root

    def lamp(self, x=-2.55, y=BACK - 0.55):
        """A standing lamp that is off."""
        self.rod(0.012, 1.62, (x, y, 0.81), self.metal)
        self.rod(0.15, 0.02, (x, y, 0.01), self.metal, 64)
        bpy.ops.mesh.primitive_cone_add(radius1=0.23, radius2=0.15, depth=0.30, location=(x, y, 1.70), vertices=96, end_fill_type="NOTHING")
        bpy.context.object.data.materials.append(self.cloth)
        bpy.ops.object.shade_smooth()

    def curtain(self, begins, ends, folds=160):
        corners = []
        for fold in range(folds + 1):
            y = begins + (ends - begins) * fold / folds
            x = -ROOM[0] / 2 + 0.10 + 0.035 * math.sin(fold * 0.62) + 0.012 * math.sin(fold * 1.7)
            corners += [(x, y, 0.02), (x, y, ROOM[2] - 0.06)]
        self.sheet("curtain", corners, [(2 * fold, 2 * fold + 1, 2 * fold + 3, 2 * fold + 2) for fold in range(folds)], self.cloth)

    def seats(self, y=-1.02):
        """The rug, the table and the sofa one looks over."""
        self.block((3.3, 2.3, 0.02), (0, 0.55, 0.01), self.wool, 0.008)
        self.rod(0.46, 0.035, (0.25, 0.75, 0.38), self.oak, 128)
        for leg in range(3):
            turn = leg * 2.09 + .4
            self.rod(0.016, 0.38, (0.25 + 0.30 * math.cos(turn), 0.75 + 0.30 * math.sin(turn), 0.19), self.oak)
        self.block((0.20, 0.14, 0.022), (0.10, 0.72, 0.408), self.cloth, 0.003, turn=(0, 0, 0.3))
        self.block((0.19, 0.13, 0.018), (0.10, 0.72, 0.428), self.clay, 0.003, turn=(0, 0, 0.5))
        self.rod(0.040, 0.09, (0.47, 0.70, 0.443), self.clay, 64)
        self.block((2.62, 0.90, 0.30), (0.05, y + 0.10, 0.22), self.sofa, 0.06, 5)
        self.block((2.62, 0.22, 0.60), (0.05, y - 0.28, 0.50), self.sofa, 0.09, 6)
        for x in (-1.32, 1.42):
            self.block((0.22, 0.98, 0.58), (x, y + 0.08, 0.32), self.sofa, 0.09, 6)
        for x in (-0.80, 0.05, 0.90):
            self.cushion((0.86, 0.20, 0.46), (x, y - 0.13, 0.70), self.sofa, 0.035, (0.16, 0, self.dice.uniform(-.02, .02)))
        self.cushion((0.46, 0.15, 0.42), (-0.98, y + 0.06, 0.78), self.cloth, 0.03, (0.25, 0.12, 0.22))
        self.cushion((0.42, 0.14, 0.40), (1.10, y + 0.06, 0.76), self.clay, 0.03, (0.28, -0.10, -0.3))

    def shine(self, size, at, strength, turn=(math.pi / 2, 0, 0)):
        """A plane that gives light."""
        bpy.ops.mesh.primitive_plane_add(size=1, location=at, rotation=turn)
        made = bpy.context.object
        made.scale = (*size, 1)
        light = bpy.data.materials.new("light")
        light.use_nodes = True
        tree = light.node_tree
        tree.nodes.clear()
        glow, out = tree.nodes.new("ShaderNodeEmission"), tree.nodes.new("ShaderNodeOutputMaterial")
        glow.inputs[0].default_value, glow.inputs[1].default_value = (1, 1, 1, 1), strength
        tree.links.new(glow.outputs[0], out.inputs[0])
        made.data.materials.append(light)


def draw(part, out, wide, samples, device):
    """Inside Blender: the room in the light of one third of the screen, or of the window."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = samples, True, 10
    if device == "GPU":
        chosen = bpy.context.preferences.addons["cycles"].preferences
        chosen.compute_device_type = "OPTIX"
        chosen.get_devices()
        for one in chosen.devices:
            one.use = one.type == "OPTIX"
    scene.cycles.device = device
    scene.view_settings.view_transform = "Standard"
    room = Room()
    room.shell()
    room.bench()
    room.plant()
    room.lamp()
    room.curtain(BACK - 1.62, BACK - 0.95)
    room.curtain(BACK - 4.9, BACK - 4.3)
    room.seats()
    third = SCREEN[0] / 3
    for number, name in enumerate(THIRDS, -1):
        room.shine((third, SCREEN[1]), (MIDDLE[0] + number * third, FRONT, MIDDLE[2]), 7.0 if part == name else 0.0)
    if part == "night":
        room.shine((3.2, 2.0), (-ROOM[0] / 2 - 0.9, BACK - 2.9, 1.9), 0.85, (0, math.pi / 2, 0))
    world = bpy.data.worlds.new("dark")
    scene.world, world.use_nodes = world, True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)
    lens = bpy.data.cameras.new("camera")
    lens.lens, lens.sensor_width, lens.shift_y = LENS, FILM, -LOWER
    camera = bpy.data.objects.new("camera", lens)
    room.things.link(camera)
    scene.camera, camera.location, camera.rotation_euler = camera, mathutils.Vector(EYE), (math.pi / 2, 0, 0)
    scene.render.resolution_x, scene.render.resolution_y = wide, int(wide * SHAPE)
    scene.render.image_settings.file_format, scene.render.image_settings.color_depth = "PNG", "16"
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)


def pack(folder, out, wide):
    """Lays the thirds into one picture and takes the screen itself out, where the page puts its own."""
    import numpy as np
    from PIL import Image
    high = int(wide * SHAPE)

    def seen(name):
        raw = subprocess.run(["magick", folder / f"{name}.png", "-alpha", "off", "-depth", "16", "-endian", "LSB", "rgb:-"],
                             capture_output=True, check=True).stdout
        grey = (np.frombuffer(raw, "<u2").reshape(high, wide, 3).astype(np.float32) / 65535).mean(axis=2)
        return np.where(grey <= .04045, grey / 12.92, ((grey + .055) / 1.055) ** 2.4)

    def shown(light):
        curved = np.where(light <= .0031308, light * 12.92, 1.055 * np.power(np.maximum(light, 1e-9), 1 / 2.4) - .055)
        return Image.fromarray((np.clip(curved, 0, 1) * 255 + .5).astype("uint8"))

    lit, night = np.stack([seen(name) for name in THIRDS], 2), seen("night")
    span = FILM / LENS * (FRONT - EYE[1])
    half, tall, level = SCREEN[0] / 2 / span, SCREEN[1] / 2 / span / SHAPE, .5 - LOWER / SHAPE
    print("the screen: left, top, right, bottom", *(round(side, 5) for side in (.5 - half, level - tall, .5 + half, level + tall)))
    inside = (slice(int((level - tall) * high) - 1, int((level + tall) * high) + 2), slice(int((.5 - half) * wide) - 1, int((.5 + half) * wide) + 2))
    lit[inside], night[inside] = 0, 0
    for picture, name, quality, colours in ((shown(lit), "room", 66, "444"), (shown(night * 2).resize((900, round(900 * SHAPE)), Image.LANCZOS), "room-night", 60, "400")):
        picture.save(folder / "packed.png")
        subprocess.run(["avifenc", "-d", "10", "-q", str(quality), "-s", "5", "-y", colours, folder / "packed.png", out / f"{name}.avif"],
                       check=True, stdout=subprocess.DEVNULL)
        print(name, (out / f"{name}.avif").stat().st_size // 1024, "KB")


def main(small):
    """Outside Blender: the four lights one after another, and what comes of them."""
    wide, samples, device, out = (550, 12, "CPU", pathlib.Path.cwd()) if small else (WIDE, 90, "GPU", STAGE)
    with tempfile.TemporaryDirectory() as made:
        folder = pathlib.Path(made)
        for part in (*THIRDS, "night"):
            subprocess.run(["blender", "-b", "--disable-autoexec", "--python-exit-code", "1", "-P", __file__, "--",
                            part, folder / f"{part}.png", str(wide), str(samples), device], check=True, stdout=subprocess.DEVNULL)
        pack(folder, out, wide)


if __name__ == "__main__":
    if bpy:
        part, out, wide, samples, device = sys.argv[sys.argv.index("--") + 1:]
        draw(part, out, int(wide), int(samples), device)
    else:
        main("--try" in sys.argv)
