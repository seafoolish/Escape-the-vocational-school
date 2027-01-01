/* =========================================================
   主角 / Boss VRM 角色系统
   - 第一人称主角身体（低头可见，走/呼吸摆动，照镜子演出）
   - Boss（心魔）：现身、头部跟随、定格笑容、眨眼、消散
   ========================================================= */
window.VRM = (function () {
  let scene = null, camera = null;
  let pRoot = null, bRoot = null;
  let pB = {}, bB = {};                 // 骨骼表
  let pMorph = [], bMorph = [];         // 带 morph 的蒙皮网格
  let pRest = {}, bRest = {};           // 骨骼 rest 四元数
  let pFoot = 0, bFoot = 0;             // 脚底偏移（缩放后）
  let pFwdAngle = 0, pAnkleH = 0.08;
  const pEyeLocal = { x: 0, y: 1.41, z: 0 };
  const pLegL1 = { L: 0.4, R: 0.4 }, pLegL2 = { L: 0.4, R: 0.4 };
  const pFootRest = { L: { x: 0.08, z: 0 }, R: { x: -0.08, z: 0 } };
  let walkPhase = 0, breath = 0, ready = false;
  let mirrorT = -1, mirrorDone = null;
  let bossMode = 'hidden', bossT = 0, bossBlink = 2;
  let fpMode = false, hiddenBySit = false;
  let expA = {}, expB = {};             // 当前表情权重（平滑过渡用）
  const pFootRestQ = { L: null, R: null }, pThighRestDir = { L: null, R: null };

  const EXPR_PLAYER_MIRROR = { Fcl_ALL_Neutral: 0.2, Fcl_MTH_Joy: 0.62, Fcl_EYE_Spread: 0.5, Fcl_BRW_Sorrow: 0.25 };
  const EXPR_BOSS = { Fcl_ALL_Joy: 0.92, Fcl_EYE_Spread: 0.65 };

  function bonesOf(root, into, rest) {
    root.traverse(o => {
      if (o.isBone) { into[o.name] = o; rest[o.name] = o.quaternion.clone(); }
    });
  }
  function morphsOf(root) {
    const a = [];
    root.traverse(o => { if (o.isSkinnedMesh && o.morphTargetDictionary) a.push(o); });
    return a;
  }
  function prep(root, targetH) {
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const box = new THREE.Box3().setFromObject(root);
    const h = Math.max(0.01, box.max.y - box.min.y);
    root.scale.multiplyScalar(targetH / h);
    const box2 = new THREE.Box3().setFromObject(root);
    return -box2.min.y;
  }
  function setExpr(meshes, target) {
    for (const m of meshes) {
      const dict = m.morphTargetDictionary, inf = m.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const k in dict) inf[dict[k]] = target[k] || 0;
    }
  }
  function lerpExpr(cur, goal, k) {
    for (const key in goal) cur[key] = (cur[key] || 0) + (goal[key] - (cur[key] || 0)) * k;
    for (const key in cur) if (!(key in goal)) cur[key] = Math.max(0, cur[key] * (1 - k));
    return cur;
  }

  function init(playerUrl, bossUrl, cam, sc, onReady) {
    camera = cam; scene = sc;
    let pending = 2;
    const done = function () { if (--pending === 0) { ready = true; onReady && onReady(); } };
    new THREE.GLTFLoader().load(playerUrl, function (g) {
      pRoot = g.scene;
      pFoot = prep(pRoot, 1.64);
      bonesOf(pRoot, pB, pRest);
      pRoot.position.set(0, 0, 0);
      pRoot.rotation.set(0, 0, 0);
      for (const k in pB) if (pRest[k]) pB[k].quaternion.copy(pRest[k]);
      pRoot.updateMatrixWorld(true);
      const fL = pB.J_Bip_L_Foot, tL = pB.J_Bip_L_ToeBase, fR = pB.J_Bip_R_Foot, tR = pB.J_Bip_R_ToeBase;
      let dx = 0, dz = 0;
      if (fL && tL) { const a = fL.getWorldPosition(new THREE.Vector3()), b = tL.getWorldPosition(new THREE.Vector3()); dx += b.x - a.x; dz += b.z - a.z; }
      if (fR && tR) { const a = fR.getWorldPosition(new THREE.Vector3()), b = tR.getWorldPosition(new THREE.Vector3()); dx += b.x - a.x; dz += b.z - a.z; }
      pFwdAngle = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : 0;

      const eL = pB.J_Adj_L_FaceEye, eR = pB.J_Adj_R_FaceEye;
      if (eL && eR) {
        const a = eL.getWorldPosition(new THREE.Vector3()), b = eR.getWorldPosition(new THREE.Vector3());
        pEyeLocal.x = (a.x + b.x) * 0.5; pEyeLocal.y = (a.y + b.y) * 0.5; pEyeLocal.z = (a.z + b.z) * 0.5;
      } else if (pB.J_Bip_C_Head) {
        const hp = pB.J_Bip_C_Head.getWorldPosition(new THREE.Vector3());
        pEyeLocal.x = hp.x; pEyeLocal.y = hp.y + 0.06; pEyeLocal.z = hp.z + 0.08;
      }
      if (fL) pAnkleH = Math.max(0.03, fL.getWorldPosition(new THREE.Vector3()).y + pFoot);
      if (fL) pFootRestQ.L = fL.getWorldQuaternion(new THREE.Quaternion());
      if (fR) pFootRestQ.R = fR.getWorldQuaternion(new THREE.Quaternion());
      for (const side of ['L', 'R']) {
        const u = pB['J_Bip_' + side + '_UpperLeg'], m = pB['J_Bip_' + side + '_LowerLeg'];
        if (u && m) {
          pThighRestDir[side] = m.getWorldPosition(new THREE.Vector3()).sub(u.getWorldPosition(new THREE.Vector3())).normalize();
        }
      }
      if (fL && fR) {
        const fl = fL.getWorldPosition(new THREE.Vector3()), fr = fR.getWorldPosition(new THREE.Vector3());
        pFootRest.L.x = fl.x; pFootRest.L.z = fl.z;
        pFootRest.R.x = fr.x; pFootRest.R.z = fr.z;
      }
      for (const side of ['L', 'R']) {
        const u = pB['J_Bip_' + side + '_UpperLeg'], m = pB['J_Bip_' + side + '_LowerLeg'], f = pB['J_Bip_' + side + '_Foot'];
        if (u && m && f) {
          const uw = u.getWorldPosition(new THREE.Vector3()), mw = m.getWorldPosition(new THREE.Vector3()), fw = f.getWorldPosition(new THREE.Vector3());
          pLegL1[side] = Math.max(0.15, uw.distanceTo(mw));
          pLegL2[side] = Math.max(0.15, mw.distanceTo(fw));
        }
      }
      pMorph = morphsOf(pRoot);
      pRoot.visible = false;
      scene.add(pRoot);
      done();
    }, undefined, done);
    new THREE.GLTFLoader().load(bossUrl, function (g) {
      bRoot = g.scene;
      bFoot = prep(bRoot, 1.6);
      bonesOf(bRoot, bB, bRest);
      bMorph = morphsOf(bRoot);
      bRoot.visible = false;
      scene.add(bRoot);
      setExpr(bMorph, EXPR_BOSS);
      done();
    }, undefined, done);
  }

  /* 第一人称身体：隐藏上衣/蝴蝶结/头发/Face，只留外裙摆、腿鞋与髋部以下皮肤；
     皮肤 y>1.08 的颈胸三角形裁掉并双面渲染（不留脖子断口环与裸胸），裙子去内衬与内腰环。
     照镜子时 showHead 完整恢复材质、索引、可见性与头骨缩放。 */
  const pVisRestore = [];
  const pMatRestore = [];
  const pIndexRestore = [];
  const fpCfg = { leadStand: -0.05, leadDown: -0.155, legFwd: 0.19, legSpread: 0.04 };

  function hideHead() {
    if (!pRoot) return;
    pRoot.traverse(function (o) {
      if (!o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const mn = mats.map(function (m) { return (m && m.name) || ''; }).join(' ');
      const isSkirt = /Bottoms/i.test(mn), isShoe = /Shoes/i.test(mn), isSkin = /Body_00_SKIN/i.test(mn);
      if (/face|hair/i.test(o.name) || /_HAIR|HairBack|_FACE|_EYE/i.test(mn) || (!isSkin && !isSkirt && !isShoe)) {
        pVisRestore.push({ mesh: o, vis: o.visible, cast: o.castShadow });
        o.visible = false;
        return;
      }
      pVisRestore.push({ mesh: o, vis: o.visible, cast: o.castShadow, keepOnlyCast: true });
      o.castShadow = false;
      const clones = mats.map(function (m) {
        const c = m.clone();
        c.side = isSkin ? THREE.DoubleSide : THREE.FrontSide;
        if (isSkin && c.color) c.color.multiplyScalar(0.85);
        c.needsUpdate = true;
        return c;
      });
      pMatRestore.push({ mesh: o, orig: o.material });
      o.material = Array.isArray(o.material) ? clones : clones[0];
      const geo = o.geometry, idx = geo.index;
      if (isSkirt) {
        const pos = geo.attributes.position, nor = geo.attributes.normal;
        if (idx && nor) {
          const keep = [];
          for (let i = 0; i < idx.count; i += 3) {
            const ia = idx.getX(i), ib = idx.getX(i + 1), ic = idx.getX(i + 2);
            const cx = (pos.getX(ia) + pos.getX(ib) + pos.getX(ic)) / 3;
            const cz = (pos.getZ(ia) + pos.getZ(ib) + pos.getZ(ic)) / 3;
            const nx = (nor.getX(ia) + nor.getX(ib) + nor.getX(ic)) / 3;
            const nz = (nor.getZ(ia) + nor.getZ(ib) + nor.getZ(ic)) / 3;
            const vrd = cx * nx + cz * nz;
            const ax = pos.getX(ib) - pos.getX(ia), ay = pos.getY(ib) - pos.getY(ia), az = pos.getZ(ib) - pos.getZ(ia);
            const bx = pos.getX(ic) - pos.getX(ia), by = pos.getY(ic) - pos.getY(ia), bz = pos.getZ(ic) - pos.getZ(ia);
            const fx = ay * bz - az * by, fy = az * bx - ax * bz, fz = ax * by - ay * bx;
            const fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
            if (vrd >= 0.001 && (fy / fl) < 0.7) keep.push(ia, ib, ic);
          }
          pIndexRestore.push({ geo: geo, idx: idx });
          geo.setIndex(keep);
        }
      } else if (isSkin && idx) {
        const pos = geo.attributes.position, keep = [];
        for (let i = 0; i < idx.count; i += 3) {
          const ia = idx.getX(i), ib = idx.getX(i + 1), ic = idx.getX(i + 2);
          if (pos.getY(ia) <= 1.08 && pos.getY(ib) <= 1.08 && pos.getY(ic) <= 1.08) keep.push(ia, ib, ic);
        }
        pIndexRestore.push({ geo: geo, idx: idx });
        geo.setIndex(keep);
      }
    });
    if (pB.J_Bip_C_Head) pB.J_Bip_C_Head.scale.setScalar(0.001);
  }
  function showHead() {
    pIndexRestore.forEach(function (r) { r.geo.setIndex(r.idx); });
    pIndexRestore.length = 0;
    pMatRestore.forEach(function (r) { r.mesh.material = r.orig; });
    pMatRestore.length = 0;
    pVisRestore.forEach(function (r) {
      if (!r.keepOnlyCast) r.mesh.visible = r.vis;
      if (r.cast !== undefined) r.mesh.castShadow = r.cast;
    });
    pVisRestore.length = 0;
    if (pB.J_Bip_C_Head) pB.J_Bip_C_Head.scale.setScalar(1);
  }
  function attachPlayer() {
    if (!ready || !pRoot) return;
    scene.add(pRoot);
    fpMode = true;
    hiddenBySit = false;
    pRoot.visible = true;
    if (pVisRestore.length || pMatRestore.length || pIndexRestore.length) showHead();
    hideHead();
    setExpr(pMorph, {});
  }
  function detachPlayerWorld(pos, yaw) {
    if (!pRoot) return;
    fpMode = false;
    hiddenBySit = false;
    scene.add(pRoot);
    pRoot.visible = true;
    pRoot.position.set(pos.x, pos.y + pFoot, pos.z);
    pRoot.rotation.set(0, (yaw + Math.PI) - pFwdAngle, 0);
    showHead();
  }

  /* 照镜子演出：脸部特写 + 表情渐变。返回 {model} 供相机驱动 */
  function mirrorPose(pos, yaw) {
    detachPlayerWorld(pos, yaw);
    mirrorT = 0;
    expA = { Fcl_ALL_Neutral: 1 };
    setExpr(pMorph, expA);
  }
  function mirrorEnd() {
    mirrorT = -1;
    expA = {};
    setExpr(pMorph, {});
    attachPlayer();
  }
  function mirrorTick(dt) {
    if (mirrorT < 0) return false;
    mirrorT += dt;
    const k = 1 - Math.exp(-dt * 2.2);
    lerpExpr(expA, mirrorT > 1.1 ? EXPR_PLAYER_MIRROR : { Fcl_ALL_Neutral: 1 }, k);
    setExpr(pMorph, expA);
    // 放下双臂，别 T-pose 穿帮
    const down = function (b, rest, rz) {
      if (!b || !rest) return;
      const q = rest.clone();
      q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)));
      b.quaternion.copy(q);
    };
    down(pB.J_Bip_L_UpperArm, pRest.J_Bip_L_UpperArm, -1.0);
    down(pB.J_Bip_R_UpperArm, pRest.J_Bip_R_UpperArm, 1.0);
    down(pB.J_Bip_L_LowerArm, pRest.J_Bip_L_LowerArm, -0.25);
    down(pB.J_Bip_R_LowerArm, pRest.J_Bip_R_LowerArm, 0.25);
    // 缓慢的歪头（基于 rest 四元数小幅叠加，颈骨保持 pRest）
    if (pB.J_Bip_C_Head && pRest.J_Bip_C_Head) {
      pB.J_Bip_C_Head.quaternion.copy(pRest.J_Bip_C_Head)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(mirrorT * 0.7) * 0.06));
    }
    if (pB.J_Bip_C_Head) pB.J_Bip_C_Head.scale.setScalar(1);
    return true;
  }

  /* Boss 现身 / 消散 */
  function spawnBoss(x, y, z, faceYaw) {
    if (!ready || !bRoot) return;
    bRoot.visible = true;
    bRoot.position.set(x, y + bFoot, z);
    bRoot.rotation.y = faceYaw + Math.PI;
    bossMode = 'stand'; bossT = 0; bossBlink = 2.4;
    setExpr(bMorph, EXPR_BOSS);
  }
  function vanishBoss() {
    bossMode = 'hidden';
    if (bRoot) bRoot.visible = false;
  }
  function bossTick(dt, playerPos) {
    if (bossMode === 'hidden' || !bRoot) return;
    bossT += dt;
    // 头部缓慢转向玩家（带角度限制，避免扭头 180°）
    if (bB.J_Bip_C_Head && playerPos) {
      const dx = playerPos.x - bRoot.position.x, dz = playerPos.z - bRoot.position.z;
      const want = Math.atan2(dx, dz) - bRoot.rotation.y;
      let a = want; while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2;
      a = Math.max(-1.1, Math.min(1.1, a));
      bB.J_Bip_C_Head.rotation.y += (a - bB.J_Bip_C_Head.rotation.y) * Math.min(1, dt * 2.2);
      bB.J_Bip_C_Head.rotation.x = Math.max(-0.35, Math.min(0.3, -Math.atan2(1.5, Math.hypot(dx, dz)) * 0.5)) * 0.4;
    }
    // 眨眼（心魔也要眨眼，越正常越瘆人）
    bossBlink -= dt;
    const close = bossBlink < 0.13 ? 1 : 0;
    setExpr(bMorph, Object.assign({}, EXPR_BOSS, { Fcl_EYE_Close: close }));
    if (bossBlink < 0) bossBlink = 2.6 + Math.random() * 1.8;
    // 呼吸
    if (bB.J_Bip_C_UpperChest) {
      const q = bRest.J_Bip_C_UpperChest.clone();
      bB.J_Bip_C_UpperChest.quaternion.copy(q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.sin(bossT * 1.7) * 0.02)));
    }
  }

  /* 每帧：主角身体走/呼吸 + 照镜子 + Boss */
  function tick(dt, s) {
    if (!ready) return;
    s = s || {};
    if (pRoot) {
      for (const k in pB) { if (pRest[k]) pB[k].quaternion.copy(pRest[k]); }
      if (fpMode && mirrorT < 0) {
        if (pB.J_Bip_C_Head) pB.J_Bip_C_Head.scale.setScalar(0.001);
      } else {
        if (!fpMode && (pVisRestore.length || pMatRestore.length || pIndexRestore.length)) showHead();
        if (pB.J_Bip_C_Head) pB.J_Bip_C_Head.scale.setScalar(1);
      }
      if (fpMode && mirrorT < 0 && s.sitting) {
        pRoot.visible = false;
        hiddenBySit = true;
      } else if (hiddenBySit) {
        pRoot.visible = true;
        hiddenBySit = false;
      }
    }
    if (pRoot && pRoot.visible && mirrorT < 0) {
      const ck = s.crouch || 0;
      const groundY = (s.playerY || 0);

      if (fpMode && s.playerPos && camera) {
        const camYaw = s.yaw || 0;
        const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
        const wantRy = Math.atan2(fx, fz) - pFwdAngle;
        pRoot.rotation.set(0, wantRy, 0);

        const pitch = camera.rotation.x;
        const tDown = Math.max(0, Math.min(1, (-pitch - 0.25) / (1.05 - 0.25)));
        const leadNow = fpCfg.leadStand * (1 - tDown) + fpCfg.leadDown * tDown;

        const mv = s.moving && !s.sitting ? 1 : 0;
        const baseSpd = s.run ? 4.8 : 2.6;
        const spRatio = mv ? Math.max(0.25, Math.min(1.3, (s.speed !== undefined ? s.speed : baseSpd) / baseSpd)) : 0;
        walkPhase += dt * (mv ? (s.run ? 8.4 : 5.6) * spRatio : 0);
        breath += dt;
        const sw = mv ? (s.run ? 0.24 : 0.14) * Math.min(1, spRatio) : 0;
        const legSwing = Math.sin(walkPhase) * sw;

        const aimRigid = function (b, childB, dirWorld) {
          if (!b || !childB) return;
          b.parent.updateMatrixWorld(true); b.updateMatrixWorld(true);
          const p0 = b.getWorldPosition(new THREE.Vector3()), p1 = childB.getWorldPosition(new THREE.Vector3());
          const cur = p1.sub(p0).normalize(), want = dirWorld.clone().normalize();
          const dq = new THREE.Quaternion().setFromUnitVectors(cur, want);
          const bq = b.getWorldQuaternion(new THREE.Quaternion()), pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
          b.quaternion.copy(pq.invert().multiply(dq).multiply(bq));
          b.updateMatrixWorld(true);
        };

        pRoot.position.set(camera.position.x + fx * leadNow, groundY + pFoot - ck * 0.2, camera.position.z + fz * leadNow);
        pRoot.updateMatrixWorld(true);

        const fwdW = new THREE.Vector3(fx, 0, fz).normalize();
        const rightW = new THREE.Vector3().crossVectors(fwdW, new THREE.Vector3(0, 1, 0)).normalize();
        const upW = new THREE.Vector3(0, 1, 0);
        const hipC = pB.J_Bip_C_Hips ? pB.J_Bip_C_Hips.getWorldPosition(new THREE.Vector3()) : pRoot.position.clone();

        for (const side of ['L', 'R']) {
          const u = pB['J_Bip_' + side + '_UpperLeg'], m = pB['J_Bip_' + side + '_LowerLeg'], ft = pB['J_Bip_' + side + '_Foot'];
          if (!u) continue;
          const outSign = (u.getWorldPosition(new THREE.Vector3()).sub(hipC).dot(rightW) >= 0) ? 1 : -1;
          const lsw = side === 'L' ? legSwing : -legSwing;
          if (m && pThighRestDir[side]) {
            const wantThigh = pThighRestDir[side].clone().applyQuaternion(pRoot.quaternion)
              .applyAxisAngle(rightW, fpCfg.legFwd + lsw)
              .applyAxisAngle(fwdW, -outSign * fpCfg.legSpread);
            aimRigid(u, m, wantThigh);
          }
          // 脚踝世界朝向回到随身体 yaw 旋转的 rest 足部朝向，鞋底保持水平贴地
          if (ft && pFootRestQ[side]) {
            ft.parent.updateMatrixWorld(true);
            const pq = ft.parent.getWorldQuaternion(new THREE.Quaternion());
            const wantFq = pRoot.quaternion.clone().multiply(pFootRestQ[side]);
            ft.quaternion.copy(pq.invert().multiply(wantFq));
            ft.updateMatrixWorld(true);
          }
        }

        pRoot.updateMatrixWorld(true);
        const armSwing = -legSwing * 0.7;
        for (const side of ['L', 'R']) {
          const ua = pB['J_Bip_' + side + '_UpperArm'], la = pB['J_Bip_' + side + '_LowerArm'], hd = pB['J_Bip_' + side + '_Hand'];
          if (!ua || !la) continue;
          const sp = ua.getWorldPosition(new THREE.Vector3());
          const latSign = ((sp.clone().sub(hipC)).dot(rightW) >= 0) ? 1 : -1;
          const asw = side === 'L' ? armSwing : -armSwing;
          const wantUp = upW.clone().multiplyScalar(-1).addScaledVector(rightW, latSign * 0.12).addScaledVector(fwdW, 0.06 + asw).normalize();
          aimRigid(ua, la, wantUp);
          if (la && hd) aimRigid(la, hd, upW.clone().multiplyScalar(-1).addScaledVector(rightW, latSign * 0.06).addScaledVector(fwdW, 0.24 + asw * 0.6).normalize());
        }

        pRoot.updateMatrixWorld(true);
        const fl = pB.J_Bip_L_Foot, fr = pB.J_Bip_R_Foot;
        if (fl && fr) {
          const yA = fl.getWorldPosition(new THREE.Vector3()).y + fr.getWorldPosition(new THREE.Vector3()).y;
          pRoot.position.y += (groundY + pAnkleH - yA * 0.5);
          pRoot.updateMatrixWorld(true);
        }
      } else {
        pRoot.position.set(pRoot.position.x, groundY + pFoot, pRoot.position.z);
        pRoot.updateMatrixWorld(true);
      }
    }
    if (mirrorT >= 0) mirrorTick(dt);
    bossTick(dt, s.playerPos);
  }

  return {
    init: init,
    tick: tick,
    attachPlayer: attachPlayer,
    mirrorPose: mirrorPose,
    mirrorEnd: mirrorEnd,
    spawnBoss: spawnBoss,
    vanishBoss: vanishBoss,
    isReady: function () { return ready; },
    getEyeHeight: function () { return pFoot + pEyeLocal.y; },











    bossVisible: function () { return bossMode !== 'hidden'; },
    bossPos: function () { return bRoot ? bRoot.position : null; },
    _dbg: function () {
      if (!pRoot) return 'pRoot=NULL';
      let faceInfo = 'noFaceMesh';
      pRoot.traverse(function (o) {
        if (o.isSkinnedMesh && /face/i.test(o.name)) {
          const m = o.material;
          faceInfo = o.name + ' op=' + (Array.isArray(m) ? m.map(function (x) { return x.opacity; }).join('/') : m.opacity) + ' tr=' + (Array.isArray(m) ? m[0].transparent : m.transparent);
        }
      });
      return 'pVis=' + pRoot.visible + ' fp=' + fpMode + ' parent=' + (pRoot.parent === camera ? 'camera' : (pRoot.parent === scene ? 'scene' : 'other')) +
        ' headScale=' + (pB.J_Bip_C_Head ? pB.J_Bip_C_Head.scale.x : 'NOBONE') +
        ' ' + faceInfo +
        ' box=' + (function () {
          const b = new THREE.Box3().setFromObject(pRoot);
          return b.min.x.toFixed(1) + '..' + b.max.x.toFixed(1) + ',' + b.min.y.toFixed(1) + '..' + b.max.y.toFixed(1) + ',' + b.min.z.toFixed(1) + '..' + b.max.z.toFixed(1);
        })();
    },
    _dbgView: function () {
      if (!pRoot) return null;
      const r3 = function (v) { return [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)]; };
      const wp = function (b) { return b ? r3(b.getWorldPosition(new THREE.Vector3())) : null; };
      return {
        fwdAngle: +pFwdAngle.toFixed(3), pFoot: +pFoot.toFixed(3), ankleH: +pAnkleH.toFixed(3),
        rootPos: r3(pRoot.position), rootRy: +pRoot.rotation.y.toFixed(3),
        camPos: r3(camera.position), camPitch: +camera.rotation.x.toFixed(3), camYaw: +camera.rotation.y.toFixed(3),
        eyeMid: (function () {
          if (!pB.J_Adj_L_FaceEye || !pB.J_Adj_R_FaceEye) return null;
          const a = pB.J_Adj_L_FaceEye.getWorldPosition(new THREE.Vector3()), b = pB.J_Adj_R_FaceEye.getWorldPosition(new THREE.Vector3());
          return r3(a.add(b).multiplyScalar(0.5));
        })(),
        eyeHeightSetting: +(pFoot + pEyeLocal.y).toFixed(3),
        chest: wp(pB.J_Bip_C_UpperChest || pB.J_Bip_C_Chest), neck: wp(pB.J_Bip_C_Neck),
        head: wp(pB.J_Bip_C_Head), hips: wp(pB.J_Bip_C_Hips),
        footL: wp(pB.J_Bip_L_Foot), clipY: null
      };
    },
    _dbgBoss: function () {
      const bp = bRoot ? bRoot.position : null;
      return 'boss mode=' + bossMode + ' bRoot=' + (bRoot ? (bRoot.visible ? 'vis' : 'hidden') : 'NULL') +
        ' pos=' + (bp ? bp.x.toFixed(1) + ',' + bp.y.toFixed(1) + ',' + bp.z.toFixed(1) : '-') + ' T=' + bossT.toFixed(1);
    }
  };
})();
