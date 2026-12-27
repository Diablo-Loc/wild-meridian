"""Export Poly Haven's Pine Tree 01 B LOD2 canopy in the original stand space.
blender -b -t 2 --python tools/export-specimen-pine.py -- <source-directory>
Source paths, SHA-256 and license: dist/media/specimen-pine/provenance.json.
"""
import bpy, struct, numpy as np, sys
from pathlib import Path
src=Path(sys.argv[sys.argv.index('--')+1]); asset=src/'pine.blend';name='pine_tree_01_b_LOD2'
with bpy.data.libraries.load(str(asset.resolve()),link=False) as (ss,t): t.objects=[name]
obj=t.objects[0];m=obj.data;m.calc_loop_triangles();names=[x.name for x in m.materials];twig=next(i for i,s in enumerate(names) if 'twig' in s)
p=np.array([v.co[:] for v in m.vertices],np.float32);y=p[:,2].max();x,z=p[p[:,2]<.1,:2].mean(0);p=np.c_[(p[:,0]-x)/y,p[:,2]/y,-(p[:,1]-z)/y];tri=np.array([t.vertices[:] for t in m.loop_triangles if t.material_index==twig],np.int32);loops=np.array([t.loops[:] for t in m.loop_triangles if t.material_index==twig],np.int32);uv=np.array([j.vector[:] for j in m.attributes['UVMap'].data],np.float32);n=np.array([v.normal[:] for v in m.vertices],np.float32);n=n[:,[0,2,1]];n[:,2]*=-1
np.savez(src/'pine_source.npz',position=p,normal=n,tri=tri,uv=uv[loops],ht=y)
print('Exported',len(p),'source vertices,',len(tri),'twig triangles; source height',float(y),flush=True)
# Two low-frequency rigid structures get independent bounded quadric budgets.
# Isolating the opaque axes is important: reducing the whole tree erases
# delicate needle sprays before retaining giant trunk/branch triangles.
import bmesh,array
def reduce(label,materials,limit,keepBig=False):
 mesh=m.copy();bm=bmesh.new();bm.from_mesh(mesh)
 bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index not in materials],context='FACES')
 if keepBig:
  # Photographic needle shoots have <=14 vertices, opaque axes/cones >100.
  seen=set();small=[]
  for v in bm.verts:
   if v in seen or not v.link_faces:continue
   q=[v];isl=[];seen.add(v)
   while q:
    v=q.pop();isl.append(v)
    for edge in v.link_edges:
     w=edge.other_vert(v)
     if w not in seen:seen.add(w);q.append(w)
   if len(isl)<70:small.extend(isl)
  bmesh.ops.delete(bm,geom=small,context='VERTS')
 bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(mesh);bm.free();mesh.calc_loop_triangles()
 ob=bpy.data.objects.new('reducible cluster',mesh);bpy.context.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob
 mod=ob.modifiers.new('bounded local curvature','DECIMATE');mod.ratio=min(1.,limit/len(mesh.loop_triangles));bpy.ops.object.modifier_apply(modifier=mod.name)
 mesh=ob.data;mesh.calc_loop_triangles();uvs=mesh.attributes['UVMap'].data;no=mesh.corner_normals
 result=array.array('f')
 for face in mesh.loop_triangles:
  for i in face.loops:
   v=mesh.vertices[mesh.loops[i].vertex_index].co;normal=no[i].vector;u=uvs[i].vector
   result.extend(((v.x-x)/y,v.z/y,-(v.y-z)/y,normal.x,normal.z,-normal.y,u.x,u.y))
 np.save(src/(label+'.npy'),np.asarray(result).reshape(-1,3,8));print(label,len(mesh.loop_triangles),flush=True)
 bpy.data.objects.remove(ob,do_unlink=True)
bole=next(i for i,s in enumerate(names) if 'trunk_' in s)
reduce('shoot_axes',{twig},1940,True)
