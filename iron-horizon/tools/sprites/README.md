# เรนเดอร์สไปรต์จากโมเดล 3 มิติ

ทุกภาพในหน้า `review/ClassicArtReview.html` สร้างจากโมเดล 3 มิติในโฟลเดอร์นี้ แล้วเรนเดอร์ล่วงหน้าเป็นภาพ PNG
(ตัวเกมยังเป็น Canvas 2D ไฟล์เดียว เล่นออฟไลน์ได้) ขนาดและโครงสร้างทุกชิ้นอิง `docs/realism.md`

| ไฟล์ | หน้าที่ |
|---|---|
| `render.html` | ฉาก three.js: กล้อง iso 2:1 (มุมก้ม 30°), แสงจากซ้ายบน, เงาตกพื้นโปร่งใส |
| `go.js` | ตัวรัน Playwright + WebGL (swiftshader): `node go.js ./genXXX.js` → เขียน JSON ตาม `out` ของงาน |
| `rig.js`, `poses.js` | ทหาร (Quaternius SWAT, CC0): เปลี่ยนสีชุด, IK แขน/ขา, ใส่อาวุธ, ท่าต่างๆ |
| `tanks.js` | รถถังแบบ M1 (ฝ่ายเรา) และ T-72B3 (ศัตรู) |
| `house3d.js` | บ้านผนังช่อง 25 ซม. พังตรงจุดที่โดน (`hits`) + ผนังถล่ม + ชายคาร่วง |
| `fort.js` | สนามเพลาะ (พื้นล่องหนบังส่วนใต้ดิน), กระสอบทราย, หลุมระเบิด, กำแพงหินแห้ง |
| `nature.js` | ต้นไม้/พุ่ม/หิน (Quaternius Stylized Nature MegaKit, CC0) + ทำให้พังตรงจุด |
| `genHouseKit.js` | บ้านแยกเป็นชิ้น (โหมด kit ของ house3d.js: ทุกเมชติดป้าย TAG) เรนเดอร์ทีละชิ้นโดยชิ้นอื่นยังทอดเงา → `housekit.json` (คัดลอกไป `assets/sprites/`) ใช้กับ `src/house_damage.js` |
| `gen.js`, `genTanks.js`, `genHouse.js`, `genFort.js`, `genNature.js` | สร้างชุดสไปรต์ → `sprites.json`, `tanks.json`, `houses.json`, `fort.json`, `nature.json` |

## วิธีใช้
1. ในโฟลเดอร์ทำงานชั่วคราว: `npm i three@0.160.0`
2. คัดลอกไฟล์ในโฟลเดอร์นี้ + `../../assets/models/soldier-swat.glb` และ `../../assets/models/nature/` (เป็น `./nature/`)
3. สร้าง `weapons.js`: ตัดโค้ดตั้งแต่ `function prism(` ถึงก่อน `function xform(` และ `const box = (x0` ถึงก่อน `// วางอาวุธในโลก` จาก `review/ClassicArtReview.html` แล้วต่อท้ายด้วย `export { WEAPONS };`
4. `python3 -m http.server 8765` (เปิดค้างไว้) แล้ว `node go.js ./genTanks.js` ฯลฯ
5. ฝัง JSON เข้าหน้าตรวจ (ตัวแปร `window.SPRITES`, `TANK_SPR`, `HOUSE_SPR`, `FORT_SPR`, `NATURE_SPR`)

หน่วยภาพ (scale 1): แนวราบ 1 ม. = (16, 8) px, แนวตั้ง 1 ม. = 19.6 px; ทิศในเกม (มุมโลก a) → หมุน three `ry = π/2 − a`
