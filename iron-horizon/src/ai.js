// AI ประเทศคู่แข่ง: อ่านสถานะโลกแล้ว "ส่งคำสั่ง" แบบเดียวกับผู้เล่น (game.issue)
(function () {
  'use strict';
  const IH = window.IH, C = IH.CONTENT;
  const BL = C.buildings, UN = C.units, WP = C.weapons;

  function countBuildings(game, c) {
    const n = {};
    for (const k in BL) n[k] = 0;
    for (const b of game.buildingsOf(c)) n[b.type]++;
    return n;
  }

  function findSpot(game, c, type, pref) {
    const G = game.G, own = game.cache.own[c], d = BL[type];
    if (!own || !own.length) return -1;
    const cap = G.countries[c].capital;
    const cx = cap % G.W, cy = (cap / G.W) | 0;
    let best = -1, bs = -Infinity;
    const consider = (t) => {
      if (!game.canBuild(c, type, t, true).ok) return;
      const dc = Math.hypot((t % G.W) - cx, ((t / G.W) | 0) - cy);
      let s = game.rng.next() * 2;
      if (pref === 'core') s -= dc;
      else if (pref === 'mid') s -= Math.abs(dc - 7);
      else s -= dc * 0.2;
      if (s > bs) { bs = s; best = t; }
    };
    if (d.deposit) { for (const t of own) if (G.deposit[t] === d.deposit) consider(t); }
    else for (let k = 0; k < 80; k++) consider(own[game.rng.int(own.length)]);
    return best;
  }

  function tryBuild(game, c, type, pref) {
    if (!game.canAfford(c, BL[type].cost)) return false;
    const t = findSpot(game, c, type, pref);
    if (t < 0) return false;
    game.issue(c, 'build', { type, tile: t });
    return true;
  }

  IH.aiAcceptPeace = function (game, ai, other) {
    const mine = game.strength(ai), theirs = game.strength(other);
    const days = game.warDays(ai, other);
    if (days < 8) return false;
    return mine < theirs * 0.8 || (days > 40 && mine < theirs * 1.2);
  };

  IH.aiThink = function (game, c) {
    const G = game.G, co = G.countries[c], day = G.day, rng = game.rng;
    const res = co.res, inc = co.income || {};
    const n = countBuildings(game, c);
    const has = (type) => game.buildingsOf(c, type, true).length > 0;
    const ownCities = G.cities.filter((ct) => G.owner[ct.tile] === c).length;
    const D = C.difficulty[G.difficulty] || C.difficulty.normal;
    const isHuman = (i) => i === G.player && !G.countries[i].ai;
    const enemies = [];
    for (let i = 0; i < G.N; i++) if (game.atWar(c, i)) enemies.push(i);

    // ---- เศรษฐกิจ: สร้างอาคารทีละหลังตามลำดับความจำเป็น ----
    if ((inc.food || 0) < 3 && res.money > 150) tryBuild(game, c, 'FARM', 'core');
    else if (n.MINE < Math.min(3, 1 + Math.floor(day / 40)) && res.money > 260) tryBuild(game, c, 'MINE');
    else if (n.OILWELL < (n.ARMS ? 2 : 1) && res.money > 300 && res.metal > 15) tryBuild(game, c, 'OILWELL');
    else if (!n.BARRACKS) tryBuild(game, c, 'BARRACKS', 'core');
    else if (day > 8 && n.FACTORY < 2 + Math.floor(day / 50) && res.money > 450) tryBuild(game, c, 'FACTORY', 'core');
    else if (day > 12 && !n.ARMS) tryBuild(game, c, 'ARMS', 'core');
    else if (day > 22 && !n.AIRBASE) tryBuild(game, c, 'AIRBASE', 'mid');
    else if (day > 28 && n.AA < 1 + Math.floor(day / 45)) tryBuild(game, c, 'AA', rng.next() < 0.5 ? 'core' : 'mid');
    else if (day > 45 && !n.AIRFIELD) tryBuild(game, c, 'AIRFIELD', 'core');
    else if (day > 60 && !n.SILO) tryBuild(game, c, 'SILO', 'core');
    else if (res.money > 800 && n.FACTORY < ownCities + 1) tryBuild(game, c, 'FACTORY', 'core');
    else if (res.money > 1500 && n.BARRACKS < 2) tryBuild(game, c, 'BARRACKS', 'mid');

    // ---- ขายทรัพยากรส่วนเกิน ----
    if (res.metal > 400) game.issue(c, 'sell', { res: 'metal', amount: res.metal - 250 });
    if (res.oil > 300) game.issue(c, 'sell', { res: 'oil', amount: res.oil - 200 });
    if (res.food > 500 && (inc.food || 0) > 0) game.issue(c, 'sell', { res: 'food', amount: res.food - 300 });

    // ---- กองทัพ ----
    const myUnits = game.unitsOf(c);
    const queuedUnits = co.queue.filter((q) => UN[q.type]).length;
    const desired = Math.min(45, Math.round((4 + Math.floor(day / 6) + (enemies.length ? 6 : 0)) * D.units));
    let trained = 0;
    while (myUnits.length + queuedUnits + trained < desired && trained < 3) {
      const reserve = 150;
      const rr = rng.next();
      if (has('ARMS') && rr < 0.12 && res.metal >= 35 && res.money > UN.ARTILLERY.cost.money + reserve) game.issue(c, 'train', { type: 'ARTILLERY' });
      else if (has('ARMS') && rr < 0.45 && res.metal >= 30 && res.oil >= 12 && res.money > UN.TANK.cost.money + reserve) game.issue(c, 'train', { type: 'TANK' });
      else if (has('BARRACKS') && res.money > UN.INFANTRY.cost.money + reserve && res.food > 20) game.issue(c, 'train', { type: 'INFANTRY' });
      else break;
      trained++; // คำสั่งที่จ่ายไม่ไหวจะถูกปฏิเสธตอนประมวลผล
    }
    const qd = co.queue.filter((q) => q.type === 'DRONE').length, qm = co.queue.filter((q) => q.type === 'MISSILE').length;
    if (has('AIRBASE') && co.stock.DRONE + qd < 6 && res.money > 400) game.issue(c, 'train', { type: 'DRONE' });
    if (has('SILO') && co.stock.MISSILE + qm < 2 && res.money > 700) game.issue(c, 'train', { type: 'MISSILE' });
    const qj = co.queue.filter((q) => q.type === 'JET').length;
    if (has('AIRFIELD') && (co.stock.JET || 0) + qj < 3 && res.money > 800 && res.oil > 15) game.issue(c, 'train', { type: 'JET' });

    // ---- ประกาศสงคราม ----
    if (!enemies.length && day >= 35 && rng.next() < 0.22) {
      let target = -1, ts = Infinity;
      for (let i = 0; i < G.N; i++) {
        if (i === c || !G.countries[i].alive || !game.neighbors(c, i)) continue;
        if (G.truce[c * G.N + i] > day) continue;
        if (isHuman(i) && day < D.warDay) continue;
        const s = game.strength(i) * (isHuman(i) ? D.warMul : 1);
        if (s < ts) { ts = s; target = i; }
      }
      // ยิ่งสงบนานยิ่งกระหายสงคราม
      const need = Math.max(0.85, 1.3 - (day - 35) / 400);
      if (target >= 0 && game.strength(c) > ts * need) game.issue(c, 'war', { target });
    }

    // ---- สั่งการรบ ----
    if (enemies.length) {
      const es = new Set(enemies);
      // ศัตรูที่บุกเข้ามาในดินแดน
      const threats = G.units.filter((u) => es.has(u.owner) && G.owner[game.tileOf(u.x, u.y)] === c);
      const ecities = G.cities.filter((ct) => es.has(G.owner[ct.tile]));
      const groups = new Map();
      const idle = myUnits.filter((u) => !u.path && !u.eng);
      for (const u of idle) {
        let targetTile = -1, bd = Infinity;
        const r = rng.next();
        if (threats.length && r < 0.35) {
          for (const v of threats) { const d = (v.x - u.x) ** 2 + (v.y - u.y) ** 2; if (d < bd) { bd = d; targetTile = game.tileOf(v.x, v.y); } }
        } else if (r < 0.85) {
          for (const ct of ecities) { const d = (game.cx(ct.tile) - u.x) ** 2 + (game.cy(ct.tile) - u.y) ** 2; if (d < bd) { bd = d; targetTile = ct.tile; } }
        }
        if (targetTile < 0) continue;
        if (!groups.has(targetTile)) groups.set(targetTile, []);
        groups.get(targetTile).push(u.id);
      }
      for (const [tile, ids] of groups) game.issue(c, 'move', { ids, tile });

      // โดรน: ยิงใส่กองทัพศัตรู
      const bases = game.buildingsOf(c, 'AIRBASE', true);
      let drones = co.stock.DRONE;
      for (let k = 0; k < 2 && drones > 0 && bases.length; k++) {
        const cand = G.units.filter((u) => es.has(u.owner) && es.has(G.owner[game.tileOf(u.x, u.y)]) &&
          bases.some((b) => Math.hypot(game.cx(b.tile) - u.x, game.cy(b.tile) - u.y) <= WP.DRONE.range));
        let tile = -1;
        if (cand.length) { const u = cand[rng.int(cand.length)]; tile = game.tileOf(u.x, u.y); }
        else {
          const bs = Object.values(G.buildings).filter((b) => es.has(b.owner) && bases.some((a) => Math.hypot(game.cx(a.tile) - game.cx(b.tile), game.cy(a.tile) - game.cy(b.tile)) <= WP.DRONE.range));
          if (bs.length) tile = bs[rng.int(bs.length)].tile;
        }
        if (tile < 0) break;
        game.issue(c, 'launch', { kind: 'DRONE', tile });
        drones--;
      }
      // ขีปนาวุธ: ยิงใส่อาคารสำคัญ
      const silos = game.buildingsOf(c, 'SILO', true);
      if (co.stock.MISSILE > 0 && silos.length) {
        const pri = { AA: 5, ARMS: 4, AIRBASE: 4, AIRFIELD: 4, SILO: 3, FACTORY: 2, BARRACKS: 2 };
        let best = null, bs = 0;
        for (const id in G.buildings) {
          const b = G.buildings[id];
          if (!es.has(b.owner) || !silos.some((s) => Math.hypot(game.cx(s.tile) - game.cx(b.tile), game.cy(s.tile) - game.cy(b.tile)) <= WP.MISSILE.range)) continue;
          const s = (pri[b.type] || 1) + rng.next();
          if (s > bs) { bs = s; best = b; }
        }
        if (best) game.issue(c, 'launch', { kind: 'MISSILE', tile: best.tile });
      }

      // เครื่องบิน: ทิ้งระเบิดใส่กองทัพหรืออาคารศัตรู
      const fields = game.buildingsOf(c, 'AIRFIELD', true);
      if ((co.stock.JET || 0) > 0 && fields.length) {
        const inR = (x, y) => fields.some((f) => Math.hypot(game.cx(f.tile) - x, game.cy(f.tile) - y) <= WP.JET.range);
        const cand = G.units.filter((u) => es.has(u.owner) && es.has(G.owner[game.tileOf(u.x, u.y)]) && inR(u.x, u.y));
        let tile = -1;
        if (cand.length) { const u = cand[rng.int(cand.length)]; tile = game.tileOf(u.x, u.y); }
        else { const bs = Object.values(G.buildings).filter((b) => es.has(b.owner) && inR(game.cx(b.tile), game.cy(b.tile))); if (bs.length) tile = bs[rng.int(bs.length)].tile; }
        if (tile >= 0) game.issue(c, 'launch', { kind: 'JET', tile });
      }

      // ขอสันติภาพเมื่อเสียเปรียบหนัก
      for (const e of enemies) {
        if (game.warDays(c, e) > 20 && game.strength(c) < game.strength(e) * 0.45 && rng.next() < 0.3) game.issue(c, 'peace', { target: e });
      }
    }
  };
})();
