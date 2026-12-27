"""telescope.py [--try]: renders the James Webb telescope of Solar Beam's page out of NASA's own model of it.

Two pictures go to `public/screenshots/solarbeam/stage`: `webb`, the telescope alone on nothing, and `webb-mirror`, which
says of every pixel of its golden mirror which spot of the mirror it is, so that the live stage can let a nebula slide
across it. The model is fetched once into `~/.cache/solarbeam-stage`. Needs `blender` and `avifenc`; `--try` renders small
and coarse on the processor into the current folder, to see that everything still works.
"""

import math
import pathlib
import subprocess
import sys
import tempfile
import urllib.request

try:
    import bpy
    import mathutils
except ImportError:
    bpy = None

SITE = pathlib.Path(__file__).resolve().parents[2]
STAGE = SITE / "public/screenshots/solarbeam/stage"
MODEL = pathlib.Path.home() / ".cache/solarbeam-stage/jwst_b.glb"
MODEL_FROM = (
    "https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/model/james-webb-space-telescope-(b)/"
    "James%20Webb%20Space%20Telescope%20(B).glb")

SEEN = {"from": (11, -19, 8.0), "to": (0.3, -0.6, 0.95), "lens": 43, "roll": 9, "light": 0.35}
SHAPE = 0.82
MIRROR = 7.2
"""How many metres across the square is that `webb-mirror` counts its places in."""

FINISH = [
    ("TopReflector", (0.62, 0.40, 0.13), 1.0, 0.16, None),
    ("JWST-mirror-sm", (0.30, 0.31, 0.34), 0.9, 0.30, None),
    ("FoilLayer5", (0.72, 0.50, 0.58), 0.85, 0.24, (0.22, 2.2)),
    ("FoilBase", (0.72, 0.50, 0.58), 0.85, 0.24, (0.22, 2.2)),
    ("PURPLEY", (0.72, 0.50, 0.58), 0.85, 0.24, (0.22, 2.2)),
    ("FoilLayer", (0.80, 0.80, 0.84), 0.92, 0.20, (0.16, 1.6)),
    ("gold", (0.95, 0.62, 0.22), 1.0, 0.24, (0.25, 9)),
    ("silver", (0.72, 0.73, 0.76), 1.0, 0.28, (0.22, 7)),
    ("Solar", (0.02, 0.035, 0.13), 0.4, 0.22, None),
    ("black", (0.022, 0.022, 0.025), 0.1, 0.5, None),
    ("bracket", (0.20, 0.20, 0.215), 0.5, 0.42, None),
    ("grey", (0.20, 0.20, 0.215), 0.5, 0.42, None),
    ("white", (0.8, 0.8, 0.8), 0.0, 0.5, None),
    ("", (0.30, 0.28, 0.29), 0.5, 0.45, None)]
"""What the model's materials are made of, by the first of these words in their names: colour, metal, roughness, and how
strongly and how finely the foil is creased."""

PANELS = [
    (-2.2, .55, .55, .35, .28, (1.0, .84, .62), .62), (.9, .25, .18, .75, .16, (.36, .62, 1.0), 2.9),
    (-.6, .95, .9, .14, .20, (.70, .82, 1.0), .55), (2.5, .1, .10, .9, .10, (1.0, .60, .36), 2.6),
    (-1.25, -.35, .6, .10, .14, (.8, .5, .75), .8)]
"""The studio the gold and the foil mirror: soft panels at a longitude and a latitude, half as wide and high as given."""


def studio(wide=1024):
    """The light around the telescope, unrolled."""
    import numpy as np
    high = wide // 2
    down, across = np.mgrid[0:high, 0:wide]
    across, up = (across + .5) / wide * 2 * np.pi - np.pi, np.pi / 2 - (down + .5) / high * np.pi
    whole = np.zeros((high, wide, 3)) + np.array([.010, .014, .026])
    whole += np.exp(-(up / .5) ** 2)[..., None] * np.array([.020, .028, .050])
    for middle, height, half, tall, soft, colour, strength in PANELS:
        beside = np.abs((across - middle + np.pi) % (2 * np.pi) - np.pi)
        lit = np.clip((half - beside) / soft + .5, 0, 1) * np.clip((tall - np.abs(up - height)) / soft + .5, 0, 1)
        whole += (lit * lit * (3 - 2 * lit))[..., None] * np.array(colour) * strength
    return whole.astype("float32")


