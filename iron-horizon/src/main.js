// จุดเริ่มเกม: หน้าตั้งค่า, ลูปเวลา (fixed step), บันทึก/โหลด
(function () {
  'use strict';
  const IH = window.IH;
  const SAVE_KEY = 'ironhorizon.save.v1';
  const params = new URLSearchParams(location.search);

  const app = (IH.app = {
    game: null, renderer: null, ui: null, speed: 1, acc: 0, last: performance.now(),

    init() {
      this.renderer = new IH.Renderer(document.getElementById('map'));
      this.ui = new IH.UI(this);
      if (params.has('ai') || params.has('seed')) {
        this.newGame({
          seed: params.has('seed') ? IH.hashString(params.get('seed')) : (Math.random() * 1e9) | 0,
          w: 120, h: 80, countries: +(params.get('n') || 6), player: 0, allAi: params.has('ai'),
        });
      } else this.showStart();
      requestAnimationFrame((t) => this.loop(t));
    },

    newGame(opts) {
      const G = IH.generateWorld(opts);
      const g = new IH.Game(G);
      g.setupStart();
      this.attach(g);
      this.ui.toast('ยินดีต้อนรับผู้นำแห่ง ' + G.countries[G.player].name + ' ⭐ คือเมืองหลวงของเรา', 'good');
    },

    attach(g) {
      this.game = g;
      this.renderer.setGame(g);
      this.ui.attach(g);
      const cap = g.G.countries[g.G.player].capital;
      this.renderer.centerOn(cap >= 0 ? cap : 0, Math.max(this.renderer.minZoom(), Math.min(1.6, Math.max(0.8, innerWidth / 800))));
      this.acc = 0;
    },

    showStart() {
      const seed = Math.random().toString(36).slice(2, 8);
      this.ui.openModal(`<h1>IRON HORIZON</h1><div class="hint">สงครามโดรนและแผนที่ยุทธศาสตร์ · ต้นแบบรอบที่ 1</div>
        <label>รหัสแผนที่ (seed)</label><input id="f-seed" value="${seed}">
        <label>ขนาดแผนที่</label><select id="f-size"><option value="90x60">เล็ก</option><option value="120x80" selected>กลาง</option><option value="160x100">ใหญ่</option></select>
        <label>จำนวนประเทศ</label><select id="f-n">${[3, 4, 5, 6, 7, 8].map((n) => `<option ${n === 6 ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <div class="row" style="margin-top:16px"><button class="good" data-act="start">เริ่มเกมใหม่</button>${this.hasSave() ? '<button data-act="load">โหลดเกมที่บันทึกไว้</button>' : ''}${this.game ? '<button data-act="close">กลับเข้าเกม</button>' : ''}</div>`);
    },

    startFromForm() {
      const s = document.getElementById('f-seed').value.trim() || 'world';
      const [w, h] = document.getElementById('f-size').value.split('x').map(Number);
      const n = +document.getElementById('f-n').value;
      this.ui.closeModal();
      this.newGame({ seed: IH.hashString(s), w, h, countries: n, player: 0 });
    },

    hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } },
    save() {
      try { localStorage.setItem(SAVE_KEY, IH.serialize(this.game.G)); this.ui.toast('บันทึกเกมแล้ว (วันที่ ' + this.game.G.day + ')', 'good'); }
      catch (e) { this.ui.toast('บันทึกไม่สำเร็จ: ' + e.message, 'bad'); }
    },
    load() {
      try {
        const s = localStorage.getItem(SAVE_KEY);
        if (!s) return this.ui.toast('ยังไม่มีเกมที่บันทึกไว้', 'bad');
        this.ui.closeModal();
        this.attach(new IH.Game(IH.deserialize(s)));
        this.ui.toast('โหลดเกมแล้ว (วันที่ ' + this.game.G.day + ')', 'good');
      } catch (e) { this.ui.toast('โหลดไม่สำเร็จ: ' + e.message, 'bad'); }
    },

    loop(now) {
      const dt = Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      const g = this.game;
      if (g && this.speed > 0 && !g.over && !this.ui.blocking) {
        this.acc += dt * this.speed;
        let n = 0;
        while (this.acc >= IH.STEP && n < 40) { g.step(); this.acc -= IH.STEP; n++; }
        if (n >= 40) this.acc = 0;
      }
      this.renderer.draw(now);
      requestAnimationFrame((t) => this.loop(t));
    },
  });

  addEventListener('DOMContentLoaded', () => app.init());
})();
