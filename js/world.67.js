/* =========================================================
   场景：上海市现代职业技术学校 番禺路137号 教学楼
   四层，每层独立 group，只渲染当前层
     1F  烹饪实训室 / 门厅 / 大门
     2F  北侧：男厕·女厕 / 25403(210) / 25402 / 25401 / 班主任办公室 / 文印室 / 教师办公室
         南侧：教师食堂（单门）/ 24305 / 25305 / 24403 / 西楼梯 / 教师办公室×2 / 走廊尽头打印机
     3F  北侧：男厕·女厕 / 24402 / 24401 / 教师办公室 / 316 训练队（走廊尽头）
         南侧：教师休息室 / 备用教室×2 / 会议室 / 教师办公室 / 西楼梯 / 314 活动室
     4F  电脑房 / 心理活动室 / 楼梯
   平面：走廊 z -1.4..1.4，教室在北侧 z -9.4..-1.4，楼梯间在东南
   ========================================================= */
window.World = (function () {
  const WALL_H = 3.4, T = 0.22;

  const BX1 = -48.4, BX2 = 24.4, CZ1 = -1.4, CZ2 = 1.4;   // 走廊东端过楼梯后再延长一截（316 长方形，在楼梯后面）
  const RX1 = -10.8, RX2 = 0.2, RZ1 = -10.6, RZ2 = -1.4;
  const SX1 = 8.1, SX2 = 14, SZ1 = 1.4, SZ2 = 7.4;      // 东楼梯间（加宽）
  const SB2 = 8.6;                                        // 走廊南侧房间的进深（z 1.4~8.6）
  const SW1 = -42.9, SW2 = -36.7;                          // 西楼梯间（加宽，走廊尽头）

  let scene, G, M, CUR;
  let zhangRig = null;
  let rewardIPadG = null, rewardIPadRec = null;
  const STATE = { floors: {} };

  /* ---------------- 材质 ---------------- */
  function mats() {
    /* std：贴图材质自动挂派生凹凸 + 环境反射强度 */
    const std = (map, r, m, bs) => {
      const mt = new THREE.MeshStandardMaterial({
        map, roughness: r, metalness: m || 0.02,
        bumpMap: (map.userData && map.userData.bump) || null,
        bumpScale: bs === undefined ? 0.18 : bs,
        envMapIntensity: 0.5
      });
      return mt;
    };
    M = {
      wall: std(TEX.wall, 0.86, 0.02, 0.018),
      wallTileWhite: std(TEX.wallTileWhite, 0.42, 0.02, 0.02),
      wallDadoTan: std(TEX.wallDadoTan, 0.48, 0.02, 0.012),
      skirtDark: new THREE.MeshStandardMaterial({ color: 0x4c4f52, roughness: 0.55 }),
      dadoTrim: new THREE.MeshStandardMaterial({ color: 0xf0f1ee, roughness: 0.38 }),
      floor: std(TEX.woodFloor, 0.62),
      woodFloor: std(TEX.woodFloor, 0.62),
      floorRoom: std(TEX.classFloor, 0.66),
      floorLight: std(TEX.lightFloor, 0.64),
      floorBeige: std(TEX.beigeFloor, 0.72),
      tileRed: std(TEX.tileRed, 0.34, 0.02, 0.05),
      floorLab: std(TEX.labFloor, 0.42),
      deskWood: new THREE.MeshStandardMaterial({ color: 0xd8b57e, roughness: 0.6 }),
      paperOld: new THREE.MeshStandardMaterial({ color: 0xc8bda0, roughness: 0.95 }),
      bookCover: new THREE.MeshStandardMaterial({ color: 0x2f4a4a, roughness: 0.72 }),
      partition: new THREE.MeshStandardMaterial({ color: 0xb9b2a2, roughness: 0.72 }),
      mirror: new THREE.MeshBasicMaterial({ map: TEX.mirror }),
      porcelain: new THREE.MeshStandardMaterial({ color: 0xf0efe8, roughness: 0.2 }),
      stone: new THREE.MeshStandardMaterial({ color: 0xd6d3ca, roughness: 0.7 }),
      hazard: new THREE.MeshStandardMaterial({ color: 0xd9b93a, roughness: 0.6 }),
      monitor: new THREE.MeshBasicMaterial({ color: 0x2f63a8 }),
      frameWood: new THREE.MeshStandardMaterial({ color: 0xded3b8, roughness: 0.58 }),
      cream: new THREE.MeshStandardMaterial({ color: 0xded3b8, roughness: 0.55 }),
      doorLeaf: new THREE.MeshStandardMaterial({ color: 0xb98d5c, roughness: 0.62 }),
      flag: new THREE.MeshStandardMaterial({ map: TEX.flag, roughness: 0.92, side: THREE.DoubleSide }),
      ceil: std(TEX.ceiling, 0.95),
      board: std(TEX.board, 0.9),
      news: std(TEX.news, 0.9),
      desk: std(TEX.blueDesk, 0.48),
      locker: std(TEX.locker, 0.55, 0.35),
      screen: new THREE.MeshBasicMaterial({ map: TEX.screen }),
      stair: std(TEX.stair, 0.7),
      metal: std(TEX.metal, 0.45, 0.55),
      concrete: std(TEX.concrete, 0.9),
      canteen: std(TEX.canteenCeil, 0.9),
      paper: std(TEX.paper, 0.95),
      roster: std(TEX.roster, 0.95),
      posterSC: new THREE.MeshStandardMaterial({ map: TEX.posterSC, roughness: 0.9 }),
      posterEye: new THREE.MeshStandardMaterial({ map: TEX.posterEye, roughness: 0.9 }),
      white: new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.62 }),
      frameWhite: new THREE.MeshStandardMaterial({ color: 0xeceff2, roughness: 0.4, metalness: 0.25 }),
      blue: new THREE.MeshStandardMaterial({ color: 0x2f6db5, roughness: 0.5 }),
      blueLight: new THREE.MeshStandardMaterial({ color: 0x4a7fbd, roughness: 0.55 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.9 }),
      black: new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: 0.6 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x8fa8b8, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.22 }),
      curtain: new THREE.MeshStandardMaterial({ color: 0xc9b3ae, roughness: 0.95, side: THREE.DoubleSide }),
      metalLight: new THREE.MeshStandardMaterial({ color: 0xb9c0c6, roughness: 0.35, metalness: 0.6 }),
      red: new THREE.MeshStandardMaterial({ color: 0x9c2a20, roughness: 0.6 }),
      green: new THREE.MeshStandardMaterial({ color: 0x1e3b2a, roughness: 0.8 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xdde3e6, roughness: 0.22, metalness: 0.78 }),
      rail: new THREE.MeshStandardMaterial({ color: 0xc9d1d5, roughness: 0.18, metalness: 0.85 }),
      nose: new THREE.MeshStandardMaterial({ color: 0x3c4145, roughness: 0.85 }),
      woodDesk: new THREE.MeshStandardMaterial({ map: TEX.woodFloor, color: 0xd8c3a4, roughness: 0.6 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x8a6039, roughness: 0.62 }),
      clothRed: new THREE.MeshStandardMaterial({ color: 0x761a1e, roughness: 0.88 }),
      clothWhite: new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.92 }),
      chairRed: new THREE.MeshStandardMaterial({ color: 0x862222, roughness: 0.74 }),
      chairOffice: new THREE.MeshStandardMaterial({ color: 0x2f4a60, roughness: 0.78 }),
      chairPink: new THREE.MeshStandardMaterial({ color: 0xb03e52, roughness: 0.72 }),
      barTop: new THREE.MeshStandardMaterial({ color: 0x4a241c, roughness: 0.5 }),
      curtainMauve: new THREE.MeshStandardMaterial({ map: TEX.curtain, roughness: 0.95, side: THREE.DoubleSide }),
      greenFrame: new THREE.MeshStandardMaterial({ color: 0x3f6b55, roughness: 0.45, metalness: 0.2 }),
      pillow: new THREE.MeshStandardMaterial({ map: TEX.pillow, roughness: 0.96 }),
      face: new THREE.MeshStandardMaterial({ map: TEX.faceZhang, roughness: 0.72 }),
      faceBack: new THREE.MeshStandardMaterial({ map: TEX.backZhang, roughness: 0.9, transparent: true, alphaTest: 0.05, side: THREE.FrontSide }),
      skin: new THREE.MeshStandardMaterial({ color: 0xd9b08c, roughness: 0.75 }),
      sweaterBeige: new THREE.MeshStandardMaterial({ color: 0xcdbfa6, roughness: 0.9 }),
      sweaterGray: new THREE.MeshStandardMaterial({ color: 0x8d9095, roughness: 0.9 }),
      pants: new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.92 }),
      hair: new THREE.MeshStandardMaterial({ color: 0x1b1713, roughness: 0.95 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xc3a05a, roughness: 0.42, metalness: 0.5 }),
      creamCloth: new THREE.MeshStandardMaterial({ color: 0xe3d9c4, roughness: 0.95 }),
      pinkCloth: new THREE.MeshStandardMaterial({ color: 0xd8b7b4, roughness: 0.95 }),
      deskA: new THREE.MeshBasicMaterial({ map: TEX.deskA }),
      deskB: new THREE.MeshBasicMaterial({ map: TEX.deskB }),
      posterSkill: new THREE.MeshStandardMaterial({ map: TEX.posterSkill, roughness: 0.85 })
    };
    /* 顶级画质后处理：
       1) 所有 Standard 材质统一环境反射强度（金属强、织物弱）
       2) 没挂贴图凹凸的纯色材质共用细微颗粒凹凸，塑料/金属/漆面按类别调强度 */
    const db = TEX.detailBump;
    const BUMP_BY_NAME = {
      clothRed: 0.5, clothWhite: 0.5, creamCloth: 0.5, pinkCloth: 0.5, pillow: 0.5,
      doorLeaf: 0.05, metalLight: 0.06,
      paperOld: 0.35, sweaterBeige: 0.4, sweaterGray: 0.4, pants: 0.4, hair: 0.3,
      skin: 0.25, stone: 0.4, partition: 0.4, nose: 0.35,
      steel: 0.12, rail: 0.1, metalLight: 0.15, gold: 0.12, frameWhite: 0.15,
      porcelain: 0.1, glass: 0.05, black: 0.2, dark: 0.25, white: 0.25,
      blue: 0.2, blueLight: 0.2, green: 0.25, red: 0.2, woodDark: 0.3
    };
    const ENV_BY_NAME = {
      steel: 1.0, rail: 1.1, metalLight: 0.9, gold: 0.85, metal: 0.8, locker: 0.7,
      frameWhite: 0.6, porcelain: 0.7, glass: 0.9, tileRed: 0.7, floorLab: 0.7,
      clothRed: 0.25, clothWhite: 0.25, creamCloth: 0.25, pinkCloth: 0.25, pillow: 0.2,
      paperOld: 0.2, sweaterBeige: 0.3, sweaterGray: 0.3, pants: 0.3, hair: 0.15, skin: 0.35
    };
    for (const k in M) {
      const mt = M[k];
      if (!mt || !mt.isMeshStandardMaterial) continue;
      if (!mt.bumpMap) { mt.bumpMap = db; mt.bumpScale = (BUMP_BY_NAME[k] === undefined ? 0.3 : BUMP_BY_NAME[k]) * 0.28; }
      mt.envMapIntensity = ENV_BY_NAME[k] === undefined ? 0.5 : ENV_BY_NAME[k];
    }
  }

  /* ---------------- 基础工具（都写进当前楼层） ---------------- */
  function add(o) { CUR.group.add(o); return o; }
  function detach(o) { if (o && o.parent) o.parent.remove(o); }

  function uvBox(geo, sx, sy, sz) {
    const nor = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
      if (nx > 0.5) uv.setXY(i, uv.getX(i) * sz, uv.getY(i) * sy);
      else if (ny > 0.5) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sz);
      else uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
    }
    uv.needsUpdate = true;
  }

  function box(w, h, d, x, y, z, mat, opt) {
    opt = opt || {};
    const g = new THREE.BoxGeometry(w, h, d);
    if (opt.uv !== false) uvBox(g, w / (opt.unit || 1.2), h / (opt.unit || 1.2), d / (opt.unit || 1.2));
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    if (opt.ry) m.rotation.y = opt.ry;
    if (opt.rx) m.rotation.x = opt.rx;
    if (opt.rz) m.rotation.z = opt.rz;
    m.castShadow = opt.cast !== false;
    m.receiveShadow = true;
    add(m);
    if (opt.collide) {
      let ew = w, ed = d;
      if (opt.ry && Math.abs(Math.sin(opt.ry)) > 0.5) { ew = d; ed = w; }
      CUR.colliders.push({ minX: x - ew / 2, maxX: x + ew / 2, minZ: z - ed / 2, maxZ: z + ed / 2 });
    }
    return m;
  }

  function wall(x1, z1, x2, z2, opt) {
    opt = opt || {};
    const h = opt.h || WALL_H;
    const t = opt.t || T;
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz) + t;
    const g = new THREE.BoxGeometry(len, h, t);
    uvBox(g, len / 2.4, h / 2.4, t / 2.4);
    const m = new THREE.Mesh(g, opt.mat || M.wall);
    m.position.set((x1 + x2) / 2, h / 2 + (opt.y || 0), (z1 + z2) / 2);
    m.rotation.y = Math.atan2(-dz, dx);
    m.castShadow = true; m.receiveShadow = true;
    add(m);
    const pad = opt.colPad === undefined ? t / 2 + 0.02 : opt.colPad;
    CUR.colliders.push({
      minX: Math.min(x1, x2) - pad, maxX: Math.max(x1, x2) + pad,
      minZ: Math.min(z1, z2) - pad, maxZ: Math.max(z1, z2) + pad,
      wall: true
    });
    return m;
  }

  function isWcDoorOpen(o) {
    return (Math.abs(o.x1 - 3.0) < 1e-4 && Math.abs(o.x2 - 4.0) < 1e-4) ||
      (Math.abs(o.x1 - 6.6) < 1e-4 && Math.abs(o.x2 - 7.6) < 1e-4);
  }

  /* 墙面独立饰面（不烘进墙体贴图，门楣/半墙不会串墙裙色）：sideSign 选择墙法线哪一侧朝向房间 */
  function cladPlane(x1, z1, x2, z2, sideSign, thick, y0, h, mat, unitW, unitH) {
    const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
    if (L < 0.05) return null;
    const px = sideSign * (-dz / L), pz = sideSign * (dx / L);
    const off = thick / 2 + 0.004;
    const geo = new THREE.PlaneGeometry(L, h);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / unitW, uv.getY(i) * h / unitH);
    const m = new THREE.Mesh(geo, mat);
    m.position.set((x1 + x2) / 2 + px * off, y0 + h / 2, (z1 + z2) / 2 + pz * off);
    m.rotation.y = Math.atan2(px, pz);
    m.receiveShadow = true; m.castShadow = false;
    add(m);
    return m;
  }
  function cladBar(x1, z1, x2, z2, sideSign, thick, outDist, depth, y0, h, mat) {
    const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
    if (L < 0.05) return null;
    const px = sideSign * (-dz / L), pz = sideSign * (dx / L);
    const cx = (x1 + x2) / 2 + px * (thick / 2 + outDist);
    const cz = (z1 + z2) / 2 + pz * (thick / 2 + outDist);
    return box(L, h, depth, cx, y0 + h / 2, cz, mat, { uv: false, cast: false, ry: Math.atan2(-dz, dx) });
  }

  // 走廊实拍：浅驼色护墙板（高 0.90m）+ 顶部白色压条 + 底部深灰踢脚线，上半墙保持白漆
  function corridorDado(x1, z1, x2, z2, sideSign, thick) {
    const t = thick || T;
    cladPlane(x1, z1, x2, z2, sideSign, t, 0.085, 0.775, M.wallDadoTan, 2.0, 0.775);
    cladBar(x1, z1, x2, z2, sideSign, t, 0.009, 0.018, 0.86, 0.034, M.dadoTrim);
    cladBar(x1, z1, x2, z2, sideSign, t, 0.006, 0.012, 0, 0.085, M.skirtDark);
  }

  // 教室实拍：白色方砖墙（20cm 方砖、浅灰细缝）通铺内侧墙面 + 1.45m 细腰线
  function classroomTiles(x1, z1, x2, z2, sideSign, thick, h, waist) {
    const t = thick || T;
    const hh = h || (WALL_H - 0.02);
    cladPlane(x1, z1, x2, z2, sideSign, t, 0.0, hh, M.wallTileWhite, 2.4, 2.4);
    if (waist !== false) cladBar(x1, z1, x2, z2, sideSign, t, 0.007, 0.014, 1.45, 0.02, M.dadoTrim);
  }

  function slab(x1, z1, x2, z2, mat, y, up) {
    const w = Math.abs(x2 - x1), d = Math.abs(z2 - z1);
    const g = new THREE.PlaneGeometry(w, d);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 3, uv.getY(i) * d / 3);
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = up ? Math.PI / 2 : -Math.PI / 2;
    m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    m.receiveShadow = true;
    add(m);
    return m;
  }

  /* ---------------- 灯：吊杆灯管 ---------------- */
  function tube(x, y, z, opt) {
    opt = opt || {};
    const w = opt.w || 1.3;
    const g = new THREE.Group(); g.position.set(x, y, z); add(g);
    for (const dx of [-w / 2 + 0.2, w / 2 - 0.2]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6), M.metalLight);
      rod.position.set(dx, 0.21, 0); g.add(rod);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.16), M.metalLight);
    body.castShadow = true; g.add(body);
    const tubeMat = new THREE.MeshBasicMaterial({ color: opt.color || 0xf2f4f0 });
    const t = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.04, 0.11), tubeMat);
    t.position.y = -0.05; g.add(t);
    const l = new THREE.PointLight(opt.color || 0xf4f2e8, opt.on ? 1.5 : 0, opt.dist || 9, 1.6);
    l.position.set(0, -0.16, 0); g.add(l);
    const rec = { light: l, tubeMat: tubeMat, tube: t, on: !!opt.on, base: opt.base || 1.45, flick: opt.flick || 0, phase: Math.random() * 9 };
    CUR.lamps.push(rec);
    return rec;
  }

  /* ---------------- 课桌（蓝色台面 + 白色包边 + 白色书斗 + 白色烤漆钢架） ---------------- */
  function desk(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.46), M.frameWhite);
    rim.position.y = 0.7325; rim.castShadow = true; rim.receiveShadow = true; g.add(rim);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.0175, 0.44), M.desk);
    top.position.y = 0.759; top.castShadow = true; top.receiveShadow = true; g.add(top);
    // 敞口白色书斗（底板 + 四壁）
    const tb = stdM(0xeceef0, 0.6, 0.05);
    gbox(g, 0.52, 0.014, 0.34, 0, 0.565, 0, tb);
    for (const sz of [-0.168, 0.168]) gbox(g, 0.52, 0.105, 0.012, 0, 0.618, sz, tb);
    for (const sx of [-0.254, 0.254]) gbox(g, 0.012, 0.105, 0.34, sx, 0.618, 0, tb);
    // 金属书斗侧片 + 桌侧挂钩
    for (const sx of [-0.272, 0.272]) gbox(g, 0.008, 0.09, 0.30, sx, 0.61, 0, M.metalLight);
    gbox(g, 0.045, 0.012, 0.014, 0.295, 0.675, 0.08, M.metalLight);
    gbox(g, 0.012, 0.038, 0.014, 0.316, 0.66, 0.08, M.metalLight);
    // 四腿 + 蓝色脚套 + 蓝色高度调节卡扣
    for (const sx of [-0.26, 0.26]) for (const sz of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.7, 0.035), M.frameWhite);
      leg.position.set(sx, 0.35, sz); leg.castShadow = true; g.add(leg);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), M.blue);
      cap.position.set(sx, 0.025, sz); g.add(cap);
      gbox(g, 0.052, 0.05, 0.052, sx, 0.36, sz, M.blue);
    }
    // 后沿挡书条 + 四周低位横撑（白色烤漆钢架）
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.035, 0.02), M.frameWhite);
    lip.position.set(0, 0.785, -0.205); g.add(lip);
    for (const sx of [-0.26, 0.26]) {
      gbox(g, 0.03, 0.03, 0.36, sx, 0.13, 0, M.frameWhite);
    }
    for (const sz of [-0.18, 0.18]) gbox(g, 0.52, 0.028, 0.028, 0, 0.13, sz, M.frameWhite);
    const rot = ry && Math.abs(Math.sin(ry)) > 0.5;
    const hw = rot ? 0.22 : 0.30, hd = rot ? 0.30 : 0.22;
    CUR.colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
    return g;
  }

  /* ---------------- 学生椅（蓝塑料座靠 + 白钢腿 + 蓝色脚套/卡扣） ---------------- */
  function chair(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.4), M.blueLight);
    seat.position.y = 0.445; seat.castShadow = true; g.add(seat);
    gbox(g, 0.44, 0.018, 0.42, 0, 0.42, 0, M.frameWhite);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.34), stdM(0x7ea6d8, 0.85));
    pad.position.y = 0.478; g.add(pad);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.045), M.blueLight);
    back.position.set(0, 0.69, 0.19); back.castShadow = true; g.add(back);
    gbox(g, 0.43, 0.025, 0.052, 0, 0.86, 0.19, M.frameWhite);
    gbox(g, 0.43, 0.022, 0.052, 0, 0.525, 0.19, M.frameWhite);
    for (const sx of [-0.17, 0.17]) for (const sz of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.03), M.frameWhite);
      leg.position.set(sx, 0.22, sz); g.add(leg);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.045), M.blue);
      cap.position.set(sx, 0.02, sz); g.add(cap);
      if (sz > 0) gbox(g, 0.04, 0.32, 0.04, sx, 0.58, sz, M.frameWhite);
    }
    gbox(g, 0.34, 0.024, 0.024, 0, 0.14, -0.16, M.frameWhite);
    gbox(g, 0.34, 0.024, 0.024, 0, 0.14, 0.16, M.frameWhite);
    return g;
  }

  /* ---------------- 倒扣在课桌上的椅子（白 T 型钢架朝天 + 蓝色脚套） ---------------- */
  function chairFlip(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.4), M.blueLight);
    seat.position.y = 0.80; seat.castShadow = true; g.add(seat);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.022, 0.34), stdM(0xdfe4ea, 0.8));
    pad.position.y = 0.835; g.add(pad);
    for (const sx of [-0.17, 0.17]) for (const sz of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.032), M.frameWhite);
      leg.position.set(sx, 1.05, sz); g.add(leg);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.04, 0.048), M.blue);
      cap.position.set(sx, 1.27, sz); g.add(cap);
      gbox(g, 0.048, 0.048, 0.048, sx, 1.14, sz, M.blue);
    }
    for (const sz of [-0.16, 0.16]) gbox(g, 0.36, 0.03, 0.03, 0, 1.12, sz, M.frameWhite);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.05), M.blueLight);
    back.position.set(0, 0.63, 0.245); back.castShadow = true; g.add(back);
    return g;
  }

  /* ---------------- 外墙大窗（夜色玻璃 + 白框 + 窗帘杆 + 窗帘，可加铁护栏与指定窗帘色） ---------------- */
  function extWindow(cx, wallZ, dirZ, w, h, opt) {
    opt = opt || {};
    const sill = 0.95, y0 = sill + h / 2;
    const zi = wallZ + dirZ * 0.115;
    const face = dirZ > 0 ? 0 : Math.PI;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ color: 0x101821, roughness: 0.14, metalness: 0.3, side: THREE.DoubleSide }));
    glass.position.set(cx, y0, zi + dirZ * 0.012); glass.rotation.y = face; add(glass);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.5),
      new THREE.MeshBasicMaterial({ color: 0x1c2836, transparent: true, opacity: 0.5 }));
    glow.position.set(cx, y0 + 0.2, zi + dirZ * 0.018); glow.rotation.y = face; add(glow);
    const fz = zi + dirZ * 0.03;
    box(w + 0.14, 0.09, 0.09, cx, y0 + h / 2 + 0.02, fz, M.frameWhite, { uv: false });
    box(w + 0.14, 0.09, 0.09, cx, y0 - h / 2 - 0.02, fz, M.frameWhite, { uv: false });
    box(0.09, h + 0.1, 0.09, cx - w / 2 - 0.02, y0, fz, M.frameWhite, { uv: false });
    box(0.09, h + 0.1, 0.09, cx + w / 2 + 0.02, y0, fz, M.frameWhite, { uv: false });
    box(0.05, h, 0.06, cx, y0, fz, M.frameWhite, { uv: false });
    box(w, 0.05, 0.06, cx, y0 + h * 0.18, fz, M.frameWhite, { uv: false });
    box(w + 0.24, 0.06, 0.22, cx, sill - 0.03, zi + dirZ * 0.08, M.white, { unit: 0.6 });
    if (opt.bars) {
      const bz = zi + dirZ * 0.055;
      const nb = Math.max(4, Math.round(w / 0.22));
      for (let i = 0; i <= nb; i++) {
        box(0.022, h, 0.022, cx - w / 2 + (w * i) / nb, y0, bz, M.metal, { uv: false, cast: false });
      }
      for (const yy of [y0 - h * 0.3, y0 + h * 0.3]) box(w, 0.024, 0.024, cx, yy, bz, M.metal, { uv: false, cast: false });
    }
    const rodY = sill + h + 0.22, rz = zi + dirZ * 0.17;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, w + 0.9, 8), M.metalLight);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(cx, rodY, rz); add(rod);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.metalLight);
      fin.position.set(cx + s * (w / 2 + 0.45), rodY, rz); add(fin);
    }
    const cm = opt.curtainMat || M.curtainMauve;
    const ch = h + 0.5, cy = rodY - 0.06 - ch / 2;
    if (opt.half) {
      const cur = pleatedCurtain(w * 0.62, ch, cm);
      cur.position.set(cx - w * 0.19, cy, rz); cur.rotation.y = face; add(cur);
      const cur2 = pleatedCurtain(0.52, ch, cm);
      cur2.position.set(cx + w / 2 + 0.16, cy, rz); cur2.rotation.y = face; add(cur2);
    } else {
      for (const s of [-1, 1]) {
        const cur = pleatedCurtain(0.56, ch, cm);
        cur.position.set(cx + s * (w / 2 + 0.14), cy, rz); cur.rotation.y = face; add(cur);
      }
    }
  }

  /* ---------------- 墙角球形摄像头 ---------------- */
  function domeCam(x, z) {
    const g = new THREE.Group(); g.position.set(x, 3.16, z); add(g);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.07, 10), M.white);
    g.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.25 }));
    dome.position.y = -0.05; dome.scale.y = 0.75; g.add(dome);
  }

  /* ---------------- 讲台上的笔记本电脑 ---------------- */
  function laptopOn(x, y, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; add(g);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.22), M.dark);
    base.castShadow = true; g.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.014), M.black);
    lid.position.set(0, 0.1, -0.11); lid.rotation.x = -0.3; g.add(lid);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x223038 }));
    glow.position.set(0, 0.104, -0.102); glow.rotation.x = -0.3; g.add(glow);
  }

  /* ---------------- 教室后门的分类垃圾桶（蓝 + 黑） ---------------- */
  function binPair(x, z) {
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.165, 0.52, 10), M.blue);
    b1.position.set(x, 0.26, z); b1.castShadow = true; add(b1);
    const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.165, 0.52, 10), M.dark);
    b2.position.set(x + 0.46, 0.26, z); b2.castShadow = true; add(b2);
    const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 10), M.dark);
    l1.position.set(x, 0.53, z); add(l1);
    const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 10), M.black);
    l2.position.set(x + 0.46, 0.53, z); add(l2);
    CUR.colliders.push({ minX: x - 0.2, maxX: x + 0.66, minZ: z - 0.2, maxZ: z + 0.2 });
  }

  /* ---------------- 木椅（机房） ---------------- */
  function chairWood(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.4), M.deskWood);
    seat.position.y = 0.44; seat.castShadow = true; g.add(seat);
    for (const sx of [-0.17, 0.17]) for (const sz of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.04), M.deskWood);
      leg.position.set(sx, 0.22, sz); g.add(leg);
    }
    for (const sx of [-0.17, 0.17]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.04), M.deskWood);
      post.position.set(sx, 0.63, -0.2); g.add(post);
    }
    for (const yy of [0.62, 0.76]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.035), M.deskWood);
      slat.position.set(0, yy, -0.2); g.add(slat);
    }
  }

  /* ---------------- 门 ---------------- */
  function makeDoor(o) {
    const w = o.w, h = o.h || 2.1;
    const g = new THREE.BoxGeometry(w, h, 0.06);
    g.translate(w / 2, 0, 0);
    uvBox(g, w / 1.0, h / 2.1, 0.1);
    const leaf = new THREE.Mesh(g, o.mat || M.doorLeaf);
    leaf.position.set(o.x, h / 2, o.z);
    leaf.rotation.y = o.ry;
    leaf.castShadow = true; leaf.receiveShadow = true;
    add(leaf);

    // 门套（只在横向门洞上画，让门看起来是「门洞」而不是柜子）
    if (o.ry === 0) {
      // 门套嵌在墙里（墙厚 0.22，套厚 0.20），不做成凸出的框
      const fh = h + 0.33;
      box(0.08, fh, 0.20, o.x - 0.04, fh / 2, o.z, M.frameWood, { uv: false });
      box(0.08, fh, 0.20, o.x + w + 0.04, fh / 2, o.z, M.frameWood, { uv: false });
      box(w + 0.16, 0.08, 0.20, o.x + w / 2, fh - 0.04, o.z, M.frameWood, { uv: false });
      box(w + 0.16, 0.08, 0.20, o.x + w / 2, h + 0.04, o.z, M.frameWood, { uv: false });
      // 上亮子
      const ts = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.10, 0.24),
        new THREE.MeshBasicMaterial({ color: 0x8fa6b4, side: THREE.DoubleSide }));
      ts.position.set(o.x + w / 2, h + 0.185, o.z); add(ts);
      // 蓝色房号牌：贴在走廊那面墙上，门套正上方
      if (o.name) {
        const np = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11),
          new THREE.MeshBasicMaterial({ map: TEX.numPlate(o.name) }));
        np.position.set(o.x + w / 2, fh + 0.18, o.z + 0.113); add(np);
      }
    }

    // 门上观察窗
    if (o.win !== false) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.02), M.glass);
      win.position.set(w * 0.5, 0.28, 0.035);
      leaf.add(win);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.015), M.frameWhite);
      fr.position.set(w * 0.5, 0.28, 0.02);
      leaf.add(fr);
    }
    // 执手
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.03), M.metalLight);
    hd.position.set(w - 0.12, -0.02, 0.055); leaf.add(hd);

    if (o.name) {
      const pt = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17),
        new THREE.MeshStandardMaterial({ map: TEX.plate(o.name, o.sub), roughness: 0.6 }));
      pt.position.set(w - 0.42, h / 2 - 0.62, 0.05);
      leaf.add(pt);
    }

    const dirx = Math.cos(o.ry), dirz = -Math.sin(o.ry);
    const ax = o.x, az = o.z, bx = o.x + dirx * w, bz = o.z + dirz * w;
    const col = {
      minX: Math.min(ax, bx) - 0.08, maxX: Math.max(ax, bx) + 0.08,
      minZ: Math.min(az, bz) - 0.08, maxZ: Math.max(az, bz) + 0.08,
      off: false
    };
    CUR.colliders.push(col);

    const d = {
      leaf, col, open: false, locked: !!o.locked, w, h,
      baseRy: o.ry,
      swing: o.swing === undefined ? 1.5 : o.swing,
      label: o.label || '门',
      onOpen: o.onOpen
    };
    CUR.doors.push(d);
    CUR.doors[o.key] = d;

    leaf.userData.irec = true;
    CUR.interacts.push({
      obj: leaf, range: 3.2, door: d,
      prompt: function () {
        if (d.open) return '关上 · ' + d.label;
        if (d.locked) return d.lockedHint || (d.label + ' · <b>锁住了</b>');
        return '打开 · ' + d.label;
      },
      use: function () { toggleDoor(d); }
    });
    return d;
  }

  function toggleDoor(d, byNPC) {
    if (!d || d.locked) {
      if (d && d.locked) {
        G.sfx('locked');
        if (d.lockedHint) G.say(d.lockedHint, 2800);
      }
      return;
    }
    const now = performance.now();
    // 玩家刚关上的门，短时间内不被走动的 NPC 自动顶开
    if (byNPC && d.open === false && d._npcBlockUntil && now < d._npcBlockUntil) return;
    d.open = !d.open;
    if (d.col) d.col.off = true;
    if (!d.open && !byNPC) d._npcBlockUntil = now + 6000;
    G.sfx('door');
    d.anim = { from: d.leaf.rotation.y, to: d.baseRy + (d.open ? d.swing : 0), t: 0, dur: 0.5 };
    if (d.open && G.onDoorOpened) { try { G.onDoorOpened(d); } catch (e) { } }
  }

  /* ---------------- 交互物 ---------------- */
  function item(obj, cfg) {
    obj.userData.irec = true;
    add(obj);
    const rec = Object.assign({ obj, range: 2.8, taken: false, hidden: false }, cfg);
    const p = rec.prompt, u = rec.use;
    rec.prompt = function () { return rec.hidden ? null : p(); };
    rec.use = function () { if (!rec.hidden) u(); };
    CUR.interacts.push(rec);
    return rec;
  }

  function plain(rec) {
    if (rec.obj) rec.obj.traverse(o => { o.userData.irec = true; });
    CUR.interacts.push(rec);
    return rec;
  }

  function flat(text, w, h, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = color || '#1c7a4a'; x.fillRect(0, 0, 256, 64);
    x.fillStyle = '#f2f6f2'; x.font = 'bold 34px "Microsoft YaHei", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 128, 34);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
  }

  /* ---------------- 精修建模通用工具（直接挂到指定父级 group，不改写 CUR.group） ---------------- */
  const _matCache = {};
  function stdM(hex, rough, metal, extra) {
    const key = 's' + hex + '_' + (rough === undefined ? 0.6 : rough) + '_' + (metal || 0) + (extra && extra.emissive ? '_' + extra.emissive : '');
    if (_matCache[key]) return _matCache[key];
    const m = new THREE.MeshStandardMaterial(Object.assign({
      color: hex, roughness: rough === undefined ? 0.6 : rough, metalness: metal || 0
    }, extra || {}));
    _matCache[key] = m;
    return m;
  }

  function cachedTex(key, w, h, draw, repeat) {
    if (_matCache['t_' + key]) return _matCache['t_' + key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
    _matCache['t_' + key] = t;
    return t;
  }

  function gbox(p, w, h, d, x, y, z, mat, rx, ry, rz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function gcyl(p, rt, rb, h, x, y, z, mat, seg, rx, ry, rz) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function gplane(p, w, h, x, y, z, mat, rx, ry, rz) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function limbSeg(p, ax, ay, az, bx, by, bz, r1, r2, mat, seg) {
    const va = new THREE.Vector3(ax, ay, az), vb = new THREE.Vector3(bx, by, bz);
    const dir = vb.clone().sub(va);
    const len = Math.max(0.001, dir.length());
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, seg || 12), mat);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true; m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function roundedShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function roundedBoxGeo(w, h, depth, r, bevel) {
    const g = new THREE.ExtrudeGeometry(roundedShape(w, h, r), {
      depth: Math.max(0.002, depth - (bevel || 0) * 2),
      bevelEnabled: (bevel || 0) > 0, bevelThickness: bevel || 0.002,
      bevelSize: (bevel || 0) * 0.9, bevelSegments: 2, curveSegments: 5
    });
    g.computeBoundingBox();
    const bb = g.boundingBox;
    const zspan = Math.max(0.0001, bb.max.z - bb.min.z);
    g.translate(0, 0, -(bb.min.z + bb.max.z) / 2);
    g.scale(1, 1, depth / zspan);
    g.boundingBox = null;
    return g;
  }

  function pleatedCurtain(w, h, mat) {
    const g = new THREE.PlaneGeometry(w, h, 18, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      pos.setZ(i, Math.sin(px / w * Math.PI * 9) * 0.032);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function woodTableMat() {
    if (_matCache.woodTable) return _matCache.woodTable;
    const t = cachedTex('lightWalnut', 512, 256, function (g, W, H) {
      g.fillStyle = '#d6b184'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 130; i++) {
        const yy = (i / 130) * H + (Math.sin(i * 3.7) * 1.5);
        g.strokeStyle = i % 3 === 0 ? 'rgba(150,104,58,0.22)' : 'rgba(238,208,164,0.20)';
        g.lineWidth = 0.8 + (i % 4) * 0.5;
        g.beginPath(); g.moveTo(0, yy);
        for (let xx = 0; xx <= W; xx += 32) {
          g.lineTo(xx, yy + Math.sin(xx * 0.02 + i) * 2.2);
        }
        g.stroke();
      }
    }, true);
    _matCache.woodTable = new THREE.MeshStandardMaterial({ map: t, roughness: 0.58, metalness: 0.03 });
    return _matCache.woodTable;
  }

  function drawBow2d(g, x, y, s, col, hi) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-34, -30, -48, 12, -8, 8); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(34, -30, 48, 12, 8, 8); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-5, 4); g.lineTo(-18, 32); g.lineTo(-6, 28); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(5, 4); g.lineTo(18, 32); g.lineTo(6, 28); g.closePath(); g.fill();
    g.strokeStyle = hi || 'rgba(255,255,255,0.6)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-30, -10); g.quadraticCurveTo(-20, -14, -8, -4); g.stroke();
    g.beginPath(); g.moveTo(30, -10); g.quadraticCurveTo(20, -14, 8, -4); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(0, 2, 8, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  function drawAnimeChar(g, cx, cy, s, hair, eye, twin) {
    g.save(); g.translate(cx, cy); g.scale(s, s);
    g.fillStyle = hair;
    if (twin) {
      for (const sd of [-1, 1]) {
        g.beginPath(); g.ellipse(sd * 62, 46, 24, 72, sd * 0.22, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.beginPath(); g.moveTo(-56, -20); g.bezierCurveTo(-78, 60, -66, 128, -44, 142);
      g.lineTo(44, 142); g.bezierCurveTo(66, 128, 78, 60, 56, -20); g.closePath(); g.fill();
    }
    g.fillStyle = '#ffe8d9';
    g.fillRect(-11, 38, 22, 26);
    g.fillStyle = '#f4f7fb';
    g.beginPath(); g.moveTo(-62, 132); g.quadraticCurveTo(-56, 62, -18, 58);
    g.lineTo(18, 58); g.quadraticCurveTo(56, 62, 62, 132); g.closePath(); g.fill();
    g.fillStyle = '#2f5d8a';
    g.beginPath(); g.moveTo(-26, 58); g.lineTo(0, 86); g.lineTo(26, 58); g.lineTo(34, 64); g.lineTo(0, 96); g.lineTo(-34, 64); g.closePath(); g.fill();
    drawBow2d(g, 0, 86, 0.55, '#f27fb8', '#ffd6ec');
    g.fillStyle = '#ffe8d9';
    g.beginPath(); g.ellipse(0, 4, 46, 52, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,140,170,0.35)';
    g.beginPath(); g.ellipse(-26, 20, 11, 6, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(26, 20, 11, 6, 0, 0, Math.PI * 2); g.fill();
    for (const sd of [-1, 1]) {
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(sd * 19, 10, 11, 13, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = eye; g.beginPath(); g.ellipse(sd * 19, 11, 9, 11.5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1c2638'; g.beginPath(); g.arc(sd * 19, 12, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sd * 19 - 3, 6, 3.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#233042'; g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sd * 8, 2); g.quadraticCurveTo(sd * 19, -5, sd * 30, 2); g.stroke();
    }
    g.strokeStyle = '#b56b6b'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 26, 6, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.fillStyle = hair;
    g.beginPath(); g.moveTo(-50, -2); g.bezierCurveTo(-54, -62, 54, -62, 50, -2);
    g.bezierCurveTo(38, -22, 32, -6, 24, -22); g.bezierCurveTo(14, -10, 8, -24, 0, -16);
    g.bezierCurveTo(-10, -26, -18, -10, -28, -22); g.bezierCurveTo(-38, -6, -44, -22, -50, -2);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 3;
    g.beginPath(); g.arc(0, -12, 32, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
    drawBow2d(g, twin ? 44 : -38, -30, 0.75, '#5ec8f2', '#e6f9ff');
    g.restore();
  }

  function drawBlueAnimeWall(g, W, H) {
    // 蓝白多层次天空渐变 + 日晕 + 云层 + 城市天际线 + 蓝白机甲滑翔翼插画（不再画三个圆脸小人）
    const gr = g.createLinearGradient(0, 0, W * 0.25, H);
    gr.addColorStop(0, '#1d6db5'); gr.addColorStop(0.35, '#4ca3dc'); gr.addColorStop(0.7, '#9cd7f2'); gr.addColorStop(1, '#eef9ff');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);

    const sun = g.createRadialGradient(W * 0.80, H * 0.18, 4, W * 0.80, H * 0.18, H * 0.62);
    sun.addColorStop(0, 'rgba(255,255,255,0.85)'); sun.addColorStop(0.3, 'rgba(255,255,255,0.32)'); sun.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sun; g.fillRect(0, 0, W, H);

    // 斜向光束
    g.save(); g.translate(W * 0.66, 0); g.rotate(-0.42);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.07 + (i % 2) * 0.05) + ')';
      g.fillRect(-120 + i * 52, -80, 16 + (i % 3) * 12, H + 200);
    }
    g.restore();

    // 柔云团（径向渐变白雾 + 底部淡蓝阴影）
    function cloud(cx, cy, s, a) {
      g.save(); g.translate(cx, cy); g.scale(s, s * 0.62);
      for (const p of [[-36, 6, 30], [-12, -8, 36], [20, -4, 32], [42, 8, 24], [4, 10, 40]]) {
        const rg = g.createRadialGradient(p[0], p[1], 2, p[0], p[1], p[2]);
        rg.addColorStop(0, 'rgba(255,255,255,' + a + ')'); rg.addColorStop(0.7, 'rgba(245,251,255,' + (a * 0.75) + ')'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(p[0], p[1], p[2], 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
    cloud(W * 0.24, H * 0.24, 1.3, 0.55); cloud(W * 0.86, H * 0.40, 1.5, 0.5); cloud(W * 0.52, H * 0.66, 1.9, 0.65); cloud(W * 0.12, H * 0.58, 1.4, 0.6);

    // 远景城市天际线两层剪影
    g.fillStyle = 'rgba(105,165,212,0.26)';
    for (let i = 0; i < 18; i++) {
      const bx = i * 30, bh = 24 + ((i * 37) % 48), bw = 22 + (i % 3) * 5;
      g.fillRect(bx, H * 0.84 - bh, bw, bh);
      if (i % 4 === 1) g.fillRect(bx + bw * 0.45, H * 0.84 - bh - 14, 2, 14);
    }
    g.fillStyle = 'rgba(54,112,168,0.30)';
    for (let i = 0; i < 14; i++) {
      const bx = 6 + i * 38, bh = 18 + ((i * 53) % 34), bw = 26 + (i % 2) * 6;
      g.fillRect(bx, H * 0.88 - bh, bw, bh);
      g.fillStyle = 'rgba(235,248,255,0.35)';
      for (let wy = 0; wy < 3; wy++) g.fillRect(bx + 5, H * 0.88 - bh + 6 + wy * 8, 3, 3);
      g.fillStyle = 'rgba(54,112,168,0.30)';
    }
    const haze = g.createLinearGradient(0, H * 0.68, 0, H * 0.92);
    haze.addColorStop(0, 'rgba(225,246,255,0)'); haze.addColorStop(1, 'rgba(232,248,255,0.88)');
    g.fillStyle = haze; g.fillRect(0, H * 0.68, W, H * 0.24);

    // 蓝白机甲滑翔翼 / 飞行器主视觉（锐利折面装甲、青色推进焰与长航迹）
    g.save(); g.translate(W * 0.60, H * 0.40); g.rotate(-0.24); g.scale(W / 512, W / 512);
    // 后方航迹
    const trail = g.createLinearGradient(-240, 40, 0, 0);
    trail.addColorStop(0, 'rgba(255,255,255,0)'); trail.addColorStop(1, 'rgba(235,250,255,0.85)');
    g.fillStyle = trail;
    g.beginPath(); g.moveTo(-240, 36); g.lineTo(10, 2); g.lineTo(10, 12); g.lineTo(-240, 48); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-220, -6); g.lineTo(-20, -16); g.lineTo(-20, -10); g.lineTo(-220, 4); g.closePath(); g.fill();
    // 后掠主翼两片
    function armorWing(dir) {
      g.save(); g.scale(1, dir);
      g.fillStyle = '#2b6aa8';
      g.beginPath(); g.moveTo(-12, 8); g.lineTo(-96, 62); g.lineTo(-62, 72); g.lineTo(18, 22); g.closePath(); g.fill();
      g.fillStyle = '#f7fbff'; g.strokeStyle = '#3f82bd'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(-6, 0); g.lineTo(-112, 46); g.lineTo(-86, 56); g.lineTo(12, 14); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#63b6ec';
      g.beginPath(); g.moveTo(-10, 8); g.lineTo(-84, 42); g.lineTo(-68, 47); g.lineTo(2, 14); g.closePath(); g.fill();
      // 白色翼尖高光条
      g.strokeStyle = '#ffffff'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-100, 47); g.lineTo(-8, 4); g.stroke();
      g.restore();
    }
    armorWing(1); armorWing(-1);
    // 中央机身与座舱
    g.fillStyle = '#eef7ff'; g.strokeStyle = '#2d6da8'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(44, 0); g.lineTo(-8, -18); g.lineTo(-34, 0); g.lineTo(-8, 18); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#2b8fd6';
    g.beginPath(); g.moveTo(24, -5); g.lineTo(-4, -9); g.lineTo(-14, 0); g.lineTo(-4, 9); g.lineTo(24, 5); g.closePath(); g.fill();
    g.fillStyle = '#bdf3ff'; g.fillRect(-6, -2, 22, 4);
    // 尾部青色推进光
    g.shadowColor = '#5ee8ff'; g.shadowBlur = 16;
    g.fillStyle = 'rgba(120,238,255,0.9)';
    g.beginPath(); g.ellipse(-36, 0, 18, 7, 0, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;
    g.restore();

    // 星芒与漂浮光点
    function star4(cx, cy, r, a) {
      g.save(); g.globalAlpha = a; g.fillStyle = '#ffffff';
      g.beginPath(); g.moveTo(cx, cy - r); g.quadraticCurveTo(cx, cy, cx + r, cy); g.quadraticCurveTo(cx, cy, cx, cy + r);
      g.quadraticCurveTo(cx, cy, cx - r, cy); g.quadraticCurveTo(cx, cy, cx, cy - r); g.fill(); g.restore();
    }
    for (const sp of [[0.42, 0.18, 9, 0.9], [0.78, 0.55, 7, 0.8], [0.32, 0.44, 6, 0.75], [0.88, 0.22, 11, 0.9], [0.68, 0.72, 6, 0.7], [0.2, 0.36, 5, 0.7]]) {
      star4(W * sp[0], H * sp[1], sp[2], sp[3]);
    }

    // 右侧白色几何飞翼徽记（参考 #15 白翼构图）
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineCap = 'round';
    g.lineWidth = 6; g.beginPath(); g.moveTo(W * 0.87, H * 0.76); g.lineTo(W * 0.92, H * 0.33); g.stroke();
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(W * 0.84, H * 0.48); g.lineTo(W * 0.94, H * 0.37); g.stroke();

    // 两列精致圆角桌面图标（图标渐变+小符号+下方标签）
    function rr(x, y, w, h, r) {
      g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
      g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
      g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
      g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath();
    }
    const iconCols = [['#3f8ef2', '#2b67c4'], ['#5ac8a0', '#389b78'], ['#f4a83b', '#d9861c'], ['#ef6b7a', '#c94456'], ['#9b7bf2', '#7354cc'], ['#58b8e8', '#318bc0'], ['#f28a4b', '#cc6224'], ['#6b7d94', '#48586b']];
    for (let i = 0; i < 8; i++) {
      const col = i % 2, row = Math.floor(i / 2);
      const ix = 12 + col * 32, iy = 12 + row * 38, iw = 22, ih = 22;
      g.save(); g.shadowColor = 'rgba(10,35,60,0.3)'; g.shadowBlur = 4;
      const ig = g.createLinearGradient(ix, iy, ix, iy + ih);
      ig.addColorStop(0, iconCols[i][0]); ig.addColorStop(1, iconCols[i][1]);
      g.fillStyle = ig; rr(ix, iy, iw, ih, 5); g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      if (i % 4 === 0) { rr(ix + 4, iy + 7, 14, 10, 2); g.fill(); g.fillRect(ix + 4, iy + 5, 8, 4); }
      else if (i % 4 === 1) { g.beginPath(); g.arc(ix + 11, iy + 11, 6.5, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.stroke(); }
      else if (i % 4 === 2) { g.beginPath(); g.moveTo(ix + 6, iy + 8); g.lineTo(ix + 11, iy + 12); g.lineTo(ix + 6, iy + 16); g.closePath(); g.fill(); }
      else { g.fillRect(ix + 5, iy + 6, 12, 2.5); g.fillRect(ix + 5, iy + 10, 12, 2.5); g.fillRect(ix + 5, iy + 14, 8, 2.5); }
      g.fillStyle = 'rgba(255,255,255,0.88)'; g.fillRect(ix + 2, iy + 26, 18, 3);
    }

    // 底部毛玻璃任务栏
    g.fillStyle = 'rgba(20,42,68,0.68)'; g.fillRect(0, H - 20, W, 20);
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(0, H - 20, W, 1);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = iconCols[i][0]; rr(W / 2 - 66 + i * 20, H - 16, 12, 12, 3); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '9px Arial'; g.textAlign = 'right'; g.fillText('22:47', W - 8, H - 6); g.textAlign = 'left';
  }

  function zhangWallTex() {
    const t = cachedTex('zhangWallL2', 512, 320, function (g, W, H) { drawBlueAnimeWall(g, W, H); });
    return new THREE.MeshBasicMaterial({ map: t });
  }

  function zhangLockWallTex() {
    const t = cachedTex('zhangWallC2', 512, 320, function (g, W, H) {
      drawBlueAnimeWall(g, W, H);
      // 清透毛玻璃锁屏浮层，不遮住主壁纸画面
      g.save();
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(W / 2 - 108, H * 0.24); g.lineTo(W / 2 + 108, H * 0.24); g.arcTo(W / 2 + 118, H * 0.24, W / 2 + 118, H * 0.24 + 10, 10);
      g.lineTo(W / 2 + 118, H * 0.76); g.arcTo(W / 2 + 118, H * 0.80, W / 2 + 108, H * 0.80, 10);
      g.lineTo(W / 2 - 108, H * 0.80); g.arcTo(W / 2 - 118, H * 0.80, W / 2 - 118, H * 0.76, 10);
      g.lineTo(W / 2 - 118, H * 0.24 + 10); g.arcTo(W / 2 - 118, H * 0.24, W / 2 - 108, H * 0.24, 10); g.closePath();
      g.fill(); g.stroke();
      g.textAlign = 'center'; g.fillStyle = '#ffffff';
      g.shadowColor = 'rgba(20,50,85,0.55)'; g.shadowBlur = 8;
      g.font = 'bold 46px Arial'; g.fillText('22:47', W / 2, H * 0.43);
      // 小锁图标
      g.shadowBlur = 4; g.strokeStyle = '#ffffff'; g.lineWidth = 3.5;
      g.beginPath(); g.arc(W / 2, H * 0.55, 8, Math.PI, 0); g.stroke();
      g.fillStyle = '#ffffff'; g.fillRect(W / 2 - 11, H * 0.55, 22, 17);
      g.font = 'bold 15px "Microsoft YaHei", sans-serif';
      g.fillText('老张的电脑', W / 2, H * 0.71);
      g.font = '12px "Microsoft YaHei", sans-serif'; g.fillStyle = 'rgba(255,255,255,0.92)';
      g.fillText('已锁定 · 316 训练队', W / 2, H * 0.765);
      g.restore();
    });
    return new THREE.MeshBasicMaterial({ map: t });
  }

  function zhangAppTex() {
    const t = cachedTex('zhangWallR', 512, 320, function (g, W, H) {
      drawBlueAnimeWall(g, W, H);
      function win(x, y, w, h, accent) {
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 4, y + 5, w, h);
        g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
        g.fillStyle = accent || '#e9edf3'; g.fillRect(x, y, w, 20);
        g.fillStyle = '#c94343'; g.beginPath(); g.arc(x + w - 11, y + 10, 4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f0b44a'; g.beginPath(); g.arc(x + w - 23, y + 10, 4, 0, Math.PI * 2); g.fill();
      }
      win(34, 28, 240, 230, '#e8edf3');
      g.fillStyle = '#f3f5f8'; g.fillRect(34, 48, 62, 210);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i === 1 ? '#dcebe2' : '#f3f5f8'; g.fillRect(36, 52 + i * 32, 58, 28);
        g.fillStyle = ['#7ac7a8', '#f2a2bd', '#8cb8ef'][i % 3];
        g.beginPath(); g.arc(50, 66 + i * 32, 8, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#b8c0ca'; g.fillRect(64, 60 + i * 32, 26, 4); g.fillRect(64, 69 + i * 32, 18, 3);
      }
      g.fillStyle = '#eef3ee'; g.fillRect(100, 52, 168, 22);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#95ec69' : '#eef0f4';
        g.fillRect(i % 2 ? 166 : 112, 88 + i * 40, 92, 26);
        g.fillStyle = '#c9d2dc'; g.fillRect(116, 120 + i * 40, 0.1, 0.1);
      }
      win(210, 56, 250, 190, '#2ea86f');
      g.fillStyle = '#ffffff'; g.fillRect(214, 82, 242, 160);
      g.fillStyle = '#e5e9ef'; g.fillRect(230, 96, 150, 12); g.fillRect(230, 118, 190, 8);
      g.fillStyle = '#2ea86f'; g.fillRect(230, 142, 96, 30);
      g.fillStyle = '#f1f3f7'; g.fillRect(230, 186, 210, 34);
      win(120, 120, 220, 150, '#252c38');
      g.fillStyle = '#252c38'; g.fillRect(120, 138, 220, 130);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = ['#7fd8ff', '#c792ea', '#c3e88d'][i % 3];
        g.fillRect(132, 148 + i * 15, 50 + ((i * 37) % 120), 6);
      }
    });
    return new THREE.MeshBasicMaterial({ map: t });
  }

  function gameLobbyTex(variant) {
    const t = cachedTex('gameLobby' + (variant || 0), 512, 320, function (g, W, H) {
      const gr = g.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, '#141b34'); gr.addColorStop(0.6, '#26336b'); gr.addColorStop(1, '#512d6e');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(80,210,255,0.16)';
      for (let i = 0; i < 8; i++) { g.save(); g.translate(i * 70, 0); g.rotate(0.4); g.fillRect(0, -40, 14, 420); g.restore(); }
      g.fillStyle = '#101526'; g.fillRect(0, 0, W, 34); g.fillRect(0, 0, 72, H);
      g.fillStyle = '#5be4ff'; g.font = 'bold 18px Arial'; g.fillText('STRIKE ARENA', 86, 24);
      g.fillStyle = '#eef6ff'; g.font = 'bold 30px Arial'; g.fillText('SEASON 7', 96, 84);
      g.fillStyle = '#5be4ff'; g.fillRect(96, 94, 90, 4);
      for (let i = 0; i < 4; i++) {
        const x = 96 + i * 92;
        g.fillStyle = ['#2f5d8a', '#5d3f86', '#2d6b66', '#7a3d58'][i]; g.fillRect(x, 116, 78, 116);
        drawAnimeChar(g, x + 39, 158, 0.52, ['#e8f1fa', '#f4b8d8', '#9fe3d0', '#f5d68a'][i], '#3a86c8', i % 2 === 0);
        g.fillStyle = '#0d1224'; g.fillRect(x, 214, 78, 18);
        g.fillStyle = '#ffffff'; g.font = '11px Arial'; g.fillText('AGENT 0' + (i + 1), x + 10, 227);
      }
      g.fillStyle = '#5be4ff'; g.fillRect(330, 258, 150, 40);
      g.fillStyle = '#102033'; g.font = 'bold 20px Arial'; g.fillText('START  >', 362, 284);
      for (let i = 0; i < 5; i++) { g.fillStyle = i === 1 ? '#5be4ff' : '#39466e'; g.fillRect(24, 56 + i * 40, 28, 8); }
    });
    return new THREE.MeshBasicMaterial({ map: t });
  }

  function keycapMat(style) {
    const key = 'kb_' + style;
    if (_matCache[key]) return _matCache[key];
    const t = cachedTex(key, 512, 180, function (g, W, H) {
      const bg = style === 'pink' ? '#f4e3e6' : (style === 'dark' ? '#2c3036' : '#e8e4da');
      const cap = style === 'pink' ? '#fbf3f4' : (style === 'dark' ? '#454b54' : '#f5f3ec');
      const sub = style === 'pink' ? '#efb6cb' : (style === 'dark' ? '#3a4048' : '#d4cfc2');
      const acc = style === 'pink' ? '#f29ec2' : (style === 'dark' ? '#58d0a8' : '#e09a9a');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 15; c++) {
          if (r === 4 && c >= 4 && c <= 9) continue;
          let col = (r === 0 && c === 0) ? acc : ((r === 3 && (c === 1 || c === 2 || c === 3 || c === 12)) ? acc : ((r + c) % 7 === 0 ? sub : cap));
          const kw = (c === 14 || (c === 13 && r === 4)) ? 26 : 29;
          const x = 6 + c * 33.4, y = 8 + r * 33;
          g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, y + 3, kw, 27);
          g.fillStyle = col; g.fillRect(x, y, kw, 27);
          g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 2, y + 2, kw - 4, 4);
        }
      }
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(6 + 4 * 33.4, 8 + 4 * 33 + 3, 196, 27);
      g.fillStyle = style === 'pink' ? '#f29ec2' : sub; g.fillRect(6 + 4 * 33.4, 8 + 4 * 33, 196, 27);
    });
    _matCache[key] = new THREE.MeshBasicMaterial({ map: t });
    return _matCache[key];
  }

  function deskPadMat(style) {
    const key = 'mp_' + style;
    if (_matCache[key]) return _matCache[key];
    const t = cachedTex(key, 512, 256, function (g, W, H) {
      if (style === 'pink') {
        const gr = g.createLinearGradient(0, 0, W, H);
        gr.addColorStop(0, '#5c5664'); gr.addColorStop(0.5, '#8b7d8c'); gr.addColorStop(1, '#4b4654');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(255,210,230,0.35)'; g.lineWidth = 3;
        for (let i = 0; i < 9; i++) {
          g.beginPath(); g.moveTo(i * 60, 0); g.bezierCurveTo(i * 60 + 90, 70, i * 60 - 50, 170, i * 60 + 60, H); g.stroke();
        }
        g.strokeStyle = '#f0a8c8'; g.lineWidth = 6; g.strokeRect(4, 4, W - 8, H - 8);
      } else {
        g.fillStyle = '#24272d'; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#3f6da8'; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8);
        g.strokeStyle = 'rgba(110,160,220,0.18)'; g.lineWidth = 2;
        for (let i = -4; i < 14; i++) { g.beginPath(); g.moveTo(i * 40, 0); g.lineTo(i * 40 + 120, H); g.stroke(); }
      }
    });
    _matCache[key] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
    return _matCache[key];
  }

  function monsterCanMats() {
    if (_matCache.monsterSide) return [_matCache.monsterSide, _matCache.monsterTop, _matCache.monsterTop];
    const t = cachedTex('moguaCan', 256, 256, function (g, W, H) {
      const gr = g.createLinearGradient(0, 0, W, 0);
      gr.addColorStop(0, '#3f9b1e'); gr.addColorStop(0.5, '#6ad432'); gr.addColorStop(1, '#3b941b');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = '#151a12';
      for (const ox of [46, 112, 178]) {
        g.beginPath(); g.moveTo(ox, 26); g.lineTo(ox + 26, 32); g.lineTo(ox - 8, 128); g.lineTo(ox + 14, 186);
        g.lineTo(ox - 14, 130); g.closePath(); g.fill();
      }
      g.fillStyle = '#10160c'; g.fillRect(0, 204, W, 36);
      g.fillStyle = '#7bf044'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('MOGUA · 魔瓜', W / 2, 230);
    });
    _matCache.monsterSide = new THREE.MeshStandardMaterial({ map: t, roughness: 0.32, metalness: 0.45 });
    _matCache.monsterTop = new THREE.MeshStandardMaterial({ color: 0xc9cfd4, roughness: 0.28, metalness: 0.8 });
    return [_matCache.monsterSide, _matCache.monsterTop, _matCache.monsterTop];
  }

  function redGlassStickerMat(kind) {
    const t = cachedTex('redSticker_' + kind, 256, 160, function (g, W, H) {
      g.clearRect(0, 0, W, H);
      g.strokeStyle = '#c4302b'; g.fillStyle = '#c4302b'; g.lineWidth = 7;
      g.beginPath(); g.moveTo(22, 18); g.quadraticCurveTo(128, 4, 234, 18); g.stroke();
      g.beginPath(); g.moveTo(22, H - 16); g.quadraticCurveTo(128, H - 2, 234, H - 16); g.stroke();
      if (kind === 'glass') {
        g.lineWidth = 5; g.strokeRect(14, 28, 228, 104);
        g.font = 'bold 44px "Microsoft YaHei", sans-serif'; g.textAlign = 'center';
        g.fillText('当心玻璃', 128, 82);
        g.font = 'bold 18px Arial'; g.fillText('CAUTION · GLASS', 128, 114);
      } else {
        g.beginPath(); g.arc(50, 88, 28, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 4; i++) g.fillRect(28 + i * 12, 38, 8, 34);
        g.font = 'bold 42px "Microsoft YaHei", sans-serif'; g.textAlign = 'left';
        g.fillText(kind === 'safe' ? '注意安全' : '小心碰撞', 92, 80);
        g.fillRect(90, 92, 148, 5);
        g.font = 'bold 20px "Microsoft YaHei", sans-serif'; g.fillText('SAFETY FIRST', 92, 122);
      }
    });
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  }

  function noticePaperMat(kind) {
    const mk = 'noticeMat_' + kind;
    if (_matCache[mk]) return _matCache[mk];
    const t = cachedTex('noticePaper_' + kind, 128, 180, function (g, W, H) {
      const bgs = { white: '#f5f3ea', yellow: '#f7e58e', pink: '#f6b8c8', blue: '#b8dff5', green: '#bfe8c2' };
      g.fillStyle = bgs[kind] || '#f5f3ea'; g.fillRect(0, 0, W, H);
      if (kind === 'white') {
        g.fillStyle = '#c8352e'; g.fillRect(14, 16, W - 28, 8);
        g.font = 'bold 14px "Microsoft YaHei"'; g.fillStyle = '#b42a24'; g.textAlign = 'center'; g.fillText('通知', W / 2, 46);
      }
      g.fillStyle = 'rgba(60,60,70,0.55)';
      for (let i = 0; i < 7; i++) g.fillRect(14, 64 + i * 14, (W - 28) * (0.65 + ((i * 13) % 30) / 100), 3);
      g.fillStyle = '#b8302c'; g.beginPath(); g.arc(W / 2, 10, 4, 0, Math.PI * 2); g.fill();
    });
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
    _matCache[mk] = m;
    return m;
  }

  function snackPack(parent, x, y, z, ry, hex, labelTxt) {
    const sg = new THREE.Group(); sg.position.set(x, y, z); sg.rotation.y = ry || 0; parent.add(sg);
    const k = 'snack_' + hex + '_' + labelTxt;
    if (!_matCache[k]) {
      const t = cachedTex(k, 128, 160, function (c, W, H) {
        c.fillStyle = '#' + hex.toString(16).padStart(6, '0'); c.fillRect(0, 0, W, H);
        c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(W / 2, H * 0.46, 40, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#' + hex.toString(16).padStart(6, '0'); c.font = 'bold 26px "Microsoft YaHei"'; c.textAlign = 'center';
        c.fillText(labelTxt, W / 2, H * 0.54);
        c.fillStyle = '#ffe066'; c.fillRect(12, H - 26, W - 24, 10);
      });
      _matCache[k] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.12 });
    }
    const mat = _matCache[k];
    gbox(sg, 0.13, 0.038, 0.18, 0, 0.02, 0, mat);
    gbox(sg, 0.142, 0.014, 0.022, 0, 0.02, -0.096, mat);
    gbox(sg, 0.142, 0.014, 0.022, 0, 0.02, 0.096, mat);
    gplane(sg, 0.115, 0.15, 0, 0.0395, 0, mat, -Math.PI / 2);
    return sg;
  }

  function drinkBottle(parent, x, y, z, bodyHex, labelHex, capHex) {
    const bg = new THREE.Group(); bg.position.set(x, y, z); parent.add(bg);
    const bm = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.86 });
    gcyl(bg, 0.033, 0.033, 0.15, 0, 0.08, 0, bm, 14);
    gcyl(bg, 0.033, 0.016, 0.04, 0, 0.17, 0, bm, 14);
    gcyl(bg, 0.024, 0.024, 0.022, 0, 0.197, 0, stdM(capHex || 0xf0f0ec, 0.5), 14);
    gcyl(bg, 0.0336, 0.0336, 0.055, 0, 0.088, 0, stdM(labelHex, 0.6), 14);
    return bg;
  }

  function kraftBoxMesh(parent, x, y, z, w, h, d, ry, isOpen) {
    const bg = new THREE.Group(); bg.position.set(x, y, z); bg.rotation.y = ry || 0; parent.add(bg);
    const kraft = stdM(0xb8905c, 0.88);
    const kraftDark = stdM(0x96703f, 0.92);
    const tape = stdM(0xd7b77e, 0.5);
    if (!isOpen) {
      gbox(bg, w, h, d, 0, h / 2, 0, kraft);
      gbox(bg, 0.065, h + 0.004, d + 0.004, 0, h / 2, 0, tape);
      gbox(bg, w * 0.42, 0.003, d * 0.26, w * 0.2, h + 0.002, d * 0.2, stdM(0xf4f1e8, 0.9));
    } else {
      gbox(bg, w, 0.016, d, 0, 0.008, 0, kraftDark);
      for (const sz of [-1, 1]) gbox(bg, w, h, 0.012, 0, h / 2, sz * (d / 2 - 0.006), kraft);
      for (const sx of [-1, 1]) gbox(bg, 0.012, h, d - 0.024, sx * (w / 2 - 0.006), h / 2, 0, kraft);
      for (const sz of [-1, 1]) {
        const fl = new THREE.Group(); fl.position.set(0, h, sz * (d / 2 - 0.006)); fl.rotation.x = sz * 0.62; bg.add(fl);
        gbox(fl, w, 0.01, d * 0.48, 0, 0, sz * d * 0.24, kraft);
      }
      for (const sx of [-1, 1]) {
        const fl = new THREE.Group(); fl.position.set(sx * (w / 2 - 0.006), h, 0); fl.rotation.z = -sx * 0.55; bg.add(fl);
        gbox(fl, w * 0.48, 0.01, d - 0.02, sx * w * 0.24, 0, 0, kraft);
      }
      // 箱里露出几件杂物/红盒
      gbox(bg, w * 0.3, h * 0.5, d * 0.35, -w * 0.18, h * 0.3, 0, stdM(0xc9483c, 0.7), 0, 0.3, 0);
      gbox(bg, w * 0.28, h * 0.45, d * 0.32, w * 0.16, h * 0.28, -d * 0.15, stdM(0x3e6e58, 0.7), 0, -0.2, 0);
    }
    return bg;
  }

  function kraftBagMesh(parent, x, y, z, s, ry) {
    const bg = new THREE.Group(); bg.position.set(x, y, z); bg.scale.setScalar(s || 1); bg.rotation.y = ry || 0; parent.add(bg);
    const kraft = stdM(0xc9a46e, 0.92);
    const kraftDk = stdM(0xae8652, 0.92);
    gbox(bg, 0.25, 0.32, 0.13, 0, 0.16, 0, kraft);
    gbox(bg, 0.255, 0.035, 0.136, 0, 0.30, 0, kraftDk);
    gbox(bg, 0.23, 0.012, 0.11, 0, 0.322, 0, stdM(0x5e452a, 0.95));
    for (const sz of [-1, 1]) {
      const hd = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.007, 6, 14, Math.PI), kraftDk);
      hd.position.set(0, 0.315, sz * 0.072); bg.add(hd);
    }
    return bg;
  }

  /* =======================================================
     共用：走廊（每层一套）
     ======================================================= */
  function corridor(opt) {
    opt = opt || {};
    const X1 = (opt.x1 === undefined ? BX1 : opt.x1);
    const X2 = (opt.x2 === undefined ? BX2 : opt.x2);
    slab(X1, CZ1, X2, CZ2, M.floorBeige, 0);
    slab(X1, CZ1, X2, CZ2, M.ceil, WALL_H, true);

    // 北墙（教室一侧），按层给门洞
    const openings = opt.openings || [];   // [{x1,x2}]
    openings.sort((a, b) => a.x1 - b.x1);
    let cursor = X1;
    for (const o of openings) {
      if (o.x1 > cursor) {
        wall(cursor, CZ1, o.x1, CZ1);
        corridorDado(cursor, CZ1, o.x1, CZ1, 1, T);
      }
      // 门楣
      box(o.x2 - o.x1, 1.3, T, (o.x1 + o.x2) / 2, 2.75, CZ1, M.wall, { unit: 3 });
      cursor = o.x2;
    }
    if (cursor < X2) { wall(cursor, CZ1, X2, CZ1); corridorDado(cursor, CZ1, X2, CZ1, 1, T); }

    // 走廊两端
    wall(X1, CZ1, X1, CZ2); corridorDado(X1, CZ1, X1, CZ2, -1, T);
    wall(X2, CZ1, X2, CZ2); corridorDado(X2, CZ1, X2, CZ2, 1, T);

    // 南墙（外墙 + 窗）：楼梯口、大门、以及南侧房间的门洞
    const gaps = [{ x1: SX1, x2: SX2, h: 0.5 }, { x1: SW1, x2: SW2, h: 0.5 }];
    if (opt.southGap) gaps.push({ x1: opt.southGap.x1, x2: opt.southGap.x2, h: opt.southGap.h || 1.0, gate: true });
    (opt.southOpenings || []).forEach(function (o) { gaps.push({ x1: o.x1, x2: o.x2, h: 0.75, door: true }); });
    gaps.sort((a, b) => a.x1 - b.x1);
    let c2 = X1, prevWcS = false;
    for (const gp of gaps) {
      const wcHere = isWcDoorOpen(gp);
      if (gp.x1 > c2) {
        wall(c2, CZ2, gp.x1, CZ2, (wcHere || prevWcS) ? { colPad: 0.05 } : undefined);
        corridorDado(c2, CZ2, gp.x1, CZ2, -1, T);
      }
      if (gp.door) box(gp.x2 - gp.x1, 1.3, T, (gp.x1 + gp.x2) / 2, 2.75, CZ2, M.wall, { unit: 3 });
      else box(gp.x2 - gp.x1, gp.h, T, (gp.x1 + gp.x2) / 2, WALL_H - gp.h / 2, CZ2, M.wall, { unit: 3 });
      c2 = gp.x2;
      prevWcS = wcHere;
    }
    if (c2 < X2) { wall(c2, CZ2, X2, CZ2, prevWcS ? { colPad: 0.05 } : undefined); corridorDado(c2, CZ2, X2, CZ2, -1, T); }

    // 南墙窗（对着走廊外）
    for (let wx = X1 + 1.8; wx < X2 - 1.8; wx += 3.6) {
      let hit = false;
      for (const gp of gaps) { if (wx + 1.5 > gp.x1 && wx - 1.5 < gp.x2) hit = true; }
      if (hit) continue;
      windowUnit(wx, CZ2, 3.0, 1.6, 999, 'z');
    }

    // 走廊灯
    for (let lx = X1 + 3; lx <= X2 - 1.5; lx += 7.2) tube(lx, 2.86, 0, { w: 1.1, on: false, flick: 0.15 });


    // 安全出口灯
    for (const ex of [-6.5, 5.0]) {
      const s = flat('安全出口', 0.78, 0.3);
      s.position.set(ex, 2.62, -0.5); s.rotation.y = 0;
      add(s);
      const lit = new THREE.PointLight(0x2ad07a, 0.25, 4, 2);
      lit.position.set(ex, 2.5, -0.3); add(lit);
    }

    // 消火栓箱
    box(1.05, 1.15, 0.28, 5.2, 1.25, CZ2 - 0.16, M.red, { unit: 0.7, collide: true });
    const fh = flat('消火栓', 0.62, 0.16, '#8e2118');
    fh.position.set(5.2, 1.55, CZ2 - 0.31); fh.rotation.y = Math.PI; add(fh);

    // 楼道指示牌
    const dirSign = flat('← 楼梯', 0.7, 0.26, '#1f5d8c');
    dirSign.position.set(SX1 + 0.6, 2.4, CZ2 - 0.02); dirSign.rotation.y = Math.PI; add(dirSign);
  }

  /* 窗户：窗台 + 三格窗 + 窗套（夜里透进来的冷光） */
  function windowUnit(cx, cz, w, h, y, dir, mode) {
    const sill = 0.95;
    const y0 = sill + h / 2;
    // 窗洞也挡人：不然会从窗口走进教室里
    if (dir === 'z') CUR.colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - 0.12, maxZ: cz + 0.12 });
    else CUR.colliders.push({ minX: cx - 0.12, maxX: cx + 0.12, minZ: cz - w / 2, maxZ: cz + w / 2 });
    const glowMat = (mode === 'glass')
      ? new THREE.MeshStandardMaterial({ color: 0xa8bcc6, roughness: 0.10, metalness: 0.15, transparent: true, opacity: 0.20 })
      : new THREE.MeshBasicMaterial({ map: TEX.mist, color: 0x1c2836, fog: true });
    if (dir === 'z') {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMat);
      p.position.set(cx, y0, cz - 0.14); p.rotation.y = Math.PI; add(p);
      // 窗框
      box(w + 0.12, 0.08, 0.12, cx, y0 + h / 2, cz - 0.13, M.frameWhite);
      box(w + 0.12, 0.08, 0.12, cx, y0 - h / 2, cz - 0.13, M.frameWhite);
      box(0.08, h, 0.12, cx - w / 2, y0, cz - 0.13, M.frameWhite);
      box(0.08, h, 0.12, cx + w / 2, y0, cz - 0.13, M.frameWhite);
      // 三格竖框
      box(0.05, h, 0.10, cx - w / 6, y0, cz - 0.13, M.frameWhite);
      box(0.05, h, 0.10, cx + w / 6, y0, cz - 0.13, M.frameWhite);
      box(w, 0.05, 0.10, cx, y0 + h * 0.16, cz - 0.13, M.frameWhite);
      // 窗台
      box(w + 0.2, 0.06, 0.24, cx, sill - 0.03, cz - 0.2, M.white, { unit: 0.6 });
      for (const s of [-1, 1]) {
        const cur = new THREE.Mesh(new THREE.PlaneGeometry(0.5, h + 0.35), M.curtain);
        cur.position.set(cx + s * (w / 2 + 0.14), y0 + 0.05, cz - 0.24);
        cur.rotation.y = Math.PI; add(cur);
      }
    } else {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMat);
      p.position.set(cx - 0.14, y0, cz); p.rotation.y = -Math.PI / 2; add(p);
      box(0.12, 0.08, w + 0.12, cx - 0.13, y0 + h / 2, cz, M.frameWhite);
      box(0.12, 0.08, w + 0.12, cx - 0.13, y0 - h / 2, cz, M.frameWhite);
      box(0.12, h, 0.08, cx - 0.13, y0, cz - w / 2, M.frameWhite);
      box(0.12, h, 0.08, cx - 0.13, y0, cz + w / 2, M.frameWhite);
      box(0.10, h, 0.05, cx - 0.13, y0, cz - w / 6, M.frameWhite);
      box(0.10, h, 0.05, cx - 0.13, y0, cz + w / 6, M.frameWhite);
      box(0.10, 0.05, w, cx - 0.13, y0 + h * 0.16, cz, M.frameWhite);
      box(0.24, 0.06, w + 0.2, cx - 0.2, sill - 0.03, cz, M.white, { unit: 0.6 });
      for (const s of [-1, 1]) {
        const cur = new THREE.Mesh(new THREE.PlaneGeometry(0.5, h + 0.35), M.curtain);
        cur.position.set(cx - 0.24, y0 + 0.05, cz + s * (w / 2 + 0.14));
        cur.rotation.y = -Math.PI / 2; add(cur);
      }
    }
  }

  /* =======================================================
     楼梯间
     ======================================================= */
  function stairwell(floorNo, x1, x2) {
    if (x1 === undefined) { x1 = SX1; x2 = SX2; }
    const flip = x2 <= 0;                    // 西侧楼梯间：整体镜像
    const stepX = flip ? x1 + 1.5 : x2 - 1.5;

    slab(x1, SZ1, x2, SZ2, M.floor, 0);
    slab(x1, SZ1, x2, SZ2, M.ceil, WALL_H, true);
    wall(x1, SZ1, x1, SZ2);
    wall(x2, SZ1, x2, SZ2);
    wall(x1, SZ2, x2, SZ2);

    // 一段直跑楼梯（纯装饰，不给碰撞，避免卡在台阶里）
    const steps = 14, rise = WALL_H / steps, run = 0.3;
    for (let i = 0; i < steps; i++) {
      const z = SZ1 + 0.55 + i * run;
      const h = (i + 1) * rise;
      box(2.0, rise, run + 0.02, stepX, h - rise / 2, z, M.stair, { unit: 0.7, cast: false });
    }
    // 整块楼梯的碰撞体（走不进楼梯肚子里）
    CUR.colliders.push({ minX: stepX - 1.05, maxX: stepX + 1.05, minZ: SZ1 + 0.45, maxZ: SZ2 - 0.3 });

    // 扶手
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.6, 8), M.steel);
    rail.rotation.x = Math.PI / 2 - 0.48;
    rail.position.set(stepX + (flip ? 1.02 : -1.02), 1.75, SZ1 + 2.55);
    add(rail);
    // 平台
    box(2.4, 0.12, 1.1, flip ? x1 + 1.4 : x2 - 1.4, WALL_H - 0.06, SZ2 - 0.6, M.stair, { unit: 0.7 });
    // 墙裙
    box(0.04, 0.9, SZ2 - SZ1, flip ? x2 - 0.11 : x1 + 0.11, 0.45, (SZ1 + SZ2) / 2, M.metal, { unit: 0.6, cast: false });

    // 下楼：外侧墙上的门洞，走近就下
    if (floorNo > 1) {
      const dz = SZ1 + 1.2;
      const g = new THREE.Group();
      g.position.set(flip ? x2 - 0.12 : x1 + 0.12, 0, dz);
      g.rotation.y = flip ? -Math.PI / 2 : Math.PI / 2;
      add(g);
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2),
        new THREE.MeshBasicMaterial({ color: 0x0a1018 }));
      d.position.y = 1.1; g.add(d);
      const bar = (w, h, bx0, by0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), M.frameWhite);
        m.position.set(bx0, by0, 0.03); g.add(m);
      };
      bar(0.12, 2.34, -0.62, 1.17);
      bar(0.12, 2.34, 0.62, 1.17);
      bar(1.36, 0.12, 0, 2.38);
      const sign = flat('↓ 下楼  ' + (floorNo - 1) + 'F', 0.96, 0.26, '#1f5d8c');
      sign.position.set(0, 2.62, 0.04); g.add(sign);
      const pl = new THREE.PointLight(0xa8d4ff, 0.6, 3.4, 2);
      pl.position.set(0.35, 2.15, 0.25); g.add(pl);

      g.userData.irec = true;
      CUR.interacts.push({
        obj: g, range: 3.2,
        prompt: () => '下楼 · ' + (floorNo - 1) + ' 楼',
        use: () => G.changeFloor(floorNo - 1, flip ? 'w' : 'e')
      });
      CUR.triggers.push({
        x: flip ? x2 - 0.8 : x1 + 0.8, z: dz, r: 0.7,
        fn: () => { G.changeFloor(floorNo - 1, flip ? 'w' : 'e'); return false; }
      });
    }

    // 上楼：走到楼梯口自动上
    if (floorNo < 4) {
      const upSign = flat('↑ 上楼  ' + (floorNo + 1) + 'F', 0.96, 0.26, '#8a3a20');
      upSign.position.set(stepX, 2.5, SZ1 + 0.95);
      upSign.rotation.y = Math.PI;
      add(upSign);
      const pl2 = new THREE.PointLight(0xffb98a, 0.55, 3.6, 2);
      pl2.position.set(stepX, 2.2, SZ1 + 1.3); add(pl2);
      CUR.triggers.push({
        x: stepX, z: SZ1 + 0.55, r: 0.95,
        fn: () => { if (G.pos().z <= 1.48) return false; G.changeFloor(floorNo + 1, flip ? 'w' : 'e'); return false; }
      });
    }

    tube(x1 + 2.4, 2.9, SZ1 + 2.2, { w: 1.0, on: false, flick: 1.2 });
  }

  /* 到达某层时，落在哪座楼梯间 */
  function stairSpawn(side) {
    if (side === 'w') return { x: (SW1 + SW2) / 2, z: 2.65, yaw: 0, pitch: 0 };
    return { x: (SX1 + SX2) / 2, z: 2.65, yaw: 0, pitch: 0 };
  }

  /* =======================================================
     2F —— 210 教室（25403）
     ======================================================= */
  /* ---------------- 双面走廊（两侧都是房间） ---------------- */
  function corridor2(o) {
    const openN = (o.north || []).slice().sort((a, b) => a.x1 - b.x1);
    const openS = (o.south || []).slice().sort((a, b) => a.x1 - b.x1);
    slab(BX1, CZ1, BX2, CZ2, M.floorBeige, 0);
    slab(BX1, CZ1, BX2, CZ2, M.ceil, WALL_H, true);

    let c = BX1, prevWcN = false;
    for (const op of openN) {
      const wcHere = isWcDoorOpen(op);
      if (op.x1 > c) {
        wall(c, CZ1, op.x1, CZ1, (wcHere || prevWcN) ? { colPad: 0.05 } : undefined);
        corridorDado(c, CZ1, op.x1, CZ1, 1, T);
      }
      box(op.x2 - op.x1, 1.3, T, (op.x1 + op.x2) / 2, 2.75, CZ1, M.wall, { unit: 3 });
      c = op.x2;
      prevWcN = wcHere;
    }
    if (c < BX2) { wall(c, CZ1, BX2, CZ1, prevWcN ? { colPad: 0.05 } : undefined); corridorDado(c, CZ1, BX2, CZ1, 1, T); }

    // 南墙：房间门洞 + 两处楼梯口，一起按顺序砌，缝一个不留
    const sAll = openS.concat([
      { x1: SW1, x2: SW2, stair: true },
      { x1: SX1, x2: SX2, stair: true }
    ]).sort((a, b) => a.x1 - b.x1);
    c = BX1;
    let prevWcS = false;
    for (const op of sAll) {
      const wcHere = isWcDoorOpen(op);
      if (op.x1 > c) {
        wall(c, CZ2, op.x1, CZ2, (wcHere || prevWcS) ? { colPad: 0.05 } : undefined);
        corridorDado(c, CZ2, op.x1, CZ2, -1, T);
      }
      if (op.stair) box(op.x2 - op.x1, 0.55, T, (op.x1 + op.x2) / 2, 3.125, CZ2, M.wall, { unit: 3 });
      else box(op.x2 - op.x1, 1.3, T, (op.x1 + op.x2) / 2, 2.75, CZ2, M.wall, { unit: 3 });
      c = op.x2;
      prevWcS = wcHere;
    }
    if (c < BX2) { wall(c, CZ2, BX2, CZ2, prevWcS ? { colPad: 0.05 } : undefined); corridorDado(c, CZ2, BX2, CZ2, -1, T); }

    wall(BX1, CZ1, BX1, CZ2); corridorDado(BX1, CZ1, BX1, CZ2, -1, T);
    wall(BX2, CZ1, BX2, CZ2); corridorDado(BX2, CZ1, BX2, CZ2, 1, T);

    for (let lx = BX1 + 3; lx <= BX2 - 1.5; lx += 7.2) tube(lx, 2.86, 0, { w: 1.1, on: false, flick: 0.15 });
    for (const ex of [-8.0, 6.0]) {
      const sg = flat('安全出口', 0.78, 0.3);
      sg.position.set(ex, 2.62, -0.5); add(sg);
      const lit = new THREE.PointLight(0x2ad07a, 0.25, 4, 2);
      lit.position.set(ex, 2.5, -0.3); add(lit);
    }
  }

  /* ---------------- 教室精修辅助：窗帘材质 / 书包 / 书堆试卷 / 软木栏 / 班徽 / 清洁角 / 空调细节 ---------------- */
  function curtainMat(hex) {
    const k = 'curt_' + hex;
    if (_matCache[k]) return _matCache[k];
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, side: THREE.DoubleSide });
    _matCache[k] = m;
    return m;
  }

  function schoolBag(parent, x, y, z, ry, hex, sc) {
    const bg = new THREE.Group();
    bg.position.set(x, y, z); bg.rotation.y = ry || 0; bg.scale.setScalar(sc || 1);
    parent.add(bg);
    const bodyM = stdM(hex || 0x252a34, 0.85);
    const body = new THREE.Mesh(roundedBoxGeo(0.26, 0.32, 0.15, 0.05, 0.012), bodyM);
    body.position.y = 0.16; body.castShadow = true; bg.add(body);
    const pkt = new THREE.Mesh(roundedBoxGeo(0.20, 0.17, 0.05, 0.03, 0.008), stdM(hex ? hex : 0x1e222b, 0.9));
    pkt.position.set(0, 0.11, 0.085); pkt.castShadow = true; bg.add(pkt);
    gbox(bg, 0.17, 0.012, 0.012, 0, 0.19, 0.106, stdM(0xc4cad2, 0.4, 0.5));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 6, 12, Math.PI), bodyM);
    handle.position.set(0, 0.315, 0); bg.add(handle);
    for (const sx of [-0.07, 0.07]) {
      gbox(bg, 0.034, 0.25, 0.018, sx, 0.16, -0.084, stdM(0x1b1e24, 0.9));
      gbox(bg, 0.034, 0.08, 0.02, sx, 0.33, -0.03, bodyM, -0.35, 0, 0);
    }
    gbox(bg, 0.03, 0.12, 0.10, 0.14, 0.09, 0, bodyM);
    return bg;
  }

  function deskBookStack(parent, x, y, z, seed) {
    let s = seed || 1;
    const rnd = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const cols = [0x2f5d8a, 0xc94a42, 0x3b7d5c, 0xe0a33a, 0x5b4b8a, 0x37424f, 0xd87f9a];
    const pages = stdM(0xefece2, 0.95);
    let yy = y;
    const n = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const th = 0.022 + rnd() * 0.024;
      const w = 0.19 + rnd() * 0.04, d = 0.14 + rnd() * 0.02;
      const bg = new THREE.Group();
      bg.position.set(x + (rnd() - 0.5) * 0.02, yy + th / 2, z + (rnd() - 0.5) * 0.02);
      bg.rotation.y = (rnd() - 0.5) * 0.35;
      parent.add(bg);
      gbox(bg, w, th, d, 0, 0, 0, stdM(cols[(i + Math.floor(rnd() * 3)) % cols.length], 0.8));
      gbox(bg, w - 0.012, th - 0.008, d + 0.003, 0.004, 0, 0, pages);
      yy += th;
    }
    return yy;
  }

  function examSheets(parent, x, y, z, seed) {
    const m = stdM(0xf2f0e8, 0.95);
    for (let i = 0; i < 2; i++) {
      const p = gplane(parent, 0.21, 0.29, x + i * 0.018, y + i * 0.0015, z + i * 0.012, m, -Math.PI / 2, 0, ((seed || 1) % 5 - 2) * 0.06 + i * 0.1);
      p.castShadow = false;
    }
    gbox(parent, 0.12, 0.001, 0.008, x, y + 0.004, z - 0.08, stdM(0x555a64, 0.9));
  }

  function corkMat() {
    if (_matCache.cork) return _matCache.cork;
    const t = cachedTex('corkTex', 256, 256, function (g, W, H) {
      g.fillStyle = '#b58a5c'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = i % 2 ? 'rgba(92,60,30,0.28)' : 'rgba(222,188,142,0.25)';
        g.fillRect((i * 53) % W, (i * 97) % H, 2 + (i % 3), 2);
      }
    }, true);
    _matCache.cork = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
    return _matCache.cork;
  }

  function redEmblem(parent, x, y, z, ry) {
    const t = cachedTex('redEmblem', 256, 256, function (g, W, H) {
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#c92420'; g.beginPath(); g.arc(128, 128, 122, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#f2c14e'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#f2c14e';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 === 0 ? 52 : 22;
        const px = 128 + Math.cos(a) * r, py = 118 + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      g.font = 'bold 26px "Microsoft YaHei"'; g.textAlign = 'center'; g.fillText('25401', 128, 196);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; parent.add(m);
    return m;
  }

  function cleaningSet(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    gcyl(g, 0.17, 0.125, 0.30, 0, 0.15, 0, stdM(0x3c9e4c, 0.55), 18);
    gcyl(g, 0.152, 0.152, 0.01, 0, 0.28, 0, stdM(0x3f8f86, 0.3), 16);
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.008, 6, 18, Math.PI), M.metalLight);
    bail.position.set(0, 0.29, 0); g.add(bail);
    const stick = gcyl(g, 0.013, 0.013, 1.32, -0.06, 0.70, -0.08, stdM(0x9a7650, 0.7), 8, -0.24, 0, 0.12);
    gcyl(g, 0.045, 0.08, 0.20, -0.14, 0.11, 0.06, stdM(0x5ba86a, 0.95), 10, 0, 0, 0.12);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      gcyl(g, 0.008, 0.005, 0.17, -0.14 + Math.cos(a) * 0.06, 0.085, 0.06 + Math.sin(a) * 0.06, stdM(0x4b995b, 0.95), 5, 0, 0, 0.12);
    }
    return g;
  }

  function acWallDetail(x, zWall, sideS) {
    const dirZ = sideS ? -1 : 1;
    const zf = zWall + dirZ * 0.285;
    box(0.84, 0.018, 0.06, x, 2.84, zf, M.frameWhite, { uv: false, cast: false, rx: dirZ * 0.35 });
    for (let i = 0; i < 3; i++) box(0.86, 0.008, 0.012, x, 3.06 + i * 0.016, zf, stdM(0xb9bfc6, 0.6), { uv: false, cast: false });
    box(0.028, 0.012, 0.01, x + 0.34, 2.88, zf + dirZ * 0.005, new THREE.MeshBasicMaterial({ color: 0x5ad0ff }), { uv: false, cast: false });
    box(0.045, 1.4, 0.045, x + 0.52, 2.2, zWall + dirZ * 0.13, M.white, { uv: false, cast: false });
  }

  /* ---------------- 标准教室（按 2F 实拍精修 + 各班差异化） ---------------- */
  function classroom(x1, x2, o) {
    const sideS = (o.side === 's');
    const z1 = sideS ? SZ1 : RZ1;
    const z2 = sideS ? SB2 : RZ2;
    const cz0 = sideS ? SZ1 : RZ2;
    const CZc = (z1 + z2) / 2;
    const nm = o.nm || '';
    slab(x1, z1, x2, z2, o.floorMat || M.floorRoom, 0);
    slab(x1, z1, x2, z2, M.ceil, WALL_H, true);
    if (sideS) { wall(x1, z2, x2, z2); classroomTiles(x1, z2, x2, z2, -1, T, 0.88, false); }
    else { wall(x1, z1, x2, z1); classroomTiles(x1, z1, x2, z1, 1, T, 0.88, false); }
    wall(x1, z1, x1, z2); classroomTiles(x1, z1, x1, z2, -1, T);
    wall(x2, z1, x2, z2); classroomTiles(x2, z1, x2, z2, 1, T);

    for (const wx of [x1 + 3.6, x1 + 6.3]) {
      box(2.4, 0.95, T, wx, 0.475, cz0, M.wall, { unit: 2.0 });
      corridorDado(wx - 1.2, cz0, wx + 1.2, cz0, sideS ? -1 : 1, T);
      cladPlane(wx - 1.2, cz0, wx + 1.2, cz0, sideS ? 1 : -1, T, 0, 0.88, M.wallTileWhite, 2.4, 2.4);
      windowUnit(wx, cz0, 2.4, 1.55, 999, 'z', 'glass');
      box(2.5, 0.06, 0.22, wx, 0.98, cz0 + (sideS ? 0.16 : -0.16), M.white, { unit: 0.6 });
    }

    // 前黑板 + 大屏 + 国旗（东墙；25305 用黑大黑板）
    const bx = x2 - 0.12;
    const is25305 = nm === '25305';
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(is25305 ? 7.3 : 7.0, is25305 ? 1.45 : 1.35), is25305 ? stdM(0x1c2220, 0.88) : M.board);
    bd.rotation.y = -Math.PI / 2;
    bd.position.set(bx, 2.05, CZc); add(bd);
    box(0.06, 0.05, is25305 ? 7.5 : 7.2, bx - 0.03, is25305 ? 2.79 : 2.74, CZc, M.metalLight);
    box(0.06, 0.05, is25305 ? 7.5 : 7.2, bx - 0.03, is25305 ? 1.31 : 1.36, CZc, M.metalLight);
    box(0.08, 0.04, 7.0, bx - 0.06, 1.33, CZc, M.white, { uv: false, cast: false });
    if (!is25305) {
      box(0.04, 1.45, 2.5, bx + 0.01, 2.05, CZc, M.dark);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.35), M.screen);
      scr.rotation.y = -Math.PI / 2;
      scr.position.set(bx - 0.04, 2.05, CZc); add(scr);
    } else {
      for (const s of [-1, 1]) box(0.02, 1.42, 0.02, bx - 0.02, 2.05, CZc + s * 2.4, M.metalLight, { uv: false, cast: false });
    }
    const flg = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.42), M.flag);
    flg.rotation.y = -Math.PI / 2;
    flg.position.set(bx - 0.03, 3.04, CZc); add(flg);

    // 24305 黑板贴满纸（8 张独立小纸 mesh，带前后错层与倾角）
    if (nm === '24305') {
      const kinds = ['white', 'yellow', 'pink', 'blue', 'white', 'green', 'white', 'pink'];
      for (let i = 0; i < 8; i++) {
        const col = i % 4, row = Math.floor(i / 4);
        const pz = CZc - 1.5 + col * 0.95 + (row % 2) * 0.12;
        const py = 2.32 - row * 0.52 + ((i * 7) % 3 - 1) * 0.04;
        const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.40), noticePaperMat(kinds[i]));
        pp.rotation.set(0, -Math.PI / 2, ((i * 5) % 7 - 3) * 0.045);
        pp.position.set(bx - 0.018 - i * 0.0018, py, pz);
        pp.castShadow = true; add(pp);
      }
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.24),
        new THREE.MeshBasicMaterial({ map: TEX.plate('24305', ''), side: THREE.DoubleSide }));
      tag.rotation.y = -Math.PI / 2; tag.position.set(bx - 0.025, 2.42, CZc - 2.75); add(tag);
    }

    // 白色多媒体梯形讲台（梯形斜面台身 + 顶面触控屏凹槽 + 侧面细条装饰 + 薄台阶地台）
    box(1.3, 0.10, 3.3, x2 - 1.05, 0.05, CZc, M.floorBeige, { unit: 0.6 });
    const podShape = new THREE.Shape();
    podShape.moveTo(-0.36, 0); podShape.lineTo(0.36, 0); podShape.lineTo(0.28, 0.98); podShape.lineTo(-0.28, 0.98); podShape.closePath();
    const podGeo = new THREE.ExtrudeGeometry(podShape, { depth: 1.52, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
    podGeo.translate(0, 0, -0.76);
    const podMesh = new THREE.Mesh(podGeo, M.white);
    podMesh.position.set(x2 - 1.3, 0.10, CZc); podMesh.castShadow = true; podMesh.receiveShadow = true; add(podMesh);
    CUR.colliders.push({ minX: x2 - 1.68, maxX: x2 - 0.92, minZ: CZc - 0.88, maxZ: CZc + 0.88 });
    for (const sz of [-0.775, 0.775]) {
      box(0.012, 0.68, 0.02, x2 - 1.3, 0.58, CZc + sz, M.metalLight, { uv: false, cast: false });
    }
    // 侧面细条装饰（两端侧面边框条）与正面饰条
    for (const sz of [-0.785, 0.785]) {
      box(0.42, 0.018, 0.014, x2 - 1.3, 0.86, CZc + sz, M.metalLight, { uv: false, cast: false });
      box(0.42, 0.018, 0.014, x2 - 1.3, 0.30, CZc + sz, M.metalLight, { uv: false, cast: false });
      for (const dx of [-0.20, 0.20]) box(0.016, 0.56, 0.014, x2 - 1.3 + dx, 0.58, CZc + sz, M.metalLight, { uv: false, cast: false });
    }
    const consoleTop = box(0.34, 0.06, 1.16, x2 - 1.42, 1.10, CZc, M.frameWhite, { uv: false });
    consoleTop.rotation.z = 0.26;
    const ts = box(0.27, 0.014, 0.78, x2 - 1.425, 1.135, CZc, stdM(0x18222c, 0.2, 0.3), { uv: false, cast: false });
    ts.rotation.z = 0.26;
    box(0.18, 0.004, 0.56, x2 - 1.43, 1.144, CZc, new THREE.MeshBasicMaterial({ color: 0x2b6b8a }), { uv: false, cast: false }).rotation.z = 0.26;
    const mic = new THREE.Group(); mic.position.set(x2 - 1.14, 1.09, CZc + 0.55); add(mic);
    gcyl(mic, 0.04, 0.045, 0.02, 0, 0.01, 0, M.dark, 12);
    gcyl(mic, 0.007, 0.007, 0.28, 0.03, 0.15, 0, M.black, 8, 0, 0, -0.25);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), M.black);
    tip.position.set(0.065, 0.29, 0); mic.add(tip);
    box(0.14, 0.025, 0.07, x2 - 1.18, 1.10, CZc - 0.55, M.paperOld, { uv: false, cast: false });

    // 课桌 + 椅子 + 桌面书本试卷 / 椅背书包（保留原桌椅坐标与碰撞逻辑）
    const rowsX = [x2 - 3.1, x2 - 4.55, x2 - 6.0, x2 - 7.45, x2 - 8.9];
    const colsZ = [CZc - 2.9, CZc - 1.45, CZc, CZc + 1.45, CZc + 2.9];
    const perCol = [5, 5, 4, 4, 4];
    const bagCols = [0x232730, 0x27467a, 0xe2b72c, 0xb8332c, 0x353b46];
    colsZ.forEach((czz, ci) => {
      for (let ri = 0; ri < perCol[ci]; ri++) {
        if (nm === '24403' && ((ci === 0 && ri >= 3) || (ci === 4 && ri === 4))) return;
        const dg = desk(rowsX[ri], czz, -Math.PI / 2);
        const yellowBagDesk = (nm === '25401' && ci === 1 && ri === 1) || (nm === '25402' && ci === 3 && ri === 2);
        const onFloor = yellowBagDesk || (nm === '24403' ? ((ci + ri) % 4 !== 0) : ((ci * 2 + ri * 3) % 7 === 3));
        if (onFloor) {
          const ch = chair(rowsX[ri] - 0.58, czz + 0.06, -Math.PI / 2 + ((ci + ri) % 3 - 1) * 0.24);
          if (!yellowBagDesk && (ci * 5 + ri * 7 + nm.charCodeAt(4)) % 4 === 0) {
            schoolBag(ch, 0, 0.45, 0.235, 0, bagCols[(ci + ri * 2) % bagCols.length], 1);
          }
          if (yellowBagDesk) {
            schoolBag(dg, 0, 0.768, 0.01, 0.25, 0xe6be24, 1.28);
          } else {
            deskBookStack(dg, -0.13, 0.768, -0.04, ci * 31 + ri * 17 + nm.charCodeAt(4));
            if ((ci + ri) % 2 === 0) examSheets(dg, 0.09, 0.7685, 0.03, ci + ri);
            if ((ci * 3 + ri) % 5 === 0) {
              gcyl(dg, 0.036, 0.032, 0.10, 0.18, 0.818, -0.13, stdM(0xf0ede4, 0.4), 12);
            } else if ((ci * 3 + ri) % 7 === 2) {
              gbox(dg, 0.13, 0.075, 0.09, 0.16, 0.806, -0.12, stdM(0xc8dcc8, 0.8));
            }
          }
        } else {
          chairFlip(rowsX[ri], czz, -Math.PI / 2 + ((ci * 5 + ri * 3) % 5 - 2) * 0.045);
          if ((ci + ri * 2) % 6 === 0) gbox(dg, 0.18, 0.035, 0.13, -0.18, 0.786, 0, stdM(0x3a5d8c, 0.8));
        }
      }
    });

    // 后墙黑板报 / 软木公告栏 + 铁皮柜（西墙）
    const ex = x1 + 0.12;
    const backIsCork = (nm === '24305');
    const nb = new THREE.Mesh(new THREE.PlaneGeometry(backIsCork ? 4.2 : (nm === '24403' ? 4.2 : 5.0), 1.35), backIsCork ? corkMat() : (nm === '24403' ? M.board : o.boardMat));
    nb.rotation.y = Math.PI / 2;
    nb.position.set(ex, 2.15, CZc - 0.4); add(nb);
    box(0.06, 0.05, 5.2, ex + 0.03, 2.85, CZc - 0.4, M.metalLight);
    box(0.06, 0.05, 5.2, ex + 0.03, 1.45, CZc - 0.4, M.metalLight);
    if (backIsCork) {
      const nk = ['white', 'white', 'yellow', 'white', 'pink', 'blue', 'white'];
      for (let i = 0; i < 18; i++) {
        const pz = CZc - 2.15 + (i % 6) * 0.70 + ((i * 11) % 5) * 0.02;
        const py = 2.52 - Math.floor(i / 6) * 0.40 + ((i * 7) % 3) * 0.02;
        const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.30), noticePaperMat(nk[i % nk.length]));
        pp.rotation.set(0, Math.PI / 2, ((i * 3) % 7 - 3) * 0.06);
        pp.position.set(ex + 0.012 + i * 0.0008, py, pz); pp.castShadow = true; add(pp);
      }
      for (const sz of [-2.12, 2.12]) box(0.04, 1.38, 0.04, ex + 0.01, 2.15, CZc - 0.4 + sz, M.frameWood, { uv: false, cast: false });
    }
    box(0.46, 1.42, 5.4, x1 + 0.4, 0.71, CZc - 0.4, M.locker, { unit: 1.75, collide: true });

    // 外墙三扇大窗（铁护栏 + 各班窗帘配色）
    const wz = sideS ? z2 : z1, wd = sideS ? -1 : 1;
    const curMat = o.curtainMat || M.curtainMauve;
    for (const wx of [x1 + 2.0, x1 + 4.4, x1 + 6.8]) {
      extWindow(wx, wz, wd, 2.0, 1.9, { half: wx === x1 + 4.4, curtainMat: curMat, bars: true });
    }

    // 空调 / 吊扇（带吊杆）/ 海报 / 饮水机
    const cx0 = (x1 + x2) / 2;
    box(0.95, 0.3, 0.24, x1 + 9.3, 2.95, sideS ? z2 - 0.16 : z1 + 0.16, M.white, { unit: 0.6 });
    acWallDetail(x1 + 9.3, sideS ? z2 : z1, sideS);
    for (const fx of [cx0 - 0.2, cx0 + 3.0]) {
      const fan = new THREE.Group(); fan.position.set(fx, 3.12, CZc - 0.4); add(fan);
      gcyl(fan, 0.016, 0.016, 0.24, 0, 0.15, 0, M.white, 8);
      gcyl(fan, 0.06, 0.07, 0.03, 0, 0.26, 0, M.white, 10);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10), M.white);
      fan.add(hub);
      for (let i = 0; i < 3; i++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.17), M.white);
        bl.position.set(Math.cos(i * 2.09) * 0.55, 0, Math.sin(i * 2.09) * 0.55);
        bl.rotation.y = -i * 2.09; fan.add(bl);
      }
      CUR.fans = CUR.fans || []; CUR.fans.push(fan);
    }
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.6), M.posterEye);
    eye.position.set(x1 + 9.9, 1.85, sideS ? z2 - 0.13 : z1 + 0.13);
    if (sideS) eye.rotation.y = Math.PI;
    add(eye);
    const scp = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.74), M.posterSC);
    scp.position.set(x1 + 10.45, 1.9, sideS ? z2 - 0.13 : z1 + 0.13);
    if (sideS) scp.rotation.y = Math.PI;
    add(scp);

    if (nm === '25401') redEmblem(CUR.group, x2 - 0.85, 2.82, wz + wd * 0.125, wd > 0 ? 0 : Math.PI);
    if (nm === '25402') {
      cleaningSet(x1 + 0.95, sideS ? z2 - 0.5 : z1 + 0.5, sideS ? Math.PI : 0);
      cleaningSet(x1 + 1.38, sideS ? z2 - 0.42 : z1 + 0.42, 0.4);
      schoolBag(CUR.group, x1 + 0.4, 1.43, CZc + 1.65, 0.2, 0xe6be24, 1.1);
      const pt = cachedTex('poster25402', 256, 360, function (g, W, H) {
        g.fillStyle = '#f6efe0'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#2f8a78'; g.fillRect(0, 0, W, 86);
        g.fillStyle = '#ffffff'; g.font = 'bold 32px "Microsoft YaHei"'; g.textAlign = 'center'; g.fillText('技能成才', W / 2, 56);
        g.fillStyle = '#f0a83b'; g.beginPath(); g.arc(W * 0.5, H * 0.5, 58, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#c93b32'; g.fillRect(28, H - 92, W - 56, 12);
        g.fillStyle = '#2f5d8a'; g.font = 'bold 24px "Microsoft YaHei"'; g.fillText('匠心筑梦  强国有我', W / 2, H - 36);
      });
      const po = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.96),
        new THREE.MeshStandardMaterial({ map: pt, roughness: 0.85 }));
      po.rotation.y = -Math.PI / 2; po.position.set(bx - 0.03, 2.08, CZc - 4.05); add(po);
    }

    box(0.34, 1.0, 0.34, x1 + 0.45, 0.5, sideS ? z2 - 0.8 : z1 + 0.8, M.white, { unit: 0.5, collide: true });
    box(0.26, 0.3, 0.26, x1 + 0.45, 1.18, sideS ? z2 - 0.8 : z1 + 0.8, M.glass, { uv: false });

    binPair(x1 + 1.55, cz0 + (sideS ? 0.55 : -0.55));
    domeCam(x2 - 0.55, wz + wd * 0.45);

    const bagMats = [M.clothRed, M.creamCloth, M.pants, M.pinkCloth];
    if (nm !== '24403') {
      const bagN = 1 + (o.nm.charCodeAt(4) % 2);
      for (let i = 0; i < bagN; i++) {
        const bz = CZc - 1.6 + i * 2.3;
        const bm = bagMats[(o.nm.charCodeAt(3) + i) % 4];
        box(0.36, 0.3, 0.28, x1 + 0.4, 1.58, bz, bm, { uv: false });
        box(0.2, 0.1, 0.2, x1 + 0.4, 1.78, bz, bm, { uv: false, cast: false });
      }
    }
    if (!backIsCork && nm !== '24403') {
      for (let i = 0; i < 3; i++) {
        const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.28), M.paperOld);
        pp.rotation.y = Math.PI / 2;
        pp.position.set(x1 + 0.635, 0.9 + (i % 2) * 0.3, CZc - 2.2 + i * 1.7); add(pp);
      }
    }

    for (const lx of [x2 - 6.0, x2 - 3.4]) for (const lz of [CZc - 1.7, CZc + 1.7]) {
      tube(lx, 2.92, lz, { w: 1.3, on: false, flick: 0.25 });
    }

    makeDoor({ x: x2 - 1.4, z: cz0, ry: 0, w: 1.0, key: o.key + 'a', label: o.nm + ' 前门', name: '', sub: '', swing: 1.5 });
    makeDoor({ x: x1 + 0.2, z: cz0, ry: 0, w: 1.0, key: o.key + 'b', label: o.nm + ' 后门', name: '', sub: '', swing: sideS ? 1.5 : -1.5 });
    const pz = (o.side === 's') ? CZ2 - 0.10 : CZ1 + 0.10;
    const putPlate = function (px) {
      box(0.82, 0.42, 0.04, px, 2.86, pz, M.dark, { uv: false, cast: false });
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.34),
        new THREE.MeshBasicMaterial({ map: TEX.plate(o.nm, o.major || '计算机网络技术') }));
      plate.position.set(px, 2.86, pz + (o.side === 's' ? -0.03 : 0.03));
      if (o.side === 's') plate.rotation.y = Math.PI;
      add(plate);
    };
    putPlate(x2 - 0.9);
    putPlate(x1 + 0.7);
  }

  /* ---------------- 一间厕所（按 316 楼男厕实景 1:1：东侧蹲坑隔间 / 西侧 4 个挂墙陶瓷小便斗 / 进门洗手台） ---------------- */
  function toiletRoom(x1, x2, zDoor, zBack, label, key) {
    const dir = zBack > zDoor ? 1 : -1;
    const depth = Math.abs(zBack - zDoor);
    const Z = function (d) { return zDoor + dir * d; };
    const isMale = (key === 'wc0' || key === 'wc2a' || key === 'wc3a');
    const cx0 = (x1 + x2) / 2;

    const granite = new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: 0.26, metalness: 0.1 });
    const lam = new THREE.MeshStandardMaterial({ color: 0xbfae8f, roughness: 0.68 });
    const railAlu = new THREE.MeshStandardMaterial({ color: 0xd4d9dc, roughness: 0.35, metalness: 0.45 });
    const frost = new THREE.MeshStandardMaterial({ color: 0x9ec2d6, roughness: 0.55, emissive: 0x2c4454, emissiveIntensity: 0.55, side: THREE.DoubleSide });
    const redKnob = new THREE.MeshStandardMaterial({ color: 0xb82820, roughness: 0.42 });
    const pvc = new THREE.MeshStandardMaterial({ color: 0xe4e6e2, roughness: 0.45 });
    const ragBlue = new THREE.MeshStandardMaterial({ color: 0x2c4a68, roughness: 0.9, side: THREE.DoubleSide });

    function cyl(rt, rb, h, mat, x, y, z, seg) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), mat);
      m.position.set(x, y, z); m.castShadow = true; add(m); return m;
    }
    function cylX(r, len, mat, x, y, z) {
      const m = cyl(r, r, len, mat, x, y, z, 10); m.rotation.z = Math.PI / 2; return m;
    }
    function cylZ(r, len, mat, x, y, z) {
      const m = cyl(r, r, len, mat, x, y, z, 10); m.rotation.x = Math.PI / 2; return m;
    }
    function texPlane(w, h, mat, x, y, z, ry) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z); if (ry) m.rotation.y = ry; add(m); return m;
    }
    function posterTex(title, sub, bg, fg, accent) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 320;
      const x2d = c.getContext('2d');
      x2d.fillStyle = bg; x2d.fillRect(0, 0, 256, 320);
      x2d.fillStyle = accent; x2d.fillRect(0, 0, 256, 64);
      x2d.fillStyle = fg; x2d.textAlign = 'center';
      x2d.font = 'bold 32px "Microsoft YaHei", sans-serif'; x2d.fillText(title, 128, 44);
      x2d.font = '18px "Microsoft YaHei", sans-serif';
      const lines = sub.split('\n');
      for (let i = 0; i < lines.length; i++) x2d.fillText(lines[i], 128, 108 + i * 34);
      x2d.strokeStyle = accent; x2d.lineWidth = 3; x2d.strokeRect(6, 6, 244, 308);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
      return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
    }
    function noSmokingTex() {
      const c = document.createElement('canvas'); c.width = 320; c.height = 220;
      const g = c.getContext('2d');
      g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, 320, 220);
      g.strokeStyle = '#c02020'; g.lineWidth = 12;
      g.beginPath(); g.arc(76, 104, 52, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#222';
      g.fillRect(44, 100, 62, 12); g.fillRect(44, 100, 10, 12);
      g.strokeStyle = '#555'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(82, 96); g.quadraticCurveTo(92, 78, 80, 68); g.stroke();
      g.strokeStyle = '#c02020'; g.lineWidth = 12;
      g.beginPath(); g.moveTo(40, 140); g.lineTo(112, 68); g.stroke();
      g.fillStyle = '#b01818'; g.textAlign = 'left';
      g.font = 'bold 32px "Microsoft YaHei", sans-serif'; g.fillText('禁止吸烟', 144, 66);
      g.font = 'bold 19px Arial, sans-serif'; g.fillText('NO SMOKING', 144, 96);
      g.fillStyle = '#333'; g.font = '14px "Microsoft YaHei", sans-serif';
      g.fillText('违者罚款 · 投诉电话 12345', 144, 134);
      g.fillText('吸烟热线 12320', 144, 158);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
      return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
    }

    // 米黄色墙面瓷砖（照片同款通铺瓷砖）
    const wallTileMat = (function () {
      const S = 512, TS = 128, TH = 64;
      const c = document.createElement('canvas'); c.width = S; c.height = S;
      const g = c.getContext('2d');
      g.fillStyle = '#c8bfa9'; g.fillRect(0, 0, S, S);
      for (let r = 0; r < 4; r++) {
        for (let col = -1; col < 3; col++) {
          const ox = col * (TS * 2) + (r % 2 ? TS : 0);
          const oy = r * (TH * 2);
          const shade = 214 + ((r * 7 + col * 13) % 9) - 4;
          g.fillStyle = 'rgb(' + shade + ',' + (shade - 5) + ',' + (shade - 20) + ')';
          g.fillRect(ox + 4, oy + 4, TS * 2 - 8, TH * 2 - 8);
          g.fillStyle = 'rgba(255,255,255,0.18)';
          g.fillRect(ox + 8, oy + 8, TS * 2 - 16, 6);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 16;
      if (window.TEX && TEX.deriveBump) TEX.deriveBump(c, t);
      const mt = new THREE.MeshStandardMaterial({
        map: t, roughness: 0.3, metalness: 0.02, side: THREE.DoubleSide,
        bumpMap: t.userData.bump || null, bumpScale: 0.25, envMapIntensity: 0.6
      });
      return mt;
    })();
    /* 所有瓷砖墙共用一份材质：重复度烘焙进各面片的 UV，避免每段克隆贴图占用显存 */
    function tileWall(w, h, x, y, z, ry, repX, repY) {
      const geo = new THREE.PlaneGeometry(w, h);
      const rx = repX || Math.max(1, w / 1.2), ry2 = repY || Math.max(1, h / 1.2);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry2);
      uv.needsUpdate = true;
      const mesh = new THREE.Mesh(geo, wallTileMat);
      mesh.position.set(x, y, z); if (ry) mesh.rotation.y = ry;
      mesh.receiveShadow = true; add(mesh); return mesh;
    }
    tileWall(depth - 0.1, 2.86, x1 + 0.13, 1.44, (zDoor + zBack) / 2, Math.PI / 2, depth / 1.2, 2.3);
    tileWall(depth - 0.1, 2.86, x2 - 0.13, 1.44, (zDoor + zBack) / 2, -Math.PI / 2, depth / 1.2, 2.3);
    tileWall(x2 - x1 - 0.1, 2.86, cx0, 1.44, zBack - dir * 0.13, dir > 0 ? Math.PI : 0, 2.6, 2.3);
    const dLeft = isMale ? 6.6 : 3.0, dW = 1.0;
    const dzA = dLeft - x1, dzB = x2 - (dLeft + dW);
    const doorRy = dir > 0 ? 0 : Math.PI;
    if (dzA > 0) tileWall(dzA, 2.86, x1 + dzA / 2, 1.44, zDoor + dir * 0.13, doorRy, dzA / 1.2, 2.3);
    if (dzB > 0) tileWall(dzB, 2.86, x2 - dzB / 2, 1.44, zDoor + dir * 0.13, doorRy, dzB / 1.2, 2.3);
    tileWall(dW, 0.44, dLeft + dW / 2, 2.65, zDoor + dir * 0.13, doorRy, dW / 1.2, 0.44 / 1.2);
    // 暗红棕色地砖（比楼板高 1cm，避免闪面）
    slab(x1 + 0.02, Math.min(zDoor, zBack) + 0.02, x2 - 0.02, Math.max(zDoor, zBack) - 0.02, M.tileRed, 0.012);

    /* ============ 1. 进门洗手台（西墙近走廊门口：黑大理石 + 椭圆台下盆 + 镜柜 + 小厨宝） ============ */
    const vz = Z(0.88);
    box(0.56, 0.045, 1.25, x1 + 0.30, 0.845, vz, granite, { unit: 0.5, collide: true });
    box(0.035, 0.10, 1.25, x1 + 0.035, 0.915, vz, granite, { uv: false, cast: false });
    // 白色椭圆台下盆
    const basinRim = cyl(0.20, 0.18, 0.022, M.porcelain, x1 + 0.31, 0.865, vz, 28);
    basinRim.scale.z = 1.42;
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 0.2, side: THREE.BackSide }));
    bowl.scale.set(1, 0.55, 1.42); bowl.position.set(x1 + 0.31, 0.865, vz); add(bowl);
    const drain = cyl(0.022, 0.022, 0.004, M.metalLight, x1 + 0.31, 0.845, vz, 12);
    // 单把镀铬龙头
    cyl(0.024, 0.028, 0.025, M.metalLight, x1 + 0.12, 0.88, vz);
    cyl(0.015, 0.015, 0.19, M.metalLight, x1 + 0.12, 0.975, vz);
    cylX(0.013, 0.18, M.metalLight, x1 + 0.20, 1.06, vz);
    cyl(0.011, 0.011, 0.03, M.metalLight, x1 + 0.285, 1.045, vz);
    const lever = box(0.09, 0.012, 0.024, x1 + 0.12, 1.08, vz, M.metalLight, { uv: false });
    lever.rotation.z = -0.25;
    // 大镜子（挂西墙，朝东）
    const mirMat = M.mirror.clone(); mirMat.side = THREE.DoubleSide;
    box(0.025, 0.86, 1.20, x1 + 0.125, 1.58, vz, M.dark, { uv: false, cast: false });
    const mirMesh = texPlane(1.15, 0.81, mirMat, x1 + 0.142, 1.58, vz, Math.PI / 2);
    plain({
      obj: mirMesh, range: 2.2,
      prompt: function () { return '照镜子'; },
      use: function () { G.lookMirror(); }
    });
    // 台面：红色洗手液 + 小瓶 + 蓝抹布
    cyl(0.035, 0.035, 0.13, redKnob, x1 + 0.43, 0.935, Z(0.40));
    cyl(0.010, 0.010, 0.03, M.black, x1 + 0.43, 1.015, Z(0.40));
    cylX(0.008, 0.05, M.black, x1 + 0.455, 1.025, Z(0.40));
    cyl(0.030, 0.030, 0.10, pvc, x1 + 0.45, 0.92, Z(0.54));
    const cloth = box(0.20, 0.012, 0.13, x1 + 0.37, 0.875, Z(0.27), new THREE.MeshStandardMaterial({ color: 0x1b30b8, roughness: 0.9 }), { uv: false });
    cloth.rotation.y = 0.18;
    // maxesine 擦手纸盒 + 顶上纸巾包
    box(0.13, 0.32, 0.28, x1 + 0.145, 1.56, Z(0.28), M.white, { uv: false });
    box(0.008, 0.11, 0.02, x1 + 0.214, 1.53, Z(0.28), M.dark, { uv: false, cast: false });
    box(0.10, 0.04, 0.30, x1 + 0.145, 1.74, Z(0.28), new THREE.MeshStandardMaterial({ color: 0xd6ebe1, roughness: 0.8 }), { uv: false });
    // 台下：黑色垃圾桶（黑袋+废纸团）+ A.O.史密斯小厨宝 + 下水管 + 插座
    const binM = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.135, 0.40, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.7, side: THREE.DoubleSide }));
    binM.position.set(x1 + 0.28, 0.21, Z(0.32)); add(binM);
    const bagRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.4 }));
    bagRim.rotation.x = Math.PI / 2; bagRim.position.set(x1 + 0.28, 0.405, Z(0.32)); add(bagRim);
    for (let k = 0; k < 3; k++) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), k === 1 ? M.paperOld : M.white);
      ball.position.set(x1 + 0.24 + k * 0.04, 0.39 + (k % 2) * 0.02, Z(0.30 + k * 0.03)); add(ball);
    }
    box(0.22, 0.30, 0.30, x1 + 0.25, 0.16, Z(1.18), M.cream, { unit: 0.4 });
    box(0.012, 0.24, 0.22, x1 + 0.365, 0.16, Z(1.18), new THREE.MeshStandardMaterial({ color: 0x2a4d9b, roughness: 0.5 }), { uv: false, cast: false });
    cylX(0.035, 0.015, M.white, x1 + 0.375, 0.13, Z(1.18));
    box(0.18, 0.015, 0.14, x1 + 0.25, 0.318, Z(1.15), new THREE.MeshStandardMaterial({ color: 0x2e5c3a, roughness: 0.9 }), { uv: false });
    cyl(0.020, 0.020, 0.34, pvc, x1 + 0.16, 0.50, Z(1.05));
    box(0.025, 0.08, 0.08, x1 + 0.018, 0.42, Z(1.42), M.white, { uv: false, cast: false });

    plain({
      obj: bowl, range: 2.0,
      prompt: function () { return '洗手'; },
      use: function () {
        if (Sfx.flush) Sfx.flush();
        G.say('你挤了点红色洗手液，用冷水冲了冲手。<br>冰凉的水让你清醒了一点。', 3600);
      }
    });

    // 洗手池靠门口的墙上：挂墙卷纸（3F 男厕送纸支线取纸点）
    if (key === 'wc3a') {
      const rollG = new THREE.Group();
      rollG.position.set(x1 + 0.58, 1.12, Z(0.18)); add(rollG);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.024), M.white);
      plate.position.set(0, 0.03, dir * -0.035); rollG.add(plate);
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.17, 10), M.metalLight);
      spindle.rotation.z = Math.PI / 2; rollG.add(spindle);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.112, 20), M.white);
      roll.rotation.z = Math.PI / 2; roll.castShadow = true; rollG.add(roll);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.116, 12), M.paperOld);
      core.rotation.z = Math.PI / 2; rollG.add(core);
      const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.106, 0.095),
        new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.95, side: THREE.DoubleSide }));
      flap.position.set(0, -0.065, dir * 0.048); rollG.add(flap);
      plain({
        obj: rollG, range: 2.2,
        prompt: function () { return G.state.paper > 0 ? null : '扯点卷纸（洗手池旁靠门口的墙）'; },
        use: function () { G.takePaper('roll', rollG); }
      });
    }

    /* ============ 2. 蹲坑隔间（东墙、靠楼梯一侧） ============ */
    const stallD = 1.02, sx = x2 - stallD;
    const sw = 1.25, z0d = 2.05;
    const nStall = Math.max(3, Math.floor((depth - 3.2) / sw));
    const stallMid = sx + stallD / 2;

    for (let i = 0; i <= nStall; i++) {
      const zp = Z(z0d + i * sw);
      box(stallD, 1.82, 0.045, stallMid, 1.06, zp, lam, { uv: false, collide: true });
      box(stallD + 0.02, 0.03, 0.06, stallMid, 1.985, zp, M.metalLight, { uv: false, cast: false });
      cyl(0.026, 0.032, 0.15, M.metalLight, sx + 0.02, 0.075, zp, 10);
      cyl(0.046, 0.046, 0.012, M.metalLight, sx + 0.02, 0.018, zp, 10);
    }
    // 顶部贯通不锈钢横杆
    box(0.08, 0.055, nStall * sw + 0.08, sx - 0.01, 2.06, Z(z0d + nStall * sw / 2), railAlu, { uv: false, cast: false });

    const stallDoors = [];
    // 隔间净宽 sw(1.25) - 隔板厚(0.045) = 1.205m；两侧加封板把门洞收窄到 0.86m，门板 0.854m 严丝合缝
    const clearSpan = sw - 0.045;
    const openW = 0.86;
    const uOpenA = 0.0225 + (clearSpan - openW) / 2;   // 距隔板中心 0.195
    const uOpenB = uOpenA + openW;                     // 1.055
    const infillW = (clearSpan - openW) / 2;           // 0.1725
    for (let i = 0; i < nStall; i++) {
      const uBase = z0d + i * sw;
      const zc = Z(uBase + 0.625);
      // 门两侧固定封板 + 铝封边条（带碰撞）
      box(0.038, 1.82, infillW, sx + 0.01, 1.06, Z(uBase + 0.0225 + infillW / 2), lam, { uv: false, collide: true });
      box(0.038, 1.82, infillW, sx + 0.01, 1.06, Z(uBase + uOpenB + infillW / 2), lam, { uv: false, collide: true });
      box(0.044, 1.84, 0.016, sx + 0.01, 1.06, Z(uBase + uOpenA), railAlu, { uv: false, cast: false });
      box(0.044, 1.84, 0.016, sx + 0.01, 1.06, Z(uBase + uOpenB), railAlu, { uv: false, cast: false });

      const dw = 0.854;   // 比 0.86 门洞小 6mm（每侧 3mm 工艺缝，不露墙）
      const uH = uOpenA + 0.003;
      const zH = Z(uBase + uH);
      const pivot = new THREE.Group();
      pivot.position.set(sx + 0.01, 0, zH); add(pivot);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.78, dw), lam);
      panel.position.set(0, 1.05, dir * (dw / 2));
      panel.castShadow = true; pivot.add(panel);
      for (const hy of [0.55, 1.55]) {
        const hg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 8), M.metalLight);
        hg.position.set(0, hy, 0); pivot.add(hg);
      }
      // 外侧插销 + 内侧旋钮/拉手 + 内侧挂钩
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.10), M.metalLight);
      bolt.position.set(-0.025, 1.05, dir * (dw - 0.14)); pivot.add(bolt);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 8), M.metalLight);
      knob.rotation.z = Math.PI / 2; knob.position.set(0.035, 1.02, dir * (dw - 0.12)); pivot.add(knob);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.02), M.metalLight);
      hook.position.set(0.03, 1.66, dir * (dw - 0.22)); pivot.add(hook);
      const no = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.08),
        new THREE.MeshBasicMaterial({ map: TEX.numPlate(String(i + 1)), side: THREE.DoubleSide }));
      no.position.set(-0.02, 1.58, dir * (dw / 2)); no.rotation.y = -Math.PI / 2; pivot.add(no);

      const za = zH, zb = zH + dir * dw;
      const col = {
        minX: sx - 0.04, maxX: sx + 0.05,
        minZ: Math.min(za, zb), maxZ: Math.max(za, zb) + 0.02, off: false
      };
      CUR.colliders.push(col);
      const d = {
        leaf: pivot, col, open: false, locked: false,
        baseRy: 0, swing: dir * 1.05, label: label + ' ' + (i + 1) + ' 号隔间', stall: true
      };
      CUR.doors.push(d);
      stallDoors.push(d);
      CUR.interacts.push({
        obj: pivot, range: 2.8, door: d,
        prompt: function () { return (d.open ? '关上 · ' : '推开 · ') + d.label; },
        use: function () { toggleDoor(d); }
      });

      /* 陶瓷蹲便器（带防滑纹 + 排污口） */
      const px = x2 - 0.52;
      box(0.60, 0.035, 0.74, px, 0.03, zc, M.porcelain, { uv: false });
      const pan = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.porcelain);
      pan.scale.set(0.72, 0.24, 1.25); pan.position.set(px, 0.04, zc); add(pan);
      pan.userData.irec = true;   // 蹲坑序列要取它的世界坐标，别被静态合批移除
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xe8e9e6, roughness: 0.25, side: THREE.BackSide }));
      inner.scale.set(0.72, 0.38, 1.3); inner.position.set(px, 0.095, zc); add(inner);
      const phole = new THREE.Mesh(new THREE.CircleGeometry(0.046, 14),
        new THREE.MeshBasicMaterial({ color: 0x101214, side: THREE.DoubleSide }));
      phole.rotation.x = -Math.PI / 2; phole.position.set(px, 0.088, zc - dir * 0.17); add(phole);
      for (const fx of [px - 0.22, px + 0.22]) {
        for (let r = 0; r < 5; r++) {
          box(0.10, 0.008, 0.024, fx, 0.085, zc - 0.16 + r * 0.08, M.porcelain, { uv: false, cast: false });
        }
      }

      /* 明装镀铬冲水阀（竖管 + 阀体 + 手柄） */
      const vx = x2 - 0.09, vzz = zc - dir * 0.20;
      cylZ(0.045, 0.02, M.metalLight, vx + 0.03, 1.12, vzz);
      cylX(0.024, 0.10, M.metalLight, vx, 1.12, vzz);
      cyl(0.018, 0.018, 0.92, M.metalLight, vx - 0.03, 0.64, vzz);
      cylZ(0.008, 0.14, M.metalLight, vx - 0.03, 1.12, vzz + dir * 0.08);

      if (i < nStall - 1) {
        // 普通隔间：白色镂空纸篓（套黑袋）
        const bx = x2 - 0.82, bz = zc + dir * 0.34;
        cyl(0.12, 0.10, 0.28, new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.8 }), bx, 0.15, bz, 14);
        cyl(0.115, 0.10, 0.26, M.dark, bx, 0.16, bz, 14);
      }

      // 蹲坑交互命中盒（半透明立方体，比趴地的陶瓷体好瞄准得多；本身是交互物，不会被合批移除）
      const panHit = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.82),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      panHit.position.set(px, 0.44, zc); add(panHit);
      plain({
        obj: panHit, range: 2.3,
        prompt: function () { return '上厕所（蹲坑）'; },
        use: function () { G.useToilet(i, panHit, stallDoors[i], key); }
      });

      /* 最里面一间：清洁工具间（黑方桶 + 黄边蓝桶 + 扫帚簸箕 + 拖把） */
      if (i === nStall - 1) {
        const kx = x2 - 0.34, kz = zc - dir * 0.25;
        const kb = box(0.34, 0.42, 0.32, kx, 0.23, kz, M.black, { uv: false, collide: true });
        box(0.30, 0.03, 0.28, kx, 0.435, kz, M.dark, { uv: false, cast: false });
        const tongs = cyl(0.008, 0.008, 0.55, M.woodDark, kx - 0.05, 0.65, kz, 6);
        tongs.rotation.z = 0.18;
        // 黄边蓝桶
        const bucket = cyl(0.14, 0.11, 0.27, new THREE.MeshStandardMaterial({ color: 0x3a6ea8, roughness: 0.55 }), x2 - 0.22, 0.145, zc + dir * 0.40, 16);
        const brim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 6, 16),
          new THREE.MeshStandardMaterial({ color: 0xe8c53a, roughness: 0.5 }));
        brim.rotation.x = Math.PI / 2; brim.position.set(x2 - 0.22, 0.28, zc + dir * 0.40); add(brim);
        // 红色皮搋子 + 扫帚 + 簸箕
        const plunger = cyl(0.008, 0.008, 0.55, M.woodDark, sx + 0.14, 0.35, zc + dir * 0.35, 6);
        plunger.rotation.x = -0.2;
        cyl(0.06, 0.02, 0.08, redKnob, sx + 0.14, 0.05, zc + dir * 0.40, 10);
        const broom = cyl(0.012, 0.012, 1.25, M.woodDark, sx + 0.22, 0.68, zc + dir * 0.38, 6);
        broom.rotation.x = -0.16;
        box(0.24, 0.06, 0.06, sx + 0.22, 0.06, zc + dir * 0.48, M.blueLight, { uv: false });
        box(0.26, 0.16, 0.03, sx + 0.42, 0.09, zc + dir * 0.42, M.blueLight, { uv: false });
      }
    }

    /* ============ 3. 入口墙面：大卷纸盒 + 禁止吸烟 + 纸短情长 + 清洁记录 ============ */
    box(0.15, 0.36, 0.34, x2 - 0.155, 1.52, Z(0.85), M.white, { uv: false });
    box(0.02, 0.10, 0.02, x2 - 0.16, 1.30, Z(0.85), M.paperOld, { uv: false, cast: false });
    box(0.012, 0.12, 0.02, x2 - 0.234, 1.50, Z(0.85), M.dark, { uv: false, cast: false });
    texPlane(0.48, 0.33, noSmokingTex(), x2 - 0.135, 1.98, Z(0.85), -Math.PI / 2);
    texPlane(0.30, 0.40, posterTex('纸短情长', '节约用纸 传递文明\n\n上海市现代职业技术学校\n团委 · 学生会', '#cfe2ee', '#1f4e6e', '#3a7ca8'),
      x2 - 0.135, 1.48, Z(1.42), -Math.PI / 2);
    const logTex = (function () {
      const c = document.createElement('canvas'); c.width = 180; c.height = 260;
      const g = c.getContext('2d');
      g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, 180, 260);
      g.strokeStyle = '#666'; g.lineWidth = 1;
      for (let r = 0; r <= 12; r++) { g.beginPath(); g.moveTo(10, 36 + r * 17); g.lineTo(170, 36 + r * 17); g.stroke(); }
      for (let col = 0; col <= 4; col++) { g.beginPath(); g.moveTo(10 + col * 40, 36); g.lineTo(10 + col * 40, 240); g.stroke(); }
      g.fillStyle = '#222'; g.textAlign = 'center'; g.font = 'bold 13px "Microsoft YaHei", sans-serif';
      g.fillText('卫生间清洁记录', 90, 22);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
      return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
    })();
    texPlane(0.22, 0.32, logTex, x2 - 0.135, 1.48, Z(1.76), -Math.PI / 2);

    /* ============ 4. 右侧（西墙）4 个独立挂墙白色陶瓷小便斗 ============ */
    if (isMale) {
      const urCer = M.porcelain;
      const innerCer = new THREE.MeshStandardMaterial({ color: 0xcfdbe2, roughness: 0.25, metalness: 0.02 });
      const holeMat = new THREE.MeshBasicMaterial({ color: 0x16191c });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dee2, roughness: 0.3, metalness: 0.45 });
      const cheekShape = new THREE.Shape();
      cheekShape.moveTo(5.14, 0.32);
      cheekShape.lineTo(5.27, 0.32);
      cheekShape.lineTo(5.45, 0.80);
      cheekShape.lineTo(5.14, 0.90);
      cheekShape.closePath();
      const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, { depth: 0.03, bevelEnabled: false });

      for (const u of [2.50, 3.35, 4.20, 5.05]) {
        const ug = new THREE.Group();
        add(ug);
        const zc = Z(u);

        // 白色陶瓷外壳：贴墙背板、底封板、前倾下围板、上沿卷边、左右侧翼（顶部敞口）
        gbox(ug, 0.04, 0.60, 0.42, 5.16, 0.62, zc, urCer);
        gbox(ug, 0.23, 0.05, 0.40, 5.255, 0.345, zc, urCer);
        gbox(ug, 0.035, 0.416, 0.40, 5.3945, 0.5685, zc, urCer, 0, 0, -0.2304);
        gbox(ug, 0.05, 0.04, 0.42, 5.425, 0.78, zc, urCer);
        for (const sz of [-1, 1]) {
          const cm = new THREE.Mesh(cheekGeo, urCer);
          cm.position.set(0, 0, zc + sz * 0.195 - 0.015);
          cm.castShadow = true; cm.receiveShadow = true;
          ug.add(cm);
        }

        // 内槽浅灰蓝斜面内衬 + 深色排水孔（从上往下看有凹槽层次）
        gbox(ug, 0.3094, 0.02, 0.37, 5.206, 0.7275, zc, innerCer, 0, 0, 1.73966);
        gbox(ug, 0.1869, 0.02, 0.37, 5.316, 0.6115, zc, innerCer, 0, 0, 0.40138);
        gcyl(ug, 0.028, 0.028, 0.008, 5.2545, 0.5965, zc, holeMat, 16, 0, 0, 0.40138);

        // 镀铬进水管（y 0.92~1.32）+ 冲水阀体/按钮 + 底部排水弯管
        gcyl(ug, 0.013, 0.013, 0.40, 5.172, 1.12, zc, chromeMat, 12);
        gcyl(ug, 0.021, 0.021, 0.025, 5.172, 1.315, zc, chromeMat, 12);
        gcyl(ug, 0.028, 0.028, 0.016, 5.148, 1.06, zc, chromeMat, 12, 0, 0, Math.PI / 2);
        gcyl(ug, 0.022, 0.022, 0.065, 5.195, 1.06, zc, chromeMat, 14, 0, 0, Math.PI / 2);
        gcyl(ug, 0.011, 0.011, 0.03, 5.228, 1.06, zc, chromeMat, 10, 0, 0, Math.PI / 2);
        gbox(ug, 0.045, 0.01, 0.016, 5.245, 1.075, zc, chromeMat, 0, 0, 0.3);
        gcyl(ug, 0.018, 0.018, 0.12, 5.24, 0.26, zc, chromeMat, 10);
        gcyl(ug, 0.018, 0.018, 0.10, 5.19, 0.21, zc, chromeMat, 10, 0, 0, Math.PI / 2);

        CUR.colliders.push({ minX: x1 + 0.14, maxX: x1 + 0.50, minZ: zc - 0.21, maxZ: zc + 0.21 });
        plain({
          obj: ug, range: 2.4,
          prompt: function () { return '看看小便池'; },
          use: function () {
            G.say('一排白色陶瓷小便斗，地砖上留着没冲干净的尿渍。<br>——反正你也用不上。', 4200);
          }
        });
      }
      for (const um of [2.925, 3.775, 4.625]) {
        box(0.38, 0.42, 0.025, 5.33, 0.72, Z(um), urCer, { uv: false });
      }
    }

    /* ============ 5. 尽头墙：磨砂窗 + 白色拖把池 + 抹布拖把 + 排风口 ============ */
    const wz = zBack - dir * 0.105;
    box(1.06, 1.32, 0.06, x1 + 0.72, 1.82, wz, M.dark, { uv: false });
    texPlane(0.46, 1.20, frost, x1 + 0.48, 1.82, wz - dir * 0.035, 0);
    texPlane(0.46, 1.20, frost, x1 + 0.96, 1.82, wz - dir * 0.035, 0);
    box(0.05, 1.22, 0.03, x1 + 0.72, 1.82, wz - dir * 0.045, M.dark, { uv: false, cast: false });
    box(1.00, 0.04, 0.03, x1 + 0.72, 1.55, wz - dir * 0.045, M.dark, { uv: false, cast: false });
    box(0.03, 0.12, 0.03, x1 + 0.78, 1.62, wz - dir * 0.06, M.metalLight, { uv: false, cast: false });

    // 白色陶瓷拖把池
    const mx = x1 + 0.68, mz = zBack - dir * 0.30;
    box(0.32, 0.32, 0.28, mx, 0.16, mz, M.porcelain, { unit: 0.4 });
    const mopSink = box(0.50, 0.26, 0.42, mx, 0.44, mz, M.porcelain, { unit: 0.4, collide: true });
    box(0.40, 0.02, 0.32, mx, 0.545, mz, new THREE.MeshStandardMaterial({ color: 0x4c5a5e, roughness: 0.2 }), { uv: false, cast: false });
    cyl(0.012, 0.012, 0.16, M.metalLight, mx, 0.70, zBack - dir * 0.08);
    cylZ(0.011, 0.10, M.metalLight, mx, 0.77, zBack - dir * 0.13);
    plain({
      obj: mopSink, range: 2.0,
      prompt: function () { return '洗拖把'; },
      use: function () { G.say('拖把池里泡着脏水，角落靠着拖把和扫帚。', 3000); }
    });

    // 挂墙蓝抹布 + 海绵拖把 + 扫帚
    texPlane(0.16, 0.34, ragBlue, x1 + 1.28, 1.66, zBack - dir * 0.10, 0);
    const mopH = cyl(0.013, 0.013, 1.45, M.metalLight, x1 + 1.46, 0.78, zBack - dir * 0.16, 8);
    mopH.rotation.x = dir * 0.10;
    cyl(0.018, 0.018, 0.12, new THREE.MeshStandardMaterial({ color: 0xd06a28, roughness: 0.6 }), x1 + 1.46, 1.40, zBack - dir * 0.22, 8);
    box(0.34, 0.06, 0.07, x1 + 1.46, 0.05, zBack - dir * 0.09, new THREE.MeshStandardMaterial({ color: 0x9a9da0, roughness: 0.9 }), { uv: false });
    const brH = cyl(0.012, 0.012, 1.35, M.woodDark, x1 + 1.62, 0.72, zBack - dir * 0.15, 8);
    brH.rotation.x = dir * 0.12;
    box(0.20, 0.10, 0.05, x1 + 1.62, 0.08, zBack - dir * 0.06, redKnob, { uv: false });

    // 排风口
    box(0.32, 0.18, 0.025, cx0 + 0.35, 2.55, wz, new THREE.MeshStandardMaterial({ color: 0xcfd2ce, roughness: 0.7 }), { uv: false, cast: false });
    for (let sl = 0; sl < 5; sl++) {
      box(0.26, 0.012, 0.012, cx0 + 0.35, 2.49 + sl * 0.03, wz - dir * 0.016, M.dark, { uv: false, cast: false });
    }

    /* ============ 6. 方形平板顶灯（接电后亮起） ============ */
    const lampZ = depth > 8 ? [3.1, 6.6] : [2.6, 5.2];
    for (const ld of lampZ) {
      const lg = new THREE.Group(); lg.position.set(cx0 + 0.2, 2.92, Z(ld)); add(lg);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.46), M.metalLight);
      lg.add(frame);
      const lm = new THREE.MeshBasicMaterial({ color: 0xf4f6f2 });
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.02, 0.40), lm);
      pane.position.y = -0.015; lg.add(pane);
      const pl = new THREE.PointLight(0xf2f5ee, 0, 7, 1.7);
      pl.position.y = -0.2; lg.add(pl);
      CUR.lamps.push({ light: pl, tubeMat: lm, tube: pane, on: false, base: 1.3, flick: 0.15, phase: Math.random() * 9 });
    }
  }

  /* ---------------- 厕所（每层同位置：男 5.0~8.2，女 1.8~5.0） ---------------- */
  function toiletBlock() {
    shell(1.8, 8.2, SZ1, SB2, 'n', M.floorBeige);
    wall(5.0, SZ1, 5.0, SB2);
    ['男厕', '女厕'].forEach(function (nm, i) {
      const d = makeDoor({
        x: i === 0 ? 6.6 : 3.0, z: CZ2, ry: 0, w: 1.0, key: 'wc' + i,
        label: nm, name: nm, sub: '厕所', swing: -1.5
      });
      CUR.doors['wc' + i] = d;
      if (i === 0) toiletRoom(5.0, 8.2, SZ1, SB2, nm, 'wc0');
      else toiletRoom(1.8, 5.0, SZ1, SB2, nm, 'wc1');
    });
  }

  /* ---------------- 空房间外壳（房间内靠走廊那面墙由走廊负责） ---------------- */
  function shell(x1, x2, z1, z2, open, mat) {
    slab(x1, z1, x2, z2, mat || M.floorBeige, 0);
    slab(x1, z1, x2, z2, M.ceil, WALL_H, true);
    if (open !== 'n') wall(x1, z1, x2, z1);
    if (open !== 's') wall(x1, z2, x2, z2);
    wall(x1, z1, x1, z2);
    wall(x2, z1, x2, z2);
  }

  /* ---------------- 办公室内景：一排办公桌 + 椅子 + 文件柜 ---------------- */
  function officeFit(x1, x2, z1, z2, open, count) {
    const n = count || 4;
    const southRoom = z2 > 5;
    // 桌子贴西墙，面向东
    for (let i = 0; i < n; i++) {
      const z = z1 + 1.5 + i * 1.3;
      if (z > z2 - 0.9) break;
      box(0.68, 0.05, 1.1, x1 + 0.4, 0.74, z, M.deskWood, { unit: 0.7 });
      for (const sx of [0.03, 0.77]) {
        box(0.05, 0.72, 1.0, x1 + sx, 0.36, z, M.deskWood, { uv: false });
      }
      // 显示器 + 键盘
      box(0.5, 0.3, 0.035, x1 + 0.36, 1.05, z, M.black, { uv: false });
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.26), M.deskB);
      sc.position.set(x1 + 0.36, 1.05, z + 0.02); add(sc);
      box(0.06, 0.18, 0.06, x1 + 0.36, 0.86, z, M.dark, { uv: false });
      box(0.32, 0.02, 0.12, x1 + 0.52, 0.78, z, M.white, { uv: false, cast: false });
      // 办公椅
      const cg = new THREE.Group(); cg.position.set(x1 + 1.02, 0, z); add(cg);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.42), M.dark);
      seat.position.y = 0.46; cg.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.06), M.dark);
      back.position.set(-0.18, 0.72, 0); back.rotation.y = Math.PI / 2; cg.add(back);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), M.metalLight);
      stem.position.y = 0.24; cg.add(stem);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 10), M.dark);
      base.position.y = 0.03; cg.add(base);
      CUR.colliders.push({ minX: x1 + 0.8, maxX: x1 + 1.25, minZ: z - 0.25, maxZ: z + 0.25 });
    }
    // 文件柜 / 饮水机
    box(0.42, 1.7, 1.0, x2 - 0.28, 0.85, z1 + 1.3, M.metal, { unit: 0.8, collide: true });
    box(0.34, 1.0, 0.34, x2 - 0.42, 0.5, z2 - (southRoom ? 1.0 : 0.9), M.white, { unit: 0.5, collide: true });
    tube((x1 + x2) / 2 + 0.4, 2.85, (z1 + z2) / 2, { w: 1.2, on: false, flick: 0.35 });
  }

  /* ---------------- 教师工位桌（配 workstation 用） ---------------- */
  function teacherDesk(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.05, 0.72), M.woodDesk);
    top.position.y = 0.735; top.castShadow = true; top.receiveShadow = true; g.add(top);
    for (const dx of [-0.62, 0.62]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.66), M.woodDark);
      side.position.set(dx, 0.36, 0); g.add(side);
    }
    const rot = ry && Math.abs(Math.sin(ry)) > 0.5;
    const hw = rot ? 0.38 : 0.7, hd = rot ? 0.7 : 0.38;
    CUR.colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
    return g;
  }

  /* ---------------- 黑色皮沙发 ---------------- */
  function sofa(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.36, 0.7), M.black);
    base.position.y = 0.18; base.castShadow = true; g.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.18), M.black);
    back.position.set(0, 0.6, -0.26); back.castShadow = true; g.add(back);
    for (const sx of [-0.78, 0.78]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.7), M.black);
      arm.position.set(sx, 0.5, 0); g.add(arm);
    }
    for (const sx of [-0.28, 0.28]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, 0.6), M.dark);
      seam.position.set(sx, 0.37, 0.02); g.add(seam);
    }
    const rot = ry && Math.abs(Math.sin(ry)) > 0.5;
    const hw = rot ? 0.48 : 0.9, hd = rot ? 0.9 : 0.48;
    CUR.colliders.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
    return g;
  }

  /* ---------------- 电竞椅（红黑高背） ---------------- */
  function gamingChair(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const red = new THREE.MeshStandardMaterial({ color: 0x8e1f24, roughness: 0.62 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.48), M.black);
    seat.position.y = 0.47; seat.castShadow = true; g.add(seat);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.096, 0.48), red);
    stripe.position.y = 0.472; g.add(stripe);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.78, 0.08), M.black);
    back.position.set(0, 0.92, 0.25); back.rotation.x = 0.1; back.castShadow = true; g.add(back);
    const bstripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.086), red);
    bstripe.position.set(0, 0.92, 0.252); bstripe.rotation.x = 0.1; g.add(bstripe);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.08), red);
    pillow.position.set(0, 1.32, 0.29); pillow.rotation.x = 0.1; g.add(pillow);
    for (const sx of [-0.28, 0.28]) {
      const armr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.26), M.dark);
      armr.position.set(sx, 0.62, 0.05); g.add(armr);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.42, 8), M.metalLight);
    stem.position.y = 0.25; g.add(stem);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.05), M.dark);
      leg.position.set(Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14);
      leg.rotation.y = -a; g.add(leg);
    }
    return g;
  }

  /* ---------------- 老张的专属工位：三横屏 + 电竞椅 + 红光主机 ---------------- */
  /* ---- 照片贴图加载 ---- */
  function photoTex(file) {
    const t = new THREE.TextureLoader().load(file);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ---- 双屏组件（照片贴图屏） ---- */
  function wsMon2(parent, x, y, z, ry, file) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
    const bez = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.33, 0.03), M.black);
    bez.castShadow = true; g.add(bez);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3),
      new THREE.MeshBasicMaterial({ map: photoTex(file) }));
    sc.position.z = 0.017; g.add(sc);
    // 支架立柱严格竖直（rotation.x/z = 0）放在显示器正下方，底在底盘顶、顶面正好顶住显示器底；底盘贴桌面 y=0.76
    const footY = 0.768 - y, footTopY = 0.776 - y, botY = footTopY, topY = -0.165;
    const nh = Math.max(0.02, topY - botY);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, nh, 0.03), stdM(0x454b52, 0.35, 0.6));
    arm.position.set(0, (topY + botY) / 2, -0.028); arm.rotation.set(0, 0, 0); g.add(arm);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.016, 0.14), M.dark);
    foot.position.set(0, footY, -0.01); foot.rotation.set(0, 0, 0); g.add(foot);
    return g;
  }

  /* ---- 白色人体工学椅（照片 P2 老张那把：白头枕 + 灰网背 + 白五星脚） ---- */
  function whiteErgoChair(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const white = new THREE.MeshStandardMaterial({ color: 0xeceff1, roughness: 0.5 });
    const meshT = cachedTex('ergoMeshTex', 128, 128, function (c) {
      c.fillStyle = '#878f97'; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = '#6e7680'; c.lineWidth = 2;
      for (let i = 0; i < 128; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(128, i); c.stroke(); }
    }, true);
    const mesh = new THREE.MeshStandardMaterial({ map: meshT, color: 0xcfd6dc, roughness: 0.9 });
    const seatM = roundedBoxGeo(0.50, 0.48, 0.07, 0.06, 0.01);
    const seat = new THREE.Mesh(seatM, mesh);
    seat.rotation.x = -Math.PI / 2; seat.position.y = 0.46; seat.castShadow = true; g.add(seat);
    // 弧形分段靠背（网布微弧面 + 圆角白边框）
    const backGeo = roundedBoxGeo(0.45, 0.53, 0.032, 0.075, 0.008);
    const bp = backGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const xx = bp.getX(i); bp.setZ(i, bp.getZ(i) - 0.035 * Math.pow(xx / 0.225, 2));
    }
    backGeo.computeVertexNormals();
    const back = new THREE.Mesh(backGeo, mesh);
    back.position.set(0, 0.86, 0.245); back.rotation.x = 0.06; back.castShadow = true; g.add(back);
    const bfr = new THREE.Mesh(roundedBoxGeo(0.48, 0.055, 0.055, 0.025, 0.008), white);
    bfr.position.set(0, 1.115, 0.245); bfr.rotation.x = 0.06; g.add(bfr);
    const bfr2 = new THREE.Mesh(roundedBoxGeo(0.47, 0.05, 0.055, 0.022, 0.008), white);
    bfr2.position.set(0, 0.615, 0.23); bfr2.rotation.x = 0.06; g.add(bfr2);
    for (const sx of [-0.225, 0.225]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.52, 0.048), white);
      side.position.set(sx, 0.87, 0.235); side.rotation.x = 0.06; g.add(side);
    }
    // 可调腰托（圆润双片）
    const lumbar = new THREE.Mesh(roundedBoxGeo(0.32, 0.085, 0.055, 0.035, 0.01), white);
    lumbar.position.set(0, 0.715, 0.205); lumbar.rotation.x = 0.06; lumbar.castShadow = true; g.add(lumbar);
    const lumbarPad = new THREE.Mesh(roundedBoxGeo(0.26, 0.05, 0.03, 0.02, 0.006), mesh);
    lumbarPad.position.set(0, 0.715, 0.18); g.add(lumbarPad);
    // 圆角软头枕 + 支臂
    const hr = new THREE.Mesh(roundedBoxGeo(0.25, 0.115, 0.065, 0.035, 0.012), stdM(0x9aa3ab, 0.75));
    hr.position.set(0, 1.27, 0.25); hr.rotation.x = -0.18; hr.castShadow = true; g.add(hr);
    const hrArm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.03), white);
    hrArm.position.set(0, 1.17, 0.255); g.add(hrArm);
    // 扶手（白支臂 + 深灰软 PU 圆角垫）
    for (const sx of [-0.275, 0.275]) {
      const ap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.19, 0.036), white);
      ap.position.set(sx, 0.56, 0.12); g.add(ap);
      const ar = new THREE.Mesh(roundedBoxGeo(0.075, 0.25, 0.04, 0.018, 0.006), stdM(0x454b52, 0.65));
      ar.rotation.x = -Math.PI / 2; ar.position.set(sx, 0.665, 0.05); ar.castShadow = true; g.add(ar);
    }
    // 气压杆 + 白五星脚
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8), white);
    stem.position.y = 0.26; g.add(stem);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.05), white);
      leg.position.set(Math.cos(a) * 0.16, 0.05, Math.sin(a) * 0.16);
      leg.rotation.y = -a; g.add(leg);
      const wheel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.dark);
      wheel.position.set(Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29); g.add(wheel);
    }
    return g;
  }

  /* ---- 316 黑/深灰办公椅（网布弧靠背 + 扶手 + 五星脚轮；316 专用，原位与坐位高度不变） ---- */
  function memberChair(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const black = stdM(0x202226, 0.65);
    const frame = stdM(0x2c2f35, 0.5, 0.2);
    const cushion = stdM(0x26292f, 0.92);
    const seat = new THREE.Mesh(roundedBoxGeo(0.45, 0.43, 0.065, 0.045, 0.008), cushion);
    seat.rotation.x = -Math.PI / 2; seat.position.y = 0.45; seat.castShadow = true; g.add(seat);
    const mech = gbox(g, 0.20, 0.04, 0.20, 0, 0.39, 0.03, black);
    // 弧形网布靠背（外框 + 网面 + 腰托）
    const bg = new THREE.Group(); bg.position.set(0, 0.82, 0.225); bg.rotation.x = 0.1; g.add(bg);
    const bgeo = roundedBoxGeo(0.42, 0.44, 0.024, 0.06, 0.006);
    const bp = bgeo.attributes.position;
    for (let i = 0; i < bp.count; i++) { const xx = bp.getX(i); bp.setZ(i, bp.getZ(i) - 0.03 * Math.pow(xx / 0.21, 2)); }
    bgeo.computeVertexNormals();
    const bmesh = new THREE.Mesh(bgeo, stdM(0x1b1d21, 0.92));
    bmesh.castShadow = true; bg.add(bmesh);
    gbox(bg, 0.43, 0.028, 0.032, 0, 0.218, 0, frame);
    gbox(bg, 0.43, 0.028, 0.032, 0, -0.218, 0, frame);
    for (const sx of [-0.205, 0.205]) gbox(bg, 0.026, 0.44, 0.032, sx, 0, 0, frame);
    gbox(g, 0.30, 0.055, 0.04, 0, 0.63, 0.19, frame);
    gbox(g, 0.07, 0.30, 0.04, 0, 0.54, 0.20, black, -0.18, 0, 0);
    // 扶手（竖杆 + 软垫面）
    for (const sx of [-0.255, 0.255]) {
      gbox(g, 0.03, 0.20, 0.035, sx, 0.54, 0.10, black);
      gbox(g, 0.065, 0.028, 0.24, sx, 0.65, 0.04, black);
    }
    // 气压杆 + 五星脚 + 滚轮
    gcyl(g, 0.026, 0.03, 0.32, 0, 0.22, 0, stdM(0x9aa2ab, 0.3, 0.8), 12);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      gbox(g, 0.25, 0.03, 0.045, Math.cos(a) * 0.13, 0.055, Math.sin(a) * 0.13, frame, 0, -a, 0);
      gcyl(g, 0.028, 0.028, 0.024, Math.cos(a) * 0.24, 0.028, Math.sin(a) * 0.24, black, 10, 0, 0, Math.PI / 2);
    }
    return g;
  }

  /* ---- 木制圆板凳（无靠背，四腿，我的三把椅子之一） ---- */
  function woodStool(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); add(g);
    const wood = new THREE.MeshStandardMaterial({ color: 0xb98d5c, roughness: 0.7 });
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.045, 14), wood);
    seat.position.y = 0.45; seat.castShadow = true; g.add(seat);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.44, 8), wood);
      leg.position.set(Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12);
      leg.rotation.z = Math.cos(a) * 0.1; leg.rotation.x = -Math.sin(a) * 0.1;
      g.add(leg);
    }
    return g;
  }

  /* ---- 皮质小滑轮椅（有靠背，很小的那种；默认浅灰，我的那把是深灰） ---- */
  function graySwivel(x, z, ry, color) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const leather = new THREE.MeshStandardMaterial({ color: color || 0x8b8f94, roughness: 0.55 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.36), leather);
    seat.position.y = 0.44; seat.castShadow = true; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.06), leather);
    back.position.set(0, 0.66, 0.19); back.rotation.x = 0.08; g.add(back);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8), M.metalLight);
    stem.position.y = 0.25; g.add(stem);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.04), M.dark);
      leg.position.set(Math.cos(a) * 0.12, 0.045, Math.sin(a) * 0.12);
      leg.rotation.y = -a; g.add(leg);
      const wheel = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), M.dark);
      wheel.position.set(Math.cos(a) * 0.22, 0.026, Math.sin(a) * 0.22); g.add(wheel);
    }
    return g;
  }

  /* ---- 秦老师的空工位：干净双屏 + 带盖茶杯 + 文件资料叠（不放人物） ---- */
  function qinStation(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    wsMon2(g, -0.28, 1.06, -0.1, 0.12, 'tex/st_qin_a.jpg');
    wsMon2(g, 0.28, 1.06, -0.1, -0.12, 'tex/st_qin_b.jpg');
    gbox(g, 0.4, 0.026, 0.145, 0, 0.773, 0.12, M.cream);
    gplane(g, 0.38, 0.13, 0, 0.787, 0.12, keycapMat('cream'), -Math.PI / 2);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M.dark);
    mouse.scale.set(1, 0.5, 1.3); mouse.position.set(0.31, 0.78, 0.26); g.add(mouse);
    // 带盖白瓷茶杯 + 茶托
    const teaG = new THREE.Group(); teaG.position.set(-0.46, 0.76, 0.18); g.add(teaG);
    gcyl(teaG, 0.066, 0.066, 0.012, 0, 0.006, 0, M.porcelain, 18);
    gcyl(teaG, 0.042, 0.034, 0.085, 0, 0.052, 0, M.porcelain, 18);
    gcyl(teaG, 0.045, 0.041, 0.014, 0, 0.10, 0, M.porcelain, 18);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), stdM(0x3d6b8c, 0.4));
    knob.position.set(0, 0.113, 0); teaG.add(knob);
    const th = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 12), M.porcelain);
    th.position.set(0.042, 0.052, 0); teaG.add(th);
    // 整齐文件资料叠 + 蓝色文件盒
    gbox(g, 0.24, 0.016, 0.32, 0.50, 0.768, 0.14, stdM(0x2f5d8a, 0.7), 0, 0.08, 0);
    gbox(g, 0.22, 0.045, 0.30, 0.50, 0.80, 0.14, stdM(0xf2efe6, 0.95), 0, 0.08, 0);
    gplane(g, 0.20, 0.27, 0.50, 0.824, 0.14, noticePaperMat('white'), -Math.PI / 2, 0, 0.08);
    // 笔筒
    gcyl(g, 0.034, 0.032, 0.09, -0.48, 0.805, -0.04, stdM(0x4a6e8e, 0.5), 12);
    for (let i = 0; i < 4; i++) gcyl(g, 0.004, 0.004, 0.14, -0.49 + i * 0.007, 0.86, -0.05 + (i % 2) * 0.016, stdM(i % 2 ? 0xd94b3c : 0x2a2d33, 0.6), 6);
    return g;
  }

  /* ---- 虞佳慧学姐的工位（照片 P1 右：双屏白文档 + 纸巾盒 + 水杯；人物是 npcYu） ---- */
  function yuStation(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    // 双屏略降并往两侧分开，给中央长桌看向学姐留出面屏与领结视线，底盘仍贴桌
    wsMon2(g, -0.37, 1.01, -0.1, 0.18, 'tex/st_yu_a.jpg');
    wsMon2(g, 0.37, 1.01, -0.1, -0.18, 'tex/st_zhang_u.jpg');
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.026, 0.14), M.white);
    kb.position.set(-0.05, 0.766, 0.12); g.add(kb);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M.white);
    mouse.scale.set(1, 0.5, 1.3); mouse.position.set(0.28, 0.776, 0.28); g.add(mouse);
    const tissue = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xbfd8c2, roughness: 0.8 }));
    tissue.position.set(-0.5, 0.8, 0.15); g.add(tissue);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x4e8f85, roughness: 0.55 }));
    cup.position.set(0.5, 0.8, 0.05); g.add(cup);
    // 桌角小相框（粉白小物）与小多肉盆
    const pf = new THREE.Group(); pf.position.set(0.62, 0.76, 0.20); pf.rotation.y = -0.3; g.add(pf);
    gbox(pf, 0.11, 0.14, 0.014, 0, 0.075, 0, stdM(0xf6d8e6, 0.6), -0.12, 0, 0);
    gbox(pf, 0.086, 0.11, 0.004, 0, 0.077, 0.009, stdM(0x9fd8f0, 0.7), -0.12, 0, 0);
    gcyl(g, 0.03, 0.024, 0.05, -0.62, 0.785, -0.02, stdM(0xf2b8d0, 0.7), 12);
    const suc = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), stdM(0x76b98c, 0.7));
    suc.scale.y = 0.65; suc.position.set(-0.62, 0.818, -0.02); g.add(suc);
    return g;
  }

  function zhangStation(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; add(g);
    const bezMat = stdM(0x15171b, 0.42, 0.3);
    const standMat = stdM(0x8d959e, 0.28, 0.8);
    function zMon(w, h, mx, my, mz, mry, mat) {
      const mg = new THREE.Group(); mg.position.set(mx, my, mz); mg.rotation.y = mry; g.add(mg);
      gbox(mg, w + 0.026, h + 0.024, 0.032, 0, 0, 0, bezMat);
      const scr = gplane(mg, w, h, 0, 0.003, 0.0172, mat);
      scr.castShadow = false;
      gbox(mg, w * 0.96, 0.009, 0.034, 0, -h / 2 - 0.004, 0, standMat);
      gbox(mg, 0.09, 0.09, 0.03, 0, -0.03, -0.026, bezMat);
      const topOfNeck = my - h / 2 + 0.02, bot = 0.76;
      const nh = Math.max(0.06, topOfNeck - bot);
      gbox(mg, 0.052, nh, 0.042, 0, (topOfNeck + bot) / 2 - my, -0.042, standMat, 0.12, 0, 0);
      gbox(mg, 0.23, 0.016, 0.17, 0, bot - my + 0.008, -0.02, standMat);
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0x6cf7b0 }));
      dot.position.set(w / 2 - 0.02, -h / 2 - 0.004, 0.018); mg.add(dot);
      return { mg: mg, scr: scr };
    }
    // 三台全部横屏：左屏动漫蓝白壁纸 / 中屏带鱼横屏（锁屏→解锁微信，保留 zhangScreenMesh）/ 右屏亮白应用窗口
    zMon(0.54, 0.305, -0.60, 1.05, -0.12, 0.30, zhangWallTex());
    const cMon = zMon(0.64, 0.36, 0, 1.075, -0.16, 0, zhangLockWallTex());
    zMon(0.54, 0.305, 0.60, 1.05, -0.12, -0.30, zhangAppTex());
    const scr = cMon.scr;
    CUR.zhangScreenMesh = scr;

    // 粉色大鼠标垫 + 粉白机械键盘 + RGB 发光鼠标
    gplane(g, 0.86, 0.38, 0.05, 0.762, 0.21, deskPadMat('pink'), -Math.PI / 2);
    gbox(g, 0.42, 0.028, 0.148, 0, 0.775, 0.21, stdM(0xf4e3e7, 0.55));
    gplane(g, 0.405, 0.134, 0, 0.7895, 0.21, keycapMat('pink'), -Math.PI / 2);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), M.white);
    mouse.scale.set(1, 0.5, 1.4); mouse.position.set(0.28, 0.782, 0.23); mouse.castShadow = true; g.add(mouse);
    const rgb = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0035, 6, 20), new THREE.MeshBasicMaterial({ color: 0x55e6c8 }));
    rgb.rotation.x = Math.PI / 2; rgb.scale.set(1, 1.35, 1); rgb.position.set(0.28, 0.764, 0.23); g.add(rgb);
    gbox(g, 0.008, 0.01, 0.022, 0.28, 0.803, 0.205, M.black);

    // 亚克力手办立牌 ×3（透明底座 + 彩色异形牌面）
    const cardCols = [['#f4a6c8', '#3a86c8'], ['#9fe0ff', '#d94f8a'], ['#c7b2ff', '#3b9e8f']];
    for (let i = 0; i < 3; i++) {
      const ax = -0.53 + i * 0.10, az = 0.06 - i * 0.04;
      const baseM = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, roughness: 0.15, transparent: true, opacity: 0.55 });
      gbox(g, 0.085, 0.007, 0.058, ax, 0.7635, az, baseM);
      const ct = cachedTex('standee_' + i, 128, 192, function (gc, W, H) {
        gc.clearRect(0, 0, W, H);
        drawAnimeChar(gc, W / 2, H * 0.48, 0.86, cardCols[i][0], cardCols[i][1], i !== 1);
      });
      const cm = new THREE.MeshStandardMaterial({ map: ct, transparent: true, alphaTest: 0.45, roughness: 0.3, side: THREE.DoubleSide });
      const cp = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.128), cm);
      cp.position.set(ax, 0.766 + 0.062, az); cp.rotation.y = -0.15 + i * 0.15; cp.castShadow = true; g.add(cp);
    }

    // 小盆栽（白瓷盆 + 多层绿叶）
    const plant = new THREE.Group(); plant.position.set(-0.98, 0.76, -0.06); g.add(plant);
    gcyl(plant, 0.052, 0.038, 0.085, 0, 0.043, 0, M.porcelain, 16);
    gcyl(plant, 0.046, 0.046, 0.008, 0, 0.085, 0, stdM(0x3a2a1c, 0.95), 14);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), stdM(i % 2 ? 0x3f8f4c : 0x5ab464, 0.6));
      leaf.scale.set(0.45, 1.5, 0.28);
      leaf.position.set(Math.cos(a) * 0.03, 0.125 + (i % 3) * 0.012, Math.sin(a) * 0.03);
      leaf.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); plant.add(leaf);
    }

    // 马克杯（白瓷粉条纹 + 把手 + 咖啡面）
    const mugG = new THREE.Group(); mugG.position.set(-0.48, 0.76, 0.28); g.add(mugG);
    gcyl(mugG, 0.043, 0.038, 0.098, 0, 0.049, 0, M.porcelain, 16);
    gcyl(mugG, 0.0435, 0.0435, 0.012, 0, 0.055, 0, stdM(0xf29ec2, 0.5), 16);
    gcyl(mugG, 0.037, 0.037, 0.004, 0, 0.095, 0, stdM(0x3b2416, 0.3), 14);
    const mh = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 14), M.porcelain);
    mh.position.set(0.044, 0.05, 0); mugG.add(mh);

    // 魔瓜绿色饮料罐 ×2（绿色爪痕罐身 + 银盖拉环）
    for (const mp of [[0.51, 0.25, 0.4], [0.59, 0.17, 2.2]]) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.148, 18), monsterCanMats());
      can.position.set(mp[0], 0.76 + 0.074, mp[1]); can.rotation.y = mp[2]; can.castShadow = true; g.add(can);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.010, 0.002, 6, 12), M.metalLight);
      ring.rotation.x = Math.PI / 2; ring.position.set(mp[0], 0.76 + 0.149, mp[1]); g.add(ring);
    }

    // 纸巾盒（缩小到真实比例 0.19×0.072×0.12，淡蓝绿花纹外壳+椭圆开口+纸巾角，放桌面最侧边不挡三屏）
    const tis = new THREE.Group(); tis.position.set(-1.12, 0.76, 0.24); tis.rotation.y = 0.08; g.add(tis);
    const tisT = cachedTex('tisShellPat', 128, 64, function (c) {
      c.fillStyle = '#9fd4d8'; c.fillRect(0, 0, 128, 64);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(8 + i * 16, 20 + (i % 2) * 24, 5, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#5aa3ad'; c.fillRect(0, 52, 128, 6);
    });
    gbox(tis, 0.19, 0.072, 0.12, 0, 0.036, 0, new THREE.MeshStandardMaterial({ map: tisT, roughness: 0.7 }));
    const slitT = new THREE.Mesh(new THREE.CircleGeometry(0.022, 14), M.dark);
    slitT.rotation.x = -Math.PI / 2; slitT.scale.set(1.8, 0.6, 1); slitT.position.set(0, 0.0725, 0); tis.add(slitT);
    const t1 = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.05), new THREE.MeshStandardMaterial({ color: 0xfbfaf5, roughness: 0.95, side: THREE.DoubleSide }));
    t1.position.set(-0.008, 0.09, 0); t1.rotation.set(-0.2, 0.1, 0.3); tis.add(t1);
    const t2 = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.046), t1.material);
    t2.position.set(0.01, 0.088, 0.004); t2.rotation.set(0.15, -0.2, -0.28); tis.add(t2);

    // 薄文件纸叠（蓝色夹板+薄纸芯+打印纸面+标签签条，不放白色厚砖）
    const pap = new THREE.Group(); pap.position.set(-1.12, 0.76, -0.12); pap.rotation.y = 0.1; g.add(pap);
    gbox(pap, 0.16, 0.008, 0.23, 0, 0.004, 0, stdM(0x3a6ea8, 0.7));
    gbox(pap, 0.148, 0.02, 0.218, 0, 0.018, 0, M.paper);
    gplane(pap, 0.14, 0.21, 0, 0.0285, 0, noticePaperMat('white'), -Math.PI / 2);
    gbox(pap, 0.025, 0.003, 0.05, 0.06, 0.029, -0.08, stdM(0xf0b8c8, 0.7));

    // 桌下侧透电脑机箱：黑机箱 + 侧透玻璃 + 蓝色灯带 + 蓝色风扇环
    const tg = new THREE.Group(); tg.position.set(0.62, 0, -0.04); g.add(tg);
    gbox(tg, 0.22, 0.46, 0.44, 0, 0.245, 0, stdM(0x14161b, 0.45, 0.3));
    for (const fx of [-0.08, 0.08]) for (const fz of [-0.18, 0.18]) gbox(tg, 0.03, 0.015, 0.03, fx, 0.0075, fz, M.black);
    gbox(tg, 0.05, 0.028, 0.24, 0.04, 0.22, 0, stdM(0x2b3038, 0.4, 0.5));
    gbox(tg, 0.052, 0.012, 0.22, 0.04, 0.24, 0, new THREE.MeshBasicMaterial({ color: 0x3fbfff }));
    gbox(tg, 0.07, 0.11, 0.11, 0.03, 0.34, -0.04, stdM(0x262b33, 0.4, 0.5));
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.41, 0.39),
      new THREE.MeshStandardMaterial({ color: 0x2b5c8a, transparent: true, opacity: 0.2, roughness: 0.1 }));
    sideGlass.position.set(0.113, 0.245, 0); tg.add(sideGlass);
    for (const fy of [0.16, 0.35]) {
      const fr = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 24), new THREE.MeshBasicMaterial({ color: 0x35b6ff }));
      fr.rotation.y = Math.PI / 2; fr.position.set(0.105, fy, 0.11); tg.add(fr);
    }
    gbox(tg, 0.008, 0.40, 0.01, 0.114, 0.245, -0.19, new THREE.MeshBasicMaterial({ color: 0x2f8cff }));

    // 白色人体工学椅（保留老张坐姿椅子位置）
    const ch = whiteErgoChair(0, 0.8, 0);
    g.add(ch);
    plain({
      obj: scr, range: 2.6,
      prompt: function () {
        if (!G.state.knowZhangPw) return '老张的电脑 · 锁着';
        return G.state.zhangPcOpen ? '看老张的屏幕' : '解锁老张的电脑';
      },
      use: function () { G.zhangPC(); }
    });
    return g;
  }

  /* ---------------- 银色金属手提箱式手机保管箱（铝包角/锁扣/提手/翻开上盖/格栅槽 + 主角菱格手机） ---------------- */
  function phoneCase(x, y, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; add(g);
    const caseBodyG = new THREE.Group(); g.add(caseBodyG);
    const W = 0.64, D = 0.38, H = 0.115;
    const shellMat = stdM(0x24272c, 0.42, 0.4);
    const alum = stdM(0xd6dbe0, 0.24, 0.88);
    const foamMat = stdM(0x141518, 0.98);
    const ribMat = stdM(0x1d1f23, 0.96);

    // 箱体下半（深槽）+ 铝框上下包边 + 立柱包边
    gbox(caseBodyG, W, H - 0.018, D, 0, (H - 0.018) / 2, 0, shellMat);
    for (const yy of [0.008, H - 0.006]) {
      for (const sz of [-D / 2, D / 2]) gbox(caseBodyG, W + 0.012, 0.016, 0.012, 0, yy, sz, alum);
      for (const sx of [-W / 2, W / 2]) gbox(caseBodyG, 0.012, 0.016, D + 0.012, sx, yy, 0, alum);
    }
    for (const sx of [-W / 2, W / 2]) for (const sz of [-D / 2, D / 2]) {
      gbox(caseBodyG, 0.014, H, 0.014, sx, H / 2, sz, alum);
      // 铝包角（上下 8 组 L 型护角）
      for (const yy of [0.022, H - 0.022]) {
        gbox(caseBodyG, 0.048, 0.04, 0.006, sx - Math.sign(sx) * 0.021, yy, sz + Math.sign(sz) * 0.004, alum);
        gbox(caseBodyG, 0.006, 0.04, 0.048, sx + Math.sign(sx) * 0.004, yy, sz - Math.sign(sz) * 0.021, alum);
      }
    }
    // 正面 4 个金属锁扣 + 中央黑色提手 + 两侧提手
    for (const lx of [-0.22, -0.08, 0.08, 0.22]) {
      gbox(caseBodyG, 0.034, 0.048, 0.008, lx, H - 0.022, D / 2 + 0.007, alum);
      gbox(caseBodyG, 0.024, 0.024, 0.012, lx, H - 0.03, D / 2 + 0.012, M.metalLight);
      gbox(caseBodyG, 0.008, 0.008, 0.004, lx, H - 0.018, D / 2 + 0.012, M.dark);
    }
    for (const bx of [-0.068, 0.068]) gbox(caseBodyG, 0.016, 0.04, 0.026, bx, 0.045, D / 2 + 0.012, alum);
    gbox(caseBodyG, 0.125, 0.026, 0.026, 0, 0.038, D / 2 + 0.026, M.black);
    for (const sx of [-1, 1]) {
      for (const bz of [-0.055, 0.055]) gbox(caseBodyG, 0.022, 0.03, 0.018, sx * (W / 2 + 0.01), 0.055, bz, alum);
      gbox(caseBodyG, 0.024, 0.022, 0.11, sx * (W / 2 + 0.022), 0.05, 0, M.black);
    }
    // 合页
    for (const hx of [-0.22, 0.22]) gcyl(caseBodyG, 0.012, 0.012, 0.07, hx, H, -D / 2 - 0.008, alum, 10, 0, 0, Math.PI / 2);

    // 内部黑色海绵格栅：3 列 × 4 行 = 12 个独立封闭单格，每格净长约 0.178m、净宽约 0.0725m
    gbox(caseBodyG, W - 0.045, 0.014, D - 0.045, 0, H - 0.011, 0, foamMat);
    for (const bz of [-0.163, -0.082, 0, 0.082, 0.163]) {
      gbox(caseBodyG, W - 0.055, 0.026, 0.009, 0, H + 0.009, bz, ribMat);
    }
    for (const dx of [-0.095, 0.095]) gbox(caseBodyG, 0.012, 0.026, 0.326, dx, H + 0.009, 0, ribMat);

    // 翻开的上盖（铰链在后方，绕 X 轴翻开约 98°，内侧黑色海绵垫朝向箱内）
    const lidG = new THREE.Group(); lidG.position.set(0, H, -D / 2); lidG.rotation.x = -1.72; caseBodyG.add(lidG);
    gbox(lidG, W, 0.024, D, 0, 0, D / 2, shellMat);
    for (const lz of [0.006, D - 0.006]) gbox(lidG, W + 0.01, 0.028, 0.012, 0, 0, lz, alum);
    for (const lx of [-W / 2, W / 2]) gbox(lidG, 0.012, 0.028, D, lx, 0, D / 2, alum);
    gbox(lidG, W - 0.05, 0.012, D - 0.05, 0, -0.017, D / 2, stdM(0x101114, 0.99));

    // 其它几部黑色手机：各占一格，顺着格槽长边（局部 x）竖躺、不压隔条、四周留余量
    const darkPhMat = stdM(0x16181d, 0.35, 0.45);
    for (const op of [[-0.205, -0.123], [0.205, 0.123], [0.205, -0.123]]) {
      const opg = new THREE.Group();
      opg.position.set(op[0], H + 0.0005, op[1]); opg.rotation.y = Math.PI / 2; caseBodyG.add(opg);
      gbox(opg, 0.064, 0.009, 0.14, 0, 0, 0, darkPhMat);
      gbox(opg, 0.025, 0.0025, 0.025, 0, 0.0055, -0.048, stdM(0x0b0c0f, 0.3, 0.5));
    }

    // 「我」的手机：缩小约 10%（0.142×0.066）顺着中列单格长边竖躺，背面朝上菱格+圆环镜头模组完整可见
    const phone = new THREE.Group();
    phone.position.set(0, H + 0.001, 0.041);
    phone.rotation.y = Math.PI / 2;
    g.add(phone);
    const bumper = stdM(0xefe8d2, 0.5, 0.05);
    const shell = new THREE.Mesh(roundedBoxGeo(0.066, 0.142, 0.010, 0.012, 0.0018), bumper);
    shell.rotation.x = -Math.PI / 2; shell.castShadow = true; phone.add(shell);
    const argyleTex = cachedTex('argyleBack11b', 256, 512, function (gc, W, H) {
      gc.fillStyle = '#efe8d2'; gc.fillRect(0, 0, W, H);
      gc.save(); gc.translate(W / 2, H / 2); gc.rotate(Math.PI / 4);
      const cs = 58, n = 9, pal = ['#101b2e', '#8fb9dc', '#f6f2e8'];
      for (let r = -n; r < n; r++) for (let c = -n; c < n; c++) {
        gc.fillStyle = pal[(((r + c) % 3) + 3) % 3];
        gc.fillRect(c * cs, r * cs, cs, cs);
      }
      gc.strokeStyle = 'rgba(255,255,255,0.8)'; gc.lineWidth = 2.4; gc.setLineDash([7, 5]);
      for (let k = -n; k <= n; k++) {
        gc.beginPath(); gc.moveTo(k * cs, -n * cs); gc.lineTo(k * cs, n * cs); gc.stroke();
        gc.beginPath(); gc.moveTo(-n * cs, k * cs); gc.lineTo(n * cs, k * cs); gc.stroke();
      }
      gc.restore();
      gc.strokeStyle = '#efe8d2'; gc.lineWidth = 24; gc.strokeRect(0, 0, W, H);
      gc.fillStyle = '#f3eedd'; gc.beginPath(); gc.arc(W / 2, H * 0.21, 74, 0, Math.PI * 2); gc.fill();
    });
    gplane(phone, 0.06, 0.134, 0, 0.0055, 0,
      new THREE.MeshStandardMaterial({ map: argyleTex, roughness: 0.45 }), -Math.PI / 2);
    const cam = new THREE.Group(); cam.position.set(0, 0.0062, -0.0389); cam.scale.setScalar(0.85); phone.add(cam);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.003, 8, 28), stdM(0x121316, 0.3, 0.7));
    ring.rotation.x = Math.PI / 2; cam.add(ring);
    gcyl(cam, 0.019, 0.019, 0.0015, 0, 0, 0, stdM(0xf3eedd, 0.5), 24);
    gcyl(cam, 0.006, 0.006, 0.002, 0, 0.001, 0, stdM(0xbfd9ee, 0.3, 0.4), 16);
    for (const lp of [[-0.008, -0.008], [0.008, -0.008], [-0.008, 0.008], [0.008, 0.008]]) {
      gcyl(cam, 0.0048, 0.0048, 0.0024, lp[0], 0.001, lp[1], M.black, 12);
      gcyl(cam, 0.0022, 0.0022, 0.001, lp[0], 0.0024, lp[1], stdM(0x3d5a78, 0.2, 0.6), 10);
    }

    const st = { taken: false };
    // 必须用 plain 保持 phone 在箱内局部坐标（item 会把它挂到楼层根组导致掉到地上）
    plain({
      obj: phone, range: 2.4,
      prompt: function () { return st.taken ? null : '拿走我的手机'; },
      use: function () {
        if (st.taken) return;
        st.taken = true;
        detach(phone);
        G.takePhone();
      }
    });
    plain({
      obj: caseBodyG, range: 2.4,
      prompt: function () { return st.taken ? '手机保管箱 · 你的那格空了' : '手机保管箱'; },
      use: function () {
        if (st.taken) { G.say('海绵格里空了一格，你的手机已经在你身上。', 2600); return; }
        G.say('银色铝合金手提保管箱，里面是一格格黑色海绵槽，躺着几部手机。<br>中间格槽里那部蓝白菱格手机壳的，是你的。手机本身有锁屏密码。', 6800);
      }
    });
    return g;
  }

  /* ---------------- 班主任办公室：四个工位 + 两个黑沙发 + 朱捷的手机箱 ---------------- */
  function banzhurenOffice(x1, x2) {
    // 外墙窗（北墙）
    extWindow((x1 + x2) / 2, RZ1, 1, 1.8, 1.9, {});
    // 四个班主任工位：西列两个面东，东列两个面西
    teacherDesk(x1 + 0.66, -4.0, -Math.PI / 2);
    workstation(x1 + 0.66, -4.0, -Math.PI / 2);
    teacherDesk(x1 + 0.66, -6.3, -Math.PI / 2);
    workstation(x1 + 0.66, -6.3, -Math.PI / 2);
    teacherDesk(x2 - 0.66, -4.0, Math.PI / 2);
    workstation(x2 - 0.66, -4.0, Math.PI / 2);
    // 朱捷的工位：进门右手（西列）最里面
    teacherDesk(x1 + 0.66, -8.6, -Math.PI / 2);
    workstation(x1 + 0.66, -8.6, -Math.PI / 2);
    // 北窗下专门的手机保管矮柜（避开桌上显示器/键盘，主角手机保管箱放在柜面上）
    box(1.4, 0.73, 0.54, -35.3, 0.365, -10.22, M.woodDesk, { unit: 0.8, collide: true });
    box(1.44, 0.03, 0.57, -35.3, 0.745, -10.215, M.woodDark, { unit: 0.6 });
    for (let i = 0; i < 3; i++) {
      const dx = -35.3 - 0.45 + i * 0.45;
      box(0.41, 0.56, 0.02, dx, 0.40, -9.94, M.woodDesk, { uv: false });
      box(0.012, 0.12, 0.02, dx + 0.14, 0.46, -9.925, M.metalLight, { uv: false, cast: false });
    }
    phoneCase(-35.3, 0.76, -10.06, 0);
    // 两个黑色沙发 + 茶几
    sofa(x2 - 0.55, -8.8, -Math.PI / 2);
    sofa(x1 + 1.35, RZ2 - 0.55, Math.PI);
    box(0.7, 0.4, 0.45, x2 - 1.35, 0.2, -8.8, M.woodDark, { unit: 0.6, collide: true });
    // 饮水机贴西墙根摆规整（带蓝色水桶、接水口凹槽与水嘴，不做成白色大方板立在窗侧）
    const wdX = x1 + 0.28, wdZ = RZ1 + 0.75;
    box(0.32, 0.96, 0.32, wdX, 0.48, wdZ, M.white, { unit: 0.5, collide: true });
    box(0.025, 0.22, 0.22, wdX + 0.162, 0.72, wdZ, stdM(0x2d333c, 0.5), { uv: false });
    gcyl(CUR.group, 0.022, 0.022, 0.05, wdX + 0.13, 0.74, wdZ - 0.05, stdM(0xd94b3c, 0.5), 10, 0, 0, Math.PI / 2);
    gcyl(CUR.group, 0.022, 0.022, 0.05, wdX + 0.13, 0.74, wdZ + 0.05, stdM(0x3b82c4, 0.5), 10, 0, 0, Math.PI / 2);
    gcyl(CUR.group, 0.12, 0.11, 0.32, wdX, 1.12, wdZ, new THREE.MeshStandardMaterial({ color: 0x6db9e8, transparent: true, opacity: 0.6, roughness: 0.2 }), 16);
    gcyl(CUR.group, 0.045, 0.045, 0.08, wdX, 1.32, wdZ, stdM(0x4f9fd0, 0.4), 14);
    tube((x1 + x2) / 2, 2.88, -4.2, { w: 1.3, on: false, flick: 0.3 });
    tube((x1 + x2) / 2, 2.88, -7.6, { w: 1.3, on: false, flick: 0.3 });
  }

  function build2F() {
    CUR = newFloor(2);

    /* 二楼房间表：北侧（左） 厕所 / 25403 / 25402 / 25401 / 班主任办公室 / 文印室
                  南侧（右） 食堂 / 24305 / 25305 / 24403 / 教师办公室×2 */
    const NCLS = [
      { x1: -10.8, x2: 0.2, nm: '24305', t1: '向阳而生', t2: '一路生花', major: '大数据专业', light: true },
      { x1: -22.0, x2: -11.0, nm: '25402', t1: '逐梦前行', t2: '不负韶华', major: '西点专业' },
      { x1: -33.2, x2: -22.2, nm: '25401', t1: '匠心筑梦', t2: '青春有为', major: '中餐专业' }
    ];
    const SCLS = [
      { x1: -20.6, x2: -9.6, nm: '25305', t1: '笃行致远', t2: '星光不负', major: '大数据专业' },
      { x1: -31.8, x2: -20.8, nm: '24403', t1: '砺剑青春', t2: '未来可期', major: '计算机网络技术', light: true }
    ];
    const clsOpen = (list) => {
      const out = [];
      list.forEach(r => {
        out.push({ x1: r.x2 - 1.4, x2: r.x2 - 0.4 });
        out.push({ x1: r.x1 + 0.2, x2: r.x1 + 1.2 });
        out.push({ x1: r.x1 + 2.4, x2: r.x1 + 4.8 });
        out.push({ x1: r.x1 + 5.1, x2: r.x1 + 7.5 });
      });
      return out;
    };

    const north = [
      { x1: -47.5, x2: -46.5 },                 // 走廊尽头教师办公室
      { x1: -39.2, x2: -38.2 },                 // 文印室
      { x1: -34.8, x2: -33.8 },                 // 班主任办公室
      { x1: 3.0, x2: 4.0 },                     // 女厕
      { x1: 6.6, x2: 7.6 }                      // 男厕
    ].concat(clsOpen(NCLS));

    const south = [
      { x1: -36.2, x2: -35.2 },                 // 教师办公室 1
      { x1: -33.6, x2: -32.6 },                 // 教师办公室 2
      { x1: 2.05, x2: 3.15 },                   // 教师食堂 单门（两侧墙体各吃 11cm，净宽留 0.88）
      { x1: 0.4, x2: 1.4 },                     // 210 后门
      { x1: -3.2, x2: -0.8 },                   // 210 窗 1
      { x1: -5.9, x2: -3.5 },                   // 210 窗 2
      { x1: -9.0, x2: -8.0 }                    // 210 前门
    ].concat(clsOpen(SCLS));

    corridor2({ north: north, south: south });

    const CZc = -6.0;

    /* ---- 25403（210）外壳：整间建到独立 group，建成后旋转 180° 搬到南侧原 24305 的位置
           世界坐标映射：(x, z) → (-x - 9.2, -z)，房间内容保持原样 ---- */
    const col210Start = CUR.colliders.length;
    const prevGroup210 = CUR.group;
    const g210 = new THREE.Group();
    prevGroup210.add(g210);
    CUR.group = g210;

    slab(RX1, RZ1, RX2, RZ2, M.floorRoom, 0);
    slab(RX1, RZ1, RX2, RZ2, M.ceil, WALL_H, true);
    wall(RX1, RZ1, RX2, RZ1); classroomTiles(RX1, RZ1, RX2, RZ1, 1, T, 0.88, false);
    wall(RX1, RZ1, RX1, RZ2); classroomTiles(RX1, RZ1, RX1, RZ2, -1, T);
    wall(RX2, RZ1, RX2, RZ2); classroomTiles(RX2, RZ1, RX2, RZ2, 1, T);
    for (const wx of [-7.2, -4.5]) {
      box(2.4, 0.95, T, wx, 0.475, CZ1, M.wall, { unit: 2.0 });
      corridorDado(wx - 1.2, CZ1, wx + 1.2, CZ1, 1, T);
      cladPlane(wx - 1.2, CZ1, wx + 1.2, CZ1, -1, T, 0, 0.88, M.wallTileWhite, 2.4, 2.4);
      windowUnit(wx, CZ1, 2.4, 1.55, 999, 'z', 'glass');
      box(2.5, 0.06, 0.22, wx, 0.98, CZ1 - 0.16, M.white, { unit: 0.6 });
    }

    /* ---- 前黑板（东墙，正对课桌；门在右手边） ---- */
    const bx = RX2 - 0.12;
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.35), M.board);
    bd.rotation.y = -Math.PI / 2;
    bd.position.set(bx, 2.05, CZc); add(bd);
    box(0.06, 0.05, 7.2, bx - 0.03, 2.74, CZc, M.metalLight);
    box(0.06, 0.05, 7.2, bx - 0.03, 1.36, CZc, M.metalLight);
    box(0.04, 1.45, 2.5, bx + 0.01, 2.05, CZc, M.dark);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.35), M.screen);
    scr.rotation.y = -Math.PI / 2;
    scr.position.set(bx - 0.04, 2.05, CZc); add(scr);

    item(bd, {
      prompt: () => '看黑板', range: 6.5,
      use: () => {
        G.say('黑板擦得干干净净，一点字都没有。<br>可你记得，放学的时候上面还写着值日名单。', 5200);
        G.sfx('chalk');
      }
    });

    // 国旗（挂在黑板正上方，贴墙）
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.42), M.flag);
    flag.rotation.y = -Math.PI / 2;
    flag.position.set(bx - 0.03, 3.04, CZc); add(flag);

    /* ---- 讲台 + 台阶 ---- */
    box(1.2, 0.12, 6.2, RX2 - 0.72, 0.06, CZc, M.floorBeige, { unit: 0.6 });
    const podium = box(0.7, 1.02, 1.75, RX2 - 1.3, 0.63, CZc, M.white, { unit: 0.9, collide: true });
    box(0.3, 0.02, 0.62, RX2 - 1.3, 1.14, CZc + 0.45, M.dark, { uv: false, cast: false });

    item(podium, {
      prompt: () => (G.state.fuseTaken ? '讲台柜 · 空的' : '打开讲台柜'),
      range: 2.6,
      use: () => {
        if (G.state.fuseTaken) { G.say('柜子里只剩一盒粉笔。', 2400); return; }
        G.state.fuseTaken = true;
        G.pickup('fuse');
        G.say('讲台柜最底下压着一根保险丝，铜丝还是亮的。<br>柜门内侧贴着一张便签：<em>储物柜密码 = 班号后四位</em>。', 6800);
        G.addHint('cabinet', '储物柜密码 = <b>班号后四位</b>（25403 → 5403）');
      }
    });

    /* ---- 点名册 ---- */
    const ros = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.58), M.roster);
    ros.rotation.x = -Math.PI / 2; ros.rotation.z = 0.08;
    ros.position.set(RX2 - 1.3, 1.145, CZc - 0.35); add(ros);
    item(ros, {
      prompt: () => '翻点名册', range: 2.6,
      use: () => {
        G.clue();
        G.say('学号 01 到 22，二十二行。<br>13 号那栏用红笔写了两个字：<em>休学</em>。名字没划掉。<br>最下面还有一行，学号栏是空的，只写着「学长 · 留级」。', 8200);
      }
    });

    const can210 = makeMonsterCan(RX2 - 1.55, 1.21, CZc + 0.45, 0);
    const recCan210 = item(can210, {
      range: 2.4, prompt: () => '拾取 魔爪',
      use: function () { recCan210.hidden = true; detach(can210); G.pickup('monster'); }
    });

    /* ---- 课桌：五列，前四列各 4 人，第五列 5 人 ---- */
    const rowsX = [-2.9, -4.35, -5.8, -7.25, -8.7];
    const colsZ = [CZc - 2.9, CZc - 1.45, CZc, CZc + 1.45, CZc + 2.9];
    const perCol = [5, 5, 4, 4, 4];   // 22 个学号：靠墙两列各 5 人，其余三列各 4 人
    let herChair = null;
    let myDesk = null;
    let emptyDesk = null;
    colsZ.forEach((cz0, ci) => {
      for (let ri = 0; ri < perCol[ci]; ri++) {
        const dk = desk(rowsX[ri], cz0, -Math.PI / 2);
        const mine = (ci === 2 && ri === 0);
        const vacant = (ci === 1 && ri === 0);
        const luSeat = (ci === 3 && ri === 0);      // 卢缪博：从门数第二列第一排（我左边，人在 316）
        const zhSeat = (ci === 2 && ri === 3);      // 张赫伦：第三列第四排
        if (mine || vacant || luSeat || zhSeat) {
          // 椅子放在地上：卢缪博的歪向走道，像刚起身离开；张赫伦的往桌里塞了半寸
          const ch = chair(
            rowsX[ri] - 0.58 + (zhSeat ? 0.06 : 0),
            cz0 + (luSeat ? 0.05 : 0),
            -Math.PI / 2 + (luSeat ? 0.17 : (zhSeat ? -0.1 : 0))
          );
          if (mine) { herChair = ch; myDesk = dk; }
          if (vacant) { emptyDesk = { x: rowsX[ri], z: cz0, chair: ch }; }   // 13 号：从门往窗数第四列 · 第一排
        } else {
          // 放学了：其余椅子全部倒扣在桌面上
          chairFlip(rowsX[ri], cz0, -Math.PI / 2 + ((ci * 5 + ri * 3) % 5 - 2) * 0.045);
        }
      }
    });

    /* ---- 我的座位：第三列 第一行 ---- */
    const HX = rowsX[0], HZ = colsZ[2];

    plain({
      obj: herChair, range: 2.2,
      prompt: () => (G.isSitting() ? '站起来（ESC）' : '坐下 · 我的椅子'),
      use: () => {
        if (G.isSitting()) { G.toggleSit(); return; }
        if (!herChair || !myDesk) return;
        herChair.updateWorldMatrix(true, false);
        myDesk.updateWorldMatrix(true, false);
        const cw = herChair.getWorldPosition(new THREE.Vector3());
        const dw = myDesk.getWorldPosition(new THREE.Vector3());
        const dx = dw.x - cw.x, dz = dw.z - cw.z, len = Math.hypot(dx, dz) || 1;
        const sx = cw.x + (dx / len) * 0.06, sz = cw.z + (dz / len) * 0.06;
        const yaw = Math.atan2(-dx, -dz);
        G.toggleSit(sx, sz, yaw, '你在自己的座位上坐下了。按 ESC 离开座位。');
      }
    });

    // 桌角的学号贴纸
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.11),
      new THREE.MeshStandardMaterial({ map: TEX.deskTag, roughness: 0.9 }));
    tag.rotation.x = -Math.PI / 2; tag.rotation.z = 0.9;
    tag.position.set(HX - 0.13, 0.772, HZ - 0.2); add(tag);

    // 抽屉（面板 + 抽屉盒，拉开时整体滑出）
    const drawer = new THREE.Group();
    drawer.position.set(HX - 0.22, 0.60, HZ);
    add(drawer);
    const dFront = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.52), M.cream);
    dFront.position.set(-0.05, 0, 0); dFront.castShadow = true; drawer.add(dFront);
    const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.46), M.deskWood);
    dBody.position.set(0.13, -0.005, 0); drawer.add(dBody);
    const dHole = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.12), M.dark);
    dHole.position.set(-0.03, 0.02, 0); drawer.add(dHole);
    // 抽屉里的画本（封面署名：水产）
    const bkG = new THREE.Group();
    bkG.position.set(0.14, 0.062, 0.10);
    drawer.add(bkG);
    const bkCover = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.018, 0.12), M.bookCover);
    bkCover.castShadow = true; bkG.add(bkCover);
    const bkSheet = new THREE.Mesh(new THREE.BoxGeometry(0.162, 0.012, 0.112), M.paperOld);
    bkSheet.position.y = 0.015; bkG.add(bkSheet);
    const bkMark = flat('水产', 0.105, 0.048, '#3a4a44');
    bkMark.rotation.x = -Math.PI / 2;
    bkMark.position.y = 0.023; bkG.add(bkMark);
    const bkPlate = flat('水产', 0.105, 0.048, '#c9c2ae');
    bkPlate.rotation.x = Math.PI / 2;
    bkPlate.position.y = 0.012; bkG.add(bkPlate);

    const dstate = { open: false, taken: false };
    const fl = makeFlashlight(0, 0, 0);
    fl.position.set(0.13, 0.095, -0.11);
    fl.visible = false;
    drawer.add(fl);
    item(drawer, {
      prompt: () => (dstate.taken ? null : (dstate.open ? '拿走 手电筒' : '拉开自己的抽屉')),
      range: 2.4,
      use: () => {
        if (dstate.taken) return;
        if (!dstate.open) {
          dstate.open = true;
          drawer.position.x -= 0.26;
          fl.visible = true;
          G.sfx('door');
          G.say('抽屉卡了一下才拉开。里面有一支还亮着的手电筒，<br>还压着一本速写本，封面写着两个字：<em>水产</em>。', 5600);
        } else {
          dstate.taken = true;
          fl.visible = false;
          detach(fl);
          G.pickup('flashlight');
        }
      }
    });

    plain({
      obj: bkG, range: 2.1,
      prompt: () => (dstate.open ? '翻开画本' : null),
      use: () => { if (dstate.open) G.openBook(); }
    });

    // 我的笔记本
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.4), M.paper);
    note.rotation.x = -Math.PI / 2; note.rotation.z = -0.15;
    note.position.set(HX + 0.05, 0.773, HZ + 0.2); add(note);
    item(note, {
      prompt: () => '读我的笔记本', range: 2.4,
      use: () => {
        G.clue();
        G.say('笔记本翻开在空白页，只有一行字，笔迹是你的：<br><em>「不要相信任何人，包括你自己。」</em><br>你不记得写过。', 6800);
      }
    });

    // 13 号：办的是休学，桌子还留着
    if (emptyDesk) {
      // 椅子整个塞到桌子底下，只露出一点边
      emptyDesk.chair.position.x += 0.30;
      emptyDesk.chair.position.z += 0.02;

      // 桌面上一层灰
      const dust = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.42),
        new THREE.MeshBasicMaterial({ color: 0xbfb9a6, transparent: true, opacity: 0.16, depthWrite: false }));
      dust.rotation.x = -Math.PI / 2;
      dust.position.set(emptyDesk.x, 0.773, emptyDesk.z); add(dust);

      // 立在桌上的「休学」纸牌，朝走道那面（玩家转身就能看见）
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.21),
        new THREE.MeshStandardMaterial({ map: TEX.vacTag, roughness: 0.9, side: THREE.DoubleSide }));
      card.rotation.y = Math.PI * 0.26;   // 斜向走道，从座位和过道都能看清
      card.rotation.x = -0.14;
      card.position.set(emptyDesk.x + 0.03, 0.874, emptyDesk.z + 0.03); add(card);

      // 桌沿上的学号牌
      const num = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.07),
        new THREE.MeshStandardMaterial({ map: TEX.numPlate('13'), roughness: 0.9 }));
      num.rotation.x = -Math.PI / 2; num.rotation.z = Math.PI / 2;
      num.position.set(emptyDesk.x + 0.24, 0.772, emptyDesk.z - 0.16); add(num);

      plain({
        obj: emptyDesk.chair, range: 2.4,
        prompt: () => '13 号 · 休学',
        use: () => {
          G.clue();
          G.say('桌上立着一张纸牌：<em>13 号 · 休学</em>。<br>椅子整个塞在桌子底下，桌面落了一层灰，没人用过。<br>他办的是休学，不是退学 —— 老师说过，他的书一本都没让带走。', 8200);
        }
      });
    }

    // 靠门最后一排：留级的学长（没有学号）
    const sx0 = rowsX[4], sz0 = colsZ[4];
    const seniorDesk = desk(sx0, sz0, -Math.PI / 2 + 0.14);
    const seniorChair = chair(sx0 - 0.6, sz0 - 0.05, -Math.PI / 2 + 0.2);
    // 桌肚里压着的旧课本
    box(0.26, 0.05, 0.34, sx0 + 0.02, 0.665, sz0 - 0.06, M.paperOld, { unit: 0.5, cast: false });
    plain({
      obj: seniorDesk, range: 3.0,
      prompt: () => '学长的桌子',
      use: () => {
        G.clue();
        G.say('最后一排靠门这张，桌角没有学号贴纸。<br>他比你们多念了一年，还是三年级，没人说得清他原来属于哪个班。<br>桌肚里压着一本翻烂的《综合布线》，扉页的名字被划掉了。', 8200);
      }
    });
    plain({
      obj: seniorChair, range: 2.4,
      prompt: () => '学长的椅子',
      use: () => G.say('椅背上搭着一件洗到发白的校服外套，袖口磨破了。<br>尺码比你穿的大两号。', 5600)
    });

    /* ---- 后墙黑板报 + 铁皮柜（东墙） ---- */
    const ex = RX1 + 0.12;
    const nb = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 1.35), M.news);
    nb.rotation.y = Math.PI / 2;
    nb.position.set(ex, 2.15, CZc - 0.4); add(nb);
    box(0.06, 0.05, 5.2, ex + 0.03, 2.85, CZc - 0.4, M.metalLight);
    box(0.06, 0.05, 5.2, ex + 0.03, 1.45, CZc - 0.4, M.metalLight);
    item(nb, {
      prompt: () => '看黑板报', range: 3.4,
      use: () => {
        G.clue();
        G.say('放学了，你为什么还不离开？', 5200);
      }
    });

    const lockers = box(0.46, 1.42, 5.4, RX1 + 0.4, 0.71, CZc - 0.4, M.locker, { unit: 1.75, collide: true });
    plain({
      obj: lockers, range: 2.8,
      prompt: () => (G.state.cabOpen ? '储物柜 · 已打开' : '储物柜 · 四位密码'),
      use: () => { if (!G.state.cabOpen) G.openKeypad(); }
    });

    /* ---- 外墙（北墙）：三扇大窗 + 粉/浅蓝窗帘 + 铁护栏，空调加百叶细节 ---- */
    for (const wx of [-8.6, -6.2, -3.8]) {
      extWindow(wx, RZ1, 1, 2.0, 1.9, { half: wx === -6.2, bars: true, curtainMat: curtainMat(wx === -6.2 ? 0x9ec8e2 : 0xd9a8b8) });
    }
    box(0.95, 0.3, 0.24, -1.9, 2.95, RZ1 + 0.16, M.white, { unit: 0.6 });
    acWallDetail(-1.9, RZ1, false);
    // 25403 班级文化栏（东墙前黑板侧旁软木栏，不碰门扇与黑板报）
    const cult = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.05), corkMat());
    cult.rotation.y = -Math.PI / 2; cult.position.set(RX2 - 0.13, 2.0, -1.95); add(cult);
    for (const yy of [1.45, 2.55]) box(0.04, 0.04, 1.22, RX2 - 0.14, yy, -1.95, M.frameWood, { uv: false, cast: false });
    for (let i = 0; i < 8; i++) {
      const cn = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25),
        noticePaperMat(['yellow', 'pink', 'blue', 'green'][i % 4]));
      cn.rotation.set(0, -Math.PI / 2, ((i * 5) % 5 - 2) * 0.09);
      cn.position.set(RX2 - 0.145 - i * 0.001, 1.72 + Math.floor(i / 4) * 0.5, -2.32 + (i % 4) * 0.25); add(cn);
    }
    for (const fx of [-7.0, -4.2]) {
      const fan = new THREE.Group(); fan.position.set(fx, 3.12, CZc - 0.4); add(fan);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10), M.white);
      fan.add(hub);
      for (let i = 0; i < 3; i++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.17), M.white);
        bl.position.set(Math.cos(i * 2.09) * 0.55, 0, Math.sin(i * 2.09) * 0.55);
        bl.rotation.y = -i * 2.09; fan.add(bl);
      }
      CUR.fans = CUR.fans || []; CUR.fans.push(fan);
    }
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.6), M.posterEye);
    eye.position.set(-0.95, 1.85, RZ1 + 0.13); add(eye);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.74), M.posterSC);
    sc.position.set(-0.4, 1.9, RZ1 + 0.13); add(sc);

    // 窗边桌旁丢着的黑色双肩包（实拍里靠窗那排）
    const bpG = new THREE.Group(); bpG.position.set(-7.05, 0, -9.25); bpG.rotation.y = 0.5; add(bpG);
    const bpBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.2), M.pants);
    bpBody.position.y = 0.21; bpBody.rotation.x = -0.12; bpBody.castShadow = true; bpG.add(bpBody);
    const bpPocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.06), M.dark);
    bpPocket.position.set(0, 0.14, 0.12); bpG.add(bpPocket);

    // 垃圾桶（25403 教室后面没有饮水机）
    box(0.34, 0.5, 0.34, RX1 + 0.6, 0.25, RZ1 + 0.6, M.metal, { unit: 0.5, collide: true });

    // 灯
    for (const lx of [-8.4, -5.2]) for (const lz of [CZc - 1.7, CZc + 1.7]) {
      tube(lx, 2.92, lz, { w: 1.3, on: false, flick: 0.25 });
    }

    /* ---- 两扇门（都在走廊墙：西端前门、东端后门） ---- */
    CUR.doors.class210 = makeDoor({
      x: -1.2, z: RZ2, ry: 0, w: 1.0, key: 'class210',
      label: '25403 前门', name: '25403', sub: '', swing: 1.5
    });
    CUR.doors.class210b = makeDoor({
      x: -10.6, z: RZ2, ry: 0, w: 1.0, key: 'class210b',
      label: '25403 后门', name: '25403', sub: '', swing: -1.5
    });

    /* ---- 210 整体落位：旋转 180° 到南侧，碰撞体同步映射 ---- */
    CUR.group = prevGroup210;
    g210.rotation.y = Math.PI;
    g210.position.x = -9.2;
    for (let ci = col210Start; ci < CUR.colliders.length; ci++) {
      const c = CUR.colliders[ci];
      const nx1 = -c.maxX - 9.2, nx2 = -c.minX - 9.2;
      const nz1 = -c.maxZ, nz2 = -c.minZ;
      c.minX = nx1; c.maxX = nx2; c.minZ = nz1; c.maxZ = nz2;
    }



    /* ---- 教师食堂（南侧，只有一扇门，不是敞开的大窗口） ---- */
    slab(1.8, SZ1, 8.2, SB2, M.floor, 0);
    slab(1.8, SZ1, 8.2, SB2, M.canteen, 3.1, true);
    wall(1.8, SZ1, 1.8, SB2);
    wall(1.8, SB2, 8.2, SB2);
    wall(8.2, SZ1, 8.2, SB2);
    const CTX = 5.2;
    // 两排长桌（进门留出一条 1.1 米宽的过道，桌子不再顶到门）
    for (const tz of [4.2, 6.6]) {
      box(4.6, 0.07, 0.86, CTX, 0.74, tz, M.white, { unit: 0.9, collide: true });
      for (const off of [-2.0, 2.0]) box(0.08, 0.7, 0.7, CTX + off, 0.35, tz, M.metalLight, { uv: false });
      for (let k = 0; k < 5; k++) {
        for (const sd of [-1, 1]) {
          const cxx = CTX - 1.85 + k * 0.92;
          const cg = new THREE.Group(); cg.position.set(cxx, 0, tz + sd * 0.72); add(cg);
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), M.blueLight);
          seat.position.y = 0.44; cg.add(seat);
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.05), M.blueLight);
          back.position.set(0, 0.62, sd * 0.18); cg.add(back);
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.05), M.metalLight);
          leg.position.y = 0.22; cg.add(leg);
        }
      }
    }
    box(3.2, 0.08, 0.66, 3.6, 1.0, SB2 - 0.45, M.steel, { unit: 0.8, collide: true });
    box(3.0, 0.9, 0.5, 3.6, 0.45, SB2 - 0.42, M.steel, { uv: false });
    /* 一次性筷子（教师食堂） */
    const chop = chopStation(4.5, 1.04, 8.15);
    plain({
      obj: chop, range: 2.3,
      prompt: function () { return G.state.chopTaken ? null : '拿一把一次性筷子'; },
      use: function () { G.takeChopsticks(); }
    });
    const chopSign = flat('一次性筷子', 0.9, 0.2, '#2f6ea8');
    chopSign.position.set(4.5, 1.78, 8.02); chopSign.rotation.y = Math.PI; add(chopSign);

    const card = makeCard(2.6, 1.05, SB2 - 0.45, 0.5);
    item(card, {
      prompt: () => '拾取 门禁卡', range: 2.6,
      use: () => { detach(card); G.pickup('card'); G.say('一张教师门禁卡，卡套里夹着值班表。<br>卡背面写着：<em>四楼机房 · 24h</em>。', 4600); G.canteenScare(); }
    });

    const canCanteen = makeMonsterCan(4.0, 0.845, 4.2, Math.PI);
    const recCanCanteen = item(canCanteen, {
      range: 2.4, prompt: () => '拾取 魔爪',
      use: function () { recCanCanteen.hidden = true; detach(canCanteen); G.pickup('monster'); }
    });
    for (const lz of [3.4, 6.4]) tube(CTX, 2.95, lz, { w: 1.4, on: false, flick: 0.5, color: 0xffe9c8 });
    // 门（开在西端，朝食堂里推）
    CUR.doors.canteen = makeDoor({
      x: 2.1, z: CZ2, ry: 0, w: 1.0, key: 'canteen',
      label: '教师食堂', name: '', sub: '', swing: -1.5
    });
    // 门头招牌：正对走廊，挂在门正上方
    const cSign = flat('教 师 食 堂', 1.34, 0.32, '#2f6ea8');
    cSign.position.set(2.6, 2.62, CZ2 - 0.145); cSign.rotation.y = Math.PI; add(cSign);
    // 门旁的小竖牌（提示只对老师开放）
    const cSub = flat('教 职 工 就 餐', 0.9, 0.24, '#3a3f46');
    cSub.position.set(3.55, 1.95, CZ2 - 0.145); cSub.rotation.y = Math.PI; add(cSub);
    // 挑出式门牌：沿走廊走过来就能看见
    const cProj = flat('教 师 食 堂', 0.66, 0.26, '#2f6ea8');
    cProj.material.side = THREE.DoubleSide;
    cProj.rotation.y = Math.PI / 2;
    cProj.position.set(2.0, 2.44, 0.92); add(cProj);
    box(0.05, 0.05, 0.5, 2.0, 2.6, 1.15, M.metalLight, { uv: false, cast: false });

    /* ---- 男女厕所（北侧，进门镜子洗手台 + 左手 6 个隔间） ---- */
    (function () {
      shell(1.8, 8.2, RZ1, RZ2, 's', M.floorBeige);
      wall(5.0, RZ1, 5.0, RZ2);
      ['男厕', '女厕'].forEach(function (nm, i) {
        const d = makeDoor({
          x: i === 0 ? 6.6 : 3.0, z: CZ1, ry: 0, w: 1.0, key: 'wc2' + i,
          label: nm, name: nm, sub: '厕所', swing: 1.5
        });
        CUR.doors['wc2' + i] = d;
        if (i === 0) toiletRoom(5.0, 8.2, RZ2, RZ1, nm, 'wc2a');
        else toiletRoom(1.8, 5.0, RZ2, RZ1, nm, 'wc2b');
      });
    })();

    /* ---- 其余五间教室：按实拍差异化配色与布置（班牌与室内 r.nm 一致） ---- */
    const CLS_CURT = {
      '24305': 0xc9cdd2, '25402': 0x7a5c46, '25401': 0xe8e1d0,
      '25305': 0x6e3632, '24403': 0x58443a
    };
    const redWoodFloor = new THREE.MeshStandardMaterial({ map: TEX.woodFloor, color: 0x8f3a2e, roughness: 0.62 });
    NCLS.concat(SCLS).forEach(function (r) {
      classroom(r.x1, r.x2, {
        nm: r.nm,
        major: r.major || '计算机网络技术',
        side: SCLS.indexOf(r) >= 0 ? 's' : 'n',
        key: 'cls' + r.nm,
        curtainMat: CLS_CURT[r.nm] ? curtainMat(CLS_CURT[r.nm]) : M.curtainMauve,
        floorMat: r.nm === '25305' ? redWoodFloor : (r.light ? M.floorLight : M.floorRoom),
        boardMat: new THREE.MeshStandardMaterial({
          map: TEX.newsFor({ t1: r.t1, t2: r.t2, sig: r.nm }), roughness: 0.9
        })
      });
    });

    /* ---- 北侧：班主任办公室 / 文印室 / 走廊尽头教师办公室 ---- */
    shell(-37.4, -33.4, RZ1, RZ2, 's', M.floorBeige);
    banzhurenOffice(-37.4, -33.4);
    shell(-41.6, -37.6, RZ1, RZ2, 's', M.floorBeige);
    /* 文印室：打印机 */
    box(1.1, 0.75, 0.7, -39.6, 0.375, RZ1 + 0.7, M.white, { unit: 0.7, collide: true });
    box(0.9, 0.16, 0.5, -39.6, 0.83, RZ1 + 0.7, M.dark, { uv: false, cast: false });
    box(0.22, 0.12, 0.12, -39.25, 0.97, RZ1 + 0.72, M.cream, { unit: 0.4 });
    shell(-48.4, -41.8, RZ1, RZ2, 's', M.floorBeige);

    /* ---- 南侧：西楼梯移到这里（原两间教师办公室的位置），办公室往东挪 ---- */
    shell(-36.8, -34.45, SZ1, SB2, 'n', M.floorBeige);
    shell(-34.25, -31.9, SZ1, SB2, 'n', M.floorBeige);

    officeFit(-36.8, -34.45, SZ1, SB2, 's', 4);
    officeFit(-34.25, -31.9, SZ1, SB2, 's', 4);
    officeFit(-48.4, -41.8, RZ1, RZ2, 'n', 4);

    [['班主任办公室', -34.8, RZ2, 1], ['文印室', -39.2, RZ2, 1],
     ['教师办公室', -47.5, RZ2, 1],
     ['教师办公室 1', -36.2, CZ2, -1], ['教师办公室 2', -33.6, CZ2, -1]].forEach(function (o, i) {
      const d = makeDoor({ x: o[1], z: o[2], ry: 0, w: 1.0, key: 'off' + i, label: o[0], name: '', sub: '', swing: 1.5 * o[3] });
      d.swing = 1.5 * o[3];
      CUR.doors['off' + i] = d;
      const sg = flat(o[0], 1.6, 0.3, '#3a3f46');
      sg.position.set(o[1] + 0.5, 2.42, o[2] + (o[2] > 0 ? -0.13 : 0.13));
      if (o[2] > 0) sg.rotation.y = Math.PI;
      add(sg);
    });

    /* ---- 西楼梯口指示（走廊尽头右手边） ---- */
    const upW = flat('↓ 楼梯', 1.0, 0.34, '#1f5d8c');
    upW.position.set(-39.8, 2.5, CZ2 - 0.02); upW.rotation.y = Math.PI; add(upW);
    const wl = new THREE.PointLight(0xa8d4ff, 0.7, 6, 2);
    wl.position.set(-40.0, 2.4, 0.9); add(wl);
    tube(-44.0, 2.86, 0.2, { w: 1.4, on: false, flick: 0.2 });

    /* ---- 走廊尽头中间：打印机（正对走廊，背靠西墙） ---- */
    box(0.94, 0.62, 0.84, -47.45, 0.31, 0, M.white, { unit: 0.7, collide: true });
    // 纸盒抽屉
    for (const yy of [0.16, 0.38]) {
      box(0.84, 0.16, 0.03, -46.98, yy, 0, M.white, { uv: false, cast: false });
      box(0.2, 0.025, 0.035, -46.96, yy + 0.03, 0, M.metalLight, { uv: false, cast: false });
    }
    // 顶部扫描台 + 出纸托盘
    box(0.98, 0.1, 0.88, -47.45, 0.67, 0, M.dark, { uv: false });
    box(0.84, 0.03, 0.62, -47.5, 0.735, -0.06, M.black, { uv: false, cast: false });
    box(0.3, 0.02, 0.42, -47.0, 0.56, 0.06, M.dark, { uv: false, cast: false });
    box(0.26, 0.012, 0.3, -47.0, 0.572, 0.06, M.paperOld, { uv: false, cast: false });
    // 控制面板
    box(0.26, 0.02, 0.16, -47.08, 0.735, 0.36, M.black, { uv: false, cast: false });
    const pscr = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0x2f6fa0 }));
    pscr.rotation.x = -Math.PI / 2; pscr.position.set(-47.12, 0.748, 0.36); add(pscr);
    for (let i = 0; i < 3; i++) box(0.03, 0.012, 0.03, -47.0 + i * 0.05, 0.748, 0.36, M.metalLight, { uv: false, cast: false });
    // 上面待复印的一叠纸
    box(0.34, 0.05, 0.26, -47.55, 0.775, 0.18, M.paperOld, { unit: 0.5, cast: false });
    const prSign = flat('打 印 · 复 印', 1.1, 0.26, '#2f6ea8');
    prSign.position.set(-48.28, 1.7, 0); prSign.rotation.y = Math.PI / 2; add(prSign);
    // 打印机旁的纸箱和垃圾桶
    box(0.4, 0.46, 0.34, -47.0, 0.23, -1.14, M.paperOld, { unit: 0.6, collide: true });
    box(0.3, 0.42, 0.3, -47.0, 0.21, 1.05, M.dark, { unit: 0.5, collide: true });

    /* ---- 210 / 25403 班牌：贴在当前南侧位置的前门正上方，与室内 25403 配置一致 ---- */
    box(0.82, 0.42, 0.04, -8.5, 2.86, CZ2 - 0.10, M.dark, { uv: false, cast: false });
    const classPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.34),
      new THREE.MeshBasicMaterial({ map: TEX.plate('25403', '计算机网络技术') }));
    classPlate.rotation.y = Math.PI;
    classPlate.position.set(-8.5, 2.86, CZ2 - 0.13); add(classPlate);

    /* ---- 剧情触发 ---- */
    CUR.triggers.push({ x: -9.4, z: 0.1, r: 2.0, once: true, fn: () => G.corridorEvent2F() });
    CUR.triggers.push({ x: 11.2, z: 0.4, r: 2.4, once: true, fn: () => G.stairEvent2F() });

    CUR.spawn = { x: -(HX - 0.5) - 9.2, z: -HZ, yaw: Math.PI / 2, pitch: -0.03 };
  }

  /* =======================================================
     3F —— 和 2F 同一套布局：东侧厕所、24401/24402、走廊尽头 316 / 314
     ======================================================= */

  /* ---- 316 工位：双显示器 + 主机 + 机械键盘 + 电竞椅 ---- */
  function officeChair(x, z, ry, mat) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), mat || M.blueLight);
    seat.position.y = 0.46; seat.castShadow = true; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.07), mat || M.blueLight);
    back.position.set(0, 0.74, 0.22); back.castShadow = true; g.add(back);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.05), M.metalLight);
    sb.position.set(0, 0.62, 0.22); g.add(sb);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.4, 8), M.metalLight);
    stem.position.y = 0.24; g.add(stem);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.05), M.dark);
      leg.position.set(Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13);
      leg.rotation.y = -a; g.add(leg);
    }
    return g;
  }

  function workstation(x, z, ry, opts) {
    opts = opts || {};
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; add(g);
    const metalSt = stdM(0x454b54, 0.38, 0.65);
    for (let mi = 0; mi < 2; mi++) {
      const dx = mi === 0 ? -0.275 : 0.275;
      const bez = new THREE.Mesh(new THREE.BoxGeometry(0.525, 0.325, 0.032), M.black);
      bez.position.set(dx, 1.035, -0.10); bez.castShadow = true; g.add(bez);
      const sm = opts.screenMats ? opts.screenMats[mi] : (dx < 0 ? M.deskA : M.deskB);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.492, 0.292), sm);
      sc.position.set(dx, 1.035, -0.082); g.add(sc);
      gbox(g, 0.50, 0.009, 0.034, dx, 0.878, -0.10, M.metalLight);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0x6cf2a0 }));
      pl.position.set(dx + 0.22, 0.878, -0.081); g.add(pl);
      const wArm = gbox(g, 0.034, 0.098, 0.032, dx, 0.824, -0.122, metalSt);
      wArm.rotation.set(0, 0, 0);
      const wFoot = gbox(g, 0.19, 0.016, 0.155, dx, 0.768, -0.115, metalSt);
      wFoot.rotation.set(0, 0, 0);
    }
    const kbStyle = opts.kbStyle || 'cream';
    gbox(g, 0.40, 0.025, 0.145, 0, 0.773, 0.11, stdM(kbStyle === 'pink' ? 0xf3e0e6 : 0xe6e2d8, 0.6));
    gplane(g, 0.386, 0.132, 0, 0.786, 0.11, keycapMat(kbStyle), -Math.PI / 2);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.34), deskPadMat(opts.padStyle || 'dark'));
    pad.rotation.x = -Math.PI / 2; pad.position.set(0.02, 0.7615, 0.36); pad.receiveShadow = true; g.add(pad);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 8), kbStyle === 'pink' ? M.white : M.dark);
    mouse.scale.set(1, 0.48, 1.35); mouse.position.set(0.23, 0.778, 0.35); g.add(mouse);
    const tower = gbox(g, 0.2, 0.44, 0.42, -0.44, 0.225, 0.0, stdM(0x171a1f, 0.5, 0.25));
    tower.castShadow = true;
    const led = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.36), new THREE.MeshBasicMaterial({ color: 0x2f8cff }));
    led.position.set(-0.338, 0.24, -0.12); led.rotation.y = -Math.PI / 2; g.add(led);
    const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.006, 8, 22), new THREE.MeshBasicMaterial({ color: 0x3fc2ff }));
    fanRing.rotation.y = -Math.PI / 2; fanRing.position.set(-0.338, 0.27, 0.06); g.add(fanRing);
    if (!opts.noChair) {
      const ch = officeChair(0, 0.76, 0, M.chairOffice);
      g.add(ch);
    }
    if (!opts.bare) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.11, 12),
        stdM(0x4f7a6a, 0.6));
      cup.position.set(0.44, 0.815, 0.02); cup.castShadow = true; g.add(cup);
      gcyl(g, 0.035, 0.035, 0.004, 0.44, 0.868, 0.02, stdM(0x3a2618, 0.4), 12);
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.14), M.paperOld);
      book.position.set(-0.46, 0.776, 0.16); book.rotation.y = 0.25; g.add(book);
    }
    return g;
  }

  /* ---- 服务器机柜 ---- */
  function serverRack(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.96, 0.62), M.dark);
    body.position.y = 0.98; body.castShadow = true; g.add(body);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 1.7), M.glass);
    glass.position.set(0, 1.0, 0.315); g.add(glass);
    for (let i = 0; i < 12; i++) {
      const u = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.03), M.black);
      u.position.set(0, 0.34 + i * 0.12, 0.30); g.add(u);
      for (let k = 0; k < 3; k++) {
        const led = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.012),
          new THREE.MeshBasicMaterial({ color: (i + k) % 4 === 0 ? 0x53e08a : ((i + k) % 7 === 0 ? 0xe0a24a : 0x2a3a34) }));
        led.position.set(-0.17 + k * 0.05, 0.34 + i * 0.12, 0.318); g.add(led);
      }
    }
    // 顶部走线
    for (let i = 0; i < 5; i++) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 5), M.black);
      wire.position.set(-0.2 + i * 0.1, 2.0, 0.28);
      wire.rotation.x = 0.35; g.add(wire);
    }
    return g;
  }

  /* ---- 圆桌（红/白桌布）+ 红金宴会椅 ---- */
  function roundTable(x, z, clothMat, r) {
    const R = r || 0.72;
    const g = new THREE.Group(); g.position.set(x, 0, z); add(g);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.05, 22), clothMat);
    top.position.y = 0.75; top.castShadow = true; g.add(top);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.02, R + 0.06, 0.36, 22), clothMat);
    skirt.position.y = 0.55; g.add(skirt);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 8), M.woodDark);
    stem.position.y = 0.18; g.add(stem);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.06), M.woodDark);
      leg.position.set(Math.cos(a) * 0.24, 0.03, Math.sin(a) * 0.24);
      leg.rotation.y = -a; g.add(leg);
    }
    return g;
  }

  function banquetChair(x, z, ry, mat) {
    const cm = mat || M.chairRed;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.42), cm);
    seat.position.y = 0.45; seat.castShadow = true; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.06), cm);
    back.position.set(0, 0.72, 0.19); back.rotation.x = -0.08; g.add(back);
    // 金色靠背框
    for (const sx of [-0.19, 0.19]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 6), M.gold);
      p.position.set(sx, 0.71, 0.2); g.add(p);
    }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6), M.gold);
    top.rotation.z = Math.PI / 2; top.position.set(0, 0.96, 0.2); g.add(top);
    for (const sx of [-0.18, 0.18]) for (const sz of [-0.17, 0.17]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.45, 6), M.gold);
      leg.position.set(sx, 0.225, sz); g.add(leg);
    }
    return g;
  }

  /* ---- 天花板上的纸花串 ---- */
  function garland(x1, z1, x2, z2, y, sag) {
    const n = 26;
    const geos = [
      new THREE.SphereGeometry(0.034, 6, 5),
      new THREE.SphereGeometry(0.026, 6, 5)
    ];
    const mats = [M.creamCloth, M.pinkCloth, new THREE.MeshStandardMaterial({ color: 0xd9cba6, roughness: 0.95 })];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      const yy = y - Math.sin(Math.PI * t) * sag;
      for (let k = 0; k < 2; k++) {
        const m = new THREE.Mesh(geos[(i + k) % 2], mats[(i + k) % 3]);
        m.position.set(x + (k - 0.5) * 0.05, yy + (k ? 0.035 : -0.02), z + (k - 0.5) * 0.045);
        add(m);
      }
    }
  }


  /* ---- 白色折叠圆桌 / 长条桌（314） ---- */
  function foldingRound(x, z, r) {
    const R = r || 0.78;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.045, 26), M.white);
    top.position.set(x, 0.745, z); top.castShadow = true; add(top);
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.055, 26), M.dark);
    edge.position.set(x, 0.715, z); add(edge);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.78;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.045), M.black);
      leg.position.set(x + Math.cos(a) * R * 0.58, 0.36, z + Math.sin(a) * R * 0.58);
      leg.rotation.z = -Math.cos(a) * 0.2; leg.rotation.x = Math.sin(a) * 0.2;
      add(leg);
    }
    CUR.colliders.push({ minX: x - R * 0.72, maxX: x + R * 0.72, minZ: z - R * 0.72, maxZ: z + R * 0.72 });
  }

  function foldingLong(x, z, len, dep) {
    box(len, 0.045, dep, x, 0.745, z, M.white, { unit: 0.8, collide: true });
    box(len + 0.02, 0.03, dep + 0.02, x, 0.715, z, M.dark, { uv: false, cast: false });
    for (const sx of [-len / 2 + 0.14, len / 2 - 0.14]) for (const sz of [-dep / 2 + 0.1, dep / 2 - 0.1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.045), M.black);
      leg.position.set(x + sx, 0.36, z + sz); add(leg);
    }
  }


  /* ================= NPC：卢缪博（枕头人） / 老张 ================= */
  function npcLu(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; add(g);
    for (const sx of [-0.11, 0.11]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.82, 0.17), M.pants);
      leg.position.set(sx, 0.41, 0); g.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.26), M.black);
      shoe.position.set(sx, 0.04, 0.05); g.add(shoe);
    }
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.6, 0.28), M.sweaterBeige);
    torso.position.y = 1.12; torso.castShadow = true; g.add(torso);
    const hem = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.08, 0.29), M.sweaterBeige);
    hem.position.y = 0.84; g.add(hem);
    // 左臂垂下
    const la = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.13), M.sweaterBeige);
    la.position.set(-0.29, 1.1, 0.01); la.rotation.z = 0.08; g.add(la);
    const lh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.1), M.skin);
    lh.position.set(-0.31, 0.83, 0.02); g.add(lh);
    // 右臂抬起来扶着枕头
    const ra = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.13), M.sweaterBeige);
    ra.position.set(0.24, 1.35, 0.05); ra.rotation.z = 0.6; g.add(ra);
    const rh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.11), M.skin);
    rh.position.set(0.17, 1.58, 0.1); g.add(rh);
    // 枕头脑袋
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.24), M.pillow);
    head.position.y = 1.64; head.castShadow = true; g.add(head);
    // 眼镜
    for (const sx of [-0.1, 0.1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.012),
        new THREE.MeshStandardMaterial({ color: 0x1c242b, roughness: 0.25, metalness: 0.25 }));
      lens.position.set(sx, 1.66, 0.127); g.add(lens);
      for (const yy of [-0.052, 0.052]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.012), M.hair);
        bar.position.set(sx, 1.66 + yy, 0.134); g.add(bar);
      }
      for (const xx of [-0.075, 0.075]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.105, 0.012), M.hair);
        bar.position.set(sx + xx, 1.66, 0.134); g.add(bar);
      }
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.16), M.hair);
      temple.position.set(sx + (sx > 0 ? 0.075 : -0.075), 1.68, 0.06); g.add(temple);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), M.hair);
    bridge.position.set(0, 1.68, 0.134); g.add(bridge);
    // 碰撞盒由巡逻逻辑动态维护（卢缪博会走动）
    return g;
  }

  function npcZhang(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; add(g);
    for (const sx of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.84, 0.19), M.pants);
      leg.position.set(sx, 0.42, 0); g.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.28), M.black);
      shoe.position.set(sx, 0.045, 0.05); g.add(shoe);
    }
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.64, 0.31), M.sweaterGray);
    torso.position.y = 1.14; torso.castShadow = true; g.add(torso);
    // 左臂自然下垂
    const la = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.14), M.sweaterGray);
    la.position.set(-0.32, 1.12, 0.01); g.add(la);
    const lh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), M.skin);
    lh.position.set(-0.32, 0.84, 0.02); g.add(lh);
    // 右臂端着杯子
    const ua = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.14), M.sweaterGray);
    ua.position.set(0.3, 1.26, 0.08); ua.rotation.z = 0.45; g.add(ua);
    const fa = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.13), M.sweaterGray);
    fa.position.set(0.24, 1.1, 0.24); fa.rotation.x = -1.1; g.add(fa);
    const rh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.11), M.skin);
    rh.position.set(0.22, 1.12, 0.36); g.add(rh);
    // 白瓷杯
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.1, 12), M.white);
    mug.position.set(0.22, 1.19, 0.38); g.add(mug);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.044, 12),
      new THREE.MeshBasicMaterial({ color: 0x2a1a12 }));
    coffee.rotation.x = -Math.PI / 2; coffee.position.set(0.22, 1.243, 0.38); g.add(coffee);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 6, 10), M.white);
    handle.position.set(0.28, 1.19, 0.38); g.add(handle);
    // 头：照片脸
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.31, 0.23), M.hair);
    head.position.y = 1.66; head.castShadow = true; g.add(head);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.255, 0.3), M.face);
    face.position.set(0, 1.66, 0.118); g.add(face);
    // 背面：用户提供的老张背影照片抠图
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.68), M.faceBack);
    back.position.set(0, 0.86, -0.18);
    back.rotation.y = Math.PI;
    g.add(back);
    // 碰撞盒由巡逻逻辑动态维护（老张会走动）
    return g;
  }

  /* ---- 张赫伦：二维火柴人，脸上写着名字 ---- */
  function npcHelen(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const body = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.72),
      new THREE.MeshStandardMaterial({
        map: TEX.stickman, transparent: true, alphaTest: 0.05,
        side: THREE.DoubleSide, roughness: 0.9
      }));
    body.position.y = 0.87;
    g.add(body);
    // 碰撞盒由巡逻逻辑动态维护（张赫伦会走动）
    return g;
  }

  /* ---- 坐姿通用：大腿前伸 + 躯干 + 手臂前伸（打字/握鼠标） ---- */
  function sitBase(g, torsoMat, legMat) {
    for (const sx of [-0.11, 0.11]) {
      const th = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.44), legMat);
      th.position.set(sx, 0.52, 0.16); g.add(th);
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), legMat);
      sh.position.set(sx, 0.24, 0.36); g.add(sh);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.26), M.black);
      shoe.position.set(sx, 0.045, 0.42); g.add(shoe);
    }
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.58, 0.3), torsoMat);
    torso.position.y = 0.86; torso.castShadow = true; g.add(torso);
    for (const sx of [-0.29, 0.29]) {
      const ua = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.13), torsoMat);
      ua.position.set(sx, 1.0, 0.06); g.add(ua);
      const fa = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.34), torsoMat);
      fa.position.set(sx * 0.8, 0.82, 0.28); g.add(fa);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.11), M.skin);
      hd.position.set(sx * 0.75, 0.8, 0.46); g.add(hd);
    }
  }

  /* ---- 卢缪博（坐姿）：枕头脑袋，在自己工位打游戏 ---- */
  function npcLuSit(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    sitBase(g, M.sweaterBeige, M.pants);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.24), M.pillow);
    head.position.y = 1.36; head.castShadow = true; g.add(head);
    for (const sx of [-0.1, 0.1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.012),
        new THREE.MeshStandardMaterial({ color: 0x1c242b, roughness: 0.25, metalness: 0.25 }));
      lens.position.set(sx, 1.38, 0.127); g.add(lens);
      for (const yy of [-0.052, 0.052]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.012), M.hair);
        bar.position.set(sx, 1.38 + yy, 0.134); g.add(bar);
      }
    }
    CUR.colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.25, maxZ: z + 0.3 });
    return g;
  }

  /* ---- 老张（坐姿）：灰毛衣，三屏前干活 ---- */
  function npcZhangSit(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    sitBase(g, M.sweaterGray, M.pants);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.31, 0.23), M.hair);
    head.position.y = 1.36; head.castShadow = true; g.add(head);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.255, 0.3), M.face);
    face.position.set(0, 1.36, 0.118); g.add(face);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.15), M.faceBack);
    back.position.set(0, 0.82, -0.2); back.rotation.y = Math.PI; g.add(back);
    CUR.colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.25 });
    return g;
  }

  /* ---- 虞佳慧学姐（坐姿）：超天酱感异头偶像 —— 电视形圆角头壳 + 发光面屏 + 白色多层羽翼 + 粉双马尾 + 光环蝴蝶结 ---- */
  function npcYu(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; add(g);
    const skinM = stdM(0xffe4d4, 0.62);
    const whiteM = stdM(0xf8f4ff, 0.42, 0.04);
    const pinkM = stdM(0xff6ec0, 0.48);
    const pinkLightM = stdM(0xffb7df, 0.55);
    const blueM = stdM(0x6ec8f2, 0.45);
    const navyM = stdM(0x2d3a7e, 0.62);
    const navyAlt = stdM(0x3b4da0, 0.65);
    const hairM = stdM(0xff9fd6, 0.52);
    const sockM = stdM(0xfcf9ff, 0.72);
    const shoeM = stdM(0x2a2340, 0.35, 0.2);
    const wingM = stdM(0xfdfbff, 0.34, 0.06);

    // 双腿：白长筒袜（粉蓝袜口条纹）+ 圆头玛丽珍鞋
    for (const sx of [-0.105, 0.105]) {
      gbox(g, 0.11, 0.11, 0.28, sx, 0.51, 0.18, skinM);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.053, 12, 10), sockM);
      knee.position.set(sx, 0.44, 0.34); knee.castShadow = true; g.add(knee);
      gcyl(g, 0.048, 0.033, 0.37, sx, 0.245, 0.365, sockM, 14, 0.06, 0, 0);
      gcyl(g, 0.049, 0.049, 0.016, sx, 0.405, 0.35, pinkM, 14);
      gcyl(g, 0.0495, 0.0495, 0.010, sx, 0.388, 0.353, blueM, 14);
      const shoeTop = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), shoeM);
      shoeTop.scale.set(1.05, 0.72, 1.85); shoeTop.position.set(sx, 0.058, 0.41); shoeTop.castShadow = true; g.add(shoeTop);
      gbox(g, 0.125, 0.024, 0.245, sx, 0.016, 0.41, stdM(0x171320, 0.6));
      gbox(g, 0.11, 0.014, 0.022, sx, 0.082, 0.40, pinkM);
    }

    // 多层百褶制服短裙：16 片外摆深蓝百褶 + 粉边裙脚 + 内层浅粉荷叶衬裙
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const pg = new THREE.Group();
      pg.position.set(0.215 * Math.sin(a), 0.575, 0.09 + 0.175 * Math.cos(a));
      pg.rotation.y = a; g.add(pg);
      const tg = new THREE.Group(); tg.rotation.x = -0.28; pg.add(tg);
      gbox(tg, 0.10, 0.205, 0.011, 0, 0, 0, i % 2 ? navyM : navyAlt);
      gbox(tg, 0.10, 0.018, 0.013, 0, -0.092, 0, pinkLightM);
      const ipg = new THREE.Group();
      ipg.position.set(0.195 * Math.sin(a + 0.19), 0.555, 0.09 + 0.16 * Math.cos(a + 0.19));
      ipg.rotation.y = a + 0.19; g.add(ipg);
      const itg = new THREE.Group(); itg.rotation.x = -0.24; ipg.add(itg);
      gbox(itg, 0.095, 0.19, 0.009, 0, -0.012, 0, pinkLightM);
    }
    const belt = gcyl(g, 0.155, 0.165, 0.045, 0, 0.675, 0.05, pinkM, 24);
    belt.scale.set(1.2, 1, 0.86);

    // 收腰制服身（白身蓝领 + 粉色领结宝石 + 腰部收束）
    const waist = gcyl(g, 0.14, 0.122, 0.19, 0, 0.765, 0.05, whiteM, 22);
    waist.scale.set(1.2, 1, 0.85);
    const bust = gcyl(g, 0.168, 0.136, 0.25, 0, 0.965, 0.04, whiteM, 22);
    bust.scale.set(1.2, 1, 0.85);
    gbox(g, 0.27, 0.16, 0.02, 0, 1.045, -0.075, navyM, -0.18, 0, 0);
    for (const s of [-1, 1]) {
      gbox(g, 0.095, 0.19, 0.02, s * 0.072, 1.04, 0.138, navyM, 0.08, s * 0.22, -s * 0.42);
      gbox(g, 0.09, 0.012, 0.024, s * 0.09, 1.01, 0.145, blueM, 0.08, s * 0.22, -s * 0.42);
    }
    // 胸前粉色大蝴蝶结
    const bow3d = function (parent, bx, by, bz, s, matA, matB) {
      const bg = new THREE.Group(); bg.position.set(bx, by, bz); bg.scale.setScalar(s); parent.add(bg);
      for (const sd of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), matA);
        loop.scale.set(1.15, 0.78, 0.45); loop.position.set(sd * 0.062, 0.012, 0); loop.rotation.z = sd * 0.32; loop.castShadow = true; bg.add(loop);
        const inn = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), matB);
        inn.scale.set(1.1, 0.7, 0.4); inn.position.set(sd * 0.06, 0.012, 0.018); inn.rotation.z = sd * 0.32; bg.add(inn);
        gbox(bg, 0.036, 0.12, 0.01, sd * 0.032, -0.065, -0.005, matA, 0, 0, -sd * 0.28);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), matA);
      knot.position.z = 0.01; bg.add(knot);
      return bg;
    };
    bow3d(g, 0, 1.01, 0.155, 1.0, pinkM, pinkLightM);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), blueM);
    gem.position.set(0, 1.01, 0.184); g.add(gem);

    // 颈部 + 粉色项圈 + 白领口圈
    gcyl(g, 0.042, 0.046, 0.09, 0, 1.15, 0.03, skinM, 14);
    gcyl(g, 0.046, 0.046, 0.014, 0, 1.165, 0.03, pinkM, 16);

    // 手臂：泡泡袖 + 白袖管 + 粉色袖口 + 手
    for (const s of [-1, 1]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), whiteM);
      puff.scale.set(1, 0.88, 1); puff.position.set(s * 0.215, 1.065, 0.05); puff.castShadow = true; g.add(puff);
      limbSeg(g, s * 0.225, 1.04, 0.055, s * 0.26, 0.845, 0.185, 0.043, 0.035, whiteM);
      limbSeg(g, s * 0.258, 0.865, 0.172, s * 0.264, 0.83, 0.198, 0.041, 0.04, pinkM);
      limbSeg(g, s * 0.262, 0.835, 0.19, s * 0.19, 0.79, 0.435, 0.034, 0.028, whiteM);
      limbSeg(g, s * 0.20, 0.795, 0.40, s * 0.187, 0.787, 0.44, 0.031, 0.03, pinkM);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), skinM);
      hand.scale.set(1, 0.62, 1.3); hand.position.set(s * 0.184, 0.788, 0.468); hand.castShadow = true; g.add(hand);
      const th = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), skinM);
      th.position.set(s * 0.162, 0.793, 0.465); g.add(th);
    }

    // 异头主体：圆角电视机形白瓷头壳
    const hg = new THREE.Group(); hg.position.set(0, 1.35, 0.03); g.add(hg);
    gcyl(g, 0.062, 0.055, 0.05, 0, 1.195, 0.03, whiteM, 16);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfaf5fa, roughness: 0.24, metalness: 0.06 });
    const headGeo = roundedBoxGeo(0.36, 0.28, 0.26, 0.085, 0.022);
    headGeo.computeBoundingBox();
    const fz = headGeo.boundingBox.max.z;
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.castShadow = true; headMesh.receiveShadow = true; hg.add(headMesh);
    // 两侧小巧蓝粉耳饰扣（扁圆蓝扣 + 粉色小心点，不做大圆盘）
    for (const s of [-1, 1]) {
      gcyl(hg, 0.04, 0.04, 0.024, s * 0.176, -0.01, -0.01, blueM, 18, 0, 0, Math.PI / 2);
      gcyl(hg, 0.018, 0.018, 0.006, s * 0.19, -0.01, -0.01, pinkM, 14, 0, 0, Math.PI / 2);
    }

    // 正面发光小屏幕面屏（深紫星空屏 + 青色星眸 + 粉色微笑 + 腮红 + 像素小翅膀）
    const faceTex = cachedTex('yuFaceScreen', 512, 360, function (c, W, H) {
      const gr = c.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, '#241b42'); gr.addColorStop(0.5, '#382960'); gr.addColorStop(1, '#4b3478');
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,0.035)';
      for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 2);
      c.shadowColor = '#5ef2ff'; c.shadowBlur = 22; c.fillStyle = '#9cf8ff';
      for (const ex of [156, 356]) {
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 4, r = i % 2 === 0 ? 48 : 19;
          const px = ex + Math.cos(a) * r, py = 158 + Math.sin(a) * r * 1.15;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath(); c.fill();
      }
      c.shadowColor = '#ff7ad9'; c.shadowBlur = 16; c.strokeStyle = '#ff9ee6'; c.lineWidth = 10; c.lineCap = 'round';
      c.beginPath(); c.arc(256, 222, 30, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      c.fillStyle = 'rgba(255,130,205,0.75)';
      for (const bx of [96, 370]) { c.fillRect(bx, 208, 40, 9); c.fillRect(bx + 6, 222, 28, 7); }
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(126,242,255,0.65)'; c.lineWidth = 5;
      c.strokeRect(14, 14, W - 28, H - 28);
      c.fillStyle = '#ff8fd8';
      for (let i = 0; i < 5; i++) c.fillRect(210 + i * 20, H - 42, 12, 8 + ((i * 7) % 12));
    });
    const faceScr = new THREE.Mesh(new THREE.PlaneGeometry(0.292, 0.205), new THREE.MeshBasicMaterial({ map: faceTex }));
    faceScr.position.set(0, -0.004, fz + 0.003); hg.add(faceScr);
    // 屏幕外框霓虹灯条（粉蓝双色）
    const neonPink = new THREE.MeshBasicMaterial({ color: 0xff8ad8 });
    const neonBlue = new THREE.MeshBasicMaterial({ color: 0x74f0ff });
    gbox(hg, 0.30, 0.007, 0.006, 0, 0.103, fz + 0.002, neonPink);
    gbox(hg, 0.30, 0.007, 0.006, 0, -0.111, fz + 0.002, neonBlue);
    for (const s of [-1, 1]) gbox(hg, 0.007, 0.214, 0.006, s * 0.149, -0.004, fz + 0.002, s < 0 ? neonBlue : neonPink);
    // 小天线
    limbSeg(hg, 0.13, 0.12, -0.05, 0.19, 0.23, -0.07, 0.007, 0.005, M.metalLight, 8);
    const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), neonPink);
    antTip.position.set(0.19, 0.23, -0.07); hg.add(antTip);

    // 粉色后发体积 + 额前刘海（不遮面屏）
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), hairM);
    backHair.scale.set(1.08, 0.88, 0.72); backHair.position.set(0, -0.01, -0.13); backHair.castShadow = true; hg.add(backHair);
    for (let i = -2; i <= 2; i++) {
      const bang = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), i % 2 ? hairM : pinkLightM);
      bang.scale.set(1.05, 0.85, 0.65); bang.position.set(i * 0.048, 0.125 - Math.abs(i) * 0.004, fz - 0.012); hg.add(bang);
    }

    // 超天酱感自然下垂外撇双马尾：平滑贝塞尔弯管逐段收细（绝不闭合成环）+ 发尾细束 + 粉蓝发饰蝴蝶结
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.185, 0.09, -0.08),
        new THREE.Vector3(s * 0.275, 0.035, -0.10),
        new THREE.Vector3(s * 0.31, -0.13, -0.11),
        new THREE.Vector3(s * 0.30, -0.32, -0.08),
        new THREE.Vector3(s * 0.265, -0.50, -0.04)
      ]);
      const segs = 9;
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs, t1 = (i + 1) / segs;
        const a = curve.getPoint(t0), b = curve.getPoint(t1);
        const r1 = 0.047 * (1 - t0 * 0.68), r2 = 0.047 * (1 - t1 * 0.68);
        limbSeg(hg, a.x, a.y, a.z, b.x, b.y, b.z, r1, r2, i % 3 === 0 ? pinkLightM : hairM, 12);
        const joint = new THREE.Mesh(new THREE.SphereGeometry(r1, 10, 8), hairM);
        joint.position.copy(a); joint.castShadow = true; hg.add(joint);
      }
      // 末端尖发尾小锥（沿末端切线方向收尖）
      const endP = curve.getPoint(1), tan = curve.getTangent(1).normalize();
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.065, 10), pinkLightM);
      tip.position.copy(endP).addScaledVector(tan, 0.022);
      tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
      hg.add(tip);
      // 侧前浅色细发束（同样下垂不绕圈）
      const c2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.19, 0.07, -0.035),
        new THREE.Vector3(s * 0.25, -0.10, -0.02),
        new THREE.Vector3(s * 0.245, -0.32, 0.01)
      ]);
      for (let i = 0; i < 5; i++) {
        const a = c2.getPoint(i / 5), b = c2.getPoint((i + 1) / 5);
        limbSeg(hg, a.x, a.y, a.z, b.x, b.y, b.z, 0.018 - i * 0.0025, 0.018 - (i + 1) * 0.0025, pinkLightM, 8);
      }
      // 发根发饰：圆润蓝发团 + 粉蓝小蝴蝶结（非圆环）
      const scr = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), blueM);
      scr.scale.set(1, 0.78, 1); scr.position.set(s * 0.19, 0.095, -0.08); hg.add(scr);
      bow3d(hg, s * 0.215, 0.135, -0.055, 0.8, blueM, pinkLightM);
    }

    // 头顶光环（金粉发光环 + 环绕小星晶）与超大粉色头顶蝴蝶结
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.011, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffdf9e }));
    halo.rotation.x = Math.PI / 2 + 0.14; halo.position.set(0, 0.255, -0.02); hg.add(halo);
    const haloGlow = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.0035, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff9ee0 }));
    haloGlow.rotation.x = Math.PI / 2 + 0.14; haloGlow.position.set(0, 0.255, -0.02); hg.add(haloGlow);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09 + 0.4;
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), neonBlue);
      st.position.set(Math.cos(a) * 0.15, 0.275, -0.02 + Math.sin(a) * 0.15); hg.add(st);
    }
    const topBow = bow3d(hg, -0.09, 0.165, 0.05, 1.75, pinkM, pinkLightM);
    topBow.rotation.set(-0.25, 0.15, 0.22);

    // 头部两侧/上方展开的白色多层羽毛翅膀（每侧 5 根主羽 + 4 根覆羽，渐变排列弧形叠层）
    const featherCache = {};
    function featherGeo(len, wid) {
      const k = len.toFixed(3) + '_' + wid.toFixed(3);
      if (featherCache[k]) return featherCache[k];
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.bezierCurveTo(wid * 0.65, len * 0.22, wid * 0.62, len * 0.72, 0, len);
      s.bezierCurveTo(-wid * 0.62, len * 0.72, -wid * 0.65, len * 0.22, 0, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 8 });
      geo.translate(0, 0, -0.004);
      featherCache[k] = geo;
      return geo;
    }
    for (const s of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(s * 0.155, 0.045, -0.075);
      wg.rotation.y = s * 0.28;
      hg.add(wg);
      const primLen = [0.32, 0.35, 0.34, 0.30, 0.24];
      const primSpread = [1.38, 1.08, 0.80, 0.54, 0.30];
      for (let i = 0; i < 5; i++) {
        const fg = new THREE.Group();
        fg.position.set(s * (i * 0.016), i * 0.018, -i * 0.004);
        fg.rotation.z = -s * primSpread[i]; wg.add(fg);
        const f = new THREE.Mesh(featherGeo(primLen[i], 0.085), wingM);
        f.castShadow = true; f.receiveShadow = true; fg.add(f);
        limbSeg(fg, 0, 0.01, 0.009, 0, primLen[i] * 0.80, 0.009, 0.0025, 0.0012, stdM(0xf3dce8, 0.5), 6);
      }
      const covLen = [0.20, 0.21, 0.19, 0.15];
      const covSpread = [1.25, 0.92, 0.60, 0.30];
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Mesh(featherGeo(covLen[i], 0.078), i % 2 ? whiteM : stdM(0xeaf6ff, 0.35));
        f.position.set(s * (0.015 + i * 0.016), 0.01 + i * 0.016, 0.012 + i * 0.002);
        f.rotation.z = -s * covSpread[i];
        f.castShadow = true; wg.add(f);
      }
      const rootCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), wingM);
      rootCap.scale.set(1.2, 0.85, 0.65); rootCap.position.set(s * 0.03, 0.025, 0.01); wg.add(rootCap);
    }

    CUR.colliders.push({ minX: x - 0.28, maxX: x + 0.28, minZ: z - 0.28, maxZ: z + 0.28 });
    return g;
  }

  function coffeeStation(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; add(g);
    // 木质茶水柜底座（门缝 + 金属拉手 + 深色台面）
    gbox(g, 0.6, 0.72, 0.5, 0, 0.37, 0, woodTableMat());
    gbox(g, 0.56, 0.06, 0.46, 0, 0.03, 0, M.dark);
    gbox(g, 0.26, 0.56, 0.012, -0.14, 0.40, 0.254, stdM(0xc7a377, 0.65));
    gbox(g, 0.26, 0.56, 0.012, 0.14, 0.40, 0.254, stdM(0xc7a377, 0.65));
    gbox(g, 0.014, 0.12, 0.018, -0.04, 0.44, 0.264, M.metalLight);
    gbox(g, 0.014, 0.12, 0.018, 0.04, 0.44, 0.264, M.metalLight);
    gbox(g, 0.64, 0.04, 0.54, 0, 0.76, 0, stdM(0x222428, 0.4, 0.2));
    const TOPY = 0.78;

    // 黑色意式咖啡机（圆润机身 + 顶部豆仓 + 侧透明水箱 + 按钮指示灯 + 喷嘴 + 接水盘格栅）
    const m = new THREE.Group(); m.position.set(0.06, TOPY, -0.03); g.add(m);
    const bodyM = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.26, metalness: 0.45 });
    const chrome = stdM(0xd2d8de, 0.2, 0.9);
    gbox(m, 0.30, 0.045, 0.32, 0, 0.0225, 0.02, bodyM);
    gbox(m, 0.285, 0.32, 0.21, 0, 0.20, -0.06, bodyM);
    const cap = new THREE.Mesh(roundedBoxGeo(0.285, 0.11, 0.21, 0.05, 0.012), bodyM);
    cap.position.set(0, 0.355, -0.06); cap.castShadow = true; m.add(cap);
    // 前部冲煮头外挑罩 + 金属冲煮头 + 手柄 + 双喷嘴
    gbox(m, 0.26, 0.075, 0.13, 0, 0.305, 0.09, bodyM);
    gcyl(m, 0.044, 0.044, 0.034, 0, 0.255, 0.115, chrome, 18);
    limbSeg(m, 0.025, 0.25, 0.12, 0.15, 0.235, 0.205, 0.013, 0.012, M.black, 10);
    for (const sx of [-0.018, 0.018]) gcyl(m, 0.007, 0.005, 0.034, sx, 0.224, 0.122, chrome, 10);
    // 正面控制面板：温度小屏 + 三颗圆钮 + 绿灯
    gbox(m, 0.20, 0.07, 0.012, 0, 0.345, 0.052, stdM(0x0c0e12, 0.2, 0.5));
    const scrT = cachedTex('coffeeScr', 128, 48, function (c) {
      c.fillStyle = '#071820'; c.fillRect(0, 0, 128, 48);
      c.fillStyle = '#5ee8ff'; c.font = 'bold 28px monospace'; c.textAlign = 'center'; c.fillText('92°C', 64, 35);
    });
    gplane(m, 0.072, 0.028, -0.04, 0.345, 0.06, new THREE.MeshBasicMaterial({ map: scrT }));
    for (let i = 0; i < 3; i++) gcyl(m, 0.011, 0.011, 0.012, 0.025 + i * 0.025, 0.345, 0.06, chrome, 12, Math.PI / 2, 0, 0);
    const ledOn = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), new THREE.MeshBasicMaterial({ color: 0x4dff88 }));
    ledOn.position.set(0.075, 0.365, 0.061); m.add(ledOn);
    // 顶部半透明咖啡豆仓（可见咖啡豆 + 黑盖）
    const hopperM = new THREE.MeshStandardMaterial({ color: 0x9aa8b4, transparent: true, opacity: 0.38, roughness: 0.12 });
    gcyl(m, 0.068, 0.06, 0.095, -0.05, 0.455, -0.06, hopperM, 20);
    for (let i = 0; i < 12; i++) {
      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), stdM(0x3a2314, 0.7));
      bean.position.set(-0.05 + Math.cos(i * 2.4) * 0.028, 0.425 + (i % 3) * 0.012, -0.06 + Math.sin(i * 2.4) * 0.028);
      m.add(bean);
    }
    gcyl(m, 0.072, 0.072, 0.014, -0.05, 0.507, -0.06, bodyM, 20);
    // 右侧外挂透明水箱（蓝色水位）
    const tankM = new THREE.MeshStandardMaterial({ color: 0xbfe4f5, transparent: true, opacity: 0.36, roughness: 0.1 });
    gbox(m, 0.075, 0.23, 0.15, 0.182, 0.17, -0.06, tankM);
    gbox(m, 0.062, 0.15, 0.135, 0.182, 0.135, -0.06, new THREE.MeshStandardMaterial({ color: 0x5fb8e8, transparent: true, opacity: 0.45, roughness: 0.1 }));
    gbox(m, 0.08, 0.016, 0.155, 0.182, 0.29, -0.06, bodyM);
    // 蒸汽棒
    limbSeg(m, 0.11, 0.28, 0.11, 0.145, 0.14, 0.16, 0.006, 0.0045, chrome, 8);
    limbSeg(m, 0.122, 0.24, 0.125, 0.132, 0.20, 0.14, 0.009, 0.009, M.black, 8);
    // 接水盘 + 金属格栅 + 白瓷咖啡杯
    gbox(m, 0.24, 0.02, 0.15, 0, 0.05, 0.10, chrome);
    for (let i = 0; i < 8; i++) gbox(m, 0.005, 0.004, 0.13, -0.084 + i * 0.024, 0.061, 0.10, M.dark);
    gcyl(m, 0.042, 0.036, 0.085, 0, 0.103, 0.105, M.porcelain, 16);
    gcyl(m, 0.036, 0.036, 0.004, 0, 0.143, 0.105, stdM(0x3b2214, 0.3), 12);
    const mh2 = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 6, 12), M.porcelain);
    mh2.position.set(0.043, 0.103, 0.105); m.add(mh2);
    // 柜面右侧一摞纸杯
    for (let i = 0; i < 3; i++) gcyl(g, 0.033, 0.026, 0.075, 0.26, TOPY + 0.038 + i * 0.024, 0.19, M.cream, 12);

    CUR.colliders.push({ minX: x - 0.34, maxX: x + 0.34, minZ: z - 0.3, maxZ: z + 0.3 });
    return g;
  }

  function chopStation(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); add(g);
    const holder = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.24), M.glass);
    holder.position.set(0, 0.11, 0); g.add(holder);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.26), M.metalLight);
    frame.position.set(0, 0.225, 0); g.add(frame);
    for (let i = 0; i < 16; i++) {
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.3, 0.011), M.paperOld);
      stick.position.set(-0.12 + (i % 6) * 0.045, 0.16, -0.06 + Math.floor(i / 6) * 0.06);
      stick.rotation.z = (Math.random() - 0.5) * 0.12;
      stick.rotation.x = (Math.random() - 0.5) * 0.1;
      g.add(stick);
    }
    // 旁边一摞带纸套的
    for (let i = 0; i < 6; i++) {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.055), M.paperOld);
      pack.position.set(0.02, 0.008 + i * 0.016, 0.16);
      pack.rotation.y = (i % 2) * 0.05;
      g.add(pack);
    }
    CUR.colliders.push({ minX: x - 0.2, maxX: x + 0.2, minZ: z - 0.14, maxZ: z + 0.14 });
    return g;
  }

  /* ---- 走廊侧窗（南墙用，玻璃朝南） ---- */
  function windowSouth(cx, cz, w, h) {
    const sill = 0.95, y0 = sill + h / 2;
    CUR.colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - 0.12, maxZ: cz + 0.12 });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
      color: 0x1d2830, side: THREE.DoubleSide
    }));
    glass.position.set(cx, y0, cz + 0.13); add(glass);
    box(w + 0.1, 0.08, 0.12, cx, y0 + h / 2, cz + 0.1, M.frameWhite);
    box(w + 0.1, 0.08, 0.12, cx, y0 - h / 2, cz + 0.1, M.frameWhite);
    box(0.08, h, 0.12, cx - w / 2, y0, cz + 0.1, M.frameWhite);
    box(0.08, h, 0.12, cx + w / 2, y0, cz + 0.1, M.frameWhite);
    box(0.05, h, 0.1, cx, y0, cz + 0.1, M.frameWhite);
    box(w + 0.2, 0.06, 0.24, cx, sill - 0.03, cz + 0.16, M.white, { unit: 0.6 });
  }
  function winFill(x1, x2, cz, south) {
    const cx = (x1 + x2) / 2, w = x2 - x1;
    box(w, 0.95, T, cx, 0.475, cz, M.wall, { unit: 2.0 });
    if (south) windowSouth(cx, cz, w, 1.55); else windowUnit(cx, cz, w, 1.55, 999, 'z', 'glass');
  }

  /* ======================================================= */
  function build3F() {
    CUR = newFloor(3);

    const NCLS3 = [
      { x1: -22.0, x2: -11.0, nm: '24402', t1: '逐光而行', t2: '不负韶华', major: '西点专业' },
      { x1: -33.2, x2: -22.2, nm: '24401', t1: '匠心筑梦', t2: '青春有为', major: '中餐专业' }
    ];
    const clsOpen = (list) => {
      const out = [];
      list.forEach(r => {
        out.push({ x1: r.x2 - 1.4, x2: r.x2 - 0.4 });
        out.push({ x1: r.x1 + 0.2, x2: r.x1 + 1.2 });
        out.push({ x1: r.x1 + 2.4, x2: r.x1 + 4.8 });
        out.push({ x1: r.x1 + 5.1, x2: r.x1 + 7.5 });
      });
      return out;
    };
    const northWin = [{ x1: -9.0, x2: -6.6 }, { x1: -5.9, x2: -3.5 }];
    const southWin = [
      { x1: -8.6, x2: -6.2 }, { x1: -5.5, x2: -3.1 },
      { x1: -19.6, x2: -17.2 }, { x1: -16.5, x2: -14.1 },
      { x1: -30.6, x2: -28.2 }, { x1: -27.5, x2: -25.1 }
    ];

    const north = [
      { x1: 14.4, x2: 15.4 },                   // 316 训练队（过东楼梯再往东一截，走廊南侧）
      { x1: 3.0, x2: 4.0 }, { x1: 6.6, x2: 7.6 },
      { x1: -1.2, x2: -0.2 },
      { x1: -34.8, x2: -33.8 }                  // 教师办公室 4
    ].concat(northWin).concat(clsOpen(NCLS3));

    const south = [
      { x1: 4.3, x2: 5.3 },                     // 教师休息室
      { x1: -0.4, x2: 0.6 },                    // 备用教室 1
      { x1: -10.2, x2: -9.2 },                  // 备用教室 2
      { x1: -21.4, x2: -20.4 },                 // 会议室
      { x1: -33.2, x2: -32.2 },                 // 教师办公室 5
      { x1: -47.4, x2: -46.4 }                  // 314 活动室
    ].concat(southWin);

    /* ============================================================
       3F 整体南北镜像：楼梯保持原位不动，房间内容沿走廊中轴翻到对面。
       走廊本身留在 hallGroup（楼梯口仍在南墙），只把南北门洞对调；
       所有房间/家具/门/交互物构建进 mirror3（scale.z = -1）。
       ============================================================ */
    corridor2({ north: south, south: north });   // 门洞南北对调，楼梯口仍是走廊南墙
    const roomColBase = CUR.colliders.length;     // 走廊碰撞盒不镜像
    const hallGroup = CUR.group;

    // 消火栓箱（东楼梯口再往东，316 那侧的走廊南墙上 —— 照片 p2 的红色箱子）
    // 消火栓箱（收进楼梯间里侧东墙，不挡 316 门）：箱体贴墙朝西，正对楼梯口
    box(0.28, 1.15, 1.05, 13.96, 1.25, 2.4, M.red, { unit: 0.7, collide: true });
    const fh3 = flat('消火栓', 0.62, 0.16, '#8e2118');
    fh3.position.set(13.81, 1.55, 2.4); fh3.rotation.y = -Math.PI / 2; add(fh3);
    const mirror3 = new THREE.Group();
    mirror3.scale.z = -1;
    hallGroup.add(mirror3);
    CUR.group = mirror3;

    /* ---- 厕所：和 2F 完全相同的位置（镜像后搬到走廊南侧） ---- */
    shell(1.8, 8.2, RZ1, RZ2, 's', M.floorBeige);
    wall(5.0, RZ1, 5.0, RZ2);
    ['男厕', '女厕'].forEach(function (nm, i) {
      makeDoor({
        x: i === 0 ? 6.6 : 3.0, z: CZ1, ry: 0, w: 1.0, key: 'wc3' + i,
        label: nm, name: nm, sub: '厕所', swing: 1.5
      });
      if (i === 0) toiletRoom(5.0, 8.2, RZ2, RZ1, nm, 'wc3a');
      else toiletRoom(1.8, 5.0, RZ2, RZ1, nm, 'wc3b');
    });

    /* ---- 走廊窗的下半截墙 + 窗 ---- */
    northWin.forEach(w => winFill(w.x1, w.x2, CZ1, false));
    southWin.forEach(w => winFill(w.x1, w.x2, CZ2, true));

    /* ---- 24402 / 24401：和 2F 的 25402 / 25401 同位置 ---- */
    NCLS3.forEach(function (r) {
      classroom(r.x1, r.x2, {
        nm: r.nm, major: r.major, side: 'n', key: 'c3' + r.nm,
        boardMat: new THREE.MeshStandardMaterial({
          map: TEX.newsFor({ t1: r.t1, t2: r.t2, sig: r.nm }), roughness: 0.9
        })
      });
    });

    /* ---- 教师办公室 3（2F 25403 正上方）/ 4 ---- */
    shell(-10.8, 0.2, RZ1, RZ2, 's', M.floorBeige);
    officeFit(-10.8, 0.2, RZ1, RZ2, 'n', 4);
    // 办公室 4 缩到西楼梯东侧（原 -40.4 起点会压住楼梯井 -42.9~-36.7，造成地板闪烁）
    shell(-36.5, -33.4, RZ1, RZ2, 's', M.floorBeige);
    officeFit(-36.5, -33.4, RZ1, RZ2, 'n', 4);
    [['教师办公室 3', -1.2, CZ1], ['教师办公室 4', -34.8, CZ1]].forEach(function (o, i) {
      const d = makeDoor({ x: o[1], z: o[2], ry: 0, w: 1.0, key: 'o3x' + i, label: o[0], name: '', sub: '', swing: 1.5 });
      CUR.doors['o3x' + i] = d;
      const sg = flat(o[0], 1.5, 0.28, '#3a3f46');
      sg.position.set(o[1] + 0.5, 2.42, o[2] + 0.13); add(sg);
    });

    /* ---- 南侧：教师休息室 / 备用教室 / 会议室 / 办公室 ---- */
    shell(1.8, 6.0, SZ1, SB2, 'n', M.floorBeige);
    // 休息室：两张沙发 + 茶几 + 饮水机 + 电视（东侧让给训练室，缩到 x6.0）
    box(2.2, 0.42, 0.8, 3.6, 0.21, 7.6, M.blueLight, { unit: 0.7, collide: true });
    box(2.2, 0.5, 0.16, 3.6, 0.62, 7.95, M.blueLight, { unit: 0.7 });
    box(1.4, 0.4, 0.45, 2.3, 0.2, 4.6, M.clothWhite, { unit: 0.7, collide: true });
    box(1.2, 0.62, 0.12, 2.3, 0.55, 4.38, M.clothWhite, { unit: 0.7 });
    box(1.0, 0.38, 0.6, 3.6, 0.19, 5.7, M.deskWood, { unit: 0.6, collide: true });
    box(0.3, 1.0, 0.3, 5.4, 0.5, 3.0, M.white, { unit: 0.5, collide: true });
    box(0.72, 0.44, 0.06, 5.4, 1.55, 1.52, M.black, { uv: false });
    const restTV = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.38), M.screen);
    restTV.position.set(5.4, 1.55, 1.56); add(restTV);
    tube(4.6, 2.9, 4.8, { w: 1.5, on: false, flick: 0.3 });
    CUR.doors.c3r = makeDoor({ x: 4.3, z: CZ2, ry: 0, w: 1.0, key: 'c3r', label: '教师休息室', name: '', sub: '', swing: -1.5 });
    const rs = flat('教师休息室', 1.5, 0.28, '#3a3f46');
    rs.position.set(4.8, 2.4, CZ2 - 0.13); rs.rotation.y = Math.PI; add(rs);

    // 备用教室 1 / 2：桌椅整齐但蒙着灰，黑板空着
    [[-9.4, 1.6, 'c3e1'], [-20.6, -9.6, 'c3e2']].forEach(function (r, idx) {
      const x1 = r[0], x2 = r[1];
      const czc = (SZ1 + SB2) / 2;
      shell(x1, x2, SZ1, SB2, 'n', M.floorRoom);
      const bd = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(5.2, x2 - x1 - 2.2), 1.2), M.board);
      bd.rotation.y = -Math.PI / 2;
      bd.position.set(x2 - 0.12, 2.0, czc); add(bd);
      for (let ri = 0; ri < 4; ri++) {
        for (let ci = 0; ci < 4; ci++) {
          const dx0 = x2 - 2.9 - ri * 1.45, dz0 = czc - 2.2 + ci * 1.45;
          desk(dx0, dz0, -Math.PI / 2);
          chair(dx0 - 0.56, dz0, -Math.PI / 2);
        }
      }
      // 讲台
      box(0.7, 1.0, 1.5, x2 - 1.2, 0.5, czc, M.white, { unit: 0.8, collide: true });
      // 后墙黑板报（空白的绿板）
      const nb = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.3), M.board);
      nb.rotation.y = Math.PI / 2;
      nb.position.set(x1 + 0.12, 2.1, czc); add(nb);
      for (const lx of [x2 - 5.4, x2 - 2.8]) tube(lx, 2.9, czc, { w: 1.3, on: false, flick: 0.35 });
      // 门
      const d = makeDoor({
        x: idx === 0 ? -0.4 : -10.2, z: CZ2, ry: 0, w: 1.0,
        key: r[2], label: '备用教室', name: '', sub: '', swing: -1.5
      });
      CUR.doors[r[2]] = d;
      const es = flat('备用教室', 1.2, 0.26, '#3a3f46');
      es.position.set(idx === 0 ? 0.1 : -9.7, 2.4, CZ2 - 0.13);
      es.rotation.y = Math.PI; add(es);
    });

    // 会议室：长桌 + 10 把椅子 + 投影幕
    shell(-31.8, -20.8, SZ1, SB2, 'n', M.floorBeige);
    box(4.6, 0.06, 1.3, -26.3, 0.75, 5.0, M.deskWood, { unit: 0.9, collide: true });
    for (const sx of [-2.1, 2.1]) box(0.12, 0.72, 1.1, -26.3 + sx, 0.36, 5.0, M.woodDark, { uv: false });
    for (let i = 0; i < 5; i++) {
      for (const sd of [-1, 1]) {
        officeChair(-28.2 + i * 0.95, 5.0 + sd * 1.0, sd > 0 ? Math.PI : 0, M.dark);
      }
    }
    const ms = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.35), new THREE.MeshBasicMaterial({ color: 0xe6e4dc }));
    ms.position.set(-26.3, 1.75, SZ1 + 0.15); add(ms);
    for (const yy of [2.46, 1.04]) box(2.5, 0.05, 0.1, -26.3, yy, SZ1 + 0.15, M.metalLight);
    box(0.44, 0.5, 0.4, -21.6, 0.25, 7.9, M.metal, { unit: 0.5, collide: true });
    tube(-26.3, 2.9, 4.2, { w: 2.2, on: false, flick: 0.25 });
    CUR.doors.c3m = makeDoor({ x: -21.4, z: CZ2, ry: 0, w: 1.0, key: 'c3m', label: '会议室', name: '', sub: '', swing: -1.5 });

    // 教师办公室 5
    shell(-36.8, -31.9, SZ1, SB2, 'n', M.floorBeige);
    officeFit(-36.8, -31.9, SZ1, SB2, 's', 4);
    CUR.doors.c3o5 = makeDoor({ x: -33.2, z: CZ2, ry: 0, w: 1.0, key: 'c3o5', label: '教师办公室 5', name: '', sub: '', swing: -1.5 });

    /* =======================================================
       316 训练队 —— 搬到走廊东端北侧（避开西楼梯，消除地板穿模）
       整间房放进独立 Group 平移 +54.6 x，房间内坐标保持不变；
       用 RZ 坐标构建、不参与 mirror3 镜像，因此显示在走廊北侧。
       ======================================================= */
    const DX316 = 62.6;   // 仅用于旧注释参考；实际用下面的旋转落位
    const col316Start = CUR.colliders.length;
    const room316Group = new THREE.Group();
    // 整间旋转 180° 搬到走廊南侧：(x, z) → (-x - 26.4, -z)，房内相对关系不变
    room316Group.rotation.y = Math.PI;
    room316Group.position.x = -26.4;
    hallGroup.add(room316Group);
    CUR.group = room316Group;
    shell(-50.6, -40.6, -8.0, RZ2, 's', M.woodFloor);
    // 长边窗墙（带防盗网）+ 窗帘：316 是长方形，窗在长边上
    const WZ316 = -8.0;
    for (const wx of [-48.9, -46.1, -43.3]) {
      const wg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.35),
        new THREE.MeshBasicMaterial({ map: TEX.mist, color: 0x33444e }));
      wg.position.set(wx, 1.75, WZ316 + 0.145); add(wg);
      box(1.9, 0.07, 0.09, wx, 2.45, WZ316 + 0.17, M.frameWhite);
      box(1.9, 0.07, 0.09, wx, 1.05, WZ316 + 0.17, M.frameWhite);
      box(0.07, 1.4, 0.09, wx - 0.92, 1.75, WZ316 + 0.17, M.frameWhite);
      box(0.07, 1.4, 0.09, wx + 0.92, 1.75, WZ316 + 0.17, M.frameWhite);
      box(0.05, 1.4, 0.09, wx, 1.75, WZ316 + 0.17, M.frameWhite);
      // 防盗网
      for (let i = -4; i <= 4; i++) {
        box(0.025, 1.4, 0.025, wx + i * 0.2, 1.75, WZ316 + 0.22, M.metal, { uv: false, cast: false });
      }
      for (const yy of [1.2, 1.75, 2.3]) box(1.9, 0.025, 0.025, wx, yy, WZ316 + 0.22, M.metal, { uv: false, cast: false });
      // 藕粉/粉棕窗帘（褶皱布面 + 束带 + 窗帘杆）+ 防盗护栏外框立柱
      const curt316 = curtainMat(0xb4807e);
      for (const s of [-1, 1]) {
        const cur = pleatedCurtain(0.50, 1.66, curt316);
        cur.position.set(wx + s * 1.05, 1.74, WZ316 + 0.28); add(cur);
        box(0.48, 0.045, 0.06, wx + s * 1.05, 1.32, WZ316 + 0.29, stdM(0xdcb9b4, 0.85), { uv: false, cast: false });
      }
      box(2.75, 0.03, 0.03, wx, 2.62, WZ316 + 0.28, M.metalLight, { uv: false });
      box(0.03, 1.5, 0.035, wx - 0.98, 1.75, WZ316 + 0.23, M.metal, { uv: false, cast: false });
      box(0.03, 1.5, 0.035, wx + 0.98, 1.75, WZ316 + 0.23, M.metal, { uv: false, cast: false });
    }

    /* 中央工位整体向房间几何中心平移（含桌面/双屏/椅子/NPC/碰撞盒） */
    const TDX = -0.45, TDZ = 0.85;
    const deskG = new THREE.Group();
    deskG.position.set(TDX, 0, TDZ);
    room316Group.add(deskG);
    CUR.group = deskG;
    let deskColStart = CUR.colliders.length;
    function deskColFlush() {
      for (let dci = deskColStart; dci < CUR.colliders.length; dci++) {
        const dc = CUR.colliders[dci];
        dc.minX += TDX; dc.maxX += TDX; dc.minZ += TDZ; dc.maxZ += TDZ;
      }
      deskColStart = CUR.colliders.length;
    }

    /* 中央一整张长方形浅胡桃木长桌（无缝一整块桌面，无桌面挡板，保留桌腿与横梁） */
    box(3.42, 0.06, 1.78, -44.5, 0.73, -5.6, woodTableMat(), { unit: 3.4, collide: true });
    box(3.36, 0.045, 1.72, -44.5, 0.692, -5.6, stdM(0xbe9468, 0.62), { uv: false, cast: false });
    box(3.24, 0.07, 1.52, -44.5, 0.635, -5.6, stdM(0xc69f73, 0.65), { uv: false });
    for (const dx of [-1.63, 1.63]) {
      box(0.09, 0.70, 1.64, -44.5 + dx, 0.35, -5.6, stdM(0xc39c70, 0.66), { uv: false });
      box(0.095, 0.03, 1.68, -44.5 + dx, 0.015, -5.6, M.dark, { uv: false, cast: false });
    }
    box(0.08, 0.68, 1.58, -44.5, 0.34, -5.6, stdM(0xbc9366, 0.68), { uv: false });
    box(3.22, 0.05, 0.06, -44.5, 0.16, -5.6, stdM(0xb38c60, 0.65), { uv: false });
    /* 中央长桌（逆时针）：北排朝门＝我 / 卢缪博 / 空位；南排＝秦老师(空) / 老张 / 张赫伦；西短边＝学姐 */
    qinStation(-45.6, -5.95, Math.PI);                      // 秦老师（窗排，挨着学姐那头）
    zhangStation(-44.2, -5.95, Math.PI);                    // 老张：带鱼屏三屏 + 白色人体工学椅（窗排）
    workstation(-45.9, -5.25, 0, { noChair: true });        // 空位（走廊排远端）
    const myStation = workstation(-44.8, -5.25, 0, { noChair: true, kbStyle: 'pink', padStyle: 'pink', bare: true });   // 我的工位（水产）
    /* 我的 iPad：送纸支线完成后老张还回来，出现在桌上（按 E 触发归还动画，之后按 I 使用） */
    const ipadG = new THREE.Group();
    ipadG.position.set(-44.9, 0.775, -5.4); ipadG.rotation.y = 0.3; ipadG.visible = false; add(ipadG);
    const ipShell = new THREE.Mesh(roundedBoxGeo(0.266, 0.198, 0.009, 0.018, 0.002), stdM(0xc8ced4, 0.32, 0.78));
    ipShell.rotation.x = -Math.PI / 2; ipShell.castShadow = true; ipadG.add(ipShell);
    gbox(ipadG, 0.258, 0.002, 0.19, 0, 0.0048, 0, stdM(0xf4f2ec, 0.4));
    const ipScr = new THREE.Mesh(new THREE.PlaneGeometry(0.232, 0.172),
      new THREE.MeshBasicMaterial({ map: TEX.ipadLock || TEX.ipadWallpaper }));
    ipScr.rotation.x = -Math.PI / 2; ipScr.position.y = 0.0062; ipadG.add(ipScr);
    gcyl(ipadG, 0.007, 0.007, 0.001, -0.121, 0.006, 0, stdM(0xd8d4cc, 0.5), 12);
    // 桌上平时用的另一台薄 iPad（银灰圆角金属背壳 + 白边 + 深色玻璃屏）
    const myPad = new THREE.Group(); myPad.position.set(0.365, 0.76, 0.17); myPad.rotation.y = -0.14; myStation.add(myPad);
    const mpShell = new THREE.Mesh(roundedBoxGeo(0.185, 0.25, 0.008, 0.016, 0.002), stdM(0xc4cbd2, 0.3, 0.82));
    mpShell.rotation.x = -Math.PI / 2; mpShell.castShadow = true; myPad.add(mpShell);
    gbox(myPad, 0.178, 0.002, 0.242, 0, 0.0045, 0, M.white);
    const mpScrT = cachedTex('myPadScreen', 256, 320, function (c, W, H) {
      const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#1e3048'); gr.addColorStop(1, '#14202f');
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(W * 0.6, 0); c.lineTo(0, H * 0.7); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.7)'; c.font = '28px Arial'; c.textAlign = 'center'; c.fillText('22:47', W / 2, 70);
    });
    gplane(myPad, 0.16, 0.212, 0, 0.006, 0, new THREE.MeshBasicMaterial({ map: mpScrT }), -Math.PI / 2);
    gcyl(myPad, 0.0065, 0.0065, 0.001, 0, 0.006, 0.114, stdM(0xd8d4cc, 0.5), 12);
    // 我的书本叠与水杯
    deskBookStack(myStation, -0.62, 0.76, 0.20, 11);
    gcyl(myStation, 0.04, 0.036, 0.12, -0.45, 0.82, 0.30, stdM(0x9ec8de, 0.45), 14);
    gcyl(myStation, 0.041, 0.041, 0.018, -0.45, 0.888, 0.30, M.white, 14);
    gcyl(myStation, 0.005, 0.005, 0.10, -0.44, 0.94, 0.30, stdM(0xe88aa8, 0.5), 8, 0, 0, 0.2);
    const ipadRec = item(ipadG, {
      range: 2.4, hidden: true,
      prompt: function () { return G.state.ipad > 0 ? null : '拿起 iPad'; },
      use: function () {
        if (G.state.ipad > 0 || !G.state.ipadReady) return;
        G.startIPadCutscene();
      }
    });
    rewardIPadG = ipadG; rewardIPadRec = ipadRec;
    const luWs = workstation(-43.6, -5.25, 0, { noChair: true, kbStyle: 'dark', padStyle: 'dark', bare: true, screenMats: [gameLobbyTex(0), gameLobbyTex(1)] }); // 卢缪博
    snackPack(luWs, -0.44, 0.76, 0.26, 0.35, 0xe04838, '薯片');
    snackPack(luWs, -0.46, 0.76, 0.06, -0.2, 0xf2c238, '脆脆');
    drinkBottle(luWs, 0.46, 0.76, 0.20, 0x7a3b1c, 0xd83b2f, 0xe8e4dc);
    const can316T = makeMonsterCan(-44.45, 0.83, -4.83, 0);
    const recCan316T = item(can316T, {
      range: 2.4, prompt: () => '拾取 魔爪',
      use: function () { recCan316T.hidden = true; detach(can316T); G.pickup('monster'); }
    });
    /* 卢缪博座位右手边的餐巾纸（面朝北排显示器时右手侧，送纸支线取纸点） */
    const luTissue = new THREE.Group();
    luTissue.position.set(-43.05, 0.76, -4.94); luTissue.rotation.y = -0.22; add(luTissue);
    const packMat = new THREE.MeshStandardMaterial({ color: 0xbfe0ea, roughness: 0.55 });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.062, 0.105), packMat);
    pack.position.y = 0.031; pack.castShadow = true; luTissue.add(pack);
    const packTop = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.008, 0.045), M.white);
    packTop.position.y = 0.064; luTissue.add(packTop);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.004, 0.012), M.dark);
    slit.position.y = 0.069; luTissue.add(slit);
    for (const s of [-1, 1]) {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xf7f7f3, roughness: 0.95, side: THREE.DoubleSide }));
      sheet.position.set(s * 0.012, 0.09, 0); sheet.rotation.set(-0.15, 0.2, s * 0.35); luTissue.add(sheet);
    }
    plain({
      obj: luTissue, range: 2.2,
      prompt: function () { return G.state.paper > 0 ? null : '拿卢缪博座位右手边的餐巾纸'; },
      use: function () { G.takePaper('pack', luTissue); }
    });
    teacherDesk(-46.75, -5.6, -Math.PI / 2);                // 虞佳慧学姐的西短边专座（原位）
    yuStation(-46.75, -5.6, -Math.PI / 2);
    const helenWs = workstation(-42.75, -5.6, Math.PI / 2, { noChair: true, kbStyle: 'dark', bare: true }); // 张赫伦
    const hCan = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.145, 16), monsterCanMats());
    hCan.position.set(0.43, 0.833, 0.20); hCan.castShadow = true; helenWs.add(hCan);
    snackPack(helenWs, -0.42, 0.76, 0.30, 0.4, 0x3f8ed8, '零食');
    gbox(helenWs, 0.20, 0.032, 0.16, -0.45, 0.776, 0.06, stdM(0xf2efe6, 0.95), 0, -0.15, 0);
    gcyl(helenWs, 0.034, 0.032, 0.095, 0.46, 0.808, -0.02, stdM(0x3d4654, 0.6), 12);
    for (let i = 0; i < 4; i++) gcyl(helenWs, 0.004, 0.004, 0.14, 0.45 + (i % 2) * 0.016, 0.86, -0.03 + i * 0.008, stdM(i % 2 ? 0xf2c14e : 0x22262c, 0.6), 6);

    /* 座位安排（照片 P1/P2）：老张坐白色人体工学椅（工位自带）；
       我有三把椅子（深灰皮小滑轮椅 / 木圆板凳 / 成员椅）；学姐两把成员椅；
       卢缪博只有一把成员椅（他的滑轮椅被老张坐坏了）；其余成员都是黑靠背蓝坐垫成员椅 */
    memberChair(-45.55, -6.68, Math.PI);                    // 秦老师（窗排，挨着学姐）
    graySwivel(-44.8, -4.5, 0, 0x45484d);                   // 我的主位：深灰色皮质小滑轮椅
    woodStool(-45.28, -4.3);                                // 我的木制圆板凳
    memberChair(-44.22, -4.4, -0.3);                        // 我的第三把：成员椅
    memberChair(-43.6, -4.48, 0.1);                         // 卢缪博的唯一一把
    memberChair(-45.9, -4.48, 0);                           // 空位（走廊排远端）
    memberChair(-47.48, -5.6, -Math.PI / 2);                // 学姐的主位（她坐着，西短边）
    memberChair(-47.48, -6.62, -Math.PI / 2 + 0.3);         // 学姐的第二把
    memberChair(-41.98, -5.6, Math.PI / 2);                 // 张赫伦（东短边，与学姐正对）
    deskColFlush();
    CUR.group = room316Group;
    // 卢缪博买的那把滑轮椅——被老张坐坏了，歪在西墙角落
    const brokenChair = graySwivel(-49.4, -2.2, 0.6);
    brokenChair.rotation.z = 1.25; brokenChair.position.y = 0.18;
    plain({
      obj: brokenChair, range: 2.2,
      prompt: function () { return '坏掉的滑轮椅'; },
      use: function () {
        G.say('卢缪博自己买的滑轮椅，气压杆被坐弯了，歪在墙角。<br>据说是老张某天往上一坐，「咔嚓」一声。<br>从那以后卢缪博只有一把椅子，老张的咖啡里偶尔会出现奇怪的泡沫。', 8600);
      }
    });
    CUR.group = deskG;
    deskColStart = CUR.colliders.length;
    // 我可以坐在自己位置上开电脑 / 喝饮料
    plain({
      obj: myStation, range: 2.4,
      prompt: function () {
        if (G.isSitting()) return '站起来（ESC）';
        if (G.state.drink && G.state.drink !== 'coffee') return '坐下来喝一口';
        return '坐下 · 我的工位';
      },
      use: function () {
        if (G.isSitting()) { G.toggleSit(); return; }
        if (G.state.drink && G.state.drink !== 'coffee') { G.drinkSelf(); return; }
        myStation.updateWorldMatrix(true, false);
        const pSeat = myStation.localToWorld(new THREE.Vector3(0, 0, 0.86));
        const pScr = myStation.localToWorld(new THREE.Vector3(0, 0, -0.10));
        const dx = pScr.x - pSeat.x, dz = pScr.z - pSeat.z;
        const yaw = Math.atan2(-dx, -dz);
        G.toggleSit(pSeat.x, pSeat.z, yaw, '你在工位前坐下了。按 ESC 离开座位，或点屏幕交互。');
      }
    });

    deskColFlush();
    CUR.group = room316Group;
    /* 照片 P2：机柜旁还有第二台机柜 + 白色饮水机 */
    serverRack(-46.85, -9.55, 0);
    // 原边柜旁纯白立式大方柱饮水机已移除（保留另一台完整饮水机与咖啡机饮水点），消除靠墙白长板

    /* 服务器机柜×2（西端窗下，照片 P2） */
    serverRack(-50.0, -7.3, 0);
    serverRack(-49.1, -7.3, 0);
    // 机柜顶上那块硬盘（线索）
    const hdd = box(0.16, 0.05, 0.1, -50.0, 2.02, -7.2, M.dark, { uv: false });
    item(hdd, {
      prompt: () => '拿起硬盘', range: 2.6,
      use: () => {
        detach(hdd);
        G.clue();
        G.say('机柜顶上放着一块硬盘，螺丝是新的。<br>标签上写着 <em>210 / 23:40 — 23:52</em>：正好是晚自习结束那段时间。<br>硬盘是凉的，像刚从别的地方拿过来。', 7600);
        G.addHint('hdd', '硬盘标签：<b>210 / 23:40 — 23:52</b>');
      }
    });

    /* 照片 P1：教室式前墙——绿黑板 + 大屏 + 国旗（东墙，进门左手） */
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.35), M.board);
    bb.rotation.y = -Math.PI / 2; bb.position.set(-40.68, 2.0, -6.2); add(bb);
    box(0.05, 0.06, 5.3, -40.72, 2.71, -6.2, M.metalLight, { uv: false, cast: false });
    box(0.05, 0.06, 5.3, -40.72, 1.29, -6.2, M.metalLight, { uv: false, cast: false });
    box(0.06, 1.2, 2.1, -40.72, 1.95, -3.6, M.black, { uv: false, cast: false });
    const tvScrT = cachedTex('tvDeepBlack', 512, 288, function (c, W, H) {
      const gr = c.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, '#0b1016'); gr.addColorStop(0.6, '#090e14'); gr.addColorStop(1, '#070b10');
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(46,64,84,0.11)';
      c.beginPath(); c.moveTo(W * 0.20, 0); c.lineTo(W * 0.38, 0); c.lineTo(W * 0.16, H); c.lineTo(W * 0.03, H); c.closePath(); c.fill();
      c.fillStyle = 'rgba(26,38,50,0.10)'; c.fillRect(0, H - 14, W, 14);
    });
    _matCache.tvScrTex = tvScrT;
    const bigTv = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.1), new THREE.MeshBasicMaterial({ map: tvScrT, fog: false }));
    bigTv.rotation.y = -Math.PI / 2; bigTv.position.set(-40.758, 1.95, -3.6); add(bigTv);
    const tvLed = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.012), new THREE.MeshBasicMaterial({ color: 0x7a2620 }));
    tvLed.position.set(-40.76, 1.41, -2.72); add(tvLed);
    const flagFront = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.42), M.flag);
    flagFront.rotation.y = -Math.PI / 2; flagFront.position.set(-40.66, 3.02, -5.0); add(flagFront);
    // 社会主义核心价值观海报（窗墙两窗之间，照片 P2）
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.28), M.posterSkill);
    ps.position.set(-47.5, 1.9, -7.86); add(ps);

    /* 门口的监控屏 */
    const mon = box(0.62, 0.4, 0.05, -40.75, 1.4, -2.2, M.black, { uv: false });
    const monScr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.34),
      new THREE.MeshBasicMaterial({ color: 0x1b2c33 }));
    monScr.position.set(-40.79, 1.4, -2.2); monScr.rotation.y = -Math.PI / 2; add(monScr);
    plain({
      obj: monScr, range: 2.6,
      prompt: () => '看监控',
      use: () => {
        G.clue();
        G.say('屏幕分成四格：二楼走廊、三楼楼梯口、四楼机房、一楼门厅。<br>四楼那格里，有个影子站在机柜前面，不动。<br>时间戳停在 <em>23:47</em>。', 7200);
        G.addHint('cctv', '监控时间停在 <b>23:47</b>');
        G.sfx('ui');
      }
    });
    plain({
      obj: mon, range: 2.4,
      prompt: () => '看监控',
      use: () => {
        G.clue();
        G.say('屏幕分成四格：二楼走廊、三楼楼梯口、四楼机房、一楼门厅。<br>四楼那格里，有个影子站在机柜前面，不动。<br>时间戳停在 <em>23:47</em>。', 7200);
      }
    });

    CUR.group = deskG;
    deskColStart = CUR.colliders.length;
    /* 卢缪博：平时坐在北排中间工位打游戏，概率起身走动 */
    CUR.walkabouts = CUR.walkabouts || [];
    deskColFlush();
    CUR.group = room316Group;
    const luNpc = npcLuSit(-43.6 + TDX, -4.45 + TDZ, Math.PI);
    const luWalk = npcLu(-43.6 + TDX, -4.45 + TDZ, Math.PI); luWalk.visible = false;
    CUR.group = deskG;
    deskColStart = CUR.colliders.length;
    const luCol = { minX: -43.86, maxX: -43.34, minZ: -4.65, maxZ: -4.25 };
    CUR.colliders.push(luCol);
    const luWb = { key: 'lu', idleG: luNpc, walkG: luWalk, col: luCol, mirror: true,
      home: { x: -43.6 + TDX, z: -4.45 + TDZ, ry: Math.PI },
      strollPts: [{ x: -43.6 + TDX, z: -4.45 + TDZ }, { x: -42.7 + TDX, z: -2.6 + TDZ }, { x: -44.9 + TDX, z: -2.4 + TDZ }],
      toiletPts: null,
      speed: 0.55, hw: 0.26, hd: 0.2, state: 'idle', t: 20 + Math.random() * 30, idx: 0, dir: 1 };
    CUR.walkabouts.push(luWb);
    plain({
      obj: luNpc, range: 2.6,
      prompt: function () { return luWb.state === 'idle' ? '和卢缪博说话' : null; },
      use: function () { G.talkLu(); }
    });
    plain({
      obj: luWalk, range: 2.6,
      prompt: function () { return luWb.state !== 'idle' ? '和卢缪博说话' : null; },
      use: function () { G.talkLu(); }
    });

    /* 老张（坐姿）：南排中间，三横屏前干活 */
    /* 老张：AI 照片模型 + 骨骼动画 —— 平时坐在白色人体工学椅上，递咖啡时伸手接 */
    zhangRig = { mixer: null, take: null, hand: null, took: false, mug: null };
    const zhangNpc = new THREE.Group();
    zhangNpc.position.set(-44.2 + TDX, 0, -6.68 + TDZ); zhangNpc.rotation.y = 0; room316Group.add(zhangNpc);
    // 隐形交互命中盒（蒙皮网格的射线检测不可靠，用它保证 E 交互稳定）
    const zHit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.45, 0.62),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    zHit.position.set(0, 0.72, 0); zhangNpc.add(zHit);
    if (THREE.GLTFLoader) {
      new THREE.GLTFLoader().load('model/laozhang_rigged.glb', function (gltf) {
        const m = gltf.scene;
        m.scale.setScalar(1.72 / 1.1658);
        m.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
        zhangNpc.add(m);
        zhangRig.mixer = new THREE.AnimationMixer(m);
        const clips = gltf.animations || [];
        const sitC = THREE.AnimationClip.findByName(clips, 'sit');
        const takeC = THREE.AnimationClip.findByName(clips, 'take');
        const walkC = THREE.AnimationClip.findByName(clips, 'walk');
        if (sitC) { zhangRig.sit = zhangRig.mixer.clipAction(sitC); zhangRig.sit.play(); zhangRig._mode = 'sit'; }
        if (walkC) { zhangRig.walk = zhangRig.mixer.clipAction(walkC); zhangRig.walk.timeScale = 1.12; }
        const squatC = THREE.AnimationClip.findByName(clips, 'squat');
        if (squatC) zhangRig.squat = zhangRig.mixer.clipAction(squatC);
        if (takeC) {
          zhangRig.take = zhangRig.mixer.clipAction(takeC);
          zhangRig.take.setLoop(THREE.LoopOnce);
          zhangRig.take.clampWhenFinished = true;
        }
        m.traverse(function (o) { if (o.isBone && /Hand.?R/i.test(o.name)) zhangRig.hand = o; });
      }, undefined, function () { /* 加载失败则保留空组，交互仍在 */ });
    }
    CUR.colliders.push({ minX: -44.5, maxX: -43.9, minZ: -6.98, maxZ: -6.38 });
    /* 老张起身走动 / 去三楼男厕：全程使用同一个骨骼模型（sit ↔ walk），不再切方块人 */
    const zWbCol = { minX: -44.48, maxX: -43.92, minZ: -6.9, maxZ: -6.46 };
    CUR.colliders.push(zWbCol);
    CUR.walkabouts.push({ key: 'zhang', idleG: zhangNpc, walkG: zhangNpc, col: zWbCol, mirror: true,
      home: { x: -44.2 + TDX, z: -6.68 + TDZ, ry: 0 },
      strollPts: [{ x: -44.2 + TDX, z: -6.68 + TDZ }, { x: -42.6 + TDX, z: -2.7 + TDZ }, { x: -45.6 + TDX, z: -2.5 + TDZ }],
      toiletPts: [{ x: -44.2 + TDX, z: -6.68 + TDZ }, { x: -42.5 + TDX, z: -2.9 + TDZ }, { x: -41.75 + TDX, z: -1.7 },
        { x: -41.3, z: -0.4 }, { x: -33.0, z: -0.4 }, { x: -33.0, z: -1.8 },
        { x: -32.85, z: -5.32 }, { x: -34.06, z: -5.32 }],
      speed: 0.72, hw: 0.28, hd: 0.22, state: 'idle', t: 34 + Math.random() * 30, idx: 0, dir: 1 });
    const zhangWb = CUR.walkabouts[CUR.walkabouts.length - 1];
    plain({
      obj: zhangNpc, range: 2.6,
      prompt: function () {
        if (zhangWb.state !== 'idle' &&
            (G.state.zhangToilet === 'waiting' || G.state.zhangToilet === 'needPaper' || G.state.zhangToilet === 'given')) {
          if (G.state.zhangToilet === 'given') return '老张 · 厕所里';
          return G.state.paper > 0 ? '把纸递给老张' : '老张 · 厕所里';
        }
        return (G.state.drink === 'coffee') ? '把咖啡端给老张' : '和张老师说话';
      },
      use: function () { G.talkZhang(); }
    });

    /* 张赫伦（二维火柴人）：平时站在工位（南排东端）后面，概率来回踱步 */
    deskColFlush();
    CUR.group = room316Group;
    const helenNpc = npcHelen(-41.6 + TDX, -4.9 + TDZ, -Math.PI / 2);
    CUR.group = deskG;
    deskColStart = CUR.colliders.length;
    const hCol = { minX: -41.76, maxX: -41.44, minZ: -4.98, maxZ: -4.82 };
    CUR.colliders.push(hCol);
    CUR.walkabouts.push({ key: 'helen', idleG: helenNpc, walkG: helenNpc, col: hCol, mirror: true,
      home: { x: -41.6 + TDX, z: -4.9 + TDZ, ry: -Math.PI / 2 },
      strollPts: [{ x: -41.6 + TDX, z: -4.9 + TDZ }, { x: -41.6 + TDX, z: -6.3 + TDZ }],
      toiletPts: null,
      speed: 0.6, hw: 0.16, hd: 0.08, state: 'idle', t: 12 + Math.random() * 20, idx: 0, dir: 1 });
    plain({
      obj: helenNpc, range: 2.6,
      prompt: function () { return '和张赫伦说话'; },
      use: function () { G.talkHelen(); }
    });
    // 他的电脑：南排东端工位，左屏 Steam 的《站狗》正在运行，右屏动漫壁纸
    const helenScr = new THREE.Mesh(new THREE.PlaneGeometry(0.492, 0.292),
      new THREE.MeshBasicMaterial({ map: TEX.steamDog }));
    helenScr.rotation.y = Math.PI / 2;
    helenScr.position.set(-42.826, 1.035, -5.325);
    add(helenScr);
    plain({
      obj: helenScr, range: 2.6,
      prompt: function () {
        return G.state.dogQuest === 1 ? '帮张赫伦卸载站狗' : '看张赫伦的电脑';
      },
      use: function () { G.dogPC(); }
    });
    const anime2 = new THREE.Mesh(new THREE.PlaneGeometry(0.492, 0.292),
      new THREE.MeshBasicMaterial({ map: TEX.animeDesk }));
    anime2.rotation.y = Math.PI / 2;
    anime2.position.set(-42.826, 1.035, -5.875); add(anime2);

    /* 虞佳慧学姐（坐姿）：西短边工位，头上有翅膀的异头 */
    const yuNpc = npcYu(-47.45, -5.6, Math.PI / 2);
    plain({
      obj: yuNpc, range: 2.6,
      prompt: function () { return '和虞佳慧学姐说话'; },
      use: function () { G.talkYu(); }
    });

    /* 咖啡机（张赫伦工位后面）+ 咖啡粉罐 */
    const coffee = coffeeStation(-41.35, -4.3, -Math.PI / 2);
    plain({
      obj: coffee, range: 2.4,
      prompt: function () { return G.coffeePrompt(); },
      use: function () { G.useCoffeeMachine(); }
    });
    const jarG = new THREE.Group();
    jarG.position.set(-41.45, 0.78, -4.55); add(jarG);
    gcyl(jarG, 0.055, 0.055, 0.15, 0, 0.075, 0, new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.3 }), 16);
    gcyl(jarG, 0.056, 0.056, 0.07, 0, 0.075, 0, stdM(0xe8dcc4, 0.8), 16);
    gcyl(jarG, 0.057, 0.057, 0.025, 0, 0.162, 0, M.black, 16);
    plain({
      obj: jarG, range: 2.2,
      prompt: function () { return G.state.ing.powder > 0 ? '咖啡粉罐 · 拿过了' : '拿咖啡粉'; },
      use: function () { G.takeIng('powder'); }
    });

    deskColFlush();
    CUR.group = room316Group;
    /* 学姐工位背后的边台（拉长成完整边柜）：上面放银灰制冰机与双门小冰箱 + 饮料模型（均在边台上） */
    gbox(room316Group, 0.62, 0.71, 1.95, -48.0, 0.355, -3.5, woodTableMat());
    gbox(room316Group, 0.66, 0.04, 1.99, -48.0, 0.74, -3.5, stdM(0x282b30, 0.42, 0.25));
    for (let i = 0; i < 3; i++) {
      const dz = -3.5 - 0.63 + i * 0.63;
      gbox(room316Group, 0.016, 0.56, 0.56, -47.682, 0.36, dz, stdM(0xcaa477, 0.68));
      gbox(room316Group, 0.022, 0.11, 0.014, -47.665, 0.48, dz - 0.20, M.metalLight);
    }
    // 制冰机（收窄压低，浅银灰金属明暗分件；正面蓝屏+出冰口+接水盘朝向 room316 局部 +x，面向桌边取用玩家）
    const iceBox = new THREE.Group(); iceBox.position.set(-48.02, 0.76, -4.05); iceBox.rotation.y = Math.PI / 2; room316Group.add(iceBox);
    const iceBodyM = stdM(0xcbd3da, 0.30, 0.68);
    const iceSideM = stdM(0x9da8b2, 0.36, 0.62);
    gbox(iceBox, 0.32, 0.30, 0.28, 0, 0.165, 0, iceBodyM);
    gbox(iceBox, 0.33, 0.022, 0.29, 0, 0.011, 0, stdM(0x2c3138, 0.5, 0.3));
    for (const sx of [-0.161, 0.161]) gbox(iceBox, 0.004, 0.24, 0.22, sx, 0.17, -0.01, iceSideM);
    gbox(iceBox, 0.26, 0.235, 0.014, 0, 0.17, 0.144, stdM(0x20252d, 0.42, 0.35));
    const iceScrT = cachedTex('iceLedScr', 128, 48, function (c) {
      c.fillStyle = '#07121e'; c.fillRect(0, 0, 128, 48);
      c.fillStyle = '#4ec8ff'; c.shadowColor = '#3bb8ff'; c.shadowBlur = 8;
      c.font = 'bold 30px monospace'; c.textAlign = 'center'; c.fillText('08:30', 64, 35);
    });
    gbox(iceBox, 0.122, 0.048, 0.006, -0.03, 0.255, 0.153, M.black);
    gplane(iceBox, 0.112, 0.042, -0.03, 0.255, 0.157, new THREE.MeshBasicMaterial({ map: iceScrT }));
    gbox(iceBox, 0.018, 0.018, 0.008, 0.048, 0.255, 0.154, M.metalLight);
    gbox(iceBox, 0.018, 0.018, 0.008, 0.078, 0.255, 0.154, M.metalLight);
    gbox(iceBox, 0.14, 0.105, 0.016, 0, 0.135, 0.154, M.black);
    gbox(iceBox, 0.09, 0.02, 0.035, 0, 0.176, 0.166, M.metalLight);
    gbox(iceBox, 0.22, 0.016, 0.08, 0, 0.042, 0.165, M.metalLight);
    for (let i = 0; i < 6; i++) gbox(iceBox, 0.006, 0.004, 0.07, -0.07 + i * 0.028, 0.051, 0.165, M.dark);
    // 顶部内冰盆（冰块）与半透明翻盖（顶高约 1.12m，远低于学姐头部）
    gbox(iceBox, 0.26, 0.014, 0.22, 0, 0.318, -0.01, M.dark);
    for (let i = 0; i < 6; i++) {
      gbox(iceBox, 0.03, 0.024, 0.03, -0.06 + (i % 3) * 0.06, 0.33, -0.04 + Math.floor(i / 3) * 0.055,
        stdM(0xdff4ff, 0.25), 0.2 * i, 0.3 * i, 0);
    }
    const iceLid = new THREE.Group(); iceLid.position.set(0, 0.326, -0.135); iceLid.rotation.x = -0.20; iceBox.add(iceLid);
    const iceLidM = new THREE.MeshStandardMaterial({ color: 0x8fb6d4, transparent: true, opacity: 0.42, roughness: 0.12 });
    gbox(iceLid, 0.29, 0.024, 0.27, 0, 0.012, 0.135, iceLidM);
    gbox(iceLid, 0.29, 0.028, 0.014, 0, 0.012, 0.27, M.metalLight);
    gbox(iceLid, 0.11, 0.016, 0.022, 0, 0.028, 0.25, M.metalLight);
    plain({
      obj: iceBox, range: 2.2,
      prompt: function () { return G.icePrompt(); },
      use: function () { G.useIceMaker(); }
    });

    // 落地银灰双门小冰箱（放在边柜南端地上，高约 0.82m 宽约 0.48m；正面朝向与制冰机完全一致为局部 +x）
    const fridge = new THREE.Group(); fridge.position.set(-48.0, 0, -2.12); fridge.rotation.y = Math.PI / 2; room316Group.add(fridge);
    const frBody = stdM(0xbfc7cf, 0.30, 0.70);
    const frDoor = stdM(0xd6dde4, 0.26, 0.72);
    for (const fx of [-0.20, 0.20]) for (const fz of [-0.18, 0.18]) gcyl(fridge, 0.018, 0.02, 0.03, fx, 0.015, fz, M.dark, 10);
    gbox(fridge, 0.48, 0.80, 0.45, 0, 0.43, 0, frBody);
    gbox(fridge, 0.46, 0.24, 0.024, 0, 0.70, 0.228, frDoor);
    gbox(fridge, 0.46, 0.525, 0.024, 0, 0.2925, 0.228, frDoor);
    gbox(fridge, 0.46, 0.009, 0.028, 0, 0.415, 0.228, M.black);
    for (const hd of [[0.70, 0.16], [0.29, 0.32]]) {
      gbox(fridge, 0.02, hd[1], 0.026, -0.185, hd[0], 0.258, M.rail);
      for (const oy of [-hd[1] * 0.38, hd[1] * 0.38]) gbox(fridge, 0.02, 0.02, 0.028, -0.185, hd[0] + oy, 0.244, M.rail);
    }
    gbox(fridge, 0.07, 0.022, 0.005, 0.10, 0.775, 0.242, stdM(0x3c6ea8, 0.4, 0.5));
    gplane(fridge, 0.082, 0.082, 0.08, 0.36, 0.241, noticePaperMat('yellow'), 0, 0, 0.09);
    gplane(fridge, 0.072, 0.09, -0.05, 0.20, 0.241, noticePaperMat('white'), 0, 0, -0.07);
    gplane(fridge, 0.06, 0.06, 0.12, 0.65, 0.241, stdM(0xf6b8c8, 0.85), 0, 0, 0.14);
    plain({
      obj: fridge, range: 2.2,
      prompt: function () { return G.fridgePrompt(); },
      use: function () { G.useFridge(); }
    });

    // 边台饮料整齐摆放：牛奶盒 + 茶水瓶（全部立式往里放稳，不靠前沿）
    const milkG = new THREE.Group(); milkG.position.set(-47.98, 0.76, -3.70); milkG.rotation.y = -0.2; room316Group.add(milkG);
    gbox(milkG, 0.065, 0.14, 0.065, 0, 0.07, 0, stdM(0xf5f7fa, 0.5));
    gbox(milkG, 0.066, 0.06, 0.066, 0, 0.08, 0, stdM(0x3b82c4, 0.6));
    gbox(milkG, 0.066, 0.045, 0.05, 0, 0.16, 0, stdM(0xeef4fa, 0.5), 0.42, 0, 0);
    gcyl(milkG, 0.013, 0.013, 0.016, 0.016, 0.184, 0.012, stdM(0x3b82c4, 0.5), 12);
    drinkBottle(room316Group, -47.95, 0.76, -3.56, 0xb56526, 0xf0d478, 0x2b2e33);
    drinkBottle(room316Group, -48.11, 0.76, -3.62, 0xb56526, 0x7fc47a, 0x2b2e33);
    // 魔瓜绿罐 ×3 全部立正整齐排好（距台面前沿 20cm 以上，绝不悬边）
    for (const cp of [[-47.98, -3.40], [-48.12, -3.40], [-48.05, -3.26]]) {
      const cc = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.144, 16), monsterCanMats());
      cc.position.set(cp[0], 0.76 + 0.072, cp[1]); cc.castShadow = true; room316Group.add(cc);
    }
    const can316Side = makeMonsterCan(-48.0, 0.83, -3.07, Math.PI / 2);
    const recCan316Side = item(can316Side, {
      range: 2.4, prompt: () => '拾取 魔爪',
      use: function () { recCan316Side.hidden = true; detach(can316Side); G.pickup('monster'); }
    });

    CUR.group = deskG;
    deskColStart = CUR.colliders.length;
    /* 水产的工位（北排最左）：左屏登录界面（密码在速写本上），右屏品红壁纸 */
    const pcScr = new THREE.Mesh(new THREE.PlaneGeometry(0.492, 0.292),
      new THREE.MeshBasicMaterial({ map: TEX.pcLogin }));
    pcScr.rotation.y = 0;
    pcScr.position.set(-44.525, 1.035, -5.33);
    add(pcScr);
    CUR.pcScreen = pcScr;
    plain({
      obj: pcScr, range: 2.6,
      prompt: function () { return G.state.pcLogin ? '看水产的电脑' : '登录水产的电脑'; },
      use: function () { G.openPC('shui'); }
    });
    const pinkScr = new THREE.Mesh(new THREE.PlaneGeometry(0.492, 0.292),
      new THREE.MeshBasicMaterial({ map: TEX.wallPink }));
    pinkScr.rotation.y = 0;
    pinkScr.position.set(-45.075, 1.035, -5.33); add(pinkScr);

    /* 我桌上的木碗 / 茶里王 / 书立（照片 P1-P3） */
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9a5a30, roughness: 0.7, side: THREE.DoubleSide }));
    bowl.position.set(-44.4, 0.825, -5.55); add(bowl);
    box(0.1, 0.16, 0.07, -45.2, 0.84, -5.5,
      new THREE.MeshStandardMaterial({ color: 0x2e5c3a, roughness: 0.6 }), { uv: false });
    const bend = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.2), M.dark);
    bend.position.set(-44.15, 0.88, -5.55); add(bend);
    [0x3a5a7a, 0x2a2d33, 0x6a4a3a].forEach(function (bc, i) {
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22 - i * 0.02, 0.16),
        new THREE.MeshStandardMaterial({ color: bc, roughness: 0.8 }));
      bk.position.set(-44.09 + i * 0.04, 0.87 - i * 0.01, -5.55);
      bk.rotation.z = -0.06 * i; add(bk);
    });

    deskColFlush();
    CUR.group = room316Group;
    /* 杂物：牛皮纸箱堆、开口纸箱与带提手牛皮纸袋（放在边台西侧空档，避开过道） */
    kraftBoxMesh(room316Group, -48.95, 0, -3.35, 0.52, 0.40, 0.46, 0.10, false);
    kraftBoxMesh(room316Group, -48.98, 0.40, -3.38, 0.38, 0.27, 0.34, -0.18, false);
    kraftBoxMesh(room316Group, -49.32, 0, -4.06, 0.56, 0.36, 0.44, 0.22, true);
    kraftBagMesh(room316Group, -49.34, 0.05, -4.08, 1.28, 0.18);
    kraftBagMesh(room316Group, -48.78, 0, -4.22, 1.08, -0.32);
    kraftBoxMesh(room316Group, -49.45, 0, -2.78, 0.36, 0.26, 0.32, -0.1, true);
    box(0.56, 0.36, 0.4, -42.0, 0.18, -9.9, M.blueLight, { unit: 0.5, collide: true });
    box(0.34, 1.0, 0.34, -41.2, 0.5, -9.8, M.white, { unit: 0.5, collide: true });
    box(0.26, 0.3, 0.26, -41.2, 1.18, -9.8, M.glass, { uv: false });
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.46, 10), M.dark);
    bin.position.set(-46.9, 0.23, -3.0); add(bin);
    // 桌上的水瓶 / 泡面桶 / 平板 / 资料
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x4f7a58, roughness: 0.35, metalness: 0.1 });
    for (const bp of [[-45.05, -5.6], [-43.35, -5.6], [-44.2, -4.9]]) {
      const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), bottleMat);
      bt.position.set(bp[0], 0.88, bp[1]); add(bt);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 8), M.white);
      cap.position.set(bp[0], 1.01, bp[1]); add(cap);
    }
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.009, 0.162), stdM(0x1c1e24, 0.35, 0.4));
    tab.position.set(-44.05, 0.765, -4.72); tab.rotation.y = 0.3; tab.castShadow = true; add(tab);
    // 东墙下的矮柜 / 资料架
    box(0.42, 1.25, 1.7, -40.86, 0.63, -8.9, M.metal, { unit: 0.8, collide: true });
    for (let i = 0; i < 3; i++) {
      box(0.03, 0.02, 1.5, -40.64, 0.32 + i * 0.34, -8.9, M.white, { uv: false, cast: false });
    }

    /* 西墙南段：绿黑板 + 挂墙大电视（照片 P15/P16：训练室一头的配置） */
    const bb316 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.15), M.board);
    bb316.rotation.y = Math.PI / 2;
    bb316.position.set(-48.28, 1.95, -3.9); add(bb316);
    box(0.05, 0.06, 2.7, -48.26, 2.55, -3.9, M.metalLight, { uv: false, cast: false });
    box(0.05, 0.06, 2.7, -48.26, 1.35, -3.9, M.metalLight, { uv: false, cast: false });
    box(0.09, 1.06, 1.82, -48.2, 1.85, -3.9, M.black, { uv: false });
    // 深黑电视屏：使用 sRGB CanvasTexture 贴图 + fog:false（避免纯 hex 色被线性转 sRGB 提亮成 #4b5664 灰蓝）
    const tv316 = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.96),
      new THREE.MeshBasicMaterial({ map: _matCache.tvScrTex, fog: false }));
    tv316.rotation.y = Math.PI / 2;
    tv316.position.set(-48.14, 1.85, -3.9); add(tv316);

    /* 北墙窗间的核心价值观海报（照片 P11/P17） */
    const scp316 = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.74), M.posterSC);
    scp316.position.set(-44.9, 2.0, RZ1 + 0.13); add(scp316);

    /* 桌面杂物：纸箱 / 书本 / 计算器 / 平板 / 纸巾盒 / 保温杯（照片里那种乱） */
    function clutter(x, y, z, kind, ry2) {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry2 || 0; add(g);
      if (kind === 'box') {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.28), M.paperOld);
        b.position.y = 0.13; b.castShadow = true; g.add(b);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.24), M.woodDark);
        inner.position.y = 0.25; g.add(inner);
      } else if (kind === 'papers') {
        gbox(g, 0.25, 0.01, 0.32, 0, 0.005, 0, stdM(0x3f6a8c, 0.75), 0, 0.14, 0);
        gbox(g, 0.235, 0.024, 0.30, 0, 0.022, 0, M.paperOld, 0, 0.14, 0);
        gbox(g, 0.23, 0.016, 0.29, 0.01, 0.042, 0, M.paper, 0, -0.08, 0);
      } else if (kind === 'cup') {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.15, 10), M.white);
        c.position.y = 0.075; g.add(c);
      } else if (kind === 'calc') {
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.15), M.cream);
        c.position.y = 0.01; g.add(c);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035),
          new THREE.MeshBasicMaterial({ color: 0x9fb8a8 }));
        s.rotation.x = -Math.PI / 2; s.position.set(0, 0.021, -0.045); g.add(s);
      } else if (kind === 'pad') {
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.014, 0.28), M.black);
        t.position.y = 0.008; g.add(t);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.26),
          new THREE.MeshBasicMaterial({ color: 0x2a2530 }));
        s.rotation.x = -Math.PI / 2; s.position.y = 0.016; g.add(s);
      } else if (kind === 'tissue') {
        gbox(g, 0.15, 0.065, 0.10, 0, 0.033, 0, stdM(0xd8b8c4, 0.8));
        gbox(g, 0.065, 0.003, 0.022, 0, 0.066, 0, stdM(0x7a5864, 0.8));
        gbox(g, 0.04, 0.025, 0.008, -0.005, 0.078, 0, M.paper, 0.25, 0, 0.25);
      } else if (kind === 'bag') {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.12), M.clothWhite);
        b.position.y = 0.17; b.rotation.z = 0.08; b.castShadow = true; g.add(b);
      }
      return g;
    }
    CUR.group = deskG;
    deskColStart = CUR.colliders.length;
    // 中央长桌（两排工位之间的空当）
    clutter(-45.15, 0.76, -6.3, 'papers');
    clutter(-45.12, 0.76, -4.9, 'calc');
    clutter(-44.02, 0.76, -4.88, 'tissue');
    clutter(-43.55, 0.76, -6.30, 'pad');
    clutter(-42.98, 0.76, -6.25, 'cup');
    deskColFlush();
    CUR.group = room316Group;
    // 直接挂在 room316Group 下的新增家具碰撞盒：在此处（平移补偿循环之后）按房间局部坐标推入，
    // 只经过末尾 (-x-26.4, -z) 变换，与视觉位置严丝合缝。
    CUR.colliders.push({ minX: -48.35, maxX: -47.65, minZ: -4.52, maxZ: -2.48 });   // 学姐背后边台（含制冰机/冰箱）
    CUR.colliders.push({ minX: -50.40, maxX: -49.84, minZ: -6.64, maxZ: -5.66 });    // 黑色多层设备机架
    CUR.colliders.push({ minX: -50.26, maxX: -49.78, minZ: -5.52, maxZ: -5.04 });    // 机架旁落地蓝光机箱
    CUR.colliders.push({ minX: -49.68, maxX: -48.62, minZ: -4.38, maxZ: -3.08 });    // 牛皮纸箱/纸袋堆
    CUR.colliders.push({ minX: -49.66, maxX: -49.24, minZ: -2.96, maxZ: -2.60 });    // 西侧开口小纸箱
    CUR.colliders.push({ minX: -48.26, maxX: -47.74, minZ: -2.38, maxZ: -1.86 });    // 落地双门小冰箱
    // 北墙窗下桌
    clutter(-46.35, 0.76, -9.62, 'cup');
    clutter(-43.85, 0.76, -9.66, 'papers');
    // 地上靠桌腿的帆布袋
    clutter(-42.6, 0, -8.6, 'bag', 0.4);
    // 机柜顶上：纸箱 + 挂着的蓝色袋子（照片 P11）
    box(0.4, 0.28, 0.34, -47.75, 2.1, -9.62, M.paperOld, { unit: 0.5, cast: false });
    box(0.3, 0.42, 0.14, -47.4, 1.86, -9.5, M.blueLight, { uv: false, cast: false });

    /* 立式空调（西北角机柜旁，照片 P4/P9） */
    box(0.5, 1.72, 0.34, -47.0, 0.86, -10.25, M.white, { unit: 0.8, collide: true });
    box(0.38, 0.5, 0.02, -47.0, 1.3, -10.07, M.frameWhite, { uv: false, cast: false });
    box(0.42, 0.05, 0.03, -47.0, 0.42, -10.06, M.metalLight, { uv: false, cast: false });

    /* 边台南端的精致桌面耳机架（实木底座 + 金属竖杆 + U 形托架 + 挂着的黑耳机；替换原先像双圆环的球拍杆） */
    const hpStand = new THREE.Group(); hpStand.position.set(-47.95, 0.76, -2.86); room316Group.add(hpStand);
    gbox(hpStand, 0.15, 0.018, 0.11, 0, 0.009, 0, stdM(0x5d3d26, 0.55));
    gcyl(hpStand, 0.009, 0.011, 0.22, 0, 0.12, 0, M.metalLight, 12);
    const uTorus = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 8, 18, Math.PI), stdM(0x4a3c30, 0.5));
    uTorus.position.set(0, 0.23, 0); hpStand.add(uTorus);
    // 挂在托架上的头戴耳机（U 形头梁 + 左右椭圆耳罩）
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.011, 8, 24, Math.PI), stdM(0x1d2026, 0.5, 0.3));
    band.rotation.x = -0.35; band.position.set(0, 0.205, 0.01); hpStand.add(band);
    for (const sx of [-0.075, 0.075]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.028, 16), stdM(0x22262e, 0.4, 0.25));
      cup.rotation.z = Math.PI / 2; cup.position.set(sx * 1.15, 0.16, 0.01); cup.castShadow = true; hpStand.add(cup);
      const pad = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 8, 16), stdM(0x14161a, 0.85));
      pad.rotation.y = Math.PI / 2; pad.position.set(sx * 1.05, 0.16, 0.01); hpStand.add(pad);
    }

    /* 黑板上方的国旗（照片 P8） */
    const flag316 = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.42), M.flag);
    flag316.rotation.y = Math.PI / 2;
    flag316.position.set(-48.28, 2.9, -3.9); add(flag316);

    /* 东墙软木布告板：贴满彩色便签与通知（纸张 mesh 凸出在板面室内一侧，带倾角纸边） */
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x53575e, roughness: 0.95 }));
    felt.rotation.y = -Math.PI / 2;
    felt.position.set(-40.72, 2.05, -8.9); add(felt);

    for (const fy of [1.53, 2.57]) box(0.03, 0.035, 1.56, -40.715, fy, -8.9, M.frameWood, { uv: false, cast: false });
    for (const fz of [-9.66, -8.14]) box(0.03, 1.08, 0.035, -40.715, 2.05, fz, M.frameWood, { uv: false, cast: false });
    const stickyMats = [
      stdM(0xf7e37c, 0.85), stdM(0xf7b8cb, 0.85), stdM(0x9fdcf2, 0.85),
      stdM(0xb9e8b6, 0.85), noticePaperMat('white'), noticePaperMat('pink')
    ];
    for (let i = 0; i < 22; i++) {
      const col = i % 6, row = Math.floor(i / 6);
      const pp = new THREE.Mesh(new THREE.PlaneGeometry(i % 4 === 0 ? 0.17 : 0.12, i % 4 === 0 ? 0.21 : 0.12), stickyMats[i % stickyMats.length]);
      pp.rotation.set(0, -Math.PI / 2, ((i * 7) % 11 - 5) * 0.05);
      pp.position.set(-40.728 - i * 0.0007, 2.42 - row * 0.23 + ((i * 3) % 4) * 0.012, -9.48 + col * 0.235); add(pp);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 5), M.red);
      pin.position.set(pp.position.x - 0.004, pp.position.y + (i % 4 === 0 ? 0.085 : 0.042), pp.position.z); add(pin);
    }

    /* 房间后部/角落：黑色多层设备机架（3D 打印机 + 蓝光机箱 + 器材盒）与落地蓝光机箱 */
    const rackG = new THREE.Group(); rackG.position.set(-50.12, 0, -6.15); rackG.rotation.y = Math.PI / 2; room316Group.add(rackG);
    const bkM = stdM(0x1d2026, 0.5, 0.5);
    const shM = stdM(0x282c33, 0.55, 0.45);
    for (const px of [-0.46, 0.46]) for (const pz of [-0.23, 0.23]) gbox(rackG, 0.04, 1.74, 0.04, px, 0.87, pz, bkM);
    for (const sy of [0.08, 0.56, 1.06, 1.54]) {
      gbox(rackG, 0.96, 0.028, 0.48, 0, sy, 0, shM);
      gbox(rackG, 0.96, 0.045, 0.012, 0, sy - 0.008, 0.242, bkM);
    }
    limbSeg(rackG, -0.44, 0.1, -0.236, 0.44, 1.52, -0.236, 0.012, 0.012, bkM, 6);
    // 蓝光机箱（下层架 + 地面各一台）
    function blueCase(parent, x, y, z, w, h, d) {
      const cg = new THREE.Group(); cg.position.set(x, y, z); parent.add(cg);
      gbox(cg, w, h, d, 0, h / 2, 0, stdM(0x12151b, 0.42, 0.3));
      for (const sx of [-w * 0.4, w * 0.4]) gbox(cg, 0.01, h * 0.86, 0.006, sx, h / 2, d / 2 + 0.004, new THREE.MeshBasicMaterial({ color: 0x2fa4ff }));
      for (const fy of [h * 0.3, h * 0.7]) {
        const fr = new THREE.Mesh(new THREE.TorusGeometry(w * 0.22, 0.006, 8, 22), new THREE.MeshBasicMaterial({ color: 0x4cd6ff }));
        fr.position.set(0, fy, d / 2 + 0.005); cg.add(fr);
      }
      return cg;
    }
    blueCase(rackG, -0.23, 0.094, 0.02, 0.20, 0.32, 0.36);
    blueCase(room316Group, -50.02, 0, -5.28, 0.22, 0.46, 0.44).rotation.y = Math.PI / 2;
    gbox(rackG, 0.32, 0.24, 0.32, 0.24, 0.214, 0.0, stdM(0xb8905c, 0.88));
    // 3D 打印机（开放式框架：底座热床 + Z 光轴 + 龙门横梁 + 喷头 + 顶部料盘）
    const pr3 = new THREE.Group(); pr3.position.set(-0.17, 0.574, 0); rackG.add(pr3);
    gbox(pr3, 0.38, 0.04, 0.34, 0, 0.02, 0, bkM);
    gbox(pr3, 0.26, 0.012, 0.25, 0, 0.068, 0.03, stdM(0x333840, 0.3, 0.5));
    gbox(pr3, 0.06, 0.045, 0.05, 0.02, 0.096, 0.03, stdM(0x4ac8b8, 0.5));
    for (const sx of [-0.15, 0.15]) gcyl(pr3, 0.011, 0.011, 0.38, sx, 0.24, -0.11, M.rail, 10);
    gbox(pr3, 0.34, 0.028, 0.03, 0, 0.435, -0.11, bkM);
    gbox(pr3, 0.33, 0.032, 0.028, 0, 0.265, -0.095, bkM);
    gbox(pr3, 0.055, 0.065, 0.055, 0.04, 0.245, -0.06, stdM(0xd84b3c, 0.6));
    gcyl(pr3, 0.008, 0.004, 0.022, 0.04, 0.203, -0.06, stdM(0xd9b45a, 0.3, 0.8), 8);
    gcyl(pr3, 0.062, 0.062, 0.055, 0.10, 0.515, -0.09, stdM(0x45b8c8, 0.5), 20, Math.PI / 2, 0, 0);
    for (const dz of [-0.03, 0.03]) gcyl(pr3, 0.072, 0.072, 0.006, 0.10, 0.515, -0.09 + dz, bkM, 20, Math.PI / 2, 0, 0);
    gbox(rackG, 0.17, 0.09, 0.20, 0.26, 0.619, -0.02, stdM(0x2e6ea8, 0.7));
    gbox(rackG, 0.16, 0.08, 0.19, 0.26, 0.704, -0.02, stdM(0xe6e2d8, 0.7));
    // 上层器材：信号仪器（绿屏小灯）+ 收纳盒 + 牛皮纸袋
    gbox(rackG, 0.30, 0.14, 0.26, -0.24, 1.146, 0, stdM(0x303640, 0.45, 0.4));
    gplane(rackG, 0.12, 0.06, -0.28, 1.16, 0.132, new THREE.MeshBasicMaterial({ color: 0x56e39f }));
    for (let i = 0; i < 3; i++) gbox(rackG, 0.016, 0.016, 0.008, -0.19 + i * 0.03, 1.13, 0.134, new THREE.MeshBasicMaterial({ color: 0xffc857 }));
    kraftBoxMesh(rackG, 0.22, 1.074, 0, 0.28, 0.20, 0.26, 0.1, true);
    kraftBoxMesh(rackG, -0.20, 1.554, 0, 0.38, 0.24, 0.32, 0.08, false);
    kraftBagMesh(rackG, 0.24, 1.554, 0.02, 0.92, -0.2);

    /* 中央长桌桌面挡板已全部去除：保留一整张干净完整的长方形木桌 */

    /* 灯 */
    for (const lz of [-8.6, -5.6]) for (const lx of [-45.6, -43.2]) {
      tube(lx, 2.92, lz, { w: 1.5, on: false, flick: 0.28 });
    }
    tube(-47.2, 2.92, -3.4, { w: 1.2, on: false, flick: 0.4 });

    /* 316 的玻璃折叠门（走廊尽头、楼梯前拓宽处）：白铝框 + 磨砂玻璃多折门扇，
       开门时各门板绕铰链之字形折叠收到走廊一侧 + 整排玻璃隔断 */
    (function () {
      const dX = -41.8, dZ = CZ1, dW = 1.0, dH = 2.1, N = 4, pw = dW / N;
      // 白色铝门框：两侧立柱 + 顶部轨道 + 底部导向轨
      box(0.07, dH + 0.1, 0.24, dX - 0.035, (dH + 0.1) / 2, dZ, M.frameWhite, { uv: false, cast: false });
      box(0.07, dH + 0.1, 0.24, dX + dW + 0.035, (dH + 0.1) / 2, dZ, M.frameWhite, { uv: false, cast: false });
      box(dW + 0.14, 0.09, 0.24, dX + dW / 2, dH + 0.045, dZ, M.frameWhite, { uv: false, cast: false });
      box(dW + 0.1, 0.03, 0.1, dX + dW / 2, 0.015, dZ, M.frameWhite, { uv: false, cast: false });
      // 门扇：N 块玻璃门板，铰链首尾相连串成折叠链
      const leaf = new THREE.Group();
      leaf.position.set(dX, dH / 2, dZ);
      add(leaf);
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xcfdde2, roughness: 0.1, metalness: 0.08,
        transparent: true, opacity: 0.32, side: THREE.DoubleSide
      });
      const panels = [];
      let parent = leaf;
      for (let i = 0; i < N; i++) {
        const piv = new THREE.Group();
        piv.position.set(i === 0 ? 0 : pw, 0, 0);
        parent.add(piv); parent = piv;
        panels.push(piv);
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.05, dH - 0.1), glassMat);
        gl.position.set(pw / 2, 0, 0); piv.add(gl);
        const bar = function (bw, bh, px, py) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.045), M.frameWhite);
          b.position.set(px, py, 0); piv.add(b);
        };
        bar(pw, 0.05, pw / 2, dH / 2 - 0.025);      // 上框
        bar(pw, 0.05, pw / 2, -dH / 2 + 0.025);     // 下框
        bar(0.05, dH, 0.025, 0);                    // 左挺
        bar(0.05, dH, pw - 0.025, 0);               // 右挺
        // 小五金：顶部滑轨挂板 + 挂轮、底部导轮小圆柱（仅作 piv 子装饰，不改折叠结构）
        gbox(piv, 0.10, 0.055, 0.01, pw / 2, dH / 2 + 0.035, 0.028, M.metalLight);
        gbox(piv, 0.10, 0.055, 0.01, pw / 2, dH / 2 + 0.035, -0.028, M.metalLight);
        for (const wx of [-0.026, 0.026]) {
          gcyl(piv, 0.021, 0.021, 0.012, pw / 2 + wx, dH / 2 + 0.042, 0.036, M.steel, 14, Math.PI / 2, 0, 0);
          gcyl(piv, 0.021, 0.021, 0.012, pw / 2 + wx, dH / 2 + 0.042, -0.036, M.steel, 14, Math.PI / 2, 0, 0);
        }
        gcyl(piv, 0.018, 0.018, 0.026, pw * 0.72, -dH / 2 + 0.012, 0, M.steel, 12);
        if (i === 0) {
          // 竖长拉手（双面）+ 上下拉手支座
          const hb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.55, 0.03), M.metalLight);
          hb.position.set(0.02, 0, 0.06); piv.add(hb);
          gbox(piv, 0.026, 0.50, 0.026, 0.02, 0, -0.055, M.metalLight);
          for (const hy of [-0.22, 0.22]) {
            gbox(piv, 0.022, 0.03, 0.06, 0.02, hy, 0.035, M.metalLight);
            gbox(piv, 0.022, 0.03, 0.06, 0.02, hy, -0.032, M.metalLight);
          }
        }
        if (i === 2) {
          // 门上红色「当心玻璃」小方牌贴纸（跟随门扇折叠）
          const rs2 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), redGlassStickerMat('glass'));
          rs2.position.set(pw / 2, 0.46, 0.026); piv.add(rs2);
        }
        if (i === 1) {
          // 「别撞我」贴纸
          const st = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26),
            new THREE.MeshBasicMaterial({ map: TEX.glassWarn, transparent: true, side: THREE.DoubleSide }));
          st.position.set(pw / 2, -0.25, 0.03); piv.add(st);
        }
      }
      // 碰撞盒（关门挡路，开门放行；走 316 统一的镜像平移）
      const col = {
        minX: dX - 0.08, maxX: dX + dW + 0.08,
        minZ: dZ - 0.08, maxZ: dZ + 0.08, off: false
      };
      CUR.colliders.push(col);
      const d = {
        leaf, col, open: false, locked: false, w: dW, h: dH,
        baseRy: 0, swing: 0, label: '316 训练队', key: 's316',
        foldPanels: panels, foldAngle: 1.45
      };
      CUR.doors.push(d);
      CUR.doors.s316 = d;
      plain({
        obj: leaf, range: 3.2, door: d,
        prompt: function () { return d.open ? '关上 · 316 训练队' : '打开 · 316 训练队'; },
        use: function () { toggleDoor(d); }
      });
    })();
    // 玻璃隔断 + 「别撞我!!!我是玻璃」贴纸（照片 P10/P11：走廊侧一整面玻璃墙）
    const warnMat = new THREE.MeshBasicMaterial({ map: TEX.glassWarn, transparent: true, side: THREE.DoubleSide });
    function glassPanel(px, w, sticker) {
      const pz = CZ1 + 0.13;                        // 贴在走廊一侧墙面
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.35),
        new THREE.MeshStandardMaterial({
          color: 0xbfd2d8, roughness: 0.08, metalness: 0.1,
          transparent: true, opacity: 0.18, side: THREE.DoubleSide
        }));
      gl.position.set(px, 1.175, pz); add(gl);
      box(w + 0.06, 0.06, 0.06, px, 2.38, pz, M.frameWhite, { uv: false, cast: false });
      box(w + 0.06, 0.06, 0.06, px, 0.05, pz, M.frameWhite, { uv: false, cast: false });
      for (const sx of [-w / 2, w / 2]) box(0.06, 2.4, 0.06, px + sx, 1.2, pz, M.frameWhite, { uv: false, cast: false });
      if (sticker) {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), warnMat);
        st.position.set(px, 1.35, pz + 0.035); add(st);
      }
    }
    glassPanel(-48.05, 0.6, true);
    glassPanel(-47.05, 0.6, false);
    [[-45.75, 1.1], [-44.55, 1.1], [-43.35, 1.1], [-42.15, 1.1]].forEach(function (gp, i) {
      glassPanel(gp[0], gp[1], i % 2 === 0);
    });
    // 玻璃隔断上补充红色小方牌贴纸（保留原有「别撞我」贴纸，不重叠）
    const redGlassMat = redGlassStickerMat('glass');
    const redSafeMat = redGlassStickerMat('safe');
    for (const sp of [[-47.05, 1.48, redGlassMat], [-44.55, 1.52, redSafeMat], [-42.15, 1.48, redGlassMat], [-48.05, 1.88, redSafeMat], [-43.35, 1.88, redGlassMat]]) {
      const rst = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.20), sp[2]);
      rst.position.set(sp[0], sp[1], CZ1 + 0.17); rst.renderOrder = 3; add(rst);
    }
    const plate316 = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17),
      new THREE.MeshStandardMaterial({ map: TEX.plate('316', '训练队'), roughness: 0.6 }));
    plate316.position.set(-41.3, 1.55, CZ1 + 0.06); add(plate316);
    const s316 = flat('316 训练队', 1.35, 0.3, '#1f4f7a');
    s316.position.set(-41.3, 2.56, CZ1 + 0.135); add(s316);

    /* 训练室碰撞盒：x 跟着房间平移；z 不镜像（房间已移出 mirror3），
       所以从待镜像区间里排除，避免被收尾循环二次翻转。 */
    const col316End = CUR.colliders.length;
    for (let ci = col316Start; ci < col316End; ci++) {
      const cc = CUR.colliders[ci];
      const nx1 = -cc.maxX - 26.4, nx2 = -cc.minX - 26.4;
      const nz1 = -cc.maxZ, nz2 = -cc.minZ;
      cc.minX = nx1; cc.maxX = nx2; cc.minZ = nz1; cc.maxZ = nz2;
    }
    // 训练室不经过 mirror3 的 traverse，单面 Plane 改成双面避免从室内/走廊某侧看不见
    room316Group.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      const ds = function (m) { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
      o.material = Array.isArray(o.material) ? o.material.map(ds) : ds(o.material);
    });
    CUR.group = mirror3;   // 后续 314 等房间继续走镜像

    /* =======================================================
       314 活动室 —— 留在走廊西端北侧
       ======================================================= */
    shell(-48.4, -42.8, SZ1, SB2, 'n', M.woodFloor);
    // 木格栅墙（北墙电视背景 + 东墙局部）
    const slatMat = new THREE.MeshStandardMaterial({ map: TEX.slat, roughness: 0.72 });
    const sp1 = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.22), slatMat);
    sp1.position.set(-45.2, 1.66, SZ1 + 0.135); add(sp1);
    const sp2 = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.22), slatMat);
    sp2.rotation.y = -Math.PI / 2; sp2.position.set(-42.86, 1.66, 7.25); add(sp2);
    box(4.0, 0.1, 0.05, -45.2, 0.05, SZ1 + 0.16, M.white, { uv: false, cast: false });
    box(0.05, 0.1, 2.3, -42.84, 0.05, 7.25, M.white, { uv: false, cast: false });

    // 两张白色圆桌（黑色折叠腿）+ 8 把粉红椅子
    foldingRound(-46.2, 4.3, 0.78);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      banquetChair(-46.2 + Math.cos(a) * 1.3, 4.3 + Math.sin(a) * 1.3, -a + Math.PI / 2, M.chairPink);
    }

    // 南窗下的长条折叠桌 + 白色收纳箱
    foldingLong(-45.7, 7.95, 2.6, 0.72);
    for (const bx of [-46.7, -45.7, -44.7]) {
      box(0.5, 0.34, 0.38, bx, 0.17, 7.9, M.white, { unit: 0.5, collide: true });
      box(0.52, 0.03, 0.4, bx, 0.35, 7.9, M.frameWhite, { uv: false, cast: false });
    }

    // 深色木纹吧台（东墙）
    box(0.6, 0.98, 2.6, -43.18, 0.49, 6.1, M.white, { unit: 0.8, collide: true });
    box(0.7, 0.08, 2.72, -43.14, 1.02, 6.1, M.barTop, { unit: 1.0 });
    for (let i = 0; i < 4; i++) box(0.02, 0.9, 0.02, -43.49, 0.47, 5.05 + i * 0.7, M.partition, { uv: false, cast: false });
    box(0.5, 0.05, 2.2, -43.2, 0.985, 6.1, M.cream, { uv: false, cast: false });
    // 吧台上的水壶 / 纸杯
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.24, 10), M.steel);
    kettle.position.set(-43.25, 1.19, 5.2); add(kettle);
    const cups = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.1, 10), M.white);
    cups.position.set(-43.25, 1.12, 5.9); add(cups);

    // 电视 + 移动支架（北墙格栅前）
    box(1.78, 1.02, 0.06, -44.35, 1.64, SZ1 + 0.32, M.black, { uv: false });
    const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.94),
      new THREE.MeshBasicMaterial({ color: 0x121820 }));
    tvScr.position.set(-44.35, 1.64, SZ1 + 0.355); add(tvScr);
    for (const sx of [-0.52, 0.52]) box(0.07, 1.0, 0.07, -44.35 + sx, 1.1, SZ1 + 0.34, M.black, { uv: false });
    box(1.3, 0.06, 0.42, -44.35, 0.6, SZ1 + 0.38, M.black, { uv: false });
    box(1.36, 0.05, 0.5, -44.35, 0.08, SZ1 + 0.4, M.black, { uv: false });
    for (const sx of [-0.55, 0.55]) for (const sz of [-0.15, 0.15]) {
      const wl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 8), M.dark);
      wl.rotation.z = Math.PI / 2; wl.position.set(-44.35 + sx, 0.04, SZ1 + 0.4 + sz); add(wl);
    }

    // 靠墙立着的圆桌面 + 叠放的椅子
    for (let i = 0; i < 2; i++) {
      const g2 = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.67, 0.67, 0.05, 24), M.dark);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.63, 0.052, 24), M.woodDesk);
      face.position.y = 0.002;
      g2.add(rim); g2.add(face);
      g2.rotation.z = Math.PI / 2 - 0.09;
      g2.position.set(-43.02 + i * 0.07, 0.68, 7.72 - i * 0.11);
      add(g2);
    }
    for (let i = 0; i < 4; i++) {
      banquetChair(-43.25, 2.35 + i * 0.34, -Math.PI / 2, M.chairPink);
    }

    // 西墙白色储物柜（矮柜，带把手）
    for (const cz of [2.6, 3.7]) {
      box(0.46, 0.92, 0.95, -48.12, 0.46, cz, M.white, { unit: 0.7, collide: true });
      box(0.48, 0.04, 0.99, -48.1, 0.94, cz, M.frameWhite, { uv: false });
      for (const dx of [-0.06, 0.06]) {
        const h = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.12), M.metalLight);
        h.position.set(-47.88, 0.66, cz + dx); add(h);
      }
    }

    // 窗下暖气片
    for (const wx of [-46.6, -44.4]) {
      box(1.0, 0.5, 0.13, wx, 0.42, SB2 - 0.24, M.white, { unit: 0.5, collide: true });
      for (let i = 0; i < 7; i++) box(0.03, 0.42, 0.03, wx - 0.42 + i * 0.14, 0.42, SB2 - 0.31, M.frameWhite, { uv: false, cast: false });
    }

    // 南墙 / 西墙的窗（夜里是深色玻璃）+ 窗帘
    const nightGlass = new THREE.MeshBasicMaterial({ color: 0x1b2730, side: THREE.DoubleSide });
    for (const wx of [-46.6, -44.4]) {
      const wg = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.5), nightGlass);
      wg.position.set(wx, 1.8, SB2 - 0.13); add(wg);
      box(1.8, 0.07, 0.1, wx, 2.56, SB2 - 0.1, M.frameWhite);
      box(1.8, 0.07, 0.1, wx, 1.04, SB2 - 0.1, M.frameWhite);
      box(0.07, 1.55, 0.1, wx - 0.87, 1.8, SB2 - 0.1, M.frameWhite);
      box(0.07, 1.55, 0.1, wx + 0.87, 1.8, SB2 - 0.1, M.frameWhite);
      box(0.05, 1.5, 0.08, wx, 1.8, SB2 - 0.1, M.frameWhite);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.4, 8), M.metalLight);
      rod.rotation.z = Math.PI / 2; rod.position.set(wx, 2.66, SB2 - 0.18); add(rod);
      for (const s of [-1, 1]) {
        const cur = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.9), M.curtainMauve);
        cur.position.set(wx + s * 1.0, 1.7, SB2 - 0.2); add(cur);
      }
    }
    for (const wz of [3.4, 6.2]) {
      const wg = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), nightGlass);
      wg.rotation.y = Math.PI / 2; wg.position.set(-48.26, 1.8, wz); add(wg);
      box(0.1, 0.07, 1.6, -48.24, 2.5, wz, M.frameWhite);
      box(0.1, 0.07, 1.6, -48.24, 1.1, wz, M.frameWhite);
      box(0.1, 1.4, 0.07, -48.24, 1.8, wz - 0.8, M.frameWhite);
      box(0.1, 1.4, 0.07, -48.24, 1.8, wz + 0.8, M.frameWhite);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.2, 8), M.metalLight);
      rod.rotation.x = Math.PI / 2; rod.position.set(-48.16, 2.62, wz); add(rod);
      for (const s of [-1, 1]) {
        const cur = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.9), M.curtainMauve);
        cur.rotation.y = Math.PI / 2;
        cur.position.set(-48.14, 1.7, wz + s * 0.95); add(cur);
      }
    }

    // 天花板纸花串 + 吊顶边 + 筒灯
    garland(-47.9, 2.5, -43.2, 2.5, 2.98, 0.42);
    garland(-47.9, 4.7, -43.2, 4.7, 2.98, 0.46);
    garland(-47.9, 6.9, -43.2, 6.9, 2.98, 0.4);
    garland(-47.8, 2.6, -47.8, 6.8, 2.98, 0.36);
    box(5.0, 0.18, 0.3, -45.6, 3.29, SZ1 + 0.28, M.white, { uv: false, cast: false });
    box(5.0, 0.18, 0.3, -45.6, 3.29, SB2 - 0.28, M.white, { uv: false, cast: false });
    box(0.3, 0.18, 6.4, -48.1, 3.29, 5.0, M.white, { uv: false, cast: false });
    box(0.3, 0.18, 6.4, -43.1, 3.29, 5.0, M.white, { uv: false, cast: false });
    for (const lx of [-47.2, -45.6, -44.0]) for (const lz of [3.2, 5.4, 7.4]) {
      const dl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12),
        new THREE.MeshBasicMaterial({ color: 0xf4efe0 }));
      dl.position.set(lx, 3.32, lz); add(dl);
    }
    tube(-46.4, 3.2, 3.4, { w: 1.6, on: false, flick: 0.2, base: 1.1 });
    tube(-44.4, 3.2, 6.2, { w: 1.6, on: false, flick: 0.2, base: 1.1 });

    CUR.doors.s314 = makeDoor({
      x: -47.4, z: CZ2, ry: 0, w: 1.0, key: 's314', mat: M.white,
      label: '314 活动室', name: '314', sub: '活动室', swing: -1.5
    });
    const plate314 = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17),
      new THREE.MeshStandardMaterial({ map: TEX.plate('314', '活动室'), roughness: 0.6 }));
    plate314.position.set(-46.9, 1.55, CZ2 - 0.06); plate314.rotation.y = Math.PI; add(plate314);
    const s314 = flat('314 活动室', 1.35, 0.3, '#1f4f7a');
    s314.position.set(-46.9, 2.56, CZ2 - 0.135); s314.rotation.y = Math.PI; add(s314);

    /* ---- 西楼梯口的消火栓 / 地上的书包（照片里的细节） ---- */
    box(1.05, 1.15, 0.28, -44.6, 1.25, CZ1 + 0.16, M.red, { unit: 0.7, collide: true });
    const hyd = flat('消火栓', 0.62, 0.16, '#8e2118');
    hyd.position.set(-44.6, 1.55, CZ1 + 0.31); add(hyd);
    // 旁边那根红色立管
    const redPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), M.red);
    redPipe.position.set(-44.0, 1.6, CZ1 + 0.14); add(redPipe);
    // 书包
    const bag = new THREE.Group(); bag.position.set(-41.25, 0, 3.15); add(bag);
    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.24), M.dark);
    bagBody.position.y = 0.21; bagBody.castShadow = true; bag.add(bagBody);
    const bagFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.05), M.white);
    bagFront.position.set(0, 0.2, 0.13); bag.add(bagFront);
    for (const sx of [-0.1, 0.1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.36, 0.03), M.dark);
      strap.position.set(sx, 0.24, -0.13); bag.add(strap);
    }

    /* ---- 走廊尽头的窗 + 暖气片 + 小心地滑牌（照片里的端景） ---- */
    const endGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.5),
      new THREE.MeshBasicMaterial({ color: 0x24323a, side: THREE.DoubleSide }));
    endGlass.rotation.y = Math.PI / 2;
    endGlass.position.set(-48.26, 1.78, 0);
    add(endGlass);
    box(0.1, 0.08, 1.9, -48.24, 2.57, 0, M.greenFrame || M.frameWhite);
    box(0.1, 0.08, 1.9, -48.24, 1.01, 0, M.greenFrame || M.frameWhite);
    box(0.1, 1.58, 0.08, -48.24, 1.79, -0.91, M.greenFrame || M.frameWhite);
    box(0.1, 1.58, 0.08, -48.24, 1.79, 0.91, M.greenFrame || M.frameWhite);
    box(0.1, 1.56, 0.05, -48.24, 1.79, 0, M.greenFrame || M.frameWhite);
    box(0.1, 0.05, 1.7, -48.24, 1.79, 0, M.greenFrame || M.frameWhite);
    box(0.26, 0.06, 1.96, -48.2, 0.97, 0, M.white, { unit: 0.6 });
    // 暖气片
    box(0.16, 0.52, 1.05, -48.2, 0.4, 0, M.white, { unit: 0.5, collide: true });
    for (let i = 0; i < 7; i++) box(0.03, 0.44, 0.03, -48.12, 0.4, -0.42 + i * 0.14, M.frameWhite, { uv: false, cast: false });
    // A 字小心地滑牌
    const wetMat = new THREE.MeshBasicMaterial({ map: TEX.wetFloor, side: THREE.DoubleSide });
    for (const sd of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.58), wetMat);
      p.position.set(-47.35, 0.3, 0.92 + sd * 0.1);
      p.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.rotation.x = -sd * 0.24;
      add(p);
    }
    // 走廊里的红色火警盒
    for (const fp of [[-43.2, CZ1 + 0.17], [6.4, CZ2 - 0.17]]) {
      box(0.2, 0.24, 0.09, fp[0], 1.62, fp[1], M.red, { uv: false, collide: false });
      const led = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.025),
        new THREE.MeshBasicMaterial({ color: 0xe23a2a }));
      led.position.set(fp[0], 1.7, fp[1] + (fp[1] > 0 ? -0.05 : 0.05));
      if (fp[1] > 0) led.rotation.y = Math.PI;
      add(led);
    }

    /* ---- 剧情触发 ---- */
    // 楼梯口触发器留在走廊原位；316 门口事件跟着训练室搬到东端北侧
    CUR.triggers.push({ x: -39.8, z: 1.0, r: 2.2, once: true, fn: () => G.stairEvent3F() });
    CUR.triggers.push({ x: 11.2, z: 0.4, r: 2.4, once: true, fn: () => G.stairEvent3F() });
    CUR.triggers.push({ x: 14.9, z: 0.5, r: 1.5, once: true, fn: () => G.classDoorEvent() });

    // 楼梯落点不变（楼梯没动）
    CUR.spawn = { x: -39.8, z: 2.6, yaw: 0, pitch: 0 };

    /* ---- 镜像收尾 ---- */
    CUR.group = hallGroup;
    // 房间碰撞盒沿 z 翻到对面（走廊碰撞盒、已搬到北侧的训练室保持不动）
    for (let i = roomColBase; i < CUR.colliders.length; i++) {
      if (i >= col316Start && i < col316End) continue;
      const c = CUR.colliders[i];
      const lo = c.minZ, hi = c.maxZ;
      c.minZ = -hi; c.maxZ = -lo;
    }

    /* ---- 楼梯口拓宽区：活动室角已按需求移除，保持楼梯平台空敞 ---- */

    // scale.z = -1 会把单面 plane 翻成背面、文字贴图左右镜像；
    // 逐物体克隆材质改双面，并把 canvas 文字贴图水平翻转回来。
    mirror3.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      const cloneMat = function (m) {
        const c = m.clone();
        c.side = THREE.DoubleSide;
        if (c.map && c.map.isCanvasTexture) {
          const t = c.map.clone();
          t.wrapS = THREE.RepeatWrapping;
          t.repeat.x = -1;
          t.offset.x = 1;
          t.needsUpdate = true;
          c.map = t;
        }
        return c;
      };
      o.material = Array.isArray(o.material)
        ? o.material.map(cloneMat)
        : cloneMat(o.material);
    });
  }

  /* =======================================================
     4F —— 电脑房 / 心理活动室
     ======================================================= */
  function build4F() {
    CUR = newFloor(4);

    const rooms = [
      { key: 'r414', num: '414', x1: 2.6, x2: 13.8, d1: 3.0, d2: 12.7 },
      { key: 'r411', num: '411', x1: -8.8, x2: 2.4, d1: -8.4, d2: 1.3 },
      { key: 'r410', num: '410', x1: -20.2, x2: -9.0, d1: -19.8, d2: -10.1 },
      { key: 'r409', num: '409', x1: -31.6, x2: -20.4, d1: -31.2, d2: -21.5 },
      { key: 'r408', num: '408', x1: -37.6, x2: -31.8, d1: -37.2, d2: -32.9, psyche: true },
      { key: 'r407', num: '407', x1: -49.0, x2: -37.8, d1: -48.6, d2: -38.9 }
    ];

    const openings = [];
    rooms.forEach(r => {
      openings.push({ x1: r.d1, x2: r.d1 + 0.95 });
      if (r.d2 !== null && r.d2 !== undefined) openings.push({ x1: r.d2, x2: r.d2 + 0.95 });
    });
    corridor({ x1: -49.4, openings: openings, southOpenings: [{ x1: 3.0, x2: 4.0 }, { x1: 6.6, x2: 7.6 }] });
    toiletBlock();

    rooms.forEach(r => {
      const cx0 = (r.x1 + r.x2) / 2;
      slab(r.x1, RZ1, r.x2, RZ2, M.floorLab, 0);
      slab(r.x1, RZ1, r.x2, RZ2, M.ceil, WALL_H, true);
      wall(r.x1, RZ1, r.x2, RZ1);
      wall(r.x1, RZ1, r.x1, RZ2);
      wall(r.x2, RZ1, r.x2, RZ2);

      // 空调（北墙）
      box(0.92, 0.28, 0.22, cx0 + 1.4, 2.92, RZ1 + 0.15, M.white, { unit: 0.6 });

      if (!r.psyche) {
        const isTV = (r.num === '414');

        if (isTV) {
          // 414：电视墙 + 国旗 + 音响 + 柜机
          box(3.3, 1.86, 0.07, cx0, 2.05, RZ1 + 0.09, M.black, { uv: false });
          const tv = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.75), M.monitor);
          tv.position.set(cx0, 2.05, RZ1 + 0.135); add(tv);
          const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), M.flag);
          fl.position.set(cx0 - 3.0, 2.62, RZ1 + 0.11); add(fl);
          for (const sx of [-2.45, 2.45]) {
            box(0.18, 0.26, 0.16, cx0 + sx, 2.62, RZ1 + 0.15, M.dark, { uv: false });
          }
          box(0.48, 1.9, 0.52, cx0 + 3.6, 0.95, RZ1 + 0.38, M.white, { unit: 0.5, collide: true });
        } else {
          const bw = Math.min(6.2, Math.max(1.8, r.x2 - r.x1 - 1.8));
          const bd = new THREE.Mesh(new THREE.PlaneGeometry(bw, 1.05), M.board);
          bd.position.set(cx0, 1.95, RZ1 + 0.12); add(bd);
          const bz0 = new THREE.Mesh(new THREE.PlaneGeometry(bw + 0.1, 0.05), M.metalLight);
          bz0.position.set(cx0, 2.5, RZ1 + 0.09); add(bz0);
        }

        // 机位：木桌 + 侧板 + 木椅
        const ncol = 5;
        const cw = 1.6;
        const nrow = 4;
        const hasPf = (r.num === '409' || r.num === '410');
        const z0 = hasPf ? RZ1 + 2.6 : RZ1 + 1.8;
        for (let row = 0; row < nrow; row++) {
          for (let c = 0; c < ncol; c++) {
            const mx = cx0 + (c - (ncol - 1) / 2) * cw, mz = z0 + row * 1.6;
            box(0.95, 0.05, 0.6, mx, 0.75, mz, M.deskWood, { unit: 0.8 });
            box(0.05, 0.72, 0.6, mx - 0.47, 0.36, mz, M.deskWood, { uv: false });
            box(0.05, 0.72, 0.6, mx + 0.47, 0.36, mz, M.deskWood, { uv: false });
            box(0.50, 0.31, 0.04, mx, 1.03, mz - 0.12, M.black, { uv: false });
            const scr0 = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.27), M.monitor);
            scr0.position.set(mx, 1.03, mz - 0.095); add(scr0);
            box(0.06, 0.2, 0.06, mx, 0.86, mz - 0.1, M.dark, { uv: false });
            box(0.32, 0.32, 0.32, mx + 0.3, 0.18, mz - 0.02, M.dark, { unit: 0.4, collide: true });
            chairWood(mx, mz + 0.56);
          }
        }

        for (const lz of [RZ1 + 2.6, RZ1 + 5.6]) {
          for (const dxl of [-2.4, 2.4]) tube(cx0 + dxl, 2.92, lz, { w: 1.3, on: false, flick: 0.5 });
        }

        // 409 / 410：讲台台阶（黄黑警示条）+ 讲桌
        if (r.num === '409' || r.num === '410') {
          const pw = r.x2 - r.x1 - 0.7;
          box(pw, 0.16, 1.5, cx0, 0.08, RZ1 + 1.0, M.stone, { unit: 0.6, collide: true });
          box(pw, 0.05, 0.06, cx0, 0.17, RZ1 + 0.27, M.hazard, { uv: false });
          box(1.35, 0.72, 0.62, cx0, 0.52, RZ1 + 1.15, M.deskWood, { unit: 0.8, collide: true });
          box(0.5, 0.32, 0.04, cx0, 0.98, RZ1 + 0.86, M.black, { uv: false });
          const scr9 = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28), M.monitor);
          scr9.position.set(cx0, 0.98, RZ1 + 0.835); add(scr9);
        }
      } else {

        // 心理咨询室：只有门，进不去
        box(1.2, 0.75, 0.8, cx0, 0.38, RZ1 + 0.9, M.deskWood, { unit: 0.8, collide: true });
        const posterP = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), M.posterSC);
        posterP.position.set(cx0 + 1.6, 1.8, RZ1 + 0.13); add(posterP);
      }

      CUR.doors[r.key + 'a'] = makeDoor({
        x: r.d1, z: RZ2, ry: 0, w: 0.95, key: r.key + 'a',
        label: r.num + (r.psyche ? ' 心理咨询室' : ' 机房'), name: r.num,
        sub: r.psyche ? '心理' : '机房', swing: 1.5,
        locked: !!r.psyche,
        lockedHint: r.psyche ? '408 心理咨询室锁着。门缝里透出一点光。' : null
      });
      if (r.d2 !== null && r.d2 !== undefined) {
        CUR.doors[r.key + 'b'] = makeDoor({
          x: r.d2, z: RZ2, ry: 0, w: 0.95, key: r.key + 'b',
          label: r.num + (r.psyche ? ' 心理咨询室' : ' 机房'), name: r.num,
          sub: r.psyche ? '心理' : '机房', swing: -1.5,
          locked: !!r.psyche,
          lockedHint: r.psyche ? '408 的另一扇门，也锁着。' : null
        });
      }
    });

    /* ---- 414 主控台 + 大门钥匙 ---- */
    box(1.7, 0.06, 0.8, 11.0, 0.74, RZ1 + 1.1, M.deskWood, { unit: 0.8 });
    box(1.6, 0.7, 0.72, 11.0, 0.36, RZ1 + 1.1, M.deskWood, { unit: 0.8 });
    box(0.5, 0.32, 0.04, 11.0, 1.02, RZ1 + 0.78, M.black, { uv: false });
    const mScr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28), M.monitor);
    mScr.position.set(11.0, 1.02, RZ1 + 0.755); add(mScr);

    const keyMesh = makeKey(11.0, 0.79, RZ1 + 1.15);
    keyMesh.visible = false; add(keyMesh);
    const keyRec = item(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.05), M.cream), {
      prompt: () => (G.state.key ? '空抽屉' : '拉开主控台抽屉'),
      range: 2.6,
      use: () => {
        if (G.state.key) { G.say('抽屉空了。', 2000); return; }
        keyMesh.visible = true;
        G.say('抽屉里躺着一把黄铜钥匙，标签写着：<em>大门 · 主锁</em>。', 4200);
        keyRec.prompt = () => (G.state.key ? null : '拿走 大门钥匙');
        keyRec.use = () => { detach(keyMesh); G.pickup('key'); };
      }
    });
    keyRec.obj.position.set(11.0, 0.70, RZ1 + 1.45);

    const can414 = makeMonsterCan(5.34, 0.845, -3.95, 0);
    const recCan414 = item(can414, {
      range: 2.4, prompt: () => '拾取 魔爪',
      use: function () { recCan414.hidden = true; detach(can414); G.pickup('monster'); }
    });

    CUR.triggers.push({ x: 11.2, z: 0.4, r: 2.4, once: true, fn: () => G.stairEvent4F() });
    CUR.triggers.push({ x: 5.5, z: 0.0, r: 2.2, once: true, fn: () => G.floor4Event() });

    CUR.spawn = { x: 11.2, z: 1.0, yaw: -1.5, pitch: 0 };
  }

  /* =======================================================
     1F —— 烹饪实训室 / 门厅 / 大门
     ======================================================= */
  function build1F() {
    CUR = newFloor(1);
    corridor({ openings: [{ x1: -9.0, x2: -8.1 }], southGap: { x1: 3.5, x2: 5.7, h: 1.0 } });

    /* ---- 烹饪实训室 ---- */
    slab(RX1, RZ1, RX2, RZ2, M.concrete, 0);
    slab(RX1, RZ1, RX2, RZ2, M.ceil, WALL_H, true);
    wall(RX1, RZ1, RX2, RZ1);
    wall(RX1, RZ1, RX1, RZ2);
    wall(RX2, RZ1, RX2, RZ2);
    wall(RX1, RZ2, -9.0, RZ2);
    wall(-8.1, RZ2, RX2, RZ2);

    // 不锈钢操作台
    for (let r = 0; r < 3; r++) {
      const tz = -7.6 + r * 2.4;
      box(6.2, 0.08, 0.9, -5.0, 0.9, tz, M.steel, { unit: 0.9, collide: true });
      box(6.0, 0.8, 0.8, -5.0, 0.5, tz, M.steel, { unit: 0.9 });
      for (let k = 0; k < 3; k++) {
        const bx = -7.2 + k * 2.2;
        box(0.7, 0.06, 0.5, bx, 0.96, tz, M.dark, { uv: false });
        for (let i = 0; i < 4; i++) {
          const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), M.metalLight);
          burner.position.set(bx - 0.2 + (i % 2) * 0.4, 1.0, tz - 0.12 + Math.floor(i / 2) * 0.24);
          add(burner);
        }
      }
    }
    // 抽油烟罩
    box(6.6, 0.5, 1.1, -5.0, 2.7, -7.0, M.steel, { unit: 1.0 });
    box(6.6, 0.5, 1.1, -5.0, 2.7, -4.6, M.steel, { unit: 1.0 });

    // 保险丝（操作台靠西侧过道一端的前沿台面空档，避开电磁炉与台面下实心柜体）
    const f3 = makeFuse(-7.85, 0.979, -4.92, 0.2);
    const recF3 = item(f3, {
      prompt: () => '拾取 保险丝', range: 2.6,
      use: () => { recF3.hidden = true; detach(f3); G.pickup('fuse'); G.say('操作台边沿放着一根保险丝，铜丝还是亮的。<br>手上全是油。', 4200); }
    });
    const canCook = makeMonsterCan(-7.85, 1.01, -5.48, -Math.PI / 2);
    const recCanCook = item(canCook, {
      range: 2.4, prompt: () => '拾取 魔爪',
      use: function () { recCanCook.hidden = true; detach(canCook); G.pickup('monster'); }
    });

    CUR.doors.cooking = makeDoor({
      x: -9.0, z: RZ2, ry: 0, w: 0.9, key: 'cooking',
      label: '烹饪实训室', name: '烹饪', sub: '中餐 · 西点', swing: 1.5
    });

    for (const lx of [-7.4, -3.6]) tube(lx, 2.9, -6.0, { w: 1.2, on: false, flick: 0.4 });

    /* ---- 门厅（就是走廊东段，靠大门） ---- */
    // 配电箱
    const pb = new THREE.Group(); pb.position.set(1.6, 0, CZ1 + 0.22); add(pb);
    const pbBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.22), M.metal);
    pbBody.position.y = 1.5; pb.add(pbBody);
    const slots = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x22262a }));
      s.position.set(-0.2 + i * 0.2, 1.62, 0.13); pb.add(s);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x5a1a14 }));
      led.position.set(-0.2 + i * 0.2, 1.82, 0.13); pb.add(led);
      slots.push({ slot: s, led });
    }
    plain({
      obj: pb, range: 2.8,
      prompt: () => (G.state.power ? '总闸 · 已通电' : '安装保险丝 · 配电箱 (' + G.state.fuse + '/3)'),
      use: () => G.installFuse(slots)
    });

    // 大门
    const gx = 4.6;
    const gateL = makeDoor({
      x: gx - 1.1, z: CZ2, ry: 0, w: 1.1, h: 2.4, key: 'gateL',
      label: '学校大门', mat: M.steel, win: false, swing: 1.4, locked: true,
      lockedHint: '电子锁没有反应 —— 这栋楼还没通电。'
    });
    const gateR = makeDoor({
      x: gx + 1.1, z: CZ2, ry: Math.PI, w: 1.1, h: 2.4, key: 'gateR',
      label: '学校大门', mat: M.steel, win: false, swing: -1.4
    });
    gateR.locked = false;
    const last = CUR.interacts[CUR.interacts.length - 1];
    last.prompt = () => null; last.use = () => { };
    CUR.doors.gate = { left: gateL, right: gateR };
    CUR.doors.openGate = function () { };

    // 门外雾
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(12 - i * 2, 8 - i),
        new THREE.MeshBasicMaterial({ map: TEX.mist, transparent: true, opacity: 0.5 - i * 0.12, depthWrite: false }));
      m.position.set(gx, 3.0, CZ2 + 2.4 + i * 1.6); m.rotation.y = Math.PI; add(m);
    }
    const outLight = new THREE.PointLight(0xa9c6f0, 0.9, 14, 1.6);
    outLight.position.set(gx, 2.4, CZ2 + 1.6); add(outLight);

    tube(4.6, 2.9, -0.2, { w: 1.2, on: false, flick: 0.3 });

    CUR.triggers.push({ x: 4.6, z: 0.6, r: 2.4, once: true, fn: () => G.gateEvent() });

    CUR.spawn = { x: 11.2, z: 1.0, yaw: -1.5, pitch: 0 };
  }

  /* ---------------- 道具小模型 ---------------- */
  function makeFlashlight(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.6; g.rotation.z = Math.PI / 2;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.038, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x22262a, metalness: 0.5, roughness: 0.5 }));
    g.add(body);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0x3a4046, metalness: 0.6, roughness: 0.4 }));
    head.position.y = 0.13; g.add(head);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.046, 14),
      new THREE.MeshBasicMaterial({ color: 0xd9d2b0, transparent: true, opacity: 0.5 }));
    lens.position.y = 0.162; lens.rotation.x = -Math.PI / 2; g.add(lens);
    return g;
  }

  function makeFuse(x, y, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; g.rotation.z = 0.12;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0xb9c9c2, transparent: true, opacity: 0.75, roughness: 0.15, emissive: 0x35593d, emissiveIntensity: 1.15 }));
    glass.rotation.z = Math.PI / 2; g.add(glass);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), new THREE.MeshBasicMaterial({ color: 0x8a8a6a }));
    wire.rotation.z = Math.PI / 2; g.add(wire);
    for (const sx of [-0.055, 0.055]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.026, 10), M.metalLight);
      cap.rotation.z = Math.PI / 2; cap.position.x = sx; g.add(cap);
    }
    return g;
  }

  function makeMonsterCan(x, y, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0;
    const bodyM = stdM(0x14171a, 0.3, 0.45);
    const clawM = new THREE.MeshBasicMaterial({ color: 0x45e055 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.14, 14), bodyM);
    body.castShadow = true; body.receiveShadow = true; g.add(body);
    for (const sy of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0336, 0.0336, 0.006, 14), M.metalLight);
      rim.position.y = sy * 0.067; rim.castShadow = true; rim.receiveShadow = true; g.add(rim);
    }
    const tab = new THREE.Mesh(new THREE.TorusGeometry(0.0075, 0.002, 6, 12), M.metalLight);
    tab.rotation.x = Math.PI / 2; tab.position.set(0, 0.0705, 0.003); g.add(tab);
    // 三道绿色爪痕贴在局部 +z 面，ry 朝向由 (sin ry, 0, cos ry) 决定
    const clawX = [-0.0125, 0, 0.0125], clawA = [0.18, 0, -0.18];
    for (let i = 0; i < 3; i++) {
      const xo = clawX[i];
      const zs = Math.sqrt(0.033 * 0.033 - xo * xo) + 0.0012;
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.082, 0.004), clawM);
      cl.position.set(xo, 0.002, zs);
      cl.rotation.y = Math.asin(xo / 0.033);
      cl.rotation.z = clawA[i];
      g.add(cl);
    }
    return g;
  }

  function makeCard(x, y, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; g.rotation.x = -Math.PI / 2;
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.004, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xd8d2bd, roughness: 0.5 }));
    g.add(c);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.005, 0.028), new THREE.MeshStandardMaterial({ color: 0x2b2f38 }));
    stripe.position.z = 0.03; g.add(stripe);
    return g;
  }

  function makeKey(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.1), M.metalLight); g.add(k);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 12), M.metalLight);
    bow.rotation.x = Math.PI / 2; bow.position.z = -0.065; g.add(bow);
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.028), M.metalLight);
    teeth.position.set(0.011, 0, 0.038); g.add(teeth);
    return g;
  }

  /* =======================================================
     楼层管理
     ======================================================= */
  /* ---------------- 连续楼梯井（四层贯通，可以真的走上去） ---------------- */
  function buildShaft(x1, x2) {
    const grp = new THREE.Group();
    scene.add(grp);
    const save = CUR;
    CUR = { n: 0, group: grp, colliders: [], interacts: [], lamps: [], doors: [], triggers: [], fans: [] };

    const W = x2 - x1, cx = (x1 + x2) / 2;
    const TOP = WALL_H * 4;
    const ox = (x1 > 0 ? x2 : x1);           // 靠外墙那侧
    const flip = (x1 < 0);

    // 井壁：东西两侧 + 后墙，一通到顶
    wall(x1, 1.4, x1, 8.6, { h: TOP });
    wall(x2, 1.4, x2, 8.6, { h: TOP });
    wall(x1, 8.6, x2, 8.6, { h: TOP });
    // 井顶
    box(W, 0.2, 7.2, cx, TOP + 0.1, 5.0, M.ceil, { unit: 2 });

    for (let i = 0; i < 4; i++) {
      const L = i * WALL_H;

      // 到达平台（z 1.4~3.4）＝ 这一层的楼梯口地面，铺木地板
      box(W, 0.2, 2.0, cx, L - 0.1, 2.4, M.floor, { unit: 1.2 });
      // 中间休息平台（z 5.8~8.6，高半层，进深约等于跑宽的正方形转弯区）—— 照片里是木地板
      box(W, 0.2, 2.8, cx, L + 1.6, 7.2, M.woodFloor, { unit: 1.6 });

      // 两跑宽度随楼梯井宽度自适应，始终相接、不留缝
      const runW = W / 2 - 0.02;
      // A 跑：西侧，z 3.4→5.8 上升半层
      const ax = x1 + W / 4;
      for (let s2 = 0; s2 < 10; s2++) {
        const z = 3.4 + s2 * 0.24 + 0.12;
        const y = L + (s2 + 1) * 0.17;
        box(runW, 0.17, 0.245, ax, y - 0.085, z, M.stair, { unit: 0.7 });
        // 深灰防滑条（踏面前沿）
        box(runW - 0.04, 0.022, 0.055, ax, y + 0.006, 3.4 + s2 * 0.24 + 0.028, M.nose, { uv: false, cast: false });
      }
      // B 跑：东侧，z 3.4→5.8 下降半层（往上走时是从 5.8 走到 3.4）
      const bx2 = x2 - W / 4;
      for (let s2 = 0; s2 < 10; s2++) {
        const z = 3.4 + s2 * 0.24 + 0.12;
        const y = L + 3.4 - s2 * 0.17;
        box(runW, 0.17, 0.245, bx2, y - 0.085, z, M.stair, { unit: 0.7 });
        box(runW - 0.04, 0.022, 0.055, bx2, y + 0.006, 3.4 + s2 * 0.24 + 0.212, M.nose, { uv: false, cast: false });
      }

      // 小心台阶警示条（两跑最下面三级，和照片一样）
      const warnMat = new THREE.MeshBasicMaterial({ map: TEX.warnTape });
      const warnText = new THREE.MeshBasicMaterial({ map: TEX.warn });
      function warnAt(x, y, z) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(runW - 0.12, 0.17), warnMat);
        w.position.set(x, y + 0.015, z);
        w.rotation.x = -Math.PI / 2;
        add(w);
      }
      // 有字的“小心台阶”贴在踢面上，正面朝下楼梯的人
      function warnFace(x, y, z, ry) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(runW - 0.12, 0.15), warnText);
        w.position.set(x, y, z);
        w.rotation.y = ry;
        add(w);
      }
      for (let s2 = 0; s2 < 3; s2++) {
        warnAt(ax, L + (s2 + 1) * 0.17, 3.4 + s2 * 0.24 + 0.14);
        warnFace(ax, L + (s2 + 1) * 0.17 - 0.085, 3.4 + s2 * 0.24 - 0.004, Math.PI);
        const sb = 9 - s2;
        warnAt(bx2, L + 3.4 - sb * 0.17, 3.4 + sb * 0.24 + 0.11);
        warnFace(bx2, L + 3.4 - sb * 0.17 - 0.085, 3.4 + sb * 0.24 + 0.244, 0);
      }

      /* ---- 不锈钢扶手：中间一道（两跑共用）+ 两侧靠墙一道，立柱落地 ---- */
      const slope = Math.atan2(1.7, 2.4);
      const railLen = Math.hypot(1.7, 2.4) + 0.02;
      function railRun(rx, x0, z0, z1, high) {
        // high(z) = 踏面 + 0.95
        const y0 = high(z0), y1 = high(z1);
        const len = Math.hypot(z1 - z0, y1 - y0) + 0.02;
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 10), M.rail);
        rail.rotation.x = Math.PI / 2 - Math.atan2(y1 - y0, z1 - z0);
        rail.position.set(rx, (y0 + y1) / 2, (z0 + z1) / 2);
        rail.castShadow = true;
        add(rail);
        // 立柱
        for (let p = 0; p <= 4; p++) {
          const z = z0 + (z1 - z0) * (p / 4);
          const yTop = high(z);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.95, 8), M.rail);
          post.position.set(rx, yTop - 0.475, z);
          post.castShadow = true;
          add(post);
          // 柱脚小圆盘
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 10), M.rail);
          cap.position.set(rx, yTop - 0.95, z);
          add(cap);
        }
        // 扶手端头：向下弯的收头（和照片一样）
        for (const zz of [z0, z1]) {
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), M.rail);
          ball.position.set(rx, high(zz), zz);
          add(ball);
          const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.30, 8), M.rail);
          drop.position.set(rx, high(zz) - 0.15, zz);
          add(drop);
          const cap2 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), M.rail);
          cap2.position.set(rx, high(zz) - 0.30, zz);
          add(cap2);
        }
      }
      // A 跑：靠墙（x1） + 中间（x1+W/2）
      railRun(x1 + 0.10, x1, 3.42, 5.78, function (z) { return L + (z - 3.4) / 2.4 * 1.7 + 0.95; });
      railRun(x1 + W / 2 - 0.02, x1, 3.42, 5.78, function (z) { return L + (z - 3.4) / 2.4 * 1.7 + 0.95; });
      // B 跑：中间（x2-W/2） + 靠墙（x2）
      railRun(x2 - W / 2 + 0.02, x2, 3.42, 5.78, function (z) { return L + 3.4 - (z - 3.4) / 2.4 * 1.7 + 0.95; });
      railRun(x2 - 0.10, x2, 3.42, 5.78, function (z) { return L + 3.4 - (z - 3.4) / 2.4 * 1.7 + 0.95; });
      // 休息平台上的水平扶手（贴后墙）+ 支柱
      for (const yy of [L + 1.7 + 0.95]) {
        const hr = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, W - 0.4, 10), M.rail);
        hr.rotation.z = Math.PI / 2;
        hr.position.set(cx, yy, 8.48);
        add(hr);
        for (const px of [cx - W / 2 + 0.4, cx, cx + W / 2 - 0.4]) {
          const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 8), M.rail);
          bp.position.set(px, yy - 0.475, 8.48);
          add(bp);
        }
      }

      // 楼梯底板（从下面看不再是悬空的踏步）
      const soffA = new THREE.Mesh(new THREE.BoxGeometry(runW, 0.1, 3.0), M.concrete);
      soffA.rotation.x = -slope;
      soffA.position.set(ax, L + 0.85 - 0.24, 4.6);
      soffA.receiveShadow = true; add(soffA);
      const soffB = new THREE.Mesh(new THREE.BoxGeometry(runW, 0.1, 3.0), M.concrete);
      soffB.rotation.x = slope;
      soffB.position.set(bx2, L + 3.4 - 0.85 - 0.24, 4.6);
      soffB.receiveShadow = true; add(soffB);

      // 休息平台上的窗（绿色窗框，对着外墙）
      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 1.15), M.greenFrame || M.frameWhite);
      wf.position.set(ox + (flip ? 0.04 : -0.04), L + 2.35, 7.2);
      add(wf);
      const wg = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0),
        new THREE.MeshBasicMaterial({ color: 0x9fc4c0 }));
      wg.position.set(ox + (flip ? 0.1 : -0.1), L + 2.35, 7.2);
      wg.rotation.y = flip ? Math.PI / 2 : -Math.PI / 2;
      add(wg);

      // 楼层标牌
      const sign = flat((i + 1) + 'F', 0.36, 0.24, '#2f6ea8');
      sign.position.set(cx, L + 2.5, 1.5);
      sign.rotation.y = Math.PI;
      add(sign);
    }

    const cols = CUR.colliders.slice();
    CUR = save;
    return cols;
  }

  /* 楼梯井内的地面高度；不在井内返回 null */
  function stairGround(x, z, h) {
    let best = null;
    function push(y) { if (y <= h + 0.6 && (best === null || y > best)) best = y; }
    function one(x1, x2) {
      const half = (x2 - x1) / 2;
      for (let i = 0; i < 4; i++) {
        const L = i * WALL_H;
        if (z >= 1.4 && z <= 3.45 && x >= x1 && x <= x2) push(L);
        if (z >= 5.8 && z <= 8.65 && x >= x1 && x <= x2) push(L + 1.7);
        if (z >= 3.4 && z <= 5.8) {
          if (x >= x1 && x <= x1 + half) push(L + (z - 3.4) / 2.4 * 1.7);
          if (x >= x2 - half && x <= x2) push(L + 3.4 - (z - 3.4) / 2.4 * 1.7);
        }
      }
    }
    if (x >= SX1 - 0.1 && x <= SX2 + 0.1) one(SX1, SX2);
    else if (x >= SW1 - 0.1 && x <= SW2 + 0.1) one(SW1, SW2);
    return best;
  }

  function newFloor(n) {
    const c = {
      n, group: new THREE.Group(), colliders: [], interacts: [],
      lamps: [], doors: [], triggers: [], fans: [], patrols: [], walkabouts: []
    };
    c.group.position.y = (n - 1) * WALL_H;
    scene.add(c.group);
    STATE.floors[n] = c;
    return c;
  }

  const api = {
    floors: STATE.floors,
    colliders: [], interacts: [], lamps: [], doors: [], triggers: [], patrols: [], walkabouts: [],
    current: 2,
    showFloor: function (n) {
      const f = STATE.floors[n];
      if (!f || api.current === n) return;
      for (const k in STATE.floors) STATE.floors[k].group.visible = (Number(k) === n);
      api.current = n;
      api.colliders = f.colliders;
      api.interacts = f.interacts;
      api.lamps = f.lamps;
      api.doors = f.doors;
      api.triggers = f.triggers;
      api.patrols = f.patrols;
      api.walkabouts = f.walkabouts;
      api.spawn = f.spawn;
    },
    setFloor: function (n) {
      const f = STATE.floors[n];
      if (!f) return null;
      for (const k in STATE.floors) STATE.floors[k].group.visible = (Number(k) === n);
      STATE.floors[n].group.visible = true;
      api.current = n;
      api.colliders = f.colliders;
      api.interacts = f.interacts;
      api.lamps = f.lamps;
      api.doors = f.doors;
      api.triggers = f.triggers;
      api.patrols = f.patrols;
      api.walkabouts = f.walkabouts;
      api.spawn = f.spawn;
      return f.spawn;
    },
    tickRigs: function (dt) { if (zhangRig && zhangRig.mixer) zhangRig.mixer.update(dt); },
    toggleDoor: toggleDoor,
    showRewardIPad: function () { if (rewardIPadG && rewardIPadRec) { rewardIPadG.visible = true; rewardIPadRec.hidden = false; rewardIPadRec.taken = false; } },
    hideRewardIPad: function () { if (rewardIPadG && rewardIPadRec) { rewardIPadG.visible = false; rewardIPadRec.hidden = true; rewardIPadRec.taken = true; } },
    zhangPlayTake: function () {
      if (zhangRig && zhangRig.take) zhangRig.take.reset().fadeIn(0.2).play();
    },
    setZhangMode: function (mode) {
      if (!zhangRig || !zhangRig.mixer) return;
      if (zhangRig._mode === mode) return;
      const next = zhangRig[mode];
      if (!next) return;
      const dur = mode === 'squat' ? 0.45 : 0.3;
      zhangRig._mode = mode;
      if (zhangRig.take) zhangRig.take.fadeOut(dur);
      for (const k of ['sit', 'walk', 'squat']) {
        const a = zhangRig[k];
        if (!a) continue;
        if (a === next) {
          a.setLoop(THREE.LoopRepeat, Infinity);
          a.reset().fadeIn(dur).play();
        } else if (a.isRunning()) {
          a.fadeOut(dur);
        }
      }
    },
    setZhangWalk: function (on) {
      api.setZhangMode(on ? 'walk' : 'sit');
    },
    zhangTakeCoffee: function () {
      const r = zhangRig;
      if (!r || !r.take || r.took) return;
      r.took = true;
      r.take.reset().fadeIn(0.25).play();
      setTimeout(function () {
        if (!r.hand || r.mug) return;
        const mug = new THREE.Group();
        mug.add(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.065, 12), M.white));
        const ear = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 10), M.white);
        ear.position.x = 0.036; mug.add(ear);
        mug.position.set(0, 0.09, 0.01);
        mug.rotation.x = Math.PI / 2;
        r.hand.add(mug);
        r.mug = mug;
      }, 750);
    },
    setPower: function () {
      for (const k in STATE.floors) STATE.floors[k].lamps.forEach(l => { l.on = true; });
    },
    revealKey: function () { },
    stairSpawn: stairSpawn,
    stairGround: stairGround
  };


  /* ---------------- 性能：静态不透明网格按楼层+材质合批（交互物/门/NPC/骨骼/屏幕排除） ---------------- */
  function mergeStaticWorld() {
    scene.updateMatrixWorld(true);
    const MAX_V = 120000;
    for (const k in STATE.floors) {
      const f = STATE.floors[k];
      if (!f.group) continue;
      const excl = new Set();
      (f.interacts || []).forEach(r => { if (r.obj) excl.add(r.obj); });
      (f.doors || []).forEach(d => { if (d.leaf) excl.add(d.leaf); });
      (f.lamps || []).forEach(l => { if (l.tube) excl.add(l.tube); });
      (f.walkabouts || []).forEach(w => {
        if (w.idleG) excl.add(w.idleG);
        if (w.walkG) excl.add(w.walkG);
      });
      function meshCnt(root, cap) {
        let n = 0;
        root.traverse(o => { if (o.isMesh) n++; });
        return n;
      }
      (f.patrols || []).forEach(p => {
        Object.keys(p || {}).forEach(key => {
          const v = p[key];
          if (v && v.isObject3D && v !== f.group && meshCnt(v) <= 300) excl.add(v);
        });
      });
      if (f.pcScreen) excl.add(f.pcScreen);
      if (f.zhangScreenMesh) excl.add(f.zhangScreenMesh);

      const buckets = new Map();
      const toRemove = [];
      const invFloor = f.group.matrixWorld.clone().invert();
      const rel = new THREE.Matrix4();

      function collect(o, pVis) {
        if (excl.has(o) || o.isBone) return;
        const vis = pVis && o.visible !== false;
        if (!vis) return;
        if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) {
          if (!o.visible) return;
          const m = o.material, g = o.geometry;
          if (o.children.length === 0 && m && !Array.isArray(m) && !m.transparent && !m.vertexColors &&
              o.userData.__rec === undefined && o.userData.irec !== true && g && g.attributes && g.attributes.position) {
            rel.multiplyMatrices(invFloor, o.matrixWorld);
            const key = [m.type, m.color ? m.color.getHex() : 0, m.roughness, m.metalness, m.emissive ? m.emissive.getHex() : 0, m.emissiveIntensity, m.map ? m.map.uuid : 0, m.emissiveMap ? m.emissiveMap.uuid : 0, m.side, m.flatShading ? 1 : 0, m.alphaTest || 0, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.renderOrder || 0].join('|');
            if (!buckets.has(key)) buckets.set(key, { mat: m, cast: o.castShadow, rec: o.receiveShadow, ro: o.renderOrder || 0, list: [] });
            buckets.get(key).list.push({ g: g, m: rel.clone() });
            toRemove.push(o);
            return;
          }
          return; // 不合并的 Mesh 不再深入（普通 Mesh 一般无子级；含子级的保留整棵子树不动）
        }
        const ch = o.children.slice();
        for (const c of ch) collect(c, vis);
      }
      collect(f.group, true);

      toRemove.forEach(o => { if (o.parent) o.parent.remove(o); });

      buckets.forEach(bk => {
        let chunk = [];
        function flush() {
          if (!chunk.length) return;
          const built = [];
          let totalV = 0;
          for (const e of chunk) {
            const g0 = e.g.index ? e.g.toNonIndexed() : e.g.clone();
            g0.applyMatrix4(e.m);
            if (!g0.attributes.normal) g0.computeVertexNormals();
            built.push(g0);
            totalV += g0.attributes.position.count;
          }
          const pos = new Float32Array(totalV * 3);
          const nor = new Float32Array(totalV * 3);
          const uv = new Float32Array(totalV * 2);
          let offV = 0;
          for (const g0 of built) {
            const cnt = g0.attributes.position.count;
            pos.set(g0.attributes.position.array, offV * 3);
            nor.set(g0.attributes.normal.array, offV * 3);
            if (g0.attributes.uv) uv.set(g0.attributes.uv.array, offV * 2);
            offV += cnt;
            g0.dispose();
          }
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
          geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          geo.computeBoundingSphere();
          const mesh = new THREE.Mesh(geo, bk.mat);
          mesh.castShadow = bk.cast; mesh.receiveShadow = bk.rec; mesh.renderOrder = bk.ro;
          mesh.matrixAutoUpdate = false;
          f.group.add(mesh);
          chunk = [];
        }
        for (const e of bk.list) {
          const vc = e.g.attributes.position.count * (e.g.index ? e.g.index.count / e.g.attributes.position.count : 1);
          const realV = e.g.index ? e.g.index.count : e.g.attributes.position.count;
          if (chunk.length && sumCount(chunk) + realV > MAX_V) flush();
          chunk.push(e);
        }
        flush();
      });
    }
    function sumCount(arr) {
      let s = 0;
      for (const e of arr) s += e.g.index ? e.g.index.count : e.g.attributes.position.count;
      return s;
    }
  }

  function build(sc, g) {
    scene = sc; G = g; mats();
    build1F(); build2F(); build3F(); build4F();

    // 楼梯井（东 + 西），碰撞体对所有楼层生效
    const cols = buildShaft(SX1, SX2).concat(buildShaft(SW1, SW2));
    for (const k in STATE.floors) {
      for (const c of cols) STATE.floors[k].colliders.push(c);
    }

    // 给所有楼层的交互物挂 __rec
    for (const k in STATE.floors) {
      STATE.floors[k].interacts.forEach(r => { if (r.obj) r.obj.traverse(o => { o.userData.__rec = r; }); });
    }
    mergeStaticWorld();
    api.setFloor(2);
    return api;
  }

  return { build: build };
})();
