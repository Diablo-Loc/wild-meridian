"""Pack the vetted Poly Haven variant C LOD2 mesh. Run inside Blender."""
import struct
import sys
from pathlib import Path
import bpy

source, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
name = "fir_sapling_medium_c_LOD2"
with bpy.data.libraries.load(str(source.resolve(strict=True)), link=False) as (available, chosen):
    if name not in available.objects:
        raise ValueError("Cannot find Poly Haven variant C LOD2")
    chosen.objects = [name]
mesh = chosen.objects[0].data
mesh.calc_loop_triangles()
if len(mesh.loop_triangles) != 8393:
    raise ValueError("Unexpected upstream triangle count")
uv = mesh.attributes["UVMap"].data
pos = mesh.vertices
normals = mesh.corner_normals
records, dedup = [], {}
groups = [[], []]
pack = struct.Struct("<3h3bx2h2x").pack
for triangle in mesh.loop_triangles:
    part = int(mesh.materials[triangle.material_index].name.endswith("_twigs"))
    for i in triangle.loops:
        p = pos[mesh.loops[i].vertex_index].co
        n = normals[i].vector
        t = uv[i].vector
        key = pack(round(p.x * 4096), round(p.z * 4096), round(-p.y * 4096),
                   round(n.x * 127), round(n.z * 127), round(-n.y * 127),
                   round(t.x * 4096), round(t.y * 4096))
        if key not in dedup:
            dedup[key] = len(records)
            records.append(key)
        groups[part].append(dedup[key])
indices = groups[0]+groups[1]
if len(records) >= 65536 or not all(groups):
    raise ValueError("Incompatible mesh")
header = struct.pack("<4sIII", b"WMF1", len(records), len(groups[0]), len(groups[1]))
output.write_bytes(header + b"".join(records) + struct.pack(f"<{len(indices)}H", *indices))
print(len(records), len(groups[0])//3, len(groups[1])//3, output.stat().st_size)
