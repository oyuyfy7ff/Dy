// ระบบ "ยิงตรงไหนพังตรงนั้น" ของบ้าน (ใช้ได้ทั้งในเกมและหน้าตรวจ) — ล้วนตรรกะ ไม่มี DOM, คำนวณซ้ำได้ผลเดิม (ไม่ใช้ Math.random)
// ข้อมูลชิ้นมาจาก tools/sprites/genHouseKit.js: แต่ละชิ้นมี id + จุดศูนย์กลาง 3 มิติ (แกน three: y ขึ้น, หน้าบ้าน = +z, ข้างขวา = +x)
//   w:f:i:j  อิฐ+ปูนด้านในของช่องผนัง 25 ซม. (f = z หน้า / x ข้าง)   s:f:i:j  ปูนฉาบผิวนอกของช่องนั้น
//   o/og/ob:f:k  วงกบ / กระจก-บานประตู / วงกบหัก    r:p:a:b  หลังคาชิ้น 0.5 ม.    c:i:j  ฝ้าเพดาน ~1 ม.
//   g:p:k  รางน้ำ+เชิงชาย 0.25 ม.   p:ท่อ:ท่อน   v:k ชิ้นระเบียง   vr/vgut/vp  หลังคา/ราง/ท่อระเบียง   vcol ซากระเบียงถล่ม
(function () {
  const IH = (window.IH = window.IH || {});
  const hash = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // อาวุธ: r = รัศมีที่ผนังอิฐ 38 ซม. เป็นรู, spall = รัศมีปูนกะเทาะ, glass = รัศมีกระจกแตกจากแรงอัด, frag = จำนวนรอยสะเก็ดบนผนัง
  // ค่าทั้งหมดประมาณการ ยังไม่ยืนยัน (ดู docs/realism.md)
  const WEAPONS = {
    bullet: { name: 'ปืนเล็ก 5.56/7.62', r: 0, spall: 0.16, glass: 0.25, frag: 0 },
    grenade: { name: 'ระเบิดมือ', r: 0, spall: 0.45, glass: 3, frag: 6 },
    heat: { name: 'RPG-7 (หัวรบต่อสู้รถถัง)', r: 0.3, spall: 0.6, glass: 3, frag: 4 },
    he120: { name: 'รถถัง 120 มม. ระเบิดแรงสูง', r: 0.65, spall: 1.15, glass: 8, frag: 10 },
    he155: { name: 'ปืนใหญ่ 155 มม.', r: 1.6, spall: 2.4, glass: 20, frag: 40 },
  };
  function create(kit, seed) {
    const m = kit.meta, S = { kit, m, seed: seed | 0, hits: 0, alive: new Map(), cell: {}, open: {}, vcol: false, debris: [], marks: [] };
    for (const c of kit.chunks) S.alive.set(c.id, 1);
    S.byId = new Map(kit.chunks.map((c) => [c.id, c]));
    for (const f of ['z', 'x']) {
      const F = m.faces[f], nc = F.nc, cs = F.len / nc, isOpen = (i, j) => { const u = (i + 0.5) * cs, y = (j + 0.5) * m.RH; return F.open.findIndex((o) => Math.abs(u - o.u) < o.hw && y > o.y0 && y < o.y1); };
      // 2 = ปกติ, 1 = ปูนกะเทาะ (เห็นอิฐ), 0 = หาย, -1 = ช่องหน้าต่าง/ประตู
      const a = new Int8Array(nc * m.NR); for (let i = 0; i < nc; i++) for (let j = 0; j < m.NR; j++) a[i * m.NR + j] = isOpen(i, j) >= 0 ? -1 : 2;
      S.cell[f] = { a, nc, cs, isOpen };
      S.open[f] = F.open.map(() => 0); // 0 ปกติ, 1 กระจกแตก, 2 พังทั้งช่อง
    }
    return S;
  }
  const cellC = (m, f, i, cs, j) => (f === 'z' ? [-m.w / 2 + (i + 0.5) * cs, m.P0 + (j + 0.5) * m.RH, m.d / 2] : [m.w / 2, m.P0 + (j + 0.5) * m.RH, -m.d / 2 + m.t + (i + 0.5) * cs]);
  // ระยะจากจุดถึงกรอบช่องหน้าต่าง (สี่เหลี่ยมบนผนัง)
  function openDist(m, f, o, p) {
    const c = f === 'z' ? [-m.w / 2 + o.u, m.d / 2] : [m.w / 2, -m.d / 2 + m.t + o.u], along = f === 'z' ? p[0] - c[0] : p[2] - c[1], off = f === 'z' ? p[2] - c[1] : p[0] - c[0];
    const yc = m.P0 + (o.y0 + o.y1) / 2, du = Math.max(0, Math.abs(along) - o.hw), dy = Math.max(0, Math.abs(p[1] - yc) - (o.y1 - o.y0) / 2);
    return Math.hypot(du, dy, off);
  }
  function hit(S, h) {
    const m = S.m, W = WEAPONS[h.kind] || WEAPONS.he120, p = h.p, r = rng((S.seed * 7919 + S.hits * 104729 + 13) | 0), lost = [];
    S.hits++; S.marks.push({ p: p.slice(), kind: h.kind });
    const kill = (id) => { if (S.alive.get(id)) { S.alive.set(id, 0); return true; } return false; };
    const plasterK = m.type === 'tile' ? 'plasterT' : 'plaster';
    // 1) ผนัง: รูขอบขรุขระ + ปูนกะเทาะรอบรู
    for (const f of ['z', 'x']) {
      const C = S.cell[f], fi = f === 'z' ? 1 : 2;
      for (let i = 0; i < C.nc; i++) for (let j = 0; j < m.NR; j++) {
        const k = i * m.NR + j; if (C.a[k] <= 0) continue;
        const d = dist(cellC(m, f, i, C.cs, j), p), jit = 0.7 + 0.55 * hash(i, j, S.seed + fi * 7);
        if (W.r > 0 && d < W.r * jit) { C.a[k] = 0; lost.push([f, i, j]); }
        else if (d < W.spall * jit) C.a[k] = 1;
      }
      // หน้าต่าง/ประตู
      m.faces[f].open.forEach((o, oi) => {
        const d = openDist(m, f, o, p);
        const was = S.open[f][oi];
        if (W.r > 0 && d < W.r * 0.9) S.open[f][oi] = 2; else if (d < W.glass && was < 1) S.open[f][oi] = 1;
        if (was === 0 && S.open[f][oi] > 0 && !o.door) for (let q = 0; q < 3; q++) { // เศษกระจกตกทั้งนอกและในบ้าน
          const u = o.u + (r() - 0.5) * o.hw * 2, out = (r() < 0.6 ? 1 : -1) * (0.15 + r() * 0.7), y = out > 0 ? 0 : m.P0;
          S.debris.push({ k: 'glass', x: f === 'z' ? -m.w / 2 + u : m.w / 2 + out, y, z: f === 'z' ? m.d / 2 + out : -m.d / 2 + m.t + u });
        }
      });
    }
    // รอยสะเก็ดบนผนัง (สุ่มแบบกำหนดได้)
    for (let n = 0; n < W.frag; n++) {
      const f = r() < 0.6 ? 'z' : 'x', C = S.cell[f], i = Math.floor(r() * C.nc), j = Math.floor(r() * m.NR), k = i * m.NR + j;
      if (C.a[k] === 2 && dist(cellC(m, f, i, C.cs, j), p) < W.r * 6 + 2) C.a[k] = 1;
    }
    // 2) ผนังที่ไม่มีอะไรรองรับถล่ม (ช่องหน้าต่างนับเป็นของแข็งเพราะมีทับหลัง เว้นแต่พังทั้งช่อง)
    for (const f of ['z', 'x']) {
      const C = S.cell[f], solid = (q, j) => { const v = C.a[q * m.NR + j]; if (v > 0) return true; if (v === -1) { const oi = C.isOpen(q, j); return S.open[f][oi] < 2; } return false; };
      for (let j = 1; j < m.NR; j++) {
        const sup = []; for (let q = 0; q < C.nc; q++) if (solid(q, j - 1)) sup.push(q);
        for (let q = 0; q < C.nc; q++) {
          if (C.a[q * m.NR + j] <= 0) continue; let best = 99;
          for (const sc of sup) { const lo = Math.min(sc, q), hi = Math.max(sc, q); let ok = true; for (let t = lo; t <= hi; t++) if (!solid(t, j)) { ok = false; break; } if (ok) best = Math.min(best, hi - lo); }
          if (best > 2) { C.a[q * m.NR + j] = 0; lost.push([f, q, j]); }
        }
      }
      // ช่องหน้าต่างที่ผนังรอบๆ หายหมดก็พังตาม
      m.faces[f].open.forEach((o, oi) => { if (S.open[f][oi] === 2) return; let around = 0, gone = 0; for (let i = 0; i < C.nc; i++) for (let j = 0; j < m.NR; j++) { const u = (i + 0.5) * C.cs, y = (j + 0.5) * m.RH; if (Math.abs(u - o.u) < o.hw + 0.3 && y > o.y0 - 0.3 && y < o.y1 + 0.3 && C.a[i * m.NR + j] !== -1) { around++; if (C.a[i * m.NR + j] === 0) gone++; } } if (around && gone / around > 0.6) S.open[f][oi] = 2; });
    }
    // 3) หลังคา / ฝ้า / ราง / ท่อ / ระเบียง (ตามระยะจากจุดระเบิดถึงจุดศูนย์กลางชิ้น)
    const ver = m.ver, vparts = ver ? new Map(ver.parts.map((q) => [q.id, q])) : new Map();
    for (const c of S.kit.chunks) {
      if (!S.alive.get(c.id)) continue;
      const id = c.id, pre = id.split(':')[0], d = dist(c.c, p), jit = 0.75 + 0.5 * hash(c.c[0] * 31, c.c[1] * 31, c.c[2] * 31 + S.seed);
      if (pre === 'r' || pre === 'vr') {
        if (W.r > 0 && d < W.r * 1.1 * jit && kill(id)) { const out = pre === 'r' && id.split(':')[1] === '2' ? [1, 0] : [0, 1]; for (let q = 0; q < (m.type === 'tile' ? 2 : 1); q++) S.debris.push({ k: m.type === 'tile' ? 'tile' : 'slate', x: c.c[0] + out[0] * (0.8 + r() * 1.6) + (r() - 0.5) * 0.8, y: 0, z: c.c[2] + out[1] * (0.8 + r() * 1.6) + (r() - 0.5) * 0.8, n: q }); }
      } else if (pre === 'c') { if (W.r > 0 && d < W.r * 0.9 * jit && kill(id)) for (let q = 0; q < 2; q++) S.debris.push({ k: 'ceil', x: c.c[0] + (r() - 0.5) * 0.8, y: m.P0, z: c.c[2] + (r() - 0.5) * 0.8 }); }
      else if (pre === 'g' || pre === 'vgut' || pre === 'p' || pre === 'vp') { if (W.r > 0 && d < W.r * jit) kill(id); }
      else if (pre === 'v') {
        const q = vparts.get(id); if (!q) continue;
        if ((W.r > 0 && d < W.r * 1.15 * jit) || (q.kind === 'glass' && d < W.glass * 0.5)) {
          kill(id); const n = q.kind === 'glass' ? 3 : 1;
          for (let k = 0; k < n; k++) { const out = (r() - 0.35) * 1.8; S.debris.push({ k: q.kind === 'glass' ? 'glass' : m.type === 'tile' ? 'paintB' : 'paintG', x: c.c[0] + (r() - 0.5) * 0.6, y: out < 0 ? m.P0 : 0, z: ver.zF + out }); }
        }
      }
    }
    // 4) ผลต่อเนื่อง: ชายคาร่วงเมื่อผนังใต้หายถึงแถวบน, รางหายตามชายคา, ท่อหลุดตามผนัง, ระเบียงถล่ม
    const topGone = (f, x) => { const C = S.cell[f], i = Math.max(0, Math.min(C.nc - 1, Math.floor(x / C.cs))); return C.a[i * m.NR + m.NR - 1] === 0; };
    for (const c of S.kit.chunks) {
      if (!S.alive.get(c.id)) continue; const sp = c.id.split(':');
      if (sp[0] === 'r' && +sp[3] <= 1) {
        if ((sp[1] === '0' && topGone('z', c.c[0] + m.w / 2)) || (sp[1] === '2' && topGone('x', c.c[2] + m.d / 2 - m.t))) { kill(c.id); S.debris.push({ k: m.type === 'tile' ? 'tile' : 'slate', x: c.c[0] + (sp[1] === '2' ? 1 + r() : (r() - 0.5)), y: 0, z: c.c[2] + (sp[1] === '0' ? 1 + r() : (r() - 0.5)) }); }
      }
      if (sp[0] === 'g' || sp[0] === 'vgut') { const rid = `${sp[0] === 'g' ? 'r' : 'vr'}:${sp[1]}:${Math.floor(+sp[2] / 2)}:0`; if (S.alive.has(rid) && !S.alive.get(rid)) kill(c.id); }
      if (sp[0] === 'p' && sp[2][0] === 'v') { const f = sp[1] === 'zR' ? 'z' : null; if (f) { const C = S.cell.z, i = Math.floor((c.c[0] + m.w / 2) / C.cs), j = Math.floor((c.c[1] - m.P0) / m.RH); if (j >= 0 && j < m.NR && C.a[i * m.NR + j] === 0) kill(c.id); } }
    }
    if (ver && !S.vcol) {
      const front = ver.parts.filter((q) => q.front), lostF = front.filter((q) => !S.alive.get(q.id)).length, corner = ver.parts.some((q) => q.corner && !S.alive.get(q.id));
      if (corner || lostF / front.length > 0.5) {
        S.vcol = true;
        for (const q of ver.parts) if (q.upper) S.alive.set(q.id, 0);
        for (const c of S.kit.chunks) if (/^(vg|vatt|vr|vgut|vp)/.test(c.id)) S.alive.set(c.id, 0);
      }
    }
    // เศษอิฐ/ปูนจากช่องที่หาย: ~2 ใน 3 ตกนอกบ้าน 1 ใน 3 ตกในบ้าน
    for (const [f, i, j] of lost) {
      const C = S.cell[f], u = (i + r()) * C.cs, out = (r() < 0.65 ? 1 : -1) * (0.2 + r() * 1.3), y = out > 0 ? 0 : m.P0;
      const b = f === 'z' ? [-m.w / 2 + u, m.d / 2 + out] : [m.w / 2 + out, -m.d / 2 + m.t + u];
      S.debris.push({ k: r() < 0.55 ? plasterK : 'brick', x: b[0], y, z: b[1] });
      if (j < 4 && r() < 0.5) S.debris.push({ k: 'brick', x: b[0] + (r() - 0.5) * 0.3, y, z: b[1] + (r() - 0.5) * 0.3 });
    }
    return lost.length;
  }
  // ชิ้นที่ต้องวาด: คืนรายการ id ที่มองเห็น (ตัวเรนเดอร์จัดลำดับเอง)
  function visible(S, id) {
    const sp = id.split(':'), pre = sp[0];
    if (pre === 'w' || pre === 's') { const C = S.cell[sp[1]], v = C.a[+sp[2] * S.m.NR + +sp[3]]; return pre === 'w' ? v > 0 : v === 2; }
    if (pre === 'o') return S.open[sp[1]][+sp[2]] < 2;
    if (pre === 'og') return S.open[sp[1]][+sp[2]] === 0;
    if (pre === 'ob') return S.open[sp[1]][+sp[2]] === 2;
    if (pre === 'vcol') return S.vcol;
    return !!S.alive.get(id);
  }
  IH.HouseDamage = { WEAPONS, create, hit, visible };
})();
