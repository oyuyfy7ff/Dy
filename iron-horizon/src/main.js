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
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ไม่มีที่เก็บข้อมูลก็ข้ามไป */ } },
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
      this.demo = !!opts.demo;
      document.body.classList.toggle('demo', this.demo);
      this.attach(g);
      this.speed = this.demo ? 3 : 1;
      if (this.demo) { this.renderer.cam.z = Math.max(this.renderer.minZoom() * 1.6, 0.7); this.renderer.clampCam(); return; }
      this.ui.toast('ยินดีต้อนรับผู้นำแห่ง ' + G.countries[G.player].name + ' ดาวสีเหลืองคือเมืองหลวงของเรา', 'good');
      if (!store.get(SEEN_HELP) && !opts.allAi) { store.set(SEEN_HELP, '1'); this.showHelp(); }
    },

    attach(g) {
      this.game = g;
      // จบเกมแล้วไม่ต้องให้ "เล่นต่อ" จากเซฟอัตโนมัติเก่า
      g.on('gameover', () => { if (!this.demo) store.del(AUTO_KEY); });
      this.renderer.setGame(g);
      this.ui.attach(g);
      const cap = g.G.countries[g.G.player].capital;
      this.renderer.centerOn(cap >= 0 ? cap : 0, Math.max(this.renderer.minZoom(), Math.min(1.2, Math.max(0.8, innerWidth / 1100))));
      this.acc = 0; this.lastAuto = g.G.day;
    },

    form: { diff: 'normal', size: '120x80', n: '6' },
    showStart() {
      if (!this.game || this.game.over) this.newGame({ seed: (Math.random() * 1e9) | 0, w: 120, h: 80, countries: 6, player: 0, allAi: true, demo: true });
      const seed = Math.random().toString(36).slice(2, 8);
      const auto = store.get(AUTO_KEY), man = store.get(SAVE_KEY);
      const f = this.form;
      const seg = (field, items) => `<div class="seg">${items.map(([v, l]) => `<button data-act="seg:${field}:${v}" class="${f[field] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      const I = IH.icon;
      this.ui.openModal(`<div class="logo"><div class="mark">${I('drone')}</div><h1>IRON HORIZON</h1><div class="tag2">สงครามโดรนบนแผนที่ยุทธศาสตร์</div></div>
        ${auto ? `<button class="primary big" data-act="continue">${I('play1')} เล่นต่อ · วันที่ ${saveInfo(auto)}</button>` : ''}
        <div class="field"><div class="lb">ระดับความยาก</div>${seg('diff', Object.entries(C.difficulty).map(([k, d]) => [k, d.name]))}</div>
        <div class="field"><div class="lb">ขนาดแผนที่</div>${seg('size', [['90x60', 'เล็ก'], ['120x80', 'กลาง'], ['160x100', 'ใหญ่']])}</div>
        <div class="field"><div class="lb">จำนวนประเทศ</div>${seg('n', ['3', '4', '5', '6', '7', '8'].map((n) => [n, n]))}</div>
        <details><summary>ตั้งค่าเพิ่มเติม</summary><div class="field"><div class="lb">รหัสแผนที่ (ใส่รหัสเดิมจะได้แผนที่เดิม)</div><input id="f-seed" value="${seed}"></div></details>
        <button class="${auto ? 'good' : 'primary'} big" data-act="start">${I('plus')} เริ่มเกมใหม่</button>
        <div class="row" style="margin-top:8px">${man ? `<button class="ghost" data-act="load">${I('load')} โหลด (วันที่ ${saveInfo(man)})</button>` : ''}<button class="ghost" data-act="help">${I('help')} วิธีเล่น</button>${this.game && !this.demo && !this.game.over ? `<button class="ghost" data-act="close">${I('close')} กลับเข้าเกม</button>` : ''}</div>`);
    },

    showHelp() {
      const I = IH.icon;
      const item = (ic, t, d) => `<div class="help-item"><span class="n">${I(ic)}</span><div><b>${t}</b><span>${d}</span></div></div>`;
      this.ui.openModal(`<h2>วิธีเล่น</h2><div class="help-list">
        ${item('star', 'เป้าหมาย', 'ยึดเมืองหลวง (ดาว) ของทุกประเทศ ยึดได้ประเทศนั้นยอมแพ้ทั้งประเทศ ถ้าเมืองหลวงเราถูกยึดคือแพ้')}
        ${item('build', 'สร้างเศรษฐกิจ', 'ฟาร์มให้อาหาร เหมืองบนจุดเพชรสีเทาให้โลหะ บ่อน้ำมันบนหยดสีดำ โรงงานให้เงิน ดูรายรับต่อวันที่แถบบน')}
        ${item('army', 'สร้างกองทัพ', 'ทหารราบฝึกที่ค่ายทหาร รถถังที่โรงงานอาวุธ ทหารกินอาหารและใช้เงินทุกวัน ถ้าขาดจะอ่อนแรง')}
        ${item('select', 'สั่งการ', 'แตะหน่วยของเรา (หรือ "เลือกทั้งหมด") แล้วแตะจุดหมาย คอมพิวเตอร์คลิกขวาสั่งเดิน')}
        ${item('swords', 'ทำสงคราม', 'ประกาศสงครามในแท็บการทูต เดินทัพเข้าไปยึดดินแดน พื้นที่ที่ถูกล้อมตัดขาดจากเมืองหลวงจะแตกเอง')}
        ${item('strike', 'โจมตีทางอากาศ', 'ฐานโดรน/ฐานขีปนาวุธยิงใส่ศัตรูได้ ระบบต่อต้านอากาศยานช่วยสกัดการโจมตี')}
        ${item('diplo', 'ควบคุมแผนที่', 'ลากเพื่อเลื่อน ถ่างนิ้วหรือล้อเมาส์เพื่อซูม ปุ่มด้านขวาบนใช้หยุด/เร่งเวลา (สั่งงานได้ตอนหยุด)')}
        </div><button class="primary big" data-act="close">เข้าใจแล้ว</button>`);
    },

    startFromForm() {
      const el = document.getElementById('f-seed');
      const s = (el && el.value.trim()) || Math.random().toString(36).slice(2, 8);
      const [w, h] = this.form.size.split('x').map(Number);
      this.ui.closeModal();
      this.newGame({ seed: IH.hashString(s), w, h, countries: +this.form.n, player: 0, difficulty: this.form.diff });
    },

    hasSave() { return !!store.get(SAVE_KEY); },
    save() {
      if (!this.game) return;
      if (store.set(SAVE_KEY, IH.serialize(this.game.G))) this.ui.toast('บันทึกเกมแล้ว (วันที่ ' + this.game.G.day + ')', 'good');
      else this.ui.toast('บันทึกไม่สำเร็จ (พื้นที่เก็บข้อมูลของเบราว์เซอร์ไม่พร้อม)', 'bad');
    },
    autosave() {
      const g = this.game;
      if (!g || g.over || this.demo || g.G.countries[g.G.player].ai) return;
      store.set(AUTO_KEY, IH.serialize(g.G));
      this.lastAuto = g.G.day;
    },
    loadKey(key) {
      try {
        const s = store.get(key);
        if (!s) return this.ui.toast('ยังไม่มีเกมที่บันทึกไว้', 'bad');
        this.ui.closeModal();
        this.demo = false; document.body.classList.remove('demo');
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
      if (this.demo && g) { this.renderer.pan(Math.cos(now / 9000) * dt * 16, Math.sin(now / 7000) * dt * 9); if (g.over) this.showStart(); }
      if (g && this.speed > 0 && !g.over && (this.demo || !this.ui.blocking)) {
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
