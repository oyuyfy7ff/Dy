// การวาดแผนที่แบบเลเยอร์ซ้อน: ภูมิประเทศ -> ดินแดน -> หลุมระเบิด -> อาคาร/เมือง -> หน่วย -> กระสุน -> เอฟเฟกต์ -> ป้ายชื่อ
(function () {
  'use strict';
  const IH = window.IH, C = IH.CONTENT, T = IH.T, OS = 8;
  const BL = C.buildings, UN = C.units, WP = C.weapons;

  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgba = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
  const dark = (h, f) => { const [r, g, b] = rgb(h); return `rgb(${(r * f) | 0},${(g * f) | 0},${(b * f) | 0})`; };
  const BCOL = { FARM: '#d8c25a', MINE: '#8d9096', OILWELL: '#34363b', FACTORY: '#b5835a', BARRACKS: '#6f8250', ARMS: '#5b6673', AIRBASE: '#4a6378', SILO: '#6a557a', AA: '#8a4545' };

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
      this.buildTerrain();
      this.terrCanvas = document.createElement('canvas');
      this.terrCanvas.width = this.G.W * OS; this.terrCanvas.height = this.G.H * OS;
      this.tctx = this.terrCanvas.getContext('2d');
      this.terrDirty = true; this.lastTerr = 0;
      game.on('territory', () => (this.terrDirty = true));
      game.on('fx', (e) => this.addFx(e));
    }

    // ---------- camera ----------
    minZoom() { return Math.min(this.vw / (this.G.W * T), this.vh / (this.G.H * T)) * 0.9; }
    clampCam() {
      const z = this.cam.z, W = this.G.W * T, H = this.G.H * T;
      this.cam.z = Math.max(this.minZoom(), Math.min(4, z));
      const vw = this.vw / this.cam.z, vh = this.vh / this.cam.z;
      this.cam.x = Math.max(-vw * 0.5, Math.min(W - vw * 0.5, this.cam.x));
      this.cam.y = Math.max(-vh * 0.5, Math.min(H - vh * 0.5, this.cam.y));
    }
    centerOn(t, z) {
      if (z) this.cam.z = z;
      this.cam.x = ((t % this.G.W) + 0.5) * T - this.vw / 2 / this.cam.z;
      this.cam.y = (((t / this.G.W) | 0) + 0.5) * T - this.vh / 2 / this.cam.z;
      this.clampCam();
    }
    zoomAt(sx, sy, f) {
      const w = this.s2w(sx, sy);
      this.cam.z = Math.max(this.minZoom(), Math.min(4, this.cam.z * f));
      this.cam.x = w.x - sx / this.cam.z; this.cam.y = w.y - sy / this.cam.z;
      this.clampCam();
    }
    pan(dx, dy) { this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; this.clampCam(); }
    s2w(sx, sy) { return { x: sx / this.cam.z + this.cam.x, y: sy / this.cam.z + this.cam.y }; }
    w2s(wx, wy) { return { x: (wx - this.cam.x) * this.cam.z, y: (wy - this.cam.y) * this.cam.z }; }

    // ---------- static layers ----------
    buildTerrain() {
      const G = this.G, W = G.W, H = G.H;
      const c = document.createElement('canvas'); c.width = W * OS; c.height = H * OS;
      const x = c.getContext('2d');
      const img = x.createImageData(W * OS, H * OS), d = img.data;
      const rng = IH.makeRng(G.seed ^ 0x9e3779b9);
      // ระยะห่างจากชายฝั่ง (ใช้ทำน้ำตื้น)
      const cd = new Uint8Array(W * H).fill(9);
      let frontier = [];
      for (let t = 0; t < W * H; t++) if (G.terrain[t]) { cd[t] = 0; frontier.push(t); }
      for (let k = 1; k < 6; k++) {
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
      for (let t = 0; t < W * H; t++) if (G.terrain[t]) { emin = Math.min(emin, G.elev[t]); emax = Math.max(emax, G.elev[t]); }
      // ค่าความสว่างต่อช่อง แล้วเกลี่ยแบบ bilinear ให้เนียน
      const sh = new Float32Array(W * H);
      for (let t = 0; t < W * H; t++) {
        sh[t] = G.terrain[t] ? 0.88 + ((G.elev[t] - emin) / (emax - emin + 1e-6)) * 0.26 : 0.72 + Math.max(0, 6 - cd[t]) * 0.075;
      }
      const shAt = (fx, fy) => {
        const x0 = Math.max(0, Math.min(W - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(H - 1, Math.floor(fy)));
        const x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), ax = Math.max(0, Math.min(1, fx - x0)), ay = Math.max(0, Math.min(1, fy - y0));
        const a = sh[y0 * W + x0], b = sh[y0 * W + x1], c2 = sh[y1 * W + x0], d2 = sh[y1 * W + x1];
        return (a * (1 - ax) + b * ax) * (1 - ay) + (c2 * (1 - ax) + d2 * ax) * ay;
      };
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
        const t = ty * W + tx, tr = G.terrain[t];
        const base = C.terrains[tr].color;
        for (let sy = 0; sy < OS; sy++) for (let sx = 0; sx < OS; sx++) {
          const f = shAt(tx + (sx + 0.5) / OS - 0.5, ty + (sy + 0.5) / OS - 0.5);
          const n = (rng.next() - 0.5) * (tr ? 0.05 : 0.02);
          const p = ((ty * OS + sy) * W * OS + tx * OS + sx) * 4;
          d[p] = Math.min(255, base[0] * (f + n)); d[p + 1] = Math.min(255, base[1] * (f + n)); d[p + 2] = Math.min(255, base[2] * (f + n)); d[p + 3] = 255;
        }
      }
      x.putImageData(img, 0, 0);
      // ชายฝั่ง
      x.fillStyle = 'rgba(240,230,190,0.55)';
      for (let t = 0; t < W * H; t++) {
        if (!G.terrain[t]) continue;
        const tx = t % W, ty = (t / W) | 0;
        if (tx > 0 && !G.terrain[t - 1]) x.fillRect(tx * OS, ty * OS, 1, OS);
        if (tx < W - 1 && !G.terrain[t + 1]) x.fillRect(tx * OS + OS - 1, ty * OS, 1, OS);
        if (ty > 0 && !G.terrain[t - W]) x.fillRect(tx * OS, ty * OS, OS, 1);
        if (ty < H - 1 && !G.terrain[t + W]) x.fillRect(tx * OS, ty * OS + OS - 1, OS, 1);
      }
      // ต้นไม้ ภูเขา แหล่งทรัพยากร
      for (let t = 0; t < W * H; t++) {
        const tr = G.terrain[t], px = (t % W) * OS, py = ((t / W) | 0) * OS;
        if (tr === 2) {
          for (let k = 0; k < 2; k++) {
            const ox = px + 1 + rng.next() * (OS - 3), oy = py + 2 + rng.next() * (OS - 3);
            x.fillStyle = '#2d5a26';
            x.beginPath(); x.moveTo(ox, oy - 3); x.lineTo(ox + 2, oy + 1); x.lineTo(ox - 2, oy + 1); x.closePath(); x.fill();
          }
        } else if (tr === 3) {
          x.strokeStyle = 'rgba(80,66,44,0.8)'; x.lineWidth = 1;
          const ox = px + OS / 2 + (rng.next() - 0.5) * 2;
          x.beginPath(); x.moveTo(ox - 3, py + OS - 2); x.lineTo(ox, py + 2); x.lineTo(ox + 3, py + OS - 2); x.stroke();
        }
        if (G.deposit[t] === 1) {
          x.fillStyle = '#c9ced6'; x.strokeStyle = '#3b3f46';
          x.beginPath(); x.moveTo(px + 4, py + 1.5); x.lineTo(px + 6.5, py + 4); x.lineTo(px + 4, py + 6.5); x.lineTo(px + 1.5, py + 4); x.closePath(); x.fill(); x.stroke();
        } else if (G.deposit[t] === 2) {
          x.fillStyle = '#111';
          x.beginPath(); x.moveTo(px + 4, py + 1); x.quadraticCurveTo(px + 7, py + 5, px + 4, py + 7); x.quadraticCurveTo(px + 1, py + 5, px + 4, py + 1); x.fill();
        }
      }
      this.terrainCanvas = c;
    }

    redrawTerritory() {
      const G = this.G, W = G.W, H = G.H, x = this.tctx, game = this.game;
      x.clearRect(0, 0, W * OS, H * OS);
      for (const co of G.countries) {
        const fill = new Path2D(), edge = new Path2D();
        let any = false;
        for (let t = 0; t < W * H; t++) {
          if (G.owner[t] !== co.id) continue;
          any = true;
          const tx = t % W, ty = (t / W) | 0, px = tx * OS, py = ty * OS;
          fill.rect(px, py, OS, OS);
          if (tx === 0 || G.owner[t - 1] !== co.id) edge.rect(px, py, 2, OS);
          if (tx === W - 1 || G.owner[t + 1] !== co.id) edge.rect(px + OS - 2, py, 2, OS);
          if (ty === 0 || G.owner[t - W] !== co.id) edge.rect(px, py, OS, 2);
          if (ty === H - 1 || G.owner[t + W] !== co.id) edge.rect(px, py + OS - 2, OS, 2);
        }
        if (!any) continue;
        x.fillStyle = rgba(co.color, 0.2); x.fill(fill);
        x.fillStyle = rgba(co.color, 0.9); x.fill(edge);
      }
      // แนวหน้า (พรมแดนที่อยู่ในสงคราม)
      const front = new Path2D();
      for (let t = 0; t < W * H; t++) {
        const o = G.owner[t];
        if (o < 0) continue;
        const tx = t % W, ty = (t / W) | 0;
        if (tx + 1 < W && game.atWar(o, G.owner[t + 1])) front.rect(tx * OS + OS - 1, ty * OS, 2, OS);
        if (ty + 1 < H && game.atWar(o, G.owner[t + W])) front.rect(tx * OS, ty * OS + OS - 1, OS, 2);
      }
      x.fillStyle = '#ff2a2a'; x.fill(front);
    }

    // ---------- effects ----------
    addFx(e) {
      const now = performance.now();
      const dur = { blast: 900, destroyed: 1300, intercept: 450, aa_fire: 160, death: 600, launch: 500 }[e.type] || 500;
      this.fx.push(Object.assign({ t0: now, dur }, e));
      if (e.type === 'blast' || e.type === 'destroyed') {
        this.decals.push({ x: e.x, y: e.y, r: e.type === 'destroyed' ? 0.7 : (e.r || 1) * 0.45 });
        if (this.decals.length > 300) this.decals.shift();
      }
      if (this.fx.length > 400) this.fx.splice(0, this.fx.length - 400);
    }

    // ---------- frame ----------
    draw(now) {
      const ctx = this.ctx, G = this.G, game = this.game;
      if (!G) return;
      if (this.terrDirty && now - this.lastTerr > 150) { this.redrawTerritory(); this.terrDirty = false; this.lastTerr = now; }
      const dpr = this.dpr, z = this.cam.z * dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#1d3f5f'; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
      ctx.setTransform(z, 0, 0, z, -this.cam.x * z, -this.cam.y * z);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.terrainCanvas, 0, 0, G.W * T, G.H * T);
      ctx.drawImage(this.terrCanvas, 0, 0, G.W * T, G.H * T);
      const v = { x0: this.cam.x - T * 2, y0: this.cam.y - T * 2, x1: this.cam.x + this.vw / this.cam.z + T * 2, y1: this.cam.y + this.vh / this.cam.z + T * 2 };
      const vis = (wx, wy) => wx >= v.x0 && wx <= v.x1 && wy >= v.y0 && wy <= v.y1;

      // หลุมระเบิด
      ctx.fillStyle = 'rgba(40,28,18,0.35)';
      for (const d of this.decals) { if (!vis(d.x * T, d.y * T)) continue; ctx.beginPath(); ctx.arc(d.x * T, d.y * T, d.r * T, 0, 7); ctx.fill(); }

      this.drawOverlaysUnder(ctx, vis);

      // เมือง
      for (const city of G.cities) {
        const wx = game.cx(city.tile) * T, wy = game.cy(city.tile) * T;
        if (!vis(wx, wy)) continue;
        const o = G.owner[city.tile], col = o >= 0 ? G.countries[o].color : '#999';
        ctx.lineWidth = 2; ctx.strokeStyle = dark(col, 0.5); ctx.fillStyle = '#f4f1e8';
        if (city.capital) { this.star(ctx, wx, wy, T * 0.62, T * 0.28); ctx.fill(); ctx.stroke(); ctx.fillStyle = col; this.star(ctx, wx, wy, T * 0.36, T * 0.16); ctx.fill(); }
        else { ctx.fillRect(wx - T * 0.38, wy - T * 0.38, T * 0.76, T * 0.76); ctx.strokeRect(wx - T * 0.38, wy - T * 0.38, T * 0.76, T * 0.76); ctx.fillStyle = col; ctx.fillRect(wx - T * 0.18, wy - T * 0.18, T * 0.36, T * 0.36); }
        if (city.hp < 100) this.hpBar(ctx, wx, wy - T * 0.7, city.hp / 100);
      }

      // อาคาร
      for (const id in G.buildings) {
        const b = G.buildings[id];
        const wx = game.cx(b.tile) * T, wy = game.cy(b.tile) * T;
        if (!vis(wx, wy)) continue;
        this.drawBuilding(ctx, b, wx, wy);
      }

      // หน่วย
      const blink = ((now / 90) | 0) % 3 === 0;
      for (const u of G.units) {
        const wx = u.x * T, wy = u.y * T;
        if (!vis(wx, wy)) continue;
        const col = G.countries[u.owner].color;
        if (u.eng && blink && u.fx !== undefined) {
          ctx.strokeStyle = 'rgba(255,230,120,0.8)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(u.fx * T + (Math.random() - 0.5) * 6, u.fy * T + (Math.random() - 0.5) * 6); ctx.stroke();
        }
        ctx.save(); ctx.translate(wx, wy);
        ctx.fillStyle = col; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2;
        if (u.type === 'TANK') {
          ctx.rotate(u.dir || 0);
          this.rrect(ctx, -T * 0.42, -T * 0.3, T * 0.84, T * 0.6, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = dark(col, 0.6); ctx.beginPath(); ctx.arc(0, 0, T * 0.17, 0, 7); ctx.fill();
          ctx.fillRect(0, -1.2, T * 0.55, 2.4);
        } else {
          ctx.beginPath(); ctx.arc(0, 0, T * 0.3, 0, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#111'; ctx.fillRect(-T * 0.14, -0.8, T * 0.28, 1.6);
        }
        ctx.restore();
        if (this.selected.has(u.id)) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(wx, wy, T * 0.55, 0, 7); ctx.stroke(); }
        const mh = UN[u.type].hp;
        if (u.hp < mh) this.hpBar(ctx, wx, wy - T * 0.55, u.hp / mh);
      }

      // เส้นทางของหน่วยที่เลือก
      if (this.selected.size) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        for (const u of G.units) {
          if (!this.selected.has(u.id) || !u.path || !u.path.length) continue;
          ctx.beginPath(); ctx.moveTo(u.x * T, u.y * T);
          for (const t of u.path) ctx.lineTo(game.cx(t) * T, game.cy(t) * T);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      if (this.marker && now - this.marker.t0 < 700) {
        const k = (now - this.marker.t0) / 700;
        ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(this.marker.x * T, this.marker.y * T, T * (0.3 + k * 0.8), 0, 7); ctx.stroke();
      }

      this.drawProjectiles(ctx);
      this.drawFx(ctx, now);
      this.drawOverlaysOver(ctx);

      // ---- พิกัดหน้าจอ: ป้ายชื่อ ----
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (this.cam.z < 1.6 && game.cache.cent) {
        ctx.font = `600 ${Math.max(14, Math.min(28, 22 * this.cam.z + 6))}px system-ui, sans-serif`;
        for (const co of G.countries) {
          const c = game.cache.cent[co.id];
          if (!c || !co.alive) continue;
          const s = this.w2s(c[0] * T, c[1] * T);
          ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.strokeText(co.name, s.x, s.y);
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillText(co.name, s.x, s.y);
        }
      }
      if (this.cam.z >= 0.7) {
        ctx.font = '500 12px system-ui, sans-serif';
        for (const city of G.cities) {
          const s = this.w2s(game.cx(city.tile) * T, (game.cy(city.tile) + 0.85) * T);
          if (s.x < -50 || s.y < -20 || s.x > this.vw + 50 || s.y > this.vh + 20) continue;
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(city.name, s.x, s.y);
          ctx.fillStyle = city.capital ? '#ffe08a' : '#fff'; ctx.fillText(city.name, s.x, s.y);
        }
      }
      if (this.box) {
        const b = this.box;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
        ctx.strokeRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0));
        ctx.setLineDash([]);
      }
    }

    drawOverlaysUnder(ctx) {
      const m = this.mode, G = this.G, game = this.game, p = G.player;
      if (!m) return;
      if (m.kind === 'launch') {
        const d = WP[m.weapon];
        for (const b of game.buildingsOf(p, d.from, true)) {
          ctx.fillStyle = 'rgba(255,180,70,0.07)'; ctx.strokeStyle = 'rgba(255,180,70,0.8)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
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
          ctx.fillStyle = mine ? 'rgba(90,200,255,0.10)' : 'rgba(255,60,60,0.12)';
          ctx.strokeStyle = mine ? 'rgba(90,200,255,0.6)' : 'rgba(255,60,60,0.7)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(game.cx(b.tile) * T, game.cy(b.tile) * T, r, 0, 7); ctx.fill(); ctx.stroke();
        }
      }
    }

    drawOverlaysOver(ctx) {
      const m = this.mode, G = this.G, game = this.game;
      if (!m || this.hover < 0) return;
      const t = this.hover, wx = (t % G.W) * T, wy = ((t / G.W) | 0) * T;
      if (m.kind === 'build') {
        const ok = game.canBuild(G.player, m.type, t).ok;
        ctx.fillStyle = ok ? 'rgba(80,255,120,0.35)' : 'rgba(255,60,60,0.35)';
        ctx.fillRect(wx, wy, T, T);
        ctx.strokeStyle = ok ? '#5f5' : '#f55'; ctx.lineWidth = 1.5; ctx.strokeRect(wx, wy, T, T);
      } else if (m.kind === 'launch') {
        const r = WP[m.weapon].radius * T;
        ctx.strokeStyle = '#ff5544'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(wx + T / 2, wy + T / 2, r, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(wx - 4, wy + T / 2); ctx.lineTo(wx + T + 4, wy + T / 2); ctx.moveTo(wx + T / 2, wy - 4); ctx.lineTo(wx + T / 2, wy + T + 4); ctx.stroke();
      }
    }

    drawBuilding(ctx, b, wx, wy) {
      const G = this.G, s = T * 0.84, h = s / 2;
      const col = G.countries[b.owner].color;
      ctx.save(); ctx.translate(wx, wy);
      if (b.progress < 1) ctx.globalAlpha = 0.55;
      ctx.fillStyle = BCOL[b.type] || '#888'; ctx.strokeStyle = col; ctx.lineWidth = 2;
      this.rrect(ctx, -h, -h, s, s, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.3;
      ctx.beginPath();
      switch (b.type) {
        case 'FARM': ctx.strokeStyle = '#6b5a1a'; for (let i = -1; i <= 1; i++) { ctx.moveTo(i * 3.5, -h + 3); ctx.lineTo(i * 3.5, h - 3); } ctx.stroke(); break;
        case 'MINE': ctx.moveTo(-4, 4); ctx.lineTo(4, -4); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(0, -6, 4, -2); ctx.stroke(); break;
        case 'OILWELL': ctx.moveTo(-4, 4); ctx.lineTo(0, -4); ctx.lineTo(4, 4); ctx.moveTo(-5, -2); ctx.lineTo(5, -4); ctx.stroke(); break;
        case 'FACTORY': ctx.moveTo(-5, 4); ctx.lineTo(-5, -1); ctx.lineTo(-2, -3); ctx.lineTo(-2, -1); ctx.lineTo(1, -3); ctx.lineTo(1, -1); ctx.lineTo(5, -1); ctx.lineTo(5, 4); ctx.closePath(); ctx.fill(); ctx.fillRect(3, -5, 1.6, 4); break;
        case 'BARRACKS': ctx.moveTo(-5, 4); ctx.lineTo(0, -4); ctx.lineTo(5, 4); ctx.closePath(); ctx.fill(); break;
        case 'ARMS': ctx.fillRect(-5, -1, 8, 4); ctx.fillRect(-2, -3, 4, 2); ctx.fillRect(2, -2.5, 4, 1.2); break;
        case 'AIRBASE': ctx.moveTo(0, -5); ctx.lineTo(2, 1); ctx.lineTo(5, 2); ctx.lineTo(0, 3); ctx.lineTo(-5, 2); ctx.lineTo(-2, 1); ctx.closePath(); ctx.fill(); break;
        case 'SILO': ctx.arc(0, 0, 4, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(1.5, 2); ctx.lineTo(-1.5, 2); ctx.closePath(); ctx.fill(); break;
        case 'AA': ctx.moveTo(-4, 4); ctx.lineTo(1, -4); ctx.moveTo(-1, 4); ctx.lineTo(4, -4); ctx.stroke(); ctx.fillRect(-5, 3, 8, 2); break;
      }
      ctx.restore();
      if (b.progress < 1) {
        ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(wx, wy, T * 0.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.progress); ctx.stroke();
      }
      const mh = BL[b.type].hp;
      if (b.hp < mh) this.hpBar(ctx, wx, wy - T * 0.62, b.hp / mh);
    }

    drawProjectiles(ctx) {
      const G = this.G, live = new Set();
      for (const p of G.projectiles) {
        live.add(p.id);
        const total = Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1;
        const k = 1 - Math.hypot(p.tx - p.x, p.ty - p.y) / total;
        const lift = p.kind === 'MISSILE' ? Math.sin(Math.PI * k) * Math.min(4, total * 0.12) : 0.25;
        const wx = p.x * T, wy = (p.y - lift) * T;
        let tr = this.trails.get(p.id);
        if (!tr) this.trails.set(p.id, (tr = []));
        tr.push([wx, wy]); if (tr.length > 18) tr.shift();
        ctx.strokeStyle = p.kind === 'MISSILE' ? 'rgba(230,230,230,0.6)' : 'rgba(40,40,40,0.35)'; ctx.lineWidth = p.kind === 'MISSILE' ? 2 : 1;
        ctx.beginPath(); tr.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        // เงา
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(p.x * T, p.y * T, 3, 1.5, 0, 0, 7); ctx.fill();
        const ang = Math.atan2(p.ty - p.y0, p.tx - p.x0);
        ctx.save(); ctx.translate(wx, wy); ctx.rotate(ang);
        ctx.fillStyle = G.countries[p.owner].color; ctx.strokeStyle = '#111'; ctx.lineWidth = 1;
        if (p.kind === 'MISSILE') { ctx.fillStyle = '#eee'; ctx.fillRect(-5, -1.5, 9, 3); ctx.fillStyle = '#c33'; ctx.fillRect(4, -1.5, 2, 3); ctx.fillStyle = '#fa3'; ctx.fillRect(-8, -1, 3, 2); }
        else { ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-4, -4); ctx.lineTo(-2, 0); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        ctx.restore();
      }
      for (const id of this.trails.keys()) if (!live.has(id)) this.trails.delete(id);
    }

    drawFx(ctx, now) {
      this.fx = this.fx.filter((f) => now - f.t0 < f.dur);
      for (const f of this.fx) {
        const k = (now - f.t0) / f.dur;
        if (f.type === 'blast' || f.type === 'destroyed') {
          const r = (f.type === 'destroyed' ? 1.4 : f.r || 1) * T;
          ctx.fillStyle = `rgba(255,${(200 - k * 150) | 0},60,${0.85 * (1 - k)})`;
          ctx.beginPath(); ctx.arc(f.x * T, f.y * T, r * (0.3 + k * 0.9), 0, 7); ctx.fill();
          ctx.fillStyle = `rgba(60,60,60,${0.5 * (1 - k)})`;
          ctx.beginPath(); ctx.arc(f.x * T + k * 6, f.y * T - k * 14, r * (0.2 + k * 0.6), 0, 7); ctx.fill();
          ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(f.x * T, f.y * T, r * (0.5 + k * 1.5), 0, 7); ctx.stroke();
        } else if (f.type === 'intercept') {
          ctx.fillStyle = `rgba(255,255,220,${1 - k})`;
          ctx.beginPath(); ctx.arc(f.x * T, (f.y - 0.5) * T, T * 0.3 * (1 + k * 2), 0, 7); ctx.fill();
        } else if (f.type === 'aa_fire') {
          ctx.strokeStyle = `rgba(255,240,120,${1 - k})`; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(f.x0 * T, f.y0 * T); ctx.lineTo(f.x1 * T, (f.y1 - 0.4) * T); ctx.stroke();
        } else if (f.type === 'death') {
          ctx.fillStyle = `rgba(90,90,90,${0.6 * (1 - k)})`;
          ctx.beginPath(); ctx.arc(f.x * T, f.y * T - k * 8, T * 0.3 * (1 + k), 0, 7); ctx.fill();
        } else if (f.type === 'launch') {
          ctx.fillStyle = `rgba(220,220,220,${0.6 * (1 - k)})`;
          ctx.beginPath(); ctx.arc(f.x * T, f.y * T, T * 0.4 * (1 + k * 1.5), 0, 7); ctx.fill();
        }
      }
    }

    // รูปย่อสำหรับการ์ดใน UI วาดด้วยฟังก์ชันเดียวกับบนแผนที่
    thumb(kind, type, color) {
      const S = 3, c = document.createElement('canvas'); c.width = c.height = T * S;
      const ctx = c.getContext('2d'); ctx.scale(S, S);
      const G = this.G;
      if (kind === 'b') {
        const saved = this.G; this.G = { countries: [{ color }] };
        this.drawBuilding(ctx, { type, owner: 0, progress: 1, hp: BL[type].hp }, T / 2, T / 2);
        this.G = saved;
      } else if (kind === 'u') {
        ctx.translate(T / 2, T / 2); ctx.fillStyle = color; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2;
        if (type === 'TANK') { ctx.rotate(-0.5); this.rrect(ctx, -T * 0.42, -T * 0.3, T * 0.84, T * 0.6, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = dark(color, 0.6); ctx.beginPath(); ctx.arc(0, 0, T * 0.17, 0, 7); ctx.fill(); ctx.fillRect(0, -1.2, T * 0.55, 2.4); }
        else { ctx.beginPath(); ctx.arc(0, 0, T * 0.34, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#111'; ctx.fillRect(-T * 0.16, -0.8, T * 0.32, 1.6); }
      } else {
        ctx.translate(T / 2, T / 2); ctx.rotate(-0.6); ctx.strokeStyle = '#111'; ctx.lineWidth = 0.8;
        if (type === 'MISSILE') { ctx.fillStyle = '#eee'; ctx.fillRect(-5, -1.6, 9, 3.2); ctx.fillStyle = '#c33'; ctx.fillRect(4, -1.6, 2.4, 3.2); ctx.fillStyle = '#fa3'; ctx.fillRect(-8, -1.1, 3, 2.2); }
        else { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-5, -5); ctx.lineTo(-2.5, 0); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      }
      return c.toDataURL();
    }

    // ---------- shapes ----------
    hpBar(ctx, x, y, f) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 6, y - 1.5, 12, 3);
      ctx.fillStyle = f > 0.6 ? '#5bd68a' : f > 0.3 ? '#f2c14e' : '#ff5b4b'; ctx.fillRect(x - 6, y - 1.5, 12 * Math.max(0, f), 3);
    }
    rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    star(ctx, x, y, R, r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath();
    }
  }

  IH.Renderer = Renderer;
})();
