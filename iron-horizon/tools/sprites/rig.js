// โค้ดที่รันในหน้า render.html: จัดท่า + เรนเดอร์สไปรต์
window.RIG = (() => {
  const { THREE, gltf, scene, renderer, cam, weaponMesh, PXM, V, SkeletonUtils } = window.T;
  // สีตามชิ้นเมช: ชุด / อุปกรณ์ / ผิว / หน้า / หมวก / แว่น
  const KITS = [
    { Swat_Legs_1: '#7b8754', Swat_Legs_2: '#56603c', Swat_Feet: '#3b3328', Swat_Body_1: '#7f8b57', Swat_Body_2: '#5b653f', Swat_Body_3: '#c99a74', Swat_Head_1: '#56603c', Swat_Head_2: '#66734a', Swat_Head_3: '#c99a74' },
    { Swat_Legs_1: '#c2ab7a', Swat_Legs_2: '#8c7a52', Swat_Feet: '#4a3a2a', Swat_Body_1: '#c8b282', Swat_Body_2: '#8f7d55', Swat_Body_3: '#b88a64', Swat_Head_1: '#8c7a52', Swat_Head_2: '#a08c5e', Swat_Head_3: '#b88a64' },
  ];
  const actors = {};
  function actor(side, key) {
    const id = side + '_' + (key || 'a');
    if (actors[id]) return actors[id];
    const root = SkeletonUtils.clone(gltf.scene);
    root.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material.clone(); const c = KITS[side][o.name]; if (c) m.color.set(c); m.roughness = 0.9; m.metalness = 0; m.emissive && m.emissive.set(0); o.material = m; }
    });
    root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root, true), h = box.max.y - box.min.y; root.scale.setScalar(1.8 / h);
    const holder = new THREE.Group(); holder.add(root); scene.add(holder);
    const mixer = new THREE.AnimationMixer(root), bones = {};
    root.traverse((o) => { if (o.isBone || /_end$/.test(o.name)) { bones[o.name] = o; bones[o.name.replace(/([LR])$/, '.$1')] = o; bones[o.name.replace(/([LR])_end$/, '.$1_end')] = o; } });
    const a = { side, root, holder, mixer, bones, extras: [] };
    actors[id] = a; return a;
  }
  function clip(name) { return gltf.animations.find((c) => c.name.endsWith('|' + name)); }
  // ท่า: anim = ชื่อคลิป, t = เวลา, rot = หมุนข้อต่อเพิ่ม (องศา x,y,z ในแกนท้องถิ่นของกระดูก), y = เลื่อนตัวลง
  function setPose(a, pose) {
    clearExtras(a); a.holder.rotation.set(0, 0, 0); a.holder.position.set(0, 0, 0); a.holder.updateMatrixWorld(true);
    a.mixer.stopAllAction();
    const c = clip(pose.anim || 'Idle_Gun_Pointing'); const act = a.mixer.clipAction(c); act.play(); a.mixer.setTime(pose.t || 0);
    a.root.updateMatrixWorld(true);
    for (const [bn, r] of Object.entries(pose.rot || {})) { const b = a.bones[bn]; if (!b) continue; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...r.map((d) => (d * Math.PI) / 180), 'XYZ')); b.quaternion.multiply(q); }
    a.root.position.set(pose.x || 0, pose.y || 0, pose.z || 0); a.root.rotation.set(((pose.pitch || 0) * Math.PI) / 180, ((pose.yaw || 0) * Math.PI) / 180, ((pose.roll || 0) * Math.PI) / 180);
    a.root.updateMatrixWorld(true);
  }
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const wpos = (b) => b.getWorldPosition(new THREE.Vector3());
  // หมุนกระดูก b ให้ปลาย (ตำแหน่งกระดูกลูก c) ชี้ไปที่ target (พิกัดโลก)
  function point(b, c, target) {
    b.updateWorldMatrix(true, true);
    const bp = wpos(b), cur = wpos(c).sub(bp).normalize(), des = target.clone().sub(bp).normalize();
    const qw = new THREE.Quaternion().setFromUnitVectors(cur, des), bw = b.getWorldQuaternion(new THREE.Quaternion());
    const pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.copy(pw.invert().multiply(qw.multiply(bw))); b.updateWorldMatrix(true, true);
  }
  // IK สองท่อน (ต้นแขน-ปลายแขน / ต้นขา-หน้าแข้ง) pole = ทิศที่ข้อศอก/เข่าพับไป
  function ik(a, up, lo, end, T, pole) {
    const U = a.bones[up], Lb = a.bones[lo], E = a.bones[end];
    U.updateWorldMatrix(true, true);
    const S = wpos(U), l1 = wpos(Lb).distanceTo(S), l2 = wpos(E).distanceTo(wpos(Lb));
    const toT = T.clone().sub(S), dist = Math.min(Math.max(toT.length(), 0.02), l1 + l2 - 1e-3), dir = toT.normalize();
    const aa = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - aa * aa));
    const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const elbow = S.clone().addScaledVector(dir, aa).addScaledVector(p, h);
    point(U, Lb, elbow); point(Lb, E, S.clone().addScaledVector(dir, dist));
  }
  // วางอาวุธ: O = ท้ายอาวุธ, d = ทิศไปปากกระบอก (พิกัด holder = โลกเมื่อยังไม่หมุน)
  const GRIP = { m4: [0.33, 0.6], ak: [0.31, 0.63], m249: [0.31, 0.66], pkm: [0.3, 0.72], at4: [0.47, 0.75], rpg: [0.47, 0.6] };
  function placeWeapon(a, kind, O, d, hands) {
    d = d.clone().normalize(); const right = d.clone().cross(v3(0, 1, 0)); if (right.length() < 1e-3) right.set(1, 0, 0); right.normalize();
    const up = right.clone().cross(d).normalize();
    const w = weaponMesh(kind); w.matrixAutoUpdate = false;
    w.matrix.makeBasis(d, up, right).setPosition(O); a.holder.add(w); a.extras.push(w);
    if (hands !== false) {
      const [gx, hx] = GRIP[kind];
      const gR = O.clone().addScaledVector(d, gx).addScaledVector(up, -0.09), gL = O.clone().addScaledVector(d, hx).addScaledVector(up, -0.04);
      const side = right.clone();
      ik(a, 'UpperArm.R', 'LowerArm.R', 'Wrist.R', gR, side.clone().multiplyScalar(-1).add(v3(0, -1, 0)));
      ik(a, 'UpperArm.L', 'LowerArm.L', 'Wrist.L', gL, side.clone().add(v3(0, -1.2, 0)));
    }
    return { O, d, up, right };
  }
  function clearExtras(a) { for (const e of a.extras) e.parent.remove(e); a.extras = []; }
  function setWeapon(a, kind, grip) {
    if (a.weapon) { a.weapon.parent.remove(a.weapon); a.weapon = null; }
    if (!kind) return;
    const w = weaponMesh(kind), g = new THREE.Group(); g.add(w);
    const hand = a.bones[grip.bone || 'Wrist.R']; hand.add(g);
    const s = 1 / a.root.scale.x / (hand.parent ? 1 : 1);
    g.position.set(...grip.pos); g.rotation.set(...grip.rot.map((d) => (d * Math.PI) / 180)); g.scale.setScalar(grip.scale || 1);
    a.weapon = g;
  }
  function render(a, fa, scale, size, others) {
    const list = [a].concat(others || []);
    for (const k in actors) actors[k].holder.visible = list.includes(actors[k]);
    a.holder.rotation.y = Math.PI / 2 - fa;
    for (const o of others || []) { o.holder.rotation.y = a.holder.rotation.y + (o.yaw || 0); o.holder.position.copy(o.offset || new THREE.Vector3()).applyAxisAngle(new THREE.Vector3(0, 1, 0), a.holder.rotation.y); }
    const W = size[0] * scale, H = size[1] * scale; renderer.setPixelRatio(1); renderer.setSize(W, H);
    const ppm = PXM * scale, hw = W / 2 / ppm, hh = H / 2 / ppm;
    Object.assign(cam, { left: -hw, right: hw, top: hh, bottom: -hh }); cam.updateProjectionMatrix();
    const target = new THREE.Vector3(0, 0, 0);
    cam.position.copy(target).addScaledVector(V, 20); cam.up.set(0, 1, 0); cam.lookAt(target);
    // เลื่อนกล้องให้จุดเท้า (0,0,0) อยู่ที่ 50% x, 80% y
    cam.updateMatrixWorld(); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    cam.position.addScaledVector(up, (0.3 * H) / ppm); cam.updateMatrixWorld();
    renderer.render(scene, cam);
    return { url: renderer.domElement.toDataURL('image/png'), ax: W / 2, ay: H * 0.8, w: W, h: H };
  }
  return { actor, setPose, setWeapon, render, clip, ik, point, placeWeapon, clearExtras, wpos, v3 };
})();
