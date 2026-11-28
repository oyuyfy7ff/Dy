#!/usr/bin/env python3
"""สร้างหน้าตรวจโมเดลของต้นแบบ (review/ProtoModelReview.html) จาก proto/Skirmish.html
ใช้ฟังก์ชันวาดชุดเดียวกับในเกม ภาพที่เห็นจึงตรงกับของจริงในต้นแบบ
วิธีใช้: python3 tools/build_proto_review.py
"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'proto', 'skirmish.src.html'), encoding='utf-8').read()

STYLE = """
<style>
  html, body { height: auto !important; overflow: auto !important; touch-action: auto !important; user-select: text !important; }
  #c, #top, #squads, #hint, #bot, #dbg, #help, #end { display: none !important; }
  .rv { max-width: 1240px; margin: 0 auto; padding: 14px 16px 40px; }
  .rv h1 { font-size: 19px; margin: 0 0 4px; }
  .rv .note { color: #8ea2b7; font-size: 13px; line-height: 1.5; }
  .rv h2 { font-size: 16px; color: #ffb547; margin: 22px 0 10px; }
  .rv .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; }
  .rv .card { background: #16202c; border: 1px solid rgba(148,178,210,.18); border-radius: 12px; overflow: hidden; }
  .rv .card canvas { display: block; width: 100%; height: auto; }
  .rv .card div { padding: 6px 9px 9px; font-size: 13px; line-height: 1.4; }
  .rv .card b { color: #ffb547; margin-right: 4px; }
  .rv .card small { color: #8ea2b7; display: block; }
</style>
"""

BODY = """
<div class="rv">
  <h1>ตรวจโมเดล: ต้นแบบสนามรบ (ยังไม่ใช่ของจริง รอคำว่า "ผ่าน")</h1>
  <div class="note">ทุกชิ้นวาดด้วยโค้ดชุดเดียวกับในต้นแบบ แสงมาจากมุมซ้ายบน ขนาดอิงของจริง (1 ช่อง = 2 เมตร) ·
  อยากแก้ชิ้นไหน บอกหมายเลขได้เลย เช่น "3 ตัวเล็กไป", "14 ป้อมปืนแบนไป"</div>
  <div id="sections"></div>
</div>
"""

GALLERY = r"""
<script>
(function () {
  'use strict';
  const A = SK.art, N = SK.N;
  // พื้นสมมติให้ชิ้นที่ต้องอ่านค่าจากแผนที่ (สนามเพลาะ)
  SK.G = { trench: new Array(N * N).fill(0), seed: 1 };
  const S = [
    ['ทหารฝ่ายเรา (สีฟ้าที่ปลอกแขน)', []], ['ทหารฝ่ายศัตรู (สีแดงที่ปลอกแขน)', []], ['ยานเกราะ', []], ['อาคาร', []], ['ที่กำบังและฉาก', []], ['พื้นและจุดยึด', []],
  ];
  let no = 0;
  const add = (sec, name, note, zoom, fn, h, ctr) => S[sec][1].push({ no: ++no, name, note, zoom, fn, h: h || 170, ctr: ctr || [5, 5] });
  const man = (side, role, stance, extra) => Object.assign({ id: 3, side, role, stance, st: 'ok', fa: -0.15, sup: 0, moving: false, vt: 0 }, extra || {});
  for (const side of [0, 1]) {
    add(side, 'ไรเฟิล ยืน', 'สูง 1.8 ม.', 3.2, () => A.drawSoldier(man(side, 'rifle', 'stand'), 5, 5, 0, false));
    add(side, 'ไรเฟิล ย่อตัว', 'ตอนหลบหลังที่กำบังเตี้ย', 3.2, () => A.drawSoldier(man(side, 'rifle', 'crouch'), 5, 5, 0, false));
    add(side, 'ไรเฟิล นอนราบ', 'ตอนถูกกดดัน/ไม่มีที่กำบัง', 3.2, () => A.drawSoldier(man(side, 'rifle', 'prone'), 5, 5, 0, false));
    add(side, 'พลปืนกล', 'ลำกล้องหนากว่า', 3.2, () => A.drawSoldier(man(side, 'mg', 'stand'), 5, 5, 0, false));
    add(side, 'พลต่อสู้รถถัง', 'แบกเครื่องยิงจรวดบนหลัง', 3.2, () => A.drawSoldier(man(side, 'at', 'stand'), 5, 5, 0, false));
    add(side, 'บาดเจ็บรอคนช่วย', 'กากบาทแดงกะพริบ', 3.2, () => A.drawSoldier(man(side, 'rifle', 'prone', { st: 'down' }), 5, 5, 0.1, false));
    add(side, 'ถูกกดดัน + ถูกเลือก', 'เครื่องหมาย ! และวงสีส้ม', 3.2, () => A.drawSoldier(man(side, 'rifle', 'prone', { sup: 1 }), 5, 5, 0, true));
  }
  add(2, 'รถถังหลัก ฝ่ายเรา', 'ตัวถัง 7.9×3.7 ม. ลำกล้องยื่น ~1.9 ม.', 0.85, () => A.drawTank(5, 5, Math.PI * 0.15, Math.PI * 0.05, 0, false), 190, [5, 4.6]);
  add(2, 'รถถังหลัก ฝ่ายศัตรู', 'สีทราย', 0.85, () => A.drawTank(5, 5, Math.PI * 0.15, -Math.PI * 0.3, 1, false), 190, [5, 4.6]);
  add(2, 'ซากรถถัง', 'ใช้เป็นที่กำบังได้', 0.85, () => A.drawTank(5, 5, Math.PI * 0.6, Math.PI, 0, true), 190, [5, 4.6]);
  const hs = [[3, 2, 0], [2, 2, 1], [2, 3, 2], [3, 2, 3]];
  hs.forEach(([w, d, col], k) => add(3, 'บ้าน แบบ ' + (k + 1), w * 2 + '×' + d * 2 + ' ม.', 0.8, () => A.drawHouse({ x: 4, y: 4, w, d, hp: 420, max: 420, col }), 190, [4 + w / 2 - 0.6, 4 + d / 2 - 0.6]));
  add(3, 'บ้านเสียหาย', 'ผนังเป็นรู ก่อนถล่มเป็นซาก', 0.8, () => A.drawHouse({ x: 4, y: 4, w: 3, d: 2, hp: 100, max: 420, col: 0 }), 190, [4.9, 4.4]);
  add(4, 'แนวกระสอบทราย', 'ปีนข้ามได้ กำบังดี', 1.7, () => { A.drawBag(4, 5, 0); A.drawBag(5, 5, 0); }, 0, [5, 5.5]);
  add(4, 'กำแพงหิน', 'สูงระดับอก กำบังดีมาก', 1.7, () => { A.drawWall(4, 5, 0, 90); A.drawWall(5, 5, 0, 90); }, 0, [5, 5.5]);
  add(4, 'กำแพงหินเสียหาย', 'เตี้ยลงเมื่อโดนระเบิด', 1.7, () => { A.drawWall(4, 5, 0, 30); A.drawWall(5, 5, 0, 30); }, 0, [5, 5.5]);
  add(4, 'ต้นไม้', 'บังสายตาบางส่วน', 2, () => A.drawTree(4, 4, 0), 0, [4.3, 4.3]);
  add(4, 'ก้อนหิน', 'ปีนข้ามได้', 2.4, () => A.drawRock(4, 4), 0, [4.5, 4.5]);
  add(4, 'ซากตึก/เศษอิฐ', 'เดินช้าลง กำบังพอใช้', 2, () => { A.drawRubble(4, 4); A.drawRubble(5, 4); }, 0, [5, 4.5]);
  add(5, 'หลุมระเบิด', 'พื้นที่โดนระเบิด กำบังได้นิดหน่อย', 2.2, (c) => { A.setGround(c); A.stamp({ k: 'c', x: 5, y: 5, r: 0.55 }); });
  add(5, 'สนามเพลาะ', 'ขุดเป็นแนวต่อกันได้ กำบังทุกทิศ', 1.5, (c) => {
    A.setGround(c); for (const x of [4, 5, 6]) SK.G.trench[5 * N + x] = 1;
    for (const x of [4, 5, 6]) A.stamp({ k: 't', i: 5 * N + x }); for (const x of [4, 5, 6]) SK.G.trench[5 * N + x] = 0;
  }, 0, [5.5, 5.5]);
  add(5, 'ธงจุดยึด (ว่าง / เรา / ศัตรู)', 'วงรอบธง = พื้นที่ยึด', 1.15, () => { A.drawFlag({ x: 4, y: 6, n: 'A', own: -1 }, 0); A.drawFlag({ x: 5, y: 5, n: 'B', own: 0 }, 0); A.drawFlag({ x: 6, y: 4, n: 'C', own: 1 }, 0); });

  function grass(c) { // พื้นหญ้าใต้ชิ้นงาน
    c.save(); A.tileSpace(c);
    const g = c.createRadialGradient(5, 5, 0, 5, 5, 4.5); g.addColorStop(0, '#7f9b50'); g.addColorStop(0.8, '#6b8a42'); g.addColorStop(1, 'rgba(107,138,66,0)');
    c.fillStyle = g; c.beginPath(); c.arc(5, 5, 4.5, 0, 7); c.fill(); c.restore();
  }
  const root = document.getElementById('sections');
  for (const [title, items] of S) {
    const h = document.createElement('h2'); h.textContent = title; root.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'grid'; root.appendChild(grid);
    for (const it of items) {
      const card = document.createElement('div'); card.className = 'card';
      const cv = document.createElement('canvas'), W = 200, H = it.h, D = 2; cv.width = W * D; cv.height = H * D;
      const c = cv.getContext('2d');
      const p = A.P(it.ctr[0], it.ctr[1]), k = it.zoom * D, ox = W * D / 2 - p[0] * k, oy = H * D * 0.66 - p[1] * k;
      c.fillStyle = '#16202c'; c.fillRect(0, 0, cv.width, cv.height);
      // ทุก setTransform ในฟังก์ชันวาดจะถูกซ้อนด้วยการย่อ/เลื่อนของการ์ด
      const orig = c.setTransform.bind(c);
      c.setTransform = (a, b, cc, d, e, f) => { orig(a * k, b * k, cc * k, d * k, e * k + ox, f * k + oy); };
      grass(c);
      c.setTransform(1, 0, 0, 1, 0, 0);
      A.setCtx(c);
      it.fn(c);
      c.setTransform = orig;
      card.appendChild(cv);
      const d = document.createElement('div'); d.innerHTML = `<b>${it.no}</b>${it.name}<small>${it.note}</small>`; card.appendChild(d);
      grid.appendChild(card);
    }
  }
})();
</script>
"""

out = src.replace('</head>', STYLE + '</head>', 1)
out = out.replace('<script>\n(function () {', '<script>window.GALLERY = true;</script>\n<script>\n(function () {', 1)
out = out.replace('</body>', BODY + GALLERY + '</body>', 1)
out = out.replace('<title>Iron Horizon — ต้นแบบสนามรบ</title>', '<title>Proto Model Review</title>', 1)
assert 'window.GALLERY = true' in out
dst = os.path.join(ROOT, 'review', 'ProtoModelReview.html')
open(dst, 'w', encoding='utf-8').write(out)
print('สร้างแล้ว:', dst, f'({len(out.encode()) // 1024} KB)')
