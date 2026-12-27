// Initial scenery has fixed object placement; streaming LOD changes mesh
// visibility, geometry, or instance buffers, not Object3D local transforms.
export function settleStaticLandTransforms(scene) {
 function settle(o) {
  if(o.userData.dynamicTransform===true)return;
  if(o.matrixAutoUpdate){o.updateMatrix();o.matrixAutoUpdate=false;}
  for(const child of o.children)settle(child);
 }
 // Include the identity Scene. Otherwise its auto-update forces all child
 // world matrices to recalculate even when their local matrices are static.
 settle(scene);
 scene.updateMatrixWorld(true);
}
