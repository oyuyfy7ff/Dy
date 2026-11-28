// ชุดชิ้นบ้านสำหรับ "ยิงตรงไหนพังตรงนั้น" ในเกม -> housekit.json
// เรนเดอร์ทีละชิ้น (ช่องผนัง 25 ซม., หลังคา 0.5 ม., ฝ้า 1 ม., ราง 0.25 ม., ชิ้นระเบียง, ...) โดยชิ้นอื่นยังทอดเงาอยู่ (มองไม่เห็นแต่บังแสง)
// แล้วรวมเป็นแผ่นภาพ (atlas) + ข้อมูลตำแหน่ง/จุดศูนย์กลาง 3 มิติของแต่ละชิ้น ให้ระบบความเสียหายในเกมใช้
module.exports = { out: 'housekit.json', fn: async () => {
  const { sun, scene, THREE } = window.T;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048); sun.position.multiplyScalar(2.5); sun.shadow.normalBias = 0.02;
  let ground = null; scene.traverse((o) => { if (o.isMesh && o.material && o.material.type === 'ShadowMaterial') { o.scale.set(5, 5, 5); ground = o; } });
  const SIZE = [340, 280], CEN = 0.2;
  const cropOf = (r) => {
    const src = window.T.renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0);
    return { cv: o, ax: r.ax - x0, ay: r.ay - y0 };
  };
  const shadowMats = {};
  const shadowOnly = (side) => shadowMats[side] || (shadowMats[side] = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side }));
  function kitOf(g) {
    const byTag = new Map();
    g.traverse((o) => { if (o.isMesh) { const t = o.userData.tag || 'base'; if (!byTag.has(t)) byTag.set(t, []); byTag.get(t).push(o); o.userData.mat = o.material; } });
    return byTag;
  }
  function renderTags(byTag, tags, withGround) {
    for (const [t, list] of byTag) for (const m of list) m.material = tags.has(t) ? m.userData.mat : shadowOnly(m.userData.mat.side);
    ground.visible = withGround;
    const r = NATURE.render(1, SIZE, CEN); ground.visible = true; return cropOf(r);
  }
  const centerOf = (list) => { const b = new THREE.Box3(); for (const m of list) b.expandByObject(m); const c = b.getCenter(new THREE.Vector3()); return [+c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3)]; };
  // รวมภาพเป็นแผ่นเดียว (เรียงเป็นชั้นตามความสูง)
  function pack(items, W) {
    items.sort((a, b) => b.cv.height - a.cv.height);
    let x = 0, y = 0, rowH = 0;
    for (const it of items) { if (x + it.cv.width + 1 > W) { x = 0; y += rowH + 1; rowH = 0; } it.x = x; it.y = y; x += it.cv.width + 1; rowH = Math.max(rowH, it.cv.height); }
    const at = document.createElement('canvas'); at.width = W; at.height = y + rowH + 1; const g = at.getContext('2d');
    for (const it of items) g.drawImage(it.cv, it.x, it.y);
    return at.toDataURL('image/png');
  }
  const out = { types: {} };
  for (const type of ['tile', 'asb']) {
    const g = HOUSE3D.build(type, 3, [], { kit: true }), meta = g.userData.kit;
    NATURE.show([{ g }]);
    const byTag = kitOf(g), all = new Set(byTag.keys()), items = [];
    // ภาพอ้างอิงทั้งหลัง (เทียบกับภาพที่ประกอบจากชิ้น) + เงาบนพื้น
    NATURE.show([{ g: HOUSE3D.build(type, 3, []) }]); const fullC = cropOf(NATURE.render(1, SIZE, CEN)); NATURE.show([{ g }]); // ภาพอ้างอิง: โมเดลปกติทั้งหลัง
    const sh = renderTags(byTag, new Set(), true); if (sh) items.push({ id: 'shadow', c: [0, 0, 0], ...sh });
    for (const tag of all) { const r = renderTags(byTag, new Set([tag]), false); if (r) items.push({ id: tag, c: centerOf(byTag.get(tag)), ...r }); }
    // ระเบียงถล่ม (ซากหลังคา/จันทันพาดลงพื้น)
    if (meta.ver) {
      const g2 = HOUSE3D.build(type, 3, [], { kit: true, vcol: true }); NATURE.show([{ g: g2 }]);
      const bt2 = kitOf(g2); if (bt2.has('vcol')) { const r = renderTags(bt2, new Set(['vcol']), false); if (r) items.push({ id: 'vcol', c: centerOf(bt2.get('vcol')), ...r }); }
    }
    const atlas = pack(items, 1024);
    out.types[type] = { meta, atlas, full: { u: fullC.cv.toDataURL('image/png'), ax: fullC.ax, ay: fullC.ay }, chunks: items.map((it) => ({ id: it.id, x: it.x, y: it.y, w: it.cv.width, h: it.cv.height, ax: it.ax, ay: it.ay, c: it.c })) };
  }
  // เศษซาก: อิฐ ปูน กระเบื้อง แผ่นลอน กระจก ไม้ ไม้ทาสีระเบียง — แบบละ 4 ท่า (มีเงาตัวเองบนพื้น)
  {
    const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 });
    const kinds = { brick: [0x9c5c42, 0], plaster: [0xc8b89a, 0], plasterT: [0xd6cab0, 0], tile: [0x9a4a32, 1], slate: [0x8f8e88, 2], glass: [0x9db2bc, 3], wood: [0x6a4c32, 4], paintG: [0x86a079, 4], paintB: [0x7f9db0, 4], ceil: [0x8a7a62, 4] };
    const items = []; let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (const [k, [col, shape]] of Object.entries(kinds)) for (let n = 0; n < 4; n++) {
      const grp = new THREE.Group();
      let geo;
      if (shape === 0) { geo = new THREE.DodecahedronGeometry(0.07 + rnd() * 0.06, 0); geo.scale(1.3, 0.6, 1); }
      else if (shape === 1) { geo = new THREE.BoxGeometry(0.2 + rnd() * 0.1, 0.02, 0.16 + rnd() * 0.08); }
      else if (shape === 2) { geo = new THREE.DodecahedronGeometry(0.18 + rnd() * 0.08, 0); geo.scale(1, 0.05, 0.7); }
      else if (shape === 3) { geo = new THREE.DodecahedronGeometry(0.06 + rnd() * 0.04, 0); geo.scale(1, 0.05, 0.8); }
      else { geo = new THREE.BoxGeometry(0.35 + rnd() * 0.3, 0.03, 0.08); }
      const m = new THREE.Mesh(geo, M(col)); m.rotation.set(shape === 0 ? rnd() * 3 : 0, rnd() * 6.28, shape === 0 ? rnd() * 3 : 0); m.position.y = shape === 0 ? 0.05 : 0.02; m.castShadow = m.receiveShadow = true; grp.add(m);
      NATURE.show([{ g: grp }]);
      const r = cropOf(NATURE.render(1, [48, 40], 0)); if (r) items.push({ id: `d:${k}:${n}`, ...r });
    }
    const atlas = pack(items, 256);
    out.debris = { atlas, chunks: items.map((it) => ({ id: it.id, x: it.x, y: it.y, w: it.cv.width, h: it.cv.height, ax: it.ax, ay: it.ay })) };
  }
  return [{ url: 'data:,' + encodeURIComponent(JSON.stringify(out)) }];
} };
