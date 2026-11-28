// ชีวิตบนแผนที่ (ตกแต่งอย่างเดียว ไม่กระทบกติกาเกม):
// แม่น้ำ, ถนน + สะพาน, ทางรถไฟ, หมู่บ้าน, ท่าเรือ, เส้นทางเรือ, ฝูงสัตว์ — คำนวณจาก seed ของแผนที่
// และของที่เคลื่อนไหว: รถ, รถไฟ, เรือ, สัตว์, เมฆ+เงา, เครื่องบินโดยสาร, กลางวัน-กลางคืน
(function () {
  'use strict';
  const IH = window.IH, T = IH.T;

  // ทำเส้นให้โค้งเนียน (Chaikin)
  function smooth(pts, it) {
    for (let k = 0; k < it; k++) {
      if (pts.length < 3) return pts;
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  }
  function measure(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return cum; }
  function at(line, s) { // จุดและมุมที่ระยะ s บนเส้น
    const { pts, cum } = line, L = cum[cum.length - 1];
    s = Math.max(0, Math.min(L, s));
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const seg = cum[hi] - cum[lo] || 1, f = (s - cum[lo]) / seg;
    const [ax, ay] = pts[lo], [bx, by] = pts[hi];
    return [ax + (bx - ax) * f, ay + (by - ay) * f, Math.atan2(by - ay, bx - ax)];
  }

  // A* แบบง่ายบนตาราง (ใช้ทำถนน/ราง/เส้นทางเรือ)
  function astar(G, from, to, costFn, limit) {
    const W = G.W, H = G.H, N = W * H;
    const gs = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const tx = to % W, ty = (to / W) | 0, heap = new IH.Heap();
    gs[from] = 0; heap.push(0, from);
    let n = 0;
    while (heap.size) {
      const cur = heap.pop();
      if (closed[cur]) continue;
      if (cur === to) break;
      closed[cur] = 1;
      if (++n > limit) return null;
      const cx = cur % W, cy = (cur / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const nt = ny * W + nx, c = costFn(nt);
        if (c === Infinity || closed[nt]) continue;
        const g = gs[cur] + c * (dx && dy ? 1.414 : 1);
        if (g < gs[nt]) { gs[nt] = g; came[nt] = cur; heap.push(g + Math.hypot(nx - tx, ny - ty), nt); }
      }
    }
    if (came[to] < 0) return null;
    const path = [to]; let t = to;
    while (t !== from) { t = came[t]; path.push(t); }
    return path.reverse();
  }

  IH.buildWorldDeco = function (G) {
    const W = G.W, H = G.H, N = W * H, rng = IH.makeRng(G.seed ^ 0x2c1b3c6d);
    const cx = (t) => (t % W) + 0.5, cy = (t) => ((t / W) | 0) + 0.5;
    const land = (t) => G.terrain[t] > 0;
    const busy = new Uint8Array(N); // ช่องที่มีแม่น้ำ/ถนน/ราง (ไม่ต้องวาดต้นไม้ทับ)
    const riverT = new Uint8Array(N);
    const deco = { rivers: [], roads: [], rails: [], villages: [], ports: [], lanes: [], herds: [], busy };

    // ---- แม่น้ำ: จากที่สูงไหลลงทะเลตามความลาดชัน ----
    const srcN = Math.round(N / 900);
    for (let k = 0, tries = 0; k < srcN && tries < srcN * 20; tries++) {
      const t0 = rng.int(N);
      if (!land(t0) || G.terrain[t0] !== 3 || G.cityAt[t0] >= 0) continue;
      const path = [t0], seen = new Set([t0]);
      let t = t0, ok = false;
      for (let step = 0; step < 220; step++) {
        const x = t % W, y = (t / W) | 0;
        let best = -1, be = Infinity;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const nt = ny * W + nx;
          if (seen.has(nt)) continue;
          const e = land(nt) ? G.elev[nt] + rng.next() * 0.004 : -1;
          if (e < be) { be = e; best = nt; }
        }
        if (best < 0) break;
        if (land(best) && be > G.elev[t] + 0.012) break; // ติดแอ่ง
        path.push(best); seen.add(best); t = best;
        if (!land(t) || riverT[t]) { ok = true; break; }
      }
      if (!ok || path.length < 9) continue;
      for (const p of path) if (land(p)) { riverT[p] = 1; busy[p] = 1; }
      const pts = smooth(path.map((p, i) => [cx(p) + (i && i < path.length - 1 ? rng.range(-0.15, 0.15) : 0), cy(p) + (i && i < path.length - 1 ? rng.range(-0.15, 0.15) : 0)]), 3);
      deco.rivers.push({ pts: smooth(pts, 1) });
      k++;
    }

    // ---- ถนนเชื่อมเมือง ----
    const roadCost = (t) => (!land(t) ? Infinity : [99, 1, 1.6, 3.2, 1.3][G.terrain[t]] + (riverT[t] ? 2.5 : 0));
    const cities = G.cities;
    const edges = new Set();
    for (const a of cities) {
      const near = cities.filter((b) => b !== a).map((b) => [b, Math.hypot(cx(a.tile) - cx(b.tile), cy(a.tile) - cy(b.tile))]).filter((q) => q[1] < 30).sort((p, q) => p[1] - q[1]).slice(0, 2);
      for (const [b] of near) edges.add(a.id < b.id ? a.id + '_' + b.id : b.id + '_' + a.id);
    }
    for (const e of edges) {
      const [i, j] = e.split('_').map(Number);
      const path = astar(G, cities[i].tile, cities[j].tile, roadCost, 6000);
      if (!path) continue;
      const bridges = [];
      path.forEach((p, k) => { busy[p] = 1; if (riverT[p]) bridges.push(k); });
      const raw = path.map((p, k) => [cx(p) + (k && k < path.length - 1 ? rng.range(-0.18, 0.18) : 0), cy(p) + (k && k < path.length - 1 ? rng.range(-0.18, 0.18) : 0)]);
      const pts = smooth(raw, 3);
      deco.roads.push({ pts, cum: measure(pts), bridges: bridges.map((k) => raw[k]) });
    }

    // ---- ทางรถไฟระหว่างเมืองหลวง ----
    const caps = cities.filter((c) => c.capital);
    const railCost = (t) => (!land(t) ? Infinity : [99, 1, 2, 6, 1.4][G.terrain[t]]);
    const redges = new Set();
    for (const a of caps) {
      const near = caps.filter((b) => b !== a).map((b) => [b, Math.hypot(cx(a.tile) - cx(b.tile), cy(a.tile) - cy(b.tile))]).sort((p, q) => p[1] - q[1]).slice(0, 2);
      for (const [b] of near) redges.add(a.id < b.id ? a.id + '_' + b.id : b.id + '_' + a.id);
    }
    for (const e of redges) {
      const [i, j] = e.split('_').map(Number);
      const path = astar(G, cities[i].tile, cities[j].tile, railCost, 9000);
      if (!path) continue;
      path.forEach((p) => (busy[p] = 1));
      const pts = smooth(path.map((p) => [cx(p) + 0.22, cy(p) + 0.22]), 4);
      deco.rails.push({ pts, cum: measure(pts) });
    }

    // ---- หมู่บ้านริมถนน ----
    for (const r of deco.roads) {
      const L = r.cum[r.cum.length - 1];
      for (let s = 4; s < L - 4; s += 7 + rng.next() * 6) {
        const [x, y, a] = at(r, s), side = rng.next() < 0.5 ? -1 : 1;
        const vx = x + Math.cos(a + Math.PI / 2) * side * 0.6, vy = y + Math.sin(a + Math.PI / 2) * side * 0.6;
        const t = Math.floor(vy) * W + Math.floor(vx);
        if (t < 0 || t >= N || !land(t) || G.cityAt[t] >= 0 || riverT[t]) continue;
        deco.villages.push({ x: vx, y: vy, a, n: 5 + rng.int(7), seed: rng.int(1e6) });
      }
    }

    // ---- ท่าเรือ (เมืองติดทะเล) + เส้นทางเรือ ----
    for (const c of cities) {
      const x = c.tile % W, y = (c.tile / W) | 0;
      let wt = -1, bd = 9;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const t = ny * W + nx;
        if (!land(t) && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; wt = t; }
      }
      if (wt >= 0) deco.ports.push({ city: c.id, x: cx(wt), y: cy(wt), a: Math.atan2(cy(wt) - cy(c.tile), cx(wt) - cx(c.tile)), tile: wt });
    }
    const seaCost = (t) => (land(t) ? Infinity : 1);
    const ledges = new Set();
    for (const a of deco.ports) {
      const near = deco.ports.filter((b) => b !== a).map((b) => [b, Math.hypot(a.x - b.x, a.y - b.y)]).filter((q) => q[1] > 6).sort((p, q) => p[1] - q[1]).slice(0, 1);
      for (const [b] of near) {
        const key = a.tile < b.tile ? a.tile + '_' + b.tile : b.tile + '_' + a.tile;
        if (ledges.has(key)) continue;
        ledges.add(key);
        const path = astar(G, a.tile, b.tile, seaCost, 12000);
        if (!path) continue;
        const pts = smooth(path.map((p) => [cx(p) + rng.range(-0.2, 0.2), cy(p) + rng.range(-0.2, 0.2)]), 3);
        deco.lanes.push({ pts, cum: measure(pts) });
      }
    }

    // ---- ฝูงสัตว์ในทุ่ง ----
    for (let k = 0, tries = 0; k < N / 220 && tries < N; tries++) {
      const t = rng.int(N);
      if (G.terrain[t] !== 1 || busy[t] || G.cityAt[t] >= 0) continue;
      deco.herds.push({ x: cx(t), y: cy(t), n: 4 + rng.int(6), kind: rng.next() < 0.6 ? 0 : 1, seed: rng.int(1e6) });
      k++;
    }
    return deco;
  };

  // ---------- วาดของนิ่งลงบนภาพภูมิประเทศ (x = context ที่ 1 ช่อง = OS พิกเซล) ----------
  IH.drawWorldStatic = function (x, deco, OS) {
    const line = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a * OS, b * OS) : x.moveTo(a * OS, b * OS))); };
    x.lineCap = 'round'; x.lineJoin = 'round';
    // แม่น้ำ: ตลิ่ง -> น้ำ -> ประกาย
    for (const r of deco.rivers) {
      const n = r.pts.length;
      for (let i = 1; i < n; i++) {
        const f = i / n, w = (0.05 + f * 0.15) * OS;
        x.strokeStyle = 'rgba(70,90,60,0.3)'; x.lineWidth = w + 1.6;
        x.beginPath(); x.moveTo(r.pts[i - 1][0] * OS, r.pts[i - 1][1] * OS); x.lineTo(r.pts[i][0] * OS, r.pts[i][1] * OS); x.stroke();
      }
      for (let i = 1; i < n; i++) {
        const f = i / n, w = (0.05 + f * 0.15) * OS;
        x.strokeStyle = 'rgba(58,118,150,0.92)'; x.lineWidth = w;
        x.beginPath(); x.moveTo(r.pts[i - 1][0] * OS, r.pts[i - 1][1] * OS); x.lineTo(r.pts[i][0] * OS, r.pts[i][1] * OS); x.stroke();
      }
      x.strokeStyle = 'rgba(200,235,250,0.25)'; x.lineWidth = 0.4; line(r.pts); x.stroke();
    }
    // ทางรถไฟ: หินโรยทาง -> หมอนรางไม้ -> ราง 2 เส้น
    for (const r of deco.rails) {
      x.strokeStyle = 'rgba(120,105,85,0.85)'; x.lineWidth = 0.2 * OS; line(r.pts); x.stroke();
      x.strokeStyle = '#4a3624'; x.lineWidth = 0.15 * OS; x.setLineDash([0.6, 0.9]); line(r.pts); x.stroke(); x.setLineDash([]);
      x.strokeStyle = '#2c2c2c'; x.lineWidth = 0.09 * OS; line(r.pts); x.stroke();
      x.strokeStyle = 'rgba(120,105,85,1)'; x.lineWidth = 0.05 * OS; line(r.pts); x.stroke();
    }
    // ถนน: ขอบ -> ผิวถนน -> เส้นกลาง
    for (const r of deco.roads) { x.strokeStyle = 'rgba(55,48,40,0.55)'; x.lineWidth = 0.2 * OS; line(r.pts); x.stroke(); }
    for (const r of deco.roads) { x.strokeStyle = '#7b7a72'; x.lineWidth = 0.13 * OS; line(r.pts); x.stroke(); }
    for (const r of deco.roads) { x.strokeStyle = 'rgba(245,235,190,0.8)'; x.lineWidth = 0.35; x.setLineDash([1.2, 1.4]); line(r.pts); x.stroke(); x.setLineDash([]); }
    // สะพาน
    for (const r of deco.roads) for (const [bx, by] of r.bridges) {
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(bx * OS + 1, by * OS + 1.5, 0.3 * OS, 0.18 * OS, 0, 0, 7); x.fill();
      x.fillStyle = '#a49c8c'; x.beginPath(); x.ellipse(bx * OS, by * OS, 0.28 * OS, 0.16 * OS, 0, 0, 7); x.fill();
      x.strokeStyle = '#ece6d6'; x.lineWidth = 0.7; x.stroke();
    }
    // หมู่บ้าน
    for (const v of deco.villages) {
      const r = IH.makeRng(v.seed);
      for (let i = 0; i < 3; i++) { x.fillStyle = ['rgba(150,170,80,0.5)', 'rgba(205,190,105,0.5)', 'rgba(120,150,70,0.5)'][i]; x.save(); x.translate((v.x + r.range(-0.6, 0.6)) * OS, (v.y + r.range(-0.6, 0.6)) * OS); x.rotate(v.a + r.range(-0.3, 0.3)); x.fillRect(-0.3 * OS, -0.18 * OS, 0.6 * OS, 0.36 * OS); x.restore(); }
      for (let i = 0; i < v.n; i++) {
        const px = (v.x + r.range(-0.45, 0.45)) * OS, py = (v.y + r.range(-0.4, 0.4)) * OS, w = OS * r.range(0.1, 0.16), h = OS * r.range(0.08, 0.12);
        x.save(); x.translate(px, py); x.rotate(v.a + r.range(-0.2, 0.2));
        x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(-w / 2 + 0.6, -h / 2 + 0.8, w, h);
        const c = r.next() < 0.6 ? ['#b5523a', '#8e3d2b'] : ['#cfc6b4', '#a59c8a'];
        x.fillStyle = c[0]; x.fillRect(-w / 2, -h / 2, w, h / 2); x.fillStyle = c[1]; x.fillRect(-w / 2, 0, w, h / 2);
        x.restore();
      }
      x.fillStyle = '#3f6b33'; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc((v.x + r.range(-0.6, 0.6)) * OS, (v.y + r.range(-0.6, 0.6)) * OS, OS * 0.08, 0, 7); x.fill(); }
    }
    // ท่าเรือ: ท่าเทียบ + ตู้สินค้า + เครน
    for (const p of deco.ports) {
      x.save(); x.translate(p.x * OS, p.y * OS); x.rotate(p.a);
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(-0.45 * OS + 1, -0.32 * OS + 1.5, 0.75 * OS, 0.64 * OS);
      x.fillStyle = '#9d9a92'; x.fillRect(-0.45 * OS, -0.32 * OS, 0.75 * OS, 0.64 * OS);
      x.fillStyle = '#8a877e'; x.fillRect(0.2 * OS, -0.08 * OS, 0.55 * OS, 0.16 * OS);
      const cols = ['#c0392b', '#2471a3', '#d4ac0d', '#1e8449', '#7d3c98'];
      for (let i = 0; i < 6; i++) { x.fillStyle = cols[i % 5]; x.fillRect((-0.38 + (i % 3) * 0.17) * OS, (-0.25 + Math.floor(i / 3) * 0.16) * OS, 0.14 * OS, 0.1 * OS); }
      x.strokeStyle = '#e0a526'; x.lineWidth = 1.1; x.beginPath(); x.moveTo(0.15 * OS, 0.2 * OS); x.lineTo(0.15 * OS, -0.1 * OS); x.lineTo(0.55 * OS, -0.1 * OS); x.stroke();
      x.restore();
    }
  };

  // ---------- ของเคลื่อนไหว (วาดทุกเฟรมในพิกัดโลก) ----------
  IH.drawWorldLive = function (R, ctx, now, vis) {
    const deco = R.deco, G = R.G, z = R.cam.z, t = now / 1000;
    if (!deco) return;
    const car = (x, y, a, c, len) => { ctx.save(); ctx.translate(x * T, y * T); ctx.rotate(a); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-len / 2 + 0.5, -1 + 0.8, len, 2); ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-len / 2, -1.05, len, 2.1, 0.8) : ctx.rect(-len / 2, -1.05, len, 2.1); ctx.fill(); ctx.fillStyle = 'rgba(190,225,245,0.85)'; ctx.fillRect(len / 2 - 1.4, -0.75, 0.6, 1.5); ctx.restore(); };
    if (z >= 0.9) {
      // รถบนถนน: วิ่งสองทาง
      const CARS = ['#e8e8e8', '#c0392b', '#2c3e50', '#f1c40f', '#7f8c8d', '#2471a3', '#ecf0f1'];
      deco.roads.forEach((r, ri) => {
        const L = r.cum[r.cum.length - 1], n = Math.max(1, Math.round(L / 7));
        for (let i = 0; i < n; i++) {
          const dir = i % 2 ? 1 : -1, sp = 1.3 + ((ri * 7 + i * 3) % 5) * 0.15;
          let s = ((t * sp + (i * L) / n + ri * 3.7) % L + L) % L; if (dir < 0) s = L - s;
          const [x, y, a] = at(r, s), off = 0.035 * dir;
          const px = x + Math.cos(a + Math.PI / 2) * off, py = y + Math.sin(a + Math.PI / 2) * off;
          if (!vis(px * T, py * T)) continue;
          car(px, py, dir < 0 ? a + Math.PI : a, CARS[(ri + i) % CARS.length], i % 4 === 3 ? 4.2 : 3);
        }
      });
      // รถไฟ: ไป-กลับ
      deco.rails.forEach((r, ri) => {
        const L = r.cum[r.cum.length - 1], v = 2.4, per = 2 * L + 6;
        let s = (t * v + ri * 11) % per; const fwd = s < L + 3; s = fwd ? s - 1.5 : per - s - 1.5;
        for (let k = 0; k < 5; k++) {
          const ss = s + (fwd ? -k : k) * 0.3;
          if (ss < 0 || ss > L) continue;
          const [x, y, a] = at(r, ss);
          if (!vis(x * T, y * T)) continue;
          ctx.save(); ctx.translate(x * T, y * T); ctx.rotate(a);
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-2.2 + 0.6, -1.1 + 0.9, 4.4, 2.2);
          ctx.fillStyle = k === 0 ? '#b03a2e' : ['#566573', '#7e5109', '#1f618d'][k % 3]; ctx.fillRect(-2.2, -1.1, 4.4, 2.2);
          ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-2.2, -1.1, 4.4, 0.6);
          ctx.restore();
        }
      });
      // เรือ
      deco.lanes.forEach((r, ri) => {
        const L = r.cum[r.cum.length - 1], v = 0.7, per = 2 * L;
        let s = (t * v + ri * 17) % per; const fwd = s < L; s = fwd ? s : per - s;
        const [x, y, a0] = at(r, s), a = fwd ? a0 : a0 + Math.PI;
        if (!vis(x * T, y * T)) return;
        ctx.save(); ctx.translate(x * T, y * T); ctx.rotate(a);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-12, -3); ctx.moveTo(-4, 0); ctx.lineTo(-12, 3); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(1, 1.5, 6, 2.2, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#34495e'; ctx.beginPath(); ctx.moveTo(6.5, 0); ctx.quadraticCurveTo(4, -2.3, -5, -2.1); ctx.lineTo(-5, 2.1); ctx.quadraticCurveTo(4, 2.3, 6.5, 0); ctx.fill();
        const cc = ['#c0392b', '#2471a3', '#d4ac0d'];
        for (let i = 0; i < 3; i++) { ctx.fillStyle = cc[(i + ri) % 3]; ctx.fillRect(-3.6 + i * 2.2, -1.4, 2, 2.8); }
        ctx.fillStyle = '#ecf0f1'; ctx.fillRect(-5, -1.3, 1.3, 2.6);
        ctx.restore();
      });
    }
    // ฝูงสัตว์ (ซูมใกล้)
    if (z >= 1.5) for (const h of deco.herds) {
      if (!vis(h.x * T, h.y * T)) continue;
      const r = IH.makeRng(h.seed);
      for (let i = 0; i < h.n; i++) {
        const bx = h.x + r.range(-0.5, 0.5) + Math.sin(t * 0.13 + i) * 0.15, by = h.y + r.range(-0.4, 0.4) + Math.cos(t * 0.11 + i * 1.7) * 0.12, a = t * 0.13 + i;
        ctx.save(); ctx.translate(bx * T, by * T); ctx.rotate(Math.cos(a) > 0 ? 0 : Math.PI);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0.4, 0.6, 1.5, 0.8, 0, 0, 7); ctx.fill();
        ctx.fillStyle = h.kind ? '#f2efe6' : ['#6b4a2b', '#3b2a1b', '#e9e4d8'][i % 3]; ctx.beginPath(); ctx.ellipse(0, 0, 1.5, 0.85, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(1.5, 0, 0.55, 0, 7); ctx.fill();
        ctx.restore();
      }
    }
  };

  // ---------- เมฆ + เงา, เครื่องบินโดยสาร, กลางคืน (วาดทับทุกอย่าง) ----------
  IH.drawSky = function (R, ctx, now) {
    const G = R.G, z = R.cam.z, t = now / 1000, Wt = G.W * T, Ht = G.H * T;
    if (!R.clouds) {
      const r = IH.makeRng(G.seed ^ 0x77);
      R.clouds = Array.from({ length: Math.round((G.W * G.H) / 700) }, () => {
        const c = document.createElement('canvas'); c.width = 256; c.height = 160;
        const x = c.getContext('2d');
        for (let i = 0; i < 14; i++) {
          const px = r.range(50, 206), py = r.range(45, 115), rr = r.range(22, 46);
          const g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.6, 'rgba(250,252,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill();
        }
        const sc = document.createElement('canvas'); sc.width = c.width; sc.height = c.height;
        const sx = sc.getContext('2d'); sx.drawImage(c, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#0a1418'; sx.fillRect(0, 0, sc.width, sc.height);
        return { c, sh: sc, x: r.range(0, Wt), y: r.range(0, Ht), s: r.range(4, 9) * T / 16, v: r.range(0.6, 1.2) };
      });
    }
    const alpha = Math.max(0.1, Math.min(0.6, (1.9 - z) * 0.42));
    for (const cl of R.clouds) {
      const w = cl.c.width / 16 * cl.s, h = cl.c.height / 16 * cl.s;
      const x = ((cl.x + t * 9 * cl.v) % (Wt + w * 2)) - w, y = cl.y + Math.sin(t * 0.05 + cl.x) * 20;
      ctx.globalAlpha = alpha * 0.35;
      ctx.drawImage(cl.sh, x + 50, y + 70, w, h); // เงาเมฆบนพื้น
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const cl of R.clouds) {
      const w = cl.c.width / 16 * cl.s, h = cl.c.height / 16 * cl.s;
      const x = ((cl.x + t * 9 * cl.v) % (Wt + w * 2)) - w, y = cl.y + Math.sin(t * 0.05 + cl.x) * 20;
      ctx.globalAlpha = alpha; ctx.drawImage(cl.c, x, y, w, h);
    }
    ctx.globalAlpha = 1;
    // เครื่องบินโดยสาร 2 ลำ บินข้ามแผนที่ ทิ้งไอพ่นเป็นทาง
    for (let k = 0; k < 2; k++) {
      const per = 70, ph = ((t + k * 35) % per) / per;
      const a = k ? 0.35 : Math.PI + 0.25, x0 = k ? -0.1 * Wt : 1.1 * Wt, y0 = Ht * (k ? 0.25 : 0.7);
      const L = Wt * 1.25, px = x0 + Math.cos(a) * L * ph, py = y0 + Math.sin(a) * L * ph;
      const tx = px - Math.cos(a) * 120, ty = py - Math.sin(a) * 120;
      const g = ctx.createLinearGradient(tx, ty, px, py); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.55)');
      ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(px, py); ctx.stroke();
      ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.fillStyle = '#f4f6f7';
      ctx.beginPath(); ctx.ellipse(0, 0, 5, 0.9, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0.8, 0); ctx.lineTo(-1.6, -4.4); ctx.lineTo(-2.4, -4.4); ctx.lineTo(-1.2, 0); ctx.lineTo(-2.4, 4.4); ctx.lineTo(-1.6, 4.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-3.8, 0); ctx.lineTo(-5, -1.8); ctx.lineTo(-5.4, -1.8); ctx.lineTo(-4.8, 0); ctx.lineTo(-5.4, 1.8); ctx.lineTo(-5, 1.8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  };

  // กลางวัน-กลางคืน: รอบละ 30 วันในเกม มืดสุดแค่พอสวย ไม่บังการเล่น + ไฟเมือง
  IH.nightLevel = function (G) { const ph = ((G.step / IH.DAY_STEPS) % 30) / 30; return Math.max(0, -Math.sin(ph * Math.PI * 2)) * 0.32; };
  IH.drawNight = function (R, ctx, n) {
    if (n < 0.01) return;
    const G = R.G, game = R.game;
    ctx.fillStyle = `rgba(10,18,48,${n})`; ctx.fillRect(R.cam.x - 50, R.cam.y - 50, R.vw / R.cam.z + 100, R.vh / R.cam.z + 100);
    ctx.globalCompositeOperation = 'lighter';
    for (const c of G.cities) {
      const x = game.cx(c.tile) * T, y = game.cy(c.tile) * T, r = (c.capital ? 2 : 1.4) * T;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,200,110,${n * 1.6})`); g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    if (R.deco) for (const v of R.deco.villages) {
      const x = v.x * T, y = v.y * T, g = ctx.createRadialGradient(x, y, 0, x, y, T * 0.8);
      g.addColorStop(0, `rgba(255,210,130,${n * 1.1})`); g.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, T * 0.8, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };
})();
