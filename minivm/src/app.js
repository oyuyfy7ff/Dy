/* MiniVM — แอปคอมพิวเตอร์จำลอง Linux (ใช้ตัวจำลอง x86 v86, BSD-2) */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const enc = new TextEncoder();

  // ---------- ไฟล์ประกอบ (ฝังใน build ไฟล์เดียว หรือโหลดจากโฟลเดอร์ตอนพัฒนา) ----------
  const PATHS = {
    'v86.wasm': '../vendor/v86/v86.wasm',
    'seabios.bin': '../vendor/v86/seabios.bin',
    'vgabios.bin': '../vendor/v86/vgabios.bin',
    'bzImage': '../images/bzImage',
    'initrd.gz': '../images/initrd.gz',
  };
  const cache = {};
  async function asset(name) {
    if (cache[name]) return cache[name];
    const emb = window.MINIVM_EMBED && window.MINIVM_EMBED[name];
    let buf;
    if (emb) {
      const bin = atob(emb);
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      buf = u.buffer;
      delete window.MINIVM_EMBED[name]; // คืนหน่วยความจำของสตริง base64
    } else {
      const r = await fetch(PATHS[name]);
      if (!r.ok) throw new Error('โหลด ' + name + ' ไม่ได้');
      buf = await r.arrayBuffer();
    }
    return (cache[name] = buf);
  }

  // ---------- ตั้งค่า (เก็บในเบราว์เซอร์ ถ้าใช้ไม่ได้ก็ไม่เป็นไร) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('minivm.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('minivm.' + k, JSON.stringify(v)); } catch (e) {} },
  };
  let ram = store.get('ram', 128);

  // ---------- IndexedDB สำหรับสถานะเครื่อง ----------
  function idb() {
    return new Promise((res, rej) => {
      let r;
      try { r = indexedDB.open('minivm', 1); } catch (e) { return rej(e); }
      r.onupgradeneeded = () => r.result.createObjectStore('states');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function dbOp(mode, fn) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction('states', mode);
      const q = fn(tx.objectStore('states'));
      tx.oncomplete = () => { db.close(); res(q && q.result); };
      tx.onerror = () => { db.close(); rej(tx.error); };
    });
  }
  const loadSlot = () => dbOp('readonly', (s) => s.get('slot1')).catch(() => null);
  const saveSlot = (v) => dbOp('readwrite', (s) => s.put(v, 'slot1'));

  async function gzip(buf, back) {
    if (typeof CompressionStream === 'undefined') return { data: new Blob([buf]), gz: false };
    const s = new Blob([buf]).stream().pipeThrough(back ? new DecompressionStream('gzip') : new CompressionStream('gzip'));
    return { data: await new Response(s).blob(), gz: true };
  }

  // ---------- UI ช่วยเหลือ ----------
  let toastT;
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms || 2600);
  }
  window.addEventListener('error', (e) => toast('เกิดข้อผิดพลาด: ' + (e.message || e)));
  window.addEventListener('unhandledrejection', (e) => toast('เกิดข้อผิดพลาด: ' + ((e.reason && e.reason.message) || e.reason)));
  const fmtSize = (n) => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  const fmtDate = (t) => { const d = new Date(t); return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }); };

  function setStatus(kind, txt) {
    $('#dot').className = 'dot ' + kind;
    $('#stTxt').textContent = txt;
  }

  // ---------- หน้าเปิดเครื่อง ----------
  function paintRam() { $$('#ramChips .chip').forEach((c) => c.classList.toggle('on', +c.dataset.ram === ram)); }
  $$('#ramChips .chip').forEach((c) => c.onclick = () => { ram = +c.dataset.ram; store.set('ram', ram); paintRam(); });
  paintRam();

  async function refreshResume() {
    const s = await loadSlot();
    const b = $('#btnResume');
    if (s) {
      b.classList.remove('hidden');
      b.querySelector('span').textContent = 'ทำต่อจากที่บันทึกไว้ (' + fmtDate(s.date) + ')';
      $('#saveInfo').textContent = 'บันทึกล่าสุด ' + fmtDate(s.date) + ' · ' + fmtSize(s.data.size);
    } else b.classList.add('hidden');
    return s;
  }
  refreshResume();

  $('#btnBoot').onclick = () => boot(null);
  $('#btnResume').onclick = async () => {
    const s = await loadSlot();
    if (!s) return;
    const raw = s.gz ? (await gzip(s.data, true)).data : s.data;
    ram = s.ram || ram;
    boot(await raw.arrayBuffer());
  };

  // ---------- เทอร์มินัล ----------
  const small = Math.min(innerWidth, innerHeight) < 500;
  const TermCls = window.Terminal.Terminal || window.Terminal;
  const term = new TermCls({
    fontFamily: "ui-monospace,'DejaVu Sans Mono','Roboto Mono',Menlo,Consolas,monospace",
    fontSize: small ? 13 : 15, lineHeight: 1.1, cursorBlink: true, scrollback: 3000, allowProposedApi: false,
    theme: { background: '#06090d', foreground: '#d8e1ea', cursor: '#3ddc97', selectionBackground: '#3ddc9755',
      green: '#3ddc97', brightGreen: '#6ff0b5', blue: '#5aa9ff', brightBlue: '#8cc4ff' },
  });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  let termOpened = false;

  let emu = null, emuReady = false, booted = false, view = 'term', ctrl = false;
  let outBuf = [], outPending = false, tail = '';

  function sendSerial(str) {
    if (!emu) return;
    emu.serial_send_bytes(0, enc.encode(str));
  }
  term.onData((d) => {
    if (ctrl && d.length === 1) {
      const c = d.toUpperCase().charCodeAt(0);
      if (c >= 64 && c < 96) d = String.fromCharCode(c - 64);
      setCtrl(false);
    }
    sendSerial(d);
  });

  let lastWs = '';
  function syncSize() {
    if (!termOpened || view !== 'term') return;
    try { fit.fit(); } catch (e) {}
    const ws = 'rows ' + term.rows + ' cols ' + term.cols;
    if (emu && emuReady && ws !== lastWs) {
      lastWs = ws;
      emu.create_file('/.winsize', enc.encode(ws)).catch(() => {});
    }
  }
  let rsT;
  window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { syncSize(); scaleScreen(); }, 120); });

  function flushOut() {
    outPending = false;
    if (!outBuf.length) return;
    const u = Uint8Array.from(outBuf);
    outBuf = [];
    term.write(u);
  }

  // ---------- บูต ----------
  let bootTimer, bootStart;
  function bootUi(msg) {
    $('#bootOv').classList.remove('hidden');
    $('#bootMsg').textContent = msg;
    $('#bootBar').style.width = '5%';
    bootStart = performance.now();
    clearInterval(bootTimer);
    bootTimer = setInterval(() => {
      const p = Math.min(92, 5 + (performance.now() - bootStart) / 60);
      $('#bootBar').style.width = p + '%';
      if (p > 30) $('#bootMsg').textContent = 'กำลังบูต Linux…';
    }, 200);
  }
  function bootDone() {
    if (booted) return;
    booted = true;
    clearInterval(bootTimer);
    $('#bootBar').style.width = '100%';
    setTimeout(() => $('#bootOv').classList.add('hidden'), 150);
    setStatus('run', 'ทำงาน · RAM ' + ram + ' MB');
    lastWs = '';
    syncSize();
    if (view === 'term') term.focus();
  }

  async function boot(state) {
    $('#home').classList.add('hidden');
    $('#vm').classList.remove('hidden');
    setStatus('boot', state ? 'กำลังกู้คืน' : 'กำลังบูต');
    bootUi('กำลังโหลดเครื่องจำลอง…');
    booted = false; tail = '';
    if (!termOpened) { term.open($('#term')); termOpened = true; }
    term.reset();
    fit.fit();

    const [wasm, bios, vga, kern, initrd] = await Promise.all(
      ['v86.wasm', 'seabios.bin', 'vgabios.bin', 'bzImage', 'initrd.gz'].map(asset));

    const opt = {
      wasm_fn: async (imports) => (await WebAssembly.instantiate(wasm, imports)).instance.exports,
      memory_size: ram * 1048576,
      vga_memory_size: 2 * 1048576,
      screen_container: $('#screen'),
      bios: { buffer: bios }, vga_bios: { buffer: vga },
      bzimage: { buffer: kern }, initrd: { buffer: initrd },
      cmdline: 'console=ttyS0 console=tty1 quiet tsc=reliable',
      filesystem: {},
      autostart: true,
      disable_speaker: true,
      disable_mouse: true,
    };
    if (state) opt.initial_state = { buffer: state };
    emuReady = false;
    emu = new V86(opt);
    window.__emu = emu; // ใช้ตอนทดสอบ
    emu.keyboard_set_enabled(view === 'screen');

    emu.add_listener('serial0-output-byte', (b) => {
      outBuf.push(b);
      if (!outPending) { outPending = true; requestAnimationFrame(flushOut); }
      if (!booted) {
        tail = (tail + String.fromCharCode(b)).slice(-40);
        if (/minivm.*# /.test(tail.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, ''))) bootDone();
      }
    });
    emu.add_listener('emulator-ready', () => { emuReady = true; lastWs = ''; syncSize(); });
    emu.add_listener('emulator-started', () => {
      if (state) {
        // สถานะที่กู้คืนมา: ให้ shell พิมพ์ prompt ใหม่
        $('#bootMsg').textContent = 'กู้คืนสถานะ…';
        setTimeout(() => { sendSerial('\n'); setTimeout(bootDone, 400); }, 300);
      }
    });
    emu.add_listener('screen-set-size', () => setTimeout(scaleScreen, 30));
  }

  // ความเร็ว CPU
  let lastIc = 0, lastT = 0, paused = false;
  setInterval(() => {
    if (!emu || !booted || paused) return;
    const ic = emu.get_instruction_counter(), t = performance.now();
    if (lastT) {
      const d = (ic - lastIc) >>> 0; // ตัวนับเป็น 32 บิต
      const mips = d / ((t - lastT) * 1000);
      $('#stTxt').title = mips.toFixed(1) + ' MIPS';
    }
    lastIc = ic; lastT = t;
  }, 1000);

  // ---------- หน้าจอ VGA ----------
  function scaleScreen() {
    const s = $('#screen');
    s.style.transform = '';
    const w = s.offsetWidth, h = s.offsetHeight;
    if (!w) return;
    const k = Math.min(1.6, ($('#screenWrap').clientWidth - 8) / w);
    s.style.transform = 'scale(' + k + ')';
    s.style.width = w + 'px';
    s.style.marginBottom = (h * k - h) + 'px';
    s.style.marginRight = (w * k - w) + 'px';
  }

  function setView(v) {
    view = v;
    $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.view === v));
    $('#termWrap').classList.toggle('hidden', v !== 'term');
    $('#screenWrap').classList.toggle('hidden', v !== 'screen');
    if (emu) emu.keyboard_set_enabled(v === 'screen');
    if (v === 'term') { syncSize(); term.focus(); } else { term.blur(); scaleScreen(); }
  }
  $$('.tab').forEach((t) => t.onclick = () => setView(t.dataset.view));

  // แป้นพิมพ์มือถือสำหรับหน้าจอ VGA
  const SC = { esc: [0x01], tab: [0x0f], enter: [0x1c], bs: [0x0e], up: [0xe0, 0x48], down: [0xe0, 0x50], left: [0xe0, 0x4b], right: [0xe0, 0x4d] };
  function scTap(codes) {
    const up = codes.length === 2 ? [0xe0, codes[1] | 0x80] : [codes[0] | 0x80];
    emu.keyboard_send_scancodes(codes.concat(up));
  }
  function vgaText(t) {
    if (!emu) return;
    if (ctrl) { emu.keyboard_send_scancodes([0x1d]); emu.keyboard_send_text(t); emu.keyboard_send_scancodes([0x9d]); setCtrl(false); }
    else emu.keyboard_send_text(t);
  }
  const kb = $('#phoneKb');
  const openKb = () => { kb.value = ''; kb.focus(); };
  $('#btnKb').onclick = openKb;
  $('#screenWrap').addEventListener('click', (e) => { if (e.target.id !== 'btnKb') openKb(); });
  const KMAP = { Enter: 'enter', Backspace: 'bs', Tab: 'tab', Escape: 'esc', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  kb.addEventListener('keydown', (e) => {
    if (!emu) return;
    if (KMAP[e.key]) { e.preventDefault(); scTap(SC[KMAP[e.key]]); }
    else if (e.ctrlKey && e.key.length === 1) { e.preventDefault(); setCtrl(true); vgaText(e.key.toLowerCase()); }
  });
  kb.addEventListener('beforeinput', (e) => {
    if (!emu) return;
    if (e.inputType === 'deleteContentBackward') { e.preventDefault(); scTap(SC.bs); }
    else if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); scTap(SC.enter); }
  });
  kb.addEventListener('input', () => { if (kb.value) { vgaText(kb.value); kb.value = ''; } });

  // ---------- แถบปุ่มพิเศษ ----------
  const TSEQ = { esc: '\x1b', tab: '\t', up: '\x1b[A', down: '\x1b[B', right: '\x1b[C', left: '\x1b[D', cc: '\x03' };
  function setCtrl(on) { ctrl = on; $('#kCtrl').classList.toggle('on', on); }
  $$('#keys .k').forEach((b) => {
    b.addEventListener('pointerdown', (e) => e.preventDefault()); // ไม่ให้แป้นพิมพ์มือถือหุบ
    b.onclick = () => {
      if (!emu) return;
      const k = b.dataset.k, t = b.dataset.t;
      if (k === 'ctrl') return setCtrl(!ctrl);
      if (view === 'term') {
        if (t) term.input ? term.input(t) : sendSerial(t);
        else sendSerial(TSEQ[k]);
        if (k !== 'ctrl' && !t) setCtrl(false);
      } else {
        if (t) vgaText(t);
        else if (k === 'cc') emu.keyboard_send_scancodes([0x1d, 0x2e, 0xae, 0x9d]);
        else { scTap(SC[k]); setCtrl(false); }
      }
    };
  });

  // ---------- เมนู ----------
  function openSheet() { $('#scrim').classList.remove('hidden'); $('#sheet').classList.remove('hidden'); listFiles(); refreshResume(); }
  function closeSheet() { $('#scrim').classList.add('hidden'); $('#sheet').classList.add('hidden'); if (view === 'term') term.focus(); }
  $('#btnMenu').onclick = openSheet;
  $('#scrim').onclick = closeSheet;

  $('#mPause').onclick = () => {
    if (!emu) return;
    paused = !paused;
    if (paused) { emu.stop(); setStatus('pause', 'หยุดชั่วคราว'); }
    else { emu.run(); setStatus('run', 'ทำงาน · RAM ' + ram + ' MB'); lastT = 0; }
    $('#mPause .x').firstChild.textContent = paused ? 'ทำงานต่อ' : 'หยุดชั่วคราว';
    closeSheet();
  };
  $('#mSave').onclick = async () => {
    if (!emu || !booted) return;
    closeSheet();
    toast('กำลังบันทึก…', 60000);
    const wasRun = emu.is_running();
    if (wasRun) emu.stop();
    try {
      const st = await emu.save_state();
      const z = await gzip(st);
      await saveSlot({ data: z.data, gz: z.gz, date: Date.now(), ram });
      toast('บันทึกแล้ว (' + fmtSize(z.data.size) + ')');
    } catch (e) {
      toast('บันทึกไม่สำเร็จ: ' + (e.message || e));
    }
    if (wasRun && !paused) emu.run();
  };
  $('#mRestart').onclick = async () => {
    if (!emu) return;
    closeSheet();
    setStatus('boot', 'กำลังรีสตาร์ท');
    bootUi('กำลังรีสตาร์ท…');
    // เก็บไฟล์ในโฟลเดอร์แชร์ (ชั้นบนสุด) ไว้ แล้วเปิดเครื่องใหม่
    const keep = [];
    try {
      for (const n of emu.fs9p.read_dir('/') || []) {
        try { keep.push([n, await emu.read_file('/' + n)]); } catch (e) {}
      }
    } catch (e) {}
    await powerOff();
    await boot(null);
    if (keep.length) emu.add_listener('emulator-ready', () => keep.forEach(([n, d]) => emu.create_file('/' + n, d).catch(() => {})));
  };
  async function powerOff() {
    if (emu) { const e = emu; emu = null; try { await e.destroy(); } catch (x) {} }
    booted = false; paused = false; emuReady = false;
    $('#mPause .x').firstChild.textContent = 'หยุดชั่วคราว';
    $('#screen').innerHTML = '<div></div><canvas></canvas>';
  }
  $('#mOff').onclick = async () => {
    closeSheet();
    await powerOff();
    $('#vm').classList.add('hidden');
    $('#home').classList.remove('hidden');
    refreshResume();
  };

  // ---------- โฟลเดอร์แชร์ ----------
  function listFiles() {
    const box = $('#files');
    box.innerHTML = '';
    const fs = emu && emu.fs9p;
    let names = [];
    try { names = (fs && fs.read_dir('/')) || []; } catch (e) {}
    names = names.filter((n) => n[0] !== '.').sort();
    if (!names.length) { box.innerHTML = '<div class="empty">ยังไม่มีไฟล์ — ในเครื่องลองพิมพ์ <code>echo hi &gt; share/a.txt</code></div>'; return; }
    for (const n of names) {
      let size = 0, dir = false;
      try {
        const p = fs.SearchPath('/' + n), ino = fs.GetInode(p.id);
        size = ino.size || 0; dir = fs.IsDirectory ? fs.IsDirectory(p.id) : ((ino.mode & 0xf000) === 0x4000);
      } catch (e) {}
      const row = document.createElement('div');
      row.className = 'fi';
      row.innerHTML = '<span class="n"></span><span class="z"></span>';
      row.querySelector('.n').textContent = (dir ? '📁 ' : '') + n;
      row.querySelector('.z').textContent = dir ? 'โฟลเดอร์' : fmtSize(size);
      if (!dir) {
        const b = document.createElement('button');
        b.textContent = 'ดาวน์โหลด';
        b.onclick = async () => {
          const d = await emu.read_file('/' + n);
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([d]));
          a.download = n;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        };
        row.appendChild(b);
      }
      box.appendChild(row);
    }
  }
  $('#mUpload').onclick = () => $('#fileIn').click();
  $('#fileIn').onchange = async (e) => {
    const fl = Array.from(e.target.files || []);
    for (const f of fl) {
      const name = f.name.replace(/[\/\x00]/g, '_');
      await emu.create_file('/' + name, new Uint8Array(await f.arrayBuffer()));
    }
    e.target.value = '';
    if (fl.length) toast('ส่งแล้ว ' + fl.length + ' ไฟล์ → /root/share');
    listFiles();
  };

  window.MiniVM = { boot, setView, toast };
})();