def mirror_of(mesh):
    """The middle of the golden mirror and its two axes, from the faces that look at the sky."""
    world, turn = mesh.matrix_world, mesh.matrix_world.to_3x3()
    slots = [number for number, one in enumerate(mesh.data.materials) if "TopReflector" in one.name]

    def middle(faces):
        return sum((world @ face.center * face.area for face in faces), mathutils.Vector()) / sum(face.area for face in faces)

    faces = [face for face in mesh.data.polygons if face.material_index in slots]
    first = middle(faces)
    faces = [face for face in faces if (world @ face.center - first).length < 4.2 and (turn @ face.normal).y < -0.6]
    ahead = sum((turn @ face.normal * face.area for face in faces), mathutils.Vector()).normalized()
    right = mathutils.Vector((1, 0, 0))
    up = ahead.cross(right).normalized()
    return middle(faces), right, up if up.z > 0 else -up


def painted(material, colour, metal, rough, creased):
    """One of the materials of the telescope as it is."""
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    out, skin = tree.nodes.new("ShaderNodeOutputMaterial"), tree.nodes.new("ShaderNodeBsdfPrincipled")
    skin.inputs["Base Color"].default_value = (*colour, 1)
    skin.inputs["Metallic"].default_value, skin.inputs["Roughness"].default_value = metal, rough
    if creased:
        noise, place, bump = (tree.nodes.new(kind) for kind in ("ShaderNodeTexNoise", "ShaderNodeTexCoord", "ShaderNodeBump"))
        noise.inputs["Detail"].default_value, noise.inputs["Scale"].default_value = 5, creased[1]
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = creased[0], 0.12
        tree.links.new(place.outputs["Object"], noise.inputs["Vector"])
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], skin.inputs["Normal"])
    tree.links.new(skin.outputs[0], out.inputs[0])


def mapped(material, middle, axes):
    """A material that shines with its own place on the mirror, red across and green up, or black where there is none."""
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    out, shine = tree.nodes.new("ShaderNodeOutputMaterial"), tree.nodes.new("ShaderNodeEmission")
    shine.inputs["Color"].default_value = (0, 0, 0, 1)
    if "TopReflector" in material.name:
        here, away = tree.nodes.new("ShaderNodeNewGeometry"), tree.nodes.new("ShaderNodeVectorMath")
        away.operation, away.inputs[1].default_value = "SUBTRACT", middle
        colour = tree.nodes.new("ShaderNodeCombineColor")
        colour.inputs[2].default_value = 1
        tree.links.new(here.outputs["Position"], away.inputs[0])
        for number, axis in enumerate(axes):
            along, part = tree.nodes.new("ShaderNodeVectorMath"), tree.nodes.new("ShaderNodeMath")
            along.operation, along.inputs[1].default_value = "DOT_PRODUCT", axis
            part.operation, part.inputs[1].default_value, part.inputs[2].default_value = "MULTIPLY_ADD", 1 / MIRROR, 0.5
            tree.links.new(away.outputs[0], along.inputs[0])
            tree.links.new(along.outputs["Value"], part.inputs[0])
            tree.links.new(part.outputs[0], colour.inputs[number])
        tree.links.new(colour.outputs[0], shine.inputs["Color"])
    tree.links.new(shine.outputs[0], out.inputs[0])


def surrounded(scene, whole):
    """Puts the studio around the telescope, or nothing."""
    world = bpy.data.worlds.new("around")
    scene.world, world.use_nodes = world, True
    tree = world.node_tree
    tree.nodes.clear()
    out, ground = tree.nodes.new("ShaderNodeOutputWorld"), tree.nodes.new("ShaderNodeBackground")
    ground.inputs[0].default_value = (0, 0, 0, 1)
    if whole is not None:
        import numpy as np
        sheet, picture = tree.nodes.new("ShaderNodeTexEnvironment"), whole[::-1]
        image = bpy.data.images.new("studio", picture.shape[1], picture.shape[0], float_buffer=True)
        image.colorspace_settings.name = "Linear Rec.709"
        image.pixels.foreach_set(np.concatenate([picture, np.ones((*picture.shape[:2], 1), "float32")], 2).ravel().astype("float32"))
        image.update()
        sheet.image = image
        place = tree.nodes.new("ShaderNodeTexCoord")
        tree.links.new(place.outputs["Generated"], sheet.inputs[0])
        tree.links.new(sheet.outputs[0], ground.inputs[0])
    tree.links.new(ground.outputs[0], out.inputs[0])


