// สร้างสไปรต์ทั้งหมด -> sprites.json
module.exports = { fn: () => {
  const out = {}, KEYS = Object.keys(POSES.P);
  const crop = (r, sc) => {
    const src = window.T.renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(c.width - 1, x1 + 1); y1 = Math.min(c.height - 1, y1 + 1);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0);
    return { u: o.toDataURL('image/png'), ax: r.ax - x0, ay: r.ay - y0, s: sc };
  };
  const shot = (side, key, fa, sc, size) => {
    const a = RIG.actor(side); POSES.build(a, key, side); let others;
    if (key === 'pull') { const v = RIG.actor(side, 'v'); POSES.build(v, 'down', side); v.offset = new window.T.THREE.Vector3(0.05, 0, 0.95); v.yaw = Math.PI / 2; others = [v]; }
    const r = RIG.render(a, fa, sc, size || [72, 72], others); return crop(r, sc);
  };
  for (const side of [0, 1]) for (const key of KEYS) {
    for (let k = 0; k < 8; k++) out[`${side}|${key}|${k}`] = shot(side, key, (k * Math.PI) / 4, 1);
    out[`${side}|${key}|h`] = shot(side, key, -0.35, 3);
  }
  for (let k = 0; k < 8; k++) out[`0|stand_rifle|d${k}`] = shot(0, 'stand_rifle', (k * Math.PI) / 4, 2);
  return [{ url: 'data:,' + encodeURIComponent(JSON.stringify(out)) }];
} };
