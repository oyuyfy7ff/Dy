// โมเดลชุดใหม่ (รอผู้ใช้ตรวจในแกลเลอรีก่อน ยังไม่ได้ใส่ลงเกม)
// อิงรูปทรง/สัดส่วนยุทโธปกรณ์จริง วาดด้วยโค้ดทั้งหมด พิกัด: 1 หน่วย = ครึ่งช่อง, หันหน้าไปทาง +x
(function () {
  'use strict';
  const IH = window.IH, K = IH.ModelKit, M = IH.Models;
  const { CAMO, AIR, sh, extrude, bevel, DEPTH, rr, poly, lin, rad, shadowed, fillCamo, panel, roundel, flagPatch, make, tracks, ground, blobPath, gable, tank3d, truck, flag } = K;
  const NAVY = ['#7d868e', '#6b747c', '#8f979e', '#5c646b'];
  const wheels = (x, xs, y, r) => { x.fillStyle = '#151515'; for (const xx of xs) for (const s of [-1, 1]) { rr(x, xx - r, s * y - r * 0.45, r * 2, r * 0.9, r * 0.3); x.fill(); } };
  const hullShadow = (x, f) => shadowed(x, () => { x.fillStyle = '#000'; f(); x.fill(); });
  const block = (x, X, Y, w, h, c, d) => { const p = () => rr(x, X, Y, w, h, 0.02); if (DEPTH()) extrude(x, p, d || 0.06, c); x.fillStyle = lin(x, X, Y, X + w, Y + h, [[0, sh(c, 1.18)], [1, sh(c, 0.85)]]); p(); x.fill(); if (DEPTH()) bevel(x, p, 0.02); };
  const glass = (x, X, Y, w, h) => { x.fillStyle = lin(x, X, Y, X + w, Y + h, [[0, '#cfeaff'], [0.4, '#3e6c8e'], [1, '#0d1b27']]); rr(x, X, Y, w, h, Math.min(w, h) * 0.4); x.fill(); };
  const wake = (x, L) => { x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 0.03; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(-L, s * 0.04); x.quadraticCurveTo(-L - 0.3, s * 0.12, -L - 0.7, s * 0.3); x.stroke(); } x.fillStyle = 'rgba(255,255,255,0.25)'; x.beginPath(); x.ellipse(-L - 0.2, 0, 0.3, 0.06, 0, 0, 7); x.fill(); };

  const N = {};
  // =================== ภาคพื้นดิน ===================
  N.ifv = (col, pal) => make('n_ifv' + col + pal, 1.6, (x) => { // รถรบทหารราบ
    const P = CAMO[pal];
    hullShadow(x, () => rr(x, -0.6, -0.3, 1.2, 0.6, 0.05));
    tracks(x, -0.6, 0.58, 0.3, 0.11);
    const hull = () => poly(x, [[-0.58, -0.2], [0.4, -0.2], [0.6, -0.1], [0.6, 0.1], [0.4, 0.2], [-0.58, 0.2]]);
    fillCamo(x, hull, 201, P, 0.7, -0.5, -0.3, 0.5, 0.3);
    x.fillStyle = sh(P[0], 0.7); for (const y of [-0.1, 0.1]) { rr(x, -0.55, y - 0.06, 0.22, 0.12, 0.02); x.fill(); } // ประตูท้ายผู้โดยสาร
    const tur = () => poly(x, [[0.15, -0.12], [0.18, 0.12], [-0.12, 0.15], [-0.18, 0], [-0.12, -0.15]]);
    fillCamo(x, tur, 202, P, 0.5, -0.2, -0.15, 0.2, 0.15);
    x.fillStyle = '#2a2b28'; rr(x, 0.15, -0.018, 0.5, 0.036, 0.015); x.fill(); // ปืนกลหนัก 30 มม.
    x.fillStyle = '#3a3d33'; rr(x, -0.1, 0.12, 0.16, 0.06, 0.02); x.fill(); // ATGM
    flagPatch(x, -0.32, 0, 0.08, 0.06, col);
  });
  N.truck = (col, pal) => make('n_trk' + col + pal, 1.4, (x) => { // รถบรรทุกส่งกำลังบำรุง 6 ล้อ
    const P = CAMO[pal];
    hullShadow(x, () => rr(x, -0.5, -0.16, 1.0, 0.32, 0.03));
    wheels(x, [-0.36, -0.18, 0.32], 0.15, 0.06);
    fillCamo(x, () => rr(x, 0.2, -0.14, 0.28, 0.28, 0.05), 211, P, 0.4, 0.2, -0.1, 0.5, 0.1);
    glass(x, 0.4, -0.11, 0.05, 0.22);
    x.fillStyle = lin(x, 0, -0.15, 0, 0.15, [[0, sh(P[2], 1.2)], [0.5, P[1]], [1, sh(P[3], 0.9)]]); rr(x, -0.5, -0.15, 0.66, 0.3, 0.04); x.fill(); // ผ้าใบ
    x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 0.01; for (let i = -0.42; i < 0.15; i += 0.1) { x.beginPath(); x.moveTo(i, -0.15); x.lineTo(i, 0.15); x.stroke(); }
    flagPatch(x, 0.3, 0, 0.06, 0.05, col);
  });
  N.mlrs = (col, pal) => make('n_mlrs' + col + pal, 1.7, (x) => { // จรวดหลายลำกล้อง
    const P = CAMO[pal];
    hullShadow(x, () => rr(x, -0.62, -0.2, 1.24, 0.4, 0.04));
    wheels(x, [-0.45, -0.25, 0.25, 0.45], 0.19, 0.065);
    fillCamo(x, () => rr(x, -0.62, -0.17, 1.24, 0.34, 0.04), 221, P, 0.6, -0.5, -0.2, 0.5, 0.2);
    fillCamo(x, () => rr(x, 0.38, -0.17, 0.24, 0.34, 0.06), 222, P, 0.4, 0.4, -0.2, 0.6, 0.2);
    glass(x, 0.56, -0.13, 0.04, 0.26);
    shadowed(x, () => { x.fillStyle = sh(P[0], 0.8); rr(x, -0.55, -0.16, 0.8, 0.32, 0.03); x.fill(); }, 4, 2, 3); // แท่นจรวด
    x.fillStyle = sh(P[0], 0.85); rr(x, -0.55, -0.16, 0.8, 0.32, 0.03); x.fill();
    x.fillStyle = '#121212'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(0.2, -0.1 + j * 0.1, 0.03, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 0.012; for (let i = -0.45; i < 0.2; i += 0.13) { x.beginPath(); x.moveTo(i, -0.16); x.lineTo(i, 0.16); x.stroke(); }
    flagPatch(x, -0.2, 0, 0.08, 0.06, col);
  });
  N.radarTruck = (col, pal) => make('n_rdr' + col + pal, 1.6, (x) => { // รถเรดาร์ค้นหา
    const P = CAMO[pal];
    hullShadow(x, () => rr(x, -0.5, -0.18, 1.0, 0.36, 0.04));
    wheels(x, [-0.35, -0.15, 0.3], 0.17, 0.06);
    fillCamo(x, () => rr(x, -0.5, -0.16, 1.0, 0.32, 0.04), 231, P, 0.5, -0.5, -0.2, 0.5, 0.2);
    glass(x, 0.43, -0.12, 0.04, 0.24);
    x.save(); x.translate(-0.1, 0); x.rotate(0.5);
    shadowed(x, () => { x.fillStyle = '#ddd'; rr(x, -0.05, -0.32, 0.1, 0.64, 0.03); x.fill(); }, 5, 3, 4);
    x.fillStyle = lin(x, -0.05, 0, 0.05, 0, [[0, '#f2f3f4'], [1, '#8e959b']]); rr(x, -0.05, -0.32, 0.1, 0.64, 0.03); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 0.008; for (let i = -0.28; i <= 0.28; i += 0.07) { x.beginPath(); x.moveTo(-0.05, i); x.lineTo(0.05, i); x.stroke(); }
    x.restore();
  });

  // =================== อากาศยาน ===================
  N.bomber = (col) => make('n_bmb' + col, 3.2, (x) => { // เครื่องบินทิ้งระเบิด (ปีกลู่ 4 เครื่องยนต์)
    const body = () => { x.beginPath(); x.moveTo(1.4, 0); x.quadraticCurveTo(1.2, -0.1, 0.8, -0.11); x.lineTo(0.3, -0.12); x.lineTo(-0.5, -1.25); x.lineTo(-0.72, -1.25); x.lineTo(-0.35, -0.12); x.lineTo(-1.05, -0.1); x.lineTo(-1.3, -0.48); x.lineTo(-1.45, -0.48); x.lineTo(-1.4, -0.08); x.lineTo(-1.5, 0); x.lineTo(-1.4, 0.08); x.lineTo(-1.45, 0.48); x.lineTo(-1.3, 0.48); x.lineTo(-1.05, 0.1); x.lineTo(-0.35, 0.12); x.lineTo(-0.72, 1.25); x.lineTo(-0.5, 1.25); x.lineTo(0.3, 0.12); x.lineTo(0.8, 0.11); x.quadraticCurveTo(1.2, 0.1, 1.4, 0); x.closePath(); };
    x.save(); x.translate(0.25, 0.45); x.globalAlpha = 0.25; x.fillStyle = '#000'; body(); x.fill(); x.restore();
    x.fillStyle = '#4c5258'; for (const s of [-1, 1]) for (const d of [0.45, 0.8]) { rr(x, 0.05 - d * 0.6, s * d - 0.05, 0.3, 0.1, 0.05); x.fill(); } // เครื่องยนต์
    x.__depth = 0.022; fillCamo(x, body, 241, ['#5e6670', '#4f565e', '#6c747c', '#454b52'], 1, -1, -1, 1, 1); x.__depth = undefined;
    panel(x, 0.3, -0.12, -1.0, -0.1); panel(x, 0.3, 0.12, -1.0, 0.1);
    glass(x, 1.0, -0.06, 0.2, 0.12);
    for (const s of [-1, 1]) roundel(x, -0.45, s * 0.8, 0.09, col);
  });
  N.cas = (col) => make('n_cas' + col, 2.6, (x) => { // เครื่องบินโจมตีสนับสนุนภาคพื้น (ปีกตรง เครื่องยนต์ท้าย)
    const body = () => { x.beginPath(); x.moveTo(0.95, 0); x.quadraticCurveTo(0.85, -0.07, 0.6, -0.08); x.lineTo(0.2, -0.08); x.lineTo(0.15, -0.9); x.lineTo(-0.12, -0.9); x.lineTo(-0.12, -0.08); x.lineTo(-0.7, -0.07); x.lineTo(-0.78, -0.36); x.lineTo(-0.92, -0.36); x.lineTo(-0.88, -0.05); x.lineTo(-0.9, 0); x.lineTo(-0.88, 0.05); x.lineTo(-0.92, 0.36); x.lineTo(-0.78, 0.36); x.lineTo(-0.7, 0.07); x.lineTo(-0.12, 0.08); x.lineTo(-0.12, 0.9); x.lineTo(0.15, 0.9); x.lineTo(0.2, 0.08); x.lineTo(0.6, 0.08); x.quadraticCurveTo(0.85, 0.07, 0.95, 0); x.closePath(); };
    x.save(); x.translate(0.2, 0.35); x.globalAlpha = 0.25; x.fillStyle = '#000'; body(); x.fill(); x.restore();
    x.__depth = 0.022; fillCamo(x, body, 251, ['#7d8579', '#6b7367', '#8f978a', '#5a6157'], 0.9, -0.8, -0.8, 0.8, 0.8); x.__depth = undefined;
    for (const s of [-1, 1]) { x.fillStyle = lin(x, 0, s * 0.18 - 0.07, 0, s * 0.18 + 0.07, [[0, '#9aa098'], [1, '#4c524b']]); rr(x, -0.6, s * 0.16 - 0.07, 0.3, 0.14, 0.07); x.fill(); x.fillStyle = '#222'; x.beginPath(); x.arc(-0.6, s * 0.16, 0.05, 0, 7); x.fill(); }
    x.fillStyle = '#555b55'; for (const s of [-1, 1]) for (const yy of [0.35, 0.5, 0.65]) { rr(x, -0.05, s * yy - 0.025, 0.22, 0.05, 0.025); x.fill(); }
    glass(x, 0.45, -0.045, 0.16, 0.09);
    x.fillStyle = '#333'; rr(x, 0.92, -0.015, 0.08, 0.03, 0.01); x.fill();
    for (const s of [-1, 1]) roundel(x, 0.02, s * 0.75, 0.07, col);
  });
  N.heli = (col, pal) => make('n_heli' + col + pal, 2.4, (x) => { // เฮลิคอปเตอร์โจมตี
    const P = CAMO[pal];
    x.save(); x.translate(0.18, 0.4); x.globalAlpha = 0.25; x.fillStyle = '#000'; x.beginPath(); x.ellipse(0.1, 0, 0.42, 0.11, 0, 0, 7); x.fill(); x.fillRect(-0.95, -0.03, 0.7, 0.06); x.restore();
    x.fillStyle = sh(P[0], 0.8); rr(x, -0.95, -0.035, 0.75, 0.07, 0.03); x.fill(); // หาง
    x.fillStyle = sh(P[0], 0.7); rr(x, -0.95, -0.15, 0.08, 0.3, 0.03); x.fill(); // แพนหาง
    x.strokeStyle = '#1b1b1b'; x.lineWidth = 0.02; x.beginPath(); x.moveTo(-0.93, -0.18); x.lineTo(-0.93, 0.18); x.stroke(); // ใบพัดหาง
    x.fillStyle = sh(P[0], 0.75); rr(x, -0.05, -0.33, 0.12, 0.66, 0.03); x.fill(); // ปีกสั้น
    x.fillStyle = '#4b4f47'; for (const s of [-1, 1]) { rr(x, -0.06, s * 0.3 - 0.04, 0.22, 0.08, 0.04); x.fill(); } // กระเปาะจรวด
    fillCamo(x, () => { x.beginPath(); x.ellipse(0.1, 0, 0.42, 0.1, 0, 0, 7); }, 261, P, 0.5, -0.3, -0.1, 0.4, 0.1);
    glass(x, 0.26, -0.06, 0.2, 0.12);
    x.fillStyle = '#222'; x.beginPath(); x.arc(0.48, 0, 0.03, 0, 7); x.fill();
    // ใบพัดหลักหมุน (เบลอ)
    x.fillStyle = 'rgba(30,30,30,0.18)'; x.beginPath(); x.arc(0.05, 0, 0.62, 0, 7); x.fill();
    x.strokeStyle = 'rgba(20,20,20,0.7)'; x.lineWidth = 0.025; for (let a = 0; a < 4; a++) { x.beginPath(); x.moveTo(0.05, 0); x.lineTo(0.05 + Math.cos(a * 1.57 + 0.4) * 0.62, Math.sin(a * 1.57 + 0.4) * 0.62); x.stroke(); }
    x.fillStyle = '#333'; x.beginPath(); x.arc(0.05, 0, 0.04, 0, 7); x.fill();
    flagPatch(x, -0.6, 0, 0.07, 0.05, col);
  });
  N.transport = (col) => make('n_trp' + col, 3.0, (x) => { // เครื่องบินลำเลียง (ปีกสูง ใบพัด 4 เครื่อง)
    const body = () => { x.beginPath(); x.moveTo(1.2, 0); x.quadraticCurveTo(1.1, -0.17, 0.8, -0.18); x.lineTo(-0.9, -0.15); x.lineTo(-1.2, -0.05); x.lineTo(-1.25, 0); x.lineTo(-1.2, 0.05); x.lineTo(-0.9, 0.15); x.lineTo(0.8, 0.18); x.quadraticCurveTo(1.1, 0.17, 1.2, 0); x.closePath(); };
    const wing = () => poly(x, [[0.35, -1.3], [0.1, -1.3], [0.05, 1.3], [0.35, 1.3]]);
    x.save(); x.translate(0.25, 0.45); x.globalAlpha = 0.25; x.fillStyle = '#000'; body(); x.fill(); wing(); x.fill(); x.restore();
    x.__depth = 0.022; fillCamo(x, body, 271, ['#7b8270', '#6a7161', '#8c937f', '#575d4f'], 1, -1, -0.3, 1, 0.3); x.__depth = undefined;
    x.fillStyle = lin(x, 0.05, 0, 0.35, 0, [[0, '#8a9180'], [1, '#626956']]); wing(); x.fill();
    for (const s of [-1, 1]) for (const d of [0.45, 0.85]) { x.fillStyle = '#4c5246'; rr(x, 0.25, s * d - 0.06, 0.25, 0.12, 0.05); x.fill(); x.fillStyle = 'rgba(30,30,30,0.3)'; x.beginPath(); x.ellipse(0.52, s * d, 0.03, 0.22, 0, 0, 7); x.fill(); }
    x.fillStyle = '#626956'; poly(x, [[-0.9, -0.55], [-1.1, -0.55], [-1.2, 0.55], [-0.95, 0.55]]); x.fill();
    glass(x, 1.0, -0.09, 0.12, 0.18);
    for (const s of [-1, 1]) roundel(x, 0.2, s * 0.6, 0.09, col);
  });
  N.recon = (col) => make('n_rcn' + col, 2.6, (x) => { // โดรนลาดตระเวนบินนาน
    x.save(); x.translate(0.2, 0.4); x.globalAlpha = 0.22; x.fillStyle = '#000'; rr(x, -0.2, -1.1, 0.14, 2.2, 0.05); x.fill(); x.restore();
    x.fillStyle = lin(x, -0.2, 0, -0.06, 0, [[0, '#c9ccce'], [1, '#8e9397']]); rr(x, -0.2, -1.1, 0.14, 2.2, 0.05); x.fill();
    x.fillStyle = lin(x, 0, -0.06, 0, 0.06, [[0, '#e3e5e6'], [1, '#9ca1a5']]); x.beginPath(); x.ellipse(-0.05, 0, 0.6, 0.065, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(0.4, 0, 0.14, 0.1, 0, 0, 7); x.fill(); // ส่วนหัวป่อง
    x.fillStyle = '#9ca1a5'; for (const s of [-1, 1]) poly(x, [[-0.55, 0], [-0.75, s * 0.3], [-0.7, s * 0.3], [-0.5, s * 0.02]]), x.fill(); // หางตัว V
    x.fillStyle = 'rgba(40,40,40,0.3)'; x.beginPath(); x.ellipse(-0.67, 0, 0.02, 0.13, 0, 0, 7); x.fill();
    x.fillStyle = '#2b2f33'; x.beginPath(); x.arc(0.42, 0.06, 0.04, 0, 7); x.fill(); // กล้อง
    x.fillStyle = col; x.fillRect(-0.18, -0.95, 0.1, 0.1); x.fillRect(-0.18, 0.85, 0.1, 0.1);
  });
  N.cruise = () => make('n_crs', 1.6, (x) => { // ขีปนาวุธร่อน
    x.fillStyle = '#4c5156'; poly(x, [[0.0, 0], [-0.12, -0.3], [-0.2, -0.3], [-0.12, 0]]); x.fill(); poly(x, [[0.0, 0], [-0.12, 0.3], [-0.2, 0.3], [-0.12, 0]]); x.fill();
    for (const s of [-1, 1]) poly(x, [[-0.5, 0], [-0.62, s * 0.12], [-0.58, s * 0.12], [-0.46, 0]]), x.fill();
    x.fillStyle = lin(x, 0, -0.045, 0, 0.045, [[0, '#d9dbdc'], [1, '#7e8488']]); rr(x, -0.6, -0.045, 1.15, 0.09, 0.045); x.fill();
    x.fillStyle = '#3b3f43'; x.beginPath(); x.moveTo(0.55, -0.045); x.quadraticCurveTo(0.68, 0, 0.55, 0.045); x.fill();
  });
  N.kab = () => make('n_kab', 1.2, (x) => { // ระเบิดร่อนนำวิถี
    x.fillStyle = '#5a5f53'; poly(x, [[0.1, -0.02], [-0.15, -0.35], [-0.2, -0.33], [-0.05, 0]]); x.fill(); poly(x, [[0.1, 0.02], [-0.15, 0.35], [-0.2, 0.33], [-0.05, 0]]); x.fill();
    x.fillStyle = lin(x, 0, -0.07, 0, 0.07, [[0, '#8b917f'], [1, '#474c40']]); rr(x, -0.4, -0.07, 0.8, 0.14, 0.07); x.fill();
    x.fillStyle = '#d4b23a'; x.fillRect(0.12, -0.07, 0.03, 0.14);
    x.fillStyle = '#474c40'; for (const s of [-1, 1]) poly(x, [[-0.35, 0], [-0.48, s * 0.12], [-0.42, s * 0.12], [-0.3, 0]]), x.fill();
  });
  N.icbm = () => make('n_icbm', 2.2, (x) => { // ขีปนาวุธข้ามทวีป (หัวรบนิวเคลียร์)
    x.fillStyle = lin(x, 0, -0.1, 0, 0.1, [[0, '#ffffff'], [0.45, '#dedfdc'], [1, '#8a8c88']]); rr(x, -0.9, -0.1, 1.7, 0.2, 0.06); x.fill();
    x.fillStyle = '#2f3438'; x.fillRect(-0.35, -0.1, 0.03, 0.2); x.fillRect(0.2, -0.1, 0.03, 0.2);
    x.fillStyle = '#2f3438'; x.beginPath(); x.moveTo(0.8, -0.1); x.quadraticCurveTo(1.05, 0, 0.8, 0.1); x.fill();
    x.fillStyle = '#e8c11b'; x.beginPath(); x.arc(0.55, 0, 0.065, 0, 7); x.fill(); x.fillStyle = '#111'; for (let a = 0; a < 3; a++) { x.beginPath(); x.moveTo(0.55, 0); x.arc(0.55, 0, 0.055, a * 2.09, a * 2.09 + 1.05); x.fill(); }
    x.fillStyle = '#555'; for (const s of [-1, 1]) poly(x, [[-0.8, s * 0.1], [-0.95, s * 0.22], [-0.9, s * 0.22], [-0.7, s * 0.1]]), x.fill();
  });

  // =================== ทางเรือ ===================
  const shipHull = (x, L, B, pal, seed) => {
    const hull = () => { x.beginPath(); x.moveTo(L, 0); x.quadraticCurveTo(L * 0.55, -B, 0, -B); x.lineTo(-L * 0.92, -B * 0.9); x.quadraticCurveTo(-L, 0, -L * 0.92, B * 0.9); x.lineTo(0, B); x.quadraticCurveTo(L * 0.55, B, L, 0); x.closePath(); };
    wake(x, L * 0.95);
    shadowed(x, () => { hull(); x.fillStyle = '#000'; x.fill(); }, 6, 2, 4);
    x.__depth = 0.07; fillCamo(x, hull, seed, pal, 0.8, -L, -B, L, B); x.__depth = undefined;
    return hull;
  };
  N.destroyer = (col) => make('n_dd' + col, 3.2, (x) => { // เรือพิฆาต
    shipHull(x, 1.4, 0.19, NAVY, 281);
    block(x, -0.3, -0.12, 0.6, 0.24, '#9aa1a7', 0.08); // โครงสร้างกลางลำ
    block(x, -0.15, -0.08, 0.3, 0.16, '#80878d', 0.07);
    x.fillStyle = '#2b3035'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) x.fillRect(0.45 + i * 0.07, -0.06 + j * 0.07, 0.055, 0.055); // ช่องยิงแนวดิ่ง VLS
    x.fillStyle = '#c9cdd0'; x.beginPath(); x.arc(0.95, 0, 0.07, 0, 7); x.fill(); x.fillStyle = '#555'; x.fillRect(0.95, -0.015, 0.22, 0.03); // ปืนหัวเรือ
    x.strokeStyle = '#d8dcdf'; x.lineWidth = 0.025; x.beginPath(); x.arc(-1.0, 0, 0.12, 0, 7); x.stroke(); // ลานจอดฮ.
    x.fillStyle = '#e8eaeb'; x.beginPath(); x.arc(0.05, 0, 0.05, 0, 7); x.fill(); // เรดาร์
    flagPatch(x, -1.22, 0, 0.08, 0.06, col);
  });
  N.frigate = (col) => make('n_ff' + col, 2.6, (x) => { // เรือฟริเกต
    shipHull(x, 1.05, 0.15, NAVY, 291);
    block(x, -0.3, -0.1, 0.55, 0.2, '#9aa1a7', 0.07);
    x.fillStyle = '#2b3035'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.fillRect(0.35 + i * 0.07, -0.06 + j * 0.07, 0.055, 0.055);
    x.fillStyle = '#c9cdd0'; x.beginPath(); x.arc(0.7, 0, 0.06, 0, 7); x.fill(); x.fillStyle = '#555'; x.fillRect(0.7, -0.012, 0.18, 0.024);
    x.strokeStyle = '#d8dcdf'; x.lineWidth = 0.02; x.beginPath(); x.arc(-0.75, 0, 0.09, 0, 7); x.stroke();
    flagPatch(x, -0.92, 0, 0.07, 0.05, col);
  });
  N.carrier = (col) => make('n_cv' + col, 5.0, (x) => { // เรือบรรทุกเครื่องบิน
    wake(x, 2.1);
    const deck = () => poly(x, [[2.2, -0.1], [2.25, 0.1], [1.4, 0.42], [-1.9, 0.42], [-2.1, 0.2], [-2.1, -0.32], [-0.4, -0.45], [0.9, -0.3]]);
    shadowed(x, () => { deck(); x.fillStyle = '#000'; x.fill(); }, 8, 3, 6);
    if (DEPTH()) extrude(x, deck, 0.1, '#5a6066');
    x.fillStyle = lin(x, 0, -0.45, 0, 0.42, [[0, '#6a7076'], [1, '#4d5257']]); deck(); x.fill();
    if (DEPTH()) bevel(x, deck, 0.03);
    x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 0.02; x.setLineDash([0.1, 0.08]);
    x.beginPath(); x.moveTo(-1.9, 0.3); x.lineTo(0.9, -0.28); x.stroke(); // ทางวิ่งเฉียง
    x.beginPath(); x.moveTo(0.4, 0.15); x.lineTo(2.1, 0.0); x.stroke(); x.setLineDash([]); // แคตาพัลต์
    x.fillStyle = '#e6c23a'; x.fillRect(-1.95, -0.25, 0.04, 0.5);
    block(x, 0.2, 0.25, 0.35, 0.14, '#8c939a', 0.12); block(x, 0.27, 0.27, 0.2, 0.1, '#b5bbc0', 0.08); // เกาะบัญชาการ
    for (const [jx, jy, a] of [[1.3, 0.25, 3.0], [1.0, 0.3, 3.0], [-1.2, -0.15, 0.2], [-0.9, -0.2, 0.2], [-0.6, -0.25, 0.2]]) { x.save(); x.translate(jx, jy); x.rotate(a); x.drawImage(M.jet(col), -0.35, -0.35, 0.7, 0.7); x.restore(); }
    flagPatch(x, -1.8, 0.3, 0.1, 0.07, col);
  });
  N.sub = (col) => make('n_ss' + col, 2.6, (x) => { // เรือดำน้ำ
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 0.02; x.beginPath(); x.moveTo(-1.0, 0); x.lineTo(-1.5, 0); x.stroke();
    x.fillStyle = lin(x, 0, -0.1, 0, 0.1, [[0, '#3c4247'], [0.5, '#22272b'], [1, '#121518']]); x.beginPath(); x.ellipse(0, 0, 1.0, 0.1, 0, 0, 7); x.fill();
    block(x, 0.15, -0.035, 0.22, 0.07, '#2d3236', 0.05); x.fillStyle = '#2d3236'; x.fillRect(0.22, -0.12, 0.04, 0.24); // หอบังคับการ+หางเสือ
    x.fillStyle = '#1b1f22'; for (const s of [-1, 1]) poly(x, [[-0.85, 0], [-0.98, s * 0.16], [-0.93, s * 0.16], [-0.8, 0]]), x.fill();
    x.fillStyle = col; x.fillRect(0.24, -0.02, 0.06, 0.04);
  });
  N.landing = (col, pal) => make('n_lc' + col + pal, 2.0, (x) => { // เรือยกพลขึ้นบก
    wake(x, 0.7);
    const hull = () => rr(x, -0.72, -0.24, 1.44, 0.48, 0.06);
    shadowed(x, () => { hull(); x.fillStyle = '#000'; x.fill(); }, 5, 2, 3);
    fillCamo(x, hull, 301, NAVY, 0.6, -0.7, -0.3, 0.7, 0.3);
    x.fillStyle = '#4b5258'; x.fillRect(-0.5, -0.17, 1.1, 0.34); // ระวางบรรทุก
    x.fillStyle = '#7b8287'; rr(x, 0.6, -0.22, 0.14, 0.44, 0.03); x.fill(); // ทางลาดหน้า
    x.save(); x.translate(0.2, 0); x.scale(0.28, 0.28); x.drawImage(M.tankHull(col, pal), -1.7, -1.7, 3.4, 3.4); x.drawImage(M.tankTurret(col, pal), -2.6, -2.6, 5.2, 5.2); x.restore();
    x.save(); x.translate(-0.25, 0); x.scale(0.3, 0.3); x.drawImage(N.truck(col, pal), -1.4, -1.4, 2.8, 2.8); x.restore();
    x.fillStyle = '#9aa1a7'; rr(x, -0.72, -0.2, 0.2, 0.4, 0.03); x.fill();
  });

  // =================== สิ่งก่อสร้าง ===================
  const B = {};
  B.NAVYARD = (x, col) => { // อู่ต่อเรือ
    ground(x, 'concrete', 311);
    x.fillStyle = '#2f5d78'; rr(x, -0.85, -0.25, 1.5, 0.5, 0.05); x.fill(); // อู่แห้ง (น้ำ)
    x.save(); x.translate(-0.1, 0); x.scale(0.42, 0.42); x.drawImage(N.frigate(col), -2.6, -2.6, 5.2, 5.2); x.restore();
    for (const s of [-1, 1]) { x.fillStyle = '#e0a526'; x.fillRect(-0.7, s * 0.3 - 0.02, 1.3, 0.04); x.fillStyle = '#c8901c'; x.fillRect(0.1, s * 0.3 - 0.1, 0.06, 0.2); } // รางเครน
    gable(x, -0.8, 0.45, 0.6, 0.35, '#8a9097'); gable(x, -0.1, 0.45, 0.6, 0.35, '#8a9097');
    gable(x, -0.8, -0.8, 0.9, 0.3, '#a36a4a', false);
    flag(x, 0.75, -0.6, col);
  };
  B.AIRPORT = (x, col) => { // สนามบิน (อาคารผู้โดยสาร + ลานจอด)
    ground(x, 'concrete', 321);
    x.save(); x.rotate(0.12);
    x.fillStyle = '#4a4d50'; rr(x, -1.3, -0.62, 2.6, 0.3, 0.02); x.fill();
    x.fillStyle = '#f2f2f2'; for (let i = -1.1; i < 1.1; i += 0.2) x.fillRect(i, -0.48, 0.1, 0.02);
    x.fillStyle = '#616468'; rr(x, -0.7, -0.25, 1.4, 0.5, 0.05); x.fill(); // ลานจอด
    x.restore();
    shadowed(x, () => { x.fillStyle = '#777'; x.beginPath(); x.ellipse(0, 0.6, 0.65, 0.22, 0, 0, 7); x.fill(); }, 5, 2, 3);
    x.fillStyle = lin(x, 0, 0.4, 0, 0.8, [[0, '#e7ecef'], [1, '#9aa5ad']]); x.beginPath(); x.ellipse(0, 0.6, 0.65, 0.22, 0, 0, 7); x.fill(); // อาคารผู้โดยสาร
    x.fillStyle = '#6f97b5'; for (let i = -0.5; i <= 0.5; i += 0.1) x.fillRect(i, 0.45, 0.06, 0.04);
    x.save(); x.translate(-0.3, 0.02); x.rotate(Math.PI / 2 + 0.12); x.drawImage(N.transport('#eeeeee'), -0.45, -0.45, 0.9, 0.9); x.restore();
    tank3d(x, 0.8, 0.2, 0.08, 1);
  };
  B.RAILSTATION = (x, col) => { // สถานีรถไฟ
    ground(x, 'concrete', 331);
    for (const y of [-0.45, -0.15, 0.15]) { x.fillStyle = 'rgba(120,105,85,0.9)'; x.fillRect(-1, y - 0.06, 2, 0.12); x.strokeStyle = '#2c2c2c'; x.lineWidth = 0.02; x.beginPath(); x.moveTo(-1, y - 0.03); x.lineTo(1, y - 0.03); x.moveTo(-1, y + 0.03); x.lineTo(1, y + 0.03); x.stroke(); }
    x.fillStyle = '#c9c4b6'; x.fillRect(-0.7, -0.33, 1.4, 0.06); x.fillRect(-0.7, -0.03, 1.4, 0.06); // ชานชาลา
    x.fillStyle = '#7f8c8d'; x.fillRect(-0.7, -0.36, 1.4, 0.025);
    for (let k = 0; k < 4; k++) { x.fillStyle = k ? ['#566573', '#7e5109', '#1f618d'][k % 3] : '#b03a2e'; rr(x, -0.6 + k * 0.3, -0.21, 0.27, 0.12, 0.02); x.fill(); } // รถไฟจอด
    gable(x, -0.6, 0.35, 1.2, 0.4, '#8e3b2b');
    x.fillStyle = '#e8e2d0'; x.beginPath(); x.arc(0, 0.55, 0.06, 0, 7); x.fill(); // นาฬิกา
    flag(x, 0.8, 0.5, col);
  };
  B.FORT = (x, col, pal) => { // บังเกอร์ + สนามเพลาะ
    ground(x, 'dirt', 341);
    x.strokeStyle = '#5b4a35'; x.lineWidth = 0.09; x.beginPath(); // สนามเพลาะซิกแซก
    for (let i = 0; i <= 8; i++) { const a = -2.6 + i * 0.35, r = i % 2 ? 0.78 : 0.68; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke(); x.strokeStyle = '#3a2f22'; x.lineWidth = 0.04; x.stroke();
    const hex = () => { x.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; i ? x.lineTo(Math.cos(a) * 0.42, Math.sin(a) * 0.42) : x.moveTo(0.42, 0); } x.closePath(); };
    shadowed(x, () => { hex(); x.fillStyle = '#777'; x.fill(); }, 6, 3, 4);
    if (DEPTH()) extrude(x, hex, 0.12, '#8a877f');
    x.fillStyle = rad(x, 0, 0, 0.45, [[0, '#c3c0b6'], [1, '#7b786f']], -0.12, -0.12); hex(); x.fill();
    x.fillStyle = '#1b1b1b'; for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.52; x.save(); x.translate(Math.cos(a) * 0.34, Math.sin(a) * 0.34); x.rotate(a); x.fillRect(-0.02, -0.08, 0.04, 0.16); x.restore(); } // ช่องยิง
    x.fillStyle = '#6d7a52'; x.beginPath(); x.arc(0, 0, 0.12, 0, 7); x.fill();
    for (let a = 0; a < 10; a++) { const ang = -0.6 + a * 0.12, px = Math.cos(ang) * 0.6, py = Math.sin(ang) * 0.6; x.fillStyle = rad(x, px, py, 0.08, [[0, '#e5d6ab'], [1, '#9b8758']], px - 0.02, py - 0.02); x.beginPath(); x.ellipse(px, py, 0.08, 0.06, ang, 0, 7); x.fill(); }
    flag(x, -0.1, -0.1, col);
  };
  B.RADAR = (x, col, pal) => { // สถานีเรดาร์ระยะไกล
    ground(x, 'concrete', 351);
    shadowed(x, () => { x.fillStyle = '#ccc'; x.beginPath(); x.arc(-0.25, -0.1, 0.45, 0, 7); x.fill(); }, 8, 4, 6);
    x.fillStyle = rad(x, -0.25, -0.1, 0.45, [[0, '#ffffff'], [0.7, '#d9dde0'], [1, '#9ba3a9']], -0.38, -0.25); x.beginPath(); x.arc(-0.25, -0.1, 0.45, 0, 7); x.fill(); // โดมเรดาร์
    x.strokeStyle = 'rgba(0,0,0,0.1)'; x.lineWidth = 0.008; for (let r = 0.1; r < 0.45; r += 0.1) { x.beginPath(); x.arc(-0.25, -0.1, r, 0, 7); x.stroke(); }
    x.save(); x.translate(0.5, 0.45); x.scale(0.6, 0.6); x.drawImage(N.radarTruck(col, pal), -1.6, -1.6, 3.2, 3.2); x.restore();
    gable(x, 0.25, -0.75, 0.55, 0.3, '#8a9097');
  };
  B.NUKE = (x, col) => { // ฐานขีปนาวุธนิวเคลียร์ + ระบบต่อต้านขีปนาวุธ
    ground(x, 'concrete', 361);
    const oct = (r) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + Math.PI / 8; i ? x.lineTo(Math.cos(a) * r, Math.sin(a) * r) : x.moveTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); };
    shadowed(x, () => { oct(0.55); x.fillStyle = '#888'; x.fill(); }, 6, 3, 4);
    if (DEPTH()) extrude(x, () => oct(0.55), 0.08, '#8a8d90');
    x.fillStyle = rad(x, 0, 0, 0.55, [[0, '#cfd1d3'], [1, '#7c8084']], -0.15, -0.15); oct(0.55); x.fill();
    x.fillStyle = '#e8c11b'; x.beginPath(); x.arc(0, 0, 0.3, 0, 7); x.fill();
    x.fillStyle = '#111'; for (let a = 0; a < 3; a++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 0.27, a * 2.094 - 1.57 - 0.52, a * 2.094 - 1.57 + 0.52); x.closePath(); x.fill(); }
    x.fillStyle = '#e8c11b'; x.beginPath(); x.arc(0, 0, 0.07, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(0, 0, 0.045, 0, 7); x.fill();
    for (const [px, py] of [[0.72, 0.6], [-0.72, 0.6]]) { x.save(); x.translate(px, py); x.rotate(-0.6); x.fillStyle = '#4a5246'; rr(x, -0.15, -0.08, 0.3, 0.16, 0.02); x.fill(); x.fillStyle = '#eee'; for (const s of [-1, 1]) { rr(x, -0.13, s * 0.04 - 0.02, 0.3, 0.04, 0.02); x.fill(); } x.restore(); } // ABM
    flag(x, 0.7, -0.6, col);
  };
  B.BORDERPOST = (x, col) => { // ด่านชายแดน
    ground(x, 'dirt', 371);
    x.strokeStyle = '#7b7a72'; x.lineWidth = 0.14; x.beginPath(); x.moveTo(-1, 0.1); x.lineTo(1, 0.1); x.stroke(); // ถนนผ่านด่าน
    gable(x, -0.45, -0.55, 0.5, 0.32, '#8b8f86');
    x.fillStyle = '#ddd'; x.fillRect(0.15, -0.02, 0.04, 0.24);
    x.save(); x.translate(0.17, 0.02); x.rotate(0.05); for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#c0392b' : '#f2f2f2'; x.fillRect(i * 0.1, -0.015, 0.1, 0.03); } x.restore(); // ไม้กั้น
    for (let i = 0; i < 5; i++) { x.fillStyle = '#c1b28a'; x.beginPath(); x.ellipse(-0.6 + i * 0.12, 0.45, 0.07, 0.05, 0, 0, 7); x.fill(); }
    flag(x, 0.4, -0.45, col);
  };
  for (const k in B) N['b_' + k] = (col, pal) => make('nb' + k + col + pal, 2.1, (x) => B[k](x, col, pal));


  // ======== รุ่นแก้ใหม่ตามสัดส่วนของจริง (รอยต่อกลืนกัน ไม่ยื่นแข็ง) ========
  // รถถังหลัก: ตัวถัง 7.9 x 3.7 ม. (1.30 x 0.60 หน่วย), ลำกล้องยื่นพ้นหน้ารถ 1.9 ม. (0.31 หน่วย)
  const HL = 0.65, HW = 0.30;
  N.mbtHull = (col, pal) => make('r_mbth' + col + pal, 1.9, (x) => {
    const P = CAMO[pal];
    shadowed(x, () => { x.fillStyle = '#000'; rr(x, -HL, -HW, HL * 2, HW * 2, 0.07); x.fill(); });
    // สายพาน: เห็นช่วงหัว-ท้ายที่โผล่พ้นบังโคลน + เฟืองขับท้าย / ล้อปรับความตึงหน้า
    for (const s of [-1, 1]) {
      const y0 = s < 0 ? -HW : HW - 0.12;
      x.fillStyle = lin(x, 0, y0, 0, y0 + 0.12, [[0, '#3c3e41'], [0.5, '#202123'], [1, '#141516']]);
      rr(x, -HL, y0, HL * 2, 0.12, 0.055); x.fill();
      x.strokeStyle = 'rgba(150,150,150,0.4)'; x.lineWidth = 0.01;
      for (let i = -HL + 0.02; i < HL; i += 0.032) { x.beginPath(); x.moveTo(i, y0 + 0.01); x.lineTo(i, y0 + 0.11); x.stroke(); }
      for (const [ex, r] of [[-HL + 0.06, 0.05], [HL - 0.06, 0.045]]) { x.fillStyle = rad(x, ex, y0 + 0.06, r, [[0, '#7c8085'], [1, '#2c2e30']], ex - 0.015, y0 + 0.045); x.beginPath(); x.arc(ex, y0 + 0.06, r, 0, 7); x.fill(); }
    }
    // บังโคลนข้าง (ต่อเนื่องเป็นแผ่นเดียวโค้งเข้าหาตัวรถ)
    for (const s of [-1, 1]) {
      const y0 = s < 0 ? -HW - 0.005 : HW - 0.105;
      const sk = () => { x.beginPath(); x.moveTo(-0.42, y0); x.lineTo(0.52, y0); x.quadraticCurveTo(0.6, y0 + 0.055, 0.52, y0 + 0.11); x.lineTo(-0.42, y0 + 0.11); x.closePath(); };
      x.__depth = 0.025; fillCamo(x, sk, 301 + s, P, 0.5, -0.4, -0.3, 0.4, 0.3); x.__depth = undefined;
      for (let i = -0.3; i < 0.5; i += 0.12) panel(x, i, y0 + 0.01, i, y0 + 0.1);
    }
    // ตัวถังบน: หน้าลาดเป็นลิ่ม ท้ายตรง
    const hull = () => { x.beginPath(); x.moveTo(-HL + 0.01, -0.19); x.lineTo(0.47, -0.19); x.quadraticCurveTo(0.6, -0.17, HL, -0.09); x.lineTo(HL, 0.09); x.quadraticCurveTo(0.6, 0.17, 0.47, 0.19); x.lineTo(-HL + 0.01, 0.19); x.closePath(); };
    x.__depth = 0.045; fillCamo(x, hull, 311, P, 0.7, -0.5, -0.25, 0.5, 0.25); x.__depth = undefined;
    // ลาดหน้า (glacis) สว่างกว่า + ช่องคนขับ
    x.save(); hull(); x.clip(); x.fillStyle = lin(x, 0.45, 0, HL, 0, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.18)']]); x.fillRect(0.45, -0.2, 0.25, 0.4); x.restore();
    x.fillStyle = rad(x, 0.5, 0, 0.05, [[0, sh(P[0], 1.2)], [1, sh(P[0], 0.6)]], 0.49, -0.015); x.beginPath(); x.ellipse(0.5, 0, 0.045, 0.05, 0, 0, 7); x.fill();
    x.fillStyle = '#9fc6d8'; for (const yy of [-0.03, 0, 0.03]) x.fillRect(0.545, yy - 0.008, 0.01, 0.016);
    // ดาดฟ้าเครื่องยนต์ท้าย + ตะแกรงระบายความร้อน
    x.fillStyle = 'rgba(0,0,0,0.22)'; rr(x, -0.62, -0.15, 0.3, 0.3, 0.02); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 0.008; for (let i = -0.13; i <= 0.13; i += 0.026) { x.beginPath(); x.moveTo(-0.6, i); x.lineTo(-0.34, i); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,0.18)'; for (let i = -0.12; i <= 0.13; i += 0.026) { x.beginPath(); x.moveTo(-0.6, i); x.lineTo(-0.34, i); x.stroke(); }
    // เงาวงแหวนป้อม (ป้อมจะวางทับตรงนี้)
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(0.0, 0.01, 0.2, 0.18, 0, 0, 7); x.fill();
    x.fillStyle = '#fff3c0'; for (const s of [-1, 1]) { x.beginPath(); x.arc(HL - 0.03, s * 0.14, 0.012, 0, 7); x.fill(); }
  });
  N.mbtTurret = (col, pal) => make('r_mbtt' + col + pal, 2.4, (x) => {
    const P = CAMO[pal];
    const tur = () => { x.beginPath(); x.moveTo(0.33, -0.1); x.lineTo(0.34, 0.1); x.quadraticCurveTo(0.3, 0.2, 0.12, 0.25); x.lineTo(-0.3, 0.25); x.quadraticCurveTo(-0.46, 0.24, -0.47, 0.12); x.lineTo(-0.47, -0.12); x.quadraticCurveTo(-0.46, -0.24, -0.3, -0.25); x.lineTo(0.12, -0.25); x.quadraticCurveTo(0.3, -0.2, 0.33, -0.1); x.closePath(); };
    shadowed(x, () => { tur(); x.fillStyle = '#000'; x.fill(); rr(x, 0.3, -0.03, 0.67, 0.06, 0.03); x.fill(); }, 7, 4, 6);
    // ลำกล้อง: เรียวลง มีปลอกกันความร้อนเป็นท่อน + ท่อดูดควัน + ปลายลำกล้อง
    const bar = () => { x.beginPath(); x.moveTo(0.3, -0.032); x.lineTo(0.95, -0.022); x.lineTo(0.95, 0.022); x.lineTo(0.3, 0.032); x.closePath(); };
    x.fillStyle = lin(x, 0, -0.032, 0, 0.032, [[0, sh(P[0], 1.35)], [0.4, P[0]], [1, sh(P[0], 0.45)]]); bar(); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 0.006; for (const bx of [0.45, 0.58, 0.82]) { x.beginPath(); x.moveTo(bx, -0.03); x.lineTo(bx, 0.03); x.stroke(); }
    x.fillStyle = lin(x, 0, -0.04, 0, 0.04, [[0, sh(P[0], 1.3)], [1, sh(P[0], 0.5)]]); x.beginPath(); x.ellipse(0.66, 0, 0.07, 0.04, 0, 0, 7); x.fill();
    x.fillStyle = lin(x, 0, -0.028, 0, 0.028, [[0, '#555'], [1, '#1e1e1e']]); rr(x, 0.93, -0.028, 0.045, 0.056, 0.015); x.fill();
    // ป้อมปืน
    x.__depth = 0.06; fillCamo(x, tur, 321, P, 0.6, -0.35, -0.25, 0.3, 0.25); x.__depth = undefined;
    // เกราะหุ้มโคนปืน (mantlet) กลืนเข้ากับป้อม + เงาที่รอยต่อ
    x.fillStyle = rad(x, 0.3, 0, 0.09, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]); x.beginPath(); x.arc(0.3, 0, 0.09, 0, 7); x.fill();
    x.fillStyle = lin(x, 0, -0.065, 0, 0.065, [[0, sh(P[0], 1.25)], [0.5, sh(P[0], 0.9)], [1, sh(P[0], 0.5)]]);
    x.beginPath(); x.moveTo(0.22, -0.065); x.quadraticCurveTo(0.36, -0.065, 0.37, 0); x.quadraticCurveTo(0.36, 0.065, 0.22, 0.065); x.closePath(); x.fill();
    // กล้องเล็งพลยิง + ฝาผู้บังคับการ + ปืนกล + ตะกร้าท้าย
    x.fillStyle = lin(x, 0.15, -0.16, 0.25, -0.1, [[0, sh(P[0], 1.2)], [1, sh(P[0], 0.6)]]); rr(x, 0.14, -0.18, 0.1, 0.07, 0.015); x.fill();
    x.fillStyle = '#152a38'; x.fillRect(0.23, -0.17, 0.012, 0.05);
    const cup = (cx, cy, r) => { x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.arc(cx + 0.01, cy + 0.012, r, 0, 7); x.fill(); x.fillStyle = rad(x, cx, cy, r, [[0, sh(P[0], 1.4)], [1, sh(P[0], 0.6)]], cx - r * 0.4, cy - r * 0.4); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
    cup(-0.1, -0.12, 0.065); cup(-0.12, 0.13, 0.052);
    x.fillStyle = '#9ec7d8'; for (let a = 0; a < 7; a++) { x.beginPath(); x.arc(-0.1 + Math.cos(a * 0.9) * 0.05, -0.12 + Math.sin(a * 0.9) * 0.05, 0.007, 0, 7); x.fill(); }
    x.strokeStyle = '#1b1b1b'; x.lineWidth = 0.014; x.beginPath(); x.moveTo(-0.1, -0.12); x.quadraticCurveTo(0.0, -0.13, 0.08, -0.12); x.stroke();
    x.strokeStyle = 'rgba(25,25,20,0.75)'; x.lineWidth = 0.01; rr(x, -0.6, -0.2, 0.14, 0.4, 0.03); x.stroke(); for (let i = -0.15; i <= 0.15; i += 0.05) panel(x, -0.6, i, -0.47, i);
    x.fillStyle = '#3a3d33'; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(0.2 - i * 0.03, s * 0.225, 0.013, 0, 7); x.fill(); }
    flagPatch(x, -0.3, 0, 0.09, 0.065, col);
  });

  // ปืนใหญ่อัตตาจร: ตัวถัง 6.2 x 3.3 ม., รวมลำกล้อง 9.1 ม. ป้อมใหญ่อยู่ท้าย
  N.sphHull2 = (col, pal) => make('r_sphh' + col + pal, 1.8, (x) => {
    const P = CAMO[pal], L = 0.6, B = 0.3;
    shadowed(x, () => { x.fillStyle = '#000'; rr(x, -L, -B, L * 2, B * 2, 0.06); x.fill(); });
    for (const s of [-1, 1]) { const y0 = s < 0 ? -B : B - 0.11; x.fillStyle = lin(x, 0, y0, 0, y0 + 0.11, [[0, '#3c3e41'], [1, '#151617']]); rr(x, -L, y0, L * 2, 0.11, 0.05); x.fill(); x.strokeStyle = 'rgba(150,150,150,0.4)'; x.lineWidth = 0.01; for (let i = -L + 0.02; i < L; i += 0.032) { x.beginPath(); x.moveTo(i, y0 + 0.01); x.lineTo(i, y0 + 0.1); x.stroke(); } }
    const hull = () => { x.beginPath(); x.moveTo(-L, -0.2); x.lineTo(0.45, -0.2); x.quadraticCurveTo(0.58, -0.18, L, -0.08); x.lineTo(L, 0.08); x.quadraticCurveTo(0.58, 0.18, 0.45, 0.2); x.lineTo(-L, 0.2); x.closePath(); };
    x.__depth = 0.045; fillCamo(x, hull, 331, P, 0.7, -0.5, -0.25, 0.5, 0.25); x.__depth = undefined;
    x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 0.008; for (let i = 0.22; i <= 0.44; i += 0.03) { x.beginPath(); x.moveTo(i, -0.15); x.lineTo(i, 0.15); x.stroke(); }
    x.fillStyle = rad(x, 0.5, 0.1, 0.04, [[0, sh(P[0], 1.2)], [1, sh(P[0], 0.6)]]); x.beginPath(); x.arc(0.5, 0.1, 0.04, 0, 7); x.fill();
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(-0.2, 0.01, 0.24, 0.2, 0, 0, 7); x.fill();
    x.fillStyle = '#2a2b2c'; for (const s of [-1, 1]) rr(x, -L - 0.05, s * 0.12 - 0.03, 0.07, 0.06, 0.015), x.fill(); // แผ่นค้ำท้าย
    // แท่นรองลำกล้องตอนเดินทาง
    x.strokeStyle = '#3c3e3a'; x.lineWidth = 0.02; x.beginPath(); x.moveTo(0.5, -0.05); x.lineTo(0.56, 0); x.lineTo(0.5, 0.05); x.stroke();
  });
  N.sphTurret2 = (col, pal) => make('r_spht' + col + pal, 3.4, (x) => {
    const P = CAMO[pal];
    const tur = () => { x.beginPath(); x.moveTo(0.2, -0.2); x.quadraticCurveTo(0.26, -0.2, 0.26, -0.12); x.lineTo(0.26, 0.12); x.quadraticCurveTo(0.26, 0.2, 0.2, 0.22); x.lineTo(-0.32, 0.24); x.quadraticCurveTo(-0.38, 0.24, -0.38, 0.18); x.lineTo(-0.38, -0.18); x.quadraticCurveTo(-0.38, -0.24, -0.32, -0.24); x.closePath(); };
    shadowed(x, () => { tur(); x.fillStyle = '#000'; x.fill(); rr(x, 0.2, -0.03, 1.3, 0.06, 0.03); x.fill(); }, 7, 4, 6);
    const bar = () => { x.beginPath(); x.moveTo(0.24, -0.03); x.lineTo(1.42, -0.022); x.lineTo(1.42, 0.022); x.lineTo(0.24, 0.03); x.closePath(); };
    x.fillStyle = lin(x, 0, -0.03, 0, 0.03, [[0, sh(P[0], 1.35)], [0.4, P[0]], [1, sh(P[0], 0.45)]]); bar(); x.fill();
    x.fillStyle = lin(x, 0, -0.05, 0, 0.05, [[0, '#5a5c58'], [1, '#1f201e']]); rr(x, 1.36, -0.05, 0.1, 0.1, 0.02); x.fill(); // ปากลำกล้อง (muzzle brake)
    x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(1.39, -0.05, 0.015, 0.1); x.fillRect(1.42, -0.05, 0.015, 0.1);
    x.fillStyle = lin(x, 0, -0.04, 0, 0.04, [[0, sh(P[0], 1.25)], [1, sh(P[0], 0.5)]]); x.beginPath(); x.ellipse(0.75, 0, 0.06, 0.038, 0, 0, 7); x.fill();
    x.__depth = 0.08; fillCamo(x, tur, 341, P, 0.6, -0.35, -0.25, 0.25, 0.25); x.__depth = undefined;
    x.fillStyle = rad(x, 0.24, 0, 0.08, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]); x.beginPath(); x.arc(0.24, 0, 0.08, 0, 7); x.fill();
    x.fillStyle = lin(x, 0, -0.07, 0, 0.07, [[0, sh(P[0], 1.25)], [1, sh(P[0], 0.5)]]); x.beginPath(); x.moveTo(0.16, -0.07); x.quadraticCurveTo(0.31, -0.07, 0.32, 0); x.quadraticCurveTo(0.31, 0.07, 0.16, 0.07); x.closePath(); x.fill();
    panel(x, -0.1, -0.24, -0.1, 0.24);
    const cup = (cx, cy, r) => { x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.arc(cx + 0.01, cy + 0.012, r, 0, 7); x.fill(); x.fillStyle = rad(x, cx, cy, r, [[0, sh(P[0], 1.4)], [1, sh(P[0], 0.6)]], cx - r * 0.4, cy - r * 0.4); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
    cup(-0.2, -0.13, 0.06); cup(-0.22, 0.13, 0.05);
    x.strokeStyle = '#1b1b1b'; x.lineWidth = 0.014; x.beginPath(); x.moveTo(-0.2, -0.13); x.quadraticCurveTo(-0.1, -0.15, -0.02, -0.15); x.stroke();
    flagPatch(x, -0.3, 0.02, 0.09, 0.065, col);
  });

  // เครื่องบินขับไล่เครื่องยนต์เดียว: ยาว 15 ม. ปีก 9.8 ม. (ลู่ 40°) แพนหาง 5.6 ม.
  N.fighter = (col) => make('r_ftr' + col, 2.5, (x) => {
    const L = 1.0; // ครึ่งความยาว = 7.5 ม.
    const body = () => {
      x.beginPath();
      x.moveTo(L, 0);
      x.bezierCurveTo(0.9, -0.03, 0.7, -0.06, 0.5, -0.07);       // จมูก -> ห้องนักบิน
      x.bezierCurveTo(0.35, -0.08, 0.2, -0.11, 0.08, -0.16);      // ส่วนต่อโคนปีก (LERX) โค้งกลืน
      x.lineTo(-0.38, -0.65);                                    // ขอบหน้าปีก ลู่ 40°
      x.quadraticCurveTo(-0.44, -0.67, -0.47, -0.64);            // ปลายปีก
      x.lineTo(-0.42, -0.14);                                    // ขอบหลังปีก
      x.quadraticCurveTo(-0.5, -0.12, -0.62, -0.13);
      x.lineTo(-0.86, -0.37);                                    // แพนหางระดับ
      x.quadraticCurveTo(-0.92, -0.38, -0.95, -0.35);
      x.lineTo(-0.9, -0.08);
      x.quadraticCurveTo(-0.97, -0.06, -1.0, -0.045);
      x.lineTo(-1.0, 0.045);
      x.quadraticCurveTo(-0.97, 0.06, -0.9, 0.08);
      x.lineTo(-0.95, 0.35); x.quadraticCurveTo(-0.92, 0.38, -0.86, 0.37);
      x.lineTo(-0.62, 0.13); x.quadraticCurveTo(-0.5, 0.12, -0.42, 0.14);
      x.lineTo(-0.47, 0.64); x.quadraticCurveTo(-0.44, 0.67, -0.38, 0.65);
      x.lineTo(0.08, 0.16);
      x.bezierCurveTo(0.2, 0.11, 0.35, 0.08, 0.5, 0.07);
      x.bezierCurveTo(0.7, 0.06, 0.9, 0.03, L, 0);
      x.closePath();
    };
    x.save(); x.translate(0.2, 0.36); x.globalAlpha = 0.27; x.fillStyle = '#000'; body(); x.fill(); x.restore();
    // อาวุธใต้ปีก: มีเสาแขวน (pylon) เชื่อมกับปีก
    for (const s of [-1, 1]) {
      x.fillStyle = '#6d7379'; rr(x, -0.32, s * 0.36 - 0.012, 0.16, 0.024, 0.01); x.fill();
      x.fillStyle = lin(x, 0, s * 0.36 - 0.025, 0, s * 0.36 + 0.025, [[0, '#f2f2ee'], [1, '#9a9b96']]); rr(x, -0.42, s * 0.36 - 0.022, 0.34, 0.044, 0.022); x.fill();
      x.fillStyle = lin(x, 0, s * 0.64 - 0.012, 0, s * 0.64 + 0.012, [[0, '#ffffff'], [1, '#a2a3a0']]); rr(x, -0.52, s * 0.64 - 0.011, 0.3, 0.022, 0.011); x.fill();
    }
    x.__depth = 0.02; fillCamo(x, body, 351, AIR, 0.9, -0.6, -0.5, 0.6, 0.5); x.__depth = undefined;
    // สันหลังลำตัว (ทรงกระบอกไล่แสง) กลืนเข้ากับปีก
    x.fillStyle = lin(x, 0, -0.08, 0, 0.08, [[0, 'rgba(255,255,255,0.0)'], [0.35, 'rgba(255,255,255,0.28)'], [0.6, 'rgba(0,0,0,0.0)'], [1, 'rgba(0,0,0,0.25)']]);
    x.beginPath(); x.moveTo(0.5, -0.07); x.bezierCurveTo(0.1, -0.09, -0.6, -0.09, -0.98, -0.045); x.lineTo(-0.98, 0.045); x.bezierCurveTo(-0.6, 0.09, 0.1, 0.09, 0.5, 0.07); x.closePath(); x.fill();
    // รอยต่อแผงโลหะ + ปีกปรับ (flap)
    for (const s of [-1, 1]) { panel(x, -0.12, s * 0.2, -0.42, s * 0.2); panel(x, -0.4, s * 0.18, -0.45, s * 0.6); panel(x, -0.7, s * 0.14, -0.88, s * 0.33); }
    // หางดิ่ง (มองจากบนเห็นเป็นสันแคบ มีเงาตกบนลำตัว)
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.moveTo(-0.55, 0.01); x.lineTo(-0.95, 0.03); x.lineTo(-0.95, 0.06); x.closePath(); x.fill();
    x.fillStyle = lin(x, 0, -0.018, 0, 0.018, [[0, '#b0b7bd'], [1, '#5b6268']]); x.beginPath(); x.moveTo(-0.5, 0); x.quadraticCurveTo(-0.7, -0.018, -0.97, -0.012); x.lineTo(-0.97, 0.012); x.quadraticCurveTo(-0.7, 0.018, -0.5, 0); x.fill();
    // ท่อไอพ่น (หัวฉีดเป็นกลีบ)
    x.fillStyle = rad(x, -1.0, 0, 0.055, [[0, '#ffb070'], [0.4, '#4b4b4b'], [1, '#262626']]); x.beginPath(); x.ellipse(-1.0, 0, 0.03, 0.05, 0, 0, 7); x.fill();
    // จมูกเรดาร์ + ห้องนักบินทรงหยดน้ำ (สะท้อนแสง)
    x.fillStyle = lin(x, 0.8, 0, L, 0, [[0, '#6b737b'], [1, '#4b5258']]); x.beginPath(); x.moveTo(L, 0); x.bezierCurveTo(0.95, -0.02, 0.88, -0.04, 0.8, -0.05); x.lineTo(0.8, 0.05); x.bezierCurveTo(0.88, 0.04, 0.95, 0.02, L, 0); x.fill();
    x.fillStyle = lin(x, 0.72, -0.05, 0.38, 0.05, [[0, '#dff2ff'], [0.3, '#5d8fb2'], [0.75, '#16324a'], [1, '#0a1520']]); x.beginPath(); x.ellipse(0.56, 0, 0.17, 0.048, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 0.008; x.beginPath(); x.moveTo(0.68, -0.025); x.quadraticCurveTo(0.58, -0.04, 0.45, -0.03); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 0.008; x.beginPath(); x.moveTo(0.5, -0.045); x.lineTo(0.5, 0.045); x.stroke();
    // เครื่องหมายประเทศ
    for (const s of [-1, 1]) roundel(x, -0.3, s * 0.45, 0.055, col);
    x.fillStyle = col; x.fillRect(-0.92, -0.01, 0.12, 0.02);
  });

  IH.ModelsNew = N;
})();
