// สไปรต์ต้นไม้/พุ่มไม้/หิน + ภาพตัวอย่างการพัง -> nature.json
module.exports = { out: 'nature.json', fn: async () => {
  const { sun, scene, THREE, renderer } = window.T;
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
  const out = {};
  const names = ['common-tree-1', 'common-tree-3', 'common-tree-5', 'twisted-tree-1', 'pine-4', 'pine-5', 'dead-tree-1', 'bush-common', 'bush-common-flowers', 'rock-medium-1', 'rock-medium-2', 'rock-medium-3'];
  window.__marks = [];
  for (const n of names) {
    const m = await NATURE.load(n);
    for (let k = 0; k < 4; k++) { NATURE.show([{ g: NATURE.build(m), ry: (k * Math.PI) / 2 + 0.3 }]); out[`${n}|${k}`] = crop(NATURE.render(1, [220, 240], 0.38)); }
  }
  // ตัวอย่างการพัง (ต้นไม้ใหญ่แบบ 1): จุดที่โดนเป็นพิกัด 3 มิติ (x, y=สูง, z)
  const m = await NATURE.load('common-tree-1');
  const D = {
    ok: {},
    left: { holes: [{ p: [-1.8, 5.6, 0.8], r: 2.1 }] },
    low: { holes: [{ p: [1.6, 4.4, 1.4], r: 1.6 }] },
    snap: { snap: { y: 1.3, dir: [1, 0.6] }, holes: [{ p: [0, 1.3, 0], r: 0.35 }] },
    burnt: { burnt: 1, holes: [{ p: [1.0, 6.0, -0.5], r: 1.5 }] },
  };
  for (const [k, dm] of Object.entries(D)) {
    const ry = 0.3, cr = Math.cos(ry), sr = Math.sin(ry); // จุดที่โดนต้องหมุนตามต้นไม้
    window.__marks = (dm.holes || []).map((h) => ({ p: [h.p[0] * cr + h.p[2] * sr, h.p[1], -h.p[0] * sr + h.p[2] * cr], r: h.r }));
    NATURE.show([{ g: NATURE.build(m, dm), ry: 0.3 }]);
    const r = NATURE.render(1, k === 'snap' ? [360, 280] : [240, 240], k === 'snap' ? 0.12 : 0.38); if (k === 'snap') r.marks = r.marks.slice(0, 1);
    out[`dmg|${k}`] = crop(r);
  }
  window.__marks = [];
  return [{ url: 'data:,' + encodeURIComponent(JSON.stringify(out)) }];
} };
