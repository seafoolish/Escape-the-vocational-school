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
      pFoot = prep(pRoot, 1.56);
      bonesOf(pRoot, pB, pRest);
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
    hideHead();
    setExpr(pMorph, {});
  }
  function detachPlayerWorld(pos, yaw) {
    if (!pRoot) return;
    fpMode = false;
    scene.add(pRoot);
    pRoot.position.set(pos.x, pos.y + pFoot, pos.z);
    pRoot.rotation.set(0, yaw + Math.PI, 0);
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
      if (fpMode && s.playerPos) {
        const yaw = (s.yaw || 0) + Math.PI;   // 模型原生朝 +Z，转到游戏朝向
        const ck = s.crouch || 0;
        pRoot.position.set(s.playerPos.x + Math.sin(yaw) * 0.12, (s.playerY || 0) + pFoot - ck * 0.6, s.playerPos.z + Math.cos(yaw) * 0.12);
        pRoot.rotation.set(0, yaw, 0);
        // 蹲伏时身体整体下沉，裁剪口降到腹部，俯视看到的是裙摆和腿，不露头颈断面
        if (pClipPlane) pClipPlane.constant = pRoot.position.y + 1.30 - ck * 0.08;
      }
      breath += dt;
      const mv = s.moving ? 1 : 0;
      walkPhase += dt * (mv ? (s.run ? 8.4 : 5.6) : 0);
      const sw = mv ? (s.run ? 0.5 : 0.34) : 0;
      const arm = Math.sin(walkPhase) * sw;
      const leg = Math.sin(walkPhase + Math.PI) * sw * 1.15;
      const set = function (b, rest, rx, rz) {
        if (!b || !rest) return;
        const q = rest.clone();
        const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz || 0));
        b.quaternion.copy(q.multiply(e));
      };
      // 模型静止是 T-pose：第一人称先让双臂垂到体侧（不然平举的手臂糊满屏幕），再叠加走路摆动
      const armSw = fpMode ? (s.run ? 0.5 : 0.3) : 0.55;
      const downL = fpMode ? -1.02 : 0.06, downR = fpMode ? 1.02 : -0.06;
      const bendL = fpMode ? -0.22 : 0, bendR = fpMode ? 0.22 : 0;
      const ck = s.crouch || 0;
      set(pB.J_Bip_L_UpperArm, pRest.J_Bip_L_UpperArm, arm * armSw + ck * 0.35, downL);
      set(pB.J_Bip_R_UpperArm, pRest.J_Bip_R_UpperArm, -arm * armSw + ck * 0.35, downR);
      set(pB.J_Bip_L_LowerArm, pRest.J_Bip_L_LowerArm, Math.abs(arm) * 0.25 + 0.08, bendL);
      set(pB.J_Bip_R_LowerArm, pRest.J_Bip_R_LowerArm, Math.abs(arm) * 0.25 + 0.08, bendR);
      set(pB.J_Bip_L_UpperLeg, pRest.J_Bip_L_UpperLeg, leg + ck * 1.3, 0.04 * ck);
      set(pB.J_Bip_R_UpperLeg, pRest.J_Bip_R_UpperLeg, -leg + ck * 1.3, -0.04 * ck);
      set(pB.J_Bip_L_LowerLeg, pRest.J_Bip_L_LowerLeg, ck * -2.05, 0);
      set(pB.J_Bip_R_LowerLeg, pRest.J_Bip_R_LowerLeg, ck * -2.05, 0);
      set(pB.J_Bip_C_Spine, pRest.J_Bip_C_Spine, (mv ? 0.05 : Math.sin(breath * 1.9) * 0.012) + (s.run ? 0.13 : 0) + ck * 0.32, Math.sin(walkPhase * 0.5) * (mv ? 0.03 : 0));
      // 裙摆/头发的轻微物理感
      const skirt = Math.sin(walkPhase * 0.9) * (mv ? 0.06 : 0.012) + Math.sin(breath * 1.3) * 0.008;
      ['J_Sec_L_CoatSkirtFront_01', 'J_Sec_R_CoatSkirtFront_01'].forEach(n => { if (pB[n]) pB[n].rotation.x = skirt * 0.7; });
      ['J_Sec_L_CoatSkirtBack_01', 'J_Sec_R_CoatSkirtBack_01'].forEach(n => { if (pB[n]) pB[n].rotation.x = -skirt; });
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
    _dbgBoss: function () {
      const bp = bRoot ? bRoot.position : null;
      return 'boss mode=' + bossMode + ' bRoot=' + (bRoot ? (bRoot.visible ? 'vis' : 'hidden') : 'NULL') +
        ' pos=' + (bp ? bp.x.toFixed(1) + ',' + bp.y.toFixed(1) + ',' + bp.z.toFixed(1) : '-') + ' T=' + bossT.toFixed(1);
    }
  };
})();
