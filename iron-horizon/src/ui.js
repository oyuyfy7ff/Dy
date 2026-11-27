// หน้าจอและการควบคุม: แถบทรัพยากร แผงเมนู การแตะ/ลาก/ซูมแผนที่ ทุกปุ่มส่ง "คำสั่ง" ไปที่เกม
(function () {
  'use strict';
  const IH = window.IH, C = IH.CONTENT, T = IH.T;
  const BL = C.buildings, UN = C.units, WP = C.weapons, RS = C.resources;
  const I = (n, c) => IH.icon(n, c);
  const $ = (s) => document.querySelector(s);
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  const TABS = {
    build: { t: 'สร้างอาคาร', s: 'เลือกอาคาร แล้วแตะดินแดนของเรา' },
    army: { t: 'กองทัพ', s: 'ฝึกทหาร เลือกหน่วย แล้วแตะแผนที่เพื่อสั่งเดิน' },
    strike: { t: 'โจมตีทางอากาศ', s: 'ยิงได้เฉพาะดินแดนประเทศที่อยู่ในสงครามกับเรา' },
    diplo: { t: 'การทูต', s: 'ประเทศทั้งหมดบนแผนที่' },
    menu: { t: 'เมนู', s: '' },
  };

  class UI {
    constructor(app) {
      this.app = app;
      this.top = $('#top'); this.panel = $('#panel'); this.tabs = $('#tabs');
      this.toasts = $('#toasts'); this.tip = $('#tip'); this.modal = $('#modal'); this.modebar = $('#modebar');
      this.tab = null; this.sig = ''; this.lastToast = {};
      this.tabs.innerHTML = Object.entries({ build: ['build', 'สร้าง'], army: ['army', 'กองทัพ'], strike: ['strike', 'โจมตี'], diplo: ['diplo', 'การทูต'], menu: ['menu', 'เมนู'] })
        .map(([k, [ic, l]]) => `<button data-tab="${k}">${I(ic)}<span>${l}</span></button>`).join('');
      this.tabs.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-tab]');
        if (!b) return;
        this.openTab(this.tab === b.dataset.tab ? null : b.dataset.tab);
      });
      this.panel.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) this.act(b.dataset.act); });
      this.top.addEventListener('click', (e) => { const b = e.target.closest('[data-speed]'); if (b) { this.app.speed = +b.dataset.speed; this.renderTop(); } });
      this.modebar.addEventListener('click', () => this.setMode(null));
      this.modal.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) this.act(b.dataset.act); });
      this.bindInput();
      addEventListener('keydown', (e) => this.key(e));
      setInterval(() => this.refresh(), 250);
    }
    get game() { return this.app.game; }
    get R() { return this.app.renderer; }
    get me() { return this.game.G.countries[this.game.G.player]; }
    get live() { return this.game && !this.app.demo; }

    attach(game) {
      game.on('notify', (n) => { if (!this.app.demo && (n.c === -1 || n.c === game.G.player)) this.toast(n.text, n.kind); });
      game.on('request', (r) => { if (!this.app.demo && r.to === game.G.player) this.showRequest(r); });
      game.on('gameover', (e) => { if (!this.app.demo) this.showGameOver(e); });
      this.tab = null; this.sig = ''; this.thumbs = {}; this.setMode(null);
      this.toasts.innerHTML = '';
      this.refresh();
    }

    openTab(t) { this.tab = t; this.sig = ''; this.refresh(); }

    // ---------- modes ----------
    setMode(m) {
      this.mode = m; this.R.mode = m; this.R.box = null;
      if (!m) this.modebar.style.display = 'none';
      else {
        const txt = m.kind === 'build' ? 'แตะดินแดนเราเพื่อสร้าง' + BL[m.type].name
          : m.kind === 'launch' ? 'แตะเป้าหมายเพื่อยิง' + WP[m.weapon].name : 'ลากนิ้วคลุมหน่วยที่ต้องการ';
        this.modebar.innerHTML = `${I(m.kind === 'launch' ? 'target' : m.kind === 'build' ? 'build' : 'box')}<span>${txt}</span><span class="x">ยกเลิก</span>`;
        this.modebar.style.display = 'flex';
      }
      this.sig = '';
    }

    // ---------- actions ----------
    act(a) {
      const [k, v, w] = a.split(':');
      switch (k) {
        case 'start': return this.app.startFromForm();
        case 'load': return this.app.load();
        case 'close': this.closeModal(); if (this.app.demo) this.app.showStart(); return;
        case 'continue': return this.app.continueGame();
        case 'help': return this.app.showHelp();
        case 'seg': this.app.form[v] = w; this.modal.querySelectorAll(`[data-act^="seg:${v}:"]`).forEach((b) => b.classList.toggle('on', b.dataset.act === a)); return;
        case 'new': return this.app.showStart();
        case 'tab': return this.openTab(v);
      }
      if (!this.live) return;
      const g = this.game, p = g.G.player;
      const run = (type, args) => { g.issue(p, type, args); g.flush(); this.sig = ''; this.refresh(); };
      switch (k) {
        case 'build': this.setMode(this.mode && this.mode.type === v ? null : { kind: 'build', type: v }); if (this.mode && innerWidth < 720) this.openTab(null); break;
        case 'cancel': this.setMode(null); break;
        case 'train': run('train', { type: v }); break;
        case 'selall': this.R.selected = new Set(g.unitsOf(p).map((u) => u.id)); this.sig = ''; this.toast('เลือก ' + this.R.selected.size + ' หน่วย แตะแผนที่เพื่อสั่งเดิน', 'info'); break;
        case 'selidle': this.R.selected = new Set(g.unitsOf(p).filter((u) => !u.path).map((u) => u.id)); this.sig = ''; this.toast('เลือก ' + this.R.selected.size + ' หน่วยที่ว่างอยู่', 'info'); break;
        case 'box': this.setMode({ kind: 'box' }); if (innerWidth < 720) this.openTab(null); break;
        case 'desel': this.R.selected.clear(); this.sig = ''; break;
        case 'stop': run('stop', { ids: [...this.R.selected] }); break;
        case 'launch': this.setMode({ kind: 'launch', weapon: v }); if (innerWidth < 720) this.openTab(null); break;
        case 'war': run('war', { target: +v }); break;
        case 'sell': run('sell', { res: v, amount: +w }); break;
        case 'peace': run('peace', { target: +v }); break;
        case 'focus': { const co = g.G.countries[+v]; if (co.capital >= 0) this.R.centerOn(co.capital); break; }
        case 'home': this.R.centerOn(this.me.capital); break;
        case 'answer': run('answer', { id: +v, yes: w === '1' }); this.closeModal(); break;
        case 'save': this.app.save(); break;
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
        if (!this.live) return;
        const w = this.R.s2w(e.clientX, e.clientY);
        if (this.R.selected.size) this.orderMove(this.game.tileOf(w.x / T, w.y / T));
      });
      cv.addEventListener('pointerdown', (e) => {
        if (e.button === 2 || !this.live) return;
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
        if (!this.live) return;
        const w = this.R.s2w(e.clientX, e.clientY);
        if (e.pointerType === 'mouse' || pts.size) this.R.hover = this.game.tileOf(w.x / T, w.y / T);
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
      cv.addEventListener('wheel', (e) => { e.preventDefault(); if (this.live) this.R.zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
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
      const g = this.game; if (!this.live) return;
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
      if (!this.live || e.target.tagName === 'INPUT') return;
      if (e.key === ' ') { this.app.speed = this.app.speed ? 0 : 1; this.renderTop(); e.preventDefault(); }
      else if (e.key === '1' || e.key === '2' || e.key === '3') { this.app.speed = [1, 2, 4][+e.key - 1]; this.renderTop(); }
      else if (e.key === 'Escape') { this.setMode(null); this.R.selected.clear(); this.openTab(null); }
      else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.act('selall'); }
      else if (e.key === 'h') this.act('home');
    }

    // ---------- tooltip ----------
    showTip(sx, sy, tile, unit) {
      const g = this.game, G = g.G;
      if (G.terrain[tile] === 0) { this.hideTip(); return; }
      const o = G.owner[tile];
      const col = o >= 0 ? G.countries[o].color : '#777';
      let h = `<div class="h"><span class="sw" style="background:${col}"></span>${o >= 0 ? G.countries[o].name : 'ดินแดนว่าง'}</div>`;
      h += `<div class="ln">${C.terrains[G.terrain[tile]].name}${G.deposit[tile] ? ' · แหล่ง' + (G.deposit[tile] === 1 ? 'แร่โลหะ' : 'น้ำมัน') : ''}</div>`;
      const ci = G.cityAt[tile];
      if (ci >= 0) { const c = G.cities[ci]; h += `<div class="ln">${c.capital ? 'เมืองหลวง' : 'เมือง'} <b>${c.name}</b> · สภาพ ${Math.round(c.hp)}%</div>`; }
      const b = G.buildings[G.bldAt[tile]];
      if (b) h += `<div class="ln">${BL[b.type].name} ${b.progress < 1 ? '· กำลังสร้าง ' + Math.floor(b.progress * 100) + '%' : ''} · HP ${Math.round(b.hp)}/${BL[b.type].hp}</div>`;
      if (unit) h += `<div class="ln">${UN[unit.type].name}ของ ${G.countries[unit.owner].name} · HP ${Math.round(unit.hp)}</div>`;
      if (o >= 0 && o !== G.player) h += `<div style="margin-top:4px">${g.atWar(G.player, o) ? '<span class="tag war">อยู่ในสงครามกับเรา</span>' : '<span class="tag peace">สงบ</span>'}</div>`;
      this.tip.innerHTML = h;
      this.tip.style.display = 'block';
      this.tip.style.left = Math.min(sx + 14, innerWidth - 262) + 'px';
      this.tip.style.top = Math.min(sy + 14, innerHeight - 190) + 'px';
      clearTimeout(this.tipT); this.tipT = setTimeout(() => this.hideTip(), 4000);
    }
    hideTip() { this.tip.style.display = 'none'; }

    toast(text, kind) {
      if (this.app.demo) return;
      const now = performance.now();
      if (this.lastToast[text] && now - this.lastToast[text] < 2500) return;
      this.lastToast[text] = now;
      const d = document.createElement('div');
      d.className = 'toast ' + (kind || '');
      d.innerHTML = '<span class="dot"></span><span></span>';
      d.lastChild.textContent = text;
      this.toasts.prepend(d);
      while (this.toasts.children.length > (innerWidth < 720 ? 3 : 5)) this.toasts.lastChild.remove();
      setTimeout(() => d.remove(), 5000);
    }

    // ---------- modals ----------
    openModal(html) { this.modal.innerHTML = '<div class="box">' + html + '</div>'; this.modal.classList.remove('hidden'); this.hideTip(); }
    closeModal() { this.modal.classList.add('hidden'); }
    get blocking() { return !this.modal.classList.contains('hidden'); }
    showRequest(r) {
      const G = this.game.G, from = G.countries[r.from];
      this.openModal(`<h2>${I('peace')} ข้อเสนอสันติภาพ</h2>
        <div class="nrow" style="margin:10px 0"><span class="crest" style="background:${from.color}">${I('crest')}</span><div><div class="nm">${from.name}</div><div class="hint">ขอยุติสงครามกับเรา</div></div><span></span></div>
        <p>ถ้ายอมรับ จะสงบศึก 30 วัน และทหารที่อยู่ในดินแดนของอีกฝ่ายจะถอนกลับเมืองหลวง</p>
        <div class="row"><button class="good" data-act="answer:${r.id}:1">ยอมรับ</button><button class="danger" data-act="answer:${r.id}:0">ปฏิเสธ</button></div>`);
    }
    showGameOver(e) {
      const G = this.game.G, g = this.game, p = G.player;
      const ico = e.result === 'win' ? '🏆' : e.result === 'lose' ? '🏳️' : '🌍';
      const title = e.result === 'win' ? 'ชัยชนะ!' : e.result === 'lose' ? 'พ่ายแพ้' : 'จบเกม';
      const msg = e.result === 'win' ? 'ทุกประเทศยอมแพ้ต่อเราแล้ว' : e.result === 'lose' ? 'เมืองหลวงของเราถูกยึด' : (e.winner >= 0 ? G.countries[e.winner].name + ' ครองแผ่นดิน' : '');
      const tiles = g.cache.own[p] ? g.cache.own[p].length : 0;
      const cities = G.cities.filter((c) => G.owner[c.tile] === p).length;
      this.openModal(`<div class="result"><div class="big-ico">${ico}</div><h2>${title}</h2><p>${msg}</p>
        <div class="stats"><div class="stat"><div class="k">วัน</div><div class="v num">${G.day}</div></div><div class="stat"><div class="k">เมือง</div><div class="v num">${cities}</div></div><div class="stat"><div class="k">ดินแดน</div><div class="v num">${tiles}</div></div></div>
        <div class="row"><button class="primary" data-act="new">เล่นใหม่</button><button data-act="close">ดูแผนที่ต่อ</button></div></div>`);
    }

    // ---------- HUD ----------
    refresh() {
      if (!this.live) return;
      for (const id of [...this.R.selected]) if (!this.game.G.units.some((u) => u.id === id)) this.R.selected.delete(id);
      this.renderTop();
      document.documentElement.style.setProperty('--top', this.top.offsetHeight + 'px');
      const G = this.game.G;
      const wars = G.countries.filter((c) => this.game.atWar(G.player, c.id)).length;
      this.tabs.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('on', b.dataset.tab === this.tab);
        let badge = b.querySelector('.badge');
        const n = b.dataset.tab === 'diplo' ? wars : b.dataset.tab === 'army' ? this.R.selected.size : 0;
        if (n && !badge) { badge = document.createElement('span'); badge.className = 'badge'; b.appendChild(badge); }
        if (badge) { if (n) badge.textContent = n; else badge.remove(); }
      });
      if (!this.tab) { this.panel.classList.remove('open'); this.sig = ''; return; }
      const tb = TABS[this.tab];
      const html = `<div class="ph"><span class="t">${tb.t}</span><span class="s">${tb.s}</span><button class="x" data-act="tab:">${I('close')}</button></div><div class="pb">${this['tab_' + this.tab]()}</div>`;
      if (html !== this.sig) {
        const sc = this.panel.querySelector('.pb') ? this.panel.querySelector('.pb').scrollTop : 0;
        this.sig = html; this.panel.innerHTML = html;
        if (!this.panel.classList.contains('open')) this.panel.classList.add('open');
        else this.panel.querySelector('.pb').scrollTop = sc;
      }
    }

    renderTop() {
      if (!this.live) return;
      const g = this.game, G = g.G, me = this.me;
      const D = C.difficulty[G.difficulty] || C.difficulty.normal;
      let h = `<div class="nation"><span class="crest" style="background:${me.color}">${I('star')}</span><div style="min-width:0"><div class="nm">${me.name}</div><div class="sub num">วันที่ ${G.day} · ${D.name}</div></div></div><div class="resbar">`;
      for (const k in RS) {
        const inc = me.income[k] || 0;
        h += `<div class="res r-${k} ${me.shortage[k] ? 'short' : ''}" title="${RS[k].name}"><span class="ico">${I(k)}</span><div><div class="v num">${fmt(me.res[k])}</div><div class="d num ${inc < 0 ? 'neg' : ''}">${inc >= 0 ? '+' : ''}${Math.round(inc)}/วัน</div></div></div>`;
      }
      h += '</div>';
      const wars = G.countries.filter((c) => g.atWar(G.player, c.id)).length;
      if (wars) h += `<div class="warpill">${I('swords')}<span class="num">${wars}</span></div>`;
      h += '<div class="speed">';
      for (const [s, ic] of [[0, 'pause'], [1, 'play1'], [2, 'play2'], [4, 'play3']]) h += `<button data-speed="${s}" class="${this.app.speed === s ? 'on' : ''} ${s ? '' : 'pause'}" title="${s ? s + 'x' : 'หยุด'}">${I(ic)}</button>`;
      h += '</div>';
      if (h !== this.topSig) { this.topSig = h; this.top.innerHTML = h; }
    }

    thumb(kind, type) {
      const key = kind + type;
      if (!this.thumbs[key]) this.thumbs[key] = this.R.thumb(kind, type, this.me.color);
      return `<img alt="" src="${this.thumbs[key]}">`;
    }
    costs(cost, time) {
      const r = this.me.res;
      return '<div class="costs">' + Object.entries(cost).map(([k, v]) => `<span class="chip ${r[k] < v ? 'no' : ''}">${I(k)}<span class="num">${v}</span></span>`).join('') +
        (time ? `<span class="chip t">${I('idle')}${time} วัน</span>` : '') + '</div>';
    }

    tab_build() {
      const me = this.me, M = C.market;
      let h = '<div class="market"><span class="lb">ตลาด ขายส่วนเกิน</span>';
      for (const k in M) {
        const amt = Math.floor(Math.min(me.res[k], 50));
        h += `<button class="sm" data-act="sell:${k}:50" ${me.res[k] >= 50 ? '' : 'disabled'}>${I(k)}ขาย 50 <span class="chip">${I('money')}+${50 * M[k]}</span></button>`;
      }
      h += '</div><div class="grid">';
      for (const [k, d] of Object.entries(BL)) {
        const on = this.mode && this.mode.kind === 'build' && this.mode.type === k;
        const n = this.game.buildingsOf(this.game.G.player, k).length;
        h += `<button class="card ${on ? 'on' : ''}" data-act="build:${k}"><span class="th">${this.thumb('b', k)}</span><span class="bd">
          <span class="nm">${d.name}${n ? `<span class="cnt num">มี ${n}</span>` : ''}</span><span class="ds">${d.desc}</span>${this.costs(d.cost, d.time)}</span></button>`;
      }
      return h + '</div>';
    }

    tab_army() {
      const g = this.game, p = g.G.player, me = this.me;
      const us = g.unitsOf(p);
      const cnt = {}; for (const k in UN) cnt[k] = 0;
      for (const u of us) cnt[u.type]++;
      const q = me.queue.filter((x) => UN[x.type]);
      let h = `<div class="stats"><div class="stat"><div class="k">ทหารราบ</div><div class="v num">${cnt.INFANTRY}</div></div><div class="stat"><div class="k">รถถัง / ปืนใหญ่</div><div class="v num">${cnt.TANK} / ${cnt.ARTILLERY}</div></div>
        <div class="stat"><div class="k">กำลังฝึก</div><div class="v num">${q.length}</div></div><div class="stat"><div class="k">เลือกอยู่</div><div class="v num" style="color:var(--accent)">${this.R.selected.size}</div></div></div><div class="grid">`;
      for (const [k, d] of Object.entries(UN)) {
        const ok = g.buildingsOf(p, d.from, true).length > 0;
        h += `<button class="card" data-act="train:${k}" ${ok ? '' : 'disabled'}><span class="th">${this.thumb('u', k)}</span><span class="bd"><span class="nm">ฝึก${d.name}</span>
          ${ok ? `<span class="ds">พลังโจมตี ${d.atk} · HP ${d.hp} · ค่าเลี้ยง ${Object.entries(d.upkeep).map(([a, b]) => b + ' ' + RS[a].name).join(', ')}/วัน</span>` : `<span class="lock">${I('lock')}ต้องมี${BL[d.from].name}</span>`}
          ${this.costs(d.cost, d.time)}</span></button>`;
      }
      h += `</div><div class="toolbar"><button class="sm" data-act="selall">${I('select')}เลือกทั้งหมด</button><button class="sm" data-act="selidle">${I('idle')}ที่ว่างอยู่</button>
        <button class="sm" data-act="box">${I('box')}ลากเลือก</button><button class="sm" data-act="desel" ${this.R.selected.size ? '' : 'disabled'}>${I('deselect')}ยกเลิกเลือก</button>
        <button class="sm" data-act="stop" ${this.R.selected.size ? '' : 'disabled'}>${I('stop')}หยุด</button><button class="sm ghost" data-act="home">${I('home')}ไปเมืองหลวง</button></div>
        <div class="note">แตะหน่วยของเราเพื่อเลือก แล้วแตะจุดหมาย · คอมพิวเตอร์: คลิกขวาสั่งเดิน, Shift+คลิกเลือกหลายหน่วย · เดินเข้าดินแดนศัตรูเพื่อยึด ยึดเมืองหลวงได้ = ประเทศนั้นยอมแพ้</div>`;
      return h;
    }

    tab_strike() {
      const g = this.game, p = g.G.player, me = this.me;
      let h = '<div class="grid wide">';
      for (const [k, d] of Object.entries(WP)) {
        const ok = g.buildingsOf(p, d.from, true).length > 0;
        const q = me.queue.filter((x) => x.type === k).length;
        h += `<div class="card weapon"><div class="top"><span class="th">${this.thumb('w', k)}</span><div><div class="nm">${d.name}</div><div class="ds">ระยะ ${d.range} ช่อง · แรง ${d.dmg}${d.reusable ? ' · บินกลับฐาน ใช้ซ้ำได้' : ''}</div></div>
          <div class="stock"><b class="num">${me.stock[k] || 0}</b><small>${q ? 'ผลิตอีก ' + q : 'ในคลัง'}</small></div></div>
          ${ok ? this.costs(d.cost, d.time) : `<span class="lock">${I('lock')}ต้องมี${BL[d.from].name}</span>`}
          <div class="acts"><button class="sm" data-act="train:${k}" ${ok ? '' : 'disabled'}>${I('plus')}ผลิต</button><button class="sm danger" data-act="launch:${k}" ${me.stock[k] > 0 ? '' : 'disabled'}>${I('target')}ยิง</button></div></div>`;
      }
      const aa = g.buildingsOf(p, 'AA', true).length;
      return h + `</div><div class="note">ระบบต่อต้านอากาศยานของเรา ${aa} ฐาน (วงสีฟ้า) ส่วนของศัตรูจะเห็นเป็นวงสีแดงตอนเล็งเป้า ควรยิงหลบวงแดง</div>`;
    }

    tab_diplo() {
      const g = this.game, G = g.G, p = G.player;
      const myStr = g.strength(p);
      let h = '<div class="nations">';
      const list = G.countries.filter((c) => c.id !== p).sort((a, b) => b.alive - a.alive || g.atWar(p, b.id) - g.atWar(p, a.id));
      for (const co of list) {
        const war = g.atWar(p, co.id), truce = G.truce[p * G.N + co.id] > G.day;
        const s = g.strength(co.id), mine = myStr / (s + myStr);
        const status = !co.alive ? '<span class="tag">ล่มสลาย</span>' : war ? '<span class="tag war">สงคราม</span>' : truce ? `<span class="tag truce">สงบศึกถึงวัน ${G.truce[p * G.N + co.id]}</span>` : '<span class="tag peace">สงบ</span>';
        const nb = co.alive && g.neighbors(p, co.id) ? '<span class="tag">ติดชายแดน</span>' : '';
        const btn = !co.alive ? '' : war ? `<button class="sm good" data-act="peace:${co.id}">${I('peace')}ขอสงบ</button>` : `<button class="sm danger" data-act="war:${co.id}" ${truce ? 'disabled' : ''}>${I('swords')}ประกาศสงคราม</button>`;
        h += `<div class="nrow ${war ? 'war' : ''} ${co.alive ? '' : 'dead'}"><span class="crest" style="background:${co.color}">${I('crest')}</span>
          <div style="min-width:0"><div class="nm"><a data-act="focus:${co.id}">${co.name}</a>${status}${nb}</div>
          ${co.alive ? `<div class="vs"><span>เรา</span><span class="bar"><i style="width:${(mine * 100) | 0}%;background:${this.me.color}"></i><i style="flex:1;background:${co.color}"></i></span><span>เขา</span></div>` : ''}</div>${btn}</div>`;
      }
      return h + '</div><div class="note">แถบสีคือกำลังทหารเทียบกับเรา · AI จะยอมเจรจาเมื่อเสียเปรียบหรือรบกันนานแล้ว · แตะชื่อประเทศเพื่อเลื่อนกล้องไปดู</div>';
    }

    tab_menu() {
      const has = this.app.hasSave();
      return `<div class="menu-grid"><button data-act="save">${I('save')}บันทึกเกม</button><button data-act="load" ${has ? '' : 'disabled'}>${I('load')}โหลดเกม</button>
        <button data-act="help">${I('help')}วิธีเล่น</button><button data-act="new">${I('home')}เมนูหลัก / เกมใหม่</button></div>
        <div class="note">ปุ่มลัด: Space หยุด/เล่น · 1-3 ความเร็ว · H กลับเมืองหลวง · Esc ยกเลิก · ล้อเมาส์ซูม · ลากเพื่อเลื่อนแผนที่<br>เกมบันทึกอัตโนมัติทุก 20 วัน และตอนพับแอป</div>`;
    }
  }

  IH.UI = UI;
})();
