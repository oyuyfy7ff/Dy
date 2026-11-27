// โมเดล 2D แบบมองจากด้านบน วาดด้วยโค้ดแล้วเก็บเป็นภาพ (cache) แยกตามชนิดและสีประเทศ
// พิกัดภายใน: 1 หน่วย = ครึ่งช่อง, (0,0) = กลางช่อง, หน่วยหันไปทาง +x
(function () {
  'use strict';
  const IH = window.IH;
  const S = 96; // ความละเอียดต่อ 1 ช่อง
  const cache = new Map();

  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const sh = (h, f) => { const [r, g, b] = rgb(h); const c = (v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))); return `rgb(${c(r)},${c(g)},${c(b)})`; };
  const mix = (h, h2, t) => { const a = rgb(h), b = rgb(h2); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`; };

  function rr(x, X, Y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
  }
  function lin(x, x0, y0, x1, y1, stops) { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
  function rad(x, cx, cy, r0, r1, stops, fx, fy) { const g = x.createRadialGradient(fx ?? cx, fy ?? cy, r0, cx, cy, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
  function soft(x, f) { x.save(); x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = 6; x.shadowOffsetX = 3; x.shadowOffsetY = 4; f(); x.restore(); }

  function make(key, size, fn) {
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = Math.round(S * size);
    const x = c.getContext('2d');
    x.translate(c.width / 2, c.height / 2);
    x.scale(S / 2, S / 2);
    x.lineJoin = 'round'; x.lineCap = 'round';
    fn(x);
    cache.set(key, c);
    return c;
  }

  // ---------------- หน่วย ----------------
  function tankHull(col) {
    return make('hull' + col, 2, (x) => {
      soft(x, () => { x.fillStyle = '#000'; rr(x, -0.8, -0.55, 1.6, 1.1, 0.14); x.fill(); });
      // สายพาน
      for (const y of [-0.55, 0.29]) {
        x.fillStyle = lin(x, 0, y, 0, y + 0.26, [[0, '#3a3c40'], [0.5, '#232427'], [1, '#18191b']]);
        rr(x, -0.8, y, 1.6, 0.26, 0.11); x.fill();
        x.strokeStyle = 'rgba(120,125,130,0.55)'; x.lineWidth = 0.025;
        for (let i = -0.72; i <= 0.72; i += 0.09) { x.beginPath(); x.moveTo(i, y + 0.03); x.lineTo(i, y + 0.23); x.stroke(); }
      }
      // ตัวถัง
      x.fillStyle = lin(x, 0, -0.38, 0, 0.38, [[0, sh(col, 1.35)], [0.45, col], [1, sh(col, 0.62)]]);
      x.beginPath(); x.moveTo(-0.7, -0.36); x.lineTo(0.55, -0.36); x.lineTo(0.74, -0.2); x.lineTo(0.74, 0.2); x.lineTo(0.55, 0.36); x.lineTo(-0.7, 0.36); x.quadraticCurveTo(-0.76, 0, -0.7, -0.36); x.closePath(); x.fill();
      x.strokeStyle = sh(col, 0.45); x.lineWidth = 0.035; x.stroke();
      // แผงเครื่องยนต์ท้าย
      x.fillStyle = sh(col, 0.72); rr(x, -0.66, -0.24, 0.3, 0.48, 0.05); x.fill();
      x.strokeStyle = sh(col, 0.5); x.lineWidth = 0.02;
      for (let i = -0.2; i <= 0.2; i += 0.08) { x.beginPath(); x.moveTo(-0.62, i); x.lineTo(-0.4, i); x.stroke(); }
      // ขอบเกราะหน้า
      x.strokeStyle = sh(col, 1.5); x.lineWidth = 0.03; x.beginPath(); x.moveTo(0.56, -0.33); x.lineTo(0.71, -0.19); x.stroke();
      // ไฟหน้า
      x.fillStyle = '#fff6cc'; for (const y of [-0.27, 0.27]) { x.beginPath(); x.arc(0.66, y * 0.75, 0.035, 0, 7); x.fill(); }
    });
  }
  function tankTurret(col) {
    return make('tur' + col, 2.4, (x) => {
      soft(x, () => { x.fillStyle = '#000'; x.beginPath(); x.arc(0, 0, 0.3, 0, 7); x.fill(); x.fillRect(0.1, -0.05, 0.85, 0.1); });
      // ลำกล้อง
      x.fillStyle = lin(x, 0, -0.05, 0, 0.05, [[0, sh(col, 0.95)], [0.5, sh(col, 0.75)], [1, sh(col, 0.45)]]);
      rr(x, 0.12, -0.05, 0.86, 0.1, 0.03); x.fill();
      x.fillStyle = sh(col, 0.4); rr(x, 0.9, -0.075, 0.12, 0.15, 0.03); x.fill(); x.fillRect(0.45, -0.065, 0.12, 0.13);
      // ป้อม
      x.fillStyle = rad(x, 0, 0, 0.02, 0.36, [[0, sh(col, 1.55)], [0.55, col], [1, sh(col, 0.55)]], -0.1, -0.12);
      x.beginPath(); x.moveTo(0.3, -0.18); x.lineTo(0.3, 0.18); x.lineTo(0.05, 0.32); x.lineTo(-0.3, 0.26); x.lineTo(-0.36, 0); x.lineTo(-0.3, -0.26); x.lineTo(0.05, -0.32); x.closePath(); x.fill();
      x.strokeStyle = sh(col, 0.45); x.lineWidth = 0.03; x.stroke();
      // ฝาปิด + ปืนกล
      x.fillStyle = sh(col, 0.65); x.beginPath(); x.arc(-0.1, -0.12, 0.085, 0, 7); x.fill();
      x.strokeStyle = sh(col, 1.4); x.lineWidth = 0.02; x.stroke();
      x.strokeStyle = '#2a2a2a'; x.lineWidth = 0.035; x.beginPath(); x.moveTo(-0.05, 0.14); x.lineTo(0.22, 0.14); x.stroke();
    });
  }
  function soldier(x, ox, oy, col) {
    x.save(); x.translate(ox, oy);
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.beginPath(); x.ellipse(0.04, 0.05, 0.19, 0.24, 0, 0, 7); x.fill();
    x.fillStyle = '#4d5a33'; rr(x, -0.21, -0.12, 0.12, 0.24, 0.04); x.fill(); // เป้
    x.fillStyle = rad(x, 0, 0, 0.01, 0.24, [[0, sh(col, 1.4)], [1, sh(col, 0.7)]], -0.05, -0.08);
    x.beginPath(); x.ellipse(0, 0, 0.14, 0.22, 0, 0, 7); x.fill(); // ไหล่
    x.strokeStyle = sh(col, 0.5); x.lineWidth = 0.025; x.stroke();
    x.strokeStyle = '#1e1e1e'; x.lineWidth = 0.04; x.beginPath(); x.moveTo(0.02, 0.13); x.lineTo(0.42, 0.1); x.stroke(); // ปืน
    x.fillStyle = sh(col, 0.85); x.beginPath(); x.ellipse(0.12, 0.13, 0.07, 0.045, 0, 0, 7); x.fill(); // มือ
    x.fillStyle = rad(x, 0, 0, 0.01, 0.12, [[0, '#8a9a60'], [1, '#3f4a28']], -0.04, -0.04);
    x.beginPath(); x.arc(0.02, 0, 0.115, 0, 7); x.fill(); // หมวก
    x.strokeStyle = '#2c341b'; x.lineWidth = 0.02; x.stroke();
    x.restore();
  }
  function squad(col) {
    return make('sq' + col, 2, (x) => {
      soldier(x, -0.3, -0.38, col); soldier(x, -0.3, 0.38, col); soldier(x, 0.28, 0, col);
    });
  }

  // ---------------- อาวุธ ----------------
  function drone(col) {
    return make('dr' + col, 1.6, (x) => {
      x.scale(0.75, 0.75);
      x.fillStyle = lin(x, 0, -0.6, 0, 0.6, [[0, '#d9d5c8'], [0.5, '#b9b4a4'], [1, '#8d8878']]);
      x.beginPath(); x.moveTo(0.75, 0); x.lineTo(-0.35, -0.68); x.lineTo(-0.5, -0.66); x.lineTo(-0.25, 0); x.lineTo(-0.5, 0.66); x.lineTo(-0.35, 0.68); x.closePath(); x.fill();
      x.strokeStyle = '#5e5a4e'; x.lineWidth = 0.035; x.stroke();
      x.fillStyle = col; x.beginPath(); x.moveTo(-0.3, -0.5); x.lineTo(-0.42, -0.6); x.lineTo(-0.34, -0.36); x.closePath(); x.fill(); x.beginPath(); x.moveTo(-0.3, 0.5); x.lineTo(-0.42, 0.6); x.lineTo(-0.34, 0.36); x.closePath(); x.fill();
      x.fillStyle = lin(x, 0, -0.08, 0, 0.08, [[0, '#eeeae0'], [1, '#9b968a']]); rr(x, -0.45, -0.08, 1.18, 0.16, 0.08); x.fill();
      x.fillStyle = 'rgba(60,60,60,0.35)'; x.beginPath(); x.ellipse(-0.5, 0, 0.05, 0.26, 0, 0, 7); x.fill();
    });
  }
  function missile() {
    return make('ms', 1.6, (x) => {
      x.fillStyle = '#555'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(-0.55, 0); x.lineTo(-0.72, 0.26 * s); x.lineTo(-0.45, 0.06 * s); x.fill(); }
      x.fillStyle = lin(x, 0, -0.1, 0, 0.1, [[0, '#ffffff'], [0.5, '#e3e3e3'], [1, '#9a9a9a']]); rr(x, -0.62, -0.1, 1.2, 0.2, 0.1); x.fill();
      x.fillStyle = '#c0392b'; x.beginPath(); x.moveTo(0.5, -0.1); x.quadraticCurveTo(0.78, 0, 0.5, 0.1); x.closePath(); x.fill();
      x.fillStyle = '#333'; x.fillRect(0.1, -0.1, 0.05, 0.2);
    });
  }

  // ---------------- อาคาร ----------------
  function plate(x, col) {
    soft(x, () => { x.fillStyle = '#c9c4b8'; rr(x, -0.92, -0.92, 1.84, 1.84, 0.28); x.fill(); });
    x.fillStyle = lin(x, -0.9, -0.9, 0.9, 0.9, [[0, '#e2ded4'], [1, '#aca697']]); rr(x, -0.92, -0.92, 1.84, 1.84, 0.28); x.fill();
    x.strokeStyle = col; x.lineWidth = 0.08; rr(x, -0.88, -0.88, 1.76, 1.76, 0.25); x.stroke();
  }
  function flag(x, px, py, col) {
    x.strokeStyle = '#ddd'; x.lineWidth = 0.025; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - 0.4); x.stroke();
    x.fillStyle = col; x.beginPath(); x.moveTo(px, py - 0.4); x.quadraticCurveTo(px + 0.14, py - 0.42, px + 0.26, py - 0.36); x.lineTo(px + 0.26, py - 0.22); x.quadraticCurveTo(px + 0.14, py - 0.28, px, py - 0.26); x.closePath(); x.fill();
  }
  function roofBox(x, X, Y, w, h, c1, c2, ridgeH) {
    soft(x, () => { x.fillStyle = c1; rr(x, X, Y, w, h, 0.04); x.fill(); });
    if (ridgeH) { x.fillStyle = lin(x, 0, Y, 0, Y + h, [[0, c1], [0.5, sh(c1, 1.15)], [0.5, c2], [1, sh(c2, 0.8)]]); }
    else x.fillStyle = lin(x, X, Y, X + w, Y + h, [[0, sh(c1, 1.2)], [1, c2]]);
    rr(x, X, Y, w, h, 0.04); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 0.02; x.stroke();
  }
  const BUILD = {
    FARM(x, col) {
      plate(x, col);
      const rows = ['#9cc25a', '#d9c45a', '#8ab64e', '#e0cd6a'];
      for (let i = 0; i < 4; i++) {
        x.fillStyle = rows[i]; rr(x, -0.8, -0.78 + i * 0.26, 0.92, 0.22, 0.04); x.fill();
        x.strokeStyle = 'rgba(80,90,30,0.4)'; x.lineWidth = 0.015;
        for (let j = -0.75; j < 0.1; j += 0.08) { x.beginPath(); x.moveTo(j, -0.76 + i * 0.26); x.lineTo(j, -0.58 + i * 0.26); x.stroke(); }
      }
      roofBox(x, 0.2, -0.75, 0.6, 0.55, '#b5452f', '#7e2a1b', true); // โรงนา
      soft(x, () => { x.fillStyle = '#cfd4d8'; x.beginPath(); x.arc(0.48, 0.38, 0.22, 0, 7); x.fill(); });
      x.fillStyle = rad(x, 0.48, 0.38, 0.02, 0.22, [[0, '#ffffff'], [1, '#9aa1a8']], 0.42, 0.32); x.beginPath(); x.arc(0.48, 0.38, 0.22, 0, 7); x.fill();
    },
    MINE(x, col) {
      plate(x, col);
      for (let i = 0; i < 4; i++) { x.fillStyle = ['#a07e58', '#8a6a46', '#735537', '#5a4129'][i]; x.beginPath(); x.ellipse(-0.18, 0.15, 0.62 - i * 0.14, 0.5 - i * 0.11, 0, 0, 7); x.fill(); }
      x.fillStyle = '#3a2a1a'; x.beginPath(); x.ellipse(-0.18, 0.15, 0.1, 0.07, 0, 0, 7); x.fill();
      // หอเหมือง
      x.strokeStyle = '#2e3236'; x.lineWidth = 0.05;
      x.beginPath(); x.moveTo(0.35, -0.75); x.lineTo(0.75, -0.25); x.moveTo(0.75, -0.75); x.lineTo(0.35, -0.25); x.stroke();
      x.strokeStyle = '#555c63'; x.lineWidth = 0.06; rr(x, 0.35, -0.75, 0.4, 0.5, 0.03); x.stroke();
      x.fillStyle = '#d9dde2'; x.beginPath(); x.arc(0.55, -0.5, 0.09, 0, 7); x.fill();
      // กองแร่
      for (const [px, py, r] of [[0.55, 0.45, 0.16], [0.68, 0.6, 0.12], [0.42, 0.62, 0.11]]) { x.fillStyle = rad(x, px, py, 0.01, r, [[0, '#e3e7ec'], [1, '#6e7782']], px - r * 0.3, py - r * 0.3); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
    },
    OILWELL(x, col) {
      plate(x, col);
      x.fillStyle = '#9b9a95'; rr(x, -0.78, -0.35, 1.1, 0.7, 0.06); x.fill();
      // ถังน้ำมัน
      for (const [px, py] of [[0.52, -0.45], [0.52, 0.42]]) {
        soft(x, () => { x.fillStyle = '#ddd'; x.beginPath(); x.arc(px, py, 0.27, 0, 7); x.fill(); });
        x.fillStyle = rad(x, px, py, 0.02, 0.27, [[0, '#ffffff'], [0.7, '#c9ccd0'], [1, '#8b9096']], px - 0.08, py - 0.08); x.beginPath(); x.arc(px, py, 0.27, 0, 7); x.fill();
        x.strokeStyle = col; x.lineWidth = 0.04; x.beginPath(); x.arc(px, py, 0.17, 0, 7); x.stroke();
      }
      x.strokeStyle = '#1c1c1c'; x.lineWidth = 0.04; x.beginPath(); x.moveTo(-0.2, 0.62); x.lineTo(0.25, 0.42); x.stroke();
      x.fillStyle = '#111'; x.beginPath(); x.ellipse(-0.5, 0.6, 0.18, 0.1, 0, 0, 7); x.fill();
    },
    FACTORY(x, col) {
      plate(x, col);
      soft(x, () => { x.fillStyle = '#888'; rr(x, -0.8, -0.7, 1.3, 1.4, 0.05); x.fill(); });
      for (let i = 0; i < 5; i++) {
        const y = -0.7 + i * 0.28;
        x.fillStyle = lin(x, 0, y, 0, y + 0.28, [[0, '#d7d9dc'], [0.55, '#a9adb2'], [0.56, '#5f7f9c'], [1, '#86a7c4']]);
        x.fillRect(-0.8, y, 1.3, 0.28);
      }
      x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 0.02; rr(x, -0.8, -0.7, 1.3, 1.4, 0.05); x.stroke();
      // ปล่องควัน
      for (const py of [-0.45, 0.3]) {
        soft(x, () => { x.fillStyle = '#7a3a2a'; x.beginPath(); x.arc(0.7, py, 0.15, 0, 7); x.fill(); });
        x.fillStyle = rad(x, 0.7, py, 0.01, 0.15, [[0, '#c26a4c'], [1, '#6a2e20']], 0.66, py - 0.04); x.beginPath(); x.arc(0.7, py, 0.15, 0, 7); x.fill();
        x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(0.7, py, 0.08, 0, 7); x.fill();
      }
    },
    BARRACKS(x, col) {
      plate(x, col);
      x.fillStyle = '#b9a77e'; rr(x, -0.82, -0.82, 1.64, 1.64, 0.2); x.fill(); // ลานฝึก
      roofBox(x, -0.75, -0.72, 1.05, 0.38, '#6f8a4a', '#4b6332', true);
      roofBox(x, -0.75, -0.14, 1.05, 0.38, '#6f8a4a', '#4b6332', true);
      roofBox(x, -0.75, 0.44, 1.05, 0.3, '#6f8a4a', '#4b6332', true);
      flag(x, 0.6, 0.55, col);
      x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 0.02; x.beginPath(); x.arc(0.55, -0.35, 0.18, 0, 7); x.stroke();
    },
    ARMS(x, col) {
      plate(x, col);
      soft(x, () => { x.fillStyle = '#666'; rr(x, -0.82, -0.78, 1.64, 0.9, 0.08); x.fill(); });
      x.fillStyle = lin(x, 0, -0.78, 0, 0.12, [[0, '#c3c8cd'], [0.5, '#8d949b'], [1, '#5c636a']]); rr(x, -0.82, -0.78, 1.64, 0.9, 0.08); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 0.02; for (let i = -0.7; i < 0.8; i += 0.16) { x.beginPath(); x.moveTo(i, -0.76); x.lineTo(i, 0.1); x.stroke(); }
      x.fillStyle = '#3a3e43'; x.fillRect(-0.3, 0.1, 0.6, 0.06);
      x.save(); x.translate(0.05, 0.52); x.scale(0.42, 0.42); x.drawImage(tankHull(col), -2, -2, 4, 4); x.drawImage(tankTurret(col), -2.4, -2.4, 4.8, 4.8); x.restore();
    },
    AIRBASE(x, col) {
      plate(x, col);
      x.save(); x.rotate(-0.5);
      x.fillStyle = '#4b4e52'; rr(x, -1.1, -0.2, 2.2, 0.4, 0.06); x.fill();
      x.strokeStyle = '#f2f2f2'; x.lineWidth = 0.03; x.setLineDash([0.12, 0.1]); x.beginPath(); x.moveTo(-1, 0); x.lineTo(1, 0); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#f2f2f2'; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) x.fillRect(s * 0.95 - (s > 0 ? 0.08 : 0), -0.15 + i * 0.11, 0.08, 0.05);
      x.restore();
      x.save(); x.translate(0.35, 0.5);
      soft(x, () => { x.fillStyle = '#999'; x.beginPath(); x.ellipse(0, 0, 0.42, 0.26, 0, 0, 7); x.fill(); });
      x.fillStyle = lin(x, 0, -0.26, 0, 0.26, [[0, '#e1e4e7'], [0.5, '#a2a8ae'], [1, '#6d737a']]); x.beginPath(); x.ellipse(0, 0, 0.42, 0.26, 0, 0, 7); x.fill();
      x.restore();
      x.save(); x.translate(-0.45, 0.45); x.rotate(-0.5); x.scale(0.5, 0.5); x.drawImage(drone(col), -1.6, -1.6, 3.2, 3.2); x.restore();
    },
    SILO(x, col) {
      plate(x, col);
      x.fillStyle = '#9da0a3'; x.beginPath(); x.arc(0, 0, 0.78, 0, 7); x.fill();
      x.save(); x.beginPath(); x.arc(0, 0, 0.78, 0, 7); x.clip();
      x.fillStyle = '#e6b422'; for (let a = 0; a < 16; a++) { x.save(); x.rotate((a * Math.PI) / 8); x.fillRect(0.66, -0.06, 0.2, 0.12); x.restore(); }
      x.restore();
      soft(x, () => { x.fillStyle = '#777'; x.beginPath(); x.arc(0, 0, 0.6, 0, 7); x.fill(); });
      for (const s of [-1, 1]) {
        x.fillStyle = lin(x, 0, 0, s * 0.6, 0, [[0, '#c8cbce'], [1, '#6c7176']]);
        x.beginPath(); x.moveTo(0.02 * s, -0.6); x.arc(0, 0, 0.6, -Math.PI / 2, Math.PI / 2, s < 0); x.closePath(); x.fill();
      }
      x.strokeStyle = '#3d4246'; x.lineWidth = 0.035; x.beginPath(); x.moveTo(0, -0.6); x.lineTo(0, 0.6); x.stroke();
      x.fillStyle = col; x.beginPath(); x.arc(0, 0, 0.12, 0, 7); x.fill();
    },
    AA(x, col) {
      plate(x, col);
      for (let a = 0; a < 14; a++) {
        const ang = (a / 14) * Math.PI * 2, px = Math.cos(ang) * 0.66, py = Math.sin(ang) * 0.66;
        x.fillStyle = rad(x, px, py, 0.01, 0.17, [[0, '#e7d9b0'], [1, '#a08c5c']], px - 0.05, py - 0.05);
        x.beginPath(); x.ellipse(px, py, 0.17, 0.13, ang, 0, 7); x.fill();
      }
      x.fillStyle = '#6c6553'; x.beginPath(); x.arc(0, 0, 0.5, 0, 7); x.fill();
    },
  };
  function aaTurret(col) {
    return make('aat' + col, 2.2, (x) => {
      soft(x, () => { x.fillStyle = '#000'; x.beginPath(); x.arc(0, 0, 0.3, 0, 7); x.fill(); });
      x.fillStyle = '#2b2d30'; for (const y of [-0.12, 0.12]) rr(x, 0.05, y - 0.035, 0.9, 0.07, 0.03), x.fill();
      x.fillStyle = rad(x, 0, 0, 0.02, 0.32, [[0, sh(col, 1.5)], [0.6, col], [1, sh(col, 0.5)]], -0.08, -0.1);
      x.beginPath(); x.arc(0, 0, 0.32, 0, 7); x.fill();
      x.strokeStyle = sh(col, 0.45); x.lineWidth = 0.03; x.stroke();
      x.fillStyle = '#e8f4ff'; x.beginPath(); x.arc(-0.1, 0, 0.09, 0, 7); x.fill(); // เรดาร์
    });
  }
  function building(type, col) { return make('b' + type + col, 2, (x) => { x.scale(0.92, 0.92); BUILD[type](x, col); }); }

  IH.Models = { S, tankHull, tankTurret, squad, drone, missile, building, aaTurret, clear: () => cache.clear() };
})();
