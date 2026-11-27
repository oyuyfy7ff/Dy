// ข้อมูลเกมทั้งหมด (data-driven) แก้ค่าตรงนี้เพื่อบาลานซ์หรือเพิ่มของใหม่ได้โดยไม่ต้องแก้โค้ดระบบ
// เวลา (time) นับเป็น "วัน" ในเกม, ราคา (cost) และผลผลิต (produce/upkeep) นับต่อวัน
(function () {
  'use strict';
  const IH = (window.IH = window.IH || {});

  IH.CONTENT = {
    resources: {
      money: { name: 'เงิน', icon: '💰' },
      food: { name: 'อาหาร', icon: '🌾' },
      metal: { name: 'โลหะ', icon: '⛏️' },
      oil: { name: 'น้ำมัน', icon: '🛢️' },
    },

    // ลำดับต้องตรงกับรหัสในแผนที่ (0 = น้ำ)
    terrains: [
      { id: 'water', name: 'ทะเล', color: [34, 84, 128], move: 99, def: 1 },
      { id: 'plains', name: 'ทุ่งราบ', color: [128, 170, 92], move: 1, def: 1 },
      { id: 'forest', name: 'ป่า', color: [78, 124, 68], move: 1.5, def: 1.3 },
      { id: 'hills', name: 'ภูเขา', color: [146, 130, 96], move: 2.2, def: 1.6 },
      { id: 'desert', name: 'ทะเลทราย', color: [214, 192, 140], move: 1.2, def: 0.9 },
    ],

    city: { money: 6, capitalMoney: 14, food: 2 },

    buildings: {
      FARM: { name: 'ฟาร์ม', desc: 'ผลิตอาหาร', cost: { money: 120 }, time: 4, hp: 80, produce: { food: 6 } },
      MINE: { name: 'เหมืองโลหะ', desc: 'สร้างบนแหล่งแร่ (จุดเพชรสีเทา)', cost: { money: 200 }, time: 6, hp: 100, produce: { metal: 4 }, deposit: 1 },
      OILWELL: { name: 'บ่อน้ำมัน', desc: 'สร้างบนแหล่งน้ำมัน (หยดสีดำ)', cost: { money: 250, metal: 10 }, time: 6, hp: 100, produce: { oil: 3 }, deposit: 2 },
      FACTORY: { name: 'โรงงาน', desc: 'เพิ่มรายได้', cost: { money: 400, metal: 20 }, time: 8, hp: 120, produce: { money: 12 } },
      BARRACKS: { name: 'ค่ายทหาร', desc: 'ฝึกทหารราบ', cost: { money: 250 }, time: 6, hp: 120, upkeep: { money: 2 } },
      ARMS: { name: 'โรงงานอาวุธ', desc: 'ผลิตรถถัง', cost: { money: 500, metal: 40 }, time: 10, hp: 150, upkeep: { money: 3 } },
      AIRBASE: { name: 'ฐานโดรน', desc: 'ผลิตและปล่อยโดรน', cost: { money: 600, metal: 30 }, time: 10, hp: 150, upkeep: { money: 3 } },
      SILO: { name: 'ฐานขีปนาวุธ', desc: 'ผลิตและยิงขีปนาวุธ', cost: { money: 900, metal: 60, oil: 20 }, time: 14, hp: 200, upkeep: { money: 4 } },
      AIRFIELD: { name: 'ฐานทัพอากาศ', desc: 'รันเวย์และโรงเก็บเครื่องบิน ผลิตเครื่องบินขับไล่โจมตี', cost: { money: 900, metal: 60, oil: 10 }, time: 12, hp: 220, upkeep: { money: 4 } },
      AA: {
        name: 'ต่อต้านอากาศยาน', desc: 'ยิงสกัดโดรนและขีปนาวุธในรัศมี 7 ช่อง', cost: { money: 350, metal: 20 }, time: 6, hp: 120, upkeep: { money: 2 },
        aa: { radius: 7, reload: 1.2, chance: { DRONE: 0.6, MISSILE: 0.3, JET: 0.22 } },
      },
    },

    units: {
      INFANTRY: { name: 'ทหารราบ', cost: { money: 100, food: 10 }, time: 3, from: 'BARRACKS', hp: 100, atk: 9, speed: 1.3, range: 1.4, upkeep: { money: 1, food: 1 } },
      ARTILLERY: { name: 'ปืนใหญ่อัตตาจร', cost: { money: 380, metal: 25, oil: 4 }, time: 7, from: 'ARMS', hp: 90, atk: 15, speed: 1.2, range: 3.6, upkeep: { money: 2, oil: 1 } },
      TANK: { name: 'รถถัง', cost: { money: 320, metal: 20, oil: 6 }, time: 6, from: 'ARMS', hp: 220, atk: 22, speed: 2.0, range: 1.7, upkeep: { money: 2, oil: 1 } },
    },

    weapons: {
      DRONE: { name: 'โดรนพลีชีพ', cost: { money: 120, metal: 4, oil: 2 }, time: 2, from: 'AIRBASE', speed: 5, range: 30, dmg: 80, radius: 1.3 },
      JET: { name: 'เครื่องบินขับไล่โจมตี', cost: { money: 700, metal: 40, oil: 15 }, time: 8, from: 'AIRFIELD', speed: 9, range: 45, dmg: 120, radius: 2.0, reusable: true },
      MISSILE: { name: 'ขีปนาวุธ', cost: { money: 450, metal: 15, oil: 8 }, time: 5, from: 'SILO', speed: 14, range: 80, dmg: 170, radius: 2.6 },
    },

    start: { money: 1500, food: 120, metal: 60, oil: 30 },

    // ตลาด: ขายทรัพยากรส่วนเกินเป็นเงิน (ราคาต่อหน่วย)
    market: { food: 2, metal: 4, oil: 6 },

    // ระดับความยาก: ปรับเฉพาะ AI
    // units = ตัวคูณขนาดกองทัพ, warDay = วันแรกที่ AI จะบุกผู้เล่นได้, warMul = ต้องแข็งกว่าผู้เล่นกี่เท่าจึงจะบุก, income = ตัวคูณรายได้เงิน
    difficulty: {
      easy: { name: 'ง่าย', units: 0.5, warDay: 120, warMul: 1.8, income: 0.75 },
      normal: { name: 'ปกติ', units: 0.85, warDay: 60, warMul: 1.3, income: 0.95 },
      hard: { name: 'ยาก', units: 1.25, warDay: 25, warMul: 0.9, income: 1.2 },
    },
  };
})();
