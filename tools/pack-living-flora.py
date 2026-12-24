"""Extract selected official CC0 Blender mesh LODs, preserving authored UVs/normals.
blender -b --python tools/pack-living-flora.py -- source-dir output-dir
"""
import bpy,sys,struct
from pathlib import Path
src,out=map(Path,sys.argv[sys.argv.index('--')+1:]);pk=struct.Struct('<3h3bB2h')
for group,objects in [('grass',['grass_medium_01_tall_a_LOD2','grass_medium_01_tall_b_LOD2','grass_medium_01_small_b_LOD2','grass_medium_01_geonodes_large_b_LOD2']),('weed',['weed_plant_02_a_LOD2','weed_plant_02_b_LOD2']),('fern',['fern_02_a','fern_02_d'])]:
 bpy.ops.wm.open_mainfile(filepath=str((src/(group+'-blend.blend')).resolve()))
 for i,name in enumerate(objects):
  mesh=bpy.data.objects[name].data;mesh.calc_loop_triangles();UV=mesh.attributes.active_uv if hasattr(mesh.attributes,'active_uv') else None
  uv=mesh.uv_layers.active.data; norm=mesh.corner_normals; dedup={};records=[];ind=[]
  for tri in mesh.loop_triangles:
   for k in tri.loops:
    p=mesh.vertices[mesh.loops[k].vertex_index].co;n=norm[k].vector;t=uv[k].uv
    v=pk.pack(round(p.x*32767),round(p.z*32767),round(-p.y*32767),round(n.x*127),round(n.z*127),round(-n.y*127),0,round(t.x*16384),round(t.y*16384))
    if v not in dedup:dedup[v]=len(records);records.append(v)
    ind.append(dedup[v])
  data=struct.pack('<4sII',b'WML1',len(records),len(ind))+b''.join(records)+struct.pack('<%dH'%len(ind),*ind)
  (out/(group+str(i)+'.bin')).write_bytes(data);print(group,i,name,len(records),len(ind)//3)
