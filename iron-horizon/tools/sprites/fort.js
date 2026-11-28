// ป้อมสนาม 3 มิติตามของจริง (ดู docs/realism.md) — แกน three: y ขึ้น, ศัตรูอยู่ทาง -z
window.FORT = (() => {
  const { THREE } = window.T;
  const RB = (w, h, d, r) => new (window.T.RoundedBoxGeometry)(w, h, d, 2, r);
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.95, metalness: 0 }, o || {}));
  const add = (g, geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const jitter = (geo, r, amt) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + (r() - 0.5) * amt, p.getY(i) + (r() - 0.5) * amt, p.getZ(i) + (r() - 0.5) * amt); } geo.computeVertexNormals(); return geo; };

  // ---- กระสอบทราย: ถุงบรรจุแล้ว ~0.50 x 0.30 x 0.13 ม. ทรงหมอน ----
  const BAGCOL = [0xa8946a, 0x9c8a62, 0xb09c72, 0x948258];
  function bag(g, x, y, z, ry, r) {
    const geo = jitter(RB(0.5, 0.13, 0.3, 0.055), r, 0.012); geo.scale(1 + (r() - 0.5) * 0.08, 1 + (r() - 0.5) * 0.15, 1 + (r() - 0.5) * 0.06);
    const m = add(g, geo, M(BAGCOL[(r() * 4) | 0]), x, y, z, (r() - 0.5) * 0.06, ry + (r() - 0.5) * 0.08, (r() - 0.5) * 0.06);
    add(m, new THREE.SphereGeometry(0.045, 8, 6), M(0x8c7a52), 0.27, 0, 0); // ปากถุงที่มัดไว้
    return m;
  }
  // กำแพงกระสอบทรายยาว L ตามแกน x: แถววางยาว (stretcher) สลับวางขวาง (header) รอยต่อเหลื่อม แถวบนสุดวางขวาง
  function bagWall(g, x0, z, L, courses, seed) {
    const r = rng(seed);
    for (let c = 0; c < courses; c++) {
      const y = 0.065 + c * 0.125, header = c % 2 === 0 || c === courses - 1;
      if (header) { for (let x = x0 + 0.16 + (c % 4 === 2 ? 0.15 : 0); x < x0 + L - 0.1; x += 0.31) bag(g, x, y, z, Math.PI / 2, r); }
      else for (const dz of [-0.14, 0.14]) for (let x = x0 + 0.25 + (dz > 0 ? 0.25 : 0); x < x0 + L - 0.2; x += 0.51) bag(g, x, y, z + dz, 0, r);
    }
  }

  // ---- สนามเพลาะ: ลึก 2 ม. กว้าง 1 ม. ซิกแซก ผนังบุไม้ พื้นไม้ เชิงเทิน 0.5 ม. ----
  const EARTH = 0x7a624a, EARTH2 = 0x6a5440, WOOD = 0x8a6a46, WOOD2 = 0x6e5236;
  function mound(len, w, h, col, r) { // เนินดินยาวตามแกน x
    const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); for (let k = 0; k <= 10; k++) { const t = k / 10, xx = -w / 2 + w * t; sh.lineTo(xx, Math.sin(t * Math.PI) ** 0.8 * h); } sh.lineTo(w / 2, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, steps: Math.max(2, Math.round(len * 3)) }); geo.rotateY(Math.PI / 2); geo.translate(-len / 2, 0, 0);
    jitter(geo, r, 0.08); return new THREE.Mesh(geo, M(col));
  }
  function trench(points, seed, opt) {
    opt = opt || {}; const g = new THREE.Group(), r = rng(seed), D = 2.0, W = 1.0;
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, az] = points[i], [bx, bz] = points[i + 1], len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
      const seg = new THREE.Group(); seg.position.set((ax + bx) / 2, 0, (az + bz) / 2); seg.rotation.y = -ang; g.add(seg);
      const L = len + W; // ต่อมุมให้เหลื่อมกัน
      // ผนังดินสองข้าง (เห็นด้านใน) + พื้น
      for (const s of [-1, 1]) add(seg, RB(L, D, 0.3, 0.02), M(EARTH2), 0, -D / 2, s * (W / 2 + 0.15));
      add(seg, RB(L, 0.2, W + 0.2, 0.02), M(0x4e3e2e), 0, -D - 0.1, 0);
      // พื้นไม้ (duckboard)
      for (let x = -L / 2 + 0.15; x < L / 2 - 0.1; x += 0.22) add(seg, RB(0.16, 0.04, 0.62, 0.008), M(r() < 0.5 ? WOOD : WOOD2), x, -D + 0.02, 0);
      for (const s of [-1, 1]) add(seg, RB(L - 0.1, 0.06, 0.06, 0.01), M(WOOD2), 0, -D + 0.0, s * 0.25);
      // ไม้กระดานกันดินพัง + เสาค้ำทุก 1.2 ม.
      for (const s of [-1, 1]) {
        for (let x = -L / 2 + 0.12; x < L / 2; x += 0.24) add(seg, RB(0.22, D - 0.05 - r() * 0.08, 0.035, 0.006), M(r() < 0.5 ? WOOD : WOOD2), x, -D / 2 - 0.03, s * (W / 2 - 0.02), 0, 0, (r() - 0.5) * 0.02);
        for (let x = -L / 2 + 0.4; x < L / 2; x += 1.2) add(seg, new THREE.CylinderGeometry(0.06, 0.07, D + 0.2, 8), M(0x5a4430), x, -D / 2 + 0.05, s * (W / 2 - 0.07));
      }
      // ขั้นยิงด้านหน้า (ฝั่งศัตรู -z) ตรงกลางช่วง
      // ขั้นยิงสูง 1 ม. ให้ยืนยิงข้ามเชิงเทินได้ (ระดับตา ~0.65 ม. เหนือพื้น)
      add(seg, RB(Math.min(1.6, len * 0.5), 1.0, 0.42, 0.03), M(EARTH), 0, -D + 0.5, -(W / 2 - 0.21));
      for (let x = -0.7; x <= 0.7; x += 0.24) add(seg, RB(0.22, 0.03, 0.42, 0.006), M(WOOD), x, -D + 1.01, -(W / 2 - 0.21));
      // เชิงเทินหน้า (0.5 ม.) + ดินหลัง (parados)
      const front = mound(L, 1.8, 0.55, EARTH, r); front.position.set(0, 0, -(W / 2 + 0.95)); front.castShadow = front.receiveShadow = true; seg.add(front);
      const back = mound(L, 1.4, 0.3, 0x80684e, r); back.position.set(0, 0, W / 2 + 0.75); back.castShadow = back.receiveShadow = true; seg.add(back);
      // กระสอบทรายบนเชิงเทินตรงจุดยิง
      if (opt.bags !== false) { const bg = new THREE.Group(); bg.position.set(-0.9, 0.42, -(W / 2 + 0.35)); seg.add(bg); bagWall(bg, 0, 0, 1.8, 2, seed + i); }
    }
    // พื้นล่องหน (เขียนแค่ความลึก) มีรูตามแนวสนามเพลาะ: บังทุกอย่างที่อยู่ใต้ดินนอกปากร่อง
    const hw = W / 2, L1 = [], R1 = [];
    for (let i = 0; i < points.length; i++) {
      const P = points[i], A = points[Math.max(0, i - 1)], B = points[Math.min(points.length - 1, i + 1)];
      const n1 = i > 0 ? nrm2([-(P[1] - A[1]), P[0] - A[0]]) : null, n2 = i < points.length - 1 ? nrm2([-(B[1] - P[1]), B[0] - P[0]]) : null;
      let n = n1 && n2 ? nrm2([n1[0] + n2[0], n1[1] + n2[1]]) : (n1 || n2), k = hw / Math.max(0.3, n1 && n2 ? n[0] * n1[0] + n[1] * n1[1] : 1);
      let Q = P.slice(); if (i === 0 || i === points.length - 1) { const d = nrm2(i === 0 ? [P[0] - B[0], P[1] - B[1]] : [P[0] - A[0], P[1] - A[1]]); Q = [P[0] + d[0] * hw, P[1] + d[1] * hw]; }
      L1.push([Q[0] + n[0] * k, Q[1] + n[1] * k]); R1.push([Q[0] - n[0] * k, Q[1] - n[1] * k]);
    }
    const ring = L1.concat(R1.reverse());
    const sh = new THREE.Shape([[-30, -30], [30, -30], [30, 30], [-30, 30]].map(([x, z]) => new THREE.Vector2(x, -z)));
    sh.holes.push(new THREE.Path(ring.map(([x, z]) => new THREE.Vector2(x, -z))));
    const mg = new THREE.ShapeGeometry(sh); mg.rotateX(-Math.PI / 2); mg.translate(0, -0.004, 0);
    const mask = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ colorWrite: false })); mask.renderOrder = -1; g.add(mask);
    return g;
  }
  const nrm2 = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

  // ---- หลุมระเบิด: 155 มม. กว้าง ~4.5 ม. ลึก ~1.3 ม. ขอบดินกระเด็นสูง ~0.35 ม. ----
  function crater(diam, depth, seed) {
    const g = new THREE.Group(), r = rng(seed), R = diam / 2, prof = [];
    for (let k = 0; k <= 24; k++) { const t = k / 24, rr = t * R * 1.55; let y; if (t < 0.64) { const u = t / 0.64; y = -depth * (1 - u * u) + 0.28 * depth * u ** 6; } else { const u = (t - 0.64) / 0.36; y = 0.28 * depth * Math.exp(-u * 3.2) - 0.02 * u; } prof.push(new THREE.Vector2(rr, y)); }
    const geo = new THREE.LatheGeometry(prof, 40); const p = geo.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), a = Math.atan2(z, x), n = 1 + 0.12 * Math.sin(a * 5 + seed) + 0.08 * Math.sin(a * 11 + seed * 3);
      p.setX(i, x * n); p.setZ(i, z * n); p.setY(i, p.getY(i) * (0.85 + 0.3 * r()) );
      const t = d / (R * 1.55), dark = t < 0.5 ? 0.55 + t * 0.6 : 1; const alpha = t < 0.82 ? 1 : Math.max(0, 1 - (t - 0.82) / 0.18);
      col.push(Math.pow(0.47 * dark, 2.2), Math.pow(0.37 * dark, 2.2), Math.pow(0.27 * dark, 2.2), alpha);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, side: THREE.DoubleSide }));
    m.receiveShadow = true; m.castShadow = true; g.add(m);
    for (let k = 0; k < 40; k++) { const a = r() * Math.PI * 2, d = R * (1.0 + r() * 1.1), s = 0.06 + r() * 0.16; add(g, jitter(new THREE.IcosahedronGeometry(s, 0), r, s * 0.4), M(r() < 0.5 ? 0x6e5840 : 0x86704f), Math.cos(a) * d, s * 0.3, Math.sin(a) * d); }
    return g;
  }

  // ---- กำแพงหินแห้ง: สูง 1.2 ม. ฐาน 0.7 ม. บน 0.4 ม. สอบเข้า มีหินครอบตั้งสัน ----
  const STONE = [0x8e887c, 0x7e786c, 0x9a9284, 0x857d70, 0x6f6a60];
  function stoneWall(L, H, seed, broken) {
    const g = new THREE.Group(), r = rng(seed), B = 0.7, Tp = 0.4, course = 0.16;
    const nC = Math.round((H - 0.18) / course);
    for (let c = 0; c < nC; c++) {
      const y = c * course + course / 2, wdt = B + (Tp - B) * (y / H);
      let x = -L / 2 + (c % 2) * 0.12;
      const lim = broken ? L / 2 - (c > 2 ? (0.3 + 0.9 * Math.abs(Math.sin(c * 1.7 + seed))) * (c / nC) * L * 0.5 : 0) : L / 2;
      while (x < lim - 0.05) {
        const sl = 0.2 + r() * 0.25;
        for (const s of [-1, 1]) { const geo = jitter(new THREE.DodecahedronGeometry(0.5, 0), r, 0.18); geo.scale(sl, course * 1.05, wdt * 0.5); add(g, geo, M(STONE[(r() * 5) | 0]), x + sl / 2, y, s * wdt * 0.25, 0, (r() - 0.5) * 0.2, (r() - 0.5) * 0.1); }
        x += sl * 0.95;
      }
    }
    if (!broken) for (let x = -L / 2 + 0.08; x < L / 2 - 0.05; x += 0.16 + r() * 0.06) { const geo = jitter(new THREE.DodecahedronGeometry(0.5, 0), r, 0.15); geo.scale(0.12, 0.26, Tp * 1.05); add(g, geo, M(STONE[(r() * 5) | 0]), x, nC * course + 0.12, 0, 0, 0, (r() - 0.5) * 0.25); }
    if (broken) for (let k = 0; k < 26; k++) { const geo = jitter(new THREE.DodecahedronGeometry(0.5, 0), r, 0.2); const sz = 0.15 + r() * 0.2; geo.scale(sz, sz * 0.6, sz); add(g, geo, M(STONE[(r() * 5) | 0]), (r() - 0.2) * L * 0.6, sz * 0.25, (r() - 0.5) * 2.2, r(), r(), r()); }
    return g;
  }
  return { bagWall, trench, crater, stoneWall, bag };
})();
