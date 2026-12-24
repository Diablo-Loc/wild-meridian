"""Pack the official Poly Haven Fir Tree 01 C LOD2 mesh into a bounded web LOD.
Run in Blender 4.3: blender -b --python tools/pack-mature-fir.py -- input.blend output.bin
"""
import bpy, bmesh, struct, sys
from pathlib import Path
source, output = map(Path, sys.argv[sys.argv.index('--')+1:])
with bpy.data.libraries.load(str(source.resolve(strict=True)), link=False) as (a,b):
    b.objects=['fir_tree_01_b_LOD2']
ob=b.objects[0]
ob.data.calc_loop_triangles()
assert len(ob.data.loop_triangles)==54927
height=max(v.co.z for v in ob.data.vertices)
records, dedup, groups=[],{},[[],[],[]]
pack=struct.Struct('<3h3bB2h').pack
# Keep the authored twig cards intact; simplify solid bark and trunk only.
for material_ids, ratio, group in [({0,3},.14,0),({1},.08,1),({2},1,2)]:
    mesh=ob.data.copy(); bm=bmesh.new(); bm.from_mesh(mesh)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index not in material_ids],context='FACES')
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    bm.to_mesh(mesh);bm.free()
    obj=bpy.data.objects.new('part',mesh);bpy.context.collection.objects.link(obj)
    if ratio<1:
        mod=obj.modifiers.new('LOD collapse','DECIMATE');mod.ratio=ratio
        bpy.context.view_layer.objects.active=obj;obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name);obj.select_set(False)
    mesh=obj.data;mesh.calc_loop_triangles();uv=mesh.attributes['UVMap'].data; normals=mesh.corner_normals
    for tr in mesh.loop_triangles:
        for i in tr.loops:
            p=mesh.vertices[mesh.loops[i].vertex_index].co/height;n=normals[i].vector;t=uv[i].vector
            key=pack(round(p.x*16384),round(p.z*16384),round(-p.y*16384),round(n.x*127),round(n.z*127),round(-n.y*127),0,round(t.x*4096),round(t.y*4096))
            if key not in dedup:
                dedup[key]=len(records);records.append(key)
            groups[group].append(dedup[key])
indices=sum(groups,[])
print("vertices",len(records),"faces",[len(g)//3 for g in groups],flush=True)
assert len(records)<65536 and sum(map(len,groups))//3<25000
output.write_bytes(struct.pack('<4sIIII',b'WMF2',len(records),*map(len,groups))+b''.join(records)+struct.pack(f'<{len(indices)}H',*indices))
print('vertices',len(records),'faces',[len(g)//3 for g in groups],'bytes',output.stat().st_size)
