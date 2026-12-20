"""Render a static geometry review from the game export. Not WebGL evidence."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
src, output = map(Path, args[:2])
d = json.loads(src.read_text())
asset_home = Path(__file__).resolve().parents[1] / "dist/media/materials"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.render.threads_mode, scene.render.threads = "FIXED", 4
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 800, 450, 100

axes = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def groups(flat, n):
    return list(zip(*(iter(flat),) * n))

def material(g):
    mat = bpy.data.materials.new(g["name"])
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = g["roughness"]
    info = tree.nodes.new("ShaderNodeObjectInfo")
    mix = tree.nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    tree.links.new(info.outputs["Color"], mix.inputs[1])
    mix.inputs[2].default_value = (*g["base"], 1)
    out = mix.outputs[0]
    if g["colors"]:
        col = tree.nodes.new("ShaderNodeVertexColor")
        col.layer_name = "GameColor"
        b = tree.nodes.new("ShaderNodeMixRGB")
        b.blend_type = "MULTIPLY"
        b.inputs[0].default_value = 1
        tree.links.new(out, b.inputs[1]); tree.links.new(col.outputs["Color"], b.inputs[2])
        out = b.outputs[0]
    if g["uv"] and g["texture"]:
        fir_name = g["texture"].removeprefix("fir:") if g["texture"].startswith("fir:") else None
        source = asset_home.parent / "fir" / (fir_name + ".webp") if fir_name else asset_home / (g["texture"] + "-color.webp")
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(source), check_existing=True)
        b = tree.nodes.new("ShaderNodeMixRGB")
        b.blend_type = "MULTIPLY"
        b.inputs[0].default_value = 1
        tree.links.new(out, b.inputs[1]); tree.links.new(tex.outputs["Color"], b.inputs[2])
        if fir_name == "needles":
            threshold = tree.nodes.new("ShaderNodeMath")
            threshold.operation = "GREATER_THAN"
            threshold.inputs[1].default_value = .46
            tree.links.new(tex.outputs["Alpha"], threshold.inputs[0])
            tree.links.new(threshold.outputs[0], bsdf.inputs["Alpha"])
        out = b.outputs[0]
    tree.links.new(out, bsdf.inputs["Base Color"])
    return mat

for g in d["meshGroups"]:
    p = groups(g["positions"],3)
    indices = g["index"] if g["index"] is not None else range(len(p))
    mesh = bpy.data.meshes.new(g["name"])
    mesh.from_pydata(p, [], groups(indices,3))
    if g["colors"]:
        attrib = mesh.color_attributes.new(name="GameColor", type="FLOAT_COLOR", domain="POINT")
        attrib.data.foreach_set("color", [v for c in groups(g["colors"],3) for v in (*c,1)])
    if g["uv"]:
        uv = groups(g["uv"],2)
        layer = mesh.uv_layers.new(name="UVMap")
        layer.uv.foreach_set("vector", [v for loop in mesh.loops for v in uv[loop.vertex_index]])
    mesh.polygons.foreach_set("use_smooth", [g["smooth"]]*len(mesh.polygons))
    mesh.materials.append(material(g))
    for matrix, shade in g["instanceRows"]:
        obj = bpy.data.objects.new(g["name"], mesh)
        scene.collection.objects.link(obj)
        obj.matrix_world = axes @ Matrix(groups(matrix,4)).transposed()
        obj.color = (*shade,1)

if (d.get("planting") or {}).get("kind") == "fir":
    if len(args) != 3:
        raise ValueError("The fir study needs the official local Poly Haven .blend file")
    source_blend = Path(args[2]).resolve(strict=True)
    label = "fir_sapling_medium_c_LOD2"
    # Append single mesh; do not open/execute the source scene and its nodes.
    with bpy.data.libraries.load(str(source_blend), link=False) as (upstream, local):
        if label not in upstream.objects:
            raise ValueError("Expected Poly Haven LOD2 specimen missing")
        local.objects = [label]
    fir = local.objects[0]
    mesh = fir.data
    mesh.calc_loop_triangles()
    if len(mesh.loop_triangles) != 8393:
        raise ValueError("Unexpected LOD2 complexity")
    attr = mesh.attributes.get("UVMap")
    if attr is None:
        raise ValueError("Expected corner UV data")
    coords = [(item.vector.x, item.vector.y) for item in attr.data]
    layer = mesh.uv_layers.active
    if layer is None:
        layer = mesh.uv_layers.new(name="ReviewUV")
        layer.uv.foreach_set("vector", [v for pair in coords for v in pair])
    def fir_mat(kind):
        mat = bpy.data.materials.new("Poly Haven study " + kind)
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        links = mat.node_tree.links
        shader = nodes.get("Principled BSDF")
        shader.inputs["Roughness"].default_value = .86
        tex = nodes.new("ShaderNodeTexImage")
        folder = source_blend.parent / "textures"
        tex.image = bpy.data.images.load(str(folder / f"fir_sapling_medium_{kind}_diff_1k.png"))
        links.new(tex.outputs["Color"], shader.inputs["Base Color"])
        if kind == "twigs":
            alpha = nodes.new("ShaderNodeTexImage")
            alpha.image = bpy.data.images.load(str(folder / "fir_sapling_medium_twigs_alpha_1k.png"))
            alpha.image.colorspace_settings.name = "Non-Color"
            threshold = nodes.new("ShaderNodeMath")
            threshold.operation = "GREATER_THAN"
            threshold.inputs[1].default_value = .46
            links.new(alpha.outputs["Color"], threshold.inputs[0])
            links.new(threshold.outputs[0], shader.inputs["Alpha"])
        return mat
    branches, twigs = fir_mat("branches"), fir_mat("twigs")
    for i, old in enumerate(mesh.materials[:]):
        mesh.materials[i] = twigs if old and old.name.endswith("_twigs") else branches
    plant = d["planting"]
    scene.collection.objects.link(fir)
    fir.hide_render = False
    fir.hide_viewport = False
    fir.location = axes.to_3x3() @ Vector(plant["at"])
    fir.rotation_euler = (0, 0, plant["rotation"])
    scale = plant["height"] / max(v.co.z for v in mesh.vertices)
    fir.scale = (scale,) * 3
    print("Fir study: 8393 LOD2 triangles, local diffuse + alpha only")

day = max(0, math.sin((d["hour"]-6)*math.pi/12))
scene.world = bpy.data.worlds.new("Off-line diffuse sky")
scene.world.use_nodes = True
back = scene.world.node_tree.nodes["Background"]
back.inputs["Color"].default_value = (.55,.72,.92,1)
back.inputs["Strength"].default_value = .13 + .46*day
sun = bpy.data.lights.new("Reference sun", "SUN")
sun.energy = .10 + 2*day
sun.angle = math.radians(3)
sun.color = (1,.91,.77) if day>.48 else (1,.66,.40)
s = bpy.data.objects.new("Reference sun",sun)
scene.collection.objects.link(s)
a=(d["hour"]-6)*math.pi/12
s.rotation_euler = (axes.to_3x3() @ Vector((math.cos(a)*.82,-max(.1,day),.47))).to_track_quat("-Z","Y").to_euler()
camera_data = bpy.data.cameras.new("Browser eye pose")
camera_data.sensor_fit = "VERTICAL"
camera_data.lens = camera_data.sensor_height / (2*math.tan(math.radians(67)*.5))
camera_data.clip_start, camera_data.clip_end = .12,10500
camera = bpy.data.objects.new("Browser eye pose",camera_data)
scene.collection.objects.link(camera)
camera.location = axes.to_3x3() @ Vector(d["at"])
camera.rotation_euler = (axes.to_3x3() @ Vector(d["aim"])).to_track_quat("-Z","Y").to_euler()
scene.camera = camera
scene.render.filepath = str(output.resolve())
scene.render.image_settings.file_format = "PNG"
bpy.ops.render.render(write_still=True)
