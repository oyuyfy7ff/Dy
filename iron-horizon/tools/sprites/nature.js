// ต้นไม้/หิน 3 มิติ (Quaternius Stylized Nature MegaKit, CC0): โหลด ปรับขนาดจริง ทำความเสียหายตรงจุดที่โดน แล้วเรนเดอร์เป็นสไปรต์
window.NATURE = (() => {
  const { THREE, GLTFLoader, scene, renderer, cam, PXM, V } = window.T;
  const loader = new GLTFLoader(), cache = {};
  // ความสูงจริง (เมตร)
  const H = { 'common-tree-1': 8.5, 'common-tree-3': 7.5, 'common-tree-5': 7, 'pine-4': 10, 'pine-5': 8, 'twisted-tree-1': 7, 'dead-tree-1': 7, 'bush-common': 1.3, 'bush-common-flowers': 1.2, 'rock-medium-1': 1.1, 'rock-medium-2': 0.9, 'rock-medium-3': 1.2 };
  // สีวัสดุ (ไฟล์ไม่มีภาพลาย มีแค่สีเงาที่จุดยอด) — ลงสีให้เข้ากับฉาก
  const COL = { Bark_NormalTree: '#94735a', Bark_TwistedTree: '#86684e', Bark_DeadTree: '#7d6e5e', Leaves_NormalTree: '#6f9e46', Leaves_TwistedTree: '#84a64a', Leaves_Pine: '#3e7042', Flowers: '#d8c860', Rocks: '#8c877c' };
  async function load(name) {
    if (cache[name]) return cache[name];
    const g = await loader.loadAsync('./nature/' + name + '.glb');
    const root = g.scene; root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), h = box.max.y - box.min.y, s = H[name] / h;
    // รวมเป็นเมชเดียวต่อวัสดุ ในพิกัดโลก (ฐานที่ y=0, กลางที่ x=z=0)
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, parts = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); geo.translate(-cx, -box.min.y, -cz); geo.scale(s, s, s);
      if (geo.groups.length && mats.length > 1) for (const gr of geo.groups) parts.push({ geo, mat: mats[gr.materialIndex], start: gr.start, count: gr.count });
      else parts.push({ geo, mat: mats[0], start: 0, count: geo.index ? geo.index.count : geo.attributes.position.count });
    });
    cache[name] = { parts, height: H[name] };
    return cache[name];
  }
  // สร้างกลุ่มเมชจากโมเดล + ความเสียหาย
  // dmg: { holes: [{p:[x,y,z] (ม., y=ขึ้น), r}], snap: {y, dir:[x,z]} , burnt }
  function build(model, dmg, tint) {
    dmg = dmg || {}; const g = new THREE.Group();
    const inHole = (x, y, z) => (dmg.holes || []).some((h) => Math.hypot(x - h.p[0], (y - h.p[1]) * 0.9, z - h.p[2]) < h.r);
    for (const pt of model.parts) {
      const src = pt.geo, pos = src.attributes.position, idx = src.index, nor = src.attributes.normal;
      const keep = [], fall = [], stub = [];
      const leaves = /Leaves|Flowers/.test(pt.mat.name);
      for (let t = pt.start; t < pt.start + pt.count; t += 3) {
        const ia = idx ? idx.getX(t) : t, ib = idx ? idx.getX(t + 1) : t + 1, ic = idx ? idx.getX(t + 2) : t + 2;
        const cx = (pos.getX(ia) + pos.getX(ib) + pos.getX(ic)) / 3, cy = (pos.getY(ia) + pos.getY(ib) + pos.getY(ic)) / 3, cz = (pos.getZ(ia) + pos.getZ(ib) + pos.getZ(ic)) / 3;
        const vin = (i) => inHole(pos.getX(i), pos.getY(i), pos.getZ(i));
        if (inHole(cx, cy, cz) || (leaves && (vin(ia) || vin(ib) || vin(ic)))) { if (!leaves) fall.push(ia, ib, ic); continue; }
        if (dmg.burnt && leaves && ((Math.imul((t / 3) | 0, 2654435761) >>> 0) % 100) < 96) continue;
        if (dmg.snap && cy > dmg.snap.y) { fall.push(ia, ib, ic); continue; }
        keep.push(ia, ib, ic);
      }
      const mk = (list, xf) => {
        if (!list.length) return null;
        const p = [], n = [], cl = [], uv = [], col = src.attributes.color, tuv = src.attributes.uv;
        for (const i of list) { const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)), nn = new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)); if (xf) { v.applyMatrix4(xf); nn.transformDirection(xf); } p.push(v.x, v.y, v.z); n.push(nn.x, nn.y, nn.z); if (col) cl.push(col.getX(i), col.getY(i), col.getZ(i)); if (tuv) uv.push(tuv.getX(i), tuv.getY(i)); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        if (col) geo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); if (tuv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        const m = pt.mat.clone(); m.side = THREE.DoubleSide; m.roughness = 0.9; m.metalness = 0; if (COL[pt.mat.name]) m.color.set(COL[pt.mat.name]);
        if (dmg.burnt) m.color.multiplyScalar(leaves ? 0.45 : 0.35).lerp(new THREE.Color(0x3a2a1a), 0.4);
        if (tint && leaves) m.color.offsetHSL(tint[0], tint[1], tint[2]);
        const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
      };
      const a = mk(keep); if (a) g.add(a);
      // ส่วนที่หัก: ต้นทั้งต้นเหนือจุดหักล้มลงพื้น / กิ่งที่โดนหล่นข้างๆ
      if (dmg.snap && fall.length) {
        const d = dmg.snap.dir, ang = Math.atan2(d[1], d[0]), xf = new THREE.Matrix4();
        const toPivot = new THREE.Matrix4().makeTranslation(0, -dmg.snap.y, 0), rot = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang)).normalize(), -Math.PI / 2 + 0.06), back = new THREE.Matrix4().makeTranslation(0, dmg.snap.y * 0.35 + 0.25, 0);
        xf.multiply(back).multiply(rot).multiply(toPivot);
        const b = mk(fall, xf); if (b) g.add(b);
      } else if (fall.length) {
        const h = dmg.holes[0], xf = new THREE.Matrix4().makeTranslation(h.p[0] * 0.4, -h.p[1] + 0.3, h.p[2] * 0.4).multiply(new THREE.Matrix4().makeRotationZ(1.2));
        const b = mk(fall, xf); if (b) g.add(b);
      }
    }
    return g;
  }
  let current = null;
  function show(objs) {
    if (current) scene.remove(current);
    current = new THREE.Group(); for (const o of objs) { const gg = o.g; gg.position.set(o.x || 0, 0, o.z || 0); gg.rotation.y = o.ry || 0; current.add(gg); }
    scene.add(current);
  }
  function hideActors() { scene.traverse((o) => { if (o.userData && o.userData.actor) o.visible = false; }); }
  function render(scale, size, center) {
    const W = size[0] * scale, Hh = size[1] * scale; renderer.setPixelRatio(1); renderer.setSize(W, Hh);
    const ppm = PXM * scale, hw = W / 2 / ppm, hh = Hh / 2 / ppm;
    Object.assign(cam, { left: -hw, right: hw, top: hh, bottom: -hh }); cam.updateProjectionMatrix();
    cam.position.set(0, 0, 0).addScaledVector(V, 40); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); cam.position.addScaledVector(up, ((center || 0.3) * Hh) / ppm); cam.updateMatrixWorld();
    renderer.render(scene, cam);
    const marks = (window.__marks || []).map((m) => { const v = new THREE.Vector3(...m.p).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * Hh, r: m.r * ppm }; });
    return { url: renderer.domElement.toDataURL('image/png'), ax: W / 2, ay: Hh * (0.5 + (center || 0.3)), w: W, h: Hh, marks };
  }
  return { load, build, show, render, H };
})();
