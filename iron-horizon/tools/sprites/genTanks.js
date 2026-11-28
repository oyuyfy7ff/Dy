// สไปรต์รถถัง: ตัวถัง 8 ทิศ x ป้อมหัน (0, ±45°) + ซากไหม้ + ภาพใหญ่สำหรับการ์ด -> tanks.json
module.exports = { out: 'tanks.json', fn: async () => {
  const { sun, scene, renderer } = window.T;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048); sun.position.multiplyScalar(2.5);
  scene.traverse((o) => { if (o.isMesh && o.material && o.material.type === 'ShadowMaterial') o.scale.set(5, 5, 5); });
  const crop = (r, s) => {
    const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 2; o.height = y1 - y0 + 2; o.getContext('2d').drawImage(c, -x0, -y0);
    return { u: o.toDataURL('image/png'), ax: r.ax - x0, ay: r.ay - y0, s };
  };
  const KIND = { m1: '#5a6440', t72: '#a8925e' }, out = {};
  // ทิศในเกม (โลก x,y) -> หมุน three: ry = π/2 - มุม; ป้อมหมุนสัมพัทธ์ = -มุมป้อม
  for (const [k, col] of Object.entries(KIND)) {
    for (let d = 0; d < 8; d++) {
      const ang = (d * Math.PI) / 4;
      for (const rr of [-1, 0, 1]) { NATURE.show([{ g: TANKS[k](col, -rr * Math.PI / 4, false), ry: Math.PI / 2 - ang }]); out[`${k}|${d}|${rr}`] = crop(NATURE.render(1, [260, 190], 0.2), 1); }
      NATURE.show([{ g: TANKS[k](col, 0.6, true), ry: Math.PI / 2 - ang }]); out[`${k}|${d}|w`] = crop(NATURE.render(1, [260, 190], 0.2), 1);
    }
    // ภาพใหญ่ (3 เท่า) สำหรับการ์ด: มุมเดียวกับการ์ดเดิม
    for (const [name, ang, ta, w] of [['a', 0.35, -0.55, 0], ['b', 2.6, 0.4, 0], ['w', -0.9, 1.1, 1]]) { NATURE.show([{ g: TANKS[k](col, -ta, !!w), ry: Math.PI / 2 - ang }]); out[`${k}|h${name}`] = crop(NATURE.render(3, [260, 190], 0.2), 3); }
  }
  return [{ url: 'data:,' + encodeURIComponent(JSON.stringify(out)) }];
} };
