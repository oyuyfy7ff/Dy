// หน้าจอและการควบคุม: แถบทรัพยากร แผงเมนู การแตะ/ลาก/ซูมแผนที่ ทุกปุ่มส่ง "คำสั่ง" ไปที่เกม
(function () {
  'use strict';
  const IH = window.IH, C = IH.CONTENT, T = IH.T;
  const BL = C.buildings, UN = C.units, WP = C.weapons, RS = C.resources;
  const $ = (s) => document.querySelector(s);
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');

  class UI {
    constructor(app) {
      this.app = app;
      this.top = $('#top'); this.panel = $('#panel'); this.tabs = $('#tabs');
      this.toasts = $('#toasts'); this.tip = $('#tip'); this.modal = $('#modal'); this.modebar = $('#modebar');
      this.tab = null; this.sig = ''; this.lastToast = {};
      this.tabs.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-tab]');
        if (!b) return;
        this.tab = this.tab === b.dataset.tab ? null : b.dataset.tab;
        this.sig = ''; this.refresh();
      });
      this.panel.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) this.act(b.dataset.act); });
      this.top.addEventListener('click', (e) => { const b = e.target.closest('[data-speed]'); if (b) { this.app.speed = +b.dataset.speed; this.renderTop(); } });
      this.modebar.addEventListener('click', () => this.setMode(null));
      this.modal.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this.act(b.dataset.act); });
      this.bindInput();
      addEventListener('keydown', (e) => this.key(e));
      setInterval(() => this.refresh(), 250);
    }
    get game() { return this.app.game; }
    get R() { return this.app.renderer; }
    get me() { return this.game.G.countries[this.game.G.player]; }

    attach(game) {
      game.on('notify', (n) => { if (n.c === -1 || n.c === game.G.player) this.toast(n.text, n.kind); });
      game.on('request', (r) => { if (r.to === game.G.player) this.showRequest(r); });
      game.on('gameover', (e) => this.showGameOver(e));
      this.tab = null; this.sig = ''; this.setMode(null); this.refresh();
    }

    // ---------- modes ----------
    setMode(m) {
      this.mode = m; this.R.mode = m; this.R.box = null;
      if (!m) { this.modebar.style.display = 'none'; }
      else {
        const txt = m.kind === 'build' ? 'แตะดินแดนเราเพื่อสร้าง ' + BL[m.type].name
          : m.kind === 'launch' ? 'แตะเป้าหมายเพื่อยิง' + WP[m.weapon].name
            : 'ลากเพื่อเลือกหน่วย';
        this.modebar.textContent = txt + '  ✕';
        this.modebar.style.display = 'block';
      }
      this.sig = '';
    }

    // ---------- actions ----------
    act(a) {
      const [k, v, w] = a.split(':');
      if (k === 'start') return this.app.startFromForm();
      if (k === 'load') return this.app.load();
      if (k === 'close') return this.closeModal();
      if (k === 'continue') return this.app.continueGame();
      if (k === 'help') return this.app.showHelp();
      if (!this.game) return;
      const g = this.game, p = g.G.player;
      const run = (type, args) => { g.issue(p, type, args); g.flush(); this.sig = ''; this.refresh(); };
      switch (k) {
        case 'build': this.setMode(this.mode && this.mode.type === v ? null : { kind: 'build', type: v }); break;
        case 'cancel': this.setMode(null); break;
        case 'train': run('train', { type: v }); break;
        case 'selall': this.R.selected = new Set(g.unitsOf(p).map((u) => u.id)); this.sig = ''; break;
        case 'selidle': this.R.selected = new Set(g.unitsOf(p).filter((u) => !u.path).map((u) => u.id)); this.sig = ''; break;
        case 'box': this.setMode({ kind: 'box' }); break;
        case 'desel': this.R.selected.clear(); this.sig = ''; break;
        case 'stop': run('stop', { ids: [...this.R.selected] }); break;
        case 'launch': this.setMode({ kind: 'launch', weapon: v }); break;
        case 'war': run('war', { target: +v }); break;
        case 'peace': run('peace', { target: +v }); break;
        case 'focus': { const co = g.G.countries[+v]; if (co.capital >= 0) this.R.centerOn(co.capital); break; }
        case 'answer': run('answer', { id: +v, yes: w === '1' }); this.closeModal(); break;
        case 'save': this.app.save(); break;
        case 'new': this.app.showStart(); break;
      }
      this.refresh();
    }

    // ---------- map input ----------
    bindInput() {
      const cv = $('#map');
      const pts = new Map();
      let down = null, moved = false, pinch = null;
      cv.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (!this.game) return;
        const w = this.R.s2w(e.clientX, e.clientY);
        if (this.R.selected.size) this.orderMove(this.game.tileOf(w.x / T, w.y / T));
      });
      cv.addEventListener('pointerdown', (e) => {
        if (e.button === 2) return;
        cv.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 1) { down = { x: e.clientX, y: e.clientY, shift: e.shiftKey }; moved = false; }
        if (pts.size === 2) {
          const [a, b] = [...pts.values()];
          pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; moved = true; this.R.box = null;
        }
        this.hideTip();
      });
      cv.addEventListener('pointermove', (e) => {
        if (!this.game) return;
        const w = this.R.s2w(e.clientX, e.clientY);
        this.R.hover = e.pointerType === 'mouse' || pts.size ? this.game.tileOf(w.x / T, w.y / T) : this.R.hover;
        if (!pts.has(e.pointerId)) return;
        const prev = pts.get(e.pointerId);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 2 && pinch) {
          const [a, b] = [...pts.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          this.R.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch.d);
          this.R.pan((e.clientX - prev.x) / 2, (e.clientY - prev.y) / 2);
          pinch.d = d;
          return;
        }
        if (!down) return;
        if (!moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) moved = true;
        if (!moved) return;
        if (this.mode && this.mode.kind === 'box') this.R.box = { x0: down.x, y0: down.y, x1: e.clientX, y1: e.clientY };
        else this.R.pan(e.clientX - prev.x, e.clientY - prev.y);
      });
      const up = (e) => {
        if (!pts.has(e.pointerId)) return;
        pts.delete(e.pointerId);
        if (pts.size === 0) {
          if (this.R.box) this.finishBox();
          else if (down && !moved && !pinch) this.tap(e.clientX, e.clientY, down.shift || e.shiftKey);
          down = null; pinch = null;
        }
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', (e) => { e.preventDefault(); this.R.zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    }

    finishBox() {
      const b = this.R.box, g = this.game, p = g.G.player;
      const a = this.R.s2w(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1)), c = this.R.s2w(Math.max(b.x0, b.x1), Math.max(b.y0, b.y1));
      this.R.selected = new Set(g.unitsOf(p).filter((u) => u.x * T >= a.x && u.x * T <= c.x && u.y * T >= a.y && u.y * T <= c.y).map((u) => u.id));
      this.setMode(null);
      this.toast('เลือก ' + this.R.selected.size + ' หน่วย แตะแผนที่เพื่อสั่งเดิน', 'info');
    }

    pickUnit(x, y, r) {
      let best = null, bd = r * r;
      const p = this.game.G.player;
      for (const u of this.game.G.units) {
        const d = (u.x - x) ** 2 + (u.y - y) ** 2 - (u.owner === p ? 0.05 : 0);
        if (d < bd) { bd = d; best = u; }
      }
      return best;
    }

    orderMove(tile) {
      const g = this.game, p = g.G.player;
      g.issue(p, 'move', { ids: [...this.R.selected], tile }); g.flush();
      this.R.marker = { x: g.cx(tile), y: g.cy(tile), t0: performance.now() };
    }

    tap(sx, sy, shift) {
      const g = this.game; if (!g) return;
      const p = g.G.player, w = this.R.s2w(sx, sy);
      const tile = g.tileOf(w.x / T, w.y / T);
      this.R.hover = tile;
      const m = this.mode;
      if (m && m.kind === 'build') { g.issue(p, 'build', { type: m.type, tile }); g.flush(); this.sig = ''; return; }
      if (m && m.kind === 'launch') { g.issue(p, 'launch', { kind: m.weapon, tile }); g.flush(); this.sig = ''; return; }
      const u = this.pickUnit(w.x / T, w.y / T, Math.min(1.2, Math.max(0.5, 12 / this.R.cam.z / T)));
      if (u && u.owner === p) {
        if (!shift && !this.R.selected.has(u.id)) this.R.selected.clear();
        if (this.R.selected.has(u.id) && shift) this.R.selected.delete(u.id); else this.R.selected.add(u.id);
        this.sig = '';
        return;
      }
      if (this.R.selected.size) { this.orderMove(tile); return; }
      this.showTip(sx, sy, tile, u);
    }

    key(e) {
      if (!this.game || e.target.tagName === 'INPUT') return;
      if (e.key === ' ') { this.app.speed = this.app.speed ? 0 : 1; this.renderTop(); e.preventDefault(); }
      else if (e.key === '1' || e.key === '2' || e.key === '3') { this.app.speed = [1, 2, 4][+e.key - 1]; this.renderTop(); }
      else if (e.key === 'Escape') { this.setMode(null); this.R.selected.clear(); }
      else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.act('selall'); }
    }

    // ---------- tooltip ----------
    showTip(sx, sy, tile, unit) {
      const g = this.game, G = g.G;
      if (G.terrain[tile] === 0) { this.hideTip(); return; }
      const o = G.owner[tile];
      let h = `<b>${o >= 0 ? G.countries[o].name : 'ดินแดนว่าง'}</b><br>${C.terrains[G.terrain[tile]].name}`;
      if (G.deposit[tile]) h += ' · แหล่ง' + (G.deposit[tile] === 1 ? 'แร่โลหะ' : 'น้ำมัน');
      const ci = G.cityAt[tile];
      if (ci >= 0) { const c = G.cities[ci]; h += `<br>${c.capital ? '⭐ เมืองหลวง ' : '🏙️ เมือง '}${c.name} (${Math.round(c.hp)}%)`; }
      const b = G.buildings[G.bldAt[tile]];
      if (b) h += `<br>🏗️ ${BL[b.type].name} ${b.progress < 1 ? '(กำลังสร้าง ' + Math.floor(b.progress * 100) + '%)' : ''} HP ${Math.round(b.hp)}/${BL[b.type].hp}`;
      if (unit) h += `<br>🪖 ${UN[unit.type].name} ของ ${G.countries[unit.owner].name} HP ${Math.round(unit.hp)}`;
      if (o >= 0 && o !== G.player) h += `<br><span class="hint">${g.atWar(G.player, o) ? 'อยู่ในสงครามกับเรา' : 'สงบ'}</span>`;
      this.tip.innerHTML = h;
      this.tip.style.display = 'block';
      this.tip.style.left = Math.min(sx + 12, innerWidth - 250) + 'px';
      this.tip.style.top = Math.min(sy + 12, innerHeight - 160) + 'px';
      clearTimeout(this.tipT); this.tipT = setTimeout(() => this.hideTip(), 4000);
    }
    hideTip() { this.tip.style.display = 'none'; }

    toast(text, kind) {
      const now = performance.now();
      if (this.lastToast[text] && now - this.lastToast[text] < 2500) return;
      this.lastToast[text] = now;
      const d = document.createElement('div');
      d.className = 'toast ' + (kind || '');
      d.textContent = text;
      this.toasts.prepend(d);
      while (this.toasts.children.length > (innerWidth < 600 ? 3 : 5)) this.toasts.lastChild.remove();
      setTimeout(() => d.remove(), 5000);
    }

    // ---------- modals ----------
    openModal(html) { this.modal.innerHTML = '<div class="box">' + html + '</div>'; this.modal.classList.remove('hidden'); }
    closeModal() { this.modal.classList.add('hidden'); }
    get blocking() { return !this.modal.classList.contains('hidden'); }
    showRequest(r) {
      const G = this.game.G, from = G.countries[r.from];
      this.openModal(`<h2>🕊️ ข้อเสนอสันติภาพ</h2><p><b style="color:${from.color}">${from.name}</b> ขอยุติสงครามกับเรา ถ้ายอมรับจะสงบศึก 30 วันและทหารในดินแดนอีกฝ่ายจะถอนกลับ</p>
        <div class="row"><button class="good" data-act="answer:${r.id}:1">ยอมรับ</button><button class="danger" data-act="answer:${r.id}:0">ปฏิเสธ</button></div>`);
    }
    showGameOver(e) {
      const G = this.game.G;
      const title = e.result === 'win' ? '🏆 ชัยชนะ!' : e.result === 'lose' ? '💀 พ่ายแพ้' : 'จบเกม';
      const msg = e.result === 'win' ? 'ทุกประเทศยอมแพ้ต่อเราแล้ว' : e.result === 'lose' ? 'เมืองหลวงของเราถูกยึด' : (e.winner >= 0 ? G.countries[e.winner].name + ' ครองแผ่นดิน' : '');
      this.openModal(`<h1>${title}</h1><p>${msg} (วันที่ ${G.day})</p><div class="row"><button class="good" data-act="new">เล่นใหม่</button><button data-act="close">ดูแผนที่ต่อ</button></div>`);
    }

    // ---------- rendering of HUD ----------
    refresh() {
      if (!this.game) return;
      for (const id of [...this.R.selected]) if (!this.game.G.units.some((u) => u.id === id)) this.R.selected.delete(id);
      this.renderTop();
      document.documentElement.style.setProperty('--top', this.top.offsetHeight + 'px');
      this.tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab));
      if (!this.tab) { this.panel.classList.remove('open'); return; }
      this.panel.classList.add('open');
      const html = this['tab_' + this.tab]();
      if (html !== this.sig) { this.sig = html; this.panel.innerHTML = html; }
    }

    renderTop() {
      const g = this.game, G = g.G, me = this.me;
      let h = `<span class="who"><span class="flag" style="background:${me.color}"></span><b>${me.name}</b></span>`;
      for (const k in RS) {
        const inc = me.income[k] || 0;
        h += `<span class="res ${me.shortage[k] ? 'short' : ''}" title="${RS[k].name}">${RS[k].icon} ${fmt(me.res[k])} <small class="${inc < 0 ? 'neg' : ''}">${inc >= 0 ? '+' : ''}${Math.round(inc)}</small></span>`;
      }
      const wars = G.countries.filter((c) => g.atWar(G.player, c.id)).length;
      h += `<span class="res">📅 วันที่ ${G.day}</span>`;
      if (wars) h += `<span class="res war">⚔️ ${wars}</span>`;
      h += '<span class="speed">';
      for (const [s, l] of [[0, '⏸'], [1, '▶'], [2, '▶▶'], [4, '▶▶▶']]) h += `<button data-speed="${s}" class="${this.app.speed === s ? 'on' : ''}">${l}</button>`;
      h += '</span>';
      if (h !== this.topSig) { this.topSig = h; this.top.innerHTML = h; }
    }

    costHtml(cost) {
      const r = this.me.res;
      return Object.entries(cost).map(([k, v]) => `<span class="${r[k] < v ? 'no' : ''}">${RS[k].icon}${v}</span>`).join(' ');
    }

    tab_build() {
      let h = '<div class="hint">เลือกอาคาร แล้วแตะบนดินแดนของเรา (แตะได้หลายจุดติดกัน) · แตะอาคารเดิมอีกครั้งเพื่อเลิกเลือก</div><div class="grid">';
      for (const [k, d] of Object.entries(BL)) {
        const on = this.mode && this.mode.kind === 'build' && this.mode.type === k;
        const n = this.game.buildingsOf(this.game.G.player, k).length;
        h += `<button class="card ${on ? 'on' : ''}" data-act="build:${k}"><b>${d.name}${n ? ' ×' + n : ''}</b><span class="cost">${this.costHtml(d.cost)} · ${d.time} วัน</span><div class="hint">${d.desc}</div></button>`;
      }
      return h + '</div>';
    }

    tab_army() {
      const g = this.game, p = g.G.player, me = this.me;
      const us = g.unitsOf(p);
      const cnt = { INFANTRY: 0, TANK: 0 };
      for (const u of us) cnt[u.type]++;
      const q = me.queue.filter((x) => UN[x.type]);
      let h = `<div class="row"><b>กองทัพ</b> ทหารราบ ${cnt.INFANTRY} · รถถัง ${cnt.TANK} · ในคิว ${q.length} · เลือกอยู่ ${this.R.selected.size}</div><div class="grid">`;
      for (const [k, d] of Object.entries(UN)) {
        const ok = g.buildingsOf(p, d.from, true).length > 0;
        h += `<button class="card" data-act="train:${k}" ${ok ? '' : 'disabled'}><b>ฝึก${d.name}</b><span class="cost">${this.costHtml(d.cost)} · ${d.time} วัน</span><div class="hint">${ok ? `พลัง ${d.atk} · HP ${d.hp} · ค่าเลี้ยง ${Object.entries(d.upkeep).map(([a, b]) => RS[a].icon + b).join(' ')}/วัน` : 'ต้องมี' + BL[d.from].name}</div></button>`;
      }
      h += `</div><div class="row"><button data-act="selall">เลือกทั้งหมด</button><button data-act="selidle">เลือกที่ว่าง</button><button data-act="box">ลากเลือก</button><button data-act="desel">ยกเลิกเลือก</button><button data-act="stop">หยุด</button></div>
        <div class="hint">แตะหน่วยของเราเพื่อเลือก แล้วแตะแผนที่เพื่อสั่งเดิน · คอมพิวเตอร์: คลิกขวาเพื่อสั่งเดิน, Shift+คลิกเลือกหลายหน่วย · เดินเข้าดินแดนศัตรูที่อยู่ในสงครามเพื่อยึด ยึดเมืองหลวงได้ = ประเทศนั้นยอมแพ้</div>`;
      return h;
    }

    tab_strike() {
      const g = this.game, p = g.G.player, me = this.me;
      let h = '<div class="grid">';
      for (const [k, d] of Object.entries(WP)) {
        const ok = g.buildingsOf(p, d.from, true).length > 0;
        const q = me.queue.filter((x) => x.type === k).length;
        h += `<div class="card"><b>${d.name}: ${me.stock[k]} ลูก${q ? ' (+' + q + ' กำลังผลิต)' : ''}</b>
          <div class="hint">ระยะ ${d.range} ช่อง · ความเสียหาย ${d.dmg} · รัศมี ${d.radius}</div>
          <div class="row"><button data-act="train:${k}" ${ok ? '' : 'disabled'}>ผลิต <span class="cost">${this.costHtml(d.cost)}</span></button>
          <button class="danger" data-act="launch:${k}" ${me.stock[k] > 0 ? '' : 'disabled'}>ยิง</button></div>
          ${ok ? '' : '<div class="hint">ต้องมี' + BL[d.from].name + '</div>'}</div>`;
      }
      const aa = g.buildingsOf(p, 'AA', true).length;
      h += `</div><div class="hint">ยิงได้เฉพาะดินแดนของประเทศที่อยู่ในสงครามกับเรา · ระบบต่อต้านอากาศยานของเรา: ${aa} ฐาน (วงสีฟ้า) · ของศัตรูแสดงเป็นวงสีแดงตอนเล็งเป้า</div>`;
      return h;
    }

    tab_diplo() {
      const g = this.game, G = g.G, p = G.player;
      let h = '<table>';
      const myStr = g.strength(p);
      for (const co of G.countries) {
        if (co.id === p) continue;
        const war = g.atWar(p, co.id), truce = G.truce[p * G.N + co.id] > G.day;
        const s = g.strength(co.id), ratio = Math.min(1, s / (s + myStr));
        const status = !co.alive ? '<span class="tag">ล่มสลาย</span>' : war ? '<span class="tag war">สงคราม</span>' : truce ? `<span class="tag truce">สงบศึกถึงวัน ${G.truce[p * G.N + co.id]}</span>` : '<span class="tag">สงบ</span>';
        const nb = g.neighbors(p, co.id) ? ' · ติดชายแดน' : '';
        h += `<tr><td><span class="flag" style="background:${co.color}"></span> <a data-act="focus:${co.id}">${co.name}</a><div class="hint">กำลังทหารเทียบเรา${nb}</div><div class="bar"><i style="width:${(ratio * 100) | 0}%;background:${co.color}"></i></div></td>
          <td>${status}</td><td style="text-align:right">${co.alive ? (war ? `<button class="good" data-act="peace:${co.id}">ขอสันติภาพ</button>` : `<button class="danger" data-act="war:${co.id}" ${truce ? 'disabled' : ''}>ประกาศสงคราม</button>`) : ''}</td></tr>`;
      }
      return h + '</table><div class="hint">AI จะยอมเจรจาเมื่อตัวเองเสียเปรียบหรือรบกันนานแล้ว · แตะชื่อประเทศเพื่อเลื่อนกล้องไปดู</div>';
    }

    tab_menu() {
      const has = !!this.app.hasSave();
      return `<div class="row"><button data-act="save">💾 บันทึกเกม</button><button data-act="load" ${has ? '' : 'disabled'}>📂 โหลดเกม</button><button data-act="new">🆕 เกมใหม่ / เมนูหลัก</button><button data-act="help">❓ วิธีเล่น</button></div>
        <div class="hint" style="line-height:1.7">
        <b>วิธีเล่น</b><br>
        • สร้างฟาร์ม เหมือง บ่อน้ำมัน และโรงงาน เพื่อให้มีรายได้ (แถบบนแสดงยอดคงเหลือและรายรับต่อวัน)<br>
        • ทหารราบและรถถังมีค่าเลี้ยงดูทุกวัน ถ้าทรัพยากรหมด ทหารจะเสียพลังชีวิต<br>
        • ประกาศสงครามในแท็บการทูต แล้วส่งทหารเข้าไปยึดดินแดน พื้นที่ที่ถูกตัดขาดจากเมืองหลวงจะแตกเอง<br>
        • ใช้โดรนและขีปนาวุธโจมตีกองทัพและอาคารศัตรู ระบบต่อต้านอากาศยานช่วยสกัดได้<br>
        • ยึดเมืองหลวงศัตรูได้ ประเทศนั้นจะยอมแพ้ทั้งประเทศ · ชนะเมื่อเหลือเราประเทศเดียว<br>
        • ปุ่มลัด: Space หยุด/เล่น, 1-3 ความเร็ว, Esc ยกเลิก, ล้อเมาส์ซูม, ลากเพื่อเลื่อนแผนที่</div>`;
    }
  }

  IH.UI = UI;
})();
