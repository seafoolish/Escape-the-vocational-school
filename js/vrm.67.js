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
  let fpMode = false;
  let expA = {}, expB = {};             // 当前表情权重（平滑过渡用）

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

  /* 第一人称身体：留在场景里 upright，每帧由 tick 跟随玩家（挂相机下会随俯仰一起翻转）。
     藏头 = 世界空间裁剪面切掉颈部以上（比缩头骨干净，不拽衣领），照镜子时恢复 */
  let pClipPlane = null;
  const pMatRestore = [];
  function hideHead() {
    if (!pRoot) return;
    // Face/Hair 网格直接透明（头发发根权重在颈骨上，裁剪面切不掉）
    pRoot.traverse(function (o) {
      if (!o.isSkinnedMesh || !/face|hair/i.test(o.name)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const clones = mats.map(function (m) { const c = m.clone(); c.transparent = true; c.opacity = 0; c.depthWrite = false; return c; });
      pMatRestore.push({ mesh: o, orig: o.material });
      o.material = Array.isArray(o.material) ? clones : clones[0];
    });
    // 其余蒙皮网格用世界裁剪面切掉颈部以上（切口藏在衣领处，从上看是衬衫面）
    if (!pClipPlane) {
      pClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.30);
      pRoot.traverse(function (o) {
        if (!o.isSkinnedMesh || /face|hair/i.test(o.name)) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const clones = mats.map(function (m) { const c = m.clone(); c.clippingPlanes = [pClipPlane]; return c; });
        pMatRestore.push({ mesh: o, orig: o.material });
        o.material = Array.isArray(o.material) ? clones : clones[0];
      });
    }
  }
  function showHead() {
    pMatRestore.forEach(function (r) { r.mesh.material = r.orig; });
    pMatRestore.length = 0;
    pClipPlane = null;
    if (pB.J_Bip_C_Head) pB.J_Bip_C_Head.scale.setScalar(1);
  }
  function attachPlayer() {
    if (!ready || !pRoot) return;
    scene.add(pRoot);
    fpMode = true;
    pRoot.visible = true;
    if (pMatRestore.length) showHead();
    hideHead();
    setExpr(pMorph, {});
  }
  function detachPlayerWorld(pos, yaw) {
    if (!pRoot) return;
    fpMode = false;
    scene.add(pRoot);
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
    // 缓慢的歪头
    if (pB.J_Bip_C_Head) {
      pB.J_Bip_C_Head.rotation.z = Math.sin(mirrorT * 0.7) * 0.05;
    }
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
    if (pRoot && pRoot.visible && mirrorT < 0) {
      const ck = s.crouch || 0;
      const groundY = (s.playerY || 0);
      const camEyeY = camera ? camera.position.y : (groundY + 1.62);
      if (fpMode && s.playerPos) {
        const camYaw = s.yaw || 0;
        const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);   // 相机水平前方
        const wantRy = Math.atan2(fx, fz) - pFwdAngle;
        pRoot.rotation.set(0, wantRy, 0);
        pRoot.position.set(camera.position.x, camEyeY - pEyeLocal.y, camera.position.z);
      }
      // 每帧先恢复 rest 四元数，避免累积误差；再在世界空间按目标方向对齐每段骨骼（不依赖各骨骼局部欧拉轴约定）
      for (const k in pB) { if (pRest[k]) pB[k].quaternion.copy(pRest[k]); }
      pRoot.updateMatrixWorld(true);

      const rootQ = pRoot.getWorldQuaternion(new THREE.Quaternion());
      const xAxisW = new THREE.Vector3(1, 0, 0).applyQuaternion(rootQ).normalize();

      // 求 L 侧在 root 局部 x 的正负号（兼容不同导出轴向）
      let sideL = 1;
      if (pB.J_Bip_L_UpperArm) {
        const lw = pB.J_Bip_L_UpperArm.getWorldPosition(new THREE.Vector3());
        const ll = pRoot.worldToLocal(lw.clone());
        sideL = ll.x >= 0 ? 1 : -1;
      }

      const aimWorldDir = function (b, childB, wx, wy, wz) {
        if (!b) return;
        if (b.parent) b.parent.updateMatrixWorld(true);
        b.updateMatrixWorld(true);
        const p0 = b.getWorldPosition(new THREE.Vector3());
        const p1 = childB ? childB.getWorldPosition(new THREE.Vector3()) : b.localToWorld(new THREE.Vector3(0, -0.2, 0));
        const curDir = p1.sub(p0).normalize();
        const wantDir = new THREE.Vector3(wx, wy, wz).normalize();
        const dq = new THREE.Quaternion().setFromUnitVectors(curDir, wantDir);
        const bq = b.getWorldQuaternion(new THREE.Quaternion());
        const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
        b.quaternion.copy(pq.invert().multiply(dq).multiply(bq));
        b.updateMatrixWorld(true);
      };
      const aimSeg = function (b, childB, tx, ty, tz, swing) {
        if (!b) return;
        const wantLocal = new THREE.Vector3(tx, ty, tz);
        if (swing) wantLocal.applyAxisAngle(new THREE.Vector3(1, 0, 0), swing);
        const wantDir = wantLocal.normalize().applyQuaternion(rootQ);
        aimWorldDir(b, childB, wantDir.x, wantDir.y, wantDir.z);
      };
      const rotBoneX = function (b, angle) {
        if (!b || !angle) return;
        b.parent.updateMatrixWorld(true);
        b.updateMatrixWorld(true);
        const dq = new THREE.Quaternion().setFromAxisAngle(xAxisW, angle);
        const bq = b.getWorldQuaternion(new THREE.Quaternion());
        const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
        b.quaternion.copy(pq.invert().multiply(dq).multiply(bq));
        b.updateMatrixWorld(true);
      };

      const mv = s.moving && !s.sitting ? 1 : 0;
      walkPhase += dt * (mv ? (s.run ? 8.4 : 5.6) : 0);
      breath += dt;
      const sw = mv ? (s.run ? 0.45 : 0.30) : 0;
      const legSwing = Math.sin(walkPhase) * sw;
      const armSwing = -legSwing * 0.8;

      // 脊柱：呼吸微动 + 跑步前倾；蹲伏只微微前倾（髋部高度已由相机眼高统一下沉）
      rotBoneX(pB.J_Bip_C_Spine, (mv ? 0.04 : Math.sin(breath * 1.9) * 0.01) + (s.run ? 0.10 : 0) + ck * 0.08);
      rotBoneX(pB.J_Bip_C_Chest, ck * 0.05);

      if (fpMode && s.playerPos) {
        const camYaw = s.yaw || 0;
        const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
        // 把左右眼球骨中点放到相机眼睛略后方（身体整体后移，低头只见裙摆鞋尖）：
        // 头被颈根裁剪，眼点对镜头只做朝向参照，不需要贴住相机
        const eL = pB.J_Adj_L_FaceEye, eR = pB.J_Adj_R_FaceEye;
        const eyeLead = 0.02;
        pRoot.updateMatrixWorld(true);
        if (eL && eR) {
          const a = eL.getWorldPosition(new THREE.Vector3()), b = eR.getWorldPosition(new THREE.Vector3());
          const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5, mz = (a.z + b.z) * 0.5;
          pRoot.position.x += (camera.position.x + fx * eyeLead) - mx;
          pRoot.position.y += camEyeY - my;
          pRoot.position.z += (camera.position.z + fz * eyeLead) - mz;
        } else {
          pRoot.position.x += (camera.position.x + fx * eyeLead) - (pRoot.position.x + pEyeLocal.x);
          pRoot.position.y = camEyeY - pEyeLocal.y;
          pRoot.position.z += (camera.position.z + fz * eyeLead) - (pRoot.position.z + pEyeLocal.z);
        }
        pRoot.updateMatrixWorld(true);
        const rootRy = pRoot.rotation.y;

        // 双腿两段解析 IK：髋部随眼高就位后，反解膝盖/脚踝使双脚仍落在地面上
        for (const side of ['L', 'R']) {
          const u = pB['J_Bip_' + side + '_UpperLeg'], m = pB['J_Bip_' + side + '_LowerLeg'], f = pB['J_Bip_' + side + '_Foot'];
          if (!u || !m || !f) continue;
          const L1 = pLegL1[side], L2 = pLegL2[side];
          const restF = pFootRest[side];
          const offX = restF.x * Math.cos(rootRy) + restF.z * Math.sin(rootRy);
          const offZ = -restF.x * Math.sin(rootRy) + restF.z * Math.cos(rootRy);
          const lsw = side === 'L' ? legSwing : -legSwing;
          const fwdShift = (s.sitting ? 0.24 : (-0.03 - ck * 0.06)) + lsw * 0.24;
          const tx = pRoot.position.x + offX + fx * fwdShift;
          const ty = groundY + pAnkleH;
          const tz = pRoot.position.z + offZ + fz * fwdShift;

          pRoot.updateMatrixWorld(true);
          const H = u.getWorldPosition(new THREE.Vector3());
          const dVec = new THREE.Vector3(tx - H.x, ty - H.y, tz - H.z);
          let d = dVec.length();
          const maxD = (L1 + L2) * 0.995;
          if (d < 0.05) { dVec.set(0, -1, 0); d = 0.05; }
          const dirD = dVec.clone().normalize();
          const dc = Math.max(0.08, Math.min(maxD, d));
          const cosA = Math.max(-1, Math.min(1, (L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc)));
          const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
          const pole = new THREE.Vector3(fx, 0.12, fz);
          const perp = pole.sub(dirD.clone().multiplyScalar(pole.dot(dirD))).normalize();
          const K = H.clone().addScaledVector(dirD, L1 * cosA).addScaledVector(perp, L1 * sinA);
          aimWorldDir(u, m, K.x - H.x, K.y - H.y, K.z - H.z);
          const kneeNow = m.getWorldPosition(new THREE.Vector3());
          aimWorldDir(m, f, tx - kneeNow.x, ty - kneeNow.y, tz - kneeNow.z);
          aimWorldDir(f, pB['J_Bip_' + side + '_ToeBase'], fx, -0.1, fz);
        }
      } else if (s.sitting) {
        for (const side of ['L', 'R']) {
          const sg = side === 'L' ? sideL : -sideL;
          aimSeg(pB['J_Bip_' + side + '_UpperLeg'], pB['J_Bip_' + side + '_LowerLeg'], sg * 0.05, -0.08, 0.99, 0);
          aimSeg(pB['J_Bip_' + side + '_LowerLeg'], pB['J_Bip_' + side + '_Foot'], sg * 0.03, -0.98, 0.10, 0);
        }
      } else {
        for (const side of ['L', 'R']) {
          const lsw = side === 'L' ? legSwing : -legSwing;
          aimSeg(pB['J_Bip_' + side + '_UpperLeg'], pB['J_Bip_' + side + '_LowerLeg'], 0, -0.99, 0.05, lsw);
          aimSeg(pB['J_Bip_' + side + '_LowerLeg'], pB['J_Bip_' + side + '_Foot'], 0, -0.99, -0.02, -lsw * 0.5);
        }
      }

      // 手臂：始终垂在体侧略向外 6~8°、略向前，前后自然摆动；不往镜头前方甩
      for (const side of ['L', 'R']) {
        const sg = side === 'L' ? sideL : -sideL;
        const asw = side === 'L' ? armSwing : -armSwing;
        aimSeg(pB['J_Bip_' + side + '_UpperArm'], pB['J_Bip_' + side + '_LowerArm'], sg * 0.11, -0.99, 0.04, asw);
        aimSeg(pB['J_Bip_' + side + '_LowerArm'], pB['J_Bip_' + side + '_Hand'], sg * 0.08, -0.95, 0.28, asw * 0.5);
      }

      // 裁剪口压到腰际：低头到最低也只能看到裙子和鞋，胸/领带/衣领全部裁掉
      if (pClipPlane && fpMode) {
        const neckB = pB.J_Bip_C_Neck || pB.J_Bip_C_Chest;
        const hipB = pB.J_Bip_C_Hips;
        const ny = neckB ? neckB.getWorldPosition(new THREE.Vector3()).y : (camEyeY - 0.13);
        const hy = hipB ? hipB.getWorldPosition(new THREE.Vector3()).y : (camEyeY - 0.62);
        pClipPlane.constant = Math.min(ny - 0.005, camEyeY - 0.11, hy + 0.15);
      }
      // 裙摆轻微摆动
      const skirt = Math.sin(walkPhase * 0.9) * (mv ? 0.05 : 0.008) + Math.sin(breath * 1.3) * 0.006;
      ['J_Sec_L_CoatSkirtFront_01', 'J_Sec_R_CoatSkirtFront_01'].forEach(n => { if (pB[n]) pB[n].rotation.x = skirt * 0.6; });
      ['J_Sec_L_CoatSkirtBack_01', 'J_Sec_R_CoatSkirtBack_01'].forEach(n => { if (pB[n]) pB[n].rotation.x = -skirt * 0.6; });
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
        footL: wp(pB.J_Bip_L_Foot), clipY: pClipPlane ? +pClipPlane.constant.toFixed(3) : null
      };
    },
    _dbgBoss: function () {
      const bp = bRoot ? bRoot.position : null;
      return 'boss mode=' + bossMode + ' bRoot=' + (bRoot ? (bRoot.visible ? 'vis' : 'hidden') : 'NULL') +
        ' pos=' + (bp ? bp.x.toFixed(1) + ',' + bp.y.toFixed(1) + ',' + bp.z.toFixed(1) : '-') + ' T=' + bossT.toFixed(1);
    }
  };
})();