def lit(scene, kind, energy, size, place, colour):
    """A lamp that looks at the telescope."""
    lamp = bpy.data.lights.new("lamp", kind)
    lamp.energy, lamp.color = energy, colour
    if kind == "AREA":
        lamp.size = size
    else:
        lamp.angle = size
    stood = bpy.data.objects.new("lamp", lamp)
    scene.collection.objects.link(stood)
    stood.location = place
    stood.rotation_euler = (mathutils.Vector((0, 0, 1.5)) - mathutils.Vector(place)).to_track_quat("-Z", "Y").to_euler()


def framed(scene, wide):
    """The camera."""
    lens = bpy.data.cameras.new("camera")
    lens.lens = SEEN["lens"]
    camera = bpy.data.objects.new("camera", lens)
    scene.collection.objects.link(camera)
    scene.camera, camera.location = camera, SEEN["from"]
    look = (mathutils.Vector(SEEN["to"]) - camera.location).to_track_quat("-Z", "Y")
    camera.rotation_euler = (look @ mathutils.Quaternion((0, 0, 1), math.radians(SEEN["roll"]))).to_euler()
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = wide, int(wide * SHAPE), 100


def draw(what, out, wide, samples, device):
    """Inside Blender: one of the two pictures."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(MODEL))
    scene, beauty = bpy.context.scene, what == "webb"
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = samples, beauty, 8
    if device == "GPU":
        chosen = bpy.context.preferences.addons["cycles"].preferences
        chosen.compute_device_type = "OPTIX"
        chosen.get_devices()
        for one in chosen.devices:
            one.use = one.type == "OPTIX"
    scene.cycles.device = device
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard" if beauty else "Raw"
    scene.view_settings.exposure = SEEN["light"]
    mesh = next(one for one in bpy.data.objects if one.type == "MESH")
    middle, *axes = mirror_of(mesh)
    for material in mesh.data.materials:
        if beauty:
            painted(material, *next(told[1:] for told in FINISH if told[0] in material.name))
        else:
            mapped(material, middle, axes)
    surrounded(scene, studio() if beauty else None)
    if beauty:
        lit(scene, "SUN", 2.6, 0.01, (-14, 6, -6), (1.0, 0.93, 0.84))
        lit(scene, "AREA", 900, 5, (-9, -8, 12), (1.0, 0.86, 0.68))
    framed(scene, wide)
    kept = scene.render.image_settings
    kept.file_format, kept.color_mode, kept.color_depth = "PNG", "RGBA", "8" if beauty else "16"
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)


def main(small):
    """Outside Blender: both pictures, packed for the stage."""
    if not MODEL.exists():
        MODEL.parent.mkdir(parents=True, exist_ok=True)
        MODEL.write_bytes(urllib.request.urlopen(MODEL_FROM).read())
    device, out = ("CPU", pathlib.Path.cwd()) if small else ("GPU", STAGE)
    with tempfile.TemporaryDirectory() as folder:
        for what, wide, samples, how in (("webb", 1760, 220, ["-q", "66", "--qalpha", "80", "-y", "420"]),
                                         ("webb-mirror", 1000, 64, ["-q", "84", "-y", "444"])):
            wide, samples = (wide // 4, samples // 24) if small else (wide, samples)
            whole = pathlib.Path(folder) / f"{what}.png"
            subprocess.run(["blender", "-b", "--disable-autoexec", "--python-exit-code", "1", "-P", __file__, "--",
                            what, whole, str(wide), str(samples), device],
                           check=True, stdout=subprocess.DEVNULL)
            if what == "webb-mirror":
                subprocess.run(["magick", whole, "-background", "black", "-flatten", "-depth", "8", whole], check=True)
            subprocess.run(["avifenc", *how, "-s", "4", whole, out / f"{what}.avif"], check=True, stdout=subprocess.DEVNULL)
            print(what, (out / f"{what}.avif").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    if bpy:
        what, out, wide, samples, device = sys.argv[sys.argv.index("--") + 1:]
        draw(what, out, int(wide), int(samples), device)
    else:
        main("--try" in sys.argv)
