module.exports = { fn: async () => {
  const { sun, scene, THREE } = window.T;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048); sun.position.multiplyScalar(2.5);
  scene.traverse((o) => { if (o.isMesh && o.material && o.material.type === 'ShadowMaterial') o.scale.set(5, 5, 5); });
  const names = ['common-tree-1', 'common-tree-3', 'common-tree-5', 'twisted-tree-1', 'pine-4', 'pine-5', 'dead-tree-1', 'bush-common', 'rock-medium-1'];
  const out = [];
  for (const n of names) { const m = await NATURE.load(n); NATURE.show([{ g: NATURE.build(m) }]); out.push(NATURE.render(2, [150, 190], 0.38)); }
  return out;
} };
