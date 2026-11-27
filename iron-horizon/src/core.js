// แกนกลาง: ตัวสุ่มแบบกำหนดผลได้ (seed), heap, การหาเส้นทาง A*, บันทึก/โหลด
(function () {
  'use strict';
  const IH = (window.IH = window.IH || {});
  IH.T = 16; // พิกเซลโลกต่อ 1 ช่อง
  IH.STEP = 0.1; // วินาทีจำลองต่อ 1 สเต็ป
  IH.DAY_STEPS = 10; // สเต็ปต่อ 1 วันในเกม

  IH.makeRng = function (seed) {
    let s = seed >>> 0 || 1;
    return {
      next() {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      int(n) { return Math.floor(this.next() * n); },
      range(a, b) { return a + this.next() * (b - a); },
      pick(a) { return a[Math.floor(this.next() * a.length)]; },
      getState() { return s; },
      setState(v) { s = v | 0; },
    };
  };

  IH.hashString = function (str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h || 1;
  };

  class Heap {
    constructor() { this.k = []; this.v = []; }
    get size() { return this.k.length; }
    push(key, val) {
      const k = this.k, v = this.v;
      let i = k.length; k.push(key); v.push(val);
      while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
      k[i] = key; v[i] = val;
    }
    pop() {
      const k = this.k, v = this.v;
      const top = v[0];
      const lk = k.pop(), lv = v.pop();
      const n = k.length;
      if (n > 0) {
        let i = 0;
        for (;;) {
          const l = 2 * i + 1; if (l >= n) break;
          const r = l + 1; const m = r < n && k[r] < k[l] ? r : l;
          if (k[m] >= lk) break;
          k[i] = k[m]; v[i] = v[m]; i = m;
        }
        k[i] = lk; v[i] = lv;
      }
      return top;
    }
  }
  IH.Heap = Heap;

  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];

  // หาเส้นทางบนบกสำหรับประเทศ c (เข้าได้เฉพาะดินแดนตัวเอง ดินแดนว่าง และศัตรูที่อยู่ในสงคราม)
  IH.findPath = function (game, c, from, to, maxNodes) {
    const G = game.G, W = G.W, H = G.H, N = W * H;
    if (from === to) return [];
    if (!game.passable(c, to)) return null;
    const TR = IH.CONTENT.terrains;
    const gs = new Float32Array(N).fill(Infinity);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const tx = to % W, ty = (to / W) | 0;
    const h = (t) => { const dx = Math.abs((t % W) - tx), dy = Math.abs(((t / W) | 0) - ty); return dx + dy - 0.5858 * Math.min(dx, dy); };
    const heap = new Heap();
    gs[from] = 0; heap.push(h(from), from);
    let n = 0; const limit = maxNodes || N;
    while (heap.size) {
      const cur = heap.pop();
      if (closed[cur]) continue;
      if (cur === to) break;
      closed[cur] = 1;
      if (++n > limit) return null;
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy, m] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const nt = ny * W + nx;
        if (closed[nt] || !game.passable(c, nt)) continue;
        if (dx && dy && (!game.passable(c, cy * W + nx) || !game.passable(c, ny * W + cx))) continue;
        const cost = gs[cur] + m * TR[G.terrain[nt]].move;
        if (cost < gs[nt]) { gs[nt] = cost; came[nt] = cur; heap.push(cost + h(nt), nt); }
      }
    }
    if (came[to] < 0) return null;
    const path = [];
    let t = to;
    while (t !== from) { path.push(t); t = came[t]; if (t < 0) return null; }
    path.reverse();
    return path;
  };

  // บันทึก/โหลด: แปลง typed array เป็น JSON ได้
  IH.serialize = function (G) {
    return JSON.stringify(G, (k, v) => {
      if (ArrayBuffer.isView(v)) {
        const d = v instanceof Float32Array ? Array.from(v, (x) => Math.round(x * 1000) / 1000) : Array.from(v);
        return { __t: v.constructor.name, d };
      }
      return v;
    });
  };
  IH.deserialize = function (str) {
    const TYPES = { Uint8Array, Int8Array, Int16Array, Int32Array, Float32Array };
    return JSON.parse(str, (k, v) => (v && v.__t && TYPES[v.__t] ? TYPES[v.__t].from(v.d) : v));
  };
})();
