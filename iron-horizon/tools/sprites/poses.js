// ท่าทหาร (พิกัดโมเดล: x = ซ้าย, y = ขึ้น, z = หน้า; หน่วยเมตร)
window.POSES = (() => {
  const { THREE } = window.T; const { setPose, ik, point, placeWeapon, wpos, v3, actor, clip } = RIG;
  const WK = [{ rifle: 'm4', mg: 'm249', at: 'at4' }, { rifle: 'ak', mg: 'pkm', at: 'rpg' }];
  const B = (a, n) => wpos(a.bones[n]);
  // ขา: IK ถึงปลายหน้าแข้ง แล้วย้ายกระดูกเท้า (แยกจากโซ่ขา) ไปต่อที่ปลายหน้าแข้ง
  const legs = (a, fl, fr, pole) => {
    for (const [S, T] of [['L', fl], ['R', fr]]) {
      const foot = a.bones['Foot.' + S], q0 = foot.getWorldQuaternion(new THREE.Quaternion());
      ik(a, 'UpperLeg.' + S, 'LowerLeg.' + S, 'LowerLeg.' + S + '_end', T, pole || v3(0, 0, 1));
      const e = wpos(a.bones['LowerLeg.' + S + '_end']);
      foot.position.copy(foot.parent.worldToLocal(e));
      const pq = foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); foot.quaternion.copy(pq.multiply(q0)); foot.updateWorldMatrix(true, true);
    }
  };
  const lookFwd = (a, up) => { const h = B(a, 'Head'); point(a.bones.Head, a.bones.Head_end, h.clone().add(v3(0, up === undefined ? 1 : up, 0.35))); };
  const aimFrom = (a, kind, d, raise) => { const sh = B(a, 'UpperArm.R'); const O = sh.clone().add(v3(0.03, (raise || 0) - 0.04, -0.06)); return placeWeapon(a, kind, O, d); };
  const bipod = (a, w, len) => { // ขาทรายสองขา จากใต้ลำกล้องลงพื้น
    const top = w.O.clone().addScaledVector(w.d, len * 0.86).addScaledVector(w.up, -0.03);
    for (const s of [-1, 1]) { const foot = top.clone().addScaledVector(w.right, s * 0.13).addScaledVector(w.d, 0.06); foot.y = 0.0;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, top.distanceTo(foot), 5), new THREE.MeshStandardMaterial({ color: 0x1e1f1f, roughness: 0.6 }));
      m.position.copy(top).add(foot).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(v3(0, 1, 0), top.clone().sub(foot).normalize()); m.castShadow = true; a.holder.add(m); a.extras.push(m); }
  };
  const slung = (a, kind, prone) => {
    if (prone) { const c = B(a, 'Chest'); return placeWeapon(a, kind, c.clone().add(v3(0.1, 0.16, -0.55)), v3(-0.15, 0.02, 1), false); }
    const h = B(a, 'Hips'); return placeWeapon(a, kind, h.clone().add(v3(-0.14, -0.05, -0.2)), v3(0.4, 1, -0.05), false);
  };
  // เท้าชี้ตามแนวหน้าแข้งและกดลงพื้น (ท่าหมอบ)
  const flatFeet = (a) => { for (const S of ['L', 'R']) { const f = a.bones['Foot.' + S], fe = a.bones['Foot.' + S + '_end']; if (!fe) continue; const kn = B(a, 'LowerLeg.' + S), en = B(a, 'LowerLeg.' + S + '_end'); const dir = en.clone().sub(kn).normalize(); const fp = wpos(f); point(f, fe, fp.clone().addScaledVector(dir, 0.6).add(v3(0, -0.35, 0))); } };
  const LEN = { m4: 0.84, ak: 0.943, m249: 1.04, pkm: 1.17, at4: 1.02, rpg: 1.43 };
  const P = {
    stand_rifle: (a, s) => { setPose(a, { anim: 'Idle_Gun', t: 0.3 }); aimFrom(a, WK[s].rifle, v3(0.02, -0.02, 1)); lookFwd(a, -0.05); },
    stand_mg: (a, s) => { setPose(a, { anim: 'Idle_Gun', t: 0.3 }); aimFrom(a, WK[s].mg, v3(0.02, -0.03, 1)); lookFwd(a, -0.05); },
    kneel_rifle: (a, s) => { setPose(a, { anim: 'Idle_Gun', t: 0.3, y: -0.4 }); legs(a, v3(0.15, 0.06, 0.42), v3(-0.12, 0.07, -0.42), v3(0, -0.3, 1)); aimFrom(a, WK[s].rifle, v3(0.02, -0.02, 1)); lookFwd(a, -0.05); },
    kneel_at: (a, s) => { setPose(a, { anim: 'Idle_Gun', t: 0.3, y: -0.4 }); legs(a, v3(0.15, 0.06, 0.42), v3(-0.12, 0.07, -0.42), v3(0, -0.3, 1));
      const k = WK[s].at, sh = B(a, 'UpperArm.R'), d = v3(0, 0.02, 1).normalize(); placeWeapon(a, k, sh.clone().add(v3(0.0, 0.1, 0)).addScaledVector(d, k === 'rpg' ? -0.5 : -0.45), d); lookFwd(a, -0.1); },
    prone_rifle: (a, s) => { setPose(a, { anim: 'Idle_Gun', t: 0.3, pitch: 90, y: 0.12, z: -0.9 }); lookFwd(a, 0.8); legs(a, v3(0.22, 0.08, -0.86), v3(-0.2, 0.08, -0.88), v3(0, -1, 0)); flatFeet(a);
      const sh = B(a, 'UpperArm.R'); placeWeapon(a, WK[s].rifle, sh.clone().add(v3(0.04, 0.06, -0.12)), v3(0.02, 0.0, 1)); },
    prone_mg: (a, s) => { setPose(a, { anim: 'Idle_Gun', t: 0.3, pitch: 90, y: 0.12, z: -0.9 }); lookFwd(a, 0.8); legs(a, v3(0.22, 0.08, -0.86), v3(-0.2, 0.08, -0.88), v3(0, -1, 0)); flatFeet(a);
      const sh = B(a, 'UpperArm.R'), k = WK[s].mg; const w = placeWeapon(a, k, sh.clone().add(v3(0.04, 0.07, -0.12)), v3(0.02, 0.0, 1)); bipod(a, w, LEN[k]); },
    walk_at: (a, s) => { setPose(a, { anim: 'Walk', t: 0.35 }); const sh = B(a, 'UpperArm.R'); placeWeapon(a, WK[s].rifle, sh.clone().add(v3(0.08, -0.3, 0.0)), v3(0.25, -0.45, 1)); slung(a, WK[s].at); },
    run_rifle: (a, s) => { setPose(a, { anim: 'Run', t: 0.2 }); const sh = B(a, 'UpperArm.R'); placeWeapon(a, WK[s].rifle, sh.clone().add(v3(0.08, -0.28, 0.02)), v3(0.3, -0.4, 1)); },
    down: (a, s) => { const c = clip('Death'); setPose(a, { anim: 'Death', t: c.duration - 0.02 }); },
    pull: (a, s) => { setPose(a, { anim: 'Idle_Gun', t: 0.3, y: -0.25 });
      point(a.bones.Abdomen, a.bones.Chest, B(a, 'Abdomen').add(v3(0, 0.8, 0.45)));
      legs(a, v3(0.16, 0.06, 0.25), v3(-0.16, 0.06, -0.2), v3(0, 0, 1));
      ik(a, 'UpperArm.R', 'LowerArm.R', 'Wrist.R', v3(-0.18, 0.32, 0.62), v3(-1, -1, 0)); ik(a, 'UpperArm.L', 'LowerArm.L', 'Wrist.L', v3(0.18, 0.32, 0.62), v3(1, -1, 0));
      slung(a, WK[s].rifle); lookFwd(a, -0.6); },
  };
  return { P, build: (a, key, side) => P[key](a, side) };
})();
