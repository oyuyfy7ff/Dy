// ไอคอน SVG ที่วาดเอง (ใช้ได้ออฟไลน์ ไม่พึ่ง emoji ของระบบ)
(function () {
  'use strict';
  const IH = (window.IH = window.IH || {});
  const P = {
    money: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.6-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.9-2.8 2.1 0 2.8 5.8 1.5 5.8 4.3 0 1.2-1.3 2.1-3 2.1-1.3 0-2.4-.6-3-1.5M12 6v1.8M12 16.3V18"/>',
    food: '<path d="M12 21V8M12 12c-2.5 0-4-1.6-4-4 2.5 0 4 1.6 4 4zM12 12c2.5 0 4-1.6 4-4-2.5 0-4 1.6-4 4zM12 16.5c-2.5 0-4-1.6-4-4 2.5 0 4 1.6 4 4zM12 16.5c2.5 0 4-1.6 4-4-2.5 0-4 1.6-4 4zM12 8c-1-1-1.2-2.6 0-4.5 1.2 1.9 1 3.5 0 4.5z"/>',
    metal: '<path d="M3.5 17.5l3-8h11l3 8z"/><path d="M8 9.5l1.5-4h5l1.5 4"/>',
    oil: '<path d="M12 3.5c3.2 4 5.5 7.2 5.5 10a5.5 5.5 0 0 1-11 0c0-2.8 2.3-6 5.5-10z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    swords: '<path d="M14.5 17.5L3.5 6.5V3.5h3l11 11M13 19l6-6M16 16l4 4M19 21l2-2M9.5 14.5l-6 6M6.5 17.5l-2-2M14.5 6.5l3-3h3v3l-3 3"/>',
    build: '<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M9.5 21v-6h5v6"/>',
    army: '<path d="M4 13a8 8 0 0 1 16 0v1.5H4z"/><path d="M2.5 14.5h19M9 9.5l3-2 3 2"/><path d="M7 14.5v3.5M17 14.5v3.5"/>',
    strike: '<path d="M14.5 4.5c3-1.5 5-1 5-1s.5 2-1 5L12 15l-3-3z"/><path d="M9 12l-4-.5 3-3 4 .5M12 15l.5 4 3-3-.5-4M7.5 16.5L4 20"/>',
    diplo: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    star: '<path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.1 6-.8z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    select: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="2.5"/>',
    box: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 3"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    idle: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    save: '<path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    load: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    home: '<path d="M4 11l8-6.5 8 6.5M6 9.5V20h12V9.5"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.5 2.4c-.6.3-1 .8-1 1.5v.6M12 16.8v.2"/>',
    shield: '<path d="M12 3l7.5 3v6c0 4.5-3.2 7.8-7.5 9-4.3-1.2-7.5-4.5-7.5-9V6z"/>',
    peace: '<path d="M7 13.5l3 3 7-8M3.5 12a8.5 8.5 0 1 0 17 0 8.5 8.5 0 0 0-17 0"/>',
    deselect: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 8.5l7 7"/>',
    drone: '<path d="M12 9v6M9 12h6"/><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8 8l2.5 2.5M16 8l-2.5 2.5M8 16l2.5-2.5M16 16l-2.5-2.5"/>',
  };
  const F = {
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    play1: '<path d="M7 5l11 7-11 7z"/>',
    play2: '<path d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/>',
    play3: '<path d="M1.5 6l7 6-7 6zM8.5 6l7 6-7 6zM15.5 6l7 6-7 6z"/>',
    crest: '<path d="M12 2.5l8 3.2v6.1c0 4.8-3.4 8.3-8 9.7-4.6-1.4-8-4.9-8-9.7V5.7z"/>',
  };
  IH.icon = (n, cls) => {
    if (F[n]) return `<svg class="i ${cls || ''}" viewBox="0 0 24 24" style="fill:currentColor;stroke:none">${F[n]}</svg>`;
    return `<svg class="i ${cls || ''}" viewBox="0 0 24 24">${P[n] || ''}</svg>`;
  };
})();
