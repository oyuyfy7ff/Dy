// สไปรต์ป้อมสนาม: สนามเพลาะ (มี/ไม่มีทหาร) กระสอบทราย หลุมระเบิด กำแพงหิน -> fort.json
module.exports = { out: 'fort.json', fn: async () => {
  const { sun, scene, renderer, THREE } = window.T;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048); sun.position.multiplyScalar(2.5);
  scene.traverse((o) => { if (o.isMesh && o.material && o.material.type === 'ShadowMaterial') { o.scale.set(5, 5, 5); o.material.depthWrite = false; o.renderOrder = 10; } });
  const crop = (r) => {
    const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 2; o.height = y1 - y0 + 2; o.getContext('2d').drawImage(c, -x0, -y0);
    return { u: o.toDataURL('image/png'), ax: r.ax - x0, ay: r.ay - y0, s: 1 };
  };
  const out = {};
  const shot = (key, group, size, center) => { NATURE.show([{ g: group }]); out[key] = crop(NATURE.render(1, size || [300, 200], center || 0.2)); };
  const zz = [[-6, 0], [-3, -1.3], [0, 0], [3, -1.3], [6, 0]];
  shot('trench|z', FORT.trench(zz, 7), [340, 220], 0.15);
  // ทหารยืนบนขั้นยิงในสนามเพลาะ (ตัวจมลง 1 ม. เห็นแค่ช่วงอก)
  const actors = [];
  const spots = [[-4.5, -0.65], [-1.5, -0.65], [1.5, -0.65], [4.5, -0.65]];
  spots.forEach(([x, z], k) => { const a = RIG.actor(0, 't' + k); POSES.build(a, k === 2 ? 'stand_mg' : 'stand_rifle', 0); const seg = k; const zz2 = (zz[seg][1] + zz[seg + 1][1]) / 2; a.holder.position.set(x, -1.0, zz2 + z + 0.2); a.holder.rotation.y = Math.PI; a.holder.visible = true; actors.push(a); });
  shot('trench|manned', FORT.trench(zz, 7), [340, 220], 0.15);
  for (const a of actors) a.holder.visible = false;
  const g1 = new THREE.Group(); FORT.bagWall(g1, -2.5, 0, 5, 4, 3); shot('bags|wall', g1, [200, 130], 0.2);
  const g2 = new THREE.Group(); FORT.bagWall(g2, -1.5, -0.8, 3, 4, 4); const sL = new THREE.Group(); FORT.bagWall(sL, -0.75, 0, 1.6, 4, 5); sL.rotation.y = Math.PI / 2; sL.position.set(-1.5, 0, 0.05); g2.add(sL); const sR = sL.clone(); sR.position.set(1.5, 0, 0.05); g2.add(sR); shot('bags|pos', g2, [200, 140], 0.2);
  shot('crater|155', FORT.crater(4.5, 1.3, 3), [220, 130], 0.1);
  shot('crater|120', FORT.crater(1.8, 0.5, 5), [120, 80], 0.1);
  shot('wall|ok', FORT.stoneWall(5, 1.2, 4, false), [200, 130], 0.2);
  shot('wall|broken', FORT.stoneWall(5, 1.2, 6, true), [200, 130], 0.2);
  return [{ url: 'data:,' + encodeURIComponent(JSON.stringify(out)) }];
} };
