// สไปรต์บ้าน 3 มิติ: สภาพปกติ 2 แบบ + ตัวอย่างพังตรงจุดที่โดน (พร้อมตำแหน่งกากบาท) -> houses.json
module.exports = { out: 'houses.json', fn: async () => {
  const { sun, scene, renderer } = window.T;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048); sun.position.multiplyScalar(2.5);
  scene.traverse((o) => { if (o.isMesh && o.material && o.material.type === 'ShadowMaterial') o.scale.set(5, 5, 5); });
  const crop = (r) => {
    const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 2; o.height = y1 - y0 + 2; o.getContext('2d').drawImage(c, -x0, -y0);
    return { u: o.toDataURL('image/png'), ax: r.ax - x0, ay: r.ay - y0, s: 1, marks: (r.marks || []).map((m) => ({ x: m.x - x0, y: m.y - y0, r: m.r })) };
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
  const out = {};
  for (const [k, [ty, hits]] of Object.entries(SETS)) {
    window.__marks = hits.map((h) => ({ p: HOUSE3D.hitPoint(ty, h), r: h.r }));
    NATURE.show([{ g: HOUSE3D.build(ty, 3, hits) }]);
    out[k] = crop(NATURE.render(1, [300, 240], 0.2));
  }
  window.__marks = [];
  return [{ url: 'data:,' + encodeURIComponent(JSON.stringify(out)) }];
} };
