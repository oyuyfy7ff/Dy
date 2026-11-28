// โมเดล 2D มองจากด้านบน อิงสัดส่วนยุทโธปกรณ์จริง วาดด้วยโค้ดแล้วเก็บเป็นภาพ (cache)
// พิกัดภายใน: 1 หน่วย = ครึ่งช่อง, (0,0) = กึ่งกลาง, ยานพาหนะหันหน้าไปทาง +x
// สีตัวรถเป็นลายพรางทหาร (ต่างกันตามประเทศ) ส่วนสีประเทศอยู่ที่เครื่องหมายบนตัวรถ
(function () {
  'use strict';
  const IH = window.IH;
  const S = 112; // พิกเซลต่อ 1 ช่อง
  const cache = new Map();

  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const sh = (h, f) => { const [r, g, b] = rgb(h); const c = (v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))); return `rgb(${c(r)},${c(g)},${c(b)})`; };

  // ลายพราง: เขียวป่า, ทะเลทราย, เทาเขียว, ป่าทึบ
  const CAMO = [
    ['#5f6a3c', '#4b5530', '#77804f', '#383f26'],
    ['#b8a477', '#9f8a5d', '#ccbb92', '#7f6f4b'],
    ['#6e786a', '#5a6457', '#85907f', '#454d43'],
    ['#4d5a36', '#334026', '#69714a', '#262d1c'],
  ];
  const AIR = ['#8f989f', '#7b848c', '#a5adb3', '#6a727a'];

  // ---------- เครื่องมือวาด ----------
  function rr(x, X, Y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
  }
  function poly(x, pts) { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); }
  function lin(x, x0, y0, x1, y1, stops) { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
  function rad(x, cx, cy, r1, stops, fx, fy) { const g = x.createRadialGradient(fx ?? cx, fy ?? cy, 0, cx, cy, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
  // โหมดมิติ (ความหนา/ขอบนูน/เงายาว) เปิดได้ด้วย IH.MODEL_DEPTH = true (ตอนนี้เปิดเฉพาะในแกลเลอรีรอตรวจ)
  const DEPTH = () => !!IH.MODEL_DEPTH;
  function shadowed(x, f, blur = 7, ox = 3.5, oy = 5) {
    x.save();
    if (DEPTH()) { x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = blur * 1.5; x.shadowOffsetX = ox * 1.8; x.shadowOffsetY = oy * 1.8; }
    else { x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = blur; x.shadowOffsetX = ox; x.shadowOffsetY = oy; }
    f(); x.restore();
  }
  // ความหนา: วาดรูปซ้ำเลื่อนลงด้านล่าง (ผนังด้านใต้ที่โดนเงา) ไล่จากมืดไปสว่าง
  function extrude(x, pathFn, h, col) {
    const n = Math.max(3, Math.round(h / 0.006));
    for (let k = n; k >= 1; k--) {
      x.save(); x.translate((h * k) / n * 0.3, (h * k) / n);
      pathFn(); x.fillStyle = sh(col, 0.55 + 0.35 * (1 - k / n)); x.fill();
      x.restore();
    }
  }
  // ขอบนูน: ขอบบน-ซ้ายสว่าง ขอบล่าง-ขวามืด
  function bevel(x, pathFn, w) {
    w = w || 0.03;
    x.save(); pathFn(); x.clip(); x.lineWidth = w;
    x.save(); x.translate(w * 0.45, w * 0.55); pathFn(); x.strokeStyle = 'rgba(255,255,255,0.42)'; x.stroke(); x.restore();
    x.save(); x.translate(-w * 0.45, -w * 0.55); pathFn(); x.strokeStyle = 'rgba(0,0,0,0.42)'; x.stroke(); x.restore();
    x.restore();
  }
  // ลายพรางเป็นก้อนโค้งๆ ตัดตามรูปทรงที่ clip ไว้
  function camo(x, seed, pal, sc) {
    const r = IH.makeRng(seed);
    x.fillStyle = pal[0]; x.fillRect(-3, -3, 6, 6);
    for (let i = 0; i < 46; i++) {
      x.fillStyle = pal[1 + r.int(pal.length - 1)];
      const cx = r.range(-1.6, 1.6), cy = r.range(-1.6, 1.6), R = r.range(0.06, 0.17) * sc;
      x.beginPath();
      const n = 7, rs = Array.from({ length: n }, () => R * r.range(0.6, 1.3));
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2, a2 = ((k + 0.5) / n) * Math.PI * 2, rr1 = rs[k % n], rr2 = (rs[k % n] + rs[(k + 1) % n]) / 2;
        if (!k) x.moveTo(cx + Math.cos(a) * rr1, cy + Math.sin(a) * rr1);
        else x.quadraticCurveTo(cx + Math.cos(a2 - Math.PI / n) * rr2 * 1.15, cy + Math.sin(a2 - Math.PI / n) * rr2 * 1.15, cx + Math.cos(a) * rr1, cy + Math.sin(a) * rr1);
      }
      x.fill();
    }
  }
  // แสงจากมุมซ้ายบน + ขอบมืด
  function lightOver(x, X0, Y0, X1, Y1) { x.fillStyle = lin(x, X0, Y0, X1, Y1, [[0, 'rgba(255,255,255,0.22)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.28)']]); x.fillRect(-3, -3, 6, 6); }
  function fillCamo(x, pathFn, seed, pal, sc, X0, Y0, X1, Y1) {
    if (DEPTH()) extrude(x, pathFn, x.__depth ?? 0.05, pal[3]);
    x.save(); pathFn(); x.clip(); camo(x, seed, pal, sc); lightOver(x, X0, Y0, X1, Y1); x.restore();
    if (DEPTH()) bevel(x, pathFn, 0.032);
    pathFn(); x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 0.018; x.stroke();
  }
  function panel(x, a, b, c, d) { x.strokeStyle = 'rgba(0,0,0,0.32)'; x.lineWidth = 0.01; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  function roundel(x, cx, cy, r, col) {
    x.fillStyle = '#f4f4f0'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r * 0.72, 0, 7); x.fill();
    x.fillStyle = '#f4f4f0'; x.beginPath(); x.arc(cx, cy, r * 0.28, 0, 7); x.fill();
  }
  function flagPatch(x, cx, cy, w, h, col) {
    x.fillStyle = '#f2f2ee'; rr(x, cx - w / 2 - 0.01, cy - h / 2 - 0.01, w + 0.02, h + 0.02, 0.01); x.fill();
    x.fillStyle = col; x.fillRect(cx - w / 2, cy - h / 2, w, h);
    x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(cx - w / 2, cy - h * 0.1, w, h * 0.2);
  }
  function make(key, size, fn) {
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = Math.round(S * size);
    const x = c.getContext('2d');
    x.translate(c.width / 2, c.height / 2); x.scale(S / 2, S / 2);
    x.lineJoin = 'round'; x.lineCap = 'round';
    fn(x);
    c.size = size;
    cache.set(key, c);
    return c;
  }

  // ---------- รถถังหลัก (ตัวถัง ~2.1:1 แบบ MBT ปัจจุบัน) ----------
  function tracks(x, X0, X1, W, TW) {
    for (const s of [-1, 1]) {
      const y0 = s < 0 ? -W : W - TW;
      x.fillStyle = lin(x, 0, y0, 0, y0 + TW, [[0, '#3b3d40'], [0.5, '#1f2022'], [1, '#151617']]);
      rr(x, X0, y0, X1 - X0, TW, 0.05); x.fill();
      x.strokeStyle = 'rgba(140,145,150,0.45)'; x.lineWidth = 0.012;
      for (let i = X0 + 0.03; i < X1; i += 0.045) { x.beginPath(); x.moveTo(i, y0 + 0.015); x.lineTo(i, y0 + TW - 0.015); x.stroke(); }
      x.fillStyle = '#55585c'; for (const ex of [X0 + 0.05, X1 - 0.05]) { x.beginPath(); x.arc(ex, y0 + TW / 2, TW * 0.38, 0, 7); x.fill(); }
    }
  }
  function tankHull(col, pal) {
    return make('th' + col + pal, 1.7, (x) => {
      const P = CAMO[pal];
      shadowed(x, () => { x.fillStyle = '#000'; rr(x, -0.7, -0.35, 1.4, 0.7, 0.06); x.fill(); });
      tracks(x, -0.7, 0.68, 0.35, 0.13);
      // บังโคลนข้าง (skirt) คลุมสายพานส่วนหน้า
      for (const s of [-1, 1]) {
        const y0 = s < 0 ? -0.355 : 0.235;
        fillCamo(x, () => rr(x, -0.32, y0, 1.0, 0.12, 0.02), 11 + s, P, 0.7, -0.4, -0.4, 0.4, 0.4);
        for (let i = -0.22; i < 0.66; i += 0.11) panel(x, i, y0 + 0.01, i, y0 + 0.11);
      }
      // ตัวถังบน
      const hull = () => poly(x, [[-0.68, -0.235], [0.5, -0.235], [0.7, -0.15], [0.7, 0.15], [0.5, 0.235], [-0.68, 0.235]]);
      fillCamo(x, hull, 21, P, 0.8, -0.6, -0.3, 0.6, 0.3);
      // แผงเครื่องยนต์ท้าย + ตะแกรง
      x.fillStyle = 'rgba(0,0,0,0.25)'; rr(x, -0.66, -0.2, 0.34, 0.4, 0.02); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 0.012;
      for (let i = -0.17; i <= 0.17; i += 0.034) { x.beginPath(); x.moveTo(-0.63, i); x.lineTo(-0.36, i); x.stroke(); }
      x.fillStyle = '#1b1b1b'; for (const s of [-1, 1]) rr(x, -0.7, s * 0.14 - 0.03, 0.04, 0.06, 0.01), x.fill();
      // กล่องเก็บของข้าง
      x.fillStyle = sh(P[2], 0.9); for (const s of [-1, 1]) { rr(x, -0.28, s * 0.2 - 0.025, 0.3, 0.05, 0.01); x.fill(); }
      // ฝาคนขับ + ขอบเกราะหน้า
      x.fillStyle = sh(P[0], 0.7); x.beginPath(); x.arc(0.52, 0, 0.045, 0, 7); x.fill();
      panel(x, 0.5, -0.235, 0.5, 0.235);
      x.strokeStyle = 'rgba(255,255,255,0.3)'; x.lineWidth = 0.012; x.beginPath(); x.moveTo(0.51, -0.225); x.lineTo(0.69, -0.145); x.stroke();
      x.fillStyle = '#fff3c0'; for (const s of [-1, 1]) { x.beginPath(); x.arc(0.66, s * 0.12, 0.018, 0, 7); x.fill(); }
    });
  }
  function tankTurret(col, pal) {
    return make('tt' + col + pal, 2.6, (x) => {
      const P = CAMO[pal];
      shadowed(x, () => { x.fillStyle = '#000'; poly(x, [[0.32, -0.13], [0.34, 0.13], [0.14, 0.24], [-0.32, 0.22], [-0.38, 0], [-0.32, -0.22], [0.14, -0.24]]); x.fill(); x.fillRect(0.3, -0.03, 0.9, 0.06); }, 6, 3, 5);
      // ปืนใหญ่ 120 มม. + ท่อดูดควัน + ปลายลำกล้อง
      x.fillStyle = lin(x, 0, -0.03, 0, 0.03, [[0, sh(P[0], 1.25)], [0.5, P[0]], [1, sh(P[0], 0.55)]]);
      rr(x, 0.3, -0.026, 0.92, 0.052, 0.02); x.fill();
      x.fillStyle = lin(x, 0, -0.042, 0, 0.042, [[0, sh(P[0], 1.2)], [1, sh(P[0], 0.5)]]); rr(x, 0.6, -0.042, 0.16, 0.084, 0.03); x.fill();
      x.fillStyle = '#2b2d28'; rr(x, 1.17, -0.032, 0.06, 0.064, 0.015); x.fill();
      // ป้อม (เกราะหน้าเป็นลิ่ม) + ตะกร้าท้าย
      x.strokeStyle = 'rgba(30,30,25,0.8)'; x.lineWidth = 0.014; rr(x, -0.46, -0.17, 0.12, 0.34, 0.02); x.stroke();
      for (let i = -0.14; i <= 0.14; i += 0.07) panel(x, -0.46, i, -0.34, i);
      const tur = () => poly(x, [[0.32, -0.13], [0.34, 0.13], [0.14, 0.24], [-0.32, 0.22], [-0.38, 0], [-0.32, -0.22], [0.14, -0.24]]);
      fillCamo(x, tur, 31, P, 0.7, -0.3, -0.25, 0.3, 0.25);
      x.fillStyle = sh(P[0], 0.75); rr(x, 0.22, -0.07, 0.14, 0.14, 0.02); x.fill(); // แมนเล็ต
      panel(x, 0.14, -0.24, 0.14, 0.24); panel(x, 0.14, -0.24, 0.32, -0.13); panel(x, 0.14, 0.24, 0.34, 0.13);
      // ฝาผู้บังคับการ + กล้องเล็ง + ปืนกล
      x.fillStyle = rad(x, -0.09, -0.11, 0.07, [[0, sh(P[0], 1.3)], [1, sh(P[0], 0.6)]], -0.11, -0.13); x.beginPath(); x.arc(-0.09, -0.11, 0.065, 0, 7); x.fill();
      x.fillStyle = '#9ec7d8'; for (let a = 0; a < 6; a++) { x.beginPath(); x.arc(-0.09 + Math.cos(a) * 0.05, -0.11 + Math.sin(a) * 0.05, 0.008, 0, 7); x.fill(); }
      x.fillStyle = sh(P[0], 0.7); x.beginPath(); x.arc(-0.1, 0.11, 0.052, 0, 7); x.fill();
      x.strokeStyle = '#1d1d1d'; x.lineWidth = 0.018; x.beginPath(); x.moveTo(-0.08, 0.11); x.lineTo(0.12, 0.11); x.stroke();
      x.fillStyle = '#2a2c2e'; rr(x, 0.04, -0.2, 0.08, 0.05, 0.01); x.fill();
      // ท่อยิงควันพราง
      x.fillStyle = '#3a3d33'; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(0.2 - i * 0.035, s * 0.21, 0.016, 0, 7); x.fill(); }
      flagPatch(x, -0.24, 0, 0.1, 0.07, col);
    });
  }

  // ---------- ปืนใหญ่อัตตาจร 155 มม. ----------
  function sphHull(col, pal) {
    return make('sh' + col + pal, 1.8, (x) => {
      const P = CAMO[pal];
      shadowed(x, () => { x.fillStyle = '#000'; rr(x, -0.74, -0.33, 1.48, 0.66, 0.06); x.fill(); });
      tracks(x, -0.74, 0.72, 0.33, 0.12);
      const hull = () => poly(x, [[-0.72, -0.22], [0.58, -0.22], [0.74, -0.12], [0.74, 0.12], [0.58, 0.22], [-0.72, 0.22]]);
      fillCamo(x, hull, 41, P, 0.8, -0.6, -0.3, 0.6, 0.3);
      x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 0.01; for (let i = 0.22; i <= 0.5; i += 0.04) { x.beginPath(); x.moveTo(i, -0.16); x.lineTo(i, 0.16); x.stroke(); }
      x.fillStyle = sh(P[0], 0.7); x.beginPath(); x.arc(0.6, 0.1, 0.04, 0, 7); x.fill();
      x.fillStyle = '#2a2b2c'; rr(x, -0.78, -0.12, 0.06, 0.24, 0.02); x.fill(); // แผ่นค้ำท้าย
    });
  }
  function sphTurret(col, pal) {
    return make('st' + col + pal, 3.2, (x) => {
      const P = CAMO[pal];
      shadowed(x, () => { x.fillStyle = '#000'; rr(x, -0.42, -0.25, 0.62, 0.5, 0.05); x.fill(); x.fillRect(0.15, -0.03, 1.35, 0.06); }, 6, 3, 5);
      x.fillStyle = lin(x, 0, -0.028, 0, 0.028, [[0, sh(P[0], 1.25)], [0.5, P[0]], [1, sh(P[0], 0.5)]]); rr(x, 0.15, -0.026, 1.3, 0.052, 0.02); x.fill();
      x.fillStyle = '#2c2e28'; rr(x, 1.4, -0.05, 0.1, 0.1, 0.02); x.fill(); x.fillStyle = sh(P[0], 0.6); rr(x, 0.7, -0.04, 0.1, 0.08, 0.02); x.fill();
      const tur = () => rr(x, -0.42, -0.25, 0.62, 0.5, 0.05);
      fillCamo(x, tur, 51, P, 0.7, -0.4, -0.25, 0.2, 0.25);
      panel(x, -0.1, -0.25, -0.1, 0.25); panel(x, 0.1, -0.25, 0.1, 0.25);
      x.fillStyle = sh(P[0], 0.65); x.beginPath(); x.arc(-0.25, -0.13, 0.06, 0, 7); x.fill(); x.beginPath(); x.arc(-0.25, 0.13, 0.05, 0, 7); x.fill();
      x.strokeStyle = '#1d1d1d'; x.lineWidth = 0.016; x.beginPath(); x.moveTo(-0.24, -0.13); x.lineTo(-0.05, -0.15); x.stroke();
      flagPatch(x, -0.33, 0.02, 0.1, 0.07, col);
    });
  }

  // ---------- หมู่ทหารราบ (4 นาย) ----------
  function soldier(x, ox, oy, a, col, P) {
    x.save(); x.translate(ox, oy); x.rotate(a);
    x.fillStyle = 'rgba(0,0,0,0.32)'; x.beginPath(); x.ellipse(0.025, 0.035, 0.12, 0.15, 0, 0, 7); x.fill();
    x.fillStyle = '#2b2b26'; rr(x, -0.16, -0.06, 0.07, 0.04, 0.015); x.fill(); rr(x, -0.16, 0.02, 0.07, 0.04, 0.015); x.fill(); // รองเท้า
    x.save(); x.beginPath(); x.ellipse(0, 0, 0.085, 0.135, 0, 0, 7); x.clip(); camo(x, 61, P, 0.25); lightOver(x, -0.1, -0.1, 0.1, 0.1); x.restore();
    x.fillStyle = sh(P[3], 0.9); rr(x, -0.05, -0.09, 0.1, 0.18, 0.03); x.fill(); // เสื้อเกราะ
    x.fillStyle = sh(P[2], 0.8); for (const yy of [-0.06, 0, 0.06]) rr(x, 0.03, yy - 0.022, 0.035, 0.044, 0.008), x.fill(); // ซองแม็ก
    x.fillStyle = '#4e5a36'; rr(x, -0.16, -0.065, 0.07, 0.13, 0.025); x.fill(); // เป้
    x.fillStyle = '#d8b48f'; x.beginPath(); x.arc(0.11, 0.075, 0.025, 0, 7); x.fill(); x.beginPath(); x.arc(0.2, 0.06, 0.022, 0, 7); x.fill(); // มือ
    x.strokeStyle = '#151515'; x.lineWidth = 0.028; x.beginPath(); x.moveTo(0.02, 0.07); x.lineTo(0.3, 0.06); x.stroke(); // ปืนยาว
    x.fillStyle = '#151515'; x.fillRect(0.12, 0.06, 0.025, 0.04);
    x.fillStyle = rad(x, 0.01, 0, 0.075, [[0, sh(P[2], 1.35)], [0.7, P[1]], [1, sh(P[3], 0.8)]], -0.02, -0.025);
    x.beginPath(); x.arc(0.01, 0, 0.072, 0, 7); x.fill(); // หมวกเหล็ก
    x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 0.012; x.stroke();
    x.fillStyle = col; x.fillRect(-0.035, -0.135, 0.05, 0.03); // ปลอกแขนสีประเทศ
    x.restore();
  }
  function squad(col, pal) {
    return make('sq' + col + pal, 1.6, (x) => {
      const P = CAMO[pal];
      soldier(x, 0.3, 0, 0, col, P); soldier(x, 0.02, -0.3, 0.12, col, P); soldier(x, 0.02, 0.3, -0.12, col, P); soldier(x, -0.28, 0.02, 0.05, col, P);
    });
  }

  // ---------- เครื่องบินขับไล่ (สัดส่วนแบบเครื่องบินรบ 4th gen: ยาว ~19 ม. ปีกกว้าง ~13 ม.) ----------
  function jet(col) {
    return make('jet' + col, 2.4, (x) => {
      const P = AIR;
      const body = () => {
        x.beginPath();
        x.moveTo(1.0, 0);
        x.quadraticCurveTo(0.8, -0.07, 0.45, -0.1);
        x.lineTo(0.2, -0.14); x.lineTo(-0.3, -0.66); x.lineTo(-0.46, -0.66); x.lineTo(-0.44, -0.2);
        x.lineTo(-0.66, -0.2); x.lineTo(-0.84, -0.42); x.lineTo(-0.96, -0.42); x.lineTo(-0.92, -0.12);
        x.lineTo(-0.98, -0.1); x.lineTo(-0.98, 0.1); x.lineTo(-0.92, 0.12);
        x.lineTo(-0.96, 0.42); x.lineTo(-0.84, 0.42); x.lineTo(-0.66, 0.2); x.lineTo(-0.44, 0.2);
        x.lineTo(-0.46, 0.66); x.lineTo(-0.3, 0.66); x.lineTo(0.2, 0.14); x.lineTo(0.45, 0.1);
        x.quadraticCurveTo(0.8, 0.07, 1.0, 0);
        x.closePath();
      };
      x.save(); x.translate(0.18, 0.34); x.globalAlpha = 0.28; x.fillStyle = '#000'; body(); x.fill(); x.restore(); // เงาบนพื้น (บินสูง)
      // อาวุธใต้ปีก
      x.fillStyle = '#e8e8e4'; for (const s of [-1, 1]) { rr(x, -0.42, s * 0.62 - 0.012, 0.26, 0.024, 0.012); x.fill(); }
      x.fillStyle = '#5b5f55'; for (const s of [-1, 1]) for (const yy of [0.3, 0.44]) { rr(x, -0.28, s * yy - 0.03, 0.24, 0.06, 0.03); x.fill(); }
      x.__depth = 0.022; fillCamo(x, body, 71, P, 0.9, -0.6, -0.5, 0.6, 0.5); x.__depth = undefined;
      // เส้นแผ่นโลหะ + แพนหาง
      panel(x, 0.2, -0.14, -0.44, -0.14); panel(x, 0.2, 0.14, -0.44, 0.14); panel(x, -0.3, -0.62, -0.42, -0.62); panel(x, -0.3, 0.62, -0.42, 0.62);
      x.strokeStyle = sh(P[3], 0.8); x.lineWidth = 0.035; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(-0.58, s * 0.13); x.lineTo(-0.86, s * 0.19); x.stroke(); }
      // ท่อไอพ่น
      for (const s of [-1, 1]) { x.fillStyle = '#3a3a3a'; x.beginPath(); x.ellipse(-0.96, s * 0.055, 0.035, 0.05, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,170,80,0.9)'; x.beginPath(); x.ellipse(-0.975, s * 0.055, 0.018, 0.032, 0, 0, 7); x.fill(); }
      // จมูก + ห้องนักบิน
      x.fillStyle = '#5d646b'; x.beginPath(); x.moveTo(1.0, 0); x.quadraticCurveTo(0.9, -0.045, 0.8, -0.055); x.lineTo(0.8, 0.055); x.quadraticCurveTo(0.9, 0.045, 1.0, 0); x.fill();
      x.fillStyle = lin(x, 0.7, -0.05, 0.4, 0.05, [[0, '#d8f0ff'], [0.35, '#3d6a8c'], [1, '#0c1a26']]);
      x.beginPath(); x.ellipse(0.55, 0, 0.16, 0.05, 0, 0, 7); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 0.01; x.beginPath(); x.moveTo(0.64, -0.025); x.lineTo(0.5, -0.03); x.stroke();
      // เครื่องหมายประเทศ
      for (const s of [-1, 1]) roundel(x, -0.3, s * 0.44, 0.07, col);
      x.fillStyle = col; for (const s of [-1, 1]) { x.save(); x.translate(-0.88, s * 0.3); x.fillRect(-0.03, -0.04, 0.06, 0.08); x.restore(); }
    });
  }

  // ---------- โดรนพลีชีพปีกสามเหลี่ยม ----------
  function drone(col) {
    return make('dr' + col, 1.4, (x) => {
      const body = () => poly(x, [[0.42, 0], [0.3, -0.06], [-0.22, -0.46], [-0.34, -0.46], [-0.28, -0.08], [-0.4, -0.06], [-0.4, 0.06], [-0.28, 0.08], [-0.34, 0.46], [-0.22, 0.46], [0.3, 0.06]]);
      x.save(); x.translate(0.08, 0.16); x.globalAlpha = 0.25; x.fillStyle = '#000'; body(); x.fill(); x.restore();
      x.__depth = 0.015; fillCamo(x, body, 81, ['#b3ae9e', '#9d9887', '#c7c3b5', '#878272'], 0.6, -0.3, -0.3, 0.3, 0.3); x.__depth = undefined;
      x.fillStyle = '#6d695d'; for (const s of [-1, 1]) rr(x, -0.33, s * 0.45 - 0.015, 0.12, 0.03, 0.01), x.fill(); // ครีบปลายปีก
      x.fillStyle = '#5a5850'; x.beginPath(); x.ellipse(0.34, 0, 0.08, 0.045, 0, 0, 7); x.fill(); // หัวรบ
      x.fillStyle = 'rgba(40,40,40,0.35)'; x.beginPath(); x.ellipse(-0.42, 0, 0.025, 0.14, 0, 0, 7); x.fill(); // ใบพัด (เบลอ)
      x.fillStyle = col; x.fillRect(-0.12, -0.02, 0.1, 0.04);
    });
  }
  // ---------- ขีปนาวุธ ----------
  function missile() {
    return make('ms', 1.6, (x) => {
      x.fillStyle = '#4b4f52'; for (const s of [-1, 1]) poly(x, [[-0.5, 0], [-0.66, s * 0.16], [-0.6, s * 0.16], [-0.4, s * 0.05]]), x.fill();
      x.fillStyle = lin(x, 0, -0.065, 0, 0.065, [[0, '#ffffff'], [0.45, '#e2e3e0'], [1, '#8e908c']]); rr(x, -0.62, -0.065, 1.1, 0.13, 0.065); x.fill();
      x.fillStyle = '#3e4a3c'; x.beginPath(); x.moveTo(0.4, -0.065); x.quadraticCurveTo(0.7, 0, 0.4, 0.065); x.closePath(); x.fill();
      x.fillStyle = '#222'; x.fillRect(-0.05, -0.065, 0.03, 0.13); x.fillRect(0.2, -0.065, 0.02, 0.13);
    });
  }
  // รถยิงขีปนาวุธ (TEL) 8 ล้อ
  function tel(x, col, pal) {
    const P = CAMO[pal];
    shadowed(x, () => { x.fillStyle = '#000'; rr(x, -0.62, -0.17, 1.24, 0.34, 0.04); x.fill(); });
    x.fillStyle = '#161616'; for (const xx of [-0.48, -0.32, 0.12, 0.28]) for (const s of [-1, 1]) rr(x, xx - 0.05, s * 0.17 - 0.035, 0.1, 0.07, 0.02), x.fill();
    fillCamo(x, () => rr(x, -0.62, -0.15, 1.24, 0.3, 0.03), 91, P, 0.6, -0.5, -0.2, 0.5, 0.2);
    fillCamo(x, () => rr(x, 0.42, -0.15, 0.2, 0.3, 0.05), 92, P, 0.5, 0.4, -0.2, 0.6, 0.2); // ห้องคนขับ
    x.fillStyle = '#8fb6c8'; rr(x, 0.56, -0.11, 0.04, 0.22, 0.01); x.fill();
    x.save(); x.scale(0.9, 1.1); x.translate(-0.08, 0); x.drawImage(missile(), -1.2, -1.2, 2.4, 2.4); x.restore();
    flagPatch(x, 0.5, 0, 0.06, 0.05, col);
  }

  // ---------- อาคาร (พื้นที่ฐานราว 1 ช่อง) ----------
  // ฐานอาคารรูปทรงอิสระ (ไม่ใช่สี่เหลี่ยม)
  function blobPath(x, seed, R) {
    const r = IH.makeRng(seed), n = 11, rs = Array.from({ length: n }, () => R * r.range(0.82, 1.04));
    const P = (k) => { const a = (k / n) * Math.PI * 2; return [Math.cos(a) * rs[k % n], Math.sin(a) * rs[k % n]]; };
    x.beginPath();
    const m0 = P(0), m1 = P(1); x.moveTo((m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2);
    for (let k = 1; k <= n; k++) { const a = P(k), b = P(k + 1); x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    x.closePath();
  }
  function ground(x, kind, seed) {
    const base = kind === 'concrete' ? ['#c4c1b8', '#a9a59a'] : ['#b7ab8b', '#9a8f70'];
    seed = seed || kind.length * 31;
    // ขอบหญ้า/ดินนุ่มๆ รอบฐาน
    x.save(); blobPath(x, seed, 1.08); x.fillStyle = 'rgba(80,70,50,0.18)'; x.fill(); x.restore();
    shadowed(x, () => { blobPath(x, seed, 0.98); x.fillStyle = base[1]; x.fill(); }, 5, 1.5, 2.5);
    if (DEPTH()) extrude(x, () => blobPath(x, seed, 0.98), 0.035, '#7a6e55');
    blobPath(x, seed, 0.98); x.fillStyle = lin(x, -1, -1, 1, 1, [[0, base[0]], [1, base[1]]]); x.fill();
    x.save(); blobPath(x, seed, 0.98); x.clip();
    const r = IH.makeRng(seed);
    for (let i = 0; i < 140; i++) { x.fillStyle = r.next() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.08)'; x.beginPath(); x.arc(r.range(-1, 1), r.range(-1, 1), r.range(0.008, 0.02), 0, 7); x.fill(); }
    x.restore();
    blobPath(x, seed, 0.93); x.strokeStyle = 'rgba(70,70,60,0.7)'; x.lineWidth = 0.016; x.setLineDash([0.05, 0.035]); x.stroke(); x.setLineDash([]); // รั้วโค้งตามฐาน
    // พุ่มไม้รอบรั้ว
    for (let i = 0; i < 7; i++) { const a = r.range(0, Math.PI * 2), d = r.range(0.9, 1.02); const px = Math.cos(a) * d, py = Math.sin(a) * d; x.fillStyle = rad(x, px, py, 0.09, [[0, '#6f9a4e'], [1, '#3c5f2c']], px - 0.03, py - 0.03); x.beginPath(); x.arc(px, py, r.range(0.06, 0.1), 0, 7); x.fill(); }
  }
  function flag(x, px, py, col) {
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(px + 0.12, py + 0.04, 0.16, 0.035, 0, 0, 7); x.fill();
    x.fillStyle = col; x.beginPath(); x.moveTo(px, py - 0.02); x.quadraticCurveTo(px + 0.1, py - 0.06, px + 0.22, py - 0.03); x.lineTo(px + 0.22, py + 0.07); x.quadraticCurveTo(px + 0.1, py + 0.04, px, py + 0.08); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillRect(px, py + 0.02, 0.22, 0.018);
    x.fillStyle = '#ddd'; x.beginPath(); x.arc(px, py, 0.025, 0, 7); x.fill();
  }
  // อาคารหลังคาจั่ว
  function gable(x, X, Y, w, h, c, horizontal = true) {
    shadowed(x, () => { x.fillStyle = c; x.fillRect(X, Y, w, h); }, 4, 2, 3);
    if (DEPTH()) extrude(x, () => { x.beginPath(); x.rect(X, Y, w, h); }, 0.09, '#9a948a'); // ผนังอาคาร
    if (horizontal) {
      x.fillStyle = lin(x, 0, Y, 0, Y + h, [[0, sh(c, 1.3)], [0.5, sh(c, 1.05)], [0.5, sh(c, 0.78)], [1, sh(c, 0.62)]]);
    } else x.fillStyle = lin(x, X, 0, X + w, 0, [[0, sh(c, 1.3)], [0.5, sh(c, 1.05)], [0.5, sh(c, 0.78)], [1, sh(c, 0.62)]]);
    x.fillRect(X, Y, w, h);
    if (DEPTH()) bevel(x, () => { x.beginPath(); x.rect(X, Y, w, h); }, 0.025);
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 0.012; x.strokeRect(X, Y, w, h);
    x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 0.008;
    if (horizontal) for (let i = X + 0.04; i < X + w; i += 0.04) { x.beginPath(); x.moveTo(i, Y); x.lineTo(i, Y + h); x.stroke(); }
    else for (let i = Y + 0.04; i < Y + h; i += 0.04) { x.beginPath(); x.moveTo(X, i); x.lineTo(X + w, i); x.stroke(); }
  }
  function tank3d(x, cx, cy, r, h) { // ถังกลม/ไซโล
    shadowed(x, () => { x.fillStyle = '#999'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }, 5, 2 + h, 3 + h);
    if (DEPTH()) { // ผนังทรงกระบอก
      const H = r * 0.9; x.fillStyle = lin(x, cx - r, 0, cx + r, 0, [[0, '#8f9499'], [0.35, '#d5d8da'], [1, '#5f6469']]);
      x.beginPath(); x.moveTo(cx - r, cy); x.lineTo(cx - r + H * 0.3, cy + H); x.arc(cx + H * 0.3, cy + H, r, Math.PI, 0, true); x.lineTo(cx + r, cy); x.closePath(); x.fill();
    }
    x.fillStyle = rad(x, cx, cy, r, [[0, '#fbfbfa'], [0.6, '#cfd2d4'], [1, '#868b90']], cx - r * 0.35, cy - r * 0.35); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 0.012; x.beginPath(); x.arc(cx, cy, r * 0.62, 0, 7); x.stroke();
  }
  function truck(x, cx, cy, a, c) {
    x.save(); x.translate(cx, cy); x.rotate(a);
    x.fillStyle = 'rgba(0,0,0,0.3)'; rr(x, -0.1, -0.035, 0.22, 0.09, 0.02); x.fill();
    x.fillStyle = c; rr(x, -0.12, -0.045, 0.16, 0.09, 0.015); x.fill();
    x.fillStyle = sh(c, 0.75); rr(x, 0.05, -0.04, 0.06, 0.08, 0.015); x.fill();
    x.fillStyle = '#9fc3d6'; x.fillRect(0.095, -0.03, 0.012, 0.06);
    x.restore();
  }
  function minitank(x, cx, cy, a, col, pal) { x.save(); x.translate(cx, cy); x.rotate(a); x.scale(0.34, 0.34); x.drawImage(tankHull(col, pal), -1.7, -1.7, 3.4, 3.4); x.drawImage(tankTurret(col, pal), -2.6, -2.6, 5.2, 5.2); x.restore(); }

  const BUILD = {
    FARM(x, col) {
      const fields = [['#9cbf55', '#86a945'], ['#d8c35e', '#c4ad49'], ['#7fae4c', '#6c9a3d'], ['#c9a964', '#b29254']];
      const cells = [[-0.94, -0.94], [0, -0.94], [-0.94, 0], [0, 0]];
      shadowed(x, () => { blobPath(x, 7, 1.0); x.fillStyle = '#8a9a50'; x.fill(); }, 4, 1, 2);
      x.save(); blobPath(x, 7, 1.0); x.clip(); x.rotate(0.18);
      cells.forEach(([cx, cy], i) => {
        x.fillStyle = fields[i][0]; x.fillRect(cx, cy, 0.94, 0.94);
        x.strokeStyle = fields[i][1]; x.lineWidth = 0.022;
        for (let k = 0.03; k < 0.94; k += 0.06) { x.beginPath(); if (i % 2) { x.moveTo(cx + k, cy); x.lineTo(cx + k, cy + 0.94); } else { x.moveTo(cx, cy + k); x.lineTo(cx + 0.94, cy + k); } x.stroke(); }
      });
      x.strokeStyle = '#a58f62'; x.lineWidth = 0.05; x.beginPath(); x.moveTo(-1.2, 0); x.lineTo(1.2, 0); x.moveTo(0, -1.2); x.lineTo(0, 1.2); x.stroke(); // ทางเดินดิน
      x.restore();
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, px = Math.cos(a) * 0.98, py = Math.sin(a) * 0.98; x.fillStyle = rad(x, px, py, 0.1, [[0, '#6f9a4e'], [1, '#3c5f2c']], px - 0.03, py - 0.03); x.beginPath(); x.arc(px, py, 0.08, 0, 7); x.fill(); }
      x.fillStyle = '#b8ab8a'; x.beginPath(); x.ellipse(0.56, 0.52, 0.34, 0.3, 0, 0, 7); x.fill(); // ลานบ้าน
      gable(x, 0.34, 0.3, 0.36, 0.22, '#a23d2b');
      gable(x, 0.34, 0.6, 0.2, 0.2, '#8f8f88', false);
      tank3d(x, 0.78, 0.4, 0.08, 1); tank3d(x, 0.78, 0.62, 0.08, 1);
      truck(x, 0.62, 0.8, 0.2, '#c23b22'); // รถแทรกเตอร์
    },
    MINE(x, col) {
      ground(x, 'dirt', 11);
      for (let i = 0; i < 5; i++) { x.fillStyle = ['#9c7b55', '#8a6a46', '#785b3a', '#654a2f', '#523b24'][i]; x.beginPath(); x.ellipse(-0.18, 0.1, 0.72 - i * 0.13, 0.58 - i * 0.105, -0.2, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,240,210,0.18)'; x.lineWidth = 0.012; x.stroke(); }
      x.strokeStyle = '#b39a74'; x.lineWidth = 0.05; x.beginPath(); x.moveTo(0.48, -0.1); x.quadraticCurveTo(0.2, 0.55, -0.3, 0.45); x.quadraticCurveTo(-0.7, 0.3, -0.5, -0.05); x.stroke(); // ถนนลงหลุม
      truck(x, 0.15, 0.48, 2.9, '#e0b21e'); truck(x, -0.52, 0.1, 1.6, '#e0b21e');
      // สายพานลำเลียง + กองแร่
      x.strokeStyle = '#3a3a3a'; x.lineWidth = 0.035; x.beginPath(); x.moveTo(0.3, -0.25); x.lineTo(0.7, -0.62); x.stroke();
      for (const [px, py, r] of [[0.72, -0.66, 0.17], [0.55, -0.78, 0.11]]) { x.fillStyle = rad(x, px, py, r, [[0, '#dde1e6'], [1, '#666e78']], px - r * 0.3, py - r * 0.4); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
      gable(x, 0.5, 0.05, 0.36, 0.22, '#7c8a96');
    },
    OILWELL(x, col) {
      ground(x, 'dirt', 23);
      x.fillStyle = '#8f8c84'; rr(x, -0.85, -0.85, 0.85, 0.8, 0.05); x.fill(); rr(x, -0.85, 0.15, 0.85, 0.7, 0.05); x.fill(); // ฐานปั๊ม
      x.strokeStyle = '#4b4f52'; x.lineWidth = 0.03; x.beginPath(); x.moveTo(-0.42, -0.45); x.lineTo(0.3, -0.45); x.lineTo(0.3, 0.45); x.lineTo(-0.42, 0.5); x.stroke(); // ท่อ
      tank3d(x, 0.55, -0.55, 0.26, 2); tank3d(x, 0.55, 0.05, 0.22, 2); tank3d(x, 0.55, 0.6, 0.2, 2);
      for (const [px, py] of [[-0.42, -0.45], [-0.42, 0.5]]) { x.fillStyle = '#2d2d2d'; rr(x, px - 0.05, py - 0.12, 0.1, 0.24, 0.02); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(px - 0.3, py, 0.05, 0, 7); x.fill(); }
      x.strokeStyle = '#555'; x.lineWidth = 0.03; x.beginPath(); x.moveTo(-0.85, 0.05); x.lineTo(-0.72, 0.05); x.stroke(); // ปล่องเผาแก๊ส
      x.fillStyle = '#333'; x.beginPath(); x.arc(-0.72, 0.05, 0.035, 0, 7); x.fill();
    },
    FACTORY(x, col) {
      ground(x, 'concrete', 37);
      shadowed(x, () => { x.fillStyle = '#888'; x.fillRect(-0.86, -0.86, 1.2, 1.25); }, 6, 3, 4);
      for (let i = 0; i < 6; i++) { const y = -0.86 + i * 0.2083; x.fillStyle = lin(x, 0, y, 0, y + 0.2083, [[0, '#dadcdf'], [0.58, '#a6abb1'], [0.6, '#4f7493'], [1, '#8fb2cf']]); x.fillRect(-0.86, y, 1.2, 0.2083); }
      x.strokeStyle = 'rgba(0,0,0,0.4)'; x.lineWidth = 0.014; x.strokeRect(-0.86, -0.86, 1.2, 1.25);
      gable(x, -0.86, 0.5, 0.7, 0.34, '#8a8f96'); // สำนักงาน
      for (const py of [-0.62, -0.1]) { shadowed(x, () => { x.fillStyle = '#7a3a2a'; x.beginPath(); x.arc(0.62, py, 0.13, 0, 7); x.fill(); }, 5, 4, 6); x.fillStyle = rad(x, 0.62, py, 0.13, [[0, '#c87050'], [1, '#6a2e20']], 0.58, py - 0.04); x.beginPath(); x.arc(0.62, py, 0.13, 0, 7); x.fill(); x.fillStyle = '#141414'; x.beginPath(); x.arc(0.62, py, 0.075, 0, 7); x.fill(); }
      const cars = ['#c33', '#ddd', '#357', '#222', '#bb4', '#777'];
      for (let i = 0; i < 6; i++) { x.fillStyle = cars[i]; rr(x, 0.0 + (i % 3) * 0.12, 0.56 + Math.floor(i / 3) * 0.16, 0.08, 0.12, 0.02); x.fill(); }
      truck(x, 0.62, 0.38, 1.57, '#d8d8d0');
    },
    BARRACKS(x, col) {
      ground(x, 'dirt', 41);
      x.fillStyle = '#c9bb96'; rr(x, 0.1, -0.85, 0.75, 0.75, 0.05); x.fill(); // ลานสวนสนาม
      x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 0.012; x.strokeRect(0.18, -0.77, 0.59, 0.59); x.beginPath(); x.arc(0.475, -0.475, 0.12, 0, 7); x.stroke();
      gable(x, -0.86, -0.82, 0.86, 0.26, '#5e7044'); gable(x, -0.86, -0.4, 0.86, 0.26, '#5e7044'); gable(x, -0.86, 0.02, 0.86, 0.26, '#5e7044');
      gable(x, -0.86, 0.46, 0.5, 0.36, '#7d8288', false);
      flag(x, 0.45, -0.475, col);
      truck(x, 0.3, 0.3, 0, '#4f5a36'); truck(x, 0.3, 0.48, 0, '#4f5a36'); truck(x, 0.62, 0.3, 0, '#4f5a36');
      for (const [px, py] of [[0.62, 0.62], [0.5, 0.7], [0.72, 0.75]]) { x.fillStyle = '#3e4d2a'; x.beginPath(); x.arc(px, py, 0.07, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,0.15)'; x.beginPath(); x.arc(px - 0.02, py - 0.02, 0.03, 0, 7); x.fill(); }
    },
    ARMS(x, col, pal) {
      ground(x, 'concrete', 53);
      shadowed(x, () => { x.fillStyle = '#777'; x.fillRect(-0.88, -0.88, 1.76, 0.82); }, 7, 3, 5);
      x.fillStyle = lin(x, 0, -0.88, 0, -0.06, [[0, '#c9ced3'], [0.5, '#a4abb2'], [0.5, '#858c93'], [1, '#6a7178']]); x.fillRect(-0.88, -0.88, 1.76, 0.82);
      x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 0.01; for (let i = -0.84; i < 0.88; i += 0.08) { x.beginPath(); x.moveTo(i, -0.88); x.lineTo(i, -0.06); x.stroke(); }
      x.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = -0.7; i < 0.8; i += 0.35) x.fillRect(i, -0.5, 0.16, 0.06); // ช่องแสง
      x.fillStyle = '#3c3f43'; x.fillRect(-0.4, -0.08, 0.8, 0.05);
      for (let i = 0; i < 3; i++) minitank(x, -0.58 + i * 0.5, 0.25, -Math.PI / 2, col, pal);
      for (let i = 0; i < 3; i++) minitank(x, -0.58 + i * 0.5, 0.66, -Math.PI / 2, col, pal);
    },
    AIRBASE(x, col) {
      ground(x, 'concrete', 67);
      x.save(); x.rotate(-0.35);
      x.fillStyle = '#55585b'; rr(x, -0.95, -0.14, 1.9, 0.28, 0.03); x.fill();
      x.strokeStyle = '#f0f0f0'; x.lineWidth = 0.02; x.setLineDash([0.08, 0.06]); x.beginPath(); x.moveTo(-0.85, 0); x.lineTo(0.85, 0); x.stroke(); x.setLineDash([]);
      x.restore();
      // รางปล่อยโดรน
      for (let i = 0; i < 3; i++) { x.save(); x.translate(-0.55 + i * 0.32, 0.55); x.rotate(-0.6); x.fillStyle = '#3d4044'; rr(x, -0.18, -0.03, 0.36, 0.06, 0.01); x.fill(); x.drawImage(drone(col), -0.5, -0.5, 1.0, 1.0); x.restore(); }
      gable(x, 0.3, -0.85, 0.55, 0.32, '#848a90');
      x.fillStyle = rad(x, 0.62, 0.55, 0.16, [[0, '#ffffff'], [1, '#aeb4b9']], 0.57, 0.5); x.beginPath(); x.arc(0.62, 0.55, 0.16, 0, 7); x.fill(); // เรโดม
    },
    AIRFIELD(x, col) {
      ground(x, 'concrete', 71);
      // รันเวย์ทแยง + เครื่องหมาย
      x.save(); x.rotate(-0.42);
      x.fillStyle = '#4a4d50'; rr(x, -1.3, -0.18, 2.6, 0.36, 0.02); x.fill();
      x.fillStyle = '#f2f2f2';
      for (let i = -1.0; i < 1.0; i += 0.2) x.fillRect(i, -0.012, 0.1, 0.024);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) x.fillRect(s * 1.18 - (s > 0 ? 0.08 : 0), -0.14 + k * 0.08, 0.08, 0.035);
      x.fillStyle = '#5a5d60'; rr(x, -0.5, 0.18, 1.0, 0.12, 0.02); x.fill(); // ทางขับ
      x.restore();
      // โรงเก็บเครื่องบินแบบหลังคาโค้ง (hardened shelter)
      for (const [hx, hy] of [[-0.55, -0.6], [0.5, 0.55]]) {
        x.save(); x.translate(hx, hy); x.rotate(-0.42);
        shadowed(x, () => { x.fillStyle = '#777'; rr(x, -0.3, -0.2, 0.6, 0.4, 0.17); x.fill(); }, 6, 3, 5);
        x.fillStyle = lin(x, 0, -0.2, 0, 0.2, [[0, '#8f9086'], [0.45, '#c9cabf'], [1, '#5e5f57']]); rr(x, -0.3, -0.2, 0.6, 0.4, 0.17); x.fill();
        x.strokeStyle = 'rgba(0,0,0,0.2)'; x.lineWidth = 0.01; for (let i = -0.24; i < 0.3; i += 0.06) { x.beginPath(); x.moveTo(i, -0.19); x.lineTo(i, 0.19); x.stroke(); }
        x.fillStyle = '#2a2b2c'; x.fillRect(0.28, -0.15, 0.03, 0.3);
        x.restore();
      }
      x.save(); x.translate(0.35, -0.42); x.rotate(-0.42 + Math.PI); x.drawImage(jet(col), -0.7, -0.7, 1.4, 1.4); x.restore();
      gable(x, -0.82, 0.4, 0.24, 0.24, '#9aa0a6'); x.fillStyle = '#4c7a96'; x.beginPath(); x.arc(-0.7, 0.52, 0.06, 0, 7); x.fill(); // หอบังคับการบิน
    },
    SILO(x, col, pal) {
      ground(x, 'concrete', 83);
      x.fillStyle = '#8b8778'; x.beginPath(); x.ellipse(0, 0, 0.98, 0.86, 0, 0, 7); x.globalAlpha = 0.35; x.fill(); x.globalAlpha = 1; // คันดินกำบัง
      for (const [px, py] of [[-0.45, -0.45], [0.45, -0.45]]) {
        x.fillStyle = '#9fa1a3'; x.beginPath(); x.arc(px, py, 0.3, 0, 7); x.fill();
        x.save(); x.beginPath(); x.arc(px, py, 0.3, 0, 7); x.clip(); x.fillStyle = '#e3b72a'; for (let a = 0; a < 12; a++) { x.save(); x.translate(px, py); x.rotate((a * Math.PI) / 6); x.fillRect(0.22, -0.035, 0.1, 0.07); x.restore(); } x.restore();
        x.fillStyle = lin(x, px - 0.2, 0, px + 0.2, 0, [[0, '#d3d5d7'], [1, '#6f7377']]); rr(x, px - 0.2, py - 0.2, 0.4, 0.4, 0.03); x.fill();
        panel(x, px, py - 0.2, px, py + 0.2);
      }
      x.save(); x.translate(0, 0.5); x.scale(1.1, 1.1); tel(x, col, pal); x.restore();
    },
    AA(x, col, pal) {
      ground(x, 'dirt', 97);
      for (let a = 0; a < 18; a++) { const ang = (a / 18) * Math.PI * 2, px = Math.cos(ang) * 0.74, py = Math.sin(ang) * 0.74; x.fillStyle = rad(x, px, py, 0.16, [[0, '#e5d6ab'], [1, '#9b8758']], px - 0.05, py - 0.05); x.beginPath(); x.ellipse(px, py, 0.15, 0.11, ang + Math.PI / 2, 0, 7); x.fill(); } // กระสอบทราย
      x.fillStyle = '#6d6650'; x.beginPath(); x.arc(0, 0, 0.58, 0, 7); x.fill();
      // รถเรดาร์ (จานหมุนวาดแบบเคลื่อนไหวในตัววาดแผนที่)
      x.save(); x.translate(-0.55, 0.55); x.rotate(0.6); x.scale(0.75, 0.75);
      fillCamo(x, () => rr(x, -0.3, -0.12, 0.6, 0.24, 0.04), 101, CAMO[pal], 0.5, -0.3, -0.1, 0.3, 0.1);
      x.restore();
    },
  };
  function samLauncher(col, pal) {
    return make('sam' + col + pal, 1.8, (x) => {
      const P = CAMO[pal];
      shadowed(x, () => { x.fillStyle = '#000'; rr(x, -0.32, -0.24, 0.64, 0.48, 0.05); x.fill(); });
      fillCamo(x, () => rr(x, -0.3, -0.22, 0.6, 0.44, 0.05), 111, P, 0.5, -0.3, -0.2, 0.3, 0.2);
      for (let i = 0; i < 4; i++) { const y = -0.18 + i * 0.12; x.fillStyle = lin(x, 0, y - 0.05, 0, y + 0.05, [[0, sh(P[0], 1.3)], [1, sh(P[0], 0.6)]]); rr(x, -0.26, y - 0.05, 0.78, 0.1, 0.03); x.fill(); x.fillStyle = '#1c1c1c'; x.beginPath(); x.arc(0.5, y, 0.035, 0, 7); x.fill(); }
      flagPatch(x, -0.2, 0, 0.08, 0.06, col);
    });
  }
  function radarDish() {
    return make('radar', 1.2, (x) => {
      x.fillStyle = 'rgba(0,0,0,0.3)'; rr(x, -0.06, -0.34, 0.16, 0.72, 0.06); x.fill();
      x.fillStyle = lin(x, -0.08, 0, 0.08, 0, [[0, '#f4f5f6'], [1, '#8d9399']]); rr(x, -0.08, -0.36, 0.14, 0.72, 0.06); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 0.01; for (let i = -0.3; i <= 0.3; i += 0.1) { x.beginPath(); x.moveTo(-0.07, i); x.lineTo(0.05, i); x.stroke(); }
    });
  }
  function building(type, col, pal) { return make('b' + type + col + pal, 2.1, (x) => BUILD[type](x, col, pal)); }

  // ส่งเครื่องมือวาดออกไปให้ไฟล์โมเดลชุดใหม่ (แกลเลอรีรอตรวจ) ใช้ร่วมกัน
  IH.ModelKit = { S, CAMO, AIR, sh, extrude, bevel, DEPTH, rr, poly, lin, rad, shadowed, camo, lightOver, fillCamo, panel, roundel, flagPatch, make, tracks, ground, blobPath, gable, tank3d, truck, flag };
  IH.Models = { S, CAMO, tankHull, tankTurret, sphHull, sphTurret, squad, jet, drone, missile, building, samLauncher, radarDish, clear: () => cache.clear() };
})();
