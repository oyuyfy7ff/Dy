// โค้ดที่รันในหน้า render.html: จัดท่า + เรนเดอร์สไปรต์
window.RIG = (() => {
  const { THREE, gltf, scene, renderer, cam, weaponMesh, PXM, V, SkeletonUtils } = window.T;
  // สีตามชิ้นเมช: ชุด / อุปกรณ์ / ผิว / หน้า / หมวก / แว่น
  const KITS = [
    { Swat_Legs_1: '#7b8754', Swat_Legs_2: '#56603c', Swat_Feet: '#3b3328', Swat_Body_1: '#7f8b57', Swat_Body_2: '#5b653f', Swat_Body_3: '#c99a74', Swat_Head_1: '#56603c', Swat_Head_2: '#66734a', Swat_Head_3: '#c99a74' },
    { Swat_Legs_1: '#c2ab7a', Swat_Legs_2: '#8c7a52', Swat_Feet: '#4a3a2a', Swat_Body_1: '#c8b282', Swat_Body_2: '#8f7d55', Swat_Body_3: '#b88a64', Swat_Head_1: '#8c7a52', Swat_Head_2: '#a08c5e', Swat_Head_3: '#b88a64' },
  ];
  const actors = {};
  function actor(side) {
    if (actors[side]) return actors[side];
    const root = SkeletonUtils.clone(gltf.scene);
    root.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material.clone(); const c = KITS[side][o.name]; if (c) m.color.set(c); m.roughness = 0.9; m.metalness = 0; m.emissive && m.emissive.set(0); o.material = m; }
    });
    root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root, true), h = box.max.y - box.min.y; root.scale.setScalar(1.8 / h);
    const holder = new THREE.Group(); holder.add(root); scene.add(holder);
    const mixer = new THREE.AnimationMixer(root), bones = {};
    root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const a = { side, root, holder, mixer, bones, weapon: null, wkind: null };
    actors[side] = a; return a;
  }
  function clip(name) { return gltf.animations.find((c) => c.name.endsWith('|' + name)); }
  // ท่า: anim = ชื่อคลิป, t = เวลา, rot = หมุนข้อต่อเพิ่ม (องศา x,y,z ในแกนท้องถิ่นของกระดูก), y = เลื่อนตัวลง
  function setPose(a, pose) {
    a.mixer.stopAllAction();
    const c = clip(pose.anim || 'Idle_Gun_Pointing'); const act = a.mixer.clipAction(c); act.play(); a.mixer.setTime(pose.t || 0);
    a.root.updateMatrixWorld(true);
    for (const [bn, r] of Object.entries(pose.rot || {})) { const b = a.bones[bn]; if (!b) continue; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...r.map((d) => (d * Math.PI) / 180), 'XYZ')); b.quaternion.multiply(q); }
    a.root.position.y = pose.y || 0; a.root.rotation.x = ((pose.pitch || 0) * Math.PI) / 180;
    a.root.updateMatrixWorld(true);
  }
  function setWeapon(a, kind, grip) {
    if (a.weapon) { a.weapon.parent.remove(a.weapon); a.weapon = null; }
    if (!kind) return;
    const w = weaponMesh(kind), g = new THREE.Group(); g.add(w);
    const hand = a.bones[grip.bone || 'Wrist.R']; hand.add(g);
    const s = 1 / a.root.scale.x / (hand.parent ? 1 : 1);
    g.position.set(...grip.pos); g.rotation.set(...grip.rot.map((d) => (d * Math.PI) / 180)); g.scale.setScalar(grip.scale || 1);
    a.weapon = g;
  }
  function render(a, fa, scale, size) {
    for (const k in actors) actors[k].holder.visible = actors[k] === a;
    a.holder.rotation.y = Math.PI / 2 - fa;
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
  return { actor, setPose, setWeapon, render, clip };
})();
