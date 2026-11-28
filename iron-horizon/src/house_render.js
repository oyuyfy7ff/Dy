// วาดบ้านที่ประกอบจากชิ้นสไปรต์ (Canvas 2D) ตามสภาพความเสียหายจาก IH.HouseDamage + หาว่าแตะโดนชิ้นไหน
// ลำดับวาด (หลัง→หน้า) ถูกต้องสำหรับกล้อง iso มุมเดียวของเกม:
//   เงา → เศษหลังบ้าน → ภายใน/ผนังหลัง → เศษในบ้าน → ช่องผนังหน้า/ข้าง → หน้าต่าง → ฝ้า → โครงหลังคา/ด้านหลัง
//   → เชิงชาย/ราง/ท่อ → หลังคาด้านหน้า → ระเบียง → เศษนอกบ้าน
(function () {
  const IH = (window.IH = window.IH || {});
  const proj = (x, y, z) => [(x - z) * 16, (x + z) * 8 - y * 19.6]; // 1 ม. แนวราบ = (16, 8) px, แนวตั้ง = 19.6 px
  const depth = (c) => c[0] + c[2] + 0.817 * c[1];
  const LAYER = { shadow: 0, base: 2, w: 4, s: 4, og: 5, o: 5, ob: 5, front: 6, c: 7, attic: 8, gv: 9, g: 9, p: 9, r: 10, vbase: 11, v: 11.2, vp: 11.2, vg: 11.3, vatt: 11.4, vgut: 11.5, vr: 11.6, vcol: 11.7 };
  const NOPICK = new Set(['shadow', 'base', 'attic', 'vbase', 'front', 'vcol']);
  function loadImage(src) { return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = src; }); }
  async function load(kitType, debris) {
    const atlas = await loadImage(kitType.atlas), dat = await loadImage(debris.atlas);
    const cv = document.createElement('canvas'); cv.width = atlas.width; cv.height = atlas.height; const g = cv.getContext('2d'); g.drawImage(atlas, 0, 0);
    const px = g.getImageData(0, 0, cv.width, cv.height).data;
    const order = kitType.chunks.map((c) => {
      const pre = c.id.split(':')[0];
      let k = depth(c.c); if (pre === 's') k += 0.0005; if (pre === 'og') k -= 0.05;
      return { c, L: LAYER[pre] !== undefined ? LAYER[pre] : 2, k, pre };
    }).sort((a, b) => a.L - b.L || a.k - b.k);
    const dmap = new Map(debris.chunks.map((c) => [c.id, c]));
    return { kit: kitType, atlas, px, aw: cv.width, order, dat, dmap, full: kitType.full ? await loadImage(kitType.full.u) : null };
  }
  // กลุ่มของเศษซาก: หลังบ้าน / ในบ้าน / ข้างระเบียงด้านไกล / บนพื้นระเบียง / นอกบ้าน
  function debrisLayer(m, d) {
    const inside = Math.abs(d.x) < m.w / 2 - 0.1 && Math.abs(d.z) < m.d / 2 - 0.1, v = m.ver;
    if (inside) return 3;
    if (d.z < -m.d / 2 || d.x < -m.w / 2) return 1;
    if (v && d.x > v.xL && d.x < v.xR && d.z > v.zW && d.z < v.zF) return 11.1;
    if (v && d.x <= v.xL && d.z > v.zW - 0.2 && d.z < v.zF + 0.6) return 10.9;
    return 12;
  }
  // วาดบ้านที่ตำแหน่งจอ (X, Y) = จุดกำเนิดของบ้าน (กลางฐาน)
  function draw(ctx, R, S, X, Y) {
    const HD = IH.HouseDamage, m = R.kit.meta, deb = S ? S.debris.map((d, i) => ({ d, L: debrisLayer(m, d), k: depth([d.x, d.y, d.z]), i })).sort((a, b) => a.L - b.L || a.k - b.k) : [];
    let di = 0;
    const flush = (L) => { while (di < deb.length && deb[di].L < L) { const { d, i } = deb[di++]; const sp = R.dmap.get(`d:${d.k}:${(i * 7 + (d.n || 0)) % 4}`); if (!sp) continue; const p = proj(d.x, d.y, d.z); ctx.drawImage(R.dat, sp.x, sp.y, sp.w, sp.h, X + p[0] - sp.ax, Y + p[1] - sp.ay, sp.w, sp.h); } };
    for (const o of R.order) {
      flush(o.L);
      if (S && !HD.visible(S, o.c.id)) continue;
      const c = o.c; ctx.drawImage(R.atlas, c.x, c.y, c.w, c.h, X - c.ax, Y - c.ay, c.w, c.h);
    }
    flush(99);
  }
  // จุดบนจอ (สัมพัทธ์กับจุดกำเนิดบ้าน) โดนชิ้นไหน (ชิ้นบนสุดที่ทึบตรงนั้น) → { id, p: จุด 3 มิติ }
  function pick(R, S, sx, sy) {
    const HD = IH.HouseDamage;
    for (let n = R.order.length - 1; n >= 0; n--) {
      const c = R.order[n].c; if (NOPICK.has(R.order[n].pre)) continue; if (S && !HD.visible(S, c.id)) continue;
      const lx = Math.round(sx + c.ax), ly = Math.round(sy + c.ay); if (lx < 0 || ly < 0 || lx >= c.w || ly >= c.h) continue;
      if (R.px[((c.y + ly) * R.aw + c.x + lx) * 4 + 3] > 60) return { id: c.id, p: c.c.slice() };
    }
    return null;
  }
  IH.HouseRender = { load, draw, pick, proj };
})();
