// สไปรต์บ้าน 3 มิติ: สภาพปกติ 2 แบบ + ตัวอย่างพังตรงจุดที่โดน (พร้อมตำแหน่งกากบาท) -> houses.json
module.exports = { out: 'houses.json', fn: async () => {
  const { sun, scene, renderer, THREE } = window.T;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048); sun.position.multiplyScalar(2.5); sun.shadow.normalBias = 0.02;
  scene.traverse((o) => { if (o.isMesh && o.material && o.material.type === 'ShadowMaterial') o.scale.set(5, 5, 5); });
  const crop = (r) => {
    const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 2; o.height = y1 - y0 + 2; o.getContext('2d').drawImage(c, -x0, -y0);
    return { u: o.toDataURL('image/png'), ax: r.ax - x0, ay: r.ay - y0, s: r.s || 1, marks: (r.marks || []).map((m) => ({ x: m.x - x0, y: m.y - y0, r: m.r })) };
  };
  const SETS = {
    'tile|ok': ['tile', []], 'asb|ok': ['asb', []],
    'tile|door': ['tile', [{ face: 'z', u: 3.6, y: 1.3, r: 0.9 }]],
    'tile|win': ['tile', [{ face: 'x', u: 2.3, y: 2.1, r: 0.75 }]],
    'tile|roof': ['tile', [{ face: 'roof', u: 2.6, v: 0.45, r: 1.1 }]],
    'tile|multi': ['tile', [{ face: 'z', u: 1.6, y: 1.3, r: 1.05 }, { face: 'z', u: 2.7, y: 1.2, r: 1.05 }, { face: 'z', u: 3.8, y: 1.3, r: 1.05 }, { face: 'z', u: 4.9, y: 1.2, r: 1.05 }]],
    'asb|heavy': ['asb', [{ face: 'x', u: 2.6, y: 1.5, r: 1.0 }, { face: 'roof', u: 6.5, v: 0.35, r: 1.3 }, { face: 'z', u: 7.3, y: 2.6, r: 1.0 }, { face: 'z', u: 1.4, y: 1.8, r: 0.6 }]],
    'tile|ruin': ['tile', [{ face: 'z', u: 1.5, y: 1.0, r: 1.6 }, { face: 'z', u: 4.2, y: 1.2, r: 1.7 }, { face: 'z', u: 6.9, y: 1.0, r: 1.5 }, { face: 'x', u: 1.2, y: 1.2, r: 1.5 }, { face: 'x', u: 3.6, y: 1.6, r: 1.4 }, { face: 'roof', u: 2, v: 0.5, r: 2.2 }, { face: 'roof', u: 6, v: 0.4, r: 2.4 }]],
  };
  // ระเบียงโดนยิง / หลังคาแผ่นลอนโดนยิง
  Object.assign(SETS, {
    'asb|ver': ['asb', [{ face: 'z', u: 3.6, y: 1.8, r: 0.75 }]],
    'asb|verX': ['asb', [{ face: 'z', u: 2.7, y: 1.4, r: 1.2 }, { face: 'z', u: 4.2, y: 1.6, r: 1.1 }]],
    'asb|roof': ['asb', [{ face: 'roof', u: 6.2, v: 0.4, r: 1.1 }]],
  });
  const out = {};
  for (const [k, [ty, hits]] of Object.entries(SETS)) {
    window.__marks = hits.map((h) => ({ p: HOUSE3D.hitPoint(ty, h), r: h.r }));
    NATURE.show([{ g: HOUSE3D.build(ty, 3, hits) }]);
    out[k] = crop(NATURE.render(1, [320, 260], 0.2));
  }
  window.__marks = [];
  // ภาพขยายหลังคาแผ่นลอน (เรนเดอร์ 2 เท่า)
  NATURE.show([{ g: HOUSE3D.build('asb', 3, []) }]);
  { const r = NATURE.render(2, [320, 260], 0.2); r.s = 2; out['asb|x2'] = crop(r); }
  // รั้ว: ท่อนละ 2.5 ม. ตามแกน x (ระแนงหันหน้า +z) และแกน z, ประตูเล็ก, รั้วพัง
  const F = (o, rot) => { const g = HOUSE3D.fence(o); if (rot) g.rotation.y = Math.PI / 2; return g; };
  const fences = { 'fence|x': [{ len: 2.5 }], 'fence|z': [{ len: 2.5 }, 1], 'fence|gate': [{ len: 2.5, kind: 'gate' }], 'fence|broken': [{ len: 5, kind: 'broken' }], 'fence|bare': [{ len: 2.5, paint: 0x8e877b, seed: 3 }] };
  for (const [k, [o, rot]] of Object.entries(fences)) { NATURE.show([{ g: F(o, rot) }]); out[k] = crop(NATURE.render(1, [140, 110], 0.1)); }
  { NATURE.show([{ g: F({ len: 5, kind: 'broken' }) }]); const r = NATURE.render(2, [160, 110], 0.1); r.s = 2; out['fence|broken2'] = crop(r); }
  // บ้านในรั้ว: บ้านแผ่นลอน + รั้วหน้าบ้าน (มีประตูเล็กตรงหน้าระเบียง) + รั้วข้างบ้าน
  { const yard = new THREE.Group(), T = HOUSE3D.TYPES.asb, xc = -T.w / 2 + 3.6;
    yard.add(HOUSE3D.build('asb', 3, []));
    const fz = T.d / 2 + 4.2, x0 = -T.w / 2 - 1.2, x1 = T.w / 2 + 3.2, f1 = HOUSE3D.fence({ len: x1 - x0, kind: 'gate', gateAt: xc - (x0 + x1) / 2, seed: 11 }); f1.position.set((x0 + x1) / 2, 0, fz); yard.add(f1);
    const z0 = -T.d / 2 - 1.5, f2 = HOUSE3D.fence({ len: fz - z0, seed: 12 }); f2.rotation.y = Math.PI / 2; f2.position.set(x1, 0, (z0 + fz) / 2); yard.add(f2);
    NATURE.show([{ g: yard }]); out['asb|yard'] = crop(NATURE.render(1, [440, 320], 0.18)); }
  window.__marks = [];
  return [{ url: 'data:,' + encodeURIComponent(JSON.stringify(out)) }];
} };
