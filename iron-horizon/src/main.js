// จุดเริ่มเกม: หน้าตั้งค่า, ลูปเวลา (fixed step), บันทึก/โหลด, บันทึกอัตโนมัติ
(function () {
  'use strict';
  const IH = window.IH, C = IH.CONTENT;
  const SAVE_KEY = 'ironhorizon.save.v1';
  const AUTO_KEY = 'ironhorizon.autosave.v1';
  const SEEN_HELP = 'ironhorizon.help.seen';
  const params = new URLSearchParams(location.search);

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  };
  const saveInfo = (s) => { try { const m = /"day":(\d+)/.exec(s.slice(-4000)) || /"day":(\d+)/.exec(s); return m ? +m[1] : '?'; } catch (e) { return '?'; } };

  const app = (IH.app = {
    game: null, renderer: null, ui: null, speed: 1, acc: 0, last: performance.now(), lastAuto: -1,

    init() {
      this.renderer = new IH.Renderer(document.getElementById('map'));
      this.ui = new IH.UI(this);
      if (params.has('ai') || params.has('seed')) {
        this.newGame({
          seed: params.has('seed') ? IH.hashString(params.get('seed')) : (Math.random() * 1e9) | 0,
          w: 120, h: 80, countries: +(params.get('n') || 6), player: 0, allAi: params.has('ai'), difficulty: params.get('d') || 'normal',
        });
      } else this.showStart();
      // พับแอป/สลับแท็บ = บันทึกอัตโนมัติ
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.autosave(); });
      addEventListener('pagehide', () => this.autosave());
      requestAnimationFrame((t) => this.loop(t));
    },

    newGame(opts) {
      const G = IH.generateWorld(opts);
      const g = new IH.Game(G);
      g.setupStart();
      this.attach(g);
      this.speed = 1;
      this.ui.toast('ยินดีต้อนรับผู้นำแห่ง ' + G.countries[G.player].name + ' ⭐ คือเมืองหลวงของเรา', 'good');
      if (!store.get(SEEN_HELP) && !opts.allAi) { store.set(SEEN_HELP, '1'); this.showHelp(); }
    },

    attach(g) {
      this.game = g;
      this.renderer.setGame(g);
      this.ui.attach(g);
      const cap = g.G.countries[g.G.player].capital;
      this.renderer.centerOn(cap >= 0 ? cap : 0, Math.max(this.renderer.minZoom(), Math.min(1.6, Math.max(0.8, innerWidth / 800))));
      this.acc = 0; this.lastAuto = g.G.day;
    },

    showStart() {
      const seed = Math.random().toString(36).slice(2, 8);
      const auto = store.get(AUTO_KEY), man = store.get(SAVE_KEY);
      const opt = (v, l, sel) => `<option value="${v}" ${sel ? 'selected' : ''}>${l}</option>`;
      this.ui.openModal(`<h1>IRON HORIZON</h1><div class="hint">สงครามโดรนและแผนที่ยุทธศาสตร์ · เล่นออฟไลน์กับ AI</div>
        ${auto || man ? `<div class="row" style="margin-top:14px">${auto ? `<button class="good" data-act="continue">▶ เล่นต่อ (วันที่ ${saveInfo(auto)})</button>` : ''}${man ? `<button data-act="load">📂 โหลดที่บันทึกไว้ (วันที่ ${saveInfo(man)})</button>` : ''}</div>` : ''}
        <label>ระดับความยาก</label><select id="f-diff">${Object.entries(C.difficulty).map(([k, d]) => opt(k, d.name, k === 'normal')).join('')}</select>
        <label>ขนาดแผนที่</label><select id="f-size">${opt('90x60', 'เล็ก (เกมสั้น)')}${opt('120x80', 'กลาง', 1)}${opt('160x100', 'ใหญ่')}</select>
        <label>จำนวนประเทศ</label><select id="f-n">${[3, 4, 5, 6, 7, 8].map((n) => opt(n, n + ' ประเทศ', n === 6)).join('')}</select>
        <label>รหัสแผนที่ (ใส่รหัสเดิมจะได้แผนที่เดิม)</label><input id="f-seed" value="${seed}">
        <div class="row" style="margin-top:16px"><button class="good" data-act="start">🆕 เริ่มเกมใหม่</button><button data-act="help">❓ วิธีเล่น</button>${this.game && !this.game.over ? '<button data-act="close">กลับเข้าเกม</button>' : ''}</div>`);
    },

    showHelp() {
      this.ui.openModal(`<h2>วิธีเล่น</h2><div class="help">
        <p><b>เป้าหมาย:</b> ยึดเมืองหลวง (⭐) ของทุกประเทศ ยึดเมืองหลวงได้ประเทศนั้นยอมแพ้ทั้งประเทศ ถ้าเมืองหลวงเราถูกยึดคือแพ้</p>
        <p><b>1. เศรษฐกิจ</b> 🏗️ สร้างฟาร์ม (อาหาร) เหมืองบนจุดเพชรสีเทา (โลหะ) บ่อน้ำมันบนหยดสีดำ และโรงงาน (เงิน) ดูรายรับต่อวันได้ที่แถบบน</p>
        <p><b>2. กองทัพ</b> 🪖 ฝึกทหารราบที่ค่ายทหาร รถถังที่โรงงานอาวุธ ทหารต้องกินอาหารและใช้เงินทุกวัน ถ้าขาด ทหารจะอ่อนแรง</p>
        <p><b>3. สั่งการ</b> แตะหน่วยของเราเพื่อเลือก (หรือกด "เลือกทั้งหมด") แล้วแตะจุดหมายบนแผนที่ คอมพิวเตอร์ใช้คลิกขวาสั่งเดิน</p>
        <p><b>4. สงคราม</b> 🤝 ประกาศสงครามในแท็บการทูต แล้วเดินทัพเข้าไปยึดดินแดน พื้นที่ที่ถูกล้อมจนตัดขาดจากเมืองหลวงจะแตกเอง</p>
        <p><b>5. โจมตีทางอากาศ</b> 🚀 สร้างฐานโดรน/ฐานขีปนาวุธ ผลิตอาวุธ แล้วแตะเป้าหมายในดินแดนศัตรู สร้างระบบต่อต้านอากาศยานไว้ป้องกันการโจมตีจากศัตรู</p>
        <p><b>ควบคุมแผนที่:</b> ลากเพื่อเลื่อน, ถ่างสองนิ้วหรือหมุนล้อเมาส์เพื่อซูม, ▶▶ เร่งเวลา, ⏸ หยุดเวลา (ยังสั่งงานได้ตอนหยุด)</p>
        <p class="hint">เกมบันทึกอัตโนมัติทุก 20 วันและตอนพับแอป ไม่ต้องใช้อินเทอร์เน็ต</p></div>
        <div class="row"><button class="good" data-act="close">เข้าใจแล้ว เริ่มเล่น</button></div>`);
    },

    startFromForm() {
      const s = document.getElementById('f-seed').value.trim() || 'world';
      const [w, h] = document.getElementById('f-size').value.split('x').map(Number);
      const n = +document.getElementById('f-n').value;
      const difficulty = document.getElementById('f-diff').value;
      this.ui.closeModal();
      this.newGame({ seed: IH.hashString(s), w, h, countries: n, player: 0, difficulty });
    },

    hasSave() { return !!store.get(SAVE_KEY); },
    save() {
      if (!this.game) return;
      if (store.set(SAVE_KEY, IH.serialize(this.game.G))) this.ui.toast('บันทึกเกมแล้ว (วันที่ ' + this.game.G.day + ')', 'good');
      else this.ui.toast('บันทึกไม่สำเร็จ (พื้นที่เก็บข้อมูลของเบราว์เซอร์ไม่พร้อม)', 'bad');
    },
    autosave() {
      const g = this.game;
      if (!g || g.over || g.G.countries[g.G.player].ai) return;
      store.set(AUTO_KEY, IH.serialize(g.G));
      this.lastAuto = g.G.day;
    },
    loadKey(key) {
      try {
        const s = store.get(key);
        if (!s) return this.ui.toast('ยังไม่มีเกมที่บันทึกไว้', 'bad');
        this.ui.closeModal();
        this.attach(new IH.Game(IH.deserialize(s)));
        this.speed = 1;
        this.ui.toast('โหลดเกมแล้ว (วันที่ ' + this.game.G.day + ')', 'good');
      } catch (e) { this.ui.toast('โหลดไม่สำเร็จ: ' + e.message, 'bad'); }
    },
    load() { this.loadKey(SAVE_KEY); },
    continueGame() { this.loadKey(AUTO_KEY); },

    loop(now) {
      const dt = Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      const g = this.game;
      if (g && this.speed > 0 && !g.over && !this.ui.blocking) {
        this.acc += dt * this.speed;
        let n = 0;
        while (this.acc >= IH.STEP && n < 40) { g.step(); this.acc -= IH.STEP; n++; }
        if (n >= 40) this.acc = 0;
        if (g.G.day - this.lastAuto >= 20) this.autosave();
      }
      this.renderer.draw(now);
      requestAnimationFrame((t) => this.loop(t));
    },
  });

  addEventListener('DOMContentLoaded', () => app.init());
})();
