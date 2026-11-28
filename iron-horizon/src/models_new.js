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

  IH.ModelsNew = N;
})();
