// ระบบจำลองเกม: ทุกการกระทำเป็น "คำสั่ง" (issue -> exec) ผู้เล่นและ AI ใช้ชุดเดียวกัน
(function () {
  'use strict';
  const IH = window.IH, C = IH.CONTENT, STEP = IH.STEP;
  const BL = C.buildings, UN = C.units, WP = C.weapons, TR = C.terrains;
  const RES = ['money', 'food', 'metal', 'oil'];
  const N4 = (G, t) => {
    const x = t % G.W, y = (t / G.W) | 0, r = [];
    if (x > 0) r.push(t - 1); if (x < G.W - 1) r.push(t + 1);
    if (y > 0) r.push(t - G.W); if (y < G.H - 1) r.push(t + G.W);
    return r;
  };

  class Game {
    constructor(G) {
      this.G = G;
      this.rng = IH.makeRng(1);
      this.rng.setState(G.rngState);
      this.queue = [];
      this.h = {};
      this.over = G.over || null;
      this.terrDirty = false; this.terrFull = false; this.dirtyTiles = [];
      this.refreshCaches();
    }

    // ---------- events ----------
    on(n, f) { (this.h[n] || (this.h[n] = [])).push(f); }
    emit(n, d) { const a = this.h[n]; if (a) for (const f of a) f(d); }
    notify(c, text, kind) { this.emit('notify', { c, text, kind: kind || 'info' }); }

    // ---------- helpers ----------
    get player() { return this.G.player; }
    cname(c) { return c >= 0 ? this.G.countries[c].name : 'ดินแดนว่าง'; }
    atWar(a, b) { return a >= 0 && b >= 0 && a !== b && this.G.war[a * this.G.N + b] === 1; }
    passable(c, t) {
      const G = this.G;
      if (G.terrain[t] === 0) return false;
      const o = G.owner[t];
      return o < 0 || o === c || this.atWar(c, o);
    }
    tileOf(x, y) {
      const G = this.G;
      const tx = Math.max(0, Math.min(G.W - 1, Math.floor(x))), ty = Math.max(0, Math.min(G.H - 1, Math.floor(y)));
      return ty * G.W + tx;
    }
    cx(t) { return (t % this.G.W) + 0.5; }
    cy(t) { return ((t / this.G.W) | 0) + 0.5; }
    canAfford(c, cost) { const r = this.G.countries[c].res; for (const k in cost) if ((r[k] || 0) < cost[k]) return false; return true; }
    pay(c, cost) { const r = this.G.countries[c].res; for (const k in cost) r[k] -= cost[k]; }
    buildingsOf(c, type, complete) {
      const out = [];
      for (const id in this.G.buildings) {
        const b = this.G.buildings[id];
        if (b.owner === c && (!type || b.type === type) && (!complete || b.progress >= 1)) out.push(b);
      }
      return out;
    }
    unitsOf(c) { return this.G.units.filter((u) => u.owner === c && u.hp > 0); }
    warDays(a, b) { return this.G.day - this.G.warStart[a * this.G.N + b]; }

    // ---------- setup ----------
    addBuilding(c, type, t, complete) {
      const G = this.G;
      const b = { id: G.nextId++, type, tile: t, owner: c, hp: BL[type].hp, progress: complete ? 1 : 0, cd: 0 };
      G.buildings[b.id] = b; G.bldAt[t] = b.id;
      return b;
    }
    // จุดสุ่มรอบช่อง t ที่อยู่บนบกเสมอ (กันหน่วยเกิดในน้ำข้างเมืองริมทะเล)
    landNear(t, spread) {
      for (let k = 0; k < 8; k++) {
        const x = this.cx(t) + this.rng.range(-spread, spread), y = this.cy(t) + this.rng.range(-spread, spread);
        if (this.G.terrain[this.tileOf(x, y)]) return [x, y];
      }
      return [this.cx(t), this.cy(t)];
    }
    spawnUnit(c, type, x, y) {
      const u = { id: this.G.nextId++, type, owner: c, x, y, hp: UN[type].hp, path: null, dir: 0, capT: 0, capTile: -1, eng: false };
      this.G.units.push(u);
      return u;
    }
    spotsNear(c, center, type) {
      const G = this.G, out = [];
      const cx = center % G.W, cy = (center / G.W) | 0;
      for (let r = 1; r < 10 && out.length < 12; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue;
          const t = y * G.W + x;
          if (this.canBuild(c, type, t, true).ok) out.push(t);
        }
      }
      return out;
    }
    setupStart() {
      const G = this.G;
      for (const co of G.countries) {
        const f = this.spotsNear(co.id, co.capital, 'FARM');
        if (f.length) this.addBuilding(co.id, 'FARM', f[0], true);
        const b = this.spotsNear(co.id, co.capital, 'BARRACKS');
        if (b.length) this.addBuilding(co.id, 'BARRACKS', b[0], true);
        for (let i = 0; i < 4; i++) { const q = this.landNear(co.capital, 0.8); this.spawnUnit(co.id, 'INFANTRY', q[0], q[1]); }
      }
      this.refreshCaches();
      G.rngState = this.rng.getState();
    }

    canBuild(c, type, t, ignoreCost) {
      const G = this.G, d = BL[type];
      if (!d) return { ok: false, why: 'ไม่รู้จักอาคารนี้' };
      if (t < 0 || t >= G.W * G.H) return { ok: false, why: 'นอกแผนที่' };
      if (G.terrain[t] === 0) return { ok: false, why: 'สร้างบนน้ำไม่ได้' };
      if (G.owner[t] !== c) return { ok: false, why: 'ต้องสร้างในดินแดนของเรา' };
      if (G.bldAt[t] >= 0) return { ok: false, why: 'มีอาคารอยู่แล้ว' };
      if (G.cityAt[t] >= 0) return { ok: false, why: 'สร้างทับเมืองไม่ได้' };
      if (d.deposit) {
        if (G.deposit[t] !== d.deposit) return { ok: false, why: d.deposit === 1 ? 'ต้องสร้างบนแหล่งแร่โลหะ' : 'ต้องสร้างบนแหล่งน้ำมัน' };
      } else if (G.deposit[t]) return { ok: false, why: 'ช่องนี้เป็นแหล่งทรัพยากร เก็บไว้สร้างเหมือง/บ่อน้ำมัน' };
      if (!ignoreCost && !this.canAfford(c, d.cost)) return { ok: false, why: 'ทรัพยากรไม่พอ' };
      return { ok: true };
    }

    // ---------- commands ----------
    issue(c, type, args) { this.queue.push({ c, type, args: args || {} }); }
    flush() { const q = this.queue; this.queue = []; for (const cmd of q) this.exec(cmd); this.G.rngState = this.rng.getState(); }
    exec(cmd) {
      const co = this.G.countries[cmd.c];
      if (!co || !co.alive) return;
      const fn = this['cmd_' + cmd.type];
      if (!fn) return;
      const r = fn.call(this, cmd.c, cmd.args) || { ok: true };
      if (!r.ok && cmd.c === this.player) this.notify(cmd.c, r.why, 'bad');
      this.emit('command', { cmd, result: r });
      return r;
    }

    cmd_build(c, { type, tile }) {
      const r = this.canBuild(c, type, tile);
      if (!r.ok) return r;
      this.pay(c, BL[type].cost);
      this.addBuilding(c, type, tile, false);
      return { ok: true };
    }
    cmd_sell(c, { res, amount }) {
      const price = C.market[res], co = this.G.countries[c];
      amount = Math.floor(amount);
      if (!price || !(amount > 0)) return { ok: false, why: 'ขายไม่ได้' };
      if (co.res[res] < amount) return { ok: false, why: C.resources[res].name + 'ไม่พอขาย' };
      co.res[res] -= amount; co.res.money += amount * price;
      if (c === this.player) this.notify(c, 'ขาย' + C.resources[res].name + ' ' + amount + ' ได้เงิน ' + amount * price, 'good');
      return { ok: true };
    }
    cmd_demolish(c, { tile }) {
      const G = this.G, id = G.bldAt[tile];
      const b = G.buildings[id];
      if (!b || b.owner !== c) return { ok: false, why: 'ไม่มีอาคารของเราที่นี่' };
      const cost = BL[b.type].cost;
      for (const k in cost) G.countries[c].res[k] += Math.floor(cost[k] * 0.3);
      delete G.buildings[id]; G.bldAt[tile] = -1;
      return { ok: true };
    }
    cmd_train(c, { type }) {
      const d = UN[type] || WP[type];
      if (!d) return { ok: false, why: 'ไม่รู้จักหน่วยนี้' };
      const co = this.G.countries[c];
      if (!this.buildingsOf(c, d.from, true).length) return { ok: false, why: 'ต้องมี' + BL[d.from].name + 'ก่อน' };
      if (co.queue.length >= 30) return { ok: false, why: 'คิวผลิตเต็ม' };
      if (!this.canAfford(c, d.cost)) return { ok: false, why: 'ทรัพยากรไม่พอ' };
      this.pay(c, d.cost);
      co.queue.push({ type, t: d.time });
      return { ok: true };
    }
    spreadOffsets() {
      if (this._offs) return this._offs;
      const o = [];
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) o.push([dx, dy, dx * dx + dy * dy]);
      o.sort((a, b) => a[2] - b[2]);
      return (this._offs = o);
    }
    cmd_move(c, { ids, tile }) {
      const G = this.G;
      if (!(tile >= 0 && tile < G.W * G.H)) return { ok: false, why: 'นอกแผนที่' };
      const set = new Set(ids);
      const us = G.units.filter((u) => u.owner === c && u.hp > 0 && set.has(u.id));
      if (!us.length) return { ok: false, why: 'ยังไม่ได้เลือกหน่วย' };
      if (!this.passable(c, tile)) return { ok: false, why: G.terrain[tile] === 0 ? 'เดินบนน้ำไม่ได้' : 'ต้องประกาศสงครามกับ ' + this.cname(G.owner[tile]) + ' ก่อนจึงจะบุกได้' };
      const offs = this.spreadOffsets();
      const tx = tile % G.W, ty = (tile / G.W) | 0;
      let fails = 0, k = 0;
      for (const u of us) {
        let dest = tile;
        for (let tries = 0; tries < offs.length; tries++, k++) {
          const [dx, dy] = offs[k % offs.length];
          const x = tx + dx, y = ty + dy;
          if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue;
          const t = y * G.W + x;
          if (this.passable(c, t)) { dest = t; k++; break; }
        }
        const from = this.tileOf(u.x, u.y);
        let p = IH.findPath(this, c, from, dest);
        if (!p && dest !== tile) p = IH.findPath(this, c, from, tile);
        if (p) u.path = p.length ? p : null; else fails++;
      }
      if (fails === us.length) return { ok: false, why: 'ไปไม่ถึงจุดหมาย (ทางถูกปิดหรืออยู่คนละเกาะ)' };
      if (fails && c === this.player) this.notify(c, fails + ' หน่วยหาทางไปไม่ได้', 'bad');
      return { ok: true };
    }
    cmd_stop(c, { ids }) {
      const set = new Set(ids);
      for (const u of this.G.units) if (u.owner === c && set.has(u.id)) u.path = null;
      return { ok: true };
    }
    cmd_launch(c, { kind, tile }) {
      const G = this.G, d = WP[kind], co = G.countries[c];
      if (!d) return { ok: false, why: 'ไม่รู้จักอาวุธนี้' };
      if (!(tile >= 0 && tile < G.W * G.H)) return { ok: false, why: 'นอกแผนที่' };
      if (!(co.stock[kind] > 0)) return { ok: false, why: 'ไม่มี' + d.name + 'ในคลัง' };
      const o = G.owner[tile];
      if (!this.atWar(c, o)) return { ok: false, why: 'ยิงได้เฉพาะดินแดนของประเทศที่อยู่ในสงครามกับเรา' };
      const tx = this.cx(tile), ty = this.cy(tile);
      let base = null, bd = Infinity;
      for (const b of this.buildingsOf(c, d.from, true)) {
        const dd = Math.hypot(this.cx(b.tile) - tx, this.cy(b.tile) - ty);
        if (dd <= d.range && dd < bd) { bd = dd; base = b; }
      }
      if (!base) return { ok: false, why: 'เป้าหมายอยู่นอกระยะของ' + BL[d.from].name + ' (' + d.range + ' ช่อง)' };
      co.stock[kind]--;
      const p = { id: G.nextId++, kind, owner: c, base: base.tile, x0: this.cx(base.tile), y0: this.cy(base.tile), x: this.cx(base.tile), y: this.cy(base.tile), tx, ty, tested: [] };
      G.projectiles.push(p);
      this.emit('fx', { type: 'launch', x: p.x, y: p.y, kind });
      if (o === this.player) this.notify(o, this.cname(c) + ' ยิง' + d.name + 'เข้าหาเรา!', 'war');
      return { ok: true };
    }
    cmd_war(c, { target }) {
      const G = this.G, t = target;
      if (!(t >= 0 && t < G.N) || t === c || !G.countries[t].alive) return { ok: false, why: 'เป้าหมายไม่ถูกต้อง' };
      if (this.atWar(c, t)) return { ok: false, why: 'อยู่ในสงครามอยู่แล้ว' };
      const until = G.truce[c * G.N + t];
      if (until > G.day) return { ok: false, why: 'ยังอยู่ในสัญญาสงบศึกถึงวันที่ ' + until };
      G.war[c * G.N + t] = G.war[t * G.N + c] = 1;
      G.warStart[c * G.N + t] = G.warStart[t * G.N + c] = G.day;
      this.notify(-1, '⚔️ ' + this.cname(c) + ' ประกาศสงครามกับ ' + this.cname(t), c === this.player || t === this.player ? 'war' : 'info');
      this.emit('territory');
      return { ok: true };
    }
    cmd_peace(c, { target }) {
      const G = this.G, t = target;
      if (!this.atWar(c, t)) return { ok: false, why: 'ไม่ได้อยู่ในสงครามกับประเทศนี้' };
      if (G.countries[t].ai) {
        if (IH.aiAcceptPeace(this, t, c)) { this.makePeace(c, t); return { ok: true }; }
        if (c === this.player) this.notify(c, this.cname(t) + ' ปฏิเสธการเจรจาสันติภาพ', 'bad');
        return { ok: true };
      }
      if (G.pending.some((r) => r.from === c && r.to === t)) return { ok: true };
      const req = { id: G.nextId++, kind: 'peace', from: c, to: t, expires: G.day + 15 };
      G.pending.push(req);
      this.emit('request', req);
      return { ok: true };
    }
    cmd_answer(c, { id, yes }) {
      const G = this.G;
      const r = G.pending.find((q) => q.id === id && q.to === c);
      if (!r) return { ok: false, why: 'คำขอนี้หมดอายุแล้ว' };
      G.pending = G.pending.filter((q) => q !== r);
      if (yes && this.atWar(r.from, r.to)) this.makePeace(r.from, r.to);
      else if (r.from === this.player) this.notify(r.from, this.cname(c) + ' ปฏิเสธการเจรจาสันติภาพ', 'bad');
      return { ok: true };
    }
    makePeace(a, b) {
      const G = this.G, N = G.N;
      G.war[a * N + b] = G.war[b * N + a] = 0;
      G.truce[a * N + b] = G.truce[b * N + a] = G.day + 30;
      G.pending = G.pending.filter((r) => !((r.from === a && r.to === b) || (r.from === b && r.to === a)));
      // ถอนทหารที่อยู่ในดินแดนของอีกฝ่ายกลับเมืองหลวง
      for (const u of G.units) {
        const o = G.owner[this.tileOf(u.x, u.y)];
        if ((u.owner === a && o === b) || (u.owner === b && o === a)) {
          const cap = G.countries[u.owner].capital;
          const q = this.landNear(cap, 0.8); u.x = q[0]; u.y = q[1]; u.path = null;
        }
      }
      for (const u of G.units) if (u.path && u.path.some((t) => !this.passable(u.owner, t))) u.path = null;
      G.projectiles = G.projectiles.filter((p) => {
        const hit = (p.owner === a && G.owner[this.tileOf(p.tx, p.ty)] === b) || (p.owner === b && G.owner[this.tileOf(p.tx, p.ty)] === a);
        if (hit && WP[p.kind].reusable && !p.back) { this.turnBack(p); return true; }
        return !hit;
      });
      this.notify(-1, '🕊️ ' + this.cname(a) + ' และ ' + this.cname(b) + ' ลงนามสันติภาพ (สงบศึก 30 วัน)', a === this.player || b === this.player ? 'good' : 'info');
      this.emit('territory');
    }

    // ---------- simulation ----------
    step() {
      if (this.over) return;
      const q = this.queue; this.queue = [];
      for (const cmd of q) this.exec(cmd);
      this.stepBuildings();
      this.stepUnits();
      this.stepProjectiles();
      const G = this.G;
      G.step++;
      if (G.step % IH.DAY_STEPS === 0) this.dayTick();
      if (this.terrDirty) { const tl = this.terrFull ? null : this.dirtyTiles; this.terrDirty = false; this.terrFull = false; this.dirtyTiles = []; this.emit('territory', tl); }
      G.rngState = this.rng.getState();
    }

    stepBuildings() {
      const G = this.G;
      for (const id in G.buildings) {
        const b = G.buildings[id];
        if (b.cd > 0) b.cd -= STEP;
        if (b.progress < 1) {
          b.progress += STEP / BL[b.type].time;
          if (b.progress >= 1) {
            b.progress = 1;
            if (b.owner === this.player) this.notify(b.owner, 'สร้าง' + BL[b.type].name + 'เสร็จแล้ว', 'good');
          }
        }
      }
    }

    stepUnits() {
      const G = this.G, units = G.units, CELL = 4;
      const grid = new Map();
      for (const u of units) {
        if (u.hp <= 0) continue;
        const key = ((u.x / CELL) | 0) + ((u.y / CELL) | 0) * 1024;
        let a = grid.get(key); if (!a) grid.set(key, (a = [])); a.push(u);
      }
      const near = (x, y, r, fn) => {
        const x0 = ((x - r) / CELL) | 0, x1 = ((x + r) / CELL) | 0, y0 = ((y - r) / CELL) | 0, y1 = ((y + r) / CELL) | 0;
        for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
          const a = grid.get(gx + gy * 1024);
          if (a) for (const v of a) fn(v);
        }
      };
      for (const u of units) {
        if (u.hp <= 0) continue;
        const d = UN[u.type];
        // ต่อสู้
        let best = null, bd = d.range * d.range;
        near(u.x, u.y, d.range, (v) => {
          if (v.hp > 0 && this.atWar(u.owner, v.owner)) {
            const dd = (v.x - u.x) ** 2 + (v.y - u.y) ** 2;
            if (dd < bd) { bd = dd; best = v; }
          }
        });
        u.eng = !!best;
        if (best) {
          u.fx = best.x; u.fy = best.y;
          const t = this.tileOf(best.x, best.y);
          let defm = TR[G.terrain[t]].def;
          if (G.cityAt[t] >= 0 && G.owner[t] === best.owner) defm *= 1.5;
          best.hp -= (d.atk * STEP * (0.8 + this.rng.next() * 0.4)) / defm;
          continue;
        }
        // เดิน
        if (u.path && u.path.length) {
          const n = u.path[0];
          if (!this.passable(u.owner, n)) u.path = null;
          else {
            const nx = this.cx(n), ny = this.cy(n);
            const cur = this.tileOf(u.x, u.y);
            const sp = (d.speed / TR[G.terrain[cur]].move) * STEP;
            const dx = nx - u.x, dy = ny - u.y, dist = Math.hypot(dx, dy);
            if (dist <= sp) { u.x = nx; u.y = ny; u.path.shift(); if (!u.path.length) u.path = null; }
            else { u.x += (dx / dist) * sp; u.y += (dy / dist) * sp; }
            u.dir = Math.atan2(dy, dx);
          }
        }
        // ยึดดินแดน
        const t = this.tileOf(u.x, u.y), o = G.owner[t];
        if (this.atWar(u.owner, o)) {
          if (u.capTile !== t) { u.capTile = t; u.capT = 0; }
          let contested = false;
          near(u.x, u.y, 2.2, (v) => {
            if (!contested && v.hp > 0 && this.atWar(u.owner, v.owner) && (v.x - u.x) ** 2 + (v.y - u.y) ** 2 < 4.84) contested = true;
          });
          if (!contested) {
            u.capT += STEP;
            const need = G.cityAt[t] >= 0 ? (G.cities[G.cityAt[t]].capital ? 6 : 2.5) : 0.3;
            if (u.capT >= need) {
              u.capT = 0;
              this.captureTile(t, u.owner);
              if (G.countries[u.owner].alive) {
                const x = t % G.W, y = (t / G.W) | 0;
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                  const xx = x + dx, yy = y + dy;
                  if (xx < 0 || yy < 0 || xx >= G.W || yy >= G.H) continue;
                  const nt = yy * G.W + xx;
                  if (G.terrain[nt] && G.cityAt[nt] < 0 && this.atWar(u.owner, G.owner[nt])) this.captureTile(nt, u.owner);
                }
              }
            }
          }
        } else u.capTile = -1;
      }
      let dead = false;
      for (const u of units) if (u.hp <= 0) {
        dead = true;
        this.emit('fx', { type: 'death', x: u.x, y: u.y, unit: u.type });
      }
      if (dead) G.units = units.filter((u) => u.hp > 0);
    }

    stepProjectiles() {
      const G = this.G;
      if (!G.projectiles.length) return;
      const aas = Object.values(G.buildings).filter((b) => b.type === 'AA' && b.progress >= 1);
      const A = BL.AA.aa;
      for (const p of G.projectiles) {
        if (p.dead) continue;
        const d = WP[p.kind];
        for (const b of aas) {
          if (b.cd > 0 || !this.atWar(b.owner, p.owner) || p.tested.includes(b.id)) continue;
          const bx = this.cx(b.tile), by = this.cy(b.tile);
          if ((bx - p.x) ** 2 + (by - p.y) ** 2 > A.radius * A.radius) continue;
          b.cd = A.reload; p.tested.push(b.id);
          this.emit('fx', { type: 'aa_fire', x0: bx, y0: by, x1: p.x, y1: p.y });
          if (this.rng.next() < A.chance[p.kind] * Math.max(0.3, b.hp / BL.AA.hp)) {
            p.dead = true;
            this.emit('fx', { type: 'intercept', x: p.x, y: p.y });
            if (b.owner === this.player) this.notify(b.owner, 'สกัด' + d.name + 'ของ ' + this.cname(p.owner) + ' ได้', 'good');
            else if (p.owner === this.player) this.notify(p.owner, d.name + 'ของเราถูกสกัด', 'bad');
            break;
          }
        }
        if (p.dead) continue;
        const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy), s = d.speed * STEP;
        if (dist <= s) {
          p.x = p.tx; p.y = p.ty;
          if (d.reusable && p.back) this.landJet(p);
          else if (d.reusable) { this.explode(p); this.turnBack(p); }
          else { p.dead = true; this.explode(p); }
        } else { p.x += (dx / dist) * s; p.y += (dy / dist) * s; }
      }
      G.projectiles = G.projectiles.filter((p) => !p.dead);
    }

    // เครื่องบิน: ทิ้งระเบิดแล้วบินกลับฐาน (ระหว่างทางกลับยังโดนยิงได้)
    turnBack(p) { p.back = true; p.tested = []; p.x0 = p.x; p.y0 = p.y; p.tx = this.cx(p.base); p.ty = this.cy(p.base); }
    landJet(p) {
      p.dead = true;
      const G = this.G, co = G.countries[p.owner];
      const b = G.buildings[G.bldAt[p.base]];
      if (co.alive && b && b.owner === p.owner && b.type === WP[p.kind].from) { co.stock[p.kind] = (co.stock[p.kind] || 0) + 1; return; }
      // ฐานเดิมหายไป: ลงจอดฐานอื่นของตัวเองถ้ามี
      if (co.alive && this.buildingsOf(p.owner, WP[p.kind].from, true).length) { co.stock[p.kind] = (co.stock[p.kind] || 0) + 1; return; }
      if (p.owner === this.player) this.notify(p.owner, WP[p.kind].name + 'ไม่มีฐานให้ลงจอด สูญหาย', 'bad');
    }

    explode(p) {
      const G = this.G, d = WP[p.kind], r = d.radius;
      this.emit('fx', { type: 'blast', x: p.x, y: p.y, r, kind: p.kind });
      for (const u of G.units) {
        if (u.owner === p.owner || u.hp <= 0) continue;
        const dd = Math.hypot(u.x - p.x, u.y - p.y);
        if (dd <= r) u.hp -= d.dmg * (1 - (0.5 * dd) / r);
      }
      const x0 = Math.floor(p.x - r), x1 = Math.floor(p.x + r), y0 = Math.floor(p.y - r), y1 = Math.floor(p.y + r);
      for (let y = Math.max(0, y0); y <= Math.min(G.H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(G.W - 1, x1); x++) {
        const t = y * G.W + x;
        const dd = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
        if (dd > r) continue;
        const f = 1 - (0.5 * dd) / r;
        const b = G.buildings[G.bldAt[t]];
        if (b && b.owner !== p.owner) {
          b.hp -= d.dmg * 0.8 * f;
          if (b.hp <= 0) this.destroyBuilding(b, p.owner);
        }
        const ci = G.cityAt[t];
        if (ci >= 0 && G.owner[t] !== p.owner) G.cities[ci].hp = Math.max(20, G.cities[ci].hp - d.dmg * 0.25 * f);
      }
    }

    destroyBuilding(b, by) {
      const G = this.G;
      delete G.buildings[b.id];
      G.bldAt[b.tile] = -1;
      this.emit('fx', { type: 'destroyed', x: this.cx(b.tile), y: this.cy(b.tile) });
      const nm = BL[b.type].name;
      if (b.owner === this.player) this.notify(b.owner, nm + 'ของเราถูกทำลายโดย ' + this.cname(by), 'bad');
      else if (by === this.player) this.notify(by, 'ทำลาย' + nm + 'ของ ' + this.cname(b.owner) + ' สำเร็จ', 'good');
    }

    captureTile(t, c) {
      const G = this.G, prev = G.owner[t];
      if (prev === c) return;
      G.owner[t] = c;
      this.terrDirty = true; this.dirtyTiles.push(t);
      const b = G.buildings[G.bldAt[t]];
      if (b) b.owner = c;
      const ci = G.cityAt[t];
      if (ci >= 0) {
        const city = G.cities[ci];
        this.notify(-1, '🏙️ ' + this.cname(c) + ' ยึดเมือง ' + city.name + ' จาก ' + this.cname(prev), c === this.player ? 'good' : prev === this.player ? 'bad' : 'info');
        if (prev >= 0 && G.countries[prev].capital === t) this.capitulate(prev, c);
      }
    }

    capitulate(x, by) {
      const G = this.G, co = G.countries[x], N = G.N;
      const cap = co.capital;
      co.alive = false; co.capital = -1; co.queue = [];
      if (G.cityAt[cap] >= 0) G.cities[G.cityAt[cap]].capital = false;
      for (let t = 0; t < G.W * G.H; t++) if (G.owner[t] === x) G.owner[t] = by;
      for (const id in G.buildings) if (G.buildings[id].owner === x) G.buildings[id].owner = by;
      for (const u of G.units) if (u.owner === x) u.hp = 0;
      for (const p of G.projectiles) if (p.owner === x) p.dead = true;
      for (let i = 0; i < N; i++) G.war[x * N + i] = G.war[i * N + x] = 0;
      G.pending = G.pending.filter((r) => r.from !== x && r.to !== x);
      this.terrDirty = true; this.terrFull = true;
      this.notify(-1, '🏳️ ' + co.name + ' ยอมแพ้! ดินแดนทั้งหมดตกเป็นของ ' + this.cname(by), by === this.player ? 'good' : x === this.player ? 'bad' : 'war');
      this.checkOver();
    }

    checkOver() {
      if (this.over) return;
      const G = this.G;
      const alive = G.countries.filter((c) => c.alive);
      const p = G.player;
      if (p >= 0 && !G.countries[p].alive && !G.countries[p].ai) this.over = 'lose';
      else if (alive.length === 1) this.over = alive[0].id === p && !G.countries[p].ai ? 'win' : 'end';
      if (this.over) {
        G.over = this.over;
        this.emit('gameover', { result: this.over, winner: alive.length === 1 ? alive[0].id : -1 });
      }
    }

    // ---------- daily ----------
    dayTick() {
      const G = this.G;
      G.day++;
      this.refreshCaches();
      for (const co of G.countries) if (co.alive) { this.economy(co); this.production(co); }
      for (const u of G.units) {
        const co = G.countries[u.owner], d = UN[u.type];
        let short = false;
        for (const k in d.upkeep) if (co.shortage[k]) short = true;
        if (short) u.hp -= 4;
        else if (!u.eng && G.owner[this.tileOf(u.x, u.y)] === u.owner) u.hp = Math.min(d.hp, u.hp + 3);
      }
      for (const c of G.cities) c.hp = Math.min(100, c.hp + 2);
      for (const id in G.buildings) { const b = G.buildings[id]; b.hp = Math.min(BL[b.type].hp, b.hp + 1); }
      if (G.day % 2 === 0) this.resolvePockets();
      G.pending = G.pending.filter((r) => r.expires > G.day);
      for (const co of G.countries) if (co.alive && co.ai && (G.day + co.id) % 2 === 0) IH.aiThink(this, co.id);
      this.checkOver();
    }

    economy(co) {
      const G = this.G, c = co.id;
      const inc = { money: 0, food: 0, metal: 0, oil: 0 };
      for (const city of G.cities) {
        if (G.owner[city.tile] !== c) continue;
        inc.money += (city.capital ? C.city.capitalMoney : C.city.money) * (city.hp / 100);
        inc.food += C.city.food;
      }
      for (const id in G.buildings) {
        const b = G.buildings[id];
        if (b.owner !== c) continue;
        const d = BL[b.type];
        if (b.progress >= 1 && d.produce) for (const k in d.produce) inc[k] += d.produce[k] * Math.max(0.25, b.hp / d.hp);
        if (d.upkeep) for (const k in d.upkeep) inc[k] -= d.upkeep[k];
      }
      for (const u of G.units) if (u.owner === c) { const up = UN[u.type].upkeep; for (const k in up) inc[k] -= up[k]; }
      if (co.ai && inc.money > 0 && !G.countries[G.player].ai) inc.money *= (C.difficulty[G.difficulty] || C.difficulty.normal).income;
      const was = co.shortage || {};
      co.shortage = {};
      for (const k of RES) {
        co.res[k] += inc[k];
        if (co.res[k] < 0) {
          co.res[k] = 0; co.shortage[k] = true;
          if (c === this.player && !was[k]) this.notify(c, 'ขาดแคลน' + C.resources[k].name + '! ทหารที่ใช้' + C.resources[k].name + 'จะอ่อนแรงลง', 'bad');
        }
      }
      co.income = inc;
    }

    production(co) {
      const slots = {};
      for (const b of this.buildingsOf(co.id, null, true)) slots[b.type] = (slots[b.type] || 0) + 1;
      for (const item of co.queue) {
        const d = UN[item.type] || WP[item.type];
        if (!(slots[d.from] > 0)) continue;
        slots[d.from]--;
        item.t--;
        if (item.t > 0) continue;
        item.done = true;
        if (UN[item.type]) {
          const bs = this.buildingsOf(co.id, d.from, true);
          const b = bs[this.rng.int(bs.length)];
          const q = this.landNear(b.tile, 0.4); this.spawnUnit(co.id, item.type, q[0], q[1]);
          if (co.id === this.player) this.notify(co.id, d.name + 'พร้อมรบแล้ว', 'good');
        } else {
          co.stock[item.type] = (co.stock[item.type] || 0) + 1;
          if (co.id === this.player) this.notify(co.id, d.name + 'เข้าคลังแล้ว', 'good');
        }
      }
      co.queue = co.queue.filter((q) => !q.done);
    }

    // ดินแดนที่ถูกตัดขาดจากเมืองหลวงและไม่มีทหารของตัวเองอยู่ จะตกเป็นของศัตรูที่ล้อมไว้
    resolvePockets() {
      const G = this.G, N = G.W * G.H;
      const seen = new Uint8Array(N);
      const stack = [];
      for (const co of G.countries) {
        const s = co.capital;
        if (!co.alive || s < 0 || G.owner[s] !== co.id) continue;
        seen[s] = 1; stack.push(s);
        while (stack.length) {
          const t = stack.pop();
          for (const n of N4(G, t)) if (!seen[n] && G.owner[n] === co.id) { seen[n] = 1; stack.push(n); }
        }
      }
      const unitTiles = new Set();
      for (const u of G.units) unitTiles.add(this.tileOf(u.x, u.y) * 16 + u.owner);
      for (let t0 = 0; t0 < N; t0++) {
        if (seen[t0] || G.owner[t0] < 0 || !G.terrain[t0]) continue;
        const o = G.owner[t0];
        const comp = [t0]; seen[t0] = 1;
        const cnt = new Map();
        let hasUnit = false;
        for (let i = 0; i < comp.length; i++) {
          const t = comp[i];
          if (unitTiles.has(t * 16 + o)) hasUnit = true;
          for (const n of N4(G, t)) {
            const on = G.owner[n];
            if (on === o) { if (!seen[n]) { seen[n] = 1; comp.push(n); } }
            else if (on >= 0 && this.atWar(o, on)) cnt.set(on, (cnt.get(on) || 0) + 1);
          }
        }
        if (hasUnit || !cnt.size) continue;
        let best = -1, bc = 0;
        for (const [k, v] of cnt) if (v > bc) { bc = v; best = k; }
        for (const t of comp) this.captureTile(t, best);
        if (comp.length >= 5 && (best === this.player || o === this.player)) this.notify(-1, 'ดินแดน ' + comp.length + ' ช่องของ ' + this.cname(o) + ' ถูกโอบล้อมและตกเป็นของ ' + this.cname(best), best === this.player ? 'good' : 'bad');
      }
    }

    refreshCaches() {
      const G = this.G, NC = G.N, W = G.W;
      const own = Array.from({ length: NC }, () => []);
      const nb = new Uint8Array(NC * NC);
      const sx = new Float64Array(NC), sy = new Float64Array(NC);
      for (let t = 0; t < W * G.H; t++) {
        const o = G.owner[t];
        if (o < 0) continue;
        own[o].push(t);
        const x = t % W, y = (t / W) | 0;
        sx[o] += x; sy[o] += y;
        if (x + 1 < W) { const o2 = G.owner[t + 1]; if (o2 >= 0 && o2 !== o) nb[o * NC + o2] = nb[o2 * NC + o] = 1; }
        if (y + 1 < G.H) { const o2 = G.owner[t + W]; if (o2 >= 0 && o2 !== o) nb[o * NC + o2] = nb[o2 * NC + o] = 1; }
      }
      const str = new Float64Array(NC);
      for (const u of G.units) { const d = UN[u.type]; str[u.owner] += d.atk * (u.hp / d.hp); }
      for (const co of G.countries) str[co.id] += co.stock.DRONE * 4 + co.stock.MISSILE * 10 + (co.stock.JET || 0) * 9 + 1;
      const cent = own.map((a, c) => (a.length ? [sx[c] / a.length + 0.5, sy[c] / a.length + 0.5] : null));
      this.cache = { own, nb, str, cent };
    }
    strength(c) { return this.cache.str[c]; }
    neighbors(a, b) { return this.cache.nb[a * this.G.N + b] === 1; }
  }

  IH.Game = Game;
})();
