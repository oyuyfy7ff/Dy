// การวาดแผนที่แบบเลเยอร์ซ้อน (สไตล์แผนที่จริง โค้งมน):
// ภูมิประเทศ (เกลี่ยด้วย spline + แสงเงาตามความสูง) -> ดินแดน (ขอบโค้ง) -> หลุมระเบิด -> เมือง/อาคาร -> หน่วย -> กระสุน -> เอฟเฟกต์ -> ป้ายชื่อ
(function () {
  'use strict';
  const IH = window.IH, C = IH.CONTENT, T = IH.T;
  const OS = 10; // พิกเซลภูมิประเทศต่อช่อง
  const OT = 6; // พิกเซลดินแดนต่อช่อง
  const BL = C.buildings, UN = C.units, WP = C.weapons;

  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const shadeHex = (h, f) => { const [r, g, b] = rgb(h); const c = (v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))); return `rgb(${c(r)},${c(g)},${c(b)})`; };
  const BCOL = { AIRFIELD: '#5f7f9a', FARM: '#c9a93a', MINE: '#7d8794', OILWELL: '#3c3f46', FACTORY: '#a8693f', BARRACKS: '#5f7a3e', ARMS: '#4f5d6c', AIRBASE: '#3f6f93', SILO: '#6a4f86', AA: '#9a3b3b' };

  // น้ำหนัก spline 4 จุดต่อพิกเซลย่อย: cr = Catmull-Rom (ผ่านจุดจริง), bs = B-spline (เนียน)
  function kernels(os) {
    const out = [];
    for (let s = 0; s < os; s++) {
      const u = (s + 0.5) / os - 0.5, i0 = Math.floor(u), f = u - i0, f2 = f * f, f3 = f2 * f;
      out.push({
        o: i0 - 1,
        cr: [(-f3 + 2 * f2 - f) / 2, (3 * f3 - 5 * f2 + 2) / 2, (-3 * f3 + 4 * f2 + f) / 2, (f3 - f2) / 2],
        bs: [(1 - f) ** 3 / 6, (3 * f3 - 6 * f2 + 4) / 6, (-3 * f3 + 3 * f2 + 3 * f + 1) / 6, f3 / 6],
      });
    }
    return out;
  }
  function upsample(src, W, H, os, kind, K) {
    const OW = W * os, OH = H * os;
    const tmp = new Float32Array(OW * H);
    for (let y = 0; y < H; y++) {
      const row = y * W;
      for (let tx = 0; tx < W; tx++) for (let s = 0; s < os; s++) {
        const k = K[s], w = k[kind];
        let acc = 0;
        for (let j = 0; j < 4; j++) { let xi = tx + k.o + j; xi = xi < 0 ? 0 : xi >= W ? W - 1 : xi; acc += w[j] * src[row + xi]; }
        tmp[y * OW + tx * os + s] = acc;
      }
    }
    const out = new Float32Array(OW * OH);
    for (let ty = 0; ty < H; ty++) for (let s = 0; s < os; s++) {
      const k = K[s], w = k[kind], oy = (ty * os + s) * OW;
      const r = [0, 1, 2, 3].map((j) => { let yi = ty + k.o + j; yi = yi < 0 ? 0 : yi >= H ? H - 1 : yi; return yi * OW; });
      for (let x = 0; x < OW; x++) out[oy + x] = w[0] * tmp[r[0] + x] + w[1] * tmp[r[1] + x] + w[2] * tmp[r[2] + x] + w[3] * tmp[r[3] + x];
    }
    return out;
  }
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const lerp = (a, b, t) => a + (b - a) * t;

  class Renderer {
    constructor(cv) {
      this.cv = cv; this.ctx = cv.getContext('2d');
      this.cam = { x: 0, y: 0, z: 1 };
      this.fx = []; this.decals = []; this.trails = new Map();
      this.selected = new Set(); this.mode = null; this.hover = -1; this.box = null; this.marker = null;
      this.resize();
      addEventListener('resize', () => this.resize());
    }
    resize() {
      this.dpr = Math.min(2, devicePixelRatio || 1);
      this.cv.width = (innerWidth * this.dpr) | 0; this.cv.height = (innerHeight * this.dpr) | 0;
      this.cv.style.width = innerWidth + 'px'; this.cv.style.height = innerHeight + 'px';
      if (this.G) this.clampCam();
    }
    get vw() { return this.cv.width / this.dpr; }
    get vh() { return this.cv.height / this.dpr; }

    setGame(game) {
      this.game = game; this.G = game.G;
      this.fx = []; this.decals = []; this.trails.clear(); this.selected.clear(); this.mode = null;
      this.uAng = new Map(); this.aaAng = new Map(); this.uTrack = new Map(); this.clouds = null;
      this.buildTerrain();
      this.setupTerritory();
      game.on('territory', (tiles) => this.markTerritory(tiles));
      game.on('fx', (e) => this.addFx(e));
    }

    // ---------- camera ----------
    minZoom() { return Math.min(this.vw / (this.G.W * T), this.vh / (this.G.H * T)) * 0.9; }
    clampCam() {
      const W = this.G.W * T, H = this.G.H * T;
      this.cam.z = Math.max(this.minZoom(), Math.min(3, this.cam.z));
      const vw = this.vw / this.cam.z, vh = this.vh / this.cam.z, m = 70 / this.cam.z;
      // ไม่ให้เลื่อนเลยขอบแผนที่ (ยกเว้นระยะเผื่อแถบเมนู) ถ้าแผนที่เล็กกว่าจอให้อยู่กลาง
      this.cam.x = vw >= W ? (W - vw) / 2 : Math.max(-m, Math.min(W - vw + m, this.cam.x));
      this.cam.y = vh >= H ? (H - vh) / 2 : Math.max(-m, Math.min(H - vh + m, this.cam.y));
    }
    centerOn(t, z) {
      if (z) this.cam.z = z;
      this.cam.x = ((t % this.G.W) + 0.5) * T - this.vw / 2 / this.cam.z;
      this.cam.y = (((t / this.G.W) | 0) + 0.5) * T - this.vh / 2 / this.cam.z;
      this.clampCam();
    }
    zoomAt(sx, sy, f) {
      const w = this.s2w(sx, sy);
      this.cam.z = Math.max(this.minZoom(), Math.min(3, this.cam.z * f));
      this.cam.x = w.x - sx / this.cam.z; this.cam.y = w.y - sy / this.cam.z;
      this.clampCam();
    }
    pan(dx, dy) { this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; this.clampCam(); }
    s2w(sx, sy) { return { x: sx / this.cam.z + this.cam.x, y: sy / this.cam.z + this.cam.y }; }
    w2s(wx, wy) { return { x: (wx - this.cam.x) * this.cam.z, y: (wy - this.cam.y) * this.cam.z }; }

    // ---------- ภูมิประเทศ ----------
    buildTerrain() {
      const G = this.G, W = G.W, H = G.H, N = W * H;
      const K = kernels(OS);
      const cd = new Float32Array(N).fill(9);
      let frontier = [];
      for (let t = 0; t < N; t++) if (G.terrain[t]) { cd[t] = 0; frontier.push(t); }
      for (let k = 1; k < 9; k++) {
        const next = [];
        for (const t of frontier) {
          const tx = t % W, ty = (t / W) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = tx + dx, ny = ty + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const n = ny * W + nx;
            if (cd[n] > k) { cd[n] = k; next.push(n); }
          }
        }
        frontier = next;
      }
      let emin = Infinity, emax = -Infinity;
      for (let t = 0; t < N; t++) if (G.terrain[t]) { emin = Math.min(emin, G.elev[t]); emax = Math.max(emax, G.elev[t]); }
      // ---- ข้อมูลต่อช่อง: บก/น้ำ, ความสูง, ความลึก, ความชื้น, น้ำหนักแต่ละไบโอม ----
      const vF = new Float32Array(N), eF = new Float32Array(N), dF = new Float32Array(N), mF = new Float32Array(N);
      const wF = [1, 2, 3, 4].map(() => new Float32Array(N)); // ทุ่ง, ป่า, ภูเขา, ทะเลทราย
      for (let t = 0; t < N; t++) {
        const tr = G.terrain[t];
        vF[t] = tr ? 1 : -1;
        eF[t] = tr ? (G.elev[t] - emin) / (emax - emin + 1e-6) : 0;
        dF[t] = tr ? 0 : cd[t];
        mF[t] = G.moist ? G.moist[t] : 0.5;
        if (tr) wF[tr - 1][t] = 1;
        else { // ใต้น้ำ: ให้น้ำหนักตามช่องบกข้างๆ เพื่อไม่ให้สีริมฝั่งเพี้ยน
          const tx = t % W, ty = (t / W) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = tx + dx, ny = ty + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && G.terrain[ny * W + nx]) wF[G.terrain[ny * W + nx] - 1][t] += 0.25; }
        }
      }
      const V = upsample(vF, W, H, OS, 'cr', K), E = upsample(eF, W, H, OS, 'bs', K), D = upsample(dF, W, H, OS, 'bs', K), Mo = upsample(mF, W, H, OS, 'bs', K);
      const WB = wF.map((f) => upsample(f, W, H, OS, 'bs', K));
      this.landV = V;
      const OW = W * OS, OH = H * OS, NP = OW * OH;
      // ---- noise ละเอียดระดับพิกเซล (value noise หลายชั้น) ----
      const seed = G.seed | 0;
      const h2 = (x, y) => { let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
      const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const a = h2(ix, iy), b2 = h2(ix + 1, iy), c2 = h2(ix, iy + 1), d2 = h2(ix + 1, iy + 1); return a + (b2 - a) * sx + (c2 - a) * sy + (a - b2 - c2 + d2) * sx * sy; };
      const fbm = (x, y) => vn(x / 40, y / 40) * 0.45 + vn(x / 18, y / 18) * 0.28 + vn(x / 8, y / 8) * 0.17 + vn(x / 3.5, y / 3.5) * 0.1;
      const HT = new Float32Array(NP), DET = new Float32Array(NP), CAN = new Float32Array(NP);
      for (let py = 0; py < OH; py++) for (let px = 0; px < OW; px++) {
        const i = py * OW + px, f = fbm(px, py), can = vn(px / 2.2, py / 2.2) * 0.6 + vn(px / 5, py / 5) * 0.4;
        DET[i] = f; CAN[i] = can;
        // ความสูงสำหรับแสงเงา: ภาพรวม + รายละเอียดภูเขา (ridge) + เรือนยอดไม้
        const ridge = 1 - Math.abs(vn(px / 14, py / 14) * 2 - 1);
        HT[i] = E[i] * 1.2 + WB[2][i] * (ridge * 0.45 + f * 0.25) + WB[1][i] * can * 0.05 + f * 0.06;
      }
      const c = document.createElement('canvas'); c.width = OW; c.height = OH;
      const x = c.getContext('2d');
      const img = x.createImageData(OW, OH), d = img.data;
      const SHALLOW = [74, 160, 172], DEEP = [14, 44, 86], BEACH = [228, 214, 168];
      for (let py = 0; py < OH; py++) for (let px = 0; px < OW; px++) {
        const i = py * OW + px, v = V[i], f = DET[i];
        let r, g, b;
        if (v > 0) {
          const e = E[i], mo = Mo[i], can = CAN[i];
          // สีแต่ละไบโอม
          const lush = Math.max(0, Math.min(1, (mo - 0.35) * 2.2 + (f - 0.5) * 0.8));
          const pr = lerp(182, 104, lush), pg = lerp(172, 150, lush), pb = lerp(100, 70, lush); // ทุ่งหญ้า แห้ง->เขียว
          const fd = can > 0.55 ? 0.78 : 1.0;
          const fr = lerp(40, 66, f) * fd, fg = lerp(74, 108, f) * fd, fb = lerp(38, 56, f) * fd; // ป่า มีเรือนยอด
          const rk = Math.max(0, Math.min(1, f * 1.4 - 0.2));
          const hr = lerp(112, 168, rk), hg = lerp(100, 150, rk), hb = lerp(86, 120, rk); // หินภูเขา
          const rip = Math.sin(px * 0.32 + f * 9 + py * 0.06) * 0.045;
          const dr = 224 * (1 + rip), dg = 198 * (1 + rip), db = 142 * (1 + rip); // ทะเลทราย มีลอนทราย
          let w0 = WB[0][i], w1 = WB[1][i], w2 = WB[2][i], w3 = WB[3][i]; const ws = w0 + w1 + w2 + w3 || 1; w0 /= ws; w1 /= ws; w2 /= ws; w3 /= ws;
          r = pr * w0 + fr * w1 + hr * w2 + dr * w3; g = pg * w0 + fg * w1 + hg * w2 + dg * w3; b = pb * w0 + fb * w1 + hb * w2 + db * w3;
          // แสงเงาจากความสูงละเอียด (แสงมาจากทิศตะวันตกเฉียงเหนือ)
          const xl = px > 0 ? i - 1 : i, xr = px < OW - 1 ? i + 1 : i, yu = py > 0 ? i - OW : i, yd = py < OH - 1 ? i + OW : i;
          let sh = 1 + (HT[xl] - HT[xr] + HT[yu] - HT[yd]) * 9;
          sh = sh < 0.58 ? 0.58 : sh > 1.38 ? 1.38 : sh;
          const tone = (0.92 + e * 0.12 + (f - 0.5) * 0.12) * sh;
          r *= tone; g *= tone; b *= tone;
          if (v < 0.4) { const k = (1 - v / 0.4) * 0.72 * (1 - w2 * 0.6); r = lerp(r, BEACH[0], k); g = lerp(g, BEACH[1], k); b = lerp(b, BEACH[2], k); }
          const snow = e + (f - 0.5) * 0.12 + w2 * 0.05;
          if (snow > 0.91 && w2 > 0.4) { const k = Math.min(1, (snow - 0.91) / 0.06) * 0.9 * w2; r = lerp(r, 246 * sh, k); g = lerp(g, 248 * sh, k); b = lerp(b, 252 * sh, k); }
        } else {
          const t = Math.min(1, D[i] / 6) ** 0.7;
          r = lerp(SHALLOW[0], DEEP[0], t); g = lerp(SHALLOW[1], DEEP[1], t); b = lerp(SHALLOW[2], DEEP[2], t);
          const k = 0.94 + f * 0.12;
          r *= k; g *= k; b *= k;
          if (v > -0.16) { const fo = (1 + v / 0.16) * 0.5; r = lerp(r, 232, fo); g = lerp(g, 244, fo); b = lerp(b, 244, fo); }
        }
        const p = i * 4;
        d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      this.deco = IH.buildWorldDeco(G);
      IH.drawWorldStatic(x, this.deco, OS);
      this.decorate(x, eF);
      this.terrainCanvas = c;
    }

    decorate(x, eF) {
      const G = this.G, W = G.W, H = G.H, OW = W * OS;
      const rng = IH.makeRng(G.seed ^ 0x51ed27);
      const landAt = (px, py) => { const ix = px | 0, iy = py | 0; return ix >= 0 && iy >= 0 && ix < OW && iy < H * OS && this.landV[iy * OW + ix] > 0.25; };
      const items = [];
      for (let t = 0; t < W * H; t++) {
        const tr = G.terrain[t], tx = t % W, ty = (t / W) | 0;
        if (G.cityAt[t] >= 0) continue;
        if (this.deco && this.deco.busy[t]) continue; // ถนน/แม่น้ำ/ราง ไม่ต้องมีต้นไม้ทับ
        if (tr === 2 && rng.next() < 0.25) items.push({ k: 'tree', x: (tx + rng.next()) * OS, y: (ty + rng.next()) * OS, r: OS * (0.12 + rng.next() * 0.08), c: rng.next() });
        else if (tr === 1 && rng.next() < 0.06) items.push({ k: 'tree', x: (tx + rng.next()) * OS, y: (ty + rng.next()) * OS, r: OS * 0.13, c: rng.next() });
        else if (false) items.push({ k: 'peak', x: (tx + 0.3 + rng.next() * 0.4) * OS, y: (ty + 0.55 + rng.next() * 0.3) * OS, s: OS * (0.75 + rng.next() * 0.4), snow: eF[t] > 0.8 });
        else if (false) items.push({ k: 'dune', x: (tx + rng.next()) * OS, y: (ty + rng.next()) * OS });
      }
      for (const ct of G.cities) {
        const cx = ((ct.tile % W) + 0.5) * OS, cy = (((ct.tile / W) | 0) + 0.5) * OS;
        const n = ct.capital ? 26 : 16, rad = OS * (ct.capital ? 1.3 : 0.95);
        items.push({ k: 'road', x: cx, y: cy - 0.01, rad, a: rng.next() * Math.PI });
        for (let i = 0; i < n; i++) {
          const a = rng.next() * Math.PI * 2, rr = Math.sqrt(rng.next()) * rad;
          items.push({ k: 'roof', x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.85, w: OS * (0.14 + rng.next() * 0.12), h: OS * (0.12 + rng.next() * 0.1), c: rng.next() });
        }
      }
      items.sort((a, b) => a.y - b.y);
      for (const it of items) {
        if (!landAt(it.x, it.y)) continue;
        if (it.k === 'tree') {
          x.fillStyle = 'rgba(10,25,8,0.28)'; x.beginPath(); x.ellipse(it.x + it.r * 0.45, it.y + it.r * 0.55, it.r, it.r * 0.75, 0, 0, 7); x.fill();
          const g = x.createRadialGradient(it.x - it.r * 0.35, it.y - it.r * 0.4, it.r * 0.1, it.x, it.y, it.r);
          const base = it.c < 0.5 ? [46, 92, 42] : [58, 104, 48];
          g.addColorStop(0, `rgb(${base[0] + 45},${base[1] + 50},${base[2] + 30})`); g.addColorStop(1, `rgb(${base[0]},${base[1]},${base[2]})`);
          x.fillStyle = g; x.beginPath(); x.arc(it.x, it.y, it.r, 0, 7); x.fill();
        } else if (it.k === 'peak') {
          const s = it.s, top = it.y - s * 0.8;
          x.fillStyle = 'rgba(40,30,20,0.25)'; x.beginPath(); x.moveTo(it.x, top); x.lineTo(it.x + s * 0.75, it.y + 1); x.lineTo(it.x + s * 0.1, it.y + 1); x.fill();
          x.fillStyle = '#b9a98a'; x.beginPath(); x.moveTo(it.x, top); x.quadraticCurveTo(it.x - s * 0.2, it.y - s * 0.35, it.x - s * 0.55, it.y); x.lineTo(it.x, it.y); x.closePath(); x.fill();
          x.fillStyle = '#7f6d52'; x.beginPath(); x.moveTo(it.x, top); x.quadraticCurveTo(it.x + s * 0.2, it.y - s * 0.35, it.x + s * 0.55, it.y); x.lineTo(it.x, it.y); x.closePath(); x.fill();
          if (it.snow) { x.fillStyle = '#f4f6f8'; x.beginPath(); x.moveTo(it.x, top); x.lineTo(it.x - s * 0.17, top + s * 0.25); x.quadraticCurveTo(it.x, top + s * 0.18, it.x + s * 0.17, top + s * 0.25); x.closePath(); x.fill(); }
        } else if (it.k === 'dune') {
          x.strokeStyle = 'rgba(150,120,70,0.35)'; x.lineWidth = 1; x.beginPath(); x.arc(it.x, it.y + OS * 0.3, OS * 0.35, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
        } else if (it.k === 'road') {
          x.strokeStyle = 'rgba(120,110,95,0.55)'; x.lineWidth = 1.2; x.lineCap = 'round';
          for (let i = 0; i < 3; i++) { const a = it.a + (i * Math.PI) / 3; x.beginPath(); x.moveTo(it.x - Math.cos(a) * it.rad * 1.1, it.y - Math.sin(a) * it.rad); x.lineTo(it.x + Math.cos(a) * it.rad * 1.1, it.y + Math.sin(a) * it.rad); x.stroke(); }
        } else if (it.k === 'roof') {
          x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(it.x - it.w / 2 + 0.6, it.y - it.h / 2 + 0.8, it.w, it.h);
          x.fillStyle = it.c < 0.45 ? '#c46a4a' : it.c < 0.8 ? '#d8d2c4' : '#8f98a3';
          x.fillRect(it.x - it.w / 2, it.y - it.h / 2, it.w, it.h);
        }
      }
      for (let t = 0; t < W * H; t++) {
        const dp = G.deposit[t];
        if (!dp) continue;
        const cx = ((t % W) + 0.5) * OS, cy = (((t / W) | 0) + 0.5) * OS, r = OS * 0.19;
        x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(cx + 1, cy + 1.5, r, r * 0.8, 0, 0, 7); x.fill();
        const g = x.createRadialGradient(cx - r * 0.4, cy - r * 0.4, 0, cx, cy, r);
        if (dp === 1) { g.addColorStop(0, '#f2f5f9'); g.addColorStop(1, '#78828f'); }
        else { g.addColorStop(0, '#6a6f7a'); g.addColorStop(1, '#0d0e11'); }
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 0.9; x.stroke();
      }
    }

    // ---------- ดินแดน (ขอบโค้ง วาดใหม่เฉพาะส่วนที่เปลี่ยน) ----------
    setupTerritory() {
      const G = this.G, W = G.W, H = G.H;
      this.KT = kernels(OT);
      const vF = new Float32Array(W * H);
      for (let t = 0; t < W * H; t++) vF[t] = G.terrain[t] ? 1 : -1;
      const V = upsample(vF, W, H, OT, 'cr', this.KT);
      const OW = W * OT, OH = H * OT;
      this.tLand = new Uint8Array(OW * OH);
      for (let i = 0; i < V.length; i++) this.tLand[i] = V[i] > 0 ? 1 : 0;
      this.tOwn = new Int16Array(OW * OH).fill(-2);
      this.terrCanvas = document.createElement('canvas'); this.terrCanvas.width = OW; this.terrCanvas.height = OH;
      this.tctx = this.terrCanvas.getContext('2d');
      this.tImg = this.tctx.createImageData(OW, OH);
      this.tCol = G.countries.map((c) => rgb(c.color));
      this.tDirty = { full: true };
      this.lastTerr = 0;
      const offs = [];
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const d = Math.hypot(dx, dy); if (d > 0 && d <= 3.2) offs.push([dx, dy, d]); }
      offs.sort((a, b) => a[2] - b[2]);
      this.tOffs = offs;
    }
    // tiles: รายการช่องที่เปลี่ยนเจ้าของ / null = วาดใหม่ทั้งหมด / undefined = เปลี่ยนแค่สถานะสงคราม (ลงสีใหม่)
    markTerritory(tiles) {
      const d = this.tDirty || (this.tDirty = {});
      if (tiles === null) { d.full = true; return; }
      if (tiles === undefined) { d.recolor = true; return; }
      const W = this.G.W;
      d.cells = d.cells || new Set();
      for (const t of tiles) d.cells.add((((t / W) | 0) >> 3) * 1024 + ((t % W) >> 3));
    }
    redrawTerritory() {
      const G = this.G, W = G.W, H = G.H, d = this.tDirty;
      this.tDirty = null;
      if (d.full) { this.terrOwners(0, 0, W - 1, H - 1); this.terrColors(0, 0, W - 1, H - 1); return; }
      if (d.cells) for (const key of d.cells) {
        const cy = (key / 1024) | 0, cx = key % 1024;
        const x0 = cx * 8, y0 = cy * 8, x1 = Math.min(W - 1, x0 + 7), y1 = Math.min(H - 1, y0 + 7);
        this.terrOwners(x0, y0, x1, y1);
        if (!d.recolor) this.terrColors(x0, y0, x1, y1);
      }
      if (d.recolor) this.terrColors(0, 0, W - 1, H - 1);
    }
    // 1) เจ้าของต่อพิกเซล: โหวตแบบ B-spline จาก 4x4 ช่องรอบๆ ทำให้ขอบเป็นเส้นโค้ง
    terrOwners(x0, y0, x1, y1) {
      const G = this.G, W = G.W, H = G.H, OW = W * OT, OH = H * OT, K = this.KT, own = this.tOwn, land = this.tLand;
      const ox0 = Math.max(0, (x0 - 2) * OT), ox1 = Math.min(OW, (x1 + 3) * OT), oy0 = Math.max(0, (y0 - 2) * OT), oy1 = Math.min(OH, (y1 + 3) * OT);
      const vid = new Int16Array(16), vw = new Float32Array(16);
      for (let py = oy0; py < oy1; py++) {
        const ty = (py / OT) | 0, ky = K[py - ty * OT];
        for (let px = ox0; px < ox1; px++) {
          const i = py * OW + px;
          if (!land[i]) { own[i] = -2; continue; }
          const tx = (px / OT) | 0, kx = K[px - tx * OT];
          let n = 0;
          for (let j = 0; j < 4; j++) {
            let yi = ty + ky.o + j; yi = yi < 0 ? 0 : yi >= H ? H - 1 : yi;
            const wy = ky.bs[j];
            for (let k = 0; k < 4; k++) {
              let xi = tx + kx.o + k; xi = xi < 0 ? 0 : xi >= W ? W - 1 : xi;
              const t = yi * W + xi;
              if (!G.terrain[t]) continue;
              const o = G.owner[t], w = wy * kx.bs[k];
              let m = 0;
              while (m < n && vid[m] !== o) m++;
              if (m === n) { vid[n] = o; vw[n] = w; n++; } else vw[m] += w;
            }
          }
          let best = -1, bw = -1;
          for (let m = 0; m < n; m++) if (vw[m] > bw) { bw = vw[m]; best = vid[m]; }
          own[i] = best;
        }
      }
    }
    // 2) สี: พื้นโปร่ง + เรืองใกล้ขอบ + เส้นขอบ + แนวรบสีแดง
    terrColors(x0, y0, x1, y1) {
      const G = this.G, W = G.W, H = G.H, OW = W * OT, OH = H * OT, own = this.tOwn;
      const cx0 = Math.max(0, (x0 - 3) * OT), cx1 = Math.min(OW, (x1 + 4) * OT), cy0 = Math.max(0, (y0 - 3) * OT), cy1 = Math.min(OH, (y1 + 4) * OT);
      const data = this.tImg.data, game = this.game, offs = this.tOffs, col = this.tCol;
      for (let py = cy0; py < cy1; py++) for (let px = cx0; px < cx1; px++) {
        const i = py * OW + px, p = i * 4, o = own[i];
        if (o < 0) { data[p + 3] = 0; continue; }
        const c = col[o];
        let border = false, war = false;
        const nb0 = px > 0 ? own[i - 1] : -2, nb1 = px < OW - 1 ? own[i + 1] : -2, nb2 = py > 0 ? own[i - OW] : -2, nb3 = py < OH - 1 ? own[i + OW] : -2;
        if (nb0 !== o && nb0 !== -2) { border = true; if (game.atWar(o, nb0)) war = true; }
        if (nb1 !== o && nb1 !== -2) { border = true; if (game.atWar(o, nb1)) war = true; }
        if (nb2 !== o && nb2 !== -2) { border = true; if (game.atWar(o, nb2)) war = true; }
        if (nb3 !== o && nb3 !== -2) { border = true; if (game.atWar(o, nb3)) war = true; }
        if (war) { data[p] = 255; data[p + 1] = 64; data[p + 2] = 48; data[p + 3] = 255; continue; }
        if (border) { data[p] = c[0] * 0.8; data[p + 1] = c[1] * 0.8; data[p + 2] = c[2] * 0.8; data[p + 3] = 245; continue; }
        let a = 0.2, glowWar = false;
        for (let k = 0; k < offs.length; k++) {
          const qx = px + offs[k][0], qy = py + offs[k][1];
          if (qx < 0 || qy < 0 || qx >= OW || qy >= OH) continue;
          const oq = own[qy * OW + qx];
          if (oq !== o && oq !== -2) { a += ((3.6 - offs[k][2]) / 3.6) * 0.45; glowWar = game.atWar(o, oq); break; }
        }
        data[p] = glowWar ? Math.min(255, c[0] * 0.6 + 110) : c[0]; data[p + 1] = glowWar ? c[1] * 0.6 + 20 : c[1]; data[p + 2] = glowWar ? c[2] * 0.6 + 15 : c[2];
        data[p + 3] = a * 255;
      }
      this.tctx.putImageData(this.tImg, 0, 0, cx0, cy0, cx1 - cx0, cy1 - cy0);
    }

    // ---------- เอฟเฟกต์ ----------
    addFx(e) {
      const now = performance.now();
      const dur = { blast: 1100, destroyed: 1500, intercept: 500, aa_fire: 170, death: 700, launch: 600 }[e.type] || 500;
      this.fx.push(Object.assign({ t0: now, dur, seed: Math.random() }, e));
      if (e.type === 'aa_fire') (this.aaAng || (this.aaAng = new Map())).set(Math.floor(e.y0) * this.G.W + Math.floor(e.x0), Math.atan2(e.y1 - e.y0, e.x1 - e.x0));
      if (e.type === 'blast' || e.type === 'destroyed') {
        this.decals.push({ x: e.x, y: e.y, r: e.type === 'destroyed' ? 0.75 : (e.r || 1) * 0.5 });
        if (this.decals.length > 300) this.decals.shift();
      }
      if (this.fx.length > 400) this.fx.splice(0, this.fx.length - 400);
    }

    // ---------- เฟรม ----------
    draw(now) {
      const ctx = this.ctx, G = this.G, game = this.game;
      if (!G) return;
      if (this.tDirty && now - this.lastTerr > 120) { this.redrawTerritory(); this.lastTerr = now; }
      const dpr = this.dpr, z = this.cam.z * dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#10305c'; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
      ctx.setTransform(z, 0, 0, z, -this.cam.x * z, -this.cam.y * z);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(this.terrainCanvas, 0, 0, G.W * T, G.H * T);
      ctx.imageSmoothingQuality = 'low'; // ภาพย่อยจำนวนมาก ใช้คุณภาพเร็วกว่า
      if (this.cam.z > 1.3) {
        if (!this.grain) {
          const gc = document.createElement('canvas'); gc.width = gc.height = 64; const gx = gc.getContext('2d'); const r = IH.makeRng(7);
          for (let i = 0; i < 900; i++) { gx.fillStyle = r.next() < 0.5 ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.45)'; gx.fillRect(r.int(64), r.int(64), 1, 1); }
          this.grain = ctx.createPattern(gc, 'repeat');
        }
        ctx.save(); ctx.globalAlpha = Math.min(0.35, (this.cam.z - 1.3) * 0.4); ctx.fillStyle = this.grain; ctx.scale(0.25, 0.25); ctx.fillRect(0, 0, G.W * T * 4, G.H * T * 4); ctx.restore();
      }
      ctx.drawImage(this.terrCanvas, 0, 0, G.W * T, G.H * T);
      const v = { x0: this.cam.x - T * 2, y0: this.cam.y - T * 2, x1: this.cam.x + this.vw / this.cam.z + T * 2, y1: this.cam.y + this.vh / this.cam.z + T * 2 };
      const vis = (wx, wy) => wx >= v.x0 && wx <= v.x1 && wy >= v.y0 && wy <= v.y1;

      for (const d of this.decals) {
        if (!vis(d.x * T, d.y * T)) continue;
        const g = ctx.createRadialGradient(d.x * T, d.y * T, 0, d.x * T, d.y * T, d.r * T);
        g.addColorStop(0, 'rgba(25,18,12,0.55)'); g.addColorStop(0.7, 'rgba(45,32,20,0.3)'); g.addColorStop(1, 'rgba(45,32,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x * T, d.y * T, d.r * T, 0, 7); ctx.fill();
      }

      IH.drawWorldLive(this, ctx, now, vis);
      const detail = this.cam.z >= 1.45;
      if (detail) this.drawTracks(ctx, now, vis);
      this.drawOverlaysUnder(ctx);

      for (const city of G.cities) {
        const wx = game.cx(city.tile) * T, wy = game.cy(city.tile) * T;
        if (vis(wx, wy)) { this.drawCity(ctx, city, wx, wy); if (city.hp < 60) this.burn(ctx, wx, wy, city.hp / 100, now, city.id); }
      }
      const fdt = Math.min(0.1, (now - (this.lastFrame || now)) / 1000); this.lastFrame = now;
      for (const id in G.buildings) {
        const b = G.buildings[id];
        const wx = game.cx(b.tile) * T, wy = game.cy(b.tile) * T;
        if (!vis(wx, wy)) continue;
        if (detail) this.drawBuildingModel(ctx, b, wx, wy, now); else this.drawBuilding(ctx, b, wx, wy);
        const hf = b.hp / BL[b.type].hp;
        if (hf < 0.6 && b.progress >= 1) this.burn(ctx, wx, wy, hf, now, b.id);
      }

      if (this.selected.size) {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -now / 60; ctx.lineCap = 'round';
        for (const u of G.units) {
          if (!this.selected.has(u.id) || !u.path || !u.path.length) continue;
          ctx.beginPath(); ctx.moveTo(u.x * T, u.y * T);
          for (const t of u.path) ctx.lineTo(game.cx(t) * T, game.cy(t) * T);
          ctx.stroke();
          const last = u.path[u.path.length - 1];
          ctx.setLineDash([]); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(game.cx(last) * T, game.cy(last) * T, 2.5, 0, 7); ctx.fill(); ctx.setLineDash([4, 4]);
        }
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }

      const blink = ((now / 90) | 0) % 3 === 0;
      if (this.uAng && (!this.pruneT || now - this.pruneT > 5000)) { this.pruneT = now; for (const [id, st] of this.uAng) if (now - st.seen > 3000) this.uAng.delete(id); }
      for (const u of G.units) {
        const wx = u.x * T, wy = u.y * T;
        if (!vis(wx, wy)) continue;
        if (u.eng && blink && u.fx !== undefined) {
          ctx.strokeStyle = 'rgba(255,225,120,0.85)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(u.fx * T + (Math.random() - 0.5) * 6, u.fy * T + (Math.random() - 0.5) * 6); ctx.stroke();
        }
        if (detail) this.drawUnitModel(ctx, u, wx, wy, G.countries[u.owner].color, fdt, now);
        else this.drawUnit(ctx, u.type, wx, wy, G.countries[u.owner].color, u.hp / UN[u.type].hp, this.selected.has(u.id), now);
      }

      if (this.marker && now - this.marker.t0 < 700) {
        const k = (now - this.marker.t0) / 700;
        ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(this.marker.x * T, this.marker.y * T, T * (0.3 + k * 0.9), 0, 7); ctx.stroke();
      }

      this.drawProjectiles(ctx);
      this.drawFx(ctx, now);
      if (this.cam.z < 1.8) IH.drawSky(this, ctx, now);
      IH.drawNight(this, ctx, IH.nightLevel(G));
      this.drawOverlaysOver(ctx);

      // ---- ป้ายชื่อ (พิกัดหน้าจอ) ----
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (this.cam.z < 1.7 && game.cache.cent) {
        const fs = Math.max(15, Math.min(30, 24 * this.cam.z + 6));
        ctx.font = `600 ${fs}px Kanit, system-ui, sans-serif`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
        for (const co of G.countries) {
          const c = game.cache.cent[co.id];
          if (!c || !co.alive) continue;
          const s = this.w2s(c[0] * T, c[1] * T);
          ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(10,15,25,0.35)'; ctx.strokeText(co.name, s.x, s.y);
          ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.fillText(co.name, s.x, s.y);
        }
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      }
      if (this.cam.z >= 0.7) {
        ctx.font = '500 12px Kanit, system-ui, sans-serif';
        const placed = [];
        const order = G.cities.slice().sort((a, b) => b.capital - a.capital);
        for (const city of order) {
          const s = this.w2s(game.cx(city.tile) * T, (game.cy(city.tile) + (city.capital ? 0.95 : 0.8)) * T);
          if (s.x < -60 || s.y < -20 || s.x > this.vw + 60 || s.y > this.vh + 20) continue;
          const w = ctx.measureText(city.name).width + 12;
          const box = [s.x - w / 2, s.y - 8, s.x + w / 2, s.y + 8];
          if (placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue; // ไม่วางป้ายทับกัน
          placed.push(box);
          ctx.fillStyle = city.capital ? 'rgba(60,40,5,0.78)' : 'rgba(12,18,28,0.68)';
          this.rrect(ctx, s.x - w / 2, s.y - 8, w, 16, 8); ctx.fill();
          ctx.fillStyle = city.capital ? '#ffd98a' : '#f2f5f8'; ctx.fillText(city.name, s.x, s.y + 0.5);
        }
      }
      if (this.box) {
        const b = this.box;
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
        this.rrect(ctx, Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0), 8); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    drawOverlaysUnder(ctx) {
      const m = this.mode, G = this.G, game = this.game, p = G.player;
      if (!m) return;
      if (m.kind === 'launch') {
        const d = WP[m.weapon];
        for (const b of game.buildingsOf(p, d.from, true)) {
          ctx.fillStyle = 'rgba(255,180,70,0.07)'; ctx.strokeStyle = 'rgba(255,180,70,0.85)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 5]);
          ctx.beginPath(); ctx.arc(game.cx(b.tile) * T, game.cy(b.tile) * T, d.range * T, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      if (m.kind === 'launch' || (m.kind === 'build' && m.type === 'AA')) {
        const r = BL.AA.aa.radius * T;
        for (const id in G.buildings) {
          const b = G.buildings[id];
          if (b.type !== 'AA') continue;
          const mine = b.owner === p;
          if (!mine && !game.atWar(p, b.owner)) continue;
          const bx = game.cx(b.tile) * T, by = game.cy(b.tile) * T;
          const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
          g.addColorStop(0, mine ? 'rgba(90,200,255,0.02)' : 'rgba(255,60,60,0.02)'); g.addColorStop(1, mine ? 'rgba(90,200,255,0.2)' : 'rgba(255,60,60,0.24)');
          ctx.fillStyle = g; ctx.strokeStyle = mine ? 'rgba(90,200,255,0.7)' : 'rgba(255,70,70,0.8)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill(); ctx.stroke();
        }
      }
    }

    drawOverlaysOver(ctx) {
      const m = this.mode, G = this.G, game = this.game;
      if (!m || this.hover < 0) return;
      const t = this.hover, cx = ((t % G.W) + 0.5) * T, cy = (((t / G.W) | 0) + 0.5) * T;
      if (m.kind === 'build') {
        const ok = game.canBuild(G.player, m.type, t).ok;
        ctx.fillStyle = ok ? 'rgba(80,255,140,0.28)' : 'rgba(255,70,60,0.3)';
        ctx.strokeStyle = ok ? '#6dffa0' : '#ff6a5c'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, T * 0.55, 0, 7); ctx.fill(); ctx.stroke();
      } else if (m.kind === 'launch') {
        const r = WP[m.weapon].radius * T;
        ctx.strokeStyle = '#ff5544'; ctx.lineWidth = 1.5; ctx.fillStyle = 'rgba(255,60,40,0.12)';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - r - 4, cy); ctx.lineTo(cx - 3, cy); ctx.moveTo(cx + 3, cy); ctx.lineTo(cx + r + 4, cy);
        ctx.moveTo(cx, cy - r - 4); ctx.lineTo(cx, cy - 3); ctx.moveTo(cx, cy + 3); ctx.lineTo(cx, cy + r + 4); ctx.stroke();
      }
    }

    // ---------- ชิ้นส่วนบนแผนที่ ----------
    shadow(ctx, x, y, r) { ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(x + r * 0.18, y + r * 0.32, r * 1.02, r * 0.86, 0, 0, 7); ctx.fill(); }
    ball(ctx, x, y, r, col) {
      const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
      g.addColorStop(0, shadeHex(col, 1.45)); g.addColorStop(0.6, col); g.addColorStop(1, shadeHex(col, 0.62));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }

    // ภาพนิ่งเก็บไว้ใช้ซ้ำ (เร็วขึ้นมากบนมือถือ): วาดครั้งเดียวต่อชนิด+สี แล้ว drawImage
    sprite(key, draw) {
      const M = this.spr || (this.spr = new Map());
      let c = M.get(key);
      if (!c) { const R = 4; c = document.createElement('canvas'); c.width = c.height = T * 2 * R; const x = c.getContext('2d'); x.scale(R, R); draw(x, T, T); M.set(key, c); }
      return c;
    }

    drawCity(ctx, city, wx, wy) {
      const G = this.G, o = G.owner[city.tile], col = o >= 0 ? G.countries[o].color : '#999';
      const r = city.capital ? T * 0.42 : T * 0.3;
      ctx.drawImage(this.sprite('c' + city.capital + col, (c, x, y) => {
        this.shadow(c, x, y, r);
        c.fillStyle = '#fbfaf6'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
        c.strokeStyle = col; c.lineWidth = city.capital ? 2.6 : 2.2; c.stroke();
        if (city.capital) { c.fillStyle = '#f5b423'; this.star(c, x, y, r * 0.72, r * 0.32); c.fill(); c.strokeStyle = '#8a5a00'; c.lineWidth = 0.8; c.stroke(); }
        else this.ball(c, x, y, r * 0.45, col);
      }), wx - T, wy - T, T * 2, T * 2);
      if (city.hp < 100) this.ring(ctx, wx, wy, r + 2.5, city.hp / 100);
    }

    drawBuilding(ctx, b, wx, wy) {
      const G = this.G, r = T * 0.36;
      const col = G.countries[b.owner].color;
      ctx.save();
      if (b.progress < 1) ctx.globalAlpha = 0.6;
      ctx.drawImage(this.sprite('b' + b.type + col, (c, x, y) => {
      this.shadow(c, x, y, r);
      this.ball(c, x, y, r, BCOL[b.type] || '#888');
      c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
      c.translate(x, y); c.scale(0.82, 0.82);
      c.strokeStyle = c.fillStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 1.4; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      switch (b.type) {
        case 'FARM': c.moveTo(0, 5); c.lineTo(0, -4); for (const yy of [-3, 0, 3]) { c.moveTo(0, yy); c.quadraticCurveTo(-3.5, yy - 1, -4, yy - 3.5); c.moveTo(0, yy); c.quadraticCurveTo(3.5, yy - 1, 4, yy - 3.5); } c.stroke(); break;
        case 'MINE': c.moveTo(-4, 4.5); c.lineTo(3.5, -3); c.moveTo(-4.5, -2); c.quadraticCurveTo(0, -6.5, 4.5, -2); c.stroke(); break;
        case 'OILWELL': c.moveTo(-4.5, 4.5); c.lineTo(0, -4.5); c.lineTo(4.5, 4.5); c.moveTo(-2.3, 0); c.lineTo(2.3, 0); c.moveTo(-5, -2.5); c.lineTo(5, -5); c.stroke(); break;
        case 'FACTORY': c.moveTo(-5, 4.5); c.lineTo(-5, -0.5); c.lineTo(-2, -3); c.lineTo(-2, -0.5); c.lineTo(1, -3); c.lineTo(1, -0.5); c.lineTo(5, -0.5); c.lineTo(5, 4.5); c.closePath(); c.fill(); c.fillRect(2.8, -5.5, 1.7, 4); break;
        case 'BARRACKS': c.moveTo(-5.5, 4.5); c.lineTo(0, -4.5); c.lineTo(5.5, 4.5); c.closePath(); c.fill(); c.fillStyle = BCOL.BARRACKS; c.beginPath(); c.moveTo(-1.5, 4.5); c.lineTo(0, 1); c.lineTo(1.5, 4.5); c.fill(); break;
        case 'ARMS': this.rrect(c, -5.5, -1, 9, 4.5, 2); c.fill(); c.beginPath(); c.arc(-1, -1.5, 2.2, Math.PI, 0); c.fill(); c.fillRect(1, -2.6, 5, 1.3); break;
        case 'AIRBASE': c.moveTo(0, -5.5); c.lineTo(1.3, -1); c.lineTo(5.5, 1.5); c.lineTo(1.3, 1.5); c.lineTo(0.8, 4); c.lineTo(2.2, 5); c.lineTo(-2.2, 5); c.lineTo(-0.8, 4); c.lineTo(-1.3, 1.5); c.lineTo(-5.5, 1.5); c.lineTo(-1.3, -1); c.closePath(); c.fill(); break;
        case 'SILO': c.moveTo(0, -6); c.quadraticCurveTo(2.3, -3, 2, 3); c.lineTo(-2, 3); c.quadraticCurveTo(-2.3, -3, 0, -6); c.fill(); c.beginPath(); c.moveTo(-2, 1); c.lineTo(-4, 5); c.lineTo(-1, 3.5); c.moveTo(2, 1); c.lineTo(4, 5); c.lineTo(1, 3.5); c.fill(); break;
        case 'AIRFIELD': c.moveTo(5.5, 0); c.lineTo(1, -1); c.lineTo(-1.5, -5.5); c.lineTo(-3, -5.5); c.lineTo(-2, -1); c.lineTo(-4.5, -1); c.lineTo(-5.5, -3); c.lineTo(-6, -3); c.lineTo(-5.5, 0); c.lineTo(-6, 3); c.lineTo(-5.5, 3); c.lineTo(-4.5, 1); c.lineTo(-2, 1); c.lineTo(-3, 5.5); c.lineTo(-1.5, 5.5); c.lineTo(1, 1); c.closePath(); c.fill(); break;
        case 'AA': c.moveTo(-3.5, 4); c.lineTo(1.5, -5); c.moveTo(-0.5, 4); c.lineTo(4.5, -5); c.stroke(); c.beginPath(); c.arc(0, 4, 3.5, Math.PI, 0); c.fill(); break;
      }
      }), wx - T, wy - T, T * 2, T * 2);
      ctx.restore();
      if (b.progress < 1) {
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(wx, wy, r + 2.5, 0, 7); ctx.stroke();
        ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(wx, wy, r + 2.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.progress); ctx.stroke();
      } else {
        const mh = BL[b.type].hp;
        if (b.hp < mh) this.ring(ctx, wx, wy, r + 2.5, b.hp / mh);
      }
    }

    // ควัน/ไฟบนสิ่งที่เสียหาย (หนักขึ้นเมื่อ HP น้อย)
    burn(ctx, x, y, hf, now, seed) {
      const sev = Math.min(1, (0.6 - hf) / 0.5);
      for (let i = 0; i < 4; i++) {
        const ph = ((now / 1500 + i / 4 + seed * 0.37) % 1 + 1) % 1;
        const px = x + Math.sin(seed + i) * 3 + ph * 8, py = y - ph * (14 + sev * 10), r = 2 + ph * (4 + sev * 5);
        ctx.fillStyle = `rgba(${45 + 30 * (1 - sev)},${42 + 30 * (1 - sev)},${40 + 30 * (1 - sev)},${(0.55 + sev * 0.2) * (1 - ph)})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
      }
      if (hf < 0.35) {
        const fl = 1 + Math.sin(now / 70 + seed) * 0.25, g = ctx.createRadialGradient(x, y - 1, 0, x, y - 1, 5 * fl);
        g.addColorStop(0, 'rgba(255,240,180,0.95)'); g.addColorStop(0.45, 'rgba(255,140,30,0.85)'); g.addColorStop(1, 'rgba(255,60,10,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 1, 5 * fl, 0, 7); ctx.fill();
      }
    }

    // รอยสายพานรถถังบนพื้น (ซูมใกล้)
    drawTracks(ctx, now, vis) {
      const M = this.uTrack;
      for (const u of this.G.units) {
        if (u.type === 'INFANTRY') continue;
        let tr = M.get(u.id);
        if (!tr) M.set(u.id, (tr = { pts: [], t: 0 }));
        const last = tr.pts[tr.pts.length - 1];
        if (!last || Math.hypot(last[0] - u.x, last[1] - u.y) > 0.18) { tr.pts.push([u.x, u.y, now]); if (tr.pts.length > 40) tr.pts.shift(); }
        tr.seen = now;
      }
      ctx.lineCap = 'round';
      for (const [id, tr] of M) {
        if (now - tr.seen > 3000) { M.delete(id); continue; }
        for (let i = 1; i < tr.pts.length; i++) {
          const [ax, ay, at] = tr.pts[i - 1], [bx, by] = tr.pts[i];
          const age = (now - at) / 25000; if (age > 1) continue;
          if (!vis(ax * T, ay * T)) continue;
          const a = Math.atan2(by - ay, bx - ax), ox = -Math.sin(a) * 0.18 * T, oy = Math.cos(a) * 0.18 * T;
          ctx.strokeStyle = `rgba(60,45,30,${0.28 * (1 - age)})`; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(ax * T + ox, ay * T + oy); ctx.lineTo(bx * T + ox, by * T + oy); ctx.moveTo(ax * T - ox, ay * T - oy); ctx.lineTo(bx * T - ox, by * T - oy); ctx.stroke();
        }
      }
    }

    // ---------- โมเดลละเอียด (ตอนซูมใกล้) ----------
    drawBuildingModel(ctx, b, wx, wy, now) {
      // เอียง/เลื่อนเล็กน้อยตามตำแหน่ง ไม่ให้อาคารเรียงเป็นตาราง
      const h = Math.sin(b.tile * 12.9898) * 43758.5453, f = h - Math.floor(h), f2 = (f * 7.13) % 1;
      ctx.save(); ctx.translate(wx + (f - 0.5) * T * 0.3, wy + (f2 - 0.5) * T * 0.3); ctx.rotate((f - 0.5) * 0.9);
      this.drawBuildingModelLocal(ctx, b, 0, 0, now);
      ctx.restore();
    }
    drawBuildingModelLocal(ctx, b, wx, wy, now) {
      const M = IH.Models, col = this.G.countries[b.owner].color, pal = b.owner % 4, SC = 1.55; // ฐานทัพใหญ่กว่า 1 ช่อง ล้นออกไปได้
      const img = M.building(b.type, col, pal), sz = img.size * T * SC, k = (T / 2) * SC;
      ctx.save();
      if (b.progress < 1) ctx.globalAlpha = 0.5;
      ctx.drawImage(img, wx - sz / 2, wy - sz / 2, sz, sz);
      if (b.type === 'AA') {
        const a = this.aaAng && this.aaAng.has(b.tile) ? this.aaAng.get(b.tile) : -0.7 + Math.sin(now / 2500 + b.id) * 0.6;
        const L = M.samLauncher(col, pal), ls = L.size * T * SC * 0.9;
        ctx.save(); ctx.translate(wx + 0.12 * k, wy - 0.1 * k); ctx.rotate(a); ctx.drawImage(L, -ls / 2, -ls / 2, ls, ls); ctx.restore();
        const R = M.radarDish(), rs = R.size * T * SC * 0.7;
        ctx.save(); ctx.translate(wx - 0.55 * k, wy + 0.55 * k); ctx.rotate(now / 600 + b.id); ctx.drawImage(R, -rs / 2, -rs / 2, rs, rs); ctx.restore();
      }
      ctx.restore();
      if (b.progress < 1) {
        ctx.strokeStyle = 'rgba(255,210,90,0.95)'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
        this.rrect(ctx, wx - T * 0.55, wy - T * 0.55, T * 1.1, T * 1.1, 4); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(wx, wy, T * 0.2, 0, 7); ctx.stroke();
        ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(wx, wy, T * 0.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.progress); ctx.stroke();
        return;
      }
      if (b.type === 'FACTORY') {
        for (const cy of [-0.62, -0.1]) for (let i = 0; i < 5; i++) {
          const ph = ((now / 1700 + i / 5 + cy) % 1 + 1) % 1;
          const px = wx + 0.62 * k + ph * 7, py = wy + cy * k - ph * 16, r = 1.4 + ph * 4.5;
          ctx.fillStyle = `rgba(205,205,200,${0.55 * (1 - ph)})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
        }
      } else if (b.type === 'OILWELL') {
        for (const [px, py] of [[-0.42, -0.45], [-0.42, 0.5]]) {
          const a = Math.sin(now / 420 + b.id + py * 3) * 0.32, cx = wx + px * k, cy = wy + py * k, L = 0.34 * k;
          ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(cx - L * Math.cos(a), cy - L * 0.35 * Math.sin(a)); ctx.lineTo(cx + L * 0.7 * Math.cos(a), cy + L * 0.25 * Math.sin(a)); ctx.stroke();
          ctx.fillStyle = '#d99a2b'; ctx.beginPath(); ctx.arc(cx - L * Math.cos(a), cy - L * 0.35 * Math.sin(a), 2, 0, 7); ctx.fill();
        }
        const fx = wx - 0.72 * k, fy = wy + 0.05 * k, fl = 1 + Math.sin(now / 90) * 0.25;
        const g = ctx.createRadialGradient(fx, fy - 2, 0, fx, fy - 2, 4 * fl); g.addColorStop(0, 'rgba(255,245,200,1)'); g.addColorStop(0.5, 'rgba(255,150,40,0.8)'); g.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy - 2, 4 * fl, 0, 7); ctx.fill();
      }
      const mh = BL[b.type].hp;
      if (b.hp < mh) this.ring(ctx, wx + T * 0.45, wy - T * 0.45, T * 0.13, b.hp / mh);
    }

    drawUnitModel(ctx, u, x, y, col, dt, now) {
      const M = IH.Models, pal = u.owner % 4, US = 1.5;
      const A = this.uAng || (this.uAng = new Map());
      let st = A.get(u.id);
      const want = u.dir || 0, wantT = u.eng && u.fx !== undefined ? Math.atan2(u.fy - u.y, u.fx - u.x) : want;
      if (!st) { st = { h: want, t: wantT, seen: now }; A.set(u.id, st); }
      const turn = (a, b, r) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + Math.max(-r, Math.min(r, d)); };
      st.h = turn(st.h, want, dt * 4); st.t = turn(st.t, wantT, dt * 6); st.seen = now;
      const sel = this.selected.has(u.id), r = T * 0.62;
      if (sel) {
        const pulse = 1 + Math.sin(now / 180) * 0.06;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 2.5]); ctx.lineDashOffset = now / 80;
        ctx.beginPath(); ctx.ellipse(x, y, (r + 3) * pulse, (r + 1) * pulse, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
      // วงสีประเทศใต้หน่วย ช่วยแยกฝ่าย
      ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.ellipse(x, y + 1, r * 0.78, r * 0.62, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = col; ctx.globalAlpha = 0.1; ctx.fill(); ctx.globalAlpha = 1;
      const draw = (img, ang, ox) => { const s = img.size * T * US; ctx.save(); ctx.rotate(ang); if (ox) ctx.translate(ox, 0); ctx.drawImage(img, -s / 2, -s / 2, s, s); ctx.restore(); };
      ctx.save(); ctx.translate(x, y);
      if (u.type === 'TANK' || u.type === 'ARTILLERY') {
        const tank = u.type === 'TANK';
        draw(tank ? M.tankHull(col, pal) : M.sphHull(col, pal), st.h);
        const piv = tank ? -0.02 : -0.32; // จุดหมุนป้อม (หน่วยครึ่งช่อง)
        ctx.save(); ctx.rotate(st.h); ctx.translate(piv * T / 2 * US, 0); ctx.rotate(st.t - st.h);
        const tur = tank ? M.tankTurret(col, pal) : M.sphTurret(col, pal), ts = tur.size * T * US; ctx.drawImage(tur, -ts / 2, -ts / 2, ts, ts);
        if (u.eng && ((now / (tank ? 110 : 260)) | 0) % 4 === 0) {
          const mx = (tank ? 1.24 : 1.5) * T / 2 * US, g = ctx.createRadialGradient(mx, 0, 0, mx, 0, tank ? 6 : 9);
          g.addColorStop(0, 'rgba(255,245,190,1)'); g.addColorStop(1, 'rgba(255,140,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, 0, tank ? 6 : 9, 0, 7); ctx.fill();
        }
        ctx.restore();
      } else {
        const bob = u.path ? Math.sin(now / 120 + u.id) * 0.6 : 0;
        draw(M.squad(col, pal), st.t, bob);
        if (u.eng && ((now / 90) | 0) % 3 === 0) { ctx.rotate(st.t); ctx.fillStyle = 'rgba(255,235,150,0.95)'; ctx.beginPath(); ctx.arc(T * 0.62, T * 0.05, 1.6, 0, 7); ctx.arc(T * 0.2, -T * 0.4, 1.4, 0, 7); ctx.arc(T * 0.2, T * 0.42, 1.4, 0, 7); ctx.fill(); }
      }
      ctx.restore();
      const hpf = u.hp / UN[u.type].hp;
      if (hpf < 0.999) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; this.rrect(ctx, x - 7, y - r - 6, 14, 3.4, 1.7); ctx.fill();
        ctx.fillStyle = hpf > 0.6 ? '#4fd98b' : hpf > 0.3 ? '#ffc23d' : '#ff5148'; this.rrect(ctx, x - 6.5, y - r - 5.5, 13 * Math.max(0.05, hpf), 2.4, 1.2); ctx.fill();
      }
    }

    // หน่วยทหาร: เหรียญกลมแบบสัญลักษณ์แผนที่ทหาร (ทหารราบ = กากบาท, รถถัง = วงรีสายพาน)
    drawUnit(ctx, type, x, y, col, hpf, sel, now) {
      const r = T * (type === 'INFANTRY' ? 0.38 : 0.44);
      if (sel) {
        const pulse = 1 + Math.sin(now / 180) * 0.08;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 2.5]); ctx.lineDashOffset = now / 80;
        ctx.beginPath(); ctx.arc(x, y, (r + 4) * pulse, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
      ctx.drawImage(this.sprite('u' + type + col, (c, x, y) => {
      this.shadow(c, x, y, r);
      this.ball(c, x, y, r, col);
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
      c.lineWidth = 1.3; c.lineCap = 'round';
      const w = r * 0.62, h = r * 0.42;
      if (type === 'TANK') { c.beginPath(); c.ellipse(x, y, w * 0.85, h * 0.62, 0, 0, 7); c.stroke(); }
      else if (type === 'ARTILLERY') { c.fillStyle = 'rgba(255,255,255,0.95)'; c.beginPath(); c.arc(x, y, r * 0.22, 0, 7); c.fill(); }
      else { c.beginPath(); c.moveTo(x - w * 0.75, y - h * 0.75); c.lineTo(x + w * 0.75, y + h * 0.75); c.moveTo(x + w * 0.75, y - h * 0.75); c.lineTo(x - w * 0.75, y + h * 0.75); c.stroke(); }
      }), x - T, y - T, T * 2, T * 2);
      if (hpf < 0.999) this.ring(ctx, x, y, r + 1.8, hpf);
    }

    ring(ctx, x, y, r, f) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
      ctx.strokeStyle = f > 0.6 ? '#4fd98b' : f > 0.3 ? '#ffc23d' : '#ff5148'; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, f)); ctx.stroke();
    }

    drawProjectiles(ctx) {
      const G = this.G, live = new Set();
      for (const p of G.projectiles) {
        live.add(p.id);
        const total = Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1;
        const k = 1 - Math.hypot(p.tx - p.x, p.ty - p.y) / total;
        const lift = p.kind === 'MISSILE' ? Math.sin(Math.PI * k) * Math.min(4, total * 0.12) : p.kind === 'JET' ? 0.9 : 0.35;
        const wx = p.x * T, wy = (p.y - lift) * T;
        let tr = this.trails.get(p.id);
        if (!tr) this.trails.set(p.id, (tr = []));
        tr.push([wx, wy]); if (tr.length > 22) tr.shift();
        ctx.lineCap = 'round';
        for (let i = 1; i < tr.length; i++) {
          const a = i / tr.length;
          ctx.strokeStyle = p.kind === 'DRONE' ? `rgba(40,40,40,${a * 0.3})` : `rgba(240,240,240,${a * (p.kind === 'JET' ? 0.35 : 0.6)})`;
          ctx.lineWidth = p.kind === 'MISSILE' ? 1 + a * 2.5 : 1;
          ctx.beginPath(); ctx.moveTo(tr[i - 1][0], tr[i - 1][1]); ctx.lineTo(tr[i][0], tr[i][1]); ctx.stroke();
        }
        const M = IH.Models, pcol = G.countries[p.owner].color;
        const ang = Math.atan2(p.ty - p.y0, p.tx - p.x0);
        const img = p.kind === 'MISSILE' ? M.missile() : p.kind === 'JET' ? M.jet(pcol) : M.drone(pcol);
        const sc = p.kind === 'JET' ? 1.25 : p.kind === 'DRONE' ? 1.3 : 1.2, s = img.size * T * sc;
        if (p.kind !== 'JET') { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(p.x * T + 2, p.y * T + 2, 4, 2, ang, 0, 7); ctx.fill(); }
        ctx.save(); ctx.translate(wx, wy); ctx.rotate(ang);
        if (p.kind === 'MISSILE') {
          const g = ctx.createRadialGradient(-0.42 * T, 0, 0, -0.42 * T, 0, 5); g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(1, 'rgba(255,120,30,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-0.42 * T, 0, 5, 0, 7); ctx.fill();
        }
        ctx.drawImage(img, -s / 2, -s / 2, s, s);
        ctx.restore();
      }
      for (const id of this.trails.keys()) if (!live.has(id)) this.trails.delete(id);
    }

    drawFx(ctx, now) {
      this.fx = this.fx.filter((f) => now - f.t0 < f.dur);
      for (const f of this.fx) {
        const k = (now - f.t0) / f.dur, X = f.x * T, Y = f.y * T;
        if (f.type === 'blast' || f.type === 'destroyed') {
          const r = (f.type === 'destroyed' ? 1.5 : f.r || 1) * T;
          for (let i = 0; i < 4; i++) {
            const a = f.seed * 6 + i * 1.6, rr = r * (0.3 + k * 0.7);
            const sx = X + Math.cos(a) * rr * 0.5 + k * 6, sy = Y + Math.sin(a) * rr * 0.4 - k * 16;
            const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr * 0.7);
            g.addColorStop(0, `rgba(70,66,62,${0.45 * (1 - k)})`); g.addColorStop(1, 'rgba(70,66,62,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, rr * 0.7, 0, 7); ctx.fill();
          }
          if (k < 0.6) {
            const kk = k / 0.6, rr = r * (0.35 + kk * 0.7);
            const g = ctx.createRadialGradient(X, Y, 0, X, Y, rr);
            g.addColorStop(0, `rgba(255,250,220,${1 - kk})`); g.addColorStop(0.35, `rgba(255,190,70,${0.95 * (1 - kk)})`); g.addColorStop(1, 'rgba(255,80,20,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, rr, 0, 7); ctx.fill();
          }
          ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k)})`; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(X, Y, r * (0.5 + k * 1.6), 0, 7); ctx.stroke();
        } else if (f.type === 'intercept') {
          const rr = T * 0.5 * (1 + k * 2);
          const g = ctx.createRadialGradient(X, Y - 0.5 * T, 0, X, Y - 0.5 * T, rr);
          g.addColorStop(0, `rgba(255,255,230,${1 - k})`); g.addColorStop(1, 'rgba(255,200,120,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y - 0.5 * T, rr, 0, 7); ctx.fill();
        } else if (f.type === 'aa_fire') {
          ctx.strokeStyle = `rgba(255,240,140,${1 - k})`; ctx.lineWidth = 1.2; ctx.setLineDash([2, 3]);
          ctx.beginPath(); ctx.moveTo(f.x0 * T, f.y0 * T); ctx.lineTo(f.x1 * T, (f.y1 - 0.4) * T); ctx.stroke(); ctx.setLineDash([]);
        } else if (f.type === 'death') {
          const rr = T * 0.45 * (1 + k);
          const g = ctx.createRadialGradient(X, Y - k * 10, 0, X, Y - k * 10, rr);
          g.addColorStop(0, `rgba(90,88,85,${0.6 * (1 - k)})`); g.addColorStop(1, 'rgba(90,88,85,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y - k * 10, rr, 0, 7); ctx.fill();
        } else if (f.type === 'launch') {
          const rr = T * 0.6 * (1 + k * 1.5);
          const g = ctx.createRadialGradient(X, Y, 0, X, Y, rr);
          g.addColorStop(0, `rgba(230,230,230,${0.6 * (1 - k)})`); g.addColorStop(1, 'rgba(230,230,230,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, rr, 0, 7); ctx.fill();
        }
      }
    }

    // รูปย่อสำหรับการ์ดใน UI วาดด้วยฟังก์ชันเดียวกับบนแผนที่
    thumb(kind, type, color) {
      const S = 6, c = document.createElement('canvas'); c.width = c.height = T * S;
      const ctx = c.getContext('2d'); ctx.scale(S, S);
      const M = IH.Models, pal = (this.G && this.G.player >= 0 ? this.G.player : 0) % 4;
      const put = (img, sc, ang) => { const z = img.size * T * sc; ctx.save(); ctx.translate(T / 2, T / 2); ctx.rotate(ang || 0); ctx.drawImage(img, -z / 2, -z / 2, z, z); ctx.restore(); };
      if (kind === 'b') {
        put(M.building(type, color, pal), 1.0);
        if (type === 'AA') { put(M.samLauncher(color, pal), 0.85, -0.7); }
      } else if (kind === 'u') {
        if (type === 'TANK') { put(M.tankHull(color, pal), 1.25, -0.6); put(M.tankTurret(color, pal), 1.25, -0.6); }
        else if (type === 'ARTILLERY') { put(M.sphHull(color, pal), 1.15, -0.6); ctx.save(); ctx.translate(T / 2, T / 2); ctx.rotate(-0.6); ctx.translate(-0.32 * T / 2 * 1.15, 0); const tt = M.sphTurret(color, pal), z = tt.size * T * 1.15; ctx.drawImage(tt, -z / 2, -z / 2, z, z); ctx.restore(); }
        else put(M.squad(color, pal), 1.6, -0.4);
      } else {
        put(type === 'MISSILE' ? M.missile() : type === 'JET' ? M.jet(color) : M.drone(color), type === 'JET' ? 0.95 : 1.5, -0.7);
      }
      return c.toDataURL();
    }

    // ---------- shapes ----------
    rrect(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    star(ctx, x, y, R, r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath();
    }
  }

  IH.Renderer = Renderer;
})();
