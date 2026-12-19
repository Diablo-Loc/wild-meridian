"""Render a static geometry review from the game export. Not WebGL evidence."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

src, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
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
        source = asset_home / (g["texture"] + "-color.webp")
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(source), check_existing=True)
        b = tree.nodes.new("ShaderNodeMixRGB")
        b.blend_type = "MULTIPLY"
        b.inputs[0].default_value = 1
        tree.links.new(out, b.inputs[1]); tree.links.new(tex.outputs["Color"], b.inputs[2])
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
