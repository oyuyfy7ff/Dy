// สร้างโลก: ภูมิประเทศจาก noise, แผ่นดินใหญ่, ประเทศ, เมือง, แหล่งทรัพยากร
(function () {
  'use strict';
  const IH = window.IH, C = IH.CONTENT;
  const COLORS = ['#e4572e', '#2e86de', '#f2c14e', '#3bb273', '#9b5de5', '#f15bb5', '#00b8a9', '#c0763a'];
  const SYL = ['กา', 'รา', 'นอ', 'ดี', 'วิ', 'ซา', 'ตอ', 'มี', 'ลู', 'เค', 'บา', 'โร', 'ฟา', 'ทิ', 'ยา', 'ซู', 'เน', 'พอ', 'คา', 'ลิ', 'โม', 'สา', 'อู', 'เวีย', 'ดอร์', 'แมร์'];
  const CSUF = ['เนีย', 'ทาน', 'แลนด์', 'สถาน', 'รัส', 'เรีย', 'วาเนีย'];
  const TSUF = ['บุรี', 'ปุระ', 'วิลล์', 'พอร์ต', 'กราด', 'เบิร์ก', ''];

  function makeName(rng, used, suffixes) {
    for (let k = 0; k < 60; k++) {
      let n = '';
      const s = 1 + rng.int(2);
      for (let i = 0; i < s; i++) n += rng.pick(SYL);
      n += rng.pick(suffixes);
      if (!used.has(n)) { used.add(n); return n; }
    }
    const n = 'ดินแดน' + used.size; used.add(n); return n;
  }

  IH.generateWorld = function (opts) {
    const seed = opts.seed >>> 0, W = opts.w, H = opts.h, NC = opts.countries;
    const rng = IH.makeRng(seed);
    const N = W * H;

    function layer(cell) {
      const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
      const g = new Float32Array(gw * gh);
      for (let i = 0; i < g.length; i++) g[i] = rng.next();
      return (x, y) => {
        const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
        const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
        return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
      };
    }
    const L = [layer(28), layer(14), layer(7), layer(3.5)];
    const M = [layer(22), layer(9)];
    // บิดพิกัดด้วย noise (domain warp) ให้ชายฝั่งเป็นอ่าว/แหลมแบบธรรมชาติ
    const WX = [layer(30), layer(11)], WY = [layer(30), layer(11)];
    // รูปร่างแผ่นดินสุ่มจากหลายก้อนรวมกัน ทุกเกมไม่ซ้ำกัน
    const blobs = [];
    const nb = 2 + rng.int(3);
    for (let k = 0; k < nb; k++) {
      const a = rng.range(0, Math.PI * 2), d = k ? rng.range(0.12, 0.26) : rng.range(0, 0.08);
      blobs.push({ x: W * (0.5 + Math.cos(a) * d), y: H * (0.5 + Math.sin(a) * d * 1.2), rx: W * rng.range(0.2, 0.31), ry: H * rng.range(0.22, 0.33), rot: rng.range(0, Math.PI) });
    }
    const clampX = (v) => Math.max(0, Math.min(W - 1, v)), clampY = (v) => Math.max(0, Math.min(H - 1, v));
    const elev = new Float32Array(N), moist = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const wx = clampX(x + (WX[0](x, y) - 0.5) * W * 0.22 + (WX[1](x, y) - 0.5) * W * 0.07);
      const wy = clampY(y + (WY[0](x, y) - 0.5) * H * 0.22 + (WY[1](x, y) - 0.5) * H * 0.07);
      const n = L[0](wx, wy) * 0.5 + L[1](wx, wy) * 0.27 + L[2](wx, wy) * 0.15 + L[3](wx, wy) * 0.08;
      let m = -1;
      for (const b of blobs) {
        const dx = wx - b.x, dy = wy - b.y, c = Math.cos(b.rot), s2 = Math.sin(b.rot);
        const u = (dx * c + dy * s2) / b.rx, v = (-dx * s2 + dy * c) / b.ry;
        m = Math.max(m, 1 - (u * u + v * v));
      }
      const bd = Math.min(x, W - 1 - x, y, H - 1 - y) / (Math.min(W, H) * 0.2), border = Math.min(1, bd * bd * (3 - 2 * Math.min(1, bd)));
      let e = n * 0.45 + Math.max(-0.8, m) * 0.8;
      e = e * border - (1 - border) * 0.6;
      elev[i] = e;
      moist[i] = M[0](x, y) * 0.65 + M[1](x, y) * 0.35;
    }
    const sorted = Float32Array.from(elev).sort();
    const sea = sorted[Math.floor(N * 0.52)];
    const landE = [];
    for (let i = 0; i < N; i++) if (elev[i] > sea) landE.push(elev[i]);
    landE.sort((a, b) => a - b);
    const hill = landE[Math.floor(landE.length * 0.86)];
    const terrain = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (elev[i] <= sea) terrain[i] = 0;
      else if (elev[i] > hill) terrain[i] = 3;
      else terrain[i] = moist[i] < 0.4 ? 4 : moist[i] > 0.58 ? 2 : 1;
    }

    // หาเกาะ/แผ่นดิน แล้วลบเกาะเล็กมาก
    const comp = new Int32Array(N).fill(-1);
    const sizes = [];
    const stack = [];
    for (let i = 0; i < N; i++) {
      if (!terrain[i] || comp[i] >= 0) continue;
      const id = sizes.length; let cnt = 0;
      comp[i] = id; stack.push(i);
      while (stack.length) {
        const t = stack.pop(); cnt++;
        const x = t % W, y = (t / W) | 0;
        const nb = [x > 0 ? t - 1 : -1, x < W - 1 ? t + 1 : -1, y > 0 ? t - W : -1, y < H - 1 ? t + W : -1];
        for (const n of nb) if (n >= 0 && terrain[n] && comp[n] < 0) { comp[n] = id; stack.push(n); }
      }
      sizes.push(cnt);
    }
    let main = 0;
    for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[main]) main = i;
    for (let i = 0; i < N; i++) if (terrain[i] && sizes[comp[i]] < 20) terrain[i] = 0;

    // เมืองหลวง: กระจายให้ห่างกันมากที่สุด
    const cands = [];
    for (let i = 0; i < N; i++) if (terrain[i] && comp[i] === main && terrain[i] !== 3) cands.push(i);
    const d2 = (a, b) => { const dx = (a % W) - (b % W), dy = ((a / W) | 0) - ((b / W) | 0); return dx * dx + dy * dy; };
    const caps = [rng.pick(cands)];
    while (caps.length < NC) {
      let best = -1, bd = -1;
      for (let k = 0; k < 500; k++) {
        const t = rng.pick(cands);
        let md = Infinity;
        for (const c of caps) md = Math.min(md, d2(t, c));
        if (md > bd) { bd = md; best = t; }
      }
      caps.push(best);
    }

    // แบ่งดินแดนด้วย Dijkstra หลายจุดเริ่ม
    const owner = new Int8Array(N).fill(-1);
    const dist = new Float32Array(N).fill(Infinity);
    const heap = new IH.Heap();
    caps.forEach((t, c) => { dist[t] = 0; heap.push(0, t * 16 + c); });
    while (heap.size) {
      const v = heap.pop(), t = v >> 4, c = v & 15;
      if (owner[t] >= 0) continue;
      owner[t] = c;
      const x = t % W, y = (t / W) | 0;
      const nb = [x > 0 ? t - 1 : -1, x < W - 1 ? t + 1 : -1, y > 0 ? t - W : -1, y < H - 1 ? t + W : -1];
      for (const n of nb) {
        if (n < 0 || !terrain[n] || comp[n] !== main || owner[n] >= 0) continue;
        const nd = dist[t] + C.terrains[terrain[n]].move + rng.next() * 0.8;
        if (nd < dist[n]) { dist[n] = nd; heap.push(nd, n * 16 + c); }
      }
    }

    // เมือง
    const usedNames = new Set();
    const cityAt = new Int16Array(N).fill(-1);
    const cities = [];
    const own = Array.from({ length: NC }, () => []);
    for (let i = 0; i < N; i++) if (owner[i] >= 0) own[owner[i]].push(i);
    for (let c = 0; c < NC; c++) {
      const chosen = [caps[c]];
      cityAt[caps[c]] = cities.length;
      cities.push({ id: cities.length, tile: caps[c], name: makeName(rng, usedNames, TSUF), capital: true, hp: 100 });
      const extra = Math.max(2, Math.min(6, Math.round(own[c].length / 170)));
      for (let e = 0; e < extra; e++) {
        let best = -1, bd = 36;
        for (let k = 0; k < 300; k++) {
          const t = rng.pick(own[c]);
          if (terrain[t] === 3) continue;
          let md = Infinity;
          for (const s of chosen) md = Math.min(md, d2(t, s));
          if (md > bd) { bd = md; best = t; }
        }
        if (best < 0) break;
        chosen.push(best);
        cityAt[best] = cities.length;
        cities.push({ id: cities.length, tile: best, name: makeName(rng, usedNames, TSUF), capital: false, hp: 100 });
      }
    }

    // แหล่งทรัพยากร 1 = โลหะ, 2 = น้ำมัน
    const deposit = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (!terrain[i] || cityAt[i] >= 0) continue;
      const r = rng.next();
      if (terrain[i] === 3 && r < 0.14) deposit[i] = 1;
      else if (terrain[i] === 4 && r < 0.09) deposit[i] = 2;
      else if ((terrain[i] === 1 || terrain[i] === 2) && r < 0.012) deposit[i] = 1;
      else if (terrain[i] === 1 && r > 0.988) deposit[i] = 2;
    }
    for (let c = 0; c < NC; c++) {
      for (const kind of [1, 2]) {
        let has = 0;
        for (const t of own[c]) if (deposit[t] === kind) has++;
        for (let k = has; k < 2; k++) {
          for (let tries = 0; tries < 50; tries++) {
            const t = rng.pick(own[c]);
            if (cityAt[t] < 0 && !deposit[t]) { deposit[t] = kind; break; }
          }
        }
      }
    }

    const countries = caps.map((t, c) => ({
      id: c, name: makeName(rng, usedNames, CSUF), color: COLORS[c % COLORS.length], capital: t,
      ai: c !== opts.player || !!opts.allAi, alive: true,
      res: Object.assign({}, C.start), income: { money: 0, food: 0, metal: 0, oil: 0 },
      stock: { DRONE: 0, MISSILE: 0, JET: 0 }, queue: [], shortage: {},
    }));

    return {
      version: 1, seed, W, H, N: NC, player: opts.player, difficulty: opts.difficulty || 'normal',
      terrain, elev, moist, deposit, owner, cityAt, bldAt: new Int32Array(N).fill(-1),
      countries, cities, buildings: {}, units: [], projectiles: [],
      war: new Uint8Array(NC * NC), truce: new Int32Array(NC * NC), warStart: new Int32Array(NC * NC),
      pending: [], nextId: 1, step: 0, day: 0, over: null,
      rngState: (rng.getState() ^ 0x5bd1e995) | 0,
    };
  };
})();
