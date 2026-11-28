// บ้านชนบท 3 มิติตามโครงสร้างจริง + พังตรงจุดที่โดน (ดู docs/realism.md)
// แกน three: y ขึ้น, บ้านกลางที่จุดกำเนิด, ด้านที่กล้องเห็น = +z (ด้านหน้า-ซ้ายบนจอ) และ +x (ด้านหน้า-ขวา)
window.HOUSE3D = (() => {
  const { THREE } = window.T;
  const RB = (w, h, d, r) => new (window.T.RoundedBoxGeometry)(w, h, d, 1, r);
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.92, metalness: 0 }, o || {}));
  // โหมด kit: ทุกเมชติดป้ายชิ้น (TAG) เพื่อเรนเดอร์แยกเป็นสไปรต์ทีละชิ้น แล้วประกอบ/ทำลายตรงจุดในเกม
  let TAG = 'base';
  const add = (g, geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.userData.tag = TAG; m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // คานระหว่างสองจุด
  function beam(g, a, b, w, h, mat) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const m = add(g, new THREE.BoxGeometry(w, h, L), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); return m; }
  // แผ่นสี่เหลี่ยมบาง (หลังคา) จาก 4 มุม
  function quad(g, p, mat, thick) {
    const n = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[3], p[0])).normalize().multiplyScalar(thick || 0.03);
    const v = [...p, ...p.map((q) => q.clone().sub(n))], f = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]];
    const pos = []; for (const t of f) for (const i of t) pos.push(v[i].x, v[i].y, v[i].z);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.userData.tag = TAG; m.castShadow = m.receiveShadow = true; g.add(m); return m;
  }
  const own = (g, m) => { m.userData.tag = TAG; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const TYPES = {
    tile: { w: 8.5, d: 5.4, roof: 'gable', mat: 'tile', pitch: 35, plaster: 0xd6cab0, roofCol: 0x9a4a32, trim: 0xece8de, plinth: 0x77716a, ver: 0x7f9db0 },
    asb: { w: 9.0, d: 6.0, roof: 'hip', mat: 'slate', pitch: 28, plaster: 0xc8b89a, roofCol: 0x8f8e88, trim: 0xe4e0d4, plinth: 0x6d6a66, ver: 0x86a079 },
  };
  // ระเบียงกระจกหน้าบ้าน คร่อมประตู (ขนาดยังไม่ยืนยัน ดู docs/realism.md)
  const VER = { W: 2.6, D: 2.0, H: 2.4, ov: 0.3, door: 3.6 };
  const verX = (T) => -T.w / 2 + VER.door;
  // hits: [{face:'z'|'x'|'roof', u: ระยะตามผนังจากมุมซ้าย (ม.), y: ความสูงจากพื้น (ม.) หรือ v (0-1 ตามแนวลาดหลังคา), r: รัศมี (ม.)}]
  function build(type, seed, hits, opt) {
    opt = opt || {}; const KIT = !!opt.kit; TAG = 'base';
    const T = TYPES[type], r = rng(seed), g = new THREE.Group(), w = T.w, d = T.d, t = 0.38, P0 = 0.45, H = 2.8, top = P0 + H, CS = 0.25, NR = Math.round(H / CS), RH = H / NR, OV = 0.6;
    hits = hits || [];
    const mPlinth = M(T.plinth), mBrick = M(0xffffff), mPlaster = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), mTrim = M(T.trim), mGlass = M(0x24323c, { roughness: 0.15, metalness: 0.4 }), mWood = M(0x7a5a3c), mWood2 = M(0x5e4430), mRafter = M(0x6a4c32), mFloor = M(0x6e5440), mIn = M(0xb4a890), mRoof = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    // ---- ผนัง 4 ด้านเป็นช่อง (มีหน้าต่าง/ประตู) ----
    const faces = {
      z: { len: w, origin: (u, y) => new THREE.Vector3(-w / 2 + u, y, d / 2 - t / 2), nrm: [0, 0, 1], along: 'x', open: [{ u: 1.6, door: 0 }, { u: 3.6, door: 1 }, { u: 5.6, door: 0 }, { u: 7.2, door: 0 }] },
      mz: { len: w, origin: (u, y) => new THREE.Vector3(-w / 2 + u, y, -d / 2 + t / 2), nrm: [0, 0, -1], along: 'x', open: [{ u: 2.0 }, { u: 6.0 }] },
      x: { len: d - 2 * t, origin: (u, y) => new THREE.Vector3(w / 2 - t / 2, y, -d / 2 + t + u), nrm: [1, 0, 0], along: 'z', open: [{ u: (d - 2 * t) / 2 }] },
      mx: { len: d - 2 * t, origin: (u, y) => new THREE.Vector3(-w / 2 + t / 2, y, -d / 2 + t + u), nrm: [-1, 0, 0], along: 'z', open: [{ u: (d - 2 * t) / 2 }] },
    };
    for (const f of Object.values(faces)) {
      f.nc = Math.round(f.len / CS); f.cell = Array.from({ length: f.nc }, () => new Array(NR).fill(1)); f.lost = new Array(f.nc).fill(0);
      for (const o of f.open) { o.hw = o.door ? 0.5 : 0.6; o.y0 = o.door ? 0 : 1.0; o.y1 = o.door ? 2.1 : 2.4; o.broken = false; }
      f.isOpen = (i, j) => { const u = (i + 0.5) * f.len / f.nc, y = (j + 0.5) * RH; return f.open.find((o) => Math.abs(u - o.u) < o.hw && y > o.y0 && y < o.y1); };
    }
    // โดนยิง: ลบช่องในรัศมี (ขอบขรุขระ)
    const roofHits = [];
    for (const h of hits) {
      if (h.face === 'roof') { roofHits.push(h); continue; }
      const f = faces[h.face]; if (!f) continue;
      for (let i = 0; i < f.nc; i++) for (let j = 0; j < NR; j++) {
        const du = (i + 0.5) * f.len / f.nc - h.u, dy = (j + 0.5) * RH + P0 - h.y;
        if (Math.hypot(du, dy) < h.r * (0.7 + 0.55 * hash(i, j, seed + 3))) { if (f.cell[i][j] === 1) f.lost[i]++; f.cell[i][j] = 0; const o = f.isOpen(i, j); if (o) o.broken = true; }
      }
    }
    // ผนังที่ไม่มีอะไรรองรับถล่ม (ช่องหน้าต่าง/ประตูนับเป็นของแข็งเพราะมีทับหลัง เว้นแต่โดนจนพัง)
    for (const f of Object.values(faces)) for (let j = 1; j < NR; j++) {
      const solid = (q, jj) => f.cell[q][jj] === 1;
      const sup = []; for (let q = 0; q < f.nc; q++) if (solid(q, j - 1)) sup.push(q);
      for (let q = 0; q < f.nc; q++) { if (!solid(q, j)) continue; let best = 99; for (const sc of sup) { const lo = Math.min(sc, q), hi = Math.max(sc, q); let ok = true; for (let m = lo; m <= hi; m++) if (!solid(m, j)) { ok = false; break; } if (ok) best = Math.min(best, hi - lo); } if (best > 2) { f.cell[q][j] = 0; f.lost[q]++; const o = f.isOpen(q, j); if (o) o.broken = true; } }
    }
    // สร้างช่องผนัง: ชั้นอิฐ + ผิวปูนฉาบด้านนอก
    const brickI = [], skinI = [];
    for (const [k, f] of Object.entries(faces)) for (let i = 0; i < f.nc; i++) for (let j = 0; j < NR; j++) {
      if (!f.cell[i][j] || f.isOpen(i, j)) continue;
      const c = f.origin((i + 0.5) * f.len / f.nc, P0 + (j + 0.5) * RH), cw = f.len / f.nc;
      brickI.push({ c, f, cw }); skinI.push({ c, f, cw, i, j });
    }
    if (KIT) { // ช่องละเมช ขยาย 3 ซม. ให้ซ้อนกันเล็กน้อย (ไม่มีรอยต่อตอนประกอบภาพ)
      const B = 0.03;
      for (const [k, f] of Object.entries(faces)) for (let i = 0; i < f.nc; i++) for (let j = 0; j < NR; j++) {
        if (!f.cell[i][j] || f.isOpen(i, j)) continue;
        TAG = k === 'z' || k === 'x' ? `w:${k}:${i}:${j}` : 'base';
        const c = f.origin((i + 0.5) * f.len / f.nc, P0 + (j + 0.5) * RH), cw = f.len / f.nc, ax = f.along === 'x';
        const bx = c.x - f.nrm[0] * 0.02, bz = c.z - f.nrm[2] * 0.02, bcol = new THREE.Color(0x9c5c42).multiplyScalar(0.85 + 0.3 * hash(bx * 40, c.y * 40, bz * 40));
        add(g, ax ? new THREE.BoxGeometry(cw + B, RH + B, t - 0.04) : new THREE.BoxGeometry(t - 0.04, RH + B, cw + B), M(bcol.getHex()), bx, c.y, bz);
        const yy = c.y - P0, nn = (hash(i, j, seed) - 0.5) * 0.06 - (yy < 0.4 ? (0.4 - yy) * 0.35 : 0) - (yy > H - 0.35 ? (yy - H + 0.35) * 0.5 : 0);
        const sGeo = () => (ax ? new THREE.BoxGeometry(cw + B, RH + B, 0.035) : new THREE.BoxGeometry(0.035, RH + B, cw + B));
        if (TAG !== 'base') TAG = `s:${k}:${i}:${j}`; // ปูนฉาบผิวนอกแยกชิ้น: โดนกระสุน/สะเก็ดแล้วกะเทาะ เห็นอิฐข้างใต้
        add(g, sGeo(), new THREE.MeshStandardMaterial({ color: new THREE.Color(T.plaster).multiplyScalar(1 + nn), roughness: 0.95 }), c.x + f.nrm[0] * (t / 2 - 0.015), c.y, c.z + f.nrm[2] * (t / 2 - 0.015));
        if (TAG !== 'base') TAG = `w:${k}:${i}:${j}`;
        add(g, sGeo(), mIn, c.x - f.nrm[0] * (t / 2 - 0.015), c.y, c.z - f.nrm[2] * (t / 2 - 0.015));
      }
      TAG = 'base';
    } else {
    const inst = (list, mk, mat, colorFn) => { if (!list.length) return; const im = new THREE.InstancedMesh(mk, mat, list.length); const m4 = new THREE.Matrix4(), col = new THREE.Color(); list.forEach((e, n) => { m4.makeTranslation(e.x, e.y, e.z); im.setMatrixAt(n, m4); if (colorFn) { colorFn(e, col); im.setColorAt(n, col); } }); im.castShadow = im.receiveShadow = true; g.add(im); };
    for (const along of ['x', 'z']) {
      const bl = brickI.filter((e) => e.f.along === along), sl = skinI.filter((e) => e.f.along === along), cw = bl.length ? bl[0].cw : CS;
      const bGeo = along === 'x' ? new THREE.BoxGeometry(cw + 0.002, RH + 0.002, t - 0.04) : new THREE.BoxGeometry(t - 0.04, RH + 0.002, cw + 0.002);
      inst(bl.map((e) => ({ x: e.c.x - e.f.nrm[0] * 0.02, y: e.c.y, z: e.c.z - e.f.nrm[2] * 0.02 })), bGeo, mBrick, (e, col) => col.setHex(0x9c5c42).multiplyScalar(0.85 + 0.3 * hash(e.x * 40, e.y * 40, e.z * 40)));
      const sGeo = along === 'x' ? new THREE.BoxGeometry(cw + 0.004, RH + 0.004, 0.035) : new THREE.BoxGeometry(0.035, RH + 0.004, cw + 0.004);
      inst(sl.map((e) => ({ x: e.c.x + e.f.nrm[0] * (t / 2 - 0.015), y: e.c.y, z: e.c.z + e.f.nrm[2] * (t / 2 - 0.015), i: e.i, j: e.j, f: e.f })), sGeo, mPlaster, (e, col) => { const yy = e.y - P0, n = (hash(e.i, e.j, seed) - 0.5) * 0.06 - (yy < 0.4 ? (0.4 - yy) * 0.35 : 0) - (yy > H - 0.35 ? (yy - H + 0.35) * 0.5 : 0); col.setHex(T.plaster).multiplyScalar(1 + n); });
      // ผิวปูนด้านใน
      inst(sl.map((e) => ({ x: e.c.x - e.f.nrm[0] * (t / 2 - 0.015), y: e.c.y, z: e.c.z - e.f.nrm[2] * (t / 2 - 0.015) })), sGeo, mIn, null);
    }
    }
    // ปูนฉาบหุ้มมุมบ้าน (ปลายผนังด้านยาวที่โผล่ออกด้านข้าง)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const fz = sz > 0 ? faces.z : faces.mz, edge = sx > 0 ? fz.nc - 1 : 0; for (let j = 0; j < NR; j++) if (fz.cell[edge][j]) { TAG = KIT && sz > 0 ? `s:z:${edge}:${j}` : 'base'; add(g, new THREE.BoxGeometry(0.036 + (KIT ? 0.01 : 0), RH + 0.004 + (KIT ? 0.03 : 0), t + 0.004), M(T.plaster), sx * (w / 2 + 0.002), P0 + (j + 0.5) * RH, sz * (d / 2 - t / 2)); } }
    TAG = 'base';
    // หน้าต่าง/ประตู: วงกบ ขอบล่าง กระจก บานประตู (เฉพาะที่ยังไม่พัง)
    TAG = 'base';
    const mkOpen = (fk, f, o, oi, broken) => {
      const vis = KIT && (fk === 'z' || fk === 'x'), tF = vis ? (broken ? `ob:${fk}:${oi}` : `o:${fk}:${oi}`) : 'base', tG = vis ? `og:${fk}:${oi}` : 'base';
      TAG = tF;
      const c = f.origin(o.u, P0 + (o.y0 + o.y1) / 2), hw = o.hw, hh = (o.y1 - o.y0) / 2, nx = f.nrm[0], nz = f.nrm[2], ax = f.along === 'x';
      const outer = new THREE.Vector3(c.x + nx * (t / 2 - 0.08), c.y, c.z + nz * (t / 2 - 0.08));
      if (broken) { // กรอบหักห้อยอยู่บางส่วน + เศษกระจก
        add(g, RB(ax ? 0.08 : 0.06, hh * 1.2, ax ? 0.06 : 0.08, 0.01), mTrim, outer.x + (ax ? -hw + 0.04 : 0), outer.y - hh * 0.3, outer.z + (ax ? 0 : -hw + 0.04), 0, 0, ax ? 0.25 : 0);
        return;
      }
      const fw = 0.07;
      for (const s of [-1, 1]) add(g, RB(ax ? fw : 0.12, hh * 2 + fw, ax ? 0.12 : fw, 0.01), mTrim, outer.x + (ax ? s * hw : 0), outer.y, outer.z + (ax ? 0 : s * hw));
      add(g, RB(ax ? hw * 2 + fw : 0.12, fw, ax ? 0.12 : hw * 2 + fw, 0.01), mTrim, outer.x, outer.y + hh, outer.z);
      if (o.door) { TAG = tG; add(g, RB(ax ? hw * 2 - 0.05 : 0.06, hh * 2 - 0.04, ax ? 0.06 : hw * 2 - 0.05, 0.01), mWood, outer.x - nx * 0.03, outer.y - 0.01, outer.z - nz * 0.03); add(g, new THREE.SphereGeometry(0.035, 8, 6), M(0xc9a050, { metalness: 0.6 }), outer.x + (ax ? hw * 0.6 : 0) + nx * 0.02, outer.y, outer.z + (ax ? 0 : hw * 0.6) + nz * 0.02); TAG = vis ? 'front' : 'base'; add(g, RB(ax ? hw * 2 + 0.4 : 0.5, 0.15, ax ? 0.5 : hw * 2 + 0.4, 0.02), mPlinth, c.x + nx * (t / 2 + 0.25), P0 - 0.08, c.z + nz * (t / 2 + 0.25)); return; }
      add(g, RB(ax ? hw * 2 + fw : 0.12, fw, ax ? 0.12 : hw * 2 + fw, 0.01), mTrim, outer.x, outer.y - hh, outer.z);
      TAG = tG; add(g, RB(ax ? hw * 2 - 0.02 : 0.02, hh * 2 - 0.04, ax ? 0.02 : hw * 2 - 0.02, 0.003), mGlass, outer.x - nx * 0.03, outer.y, outer.z - nz * 0.03); TAG = tF;
      add(g, RB(ax ? 0.05 : 0.05, hh * 2, ax ? 0.05 : 0.05, 0.005), mTrim, outer.x, outer.y, outer.z); // เสากลาง
      add(g, RB(ax ? hw * 2 : 0.05, 0.05, ax ? 0.05 : hw * 2, 0.005), mTrim, outer.x, outer.y + hh * 0.3, outer.z);
      add(g, RB(ax ? hw * 2 + 0.2 : 0.22, 0.05, ax ? 0.22 : hw * 2 + 0.2, 0.01), M(0x9a968e), c.x + nx * (t / 2 + 0.04), P0 + o.y0 - 0.03, c.z + nz * (t / 2 + 0.04)); // ขอบล่างหน้าต่าง
    };
    for (const [fk, f] of Object.entries(faces)) f.open.forEach((o, oi) => { mkOpen(fk, f, o, oi, o.broken); if (KIT && (fk === 'z' || fk === 'x')) mkOpen(fk, f, o, oi, true); });
    TAG = 'base';
    // ฐานยกพื้น (หินฉาบ) + พื้นไม้ภายใน + ผนังกั้นห้อง + เฟอร์นิเจอร์
    for (const [sx, sz, lx, lz] of [[0, d / 2, w + 0.1, 0.42], [0, -d / 2, w + 0.1, 0.42], [w / 2, 0, 0.42, d + 0.1], [-w / 2, 0, 0.42, d + 0.1]]) add(g, RB(lx, P0, lz, 0.03), mPlinth, sx - Math.sign(sx) * 0.16, P0 / 2, sz - Math.sign(sz) * 0.16);
    add(g, new THREE.BoxGeometry(w - 0.5, 0.06, d - 0.5), mFloor, 0, P0 - 0.03, 0);
    for (let x = -w / 2 + 0.4; x < w / 2 - 0.3; x += 0.18) add(g, new THREE.BoxGeometry(0.008, 0.005, d - 0.6), mWood2, x, P0 + 0.003, 0);
    add(g, new THREE.BoxGeometry(0.15, H, d - 2 * t), mIn, w * 0.12, P0 + H / 2, 0);
    add(g, RB(1.4, 0.06, 0.8, 0.01), mWood, -w * 0.25, P0 + 0.76, 0.6); for (const [a, b] of [[-0.65, -0.35], [0.65, -0.35], [-0.65, 0.35], [0.65, 0.35]]) add(g, new THREE.BoxGeometry(0.05, 0.74, 0.05), mWood2, -w * 0.25 + a, P0 + 0.37, 0.6 + b);
    add(g, RB(0.9, 1.0, 0.7, 0.05), M(0xe2ddd2), -w / 2 + t + 0.5, P0 + 0.5, -d / 2 + t + 0.4); // เตา
    add(g, RB(1.9, 0.45, 0.9, 0.06), M(0x6a5a4a), w * 0.32, P0 + 0.25, -d / 2 + t + 0.5); // เตียง
    add(g, RB(1.0, 1.8, 0.5, 0.03), mWood2, w / 2 - t - 0.35, P0 + 0.9, 0.9); // ตู้
    // ---- ระเบียงกระจก (สร้างก่อนหลังคา เพราะถ้าพังหนักหลังคาระเบียงจะถล่ม) ----
    const tanP = Math.tan((T.pitch * Math.PI) / 180), eY = top - OV * tanP, rY = eY + (d / 2 + OV) * tanP;
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const extraDeb = [];
    const VR = veranda();
    function veranda() {
      const VW = VER.W, VD = VER.D, xc = verX(T), xL = xc - VW / 2, xR = xc + VW / 2, zW = d / 2, zF = d / 2 + VD, VT = P0 + VER.H, vov = VER.ov;
      const mPaint = M(T.ver), mPaint2 = M(new THREE.Color(T.ver).multiplyScalar(0.8).getHex()), mFrame = M(0xe0dccf), mVG = M(0x3c505e, { roughness: 0.06, metalness: 0.5 });
      const parts = [];
      const P = (m, kind, front) => { if (KIT) m.userData.tag = `v:${parts.length}`; parts.push({ m, kind, front }); return m; };
      TAG = 'vbase';
      // ฐานก่ออิฐฉาบ + พื้นไม้ + บันไดคอนกรีต 2 ขั้น (ขั้นละ 15 ซม.)
      add(g, RB(VW + 0.06, P0, 0.3, 0.02), mPlinth, xc, P0 / 2, zF - 0.15);
      for (const sx of [xL + 0.15, xR - 0.15]) add(g, RB(0.3, P0, VD, 0.02), mPlinth, sx, P0 / 2, zW + VD / 2);
      add(g, new THREE.BoxGeometry(VW - 0.1, 0.05, VD - 0.1), mFloor, xc, P0 - 0.02, zW + VD / 2);
      add(g, RB(1.3, 0.3, 0.3, 0.02), mPlinth, xc, 0.15, zF + 0.15); add(g, RB(1.3, 0.15, 0.3, 0.02), mPlinth, xc, 0.075, zF + 0.45);
      // ผนังโครงไม้: ล่างตีไม้ตั้งทาสีสูง 0.9 ม. + ขอบรับ, บนเป็นช่องกระจกแบ่งด้วยเสาเล็กทุก ~0.55 ม. และคานขวางช่องแสงบน
      const runs = [{ a: [xL, zF], b: [xc - 0.5, zF], n: [0, 1] }, { a: [xc + 0.5, zF], b: [xR, zF], n: [0, 1] }, { a: [xL, zW], b: [xL, zF], n: [-1, 0] }, { a: [xR, zW], b: [xR, zF], n: [1, 0] }];
      const yS = P0 + 0.9, yT = VT - 0.12, yM = VT - 0.5;
      for (const ru of runs) {
        const L = Math.hypot(ru.b[0] - ru.a[0], ru.b[1] - ru.a[1]), ax = ru.n[1] !== 0, fr = ru.n[1] === 1;
        const at = (s, off) => [ru.a[0] + (ru.b[0] - ru.a[0]) * s / L + ru.n[0] * off, ru.a[1] + (ru.b[1] - ru.a[1]) * s / L + ru.n[1] * off];
        const bx = (s, y, along, h, th, off, mat, kind) => { const q = at(s, off); return P(add(g, new THREE.BoxGeometry(ax ? along : th, h, ax ? th : along), mat, q[0], y, q[1]), kind, fr); };
        bx(L / 2, P0 + 0.45, L, 0.9, 0.07, -0.05, mPaint2, 'wood');
        const nb = Math.max(1, Math.round(L / 0.115));
        for (let k = 0; k < nb; k++) { const m = bx((k + 0.5) * L / nb, P0 + 0.45, L / nb - 0.008, 0.9, 0.025, -0.002, mPaint, 'wood'); m.material = mPaint.clone(); m.material.color.multiplyScalar(0.9 + 0.16 * hash(k, ru.a[0] * 10, seed)); }
        bx(L / 2, yS + 0.02, L + 0.04, 0.04, 0.16, 0.0, mFrame, 'wood');
        bx(L / 2, yT + 0.06, L, 0.14, 0.12, -0.04, mFrame, 'wood');
        const np = Math.max(1, Math.round(L / 0.55));
        for (let k = 0; k <= np; k++) if (k > 0 && k < np) bx(k * L / np, (yS + yT) / 2 + 0.02, 0.05, yT - yS, 0.07, -0.03, mFrame, 'wood');
        for (let k = 0; k < np; k++) {
          const s = (k + 0.5) * L / np, pw = L / np - 0.05;
          bx(s, yM, pw, 0.045, 0.06, -0.03, mFrame, 'wood');
          bx(s, (yS + 0.04 + yM) / 2, pw, yM - yS - 0.06, 0.008, -0.05, mVG, 'glass');
          bx(s, (yM + yT) / 2, pw, yT - yM - 0.04, 0.008, -0.05, mVG, 'glass');
        }
      }
      // เสามุม 4 ต้น + เสาประตู 2 ต้น
      for (const [px, pz] of [[xL + 0.05, zF - 0.05], [xR - 0.05, zF - 0.05], [xL + 0.05, zW + 0.05], [xR - 0.05, zW + 0.05], [xc - 0.53, zF - 0.05], [xc + 0.53, zF - 0.05]]) P(add(g, RB(0.11, VER.H, 0.11, 0.01), mFrame, px, P0 + VER.H / 2, pz), Math.abs(Math.abs(px - xc) - 0.53) < 0.01 ? 'wood' : 'post', pz > zF - 0.1);
      // ประตูระเบียง: ล่างไม้ บนกระจก 2 ช่อง + ทับหลัง + ช่องแสงเหนือประตู
      P(add(g, new THREE.BoxGeometry(1.0, 0.1, 0.1), mFrame, xc, P0 + 2.08, zF - 0.05), 'wood', true);
      P(add(g, new THREE.BoxGeometry(0.95, VT - P0 - 2.13 - 0.12, 0.008), mVG, xc, (P0 + 2.13 + VT - 0.12) / 2, zF - 0.06), 'glass', true);
      P(add(g, RB(0.84, 1.0, 0.045, 0.006), mPaint, xc, P0 + 0.52, zF - 0.06), 'wood', true);
      P(add(g, RB(0.84, 0.08, 0.05, 0.006), mFrame, xc, P0 + 1.04, zF - 0.06), 'wood', true);
      for (const sx of [-0.21, 0.21]) P(add(g, new THREE.BoxGeometry(0.36, 0.86, 0.008), mVG, xc + sx, P0 + 1.5, zF - 0.065), 'glass', true);
      for (const sx of [-0.4, 0, 0.4]) P(add(g, new THREE.BoxGeometry(0.05, 0.94, 0.05), mFrame, xc + sx, P0 + 1.52, zF - 0.06), 'wood', true);
      P(add(g, new THREE.BoxGeometry(0.84, 0.05, 0.05), mFrame, xc, P0 + 1.99, zF - 0.06), 'wood', true);
      P(add(g, new THREE.SphereGeometry(0.03, 8, 6), M(0x2a2a2a, { metalness: 0.5 }), xc + 0.32, P0 + 1.0, zF - 0.01), 'wood', true);
      // โดนยิงด้านหน้า: ชิ้นที่อยู่ในรัศมีหลุด (กระจกแตก ไม้หัก) กระสุนทะลุไปโดนผนังบ้านด้านหลังด้วย
      let lost = 0, posts = 0; const nf = parts.filter((p) => p.front).length;
      for (const h of hits) {
        if (h.face !== 'z') continue; const hx = -w / 2 + h.u;
        if (Math.abs(hx - xc) > VW / 2 + 0.2) continue;
        for (const p of parts) {
          if (!p.front || !p.m.parent) continue; const c = p.m.position;
          const rr = h.r * (0.8 + 0.45 * hash(c.x * 23, c.y * 23, seed + 5));
          if (Math.hypot(c.x - hx, c.y - h.y) > rr) continue;
          g.remove(p.m); lost++; if (p.kind === 'post') posts++;
          const n = p.kind === 'glass' ? 4 : 2;
          for (let k = 0; k < n; k++) { const out = (r() - 0.35) * 1.6; extraDeb.push({ x: c.x + (r() - 0.5) * 0.5, z: zF + out, y: (out < 0 ? P0 : 0) + 0.02, col: p.kind === 'glass' ? 0x9db2bc : p.kind === 'post' ? 0xe0dccf : T.ver, flat: 1, s: p.kind === 'glass' ? 0.08 : 0.14 }); }
        }
      }
      const collapsed = !!opt.vcol || posts >= 1 || lost / nf > 0.5; // เสามุมหน้าหัก หรือผนังหน้าหายเกินครึ่ง → หลังคาระเบียงถล่ม
      const vEY = VT + 0.16 - vov * tanP, vRY = vEY + (VW / 2 + vov) * tanP;
      if (collapsed) {
        for (const p of parts) if (p.kind !== 'glass' && p.m.parent && p.m.position.y > VT - 0.3) g.remove(p.m);
        for (let k = 0; k < 26; k++) extraDeb.push({ x: xc + (r() - 0.5) * VW, z: zW + r() * (VD + 1.2), y: P0 * (r() < 0.6 ? 1 : 0) + 0.04, col: k % 3 ? T.roofCol : 0x6a4c32, flat: 1, s: 0.2 + r() * 0.15 });
        TAG = 'vcol';
        for (const sx of [-0.6, 0.15, 0.7]) beam(g, v3(xc + sx, VT - 0.2, zW + 0.1), v3(xc + sx + 0.2, P0 + 0.05, zF - 0.3 + r() * 0.4), 0.06, 0.14, mRafter);
      } else {
        // หน้าจั่วระเบียง ตีไม้แนวนอน + ช่องระบายอากาศ
        const sh = new THREE.Shape([new THREE.Vector2(xL, VT), new THREE.Vector2(xR, VT), new THREE.Vector2(xc, VT + 0.12 + (VW / 2) * tanP)]);
        TAG = 'vg';
        const gg = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }); gg.translate(0, 0, zF - 0.06); own(g, new THREE.Mesh(gg, mPaint));
        for (let y = VT + 0.12; y < VT + (VW / 2) * tanP - 0.05; y += 0.12) { const hw = (VW / 2) * (1 - (y - VT) / ((VW / 2) * tanP)); add(g, new THREE.BoxGeometry(hw * 2 - 0.02, 0.008, 0.008), mPaint2, xc, y, zF - 0.015); }
        add(g, new THREE.BoxGeometry(0.22, 0.16, 0.02), M(0x2b2b2b), xc, VT + 0.36, zF - 0.01);
      }
      TAG = 'base';
      const vparts = parts.map((p, k) => ({ id: 'v:' + k, kind: p.kind, front: !!p.front, upper: p.kind !== 'glass' && p.m.position.y > VT - 0.3, corner: p.kind === 'post' && !!p.front }));
      return { xc, xL, xR, zW, zF, VT, vov, vEY, vRY, collapsed, VW, VD, vparts };
    }
    // ---- หลังคา: ระนาบลาด แต่ละระนาบมีพิกัดของตัวเอง (a = ตามแนวชายคา, b = ขึ้นตามแนวลาด, ม.) ----
    const planes = [], hip = T.roof !== 'gable';
    if (!hip) {
      planes.push({ E: [v3(-w / 2 - OV, eY, d / 2 + OV), v3(w / 2 + OV, eY, d / 2 + OV)], R: [v3(-w / 2 - OV, rY, 0), v3(w / 2 + OV, rY, 0)], front: true, verge: [0, 1], pipe: 'zR' });
      planes.push({ E: [v3(w / 2 + OV, eY, -d / 2 - OV), v3(-w / 2 - OV, eY, -d / 2 - OV)], R: [v3(w / 2 + OV, rY, 0), v3(-w / 2 - OV, rY, 0)], verge: [0, 1], pipe: 'mzL' });
      // หน้าจั่วทึบ (ฉาบปูน)
      TAG = KIT ? 'attic' : 'base'; for (const s of [-1, 1]) { const sh = new THREE.Shape([new THREE.Vector2(-d / 2, top), new THREE.Vector2(d / 2, top), new THREE.Vector2(0, rY - 0.15)]); const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); geo.rotateY(Math.PI / 2); geo.translate(s * w / 2 - (s > 0 ? t : 0), 0, 0); own(g, new THREE.Mesh(geo, M(T.plaster))); } TAG = 'base';
    } else {
      const hx = (w - d) / 2;
      planes.push({ E: [v3(-w / 2 - OV, eY, d / 2 + OV), v3(w / 2 + OV, eY, d / 2 + OV)], R: [v3(-hx, rY, 0), v3(hx, rY, 0)], front: true, hip: 1, pipe: 'zR' });
      planes.push({ E: [v3(w / 2 + OV, eY, -d / 2 - OV), v3(-w / 2 - OV, eY, -d / 2 - OV)], R: [v3(hx, rY, 0), v3(-hx, rY, 0)], hip: 1, pipe: 'mzL' });
      planes.push({ E: [v3(w / 2 + OV, eY, d / 2 + OV), v3(w / 2 + OV, eY, -d / 2 - OV)], R: [v3(hx, rY, 0), v3(hx, rY, 0)], hip: 1 });
      planes.push({ E: [v3(-w / 2 - OV, eY, -d / 2 - OV), v3(-w / 2 - OV, eY, d / 2 + OV)], R: [v3(-hx, rY, 0), v3(-hx, rY, 0)], hip: 1 });
    }
    if (VR && !VR.collapsed) {
      // หลังคาจั่วระเบียง สันตั้งฉากกับบ้าน ยื่นเข้าไปจนสันชนหลังคาบ้าน (ตะเข้ราง)
      const { xL, xR, xc, zF, vov, vEY, vRY } = VR, zB = d / 2 + OV - (vRY - eY) / tanP, zf = zF + vov;
      planes.push({ E: [v3(xL - vov, vEY, zf), v3(xL - vov, vEY, zB)], R: [v3(xc, vRY, zf), v3(xc, vRY, zB)], ver: 1, verge: [0], pipe: 'vL' });
      planes.push({ E: [v3(xR + vov, vEY, zB), v3(xR + vov, vEY, zf)], R: [v3(xc, vRY, zB), v3(xc, vRY, zf)], ver: 1, verge: [1], pipe: 'vR' });
    }
    // กรอบพิกัดของระนาบ: W(a, b, h) = จุดบนระนาบ ยกขึ้นตามแนวตั้งฉาก h
    function frame(pl) {
      const E0 = pl.E[0], e = pl.E[1].clone().sub(E0), lenE = e.length(); e.normalize();
      const q = pl.R[0].clone().sub(E0), s = q.clone().addScaledVector(e, -q.dot(e)).normalize(), n = new THREE.Vector3().crossVectors(e, s); if (n.y < 0) n.negate();
      const loc = (p) => { const k = p.clone().sub(E0); return [k.dot(e), k.dot(s)]; };
      const poly = [pl.E[0], pl.E[1], pl.R[1], pl.R[0]].map(loc), lenS = Math.max(poly[2][1], poly[3][1]);
      let area = 0; for (let i = 0; i < 4; i++) { const p = poly[i], o = poly[(i + 1) % 4]; area += p[0] * o[1] - o[0] * p[1]; }
      const sg = Math.sign(area) || 1;
      const inside = (a, b, m) => { for (let i = 0; i < 4; i++) { const p = poly[i], o = poly[(i + 1) % 4], ex = o[0] - p[0], ey = o[1] - p[1], L = Math.hypot(ex, ey); if (L < 1e-6) continue; if (sg * (ex * (b - p[1]) - ey * (a - p[0])) / L < -(m || 0)) return false; } return true; };
      const W = (a, b, h) => E0.clone().addScaledVector(e, a).addScaledVector(s, b).addScaledVector(n, h || 0);
      const tMax = (a) => { let lo = 0, hi = lenS; if (!inside(a, 0.001, 0.001)) return 0; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (inside(a, m, 0.001)) lo = m; else hi = m; } return lo; };
      const sRange = (b) => { let s0 = null, s1 = null; for (let a = 0; a <= lenE + 1e-6; a += 0.05) if (inside(a, b, 0.001)) { if (s0 === null) s0 = a; s1 = a; } return s0 === null ? null : [s0, s1]; };
      return { e, s, n, lenE, lenS, inside, W, tMax, sRange };
    }
    // จุดบนหลังคาด้านหน้าหายไหม (โดนยิง หรือผนังใต้ชายคาถล่ม)
    const wallTopGone = (ux) => { const ci = Math.max(0, Math.min(faces.z.nc - 1, Math.floor(ux / (w / faces.z.nc)))); return !faces.z.cell[ci][NR - 1] && !faces.z.isOpen(ci, NR - 1); };
    const isGone = (pl, F, a, b, pi) => {
      if (!pl.front) return false; const ux = a - OV;
      for (const h of roofHits) if (Math.hypot(ux - h.u, b - h.v * F.lenS) < h.r * (0.75 + 0.5 * hash(Math.floor(a / 0.3), Math.floor(b / 0.3), seed + pi))) return true;
      return b < 1.1 && wallTopGone(ux);
    };
    // หลังคาระเบียงส่วนที่อยู่ในผนังบ้าน (ใต้ชายคาบ้าน) ไม่ต้องมี; ตรงรอยต่อกับผนังมีแผ่นเหล็กปิดรอยต่อ
    const inWall = (p) => (p.z < d / 2 - 0.02 && p.y < top + 0.05) || (p.z < d / 2 + OV && p.y < eY + (d / 2 + OV - p.z) * tanP - 0.01); // ในผนัง หรืออยู่ใต้หลังคาบ้าน (มองไม่เห็น)
    const roofInst = [];
    const slateGeo = (pl, F, pi) => {
      // แผ่นกระเบื้องซีเมนต์ลอน 8 ลอน 1750×1130 มม. หนา 5.8 มม. ลอนกว้าง 150 สูง 40 มม. (GOST 30340)
      // วางด้านยาวตามแนวลาด ทับข้าง 1 ลอน ทับหัว-ท้าย ~15 ซม. (ยังไม่ยืนยัน) แผ่นบนวางทับแผ่นล่าง เห็นขอบแผ่นเป็นเส้นขั้นบันได
      const SW = 1.13, SL = 1.75, LAM = 0.15, A = 0.02, NX = 38, NY = 10, stS = SW - LAM, stT = SL - 0.15;
      const ORD = new THREE.Vector3().crossVectors(F.e, F.s).dot(F.n) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      const pos = [], nor = [], col = [], c = new THREE.Color(), base = new THREE.Color(T.roofCol), moss = new THREE.Color(0x5d6747), lich = new THREE.Color(0xbdb48f), gone = new Set();
      const buckets = new Map();
      const BS = [0]; for (let j = 1; j <= NY; j++) BS.push(0.035 + ((SL - 0.035) * (j - 1)) / (NY - 1));
      const nS = Math.ceil((F.lenE + 0.1) / stS), nT = Math.ceil((F.lenS + 0.1) / stT);
      for (let row = 0; row < nT; row++) for (let cl = 0; cl < nS; cl++) {
        const s0 = -0.04 + cl * stS, t0 = -0.07 + row * stT, sh = 0.93 + 0.12 * hash(row, cl, seed + pi * 13);
        const grid = [];
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
          const a = s0 + (SW * i) / NX, b = t0 + BS[j], ph = (2 * Math.PI * a) / LAM, lift = 0.016 * (1 - BS[j] / SL) + 0.004 * (cl % 2) + 0.003 * row;
          grid.push({ p: F.W(a, b, A * Math.cos(ph) + lift), q: F.n.clone().addScaledVector(F.e, A * (2 * Math.PI / LAM) * Math.sin(ph)).normalize() });
        }
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
          const ca = s0 + (SW * (i + 0.5)) / NX, cb = t0 + (BS[j] + BS[j + 1]) / 2;
          if (!F.inside(ca, cb, 0.02) || cb < -0.07) continue;
          if (isGone(pl, F, ca, cb, pi)) { gone.add(Math.floor(ca / 0.5) + '|' + Math.floor(cb / 0.5)); continue; }
          if (pl.ver && inWall(F.W(ca, cb, 0))) continue;
          const wp = F.W(ca, cb, 0), mz = hash(Math.floor(wp.x / 0.8), Math.floor(wp.z / 0.8), 5), lc = hash(Math.floor(ca / 0.09), Math.floor(cb / 0.09), seed + pi * 3);
          c.copy(base).multiplyScalar(sh * (j === 0 ? 0.62 : 1) * (0.95 + 0.05 * BS[j] / SL));
          if (mz > 0.86) c.lerp(moss, (mz - 0.86) * 1.2); if (lc > 0.965) c.lerp(lich, 0.3);
          const v = [grid[j * (NX + 1) + i], grid[j * (NX + 1) + i + 1], grid[(j + 1) * (NX + 1) + i + 1], grid[(j + 1) * (NX + 1) + i]];
          if (pl.chunk) { // แบ่งชิ้นละ 0.5 ม. ซ้อนขอบ 4 ซม.
            const kas = new Set([Math.floor((ca - 0.04) / 0.5), Math.floor((ca + 0.04) / 0.5)]), kbs = new Set([Math.floor((cb - 0.04) / 0.5), Math.floor((cb + 0.04) / 0.5)]);
            for (const ka of kas) for (const kb of kbs) { const key = Math.max(0, ka) + ':' + Math.max(0, kb); let bk = buckets.get(key); if (!bk) buckets.set(key, (bk = { p: [], n: [], c: [] })); for (const k of ORD) { bk.p.push(v[k].p.x, v[k].p.y, v[k].p.z); bk.n.push(v[k].q.x, v[k].q.y, v[k].q.z); bk.c.push(c.r, c.g, c.b); } }
          } else for (const k of ORD) { pos.push(v[k].p.x, v[k].p.y, v[k].p.z); nor.push(v[k].q.x, v[k].q.y, v[k].q.z); col.push(c.r, c.g, c.b); }
        }
      }
      const mk = (P3, N3, C3) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3)); own(g, new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }))); };
      if (!pl.chunk) mk(pos, nor, col);
      else for (const [key, b] of buckets) { TAG = pl.chunk + ':' + key; mk(b.p, b.n, b.c); }
      return gone;
    };
    const eaveGone = planes.map(() => new Set());
    const mMetal = M(0x9ca2a4, { metalness: 0.3, roughness: 0.5 }), mFascia = M(T.trim);
    planes.forEach((pl, pi) => {
      const F = frame(pl), tile = T.mat === 'tile', vis = !!pl.front || (hip && pi === 2);
      pl.chunk = KIT ? (pl.ver ? `vr:${pi}` : vis ? `r:${pi}` : null) : null;
      const grp = KIT ? (pl.ver ? 'v' : vis ? 'g' : 'base') : 'base';
      TAG = KIT ? (pl.ver ? 'vatt' : 'attic') : 'base';
      const P = (u, v) => { const e = pl.E[0].clone().lerp(pl.E[1], u), rr = pl.R[0].clone().lerp(pl.R[1], u); return e.lerp(rr, v); };
      const lenE = F.lenE, lenS = F.lenS;
      // จันทันตั้งฉากชายคา (ด้านปั้นหยาเป็นจันทันพรางสั้นลงตามแนวตะเข้) + แป
      const nr = Math.round(lenE / 0.6);
      // ระเบียง: ตัดจันทัน/แปส่วนที่มุดเข้าใต้หลังคาบ้าน (มองไม่เห็น และถ้าวาดเป็นชิ้นจะโผล่ทับหลังคา)
      const vis2 = (a, b) => !pl.ver || !inWall(F.W(a, b, -0.14));
      const clipB = (a, tm) => { if (!pl.ver) return tm; if (!vis2(a, 0.02)) return 0; let lo = 0.02, hi = tm; if (vis2(a, tm)) return tm; for (let q = 0; q < 24; q++) { const md = (lo + hi) / 2; if (vis2(a, md)) lo = md; else hi = md; } return lo; };
      for (let k = 0; k <= nr; k++) { const a = Math.min(lenE - 0.03, Math.max(0.03, (k / nr) * lenE)), tm = clipB(a, F.tMax(a)); if (tm > 0.1) beam(g, F.W(a, 0.02, -0.14), F.W(a, tm, -0.14), 0.06, 0.14, mRafter); }
      for (let k = 1; k < 4; k++) { const b = (lenS * k) / 4; let sr = F.sRange(b); if (sr && pl.ver) { let a0 = sr[0], a1 = sr[1]; while (a0 < a1 && !vis2(a0, b)) a0 += 0.05; while (a1 > a0 && !vis2(a1, b)) a1 -= 0.05; sr = [a0, a1]; } if (sr && sr[1] - sr[0] > 0.2) beam(g, F.W(sr[0], b, tile ? -0.03 : -0.065), F.W(sr[1], b, tile ? -0.03 : -0.065), 0.05, 0.05, mRafter); }
      let gone;
      if (!tile) gone = slateGeo(pl, F, pi);
      else {
        gone = new Set(); const nu = Math.max(1, Math.round(lenE / 0.42)), nv = Math.max(1, Math.round(lenS / 0.35));
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
          const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv, ca = ((u0 + u1) / 2) * lenE, cb = ((v0 + v1) / 2) * lenS;
          if (pl.ver && inWall(F.W(ca, cb, 0))) continue;
          if (isGone(pl, F, ca, cb, pi)) { gone.add(Math.floor(ca / 0.5) + '|' + Math.floor(cb / 0.5)); continue; }
          const q = [P(u0, v0).add(v3(0, 0.035, 0)), P(u1, v0).add(v3(0, 0.035, 0)), P(u1, v1), P(u0, v1)];
          if (pl.chunk) TAG = `${pl.chunk}:${Math.floor(ca / 0.5)}:${Math.floor(cb / 0.5)}`;
          const m = quad(g, q, mRoof.clone(), 0.025); m.material.color.setHex(T.roofCol).multiplyScalar(0.86 + 0.22 * hash(i, j, seed + pi * 7));
        }
        if (pl.chunk) { const kt = Math.floor((lenS - 0.01) / 0.5), mR = M(0x7e3a26); for (let a = 0; a < lenE - 1e-6; a += 0.5) { TAG = `${pl.chunk}:${Math.round(a / 0.5)}:${kt}`; beam(g, P(a / lenE, 1).add(v3(0, 0.05, 0)), P(Math.min(1, (a + 0.52) / lenE), 1).add(v3(0, 0.05, 0)), 0.22, 0.12, mR); } TAG = KIT ? (pl.ver ? 'vatt' : 'attic') : 'base'; }
        else beam(g, P(0, 1).add(v3(0, 0.05, 0)), P(1, 1).add(v3(0, 0.05, 0)), 0.22, 0.12, M(0x7e3a26));
      }
      for (const k of gone) { const [ga, gb] = k.split('|').map(Number); if (gb === 0 || gb === 1) for (let a = ga * 0.5; a < ga * 0.5 + 0.5; a += 0.25) eaveGone[pi].add(Math.floor(a / 0.25)); const cen = F.W(ga * 0.5 + 0.25, gb * 0.5 + 0.25, 0); for (let q = 0; q < 2; q++) roofInst.push({ debris: true, x: cen.x + (r() - 0.5) * 1.2, z: cen.z + (pl.front ? 1.2 + r() * 1.5 : 0), y: 0.05 }); }
      // ไม้ปิดปลายจันทัน (เชิงชาย) + ไม้ปั้นลมด้านจั่ว
      const keep = (a) => !eaveGone[pi].has(Math.floor(a / 0.25)) && !(pl.ver && F.W(a, 0, 0).z < d / 2 + OV + 0.04);
      const inVer = (a) => VR && !VR.collapsed && pl.front && Math.abs(F.W(a, 0, 0).x - VR.xc) < VR.VW / 2 + VR.vov + 0.05;
      const runsOf = (ok) => { const out = []; let s0 = null; for (let a = 0; a < lenE; a += 0.25) { const o = ok(a + 0.125); if (o && s0 === null) s0 = a; if (!o && s0 !== null) { out.push([s0, a]); s0 = null; } } if (s0 !== null) out.push([s0, lenE]); return out; };
      TAG = grp === 'v' ? 'vatt' : 'base';
      for (const [a0, a1] of runsOf((a) => keep(a) && !inVer(a))) {
        if (grp === 'g') for (let a = a0; a < a1 - 1e-6; a += 0.25) { TAG = `g:${pi}:${Math.round(a / 0.25)}`; beam(g, F.W(a, 0, -0.04).add(v3(0, -0.08, 0)), F.W(Math.min(a1, a + 0.27), 0, -0.04).add(v3(0, -0.08, 0)), 0.03, 0.18, mFascia); }
        else beam(g, F.W(a0, 0, -0.04).add(v3(0, -0.08, 0)), F.W(a1, 0, -0.04).add(v3(0, -0.08, 0)), 0.03, 0.18, mFascia);
      }
      TAG = grp === 'v' ? 'vatt' : grp === 'g' ? 'gv' : 'base';
      if (pl.ver) { const sinP = Math.sin((T.pitch * Math.PI) / 180), az = Math.abs(F.W(0, 0, 0).z - d / 2) / Math.abs(F.e.z); beam(g, F.W(az, 0, 0.05), F.W(az, Math.min(F.tMax(az), (top - 0.15 - VR.vEY) / sinP), 0.03), 0.04, 0.02, mMetal); }
      for (const vs of pl.verge || []) { const a = vs * lenE; beam(g, F.W(a, -0.02, -0.06), F.W(a, F.tMax(Math.min(lenE - 0.01, Math.max(0.01, a))), -0.06), 0.035, 0.2, mFascia); }
      // รางน้ำครึ่งวงกลม 125 มม. เหล็กชุบสังกะสี ขอแขวนทุก 0.9 ม. (ไม่มีรางตรงที่ชายคาพัง; ปลายที่ขาดห้อยลง)
      const out = F.s.clone().setY(0).normalize().negate();
      const gc = (a) => F.W(a, 0, 0).addScaledVector(out, 0.08).add(v3(0, -0.13, 0));
      const gk = (a) => keep(a) && !inVer(a);
      const gT = (a) => (grp === 'v' ? `vgut:${pi}:${Math.floor(a / 0.25)}` : grp === 'g' ? `g:${pi}:${Math.floor(a / 0.25)}` : 'base');
      for (const [a0, a1] of runsOf(gk)) {
        if (grp !== 'base') for (let a = a0; a < a1 - 1e-6; a += 0.25) { TAG = gT(a + 0.01); gutter(gc(a), gc(Math.min(a1, a + 0.27))); }
        else { TAG = 'base'; gutter(gc(a0), gc(a1)); }
        for (let a = a0 + 0.3; a < a1; a += 0.9) { TAG = gT(a); beam(g, gc(a).add(v3(0, -0.06, 0)), F.W(a, 0, -0.05).add(v3(0, -0.12, 0)), 0.025, 0.006, mMetal); }
        for (const [ae, dir] of [[a0, -1], [a1, 1]]) if (ae > 0.01 && ae < lenE - 0.01 && eaveGone[pi].has(Math.floor((ae + dir * 0.125) / 0.25))) gutter(gc(ae), gc(ae).addScaledVector(F.e, dir * 0.45).add(v3(0, -0.5, 0)));
      }
      // ท่อน้ำทิ้ง ~90 มม.: คอห่าน → ตามผนัง → ปลายเฉียงออก
      if (pl.pipe) {
        let a, wx, wz, wall;
        if (pl.pipe === 'zR') { a = lenE - OV - 0.3; wx = w / 2 - 0.3; wz = d / 2 + 0.07; wall = faces.z; }
        else if (pl.pipe === 'mzL') { a = lenE - OV - 0.3; wx = -w / 2 + 0.3; wz = -d / 2 - 0.07; wall = faces.mz; }
        else if (pl.pipe === 'vL') { a = VR.vov + 0.25; wx = VR.xL - 0.07; wz = VR.zF - 0.25; }
        else { a = lenE - VR.vov - 0.25; wx = VR.xR + 0.07; wz = VR.zF - 0.25; }
        if (gk(a)) {
          let yb = 0.3;
          if (wall) { const ci = Math.max(0, Math.min(wall.nc - 1, Math.floor((wx + w / 2) / (w / wall.nc)))); let j = NR - 1; while (j >= 0 && wall.cell[ci][j]) j--; if (j >= 0) yb = P0 + (j + 1) * RH; }
          const p1 = gc(a).add(v3(0, -0.05, 0)), p2 = p1.clone().add(v3(0, -0.12, 0)), dh = Math.hypot(p2.x - wx, p2.z - wz), p3 = v3(wx, p2.y - dh * 0.9, wz), p4 = v3(wx, Math.min(yb, p3.y - 0.1), wz);
          const pts = [p1, p2, p3, p4]; if (yb <= 0.31) pts.push(v3(wx, 0.12, wz).addScaledVector(out, 0.25));
          const pre = KIT && pl.pipe !== 'mzL' ? (pl.ver ? 'vp:' : 'p:') + pl.pipe : null;
          if (pre) { // แบ่งท่อเป็นท่อน: คอห่าน / ท่อนตั้งละ 0.5 ม. / ปลายท่อ
            TAG = pre + ':top'; pipe([p1, p2, p3], 0.045);
            const ys = []; for (let y = p3.y; y > p4.y + 1e-3; y -= 0.5) ys.push(y); ys.push(p4.y);
            for (let k = 0; k + 1 < ys.length; k++) { TAG = `${pre}:v${k}`; pipe([v3(wx, ys[k] + (k ? 0.02 : 0), wz), v3(wx, ys[k + 1] - 0.02, wz)], 0.045); }
            if (pts.length > 4) { TAG = pre + ':shoe'; pipe([p4, pts[4]], 0.045); }
            for (let y = p4.y + 0.4; y < p3.y - 0.2; y += 1.2) { TAG = `${pre}:v${Math.floor((p3.y - y) / 0.5)}`; add(g, new THREE.TorusGeometry(0.05, 0.008, 4, 12), mMetal, wx, y, wz, Math.PI / 2); }
          } else {
          TAG = 'base';
          pipe(pts, 0.045);
          for (let y = p4.y + 0.4; y < p3.y - 0.2; y += 1.2) add(g, new THREE.TorusGeometry(0.05, 0.008, 4, 12), mMetal, wx, y, wz, Math.PI / 2);
          }
          if (yb > 0.31) { pipe([v3(wx, 0.05, wz).addScaledVector(out, 0.3), v3(wx + 1.1, 0.05, wz).addScaledVector(out, 0.7)], 0.045); }
        }
      }
    });
    TAG = 'base';
    function gutter(p, q) {
      const R = 0.0625, sh = new THREE.Shape(); sh.absarc(0, 0, R, Math.PI, 2 * Math.PI, false); sh.absarc(0, 0, R - 0.006, 2 * Math.PI, Math.PI, true);
      const L = p.distanceTo(q); if (L < 0.05) return;
      const m = own(g, new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 8 }), mMetal)); m.position.copy(p); m.lookAt(q);
      const bead = add(g, new THREE.CylinderGeometry(0.009, 0.009, L, 6), mMetal); bead.position.copy(p).add(q).multiplyScalar(0.5); bead.quaternion.setFromUnitVectors(v3(0, 1, 0), q.clone().sub(p).normalize()); bead.translateX(0); 
    }
    function pipe(pts, rad) {
      for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = a.distanceTo(b); if (L < 0.01) continue; const m = add(g, new THREE.CylinderGeometry(rad, rad, L, 10), mMetal); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize()); }
      for (let i = 1; i + 1 < pts.length; i++) add(g, new THREE.SphereGeometry(rad * 1.08, 10, 8), mMetal, pts[i].x, pts[i].y, pts[i].z);
    }
    // สันหลังคาและตะเข้สัน: ครอบสันซีเมนต์ใยหินเป็นท่อนๆ ทับกัน (หลังคาแผ่นลอน)
    if (T.mat !== 'tile') {
      const lines = [], seen = new Set(), keyOf = (p) => [p.x, p.y, p.z].map((x) => x.toFixed(2)).join(',');
      const addLine = (a, b) => { if (a.distanceTo(b) < 0.05) return; const k = [keyOf(a), keyOf(b)].sort().join('|'); if (!seen.has(k)) { seen.add(k); lines.push([a, b]); } };
      for (const pl of planes) { addLine(pl.R[0], pl.R[1]); if (pl.hip) { addLine(pl.E[0], pl.R[0]); addLine(pl.E[1], pl.R[1]); } }
      const mCap = M(new THREE.Color(T.roofCol).multiplyScalar(0.92).getHex(), { side: THREE.DoubleSide });
      const frontF = frame(planes[0]);
      const capTag = (p) => { if (!KIT) return 'base'; for (const pl of planes) { if (!pl.chunk) continue; const F = frame(pl), k = p.clone().sub(pl.E[0]), a = k.dot(F.e), b = k.dot(F.s); if (F.inside(a, b, 0.06)) return `${pl.chunk}:${Math.max(0, Math.floor(a / 0.5))}:${Math.max(0, Math.floor(Math.min(b, F.lenS - 0.01) / 0.5))}`; } return 'attic'; };
      for (const [a, b] of lines) {
        const L = a.distanceTo(b), n = Math.max(1, Math.round(L / 0.62)), ang = (T.pitch * Math.PI) / 180;
        for (let k = 0; k < n; k++) {
          const p = a.clone().lerp(b, (k + 0.5) / n), loc = p.clone().sub(planes[0].E[0]);
          if (isGone(planes[0], frontF, loc.dot(frontF.e), loc.dot(frontF.s), 0) && p.z > 0.05) continue;
          TAG = capTag(p);
          const gr = new THREE.Group(); gr.position.copy(p).add(v3(0, 0.045 + 0.006 * (k % 2), 0)); g.add(gr); gr.lookAt(b.clone().add(v3(0, 0.045, 0)));
          for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.012, L / n + 0.08), mCap); m.position.set(sd * 0.085, -0.03, 0); m.rotation.z = -sd * ang; own(gr, m); }
          const top = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, L / n + 0.08, 8, 1, false, 0, Math.PI), mCap); top.rotation.x = Math.PI / 2; top.rotation.y = Math.PI / 2; top.position.y = -0.008; own(gr, top);
        }
      }
    }
    TAG = 'base';
    // เพดาน (เห็นผ่านรูหลังคาใหญ่) — โหมด kit แบ่งเป็นแผ่นละ ~1 ม. พังได้ทีละแผ่น
    if (KIT) { const cw = w - 0.1, cd = d - 0.1, nx = Math.ceil(cw), nz = Math.ceil(cd), mC = M(0x8a7a62); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { TAG = `c:${i}:${j}`; add(g, new THREE.BoxGeometry(cw / nx + 0.04, 0.06, cd / nz + 0.04), mC, -cw / 2 + (i + 0.5) * cw / nx, top + 0.03, -cd / 2 + (j + 0.5) * cd / nz); } }
    else add(g, new THREE.BoxGeometry(w - 0.1, 0.06, d - 0.1), M(0x8a7a62), 0, top + 0.03, 0).visible = roofHits.length > 0;
    // ปล่องไฟ
    TAG = KIT ? 'attic' : 'base';
    add(g, RB(0.55, 1.6, 0.55, 0.02), M(0xa06a50), w * 0.18, rY - 0.2, -0.6); add(g, RB(0.7, 0.1, 0.7, 0.02), M(0x8a5a44), w * 0.18, rY + 0.62, -0.6);
    // เศษซาก: อิฐ/ปูนใต้รู ทั้งนอกและในบ้าน + กระเบื้องหล่น
    TAG = opt.vcol ? 'vcol' : 'base';
    const deb = [];
    for (const f of [faces.z, faces.x]) for (let i = 0; i < f.nc; i++) for (let n = 0; n < Math.min(12, f.lost[i]); n++) { const out = (r() < 0.65 ? 1 : -1) * (0.2 + r() * 1.3), b = f.origin((i + r()) * f.len / f.nc, 0); deb.push({ x: b.x + f.nrm[0] * out, z: b.z + f.nrm[2] * out, y: 0.04 + r() * 0.12 * (1 - Math.abs(out) / 1.5), col: r() < 0.55 ? T.plaster : 0x9c5c42 }); }
    for (const e of roofInst) if (e.debris) deb.push({ x: e.x, z: e.z, y: 0.03, col: T.roofCol, flat: T.mat === 'tile' ? 1 : 2, s: T.mat === 'tile' ? 0 : 0.18 + r() * 0.12 });
    deb.push(...extraDeb);
    for (const e of deb) { const s = e.s || (e.flat ? 0.25 : 0.08 + r() * 0.16); const geo = new THREE.DodecahedronGeometry(s, 0); geo.scale(1, e.flat === 2 ? 0.05 : e.flat ? 0.15 : 0.6, e.flat === 2 ? 0.7 : 1); add(g, geo, M(e.col), e.x, e.y, e.z, r(), r(), r()); }
    TAG = 'base';
    g.userData = { w, d, top, rY };
    if (KIT) g.userData.kit = {
      type, seed, w, d, t, P0, H, RH, NR, top, OV, eY, rY, tanP, cs: CS,
      faces: Object.fromEntries(['z', 'x'].map((k) => [k, { nc: faces[k].nc, len: faces[k].len, open: faces[k].open.map((o) => ({ u: o.u, hw: o.hw, y0: o.y0, y1: o.y1, door: o.door ? 1 : 0 })) }])),
      ver: VR ? { xc: VR.xc, xL: VR.xL, xR: VR.xR, zW: VR.zW, zF: VR.zF, VT: VR.VT, VW: VR.VW, parts: VR.vparts } : null,
    };
    return g;
  }
  function hitPoint(type, h) {
    const T = TYPES[type], w = T.w, d = T.d, t = 0.38, OV = 0.6, top = 0.45 + 2.8, tn = Math.tan((T.pitch * Math.PI) / 180), eY = top - OV * tn, rY = eY + (d / 2 + OV) * tn;
    if (h.face === 'z') { const x = -w / 2 + h.u; return [x, h.y, Math.abs(x - verX(T)) < VER.W / 2 ? d / 2 + VER.D : d / 2]; }
    if (h.face === 'x') return [w / 2, h.y, -d / 2 + t + h.u];
    const lenE = w + 2 * OV, u = (h.u + OV) / lenE, ex = -w / 2 - OV + u * lenE, hx = T.roof === 'gable' ? ex : -(w - d) / 2 + u * (w - d);
    return [ex + (hx - ex) * h.v, eY + (rY - eY) * h.v, (d / 2 + OV) * (1 - h.v)];
  }
  // รั้วไม้ระแนง (штакетник): สูง ~1.4 ม. ระแนงกว้าง 10 ซม. ~6.5 แผ่น/ม. ปลายแหลม, คานรับ 2 เส้น, เสาทุก ~2.5 ม. (ยังไม่ยืนยัน)
  // วางตามแกน x จาก -len/2 ถึง len/2 ด้านระแนงหันไป +z; kind: 'ok' | 'gate' (ประตูเล็กกว้าง 1 ม. ที่ gateAt) | 'broken'
  function fence(o) {
    o = o || {}; const len = o.len || 5, kind = o.kind || 'ok', seed = o.seed || 7, r = rng(seed), g = new THREE.Group(), gx = o.gateAt || 0;
    const paint = new THREE.Color(o.paint || 0x7c9370), mPost = M(0x6e5e4c), mRail = M(0x7d6a54), mIron = M(0x2e2c2a, { metalness: 0.4 });
    const sh = new THREE.Shape([new THREE.Vector2(-0.05, 0), new THREE.Vector2(0.05, 0), new THREE.Vector2(0.05, 1.3), new THREE.Vector2(0, 1.36), new THREE.Vector2(-0.05, 1.3)]);
    const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: false }); pg.translate(0, 0, -0.011);
    const picket = (x, z, mat, rz, rx) => { const m = add(g, pg, mat, x, 0.07, z, rx || 0, 0, rz || 0); return m; };
    const pmat = (k) => { const bare = hash(k, 3, seed) < 0.14, m = M(bare ? 0x8e877b : paint.getHex()); m.color.multiplyScalar(0.84 + 0.22 * hash(k, 9, seed)); return m; };
    const gate = kind === 'gate', brk = kind === 'broken', bc = -len * 0.18;
    const nP = Math.max(1, Math.round(len / 2.5)), posts = []; for (let k = 0; k <= nP; k++) posts.push(-len / 2 + (k * len) / nP);
    if (gate) posts.push(gx - 0.56, gx + 0.56);
    for (const x of posts) { const lean = brk && Math.abs(x - bc) < 1.3 ? 0.2 : 0; const m = add(g, RB(0.1, 1.55, 0.1, 0.01), mPost, x, 0.775, -0.075, lean * 0.3, 0, lean); if (lean) m.position.x += 0.12; }
    const segs = gate ? [[-len / 2, gx - 0.56], [gx + 0.56, len / 2]] : [[-len / 2, len / 2]];
    for (const [a, b] of segs) for (const y of [0.3, 1.12]) {
      if (brk && y > 1 && a < bc && b > bc) { // คานบนหัก ครึ่งหนึ่งห้อยลง
        beam(g, new THREE.Vector3(a, y, -0.035), new THREE.Vector3(bc - 0.05, y, -0.035), 0.04, 0.08, mRail);
        beam(g, new THREE.Vector3(bc + 1.1, y, -0.035), new THREE.Vector3(b, y, -0.035), 0.04, 0.08, mRail);
        beam(g, new THREE.Vector3(bc + 1.1, y, -0.035), new THREE.Vector3(bc + 0.2, 0.55, 0.02), 0.04, 0.08, mRail);
        continue;
      }
      beam(g, new THREE.Vector3(a, y, -0.035), new THREE.Vector3(b, y, -0.035), 0.04, 0.08, mRail);
    }
    let k = 0;
    for (const [a, b] of segs) for (let x = a + 0.09; x < b - 0.05; x += 0.155, k++) {
      const mat = pmat(k), tilt = (hash(k, 1, seed) - 0.5) * 0.03;
      if (brk && Math.abs(x - bc - 0.3) < 0.85) {
        const q = hash(k, 7, seed);
        if (q < 0.4) { const m = picket(x + (r() - 0.5) * 0.4, 0.25 + r() * 0.8, mat, (r() - 0.5) * 1.2, -Math.PI / 2); m.position.y = 0.02; continue; }
        if (q < 0.72) { picket(x, 0.03, mat, (q < 0.56 ? 1 : -1) * (0.25 + r() * 0.45), 0.05); continue; }
      }
      picket(x, 0, mat, tilt);
    }
    if (gate) { // บานประตู: ระแนงบนโครง Z + บานพับ + กลอน
      for (let x = gx - 0.46; x < gx + 0.5; x += 0.155, k++) picket(x, 0, pmat(k));
      for (const y of [0.3, 1.12]) beam(g, new THREE.Vector3(gx - 0.5, y, -0.035), new THREE.Vector3(gx + 0.5, y, -0.035), 0.04, 0.08, mRail);
      beam(g, new THREE.Vector3(gx - 0.46, 0.32, -0.035), new THREE.Vector3(gx + 0.46, 1.1, -0.035), 0.035, 0.08, mRail);
      for (const y of [0.32, 1.1]) add(g, new THREE.BoxGeometry(0.14, 0.03, 0.01), mIron, gx - 0.46, y, 0.016);
      add(g, new THREE.BoxGeometry(0.1, 0.025, 0.02), mIron, gx + 0.46, 0.8, 0.02);
    }
    g.userData = { len };
    return g;
  }
  return { build, TYPES, hitPoint, fence };
})();
