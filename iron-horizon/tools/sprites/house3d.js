// บ้านชนบท 3 มิติตามโครงสร้างจริง + พังตรงจุดที่โดน (ดู docs/realism.md)
// แกน three: y ขึ้น, บ้านกลางที่จุดกำเนิด, ด้านที่กล้องเห็น = +z (ด้านหน้า-ซ้ายบนจอ) และ +x (ด้านหน้า-ขวา)
window.HOUSE3D = (() => {
  const { THREE } = window.T;
  const RB = (w, h, d, r) => new (window.T.RoundedBoxGeometry)(w, h, d, 1, r);
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.92, metalness: 0 }, o || {}));
  const add = (g, geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // คานระหว่างสองจุด
  function beam(g, a, b, w, h, mat) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const m = add(g, new THREE.BoxGeometry(w, h, L), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); return m; }
  // แผ่นสี่เหลี่ยมบาง (หลังคา) จาก 4 มุม
  function quad(g, p, mat, thick) {
    const n = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[3], p[0])).normalize().multiplyScalar(thick || 0.03);
    const v = [...p, ...p.map((q) => q.clone().sub(n))], f = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]];
    const pos = []; for (const t of f) for (const i of t) pos.push(v[i].x, v[i].y, v[i].z);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  }
  const TYPES = {
    tile: { w: 8.5, d: 5.4, roof: 'gable', pitch: 35, plaster: 0xd6cab0, roofCol: 0x9a4a32, trim: 0xece8de, plinth: 0x77716a },
    asb: { w: 9.0, d: 6.0, roof: 'hip', pitch: 28, plaster: 0xc8b89a, roofCol: 0x8e8d86, trim: 0xe4e0d4, plinth: 0x6d6a66 },
  };
  // hits: [{face:'z'|'x'|'roof', u: ระยะตามผนังจากมุมซ้าย (ม.), y: ความสูงจากพื้น (ม.) หรือ v (0-1 ตามแนวลาดหลังคา), r: รัศมี (ม.)}]
  function build(type, seed, hits) {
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
    // ปูนฉาบหุ้มมุมบ้าน (ปลายผนังด้านยาวที่โผล่ออกด้านข้าง)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const fz = sz > 0 ? faces.z : faces.mz, edge = sx > 0 ? fz.nc - 1 : 0; for (let j = 0; j < NR; j++) if (fz.cell[edge][j]) add(g, new THREE.BoxGeometry(0.036, RH + 0.004, t + 0.004), M(T.plaster), sx * (w / 2 + 0.002), P0 + (j + 0.5) * RH, sz * (d / 2 - t / 2)); }
    // หน้าต่าง/ประตู: วงกบ ขอบล่าง กระจก บานประตู (เฉพาะที่ยังไม่พัง)
    for (const f of Object.values(faces)) for (const o of f.open) {
      const c = f.origin(o.u, P0 + (o.y0 + o.y1) / 2), hw = o.hw, hh = (o.y1 - o.y0) / 2, nx = f.nrm[0], nz = f.nrm[2], ax = f.along === 'x';
      const outer = new THREE.Vector3(c.x + nx * (t / 2 - 0.08), c.y, c.z + nz * (t / 2 - 0.08));
      if (o.broken) { // กรอบหักห้อยอยู่บางส่วน + เศษกระจก
        add(g, RB(ax ? 0.08 : 0.06, hh * 1.2, ax ? 0.06 : 0.08, 0.01), mTrim, outer.x + (ax ? -hw + 0.04 : 0), outer.y - hh * 0.3, outer.z + (ax ? 0 : -hw + 0.04), 0, 0, ax ? 0.25 : 0);
        continue;
      }
      const fw = 0.07;
      for (const s of [-1, 1]) add(g, RB(ax ? fw : 0.12, hh * 2 + fw, ax ? 0.12 : fw, 0.01), mTrim, outer.x + (ax ? s * hw : 0), outer.y, outer.z + (ax ? 0 : s * hw));
      add(g, RB(ax ? hw * 2 + fw : 0.12, fw, ax ? 0.12 : hw * 2 + fw, 0.01), mTrim, outer.x, outer.y + hh, outer.z);
      if (o.door) { add(g, RB(ax ? hw * 2 - 0.05 : 0.06, hh * 2 - 0.04, ax ? 0.06 : hw * 2 - 0.05, 0.01), mWood, outer.x - nx * 0.03, outer.y - 0.01, outer.z - nz * 0.03); add(g, new THREE.SphereGeometry(0.035, 8, 6), M(0xc9a050, { metalness: 0.6 }), outer.x + (ax ? hw * 0.6 : 0) + nx * 0.02, outer.y, outer.z + (ax ? 0 : hw * 0.6) + nz * 0.02); add(g, RB(ax ? hw * 2 + 0.4 : 0.5, 0.15, ax ? 0.5 : hw * 2 + 0.4, 0.02), mPlinth, c.x + nx * (t / 2 + 0.25), P0 - 0.08, c.z + nz * (t / 2 + 0.25)); continue; }
      add(g, RB(ax ? hw * 2 + fw : 0.12, fw, ax ? 0.12 : hw * 2 + fw, 0.01), mTrim, outer.x, outer.y - hh, outer.z);
      add(g, RB(ax ? hw * 2 - 0.02 : 0.02, hh * 2 - 0.04, ax ? 0.02 : hw * 2 - 0.02, 0.003), mGlass, outer.x - nx * 0.03, outer.y, outer.z - nz * 0.03);
      add(g, RB(ax ? 0.05 : 0.05, hh * 2, ax ? 0.05 : 0.05, 0.005), mTrim, outer.x, outer.y, outer.z); // เสากลาง
      add(g, RB(ax ? hw * 2 : 0.05, 0.05, ax ? 0.05 : hw * 2, 0.005), mTrim, outer.x, outer.y + hh * 0.3, outer.z);
      add(g, RB(ax ? hw * 2 + 0.2 : 0.22, 0.05, ax ? 0.22 : hw * 2 + 0.2, 0.01), M(0x9a968e), c.x + nx * (t / 2 + 0.04), P0 + o.y0 - 0.03, c.z + nz * (t / 2 + 0.04)); // ขอบล่างหน้าต่าง
    }
    // ฐานยกพื้น (หินฉาบ) + พื้นไม้ภายใน + ผนังกั้นห้อง + เฟอร์นิเจอร์
    for (const [sx, sz, lx, lz] of [[0, d / 2, w + 0.1, 0.42], [0, -d / 2, w + 0.1, 0.42], [w / 2, 0, 0.42, d + 0.1], [-w / 2, 0, 0.42, d + 0.1]]) add(g, RB(lx, P0, lz, 0.03), mPlinth, sx - Math.sign(sx) * 0.16, P0 / 2, sz - Math.sign(sz) * 0.16);
    add(g, new THREE.BoxGeometry(w - 0.5, 0.06, d - 0.5), mFloor, 0, P0 - 0.03, 0);
    for (let x = -w / 2 + 0.4; x < w / 2 - 0.3; x += 0.18) add(g, new THREE.BoxGeometry(0.008, 0.005, d - 0.6), mWood2, x, P0 + 0.003, 0);
    add(g, new THREE.BoxGeometry(0.15, H, d - 2 * t), mIn, w * 0.12, P0 + H / 2, 0);
    add(g, RB(1.4, 0.06, 0.8, 0.01), mWood, -w * 0.25, P0 + 0.76, 0.6); for (const [a, b] of [[-0.65, -0.35], [0.65, -0.35], [-0.65, 0.35], [0.65, 0.35]]) add(g, new THREE.BoxGeometry(0.05, 0.74, 0.05), mWood2, -w * 0.25 + a, P0 + 0.37, 0.6 + b);
    add(g, RB(0.9, 1.0, 0.7, 0.05), M(0xe2ddd2), -w / 2 + t + 0.5, P0 + 0.5, -d / 2 + t + 0.4); // เตา
    add(g, RB(1.9, 0.45, 0.9, 0.06), M(0x6a5a4a), w * 0.32, P0 + 0.25, -d / 2 + t + 0.5); // เตียง
    add(g, RB(1.0, 1.8, 0.5, 0.03), mWood2, w / 2 - t - 0.35, P0 + 0.9, 0.9); // ตู้
    // ---- หลังคา: ระนาบลาด แบ่งเป็นแผ่น (กระเบื้อง 0.42 x 0.35 / แผ่นลอน 1.0 x 1.2) + จันทันใต้แผ่น ----
    const rise = (d / 2 + OV) * Math.tan((T.pitch * Math.PI) / 180), eY = top - OV * Math.tan((T.pitch * Math.PI) / 180), rY = eY + rise;
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const planes = [];
    if (T.roof === 'gable') {
      planes.push({ E: [v3(-w / 2 - OV, eY, d / 2 + OV), v3(w / 2 + OV, eY, d / 2 + OV)], R: [v3(-w / 2 - OV, rY, 0), v3(w / 2 + OV, rY, 0)], front: true });
      planes.push({ E: [v3(w / 2 + OV, eY, -d / 2 - OV), v3(-w / 2 - OV, eY, -d / 2 - OV)], R: [v3(w / 2 + OV, rY, 0), v3(-w / 2 - OV, rY, 0)] });
      // หน้าจั่วทึบ (ฉาบปูน)
      for (const s of [-1, 1]) { const sh = new THREE.Shape([new THREE.Vector2(-d / 2, top), new THREE.Vector2(d / 2, top), new THREE.Vector2(0, rY - 0.15)]); const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); geo.rotateY(Math.PI / 2); geo.translate(s * w / 2 - (s > 0 ? t : 0), 0, 0); const m = new THREE.Mesh(geo, M(T.plaster)); m.castShadow = m.receiveShadow = true; g.add(m); }
    } else {
      const hx = (w - d) / 2;
      planes.push({ E: [v3(-w / 2 - OV, eY, d / 2 + OV), v3(w / 2 + OV, eY, d / 2 + OV)], R: [v3(-hx, rY, 0), v3(hx, rY, 0)], front: true });
      planes.push({ E: [v3(w / 2 + OV, eY, -d / 2 - OV), v3(-w / 2 - OV, eY, -d / 2 - OV)], R: [v3(hx, rY, 0), v3(-hx, rY, 0)] });
      planes.push({ E: [v3(w / 2 + OV, eY, d / 2 + OV), v3(w / 2 + OV, eY, -d / 2 - OV)], R: [v3(hx, rY, 0), v3(hx, rY, 0)], side: true });
      planes.push({ E: [v3(-w / 2 - OV, eY, -d / 2 - OV), v3(-w / 2 - OV, eY, d / 2 + OV)], R: [v3(-hx, rY, 0), v3(-hx, rY, 0)] });
    }
    const tile = T.roof === 'gable', PU = tile ? 0.42 : 1.0, PV = tile ? 0.35 : 1.2;
    const roofInst = [];
    planes.forEach((pl, pi) => {
      const P = (u, v) => { const e = pl.E[0].clone().lerp(pl.E[1], u), rr = pl.R[0].clone().lerp(pl.R[1], u); return e.lerp(rr, v); };
      const lenE = pl.E[0].distanceTo(pl.E[1]), lenS = P(0.5, 0).distanceTo(P(0.5, 1)), nu = Math.max(1, Math.round(lenE / PU)), nv = Math.max(1, Math.round(lenS / PV));
      // จันทัน + แป
      for (let k = 0; k <= Math.round(lenE / 0.6); k++) { const u = k / Math.round(lenE / 0.6); beam(g, P(u, 0).add(v3(0, -0.08, 0)), P(u, 1).add(v3(0, -0.08, 0)), 0.06, 0.14, mRafter); }
      for (let k = 1; k < 4; k++) beam(g, P(0, k / 4).add(v3(0, -0.02, 0)), P(1, k / 4).add(v3(0, -0.02, 0)), 0.05, 0.05, mRafter);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv, cen = P((u0 + u1) / 2, (v0 + v1) / 2);
        // ตรวจโดนยิง (ด้านหน้า: พิกัด u ตามแนวชายคา และ v ตามแนวลาด)
        let gone = false;
        for (const h of roofHits) if (pl.front && Math.hypot((u0 + u1) / 2 * lenE - OV - h.u, ((v0 + v1) / 2 - h.v) * lenS) < h.r * (0.75 + 0.5 * hash(i, j, seed + pi))) gone = true;
        // ชายคาร่วงเมื่อผนังหน้าด้านล่างถล่มถึงแถวบน
        if (pl.front && j < 3) { const ux = -w / 2 - OV + (u0 + u1) / 2 * lenE + w / 2, ci = Math.max(0, Math.min(faces.z.nc - 1, Math.floor(ux / (w / faces.z.nc)))); if (!faces.z.cell[ci][NR - 1] && !faces.z.isOpen(ci, NR - 1)) gone = true; }
        if (gone) { for (let k = 0; k < 2; k++) roofInst.push({ debris: true, x: cen.x + (r() - 0.5) * 1.2, z: cen.z + (pl.front ? 1.2 + r() * 1.5 : 0), y: 0.05 }); continue; }
        const lift = tile ? 0.035 : 0.0;
        const q = [P(u0, v0).add(v3(0, lift, 0)), P(u1, v0).add(v3(0, lift, 0)), P(u1, v1), P(u0, v1)];
        const m = quad(g, q, mRoof.clone(), tile ? 0.025 : 0.012); m.material.color.setHex(T.roofCol).multiplyScalar(0.86 + 0.22 * hash(i, j, seed + pi * 7));
        if (!tile) { const rib = m.material.clone(); rib.color.multiplyScalar(1.12); for (let k = 1; k < 6; k++) { const uu = u0 + (u1 - u0) * k / 6; beam(g, P(uu, v0).add(v3(0, 0.02, 0)), P(uu, v1).add(v3(0, 0.02, 0)), 0.06, 0.035, rib); } }
      }
      if (tile) beam(g, P(0, 1).add(v3(0, 0.05, 0)), P(1, 1).add(v3(0, 0.05, 0)), 0.22, 0.12, M(0x7e3a26));
    });
    // เพดาน (เห็นผ่านรูหลังคาใหญ่)
    add(g, new THREE.BoxGeometry(w - 0.1, 0.06, d - 0.1), M(0x8a7a62), 0, top + 0.03, 0).visible = roofHits.length > 0;
    // ปล่องไฟ
    add(g, RB(0.55, 1.6, 0.55, 0.02), M(0xa06a50), w * 0.18, rY - 0.2, -0.6); add(g, RB(0.7, 0.1, 0.7, 0.02), M(0x8a5a44), w * 0.18, rY + 0.62, -0.6);
    // เศษซาก: อิฐ/ปูนใต้รู ทั้งนอกและในบ้าน + กระเบื้องหล่น
    const deb = [];
    for (const f of [faces.z, faces.x]) for (let i = 0; i < f.nc; i++) for (let n = 0; n < Math.min(12, f.lost[i]); n++) { const out = (r() < 0.65 ? 1 : -1) * (0.2 + r() * 1.3), b = f.origin((i + r()) * f.len / f.nc, 0); deb.push({ x: b.x + f.nrm[0] * out, z: b.z + f.nrm[2] * out, y: 0.04 + r() * 0.12 * (1 - Math.abs(out) / 1.5), col: r() < 0.55 ? T.plaster : 0x9c5c42 }); }
    for (const e of roofInst) if (e.debris) deb.push({ x: e.x, z: e.z, y: 0.03, col: T.roofCol, flat: 1 });
    for (const e of deb) { const s = e.flat ? 0.25 : 0.08 + r() * 0.16; const geo = new THREE.DodecahedronGeometry(s, 0); geo.scale(1, e.flat ? 0.15 : 0.6, 1); add(g, geo, M(e.col), e.x, e.y, e.z, r(), r(), r()); }
    g.userData = { w, d, top, rY };
    return g;
  }
  function hitPoint(type, h) {
    const T = TYPES[type], w = T.w, d = T.d, t = 0.38, OV = 0.6, top = 0.45 + 2.8, tn = Math.tan((T.pitch * Math.PI) / 180), eY = top - OV * tn, rY = eY + (d / 2 + OV) * tn;
    if (h.face === 'z') return [-w / 2 + h.u, h.y, d / 2];
    if (h.face === 'x') return [w / 2, h.y, -d / 2 + t + h.u];
    const lenE = w + 2 * OV, u = (h.u + OV) / lenE, ex = -w / 2 - OV + u * lenE, hx = T.roof === 'gable' ? ex : -(w - d) / 2 + u * (w - d);
    return [ex + (hx - ex) * h.v, eY + (rY - eY) * h.v, (d / 2 + OV) * (1 - h.v)];
  }
  return { build, TYPES, hitPoint };
})();
