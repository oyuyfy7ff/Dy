// สไปรต์เสริมสำหรับเกม (proto/Skirmish.html) ที่หน้าตรวจไม่มี: ชิ้นยาว 2 ม. (= 1 ช่องเกม) ทั้งแนว x และแนว y -> game.json
//   bag|d|v   กระสอบทราย 4 ชั้น (สูง 0.5 ม.) แนว d (0 = ตามแกน x, 1 = ตามแกน y) แบบ v
//   wall|d|s|v กำแพงหินแห้งสูง 1.2 ม. s = ok / br (ผุพัง)
//   rub|v     กองเศษ (ถุงทรายแตก + หิน) แทนของที่ถูกทำลาย
module.exports = { out: 'game.json', fn: async () => {
  const { sun, scene, renderer, THREE } = window.T;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.1, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048); sun.position.multiplyScalar(2.5); sun.shadow.normalBias = 0.02;
  scene.traverse((o) => { if (o.isMesh && o.material && o.material.type === 'ShadowMaterial') o.scale.set(3, 3, 3); });
  const crop = (r) => {
    const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0);
    return { u: o.toDataURL('image/png'), ax: r.ax - x0, ay: r.ay - y0, s: 1 };
  };
  const out = {};
  const shot = (key, g, rotY) => { if (rotY) { const w = new THREE.Group(); g.rotation.y = rotY; w.add(g); g = w; } NATURE.show([{ g }]); out[key] = crop(NATURE.render(1, [110, 90], 0.15)); };
  for (let v = 0; v < 2; v++) for (let d = 0; d < 2; d++) {
    const g = new THREE.Group(); FORT.bagWall(g, -1.0, 0, 2.0, 4, 11 + v * 7 + d); shot(`bag|${d}|${v}`, g, d ? -Math.PI / 2 : 0);
    shot(`wall|${d}|ok|${v}`, FORT.stoneWall(2.0, 1.2, 21 + v * 5 + d, false), d ? -Math.PI / 2 : 0);
    shot(`wall|${d}|br|${v}`, FORT.stoneWall(2.0, 1.2, 31 + v * 5 + d, true), d ? -Math.PI / 2 : 0);
  }
  // กองเศษ: ถุงทรายแตกยุบ + หินกระจาย
  const STONE = [0x8e887c, 0x7e786c, 0x9a9284, 0x857d70];
  for (let v = 0; v < 3; v++) {
    const g = new THREE.Group(); let s = 41 + v * 13; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 7; k++) { const m = FORT.bag(g, (r() - 0.5) * 1.4, 0.06, (r() - 0.5) * 1.2, r() * 3, r); m.scale.set(1, 0.6, 1); m.rotation.z = (r() - 0.5) * 0.6; }
    for (let k = 0; k < 14; k++) { const geo = new THREE.DodecahedronGeometry(0.08 + r() * 0.12, 0); geo.scale(1, 0.6, 1); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: STONE[(r() * 4) | 0], roughness: 0.95 })); m.position.set((r() - 0.5) * 1.8, 0.05, (r() - 0.5) * 1.8); m.rotation.set(r() * 3, r() * 3, r() * 3); m.castShadow = m.receiveShadow = true; g.add(m); }
    shot(`rub|${v}`, g);
  }
  return [{ url: 'data:,' + encodeURIComponent(JSON.stringify(out)) }];
} };
