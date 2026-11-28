// รถถัง 3 มิติตามของจริง (หน่วยเมตร; แกน three: y = ขึ้น, หน้า = +z, ซ้าย = +x)
// m1  : อิง M1 Abrams  — ตัวถัง 7.92 x 3.66 ม., สูง ~2.4 ม., ล้อกด 7 ล้อ, ล้อขับท้าย, ล้อปรับหน้า, ลูกกลิ้งรับ 2, ลำกล้องยื่นพ้นตัวถัง ~1.85 ม.
// t72 : อิง T-72B3     — ตัวถัง 6.95 x 3.59 ม., สูง 2.23 ม., ล้อกด 6 ล้อ (ใหญ่), ลูกกลิ้งรับ 3, ลำกล้องยื่นพ้นตัวถัง ~2.6 ม., เกราะปฏิกิริยา Kontakt-5
window.TANKS = (() => {
  const { THREE } = window.T;
  const RB = (w, h, d, r) => new (window.T.RoundedBoxGeometry)(w, h, d, 2, r || 0.03);
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.82, metalness: 0.12 }, o || {}));
  const add = (g, geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // แผ่นด้านข้าง (โปรไฟล์ z,y) ยืดตามแกน x จาก x0 ถึง x1 พร้อมขอบมน
  function side(profile, x0, x1, bevel) {
    const sh = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(z, y)));
    const b = bevel === undefined ? 0.03 : bevel, d = x1 - x0 - 2 * b;
    const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, d), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2 });
    geo.rotateY(-Math.PI / 2); geo.translate(x1 - b, 0, 0); geo.computeVertexNormals(); return geo;
  }
  // ฐานรูปหลายเหลี่ยม (มองจากบน x,z) ยืดขึ้นจาก y0 ถึง y1 ด้านบนสอบเข้า taper
  function foot(points, y0, y1, taper, bevel) {
    const sh = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const b = bevel === undefined ? 0.04 : bevel;
    const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, y1 - y0 - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, y0 + b, 0);
    if (taper && taper !== 1) { const p = geo.attributes.position, cx = points.reduce((a, q) => a + q[0], 0) / points.length, cz = points.reduce((a, q) => a + q[1], 0) / points.length; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) - y0) / (y1 - y0), k = 1 + (taper - 1) * Math.max(0, Math.min(1, t)); p.setX(i, cx + (p.getX(i) - cx) * k); p.setZ(i, cz + (p.getZ(i) - cz) * k); } }
    geo.computeVertexNormals(); return geo;
  }
  const cylZ = (r, len, seg) => { const g = new THREE.CylinderGeometry(r, r, len, seg || 16); g.rotateX(Math.PI / 2); return g; }; // ตามแกน z
  const cylX = (r, len, seg) => { const g = new THREE.CylinderGeometry(r, r, len, seg || 18); g.rotateZ(Math.PI / 2); return g; }; // ตามแกน x (ล้อ)
  // ล้อ: ยาง + จาน + ดุม
  function wheel(g, x, y, z, r, w, mats, dish) {
    const s = Math.sign(x) || 1;
    add(g, cylX(r, w, 22), mats.rubber, x, y, z);
    add(g, cylX(r * 0.82, w + 0.02, 20), mats.wheel, x + s * 0.005, y, z);
    if (dish) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; add(g, cylX(r * 0.1, w + 0.04, 8), mats.dark, x + s * 0.01, y + Math.cos(a) * r * 0.5, z + Math.sin(a) * r * 0.5); }
    add(g, cylX(r * 0.28, w + 0.06, 12), mats.hub, x + s * 0.02, y, z);
  }
  // สายพาน: ข้อต่อทีละชิ้นตามเส้นทางรอบล้อ
  function track(g, x, w, path, mats) {
    const pts = []; for (let i = 0; i < path.length; i++) { const a = path[i], b = path[(i + 1) % path.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.16)); for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    const link = RB(w, 0.075, 0.15, 0.012), pin = cylX(0.022, w + 0.04, 6);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], mz = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      add(g, link, i % 2 ? mats.track : mats.track2, x, my, mz, -ang, 0, 0);
      add(g, pin, mats.dark, x, a[1], a[0]);
    }
  }
  function mats(col, burnt) {
    const base = new THREE.Color(col); if (burnt) base.multiplyScalar(0.28).lerp(new THREE.Color(0x2a2018), 0.5);
    const c = (k) => base.clone().multiplyScalar(k);
    return { body: M(base), dark2: M(c(0.75)), rubber: M(burnt ? 0x141210 : 0x1d1c1a, { roughness: 0.95 }), wheel: M(c(0.85)), hub: M(c(0.6)), dark: M(0x1a1a18), track: M(burnt ? 0x231d18 : 0x3b3832, { metalness: 0.4, roughness: 0.6 }), track2: M(burnt ? 0x1d1813 : 0x34312c, { metalness: 0.4 }), glass: M(0x1a2a33, { metalness: 0.6, roughness: 0.2 }), rack: M(0x2a2a26, { metalness: 0.4 }), cargo: M(burnt ? 0x221a14 : 0x5a5236), era: M(c(0.92)), steel: M(0x3a3b3e, { metalness: 0.5 }) };
  }

  // ---------------- M1 ----------------
  function m1(col, turretYaw, burnt) {
    const g = new THREE.Group(), m = mats(col, burnt), L = 7.92, HW = 1.83;
    // ตัวถังล่าง (ระหว่างสายพาน) + แผ่นหน้าล่างเอียง
    g.add(Object.assign(new THREE.Mesh(side([[-3.96, 0.5], [3.6, 0.5], [3.96, 1.0], [3.96, 1.08], [-3.96, 1.08]], -1.15, 1.15), m.dark2), { castShadow: true }));
    // ตัวถังบน: เกราะหน้าลาดต่ำ (glacis) + บังโคลน/สปอนสันเต็มความกว้าง
    g.add(Object.assign(new THREE.Mesh(side([[-3.96, 1.02], [3.96, 1.02], [3.96, 1.1], [2.55, 1.42], [-3.9, 1.44]], -HW + 0.08, HW - 0.08), m.body), { castShadow: true, receiveShadow: true }));
    // ตะแกรงห้องเครื่องท้าย
    for (let k = 0; k < 9; k++) add(g, RB(2.4, 0.02, 0.07, 0.005), m.dark, 0, 1.45, -3.7 + k * 0.17);
    add(g, RB(2.9, 0.4, 0.05, 0.01), m.dark2, 0, 1.15, -3.97);
    // ระบบล้อ (ทั้งสองข้าง)
    const tx = 1.48, tw = 0.63, wz = [-2.68, -1.82, -0.96, -0.1, 0.76, 1.62, 2.48];
    for (const s of [-1, 1]) {
      const x = s * tx;
      for (const z of wz) wheel(g, x, 0.33, z, 0.32, tw * 0.9, m, true);
      wheel(g, x, 0.66, -3.5, 0.33, tw * 0.7, m, false); // ล้อขับท้าย
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; add(g, RB(0.07, 0.07, 0.05, 0.01), m.dark, x, 0.66 + Math.cos(a) * 0.35, -3.5 + Math.sin(a) * 0.35); }
      wheel(g, x, 0.62, 3.45, 0.3, tw * 0.8, m, true); // ล้อปรับความตึงหน้า
      for (const z of [-1.4, 1.2]) wheel(g, x, 0.98, z, 0.1, tw * 0.5, m, false); // ลูกกลิ้งรับ
      // เส้นทางสายพาน (z, y) รอบล้อ
      const path = [[-3.05, 0.0], [2.85, 0.0], [3.55, 0.3], [3.78, 0.62], [3.55, 0.92], [2.6, 1.1], [-3.0, 1.1], [-3.78, 0.95], [-3.85, 0.5], [-3.6, 0.22]];
      track(g, x, tw, path, m);
      // กระโปรงข้าง: แบ่งเป็นแผ่นๆ คลุมครึ่งบนของล้อ
      const sx = s * 1.79, segs = [[-3.75, -2.2], [-2.2, -0.9], [-0.9, 0.4], [0.4, 1.7], [1.7, 2.95]];
      for (const [z0, z1] of segs) add(g, RB(0.07, 0.6, z1 - z0 - 0.02, 0.012), m.body, sx, 0.88, (z0 + z1) / 2);
      g.add(Object.assign(new THREE.Mesh(side([[2.95, 0.6], [3.55, 0.75], [3.95, 1.1], [2.95, 1.18]], sx - 0.035, sx + 0.035, 0.01), m.body), { castShadow: true }));
    }
    // ไฟหน้า/ตะขอลาก
    for (const s of [-1, 1]) { add(g, RB(0.18, 0.12, 0.1, 0.02), m.dark2, s * 1.4, 1.28, 3.7); add(g, cylZ(0.05, 0.05, 10), m.glass, s * 1.4, 1.28, 3.76); }
    // ---- ป้อม ----
    const T = new THREE.Group(); T.position.set(0, 0, -0.3); T.rotation.y = turretYaw || 0; g.add(T);
    const tfoot = [[0.62, 2.15], [1.62, 1.35], [1.78, -0.9], [1.72, -1.75], [-1.72, -1.75], [-1.78, -0.9], [-1.62, 1.35], [-0.62, 2.15]];
    T.add(Object.assign(new THREE.Mesh(foot(tfoot, 1.44, 2.36, 0.93, 0.05), m.body), { castShadow: true, receiveShadow: true }));
    // ตะแกรงท้ายป้อม + ของที่มัดไว้
    const rz0 = -1.75, rz1 = -2.45;
    for (const y of [1.62, 2.1]) { add(T, RB(3.0, 0.04, 0.04, 0.01), m.rack, 0, y, rz1); for (const s of [-1, 1]) add(T, RB(0.04, 0.04, rz0 - rz1, 0.01), m.rack, s * 1.5, y, (rz0 + rz1) / 2); }
    for (let k = 0; k <= 8; k++) add(T, RB(0.03, 0.5, 0.03, 0.008), m.rack, -1.5 + k * 0.375, 1.86, rz1);
    add(T, RB(1.1, 0.35, 0.55, 0.12), m.cargo, -0.7, 1.82, -2.1); add(T, RB(0.9, 0.3, 0.5, 0.1), m.cargo, 0.65, 1.8, -2.12); add(T, cylX(0.16, 0.8, 10), m.cargo, 0.2, 2.0, -2.15);
    // กล่องเก็บของข้างป้อม (~1 ม.)
    for (const s of [-1, 1]) add(T, RB(0.32, 0.45, 1.0, 0.04), m.dark2, s * 1.83, 1.85, -1.1);
    // เครื่องยิงลูกระเบิดควัน 6 ท่อ ทั้งสองข้าง
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const r = (k % 3), l = (k / 3) | 0; add(T, cylZ(0.045, 0.32, 8), m.dark2, s * (1.66 + r * 0.02), 2.0 + l * 0.11, 0.95 - r * 0.12, -0.35, s * 0.45, 0); }
    // เกราะหุ้มโคนปืน + ปืน 120 มม. (ปลอกกันความร้อน, ท่อดูดควัน, ปลายกระบอก)
    add(T, RB(0.72, 0.58, 0.42, 0.06), m.body, 0, 1.92, 2.25);
    add(T, cylZ(0.13, 0.5, 18), m.dark2, 0, 1.92, 2.6);
    const B0 = 2.6, B1 = 2.6 + 3.65; // ลำกล้องโผล่ 3.65 ม. → ปลายเลยหน้าตัวถัง ~1.85 ม.
    add(T, cylZ(0.105, B1 - B0, 18), m.body, 0, 1.92, (B0 + B1) / 2);
    for (const z of [B0 + 0.5, B0 + 1.4, B0 + 2.4]) add(T, cylZ(0.118, 0.06, 18), m.dark2, 0, 1.92, z);
    add(T, cylZ(0.165, 0.55, 18), m.body, 0, 1.92, B0 + 1.85);
    add(T, cylZ(0.115, 0.12, 18), m.dark, 0, 1.92, B1 - 0.06);
    // กล้องพลยิง (ขวาหน้า), ช่อง ผบ. + ปืนกล (ขวา), ช่องพลบรรจุ + M240 (ซ้าย), กล้อง ผบ. อิสระ CITV (ซ้ายหน้า)
    add(T, RB(0.42, 0.28, 0.42, 0.04), m.dark2, -0.85, 2.48, 1.05); add(T, RB(0.3, 0.16, 0.02, 0.01), m.glass, -0.85, 2.5, 1.27);
    add(T, new THREE.CylinderGeometry(0.42, 0.45, 0.28, 16), m.body, -0.72, 2.48, -0.35); add(T, new THREE.CylinderGeometry(0.3, 0.32, 0.1, 14), m.dark2, -0.72, 2.66, -0.35);
    add(T, cylZ(0.03, 1.1, 8), m.dark, -0.62, 2.75, 0.1); add(T, RB(0.12, 0.14, 0.32, 0.02), m.dark, -0.62, 2.72, -0.3);
    add(T, new THREE.CylinderGeometry(0.36, 0.38, 0.08, 14), m.dark2, 0.75, 2.42, -0.55);
    add(T, cylZ(0.028, 1.0, 8), m.dark, 0.9, 2.66, -0.05); add(T, RB(0.1, 0.13, 0.28, 0.02), m.dark, 0.9, 2.62, -0.45); add(T, RB(0.16, 0.12, 0.36, 0.02), m.dark2, 0.9, 2.5, -0.35);
    add(T, new THREE.CylinderGeometry(0.16, 0.18, 0.36, 14), m.dark2, 0.95, 2.56, 0.65); add(T, RB(0.34, 0.24, 0.34, 0.04), m.dark2, 0.95, 2.82, 0.65); add(T, RB(0.22, 0.12, 0.02, 0.01), m.glass, 0.95, 2.84, 0.83);
    // เสาอากาศ
    for (const s of [-1, 1]) add(T, new THREE.CylinderGeometry(0.008, 0.012, 1.6, 5), m.dark, s * 1.2, 3.15, -1.5);
    if (burnt) { T.rotation.z = 0.06; T.rotation.x = -0.04; T.position.y = 0.05; }
    return g;
  }

  // ---------------- T-72B3 ----------------
  function t72(col, turretYaw, burnt) {
    const g = new THREE.Group(), m = mats(col, burnt), HW = 1.79;
    g.add(Object.assign(new THREE.Mesh(side([[-3.47, 0.45], [3.2, 0.45], [3.47, 0.85], [3.47, 0.95], [-3.47, 0.95]], -1.1, 1.1), m.dark2), { castShadow: true }));
    g.add(Object.assign(new THREE.Mesh(side([[-3.47, 0.9], [3.47, 0.9], [3.47, 0.98], [2.1, 1.38], [-3.42, 1.42]], -HW + 0.08, HW - 0.08), m.body), { castShadow: true, receiveShadow: true }));
    // เกราะปฏิกิริยาบนแผ่นหน้า (2 แถว)
    for (let r = 0; r < 2; r++) for (let k = 0; k < 9; k++) { const z = 3.25 - r * 0.42, y = 1.04 + r * 0.12; add(g, RB(0.33, 0.07, 0.36, 0.01), m.era, -1.36 + k * 0.34, y, z, -0.28, 0, 0); }
    // ถังน้ำมันสำรอง 2 ถังท้าย + ท่อดำน้ำ
    for (const s of [-1, 1]) { add(g, cylX(0.29, 0.85, 16), m.dark2, s * 0.55, 1.3, -3.7); }
    for (let k = 0; k < 8; k++) add(g, RB(2.2, 0.02, 0.06, 0.005), m.dark, 0, 1.44, -3.0 + k * 0.15);
    const tx = 1.43, tw = 0.58, wz = [-2.3, -1.35, -0.4, 0.55, 1.5, 2.45];
    for (const s of [-1, 1]) {
      const x = s * tx;
      for (const z of wz) wheel(g, x, 0.38, z, 0.375, tw * 0.85, m, true);
      wheel(g, x, 0.62, -3.15, 0.32, tw * 0.7, m, false);
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; add(g, RB(0.07, 0.07, 0.05, 0.01), m.dark, x, 0.62 + Math.cos(a) * 0.34, -3.15 + Math.sin(a) * 0.34); }
      wheel(g, x, 0.6, 3.1, 0.3, tw * 0.8, m, true);
      for (const z of [-1.8, 0.1, 1.95]) wheel(g, x, 0.96, z, 0.1, tw * 0.5, m, false);
      const path = [[-2.7, 0.0], [2.85, 0.0], [3.3, 0.32], [3.42, 0.62], [3.15, 0.9], [2.2, 1.08], [-2.6, 1.08], [-3.45, 0.92], [-3.5, 0.5], [-3.2, 0.18]];
      track(g, x, tw, path, m);
      // กระโปรงยาง + แผ่นเกราะปฏิกิริยาข้างหน้า
      const sx = s * 1.76;
      add(g, RB(0.05, 0.42, 5.6, 0.01), m.dark, sx, 1.0, 0.1);
      for (let k = 0; k < 6; k++) add(g, RB(0.09, 0.4, 0.5, 0.012), m.era, sx + s * 0.04, 0.98, 2.95 - k * 0.52);
    }
    // ---- ป้อมหล่อทรงโดม ----
    const T = new THREE.Group(); T.position.set(0, 0, 0.35); T.rotation.y = turretYaw || 0; g.add(T);
    const dome = new THREE.SphereGeometry(1.18, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1.0, 0.62, 1.05);
    add(T, dome, m.body, 0, 1.42, -0.15);
    add(T, new THREE.CylinderGeometry(1.2, 1.24, 0.12, 28), m.body, 0, 1.46, -0.15);
    // เกราะปฏิกิริยา Kontakt-5 รูปลิ่มสองข้างหน้าป้อม + บนหลังคา
    for (const s of [-1, 1]) {
      const geo = foot([[s * 0.32, 1.25], [s * 1.08, 0.72], [s * 1.12, 0.32], [s * 0.3, 0.62]], 1.44, 1.98, 0.95, 0.03);
      add(T, geo, m.era, 0, 0, 0.1);
      for (let k = 0; k < 3; k++) add(T, RB(0.28, 0.06, 0.34, 0.01), m.era, s * (0.45 + k * 0.3), 2.12 - k * 0.04, 0.55 - k * 0.15, -0.15, 0, s * 0.1);
    }
    // กล่องเก็บของท้ายป้อม + ท่อดำน้ำ
    add(T, RB(1.6, 0.42, 0.5, 0.05), m.dark2, 0, 1.75, -1.5); add(T, cylX(0.11, 1.5, 12), m.dark2, 0, 2.06, -1.42);
    // เครื่องยิงควัน 4+4 ท่อ
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) add(T, cylZ(0.045, 0.3, 8), m.dark2, s * (0.98 + k * 0.08), 1.86 + (k % 2) * 0.06, 0.15 - k * 0.12, -0.3, s * 0.6, 0);
    // ปืน 125 มม. (ปลอกกันความร้อน ท่อดูดควัน) โผล่ ~4.0 ม. → ปลายเลยหน้าตัวถัง ~2.6 ม.
    add(T, RB(0.5, 0.42, 0.35, 0.08), m.dark2, 0, 1.82, 1.08);
    const B0 = 1.2, B1 = 1.2 + 4.55;
    add(T, cylZ(0.1, B1 - B0, 18), m.body, 0, 1.82, (B0 + B1) / 2);
    for (const z of [B0 + 0.9, B0 + 2.0, B0 + 3.2]) add(T, cylZ(0.115, 0.06, 18), m.dark2, 0, 1.82, z);
    add(T, cylZ(0.16, 0.6, 18), m.body, 0, 1.82, B0 + 1.45);
    add(T, cylZ(0.11, 0.1, 18), m.dark, 0, 1.82, B1 - 0.05);
    // ช่อง ผบ. + ปืนกลหนัก 12.7 มม., กล้องพลยิง
    add(T, new THREE.CylinderGeometry(0.36, 0.38, 0.2, 14), m.dark2, -0.5, 2.15, -0.25);
    add(T, cylZ(0.035, 1.3, 8), m.dark, -0.5, 2.45, 0.3); add(T, RB(0.16, 0.2, 0.42, 0.03), m.dark, -0.5, 2.4, -0.15);
    add(T, RB(0.36, 0.3, 0.36, 0.04), m.dark2, 0.55, 2.18, 0.35); add(T, RB(0.24, 0.14, 0.02, 0.01), m.glass, 0.55, 2.22, 0.54);
    add(T, new THREE.CylinderGeometry(0.33, 0.35, 0.08, 14), m.dark2, 0.5, 2.1, -0.5);
    add(T, new THREE.CylinderGeometry(0.008, 0.012, 1.5, 5), m.dark, -0.9, 2.85, -0.9);
    if (burnt) { T.rotation.z = -0.08; T.rotation.x = 0.05; T.position.y = 0.06; }
    return g;
  }
  return { m1, t72 };
})();
