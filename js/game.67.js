/* =========================================================
   逃离现代职业技术学校 —— 主程序
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- 渲染基础 ---------------- */
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.localClippingEnabled = true;   // VRM 第一人称藏头用材质裁剪面
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (isTouch) document.body.classList.add('touch');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.3 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030408);
  scene.fog = new THREE.FogExp2(0x060810, 0.058);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.05, 130);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  /* ---------------- 光照 ---------------- */
  const hemi = new THREE.HemisphereLight(0x22324a, 0x05070a, 0.14);
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0x121a26, 0.08);
  scene.add(amb);
  // 窗外的一点冷月光，用来把形体勾出来
  const moon = new THREE.DirectionalLight(0x466494, 0.12);
  moon.position.set(-26, 14, -12);
  scene.add(moon);

  const flashlight = new THREE.SpotLight(0xffe4b8, 0, 32, Math.PI / 6.0, 0.5, 1.2);
  flashlight.position.set(0.24, -0.16, 0);
  flashlight.castShadow = true;
  flashlight.shadow.mapSize.set(isTouch ? 512 : 2048, isTouch ? 512 : 2048);
  flashlight.shadow.camera.near = 0.25;
  flashlight.shadow.camera.far = 26;
  flashlight.shadow.bias = -0.0016;
  flashlight.shadow.radius = 3;
  const flashTarget = new THREE.Object3D();
  flashTarget.position.set(0.06, -0.05, -6);
  camera.add(flashTarget);
  camera.add(flashlight);
  flashlight.target = flashTarget;

  /* ---------------- 状态 ---------------- */
  const state = {
    flashlight: 0, fuse: 0, card: 0, key: 0,
    power: false, installed: 0, gateOpen: false, cabOpen: false,
    scares: 0, clues: 0, mirror: false,
    fuseTaken: false, key316: false, cardUsed: false,
    hintSeen: {}, chopQuest: 0, chopTaken: false, coffeeMade: false, coffeeGiven: false, metZhang: false,
    phone: 0, knowPhonePw: false, phoneUnlocked: false, monster: 0,
    dogQuest: 0, pcLogin: false,
    knowZhangPw: false, zhangPcOpen: false, coffeeHinted: false, yuMet: false,
    ipad: 0, ipadUnlocked: false, zhangToilet: 'none', paper: 0, zhangClue: false,
    wechatPaperMsg: false, wechatNotified: false, ipadReady: false, ipadCutsceneDone: false,
    bossMet: false, mirrorMet: false,
    ing: { powder: 0, ice: 0, milk: 0, tea: 0, melon: 0 }, drink: null
  };

  const EYE = 1.62;
  const EYE_SIT = 1.16;
  function standEyeH() {
    return (window.VRM && VRM.isReady && VRM.isReady() && VRM.getEyeHeight) ? VRM.getEyeHeight() : EYE;
  }
  function curEyeH() {
    return sitting ? (standEyeH() - 0.34) : (standEyeH() - player.crouch * 0.44);
  }
  const BASE_FOV = 68;
  const WALK = 2.6, RUN = 4.8, CROUCH_SPD = 1.35;
  const GRAV = 18.0, ACCEL = 20, DECEL = 28, TURN_ACCEL = 34, AIR_ACCEL = 5;
  const player = {
    pos: new THREE.Vector3(-5.3, 0, -8.2),
    yaw: 0, pitch: 0, bob: 0, bobY: 0, stepAcc: 0,
    stamina: 100, stamRegen: 0, exhausted: false, breathT: 0,
    crouched: false, crouch: 0, running: false, landDip: 0,
    y: 0, vy: 0, g: 3.4,
    vx: 0, vz: 0, hSpeed: 0, onGround: true, jumpCd: 0, roll: 0,
    bobAmp: 0, landVel: 0, gVis: 3.4, runBlend: 0, fov: BASE_FOV,
    airMaxSpd: 4.8, hbT: 0
  };
  let sitting = false;
  let sitReturn = null;
  let heldItem = null;
  let drinkCd = 0, drinkAnimT = -1;
  const hintbarEl = document.getElementById('hintbar');
  const SIT_HINTBAR_TEXT = 'ESC / E 离开座位 · 移动鼠标环顾四周';
  let hintbarOrigHTML = null;

  let mode = 'menu';         // menu | playing | paused | keypad | book | end

  /* ---------------- 设置（灵敏度 / 音效 / 音乐） ---------------- */
  const SETTINGS_KEY = 'xd_set_v1';
  const settings = { sens: 1.25, sfx: 0.8, bgm: 0.7 };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) Object.assign(settings, JSON.parse(raw));
  } catch (e) { }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { }
  }
  function applyAudioSettings() {
    if (!window.Sfx) return;
    if (Sfx.setSfx) Sfx.setSfx(settings.sfx);
    if (Sfx.setBgm) Sfx.setBgm(settings.bgm);
  }
  let world = null;
  let locked = false;
  let kpOpen = false;
  let bkOpen = false;
  let bkIdx = 0;
  let blackoutUntil = 0;
  let shakeAmp = 0;
  let aiming = null;
  let flashOn = false;
  let flashLevel = 0;
  let startTime = 0;

  /* ---------------- DOM ---------------- */
  const ui = {
    hud: document.getElementById('hud'),
    obj: document.getElementById('objText'),
    hints: document.getElementById('hints'),
    prompt: document.getElementById('prompt'),
    cross: document.getElementById('crosshair'),
    sub: document.getElementById('subtitle'),
    flashEl: document.getElementById('flash'),
    start: document.getElementById('screen-start'),
    pause: document.getElementById('screen-pause'),
    end: document.getElementById('screen-end'),
    kp: document.getElementById('keypad'),
    kpDisp: document.getElementById('kpDisp'),
    kpGrid: document.getElementById('kpGrid'),
    fade: document.getElementById('fade'),
    floorTag: document.getElementById('floorTag'),
    stam: document.getElementById('stam')
  };
  const FLOOR_LABEL = { 1: '门厅 · 1F', 2: '210 · 2F', 3: '316 · 3F', 4: '机房 · 4F' };
  const slots = {};
  document.querySelectorAll('.slot').forEach(el => {
    slots[el.dataset.item] = el;
    el.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    el.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (mode === 'playing') useHotbarItem(el.dataset.item);
    });
  });
  const drinkSlotEl = document.getElementById('drinkSlot');
  const drinkCntEl = document.getElementById('drinkCnt');
  if (drinkSlotEl) {
    drinkSlotEl.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    drinkSlotEl.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (mode === 'playing') drinkMonster();
    });
  }

  /* ---------------- 台词 / UI ---------------- */
  let subTimer = 0;
  function say(html, ms) {
    ui.sub.innerHTML = html;
    ui.sub.classList.add('on');
    clearTimeout(subTimer);
    subTimer = setTimeout(() => ui.sub.classList.remove('on'), ms || 4200);
  }
  function setObjective(t) { ui.obj.innerHTML = t; }

  /* ---------------- 左上角线索 ---------------- */
  function addHint(id, html) {
    if (!ui.hints || state.hintSeen[id]) return;
    state.hintSeen[id] = 1;
    const d = document.createElement('div');
    d.className = 'h new';
    d.innerHTML = html;
    ui.hints.appendChild(d);
    ui.hints.classList.add('on');
    while (ui.hints.querySelectorAll('.h').length > 5) {
      const first = ui.hints.querySelector('.h');
      if (first) ui.hints.removeChild(first); else break;
    }
    setTimeout(function () { d.classList.remove('new'); }, 650);
    if (window.Sfx) Sfx.ui();
  }

  /* ---------------- 轻量对话选项浮层 ---------------- */
  let talkOpen = false, talkOpts = [];
  function ensureTalkStyle() {
    if (document.getElementById('talkChoiceStyle')) return;
    const st = document.createElement('style');
    st.id = 'talkChoiceStyle';
    st.textContent = [
      '#talkChoice{position:fixed;inset:0;z-index:55;display:flex;align-items:flex-end;justify-content:center;padding:0 16px 46px;background:rgba(4,6,10,.18);pointer-events:auto;}',
      '#talkChoice.hidden{display:none;}',
      '.tc-card{width:min(640px,94vw);background:rgba(22,20,26,.93);border:1px solid rgba(232,180,200,.32);border-radius:16px;box-shadow:0 24px 70px rgba(0,0,0,.65);color:#f3ecee;padding:18px 22px 14px;backdrop-filter:blur(10px);font-family:inherit;}',
      '.tc-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;}',
      '.tc-name{font-size:13px;letter-spacing:.24em;color:#f0b7cb;font-weight:700;}',
      '.tc-x{appearance:none;border:0;background:rgba(255,255,255,.08);color:#d8cbd0;width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:15px;line-height:1;}',
      '.tc-x:hover{background:rgba(255,255,255,.2);}',
      '.tc-line{font-size:14.5px;line-height:1.85;color:#f3edf0;margin-bottom:14px;max-height:32vh;overflow-y:auto;}',
      '.tc-line em{color:#ffd59a;font-style:normal;}',
      '.tc-opts{display:flex;flex-direction:column;gap:8px;max-height:34vh;overflow-y:auto;}',
      '.tc-opt{appearance:none;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.06);color:#efe8ec;border-radius:10px;padding:10px 13px;text-align:left;font-size:13.5px;line-height:1.5;cursor:pointer;font-family:inherit;transition:background .15s,border-color .15s;}',
      '.tc-opt:hover{background:rgba(224,120,158,.2);border-color:rgba(240,183,203,.5);}',
      '.tc-opt .num{display:inline-block;width:22px;color:#e9a2ba;font-weight:700;}',
      '.tc-foot{margin-top:10px;font-size:11.5px;color:#c8b8c0;letter-spacing:.08em;text-align:right;}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function openTalk(title, html, options) {
    ensureTalkStyle();
    let root = document.getElementById('talkChoice');
    if (!root) {
      root = document.createElement('div');
      root.id = 'talkChoice';
      root.className = 'hidden';
      document.body.appendChild(root);
    }
    talkOpts = (options || []).slice();
    talkOpts.push({ label: '先说到这儿（关闭对话）', close: true });
    talkOpen = true;
    if (mode !== 'dialog') mode = 'dialog';
    let optsHtml = '';
    talkOpts.forEach(function (o, i) {
      optsHtml += '<button class="tc-opt" data-i="' + i + '"><span class="num">' + (i + 1) + '</span>' + o.label + '</button>';
    });
    root.innerHTML =
      '<div class="tc-card"><div class="tc-head"><span class="tc-name">' + title + '</span>' +
      '<button class="tc-x" id="tcCloseX" title="关闭">×</button></div>' +
      '<div class="tc-line">' + html + '</div><div class="tc-opts">' + optsHtml + '</div>' +
      '<div class="tc-foot">点击选项或按数字键 <span style="white-space:nowrap;font-weight:700;color:#f0c3d3;">1-' + talkOpts.length + '</span> · ESC 关闭</div></div>';
    root.classList.remove('hidden');
    root.querySelectorAll('.tc-opt').forEach(function (b) {
      b.onclick = function () { pickTalk(Number(b.dataset.i)); };
    });
    document.getElementById('tcCloseX').onclick = function () { closeTalk(); };
    if (ui.sub) { say(title + '：' + html.replace(/<br\s*\/?>/g, ' '), 7500); ui.sub.classList.remove('on'); }
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function closeTalk(relock) {
    talkOpen = false;
    talkOpts = [];
    const root = document.getElementById('talkChoice');
    if (root) { root.classList.add('hidden'); root.innerHTML = ''; }
    if (mode === 'dialog') {
      mode = 'playing';
      if (relock !== false && !isTouch) { try { canvas.requestPointerLock(); } catch (e) { } }
    }
  }
  function pickTalk(i) {
    if (!talkOpen || !talkOpts[i]) return;
    const o = talkOpts[i];
    if (o.close || !o.act) { closeTalk(); return; }
    Sfx.ui();
    o.act();
  }

  /* ---------------- 卢缪博 / 老张 / 咖啡 ---------------- */
  function takeChopsticks() {
    if (state.chopTaken) { say('已经拿过一次了。', 2200); return; }
    state.chopTaken = true;
    Sfx.pickup();
    say('食堂的一次性筷子，纸套上印着「教师专用」。你拿了一双又放回去了。', 3600);
  }

  function talkLu() {
    if (giveDrink('lu')) return;
    if (state.zhangToilet === 'waiting' || state.zhangToilet === 'needPaper') {
      say('「老张？拉肚子蹲三楼男厕去了，在群里喊了半天送纸。」卢缪博头也没抬。<br>「我座位右手边有包餐巾纸，你拿去给他吧 —— 或者男厕洗手池靠门口的墙上也有卷纸。」', 8600);
      addHint('q_paper', '<b>老张的委托</b>：卢缪博座位右手边有餐巾纸，男厕洗手池旁墙上也有卷纸');
      setObjective('拿纸给三楼男厕 2 号隔间的老张');
      return;
    }
    const luOpts = [
      {
        label: '老张最近是不是又喝咖啡熬夜了？',
        act: function () {
          openTalk('卢缪博', '「一天三杯起步，杯子比他人还精神。」枕头人推了推眼镜，<br>「你真想问他电脑密码的话，给他泡杯热咖啡端过去，他心情好什么都肯说。」', luOpts.slice(0, 2).concat([{ label: '饮料原料都在哪儿？', act: luDrinkHint }]));
        }
      },
      { label: '饮料原料都在哪儿？', act: luDrinkHint }
    ];
    if (isCoffeeDrink(state.drink)) {
      luOpts.push({ label: '把手上的「' + drinkInfo(state.drink).name + '」请他喝', act: function () { closeTalk(true); giveDrink('lu', true); } });
    }
    openTalk('卢缪博', '枕头人把脸从屏幕前转过来，眼镜片反着光：<br>「哟，04。老张今天心情一般，少跟他抬杠。<br>这屋里咖啡、牛奶、茶叶都有，想喝什么自己调。」', luOpts);
  }
  function luDrinkHint() {
    openTalk('卢缪博', '「咖啡机和张赫伦的工位挨着，在张赫伦后面，咖啡粉就在机子边的罐子里。」<br>「学姐工位后面有冰箱和制冰机——牛奶、茶叶、冰块，还有老张偷偷买的<em>魔瓜</em>都在那儿。拿去咖啡机边上能调拿铁、冰美式和奶茶。」', [
      { label: '知道了，谢啦', close: true }
    ]);
  }

  function makeCoffee() {
    if (state.drink) { say('你手里已经端着「' + drinkInfo(state.drink).name + '」了。', 2600); return; }
    if (state.ing.powder > 0) state.ing.powder--;
    state.coffeeMade = true;
    state.drink = 'coffee';
    Sfx.ui();
    say('咖啡机嗡嗡响了一阵，接出小半杯热咖啡。<br>热气往上飘，苦味很正。', 5600);
    addHint('coffee_ready', '咖啡好了：端给老张可以换他电脑密码');
    if (!state.knowZhangPw) setObjective('把咖啡端给老张');
  }

  /* ---------------- 老张拉肚子：316 微信群求送纸 ---------------- */
  function sendZhangPaperMsg() {
    if (state.wechatPaperMsg) return;
    state.wechatPaperMsg = true;
    const grp = IP_CHATS.find(function (c) { return c.name === '316 训练队'; });
    if (grp && !grp.msgs.some(function (m) { return m[1].indexOf('菊花') >= 0; })) {
      grp.msgs.push(['老张', '我的菊花有重大情况，群里是否勇士愿意给我送纸']);
    }
    notifyWechatPaper();
  }

  function notifyWechatPaper() {
    if (!state.wechatPaperMsg || state.wechatNotified || state.phone <= 0 || !state.phoneUnlocked) return;
    if (state.zhangToilet === 'given' || state.zhangToilet === 'returning' || state.zhangToilet === 'done') return;
    state.wechatNotified = true;
    Sfx.notify();
    addHint('wechat_paper', '微信 · 316 训练队群 · 老张：<br>「我的菊花有重大情况，群里是否勇士愿意给我送纸」');
    if (state.paper <= 0) setObjective('去三楼男厕给老张送纸（卢缪博座位右手边 / 男厕洗手池旁墙上）');
    say('手机在兜里震了一下。<br>316 训练队群里，老张发了一条消息：<br>「我的菊花有重大情况，群里是否勇士愿意给我送纸」', 7800);
  }

  function takePaper(kind, obj) {
    if (state.paper > 0) { say('你手里已经有纸了。', 2200); return; }
    state.paper = (kind === 'roll') ? 2 : 1;
    if (obj && obj.parent) obj.parent.remove(obj);
    Sfx.pickup();
    say(kind === 'roll'
      ? '你从洗手池靠门口的墙上扯了几截卷纸，塞进校服兜里。'
      : '你从卢缪博座位右手边拿了一包餐巾纸。<br>—— 希望卢缪博不会发现。', 4200);
    if (state.zhangToilet === 'waiting' || state.zhangToilet === 'needPaper' || state.zhangToilet === 'going') {
      addHint('paper_have', '纸到手了：去三楼男厕 <b>2 号隔间</b>交给老张');
      setObjective('把纸送到三楼男厕 2 号隔间给老张');
    }
  }

  function talkZhang() {
    if (state.zhangToilet === 'given' || state.zhangToilet === 'returning') {
      say('「马上马上，腿都蹲麻了……」隔间里传来冲水声。', 3200);
      return;
    }
    if (state.zhangToilet === 'waiting' || state.zhangToilet === 'needPaper') {
      if (state.paper > 0) {
        const wasRoll = (state.paper === 2);
        state.paper = 0;
        state.zhangToilet = 'given';
        state.zhangClue = true;
        const zw = ((world && world.walkabouts) || []).find(function (w) { return w.key === 'zhang'; });
        if (zw && zw.state === 'toiletWait') zw.t = 5.0;
        Sfx.pickup();
        say('你把' + (wasRoll ? '卷纸' : '餐巾纸') + '从隔间门缝下递了进去。<br>「……谢了！够意思，回头必有重谢！」', 5200);
        addHint('zhang_clue', '老张把<b>离开学校的线索</b>也发到了你手机上（按 <b>T</b> 查看）');
        return;
      }
      state.zhangToilet = 'needPaper';
      Sfx.ui();
      say('隔间里传出老张有气无力的声音：<br>「是 04 吗……完了，拉肚子没带纸，群里喊了半天也没人回。」<br>「卢缪博座位右手边有包餐巾纸，或者门口洗手池靠门口的墙上挂着卷纸，帮我拿点！」', 9600);
      addHint('q_paper', '<b>老张的委托</b>：卢缪博座位右手边有餐巾纸，男厕洗手池旁墙上也有卷纸');
      setObjective('拿纸给三楼男厕 2 号隔间的老张');
      return;
    }
    if (isCoffeeDrink(state.drink)) {
      const dName = drinkInfo(state.drink).name;
      const isMel = state.drink === 'melcoffee';
      state.drink = null;
      state.coffeeGiven = true;
      state.knowZhangPw = true;
      Sfx.pickup();
      if (world && typeof world.zhangTakeCoffee === 'function') { try { world.zhangTakeCoffee(); } catch (e) { } }
      say((isMel ? '老张接过「' + dName + '」，将信将疑喝了一大口：<br>「……什么魔瓜美式，邪门。不过好歹是咖啡。」' : '老张接过' + dName + '，喝了一大口，紧绷的肩膀松了点：<br>「嗯，还是热的提神。」') +
        '<br>「行吧。我电脑密码 <em>316316</em>，别动我别的文件。」<br>他顿了顿，又压低声音：「最近学校里面不太平，你小心一点。」', 10500);
      addHint('zhang_pw', '老张的电脑密码 = <b>316316</b>（最近学校不太平，小心一点）');
      setObjective('解锁老张的电脑');
      return;
    }
    if (state.drink) {
      const dName = drinkInfo(state.drink).name;
      const d = state.drink;
      state.drink = null;
      Sfx.pickup();
      if (world && typeof world.zhangTakeCoffee === 'function') { try { world.zhangTakeCoffee(); } catch (e) { } }
      say('老张看了看你递来的' + dName + '，还是伸手接了：<br>' + zhangOtherDrinkLine(d) +
        (state.knowZhangPw ? '<br>「密码 316316，记住了。最近学校里面不太平，你小心一点。」' : '<br>「想换我电脑密码的话，还是得一杯正经咖啡。」'), 8800);
      return;
    }
    if (!state.metZhang) {
      state.metZhang = true;
      addHint('q_zhang', '<b>老张</b>：「最近学校里面不太平，你小心一点」');
    }
    const zOpts = [
      { label: '张老师，问你一下电脑密码……', act: zhangAskPassword },
      {
        label: '「不太平」是指什么？',
        act: function () {
          openTalk('老张', '「晚上别一个人往四楼机房跑，听见走廊有动静也别凑过去看。」<br>他敲键盘的手停了一下，「最近学校里面不太平，你小心一点。」', [
            { label: '我知道了，谢谢张老师', close: true }
          ]);
        }
      },
      {
        label: '聊聊办公室里的饮料和魔瓜',
        act: function () {
          openTalk('老张', '「咖啡机在张赫伦工位后面，咖啡粉在机子旁边的罐子里。」<br>「牛奶、茶叶、魔瓜在虞佳慧后面的冰箱里，冰块在旁边制冰机。想喝拿铁、冰美式、奶茶还是冰魔瓜，自己拿原料去咖啡机调。」<br>说到魔瓜他补了一句：「……魔瓜是给你们买的，少给我倒咖啡里。」', [
            { label: '那还是给您泡杯正经咖啡吧', close: true }
          ]);
        }
      }
    ];
    openTalk('老张', (state.knowZhangPw
      ? '老张端着杯子，眉头还是皱着：<br>「密码 <em>316316</em>，别忘了。最近学校里面不太平，你小心一点。」'
      : '老张头也没回，手指在键盘上敲，嗓子有点哑：<br>「最近学校里面不太平，你小心一点。」<br>他咳嗽了一声，像是有点口渴。'), zOpts);
  }

  function zhangOtherDrinkLine(d) {
    const map = {
      tea: '「热茶……行，暖暖胃也好。」他吹了吹茶叶末。',
      milktea: '「奶茶？你们年轻人喝的东西。」他抿了一口，「……还挺甜。」',
      icemilk: '「冰牛奶。」他摇摇头，「我肠胃可经不起这么造，放会儿再喝。」',
      melon: '「魔瓜？」他眼睛一亮，「这本来是给学生买的……谢了。」',
      icemelon: '「冰魔瓜！还是你会享受。」他吨吨喝了两口。'
    };
    return map[d] || '「谢了。」他把杯子搁在桌角。';
  }

  function zhangAskPassword() {
    if (state.knowZhangPw) {
      openTalk('老张', '「密码不是告诉你了嘛，<em>316316</em>。」他看了你一眼，<br>「别开我别的文件夹。还有——最近学校里面不太平，你小心一点。」', [
        { label: '记住了，316316', close: true }
      ]);
      return;
    }
    state.coffeeHinted = true;
    addHint('q_coffee2', '老张想喝咖啡：咖啡机在张赫伦工位后面，咖啡粉在机子旁罐子里');
    setObjective('给老张泡杯咖啡（咖啡机在张赫伦工位后面，粉在旁罐）');
    openTalk('老张', '「我电脑的密码？」他转过椅子瞥了你一眼，揉了揉眉心。<br>「正好口渴了，想喝咖啡。你给我泡杯咖啡端过来，我就告诉你密码。」<br>「咖啡机在<em>张赫伦工位后面</em>，咖啡粉在机子边上的罐子里。想喝奶咖就去学姐后面的冰箱拿牛奶。」', [
      { label: '包在我身上（去哪拿原料再确认一下）', act: function () { openTalk('老张', '「再说一遍，记好了：」<br>1. 咖啡粉罐在咖啡机旁边（张赫伦工位后面）。<br>2. 牛奶、茶叶、魔瓜在虞佳慧学姐工位后面的冰箱；冰块在旁边的制冰机。<br>3. 回咖啡机按 E，可以泡热咖啡、做拿铁或冰美式。泡好端回来给我就行。', [{ label: '马上就去', close: true }]); } },
      { label: '拿铁或者冰美式行吗？', act: function () { openTalk('老张', '「行，只要是用咖啡粉正经做的咖啡都行。」他敲了敲桌子，「别拿热茶糊弄我就行。」', [{ label: '明白', close: true }]); } }
    ]);
  }

  /* ---------------- 饮料 DIY 系统 ---------------- */
  const DRINKS = {
    coffee: { name: '热咖啡', self: '黑咖啡一口闷，苦得你瞬间清醒了，困意全无。' },
    latte: { name: '拿铁', self: '咖啡兑上牛奶顺滑多了，抿一口感觉又能再画三张速写。' },
    icedcoffee: { name: '冰美式', self: '冰块撞着杯壁咔咔响，冰美式下肚，脑子一下清醒了。' },
    tea: { name: '热茶', self: '热茶下肚，后颈没那么僵了。' },
    milktea: { name: '奶茶', self: '奶香混着茶香，甜丝丝的，连走廊的灯都显得没那么吓人了。' },
    icemilk: { name: '冰牛奶', self: '冰牛奶一口气喝掉半杯，凉快多了。' },
    melon: { name: '魔瓜', self: '一罐魔瓜下肚，气泡直冲脑门——今晚通宵都不困了！' },
    icemelon: { name: '冰魔瓜', self: '冰镇魔瓜一口入魂，气泡和冰块一起炸开，爽！' },
    melcoffee: { name: '魔瓜气泡美式', self: '魔瓜混咖啡……味道很朋克，但莫名其妙的提神。' }
  };
  const DRINK_RECIPES = [
    { out: 'coffee', need: { powder: 1 }, cost: '咖啡粉 1 + 热水', label: '泡热咖啡', say: '咖啡机嗡嗡响了一阵，接出一杯热咖啡，热气往上冒。' },
    { out: 'latte', need: { powder: 1, milk: 1 }, cost: '咖啡粉 1 + 牛奶 1', label: '做拿铁', say: '浓缩咖啡注入牛奶，拉花没有，好喝的拿铁有了一杯。' },
    { out: 'icedcoffee', need: { powder: 1, ice: 1 }, cost: '咖啡粉 1 + 冰块 1', label: '做冰美式', say: '杯子里哐当倒入冰块，冲过热咖啡——一杯冰美式做好了。' },
    { out: 'tea', need: { tea: 1 }, cost: '茶叶 1 + 热水', label: '泡热茶', say: '接了杯热水，茶叶慢慢舒展开沉下去。' },
    { out: 'milktea', need: { milk: 1, tea: 1 }, cost: '牛奶 1 + 茶叶 1', label: '调奶茶', say: '热茶兑上牛奶搅一搅，一杯简易奶茶做好了。' },
    { out: 'icemilk', need: { milk: 1, ice: 1 }, cost: '牛奶 1 + 冰块 1', label: '做冰牛奶', say: '冰块哐当倒进杯子，倒上牛奶，一杯冰牛奶做好了。' },
    { out: 'icemelon', need: { melon: 1, ice: 1 }, cost: '魔瓜 1 + 冰块 1', label: '调冰魔瓜', say: '魔瓜倒进满杯冰块里，气泡滋滋往上冒，冰魔瓜完成！' },
    { out: 'melcoffee', need: { powder: 1, melon: 1 }, cost: '咖啡粉 1 + 魔瓜 1', label: '调魔瓜气泡美式', say: '你鬼使神差地把咖啡倒进了魔瓜里……嘶，颜色居然挺好看。' },
    { out: 'melon', need: { melon: 1 }, cost: '魔瓜 1（倒杯喝）', label: '来杯魔瓜', say: '拉开魔瓜拉环，「嗤」的一声，气泡特别足。' }
  ];
  function drinkInfo(d) { return DRINKS[d] || { name: '饮料', self: '一口喝掉了。' }; }
  function isCoffeeDrink(d) { return d === 'coffee' || d === 'latte' || d === 'icedcoffee' || d === 'melcoffee'; }
  function ingNum(k) {
    if (!state.ing) state.ing = { powder: 0, ice: 0, milk: 0, tea: 0, melon: 0 };
    if (typeof state.ing[k] !== 'number') state.ing[k] = 0;
    return state.ing[k];
  }
  function recipeAvailable(r) {
    for (const k in r.need) { if (ingNum(k) < r.need[k]) return false; }
    return true;
  }
  function coffeePrompt() {
    if (state.drink) return '咖啡机 · 手上端着' + drinkInfo(state.drink).name;
    const av = DRINK_RECIPES.filter(recipeAvailable);
    if (!av.length) return '咖啡机 · 需要咖啡粉（旁罐拿）';
    if (av.length === 1) return av[0].label + '（' + av[0].cost + '）';
    return '调饮料 / DIY 配方（咖啡、拿铁、冰美式…）';
  }
  function useCoffeeMachine() {
    if (state.drink) { say('你手里还端着「' + drinkInfo(state.drink).name + '」，先喝掉或送给别人吧。', 3200); return; }
    const av = DRINK_RECIPES.filter(recipeAvailable);
    if (!av.length) {
      say('咖啡机有热水，但你没带原料。<br>咖啡粉罐就在机子旁边；牛奶、茶叶、魔瓜在学姐工位后面的冰箱，冰块在旁边的制冰机。', 6800);
      return;
    }
    if (av.length === 1) { brewDrink(av[0].out); return; }
    const opts = av.map(function (r) {
      return {
        label: r.label + '（' + r.cost + '）',
        act: function () { closeTalk(true); brewDrink(r.out); }
      };
    });
    openTalk('咖啡机 · DIY 特调',
      '机器嗡嗡热着，旁边摆着你的原料：<br>咖啡粉 ' + ingNum('powder') + ' · 牛奶 ' + ingNum('milk') + ' · 茶叶 ' + ingNum('tea') + ' · 冰块 ' + ingNum('ice') + ' · 魔瓜 ' + ingNum('melon') +
      '<br>想做哪一杯？', opts);
  }
  function brewDrink(outId) {
    const r = DRINK_RECIPES.find(function (x) { return x.out === outId; });
    if (!r) return false;
    if (state.drink) { say('你手里已经有饮料了。', 2600); return false; }
    if (!recipeAvailable(r)) { say('原料不够了，再去旁边找找吧。', 3000); return false; }
    for (const k in r.need) state.ing[k] -= r.need[k];
    state.drink = r.out;
    if (isCoffeeDrink(r.out) || r.out === 'coffee') state.coffeeMade = true;
    Sfx.ui();
    say(r.say + '<br>你现在端着「<em>' + drinkInfo(state.drink).name + '</em>」（在自己工位坐下可喝掉，或端给别人）。', 7200);
    if (isCoffeeDrink(r.out) && !state.knowZhangPw) setObjective('把咖啡端给老张（换电脑密码）');
    return true;
  }
  function takeIng(k) {
    const names = { powder: '咖啡粉', ice: '冰块', milk: '牛奶', tea: '茶叶', melon: '魔瓜' };
    if (!names[k]) return;
    const cap = k === 'powder' ? 1 : 3;
    if (ingNum(k) >= cap) { say(k === 'powder' ? '咖啡粉拿过了，滤纸包里还有。' : names[k] + '拿得够多了，先做手里的吧。', 2600); return; }
    state.ing[k] = ingNum(k) + 1;
    Sfx.pickup();
    if (k === 'powder') say('舀了一勺咖啡粉，用滤纸兜着。去咖啡机按 E 就能泡。', 3800);
    else if (k === 'melon') say('拿了一罐魔瓜。气泡饮料，直接喝或者加冰块都不错。', 4000);
    else say('拿了一份' + names[k] + '。去咖啡机旁边可以和其他原料一起调饮料。', 3800);
  }
  function icePrompt() {
    if (ingNum('ice') >= 3) return '制冰机 · 冰块够多了';
    return '拿冰块（现有 ' + ingNum('ice') + '/3）';
  }
  function useIceMaker() {
    takeIng('ice');
  }
  function nextFridgeKey() {
    const keys = ['milk', 'tea', 'melon'];
    let best = keys[0];
    for (const k of keys) { if (ingNum(k) < ingNum(best)) best = k; }
    return best;
  }
  function fridgePrompt() {
    const names = { milk: '拿牛奶', tea: '拿茶叶', melon: '拿魔瓜' };
    const k = nextFridgeKey();
    if (ingNum(k) >= 3) return '冰箱 · 牛奶茶叶魔瓜都有';
    return '冰箱 · ' + names[k];
  }
  function useFridge() {
    const k = nextFridgeKey();
    if (ingNum(k) >= 3) { say('冰箱里的牛奶、茶叶和魔瓜你都备足了，去调饮料吧。', 3800); return; }
    takeIng(k);
  }
  function drinkSelf() {
    if (!state.drink) return false;
    const d = state.drink; state.drink = null;
    Sfx.ui();
    say(drinkInfo(d).self, 4600);
    return true;
  }
  /* 给训练队成员递饮料的通用台词（咖啡类不默认截胡，留给老张或在菜单里主动请喝） */
  function giveDrink(who, allowCoffee) {
    if (!state.drink) return false;
    if (isCoffeeDrink(state.drink) && !allowCoffee) return false;
    const d = state.drink; state.drink = null;
    const dn = drinkInfo(d).name;
    Sfx.pickup();
    if (who === 'lu') {
      let txt = '「谢了。」枕头人接过' + dn + '，喝了两口。<br>「老张那杯别忘了，他喝了咖啡好说话。」';
      if (d === 'icemelon' || d === 'melon') txt = '「魔瓜？还是冰的！」枕头人直起腰吸了一大口，<br>「今晚排位连胜稳了。够意思。」';
      else if (d === 'milktea') txt = '「奶茶行啊，甜的解乏。」他抱着杯子不撒手了。';
      else if (isCoffeeDrink(d)) txt = '「哟，还给你卢哥带了一杯？」他喝了一口，<br>「不错。老张那边你也端一杯，他密码的事好商量。」';
      say(txt, 6200);
    } else if (who === 'helen') {
      let txt = '「……给我的？」他接过' + dn + '，眼睛还瞟着 Steam 库存，<br>「谢了，正好压压惊。」';
      if (d === 'icemelon' || d === 'melon') txt = '「魔瓜！还是冰的！」他双手合十，<br>「喝了这口，今晚跟站狗决战到天亮。」';
      else if (isCoffeeDrink(d)) txt = '「咖啡！救命恩人。」他吨吨喝了两口，<br>「比站狗自己长回来的速度快多了，好喝。」';
      say(txt, 6000);
    } else {
      let txt = '「哇，给我的' + dn + '？」学姐头上的小翅膀开心地扇了两下，<br>「谢谢小朋友～不过别学我老是喝冰的，胃会抗议的。」';
      if (d === 'milktea') txt = '「是奶茶耶！」学姐的翅膀尖都翘起来了，<br>「甜度刚刚好，今天也是天使认证的好味道～」';
      else if (d === 'icemelon' || d === 'melon') txt = '「魔瓜气泡水！」她眼睛弯成月牙，<br>「下次加两片柠檬就更天使特调啦，谢谢 04～」';
      say(txt, 6200);
    }
    return true;
  }

  /* ---------------- 虞佳慧学姐 ---------------- */
  function talkYu() {
    if (giveDrink('yu')) return;
    if (!state.yuMet) {
      state.yuMet = true;
      addHint('q_yu', '<b>虞佳慧学姐</b>：冰箱（牛奶/茶叶/魔瓜）和制冰机在她工位后面');
    }
    const yOpts = [
      {
        label: '学姐，咖啡机和制冰机在哪边呀？',
        act: function () {
          openTalk('虞佳慧学姐', '「咖啡机在<em>张赫伦工位后面</em>，咖啡粉罐就挨着它。」学姐指了指西墙那边，<br>「我工位后面的边桌上有<em>冰箱和制冰机</em>，牛奶、茶叶、冰块都在里面。拿好原料去咖啡机按一下，拿铁、冰美式、奶茶都能做～」', [
            { label: '谢谢学姐，知道啦', close: true }
          ]);
        }
      },
      {
        label: '老张最近肠胃和咖啡……是不是又犯冲了？',
        act: function () {
          openTalk('虞佳慧学姐', '「哎，别提了。」她无奈地用翅膀尖捂了捂额头，<br>「他一天三杯黑咖啡，还老空腹喝，肠胃本来就不好。这不，刚才又跑厕所去了……你在教室听到什么喊声，记得给他留点面子。」', [
            { label: '懂了（笑），我会留面子的', close: true }
          ]);
        }
      },
      {
        label: '冰箱里的魔瓜可以喝吗？',
        act: function () {
          openTalk('虞佳慧学姐', '「可以呀，老张成箱买来请大家喝的。」她语气轻快，<br>「魔瓜就是能量饮料，甜甜的，加冰块兑成<em>冰魔瓜</em>最好喝。你要是拿咖啡混魔瓜……我也不拦你，就是喝完可能会灵魂出窍哦。」', [
            { label: '哈哈哈哈这就去试试冰魔瓜', close: true }
          ]);
        }
      },
      {
        label: '316 最近有什么奇怪的事吗？',
        act: function () {
          openTalk('虞佳慧学姐', '「站狗那事我听说了，张赫伦快崩溃啦。」她歪了歪头，头上的翅膀轻轻收拢，<br>「这屋里的电脑最近都不太对劲。我的工位就在西短边，316 最凉快的角落——你要是累了，来我这边坐会儿也行哦。」', [
            { label: '好～谢谢学姐关心', close: true }
          ]);
        }
      }
    ];
    if (isCoffeeDrink(state.drink)) {
      yOpts.push({ label: '把手上的「' + drinkInfo(state.drink).name + '」请学姐喝', act: function () { closeTalk(true); giveDrink('yu', true); } });
    }
    openTalk('虞佳慧学姐', '学姐转过头，头上的小翅膀轻轻一扇，声音又轻又亮：<br>「04 来啦～我是虞佳慧。头上这对翅膀可不是发饰哦，看，会动的。」<br>「渴了别客气——咖啡机在张赫伦后面，<em>冰箱、制冰机和魔瓜在我工位后面</em>，自己调着喝。」', yOpts);
  }

  /* ---------------- 手机：拿走 / 老张的屏幕 / 锁屏 ---------------- */
  function takePhone() {
    if (state.phone > 0) return;
    state.phone = 1;
    updateInv();
    Sfx.pickup();
    say('手机冰凉，电量还剩 92%，锁屏壁纸是你喜欢的紫色。<br>按 <em>T</em> 拿出手机 —— 需要锁屏密码。', 6400);
    addHint('phone_have', '手机到手：按 <b>T</b> 查看（锁屏要密码）');
    if (!state.knowPhonePw) setObjective('找锁屏密码 —— 316 老张的电脑也许有线索');
    else setObjective('输入密码，解锁手机');
  }

  function readZhangScreen() {
    G.clue();
    if (!state.knowPhonePw) {
      state.knowPhonePw = true;
      say('老张的屏幕没锁。微信停在和「朱捷（25403 班主任）」的对话框：<br>「我手机锁屏密码改成 <em>0121</em> 了」<br>「就锁在办公室的手机箱里」「别让学生看见这条」。', 9800);
      addHint('phone_pw', '手机锁屏密码 = <b>0121</b>');
      if (state.phone > 0) setObjective('输入密码，解锁手机');
      else setObjective('去二楼班主任办公室，把手机偷回来');
    } else {
      say('对话框还停在那三条消息上。<br>最后一条是老张回的：「收到。机器人值班中」。', 5600);
    }
    Sfx.ui();
  }

  /* ---------------- 张赫伦与《站狗》（支线） ---------------- */
  function talkHelen() {
    if (giveDrink('helen')) return;
    const core = '我的法克我遇到鬼了。我昨天晚上把站狗删了，今天打开steam一看，它自己下回来了。而且还在运行。';
    const banterOpts = function () {
      const arr = [
        {
          label: '笑死，站狗（Steam 管家）是这样的',
          act: function () {
            openTalk('张赫伦', '「别笑了哥，真别笑了……」火柴人的手在抖，<br>「它在线八小时了，我碰都没碰过。再这样下去它是不是要替我上课了？」', helenSubOpts())
          }
        },
        {
          label: '帮你看看？',
          act: function () {
            if (state.dogQuest < 1) state.dogQuest = 1;
            if (state.dogQuest === 1) setObjective('打开张赫伦工位的电脑，删掉站狗');
            openTalk('张赫伦', '「真的？！哥你就是我亲哥。」他往旁边让了一步，<br>「就我工位上那台，屏幕开着 Steam。三横屏的是老张的，别碰。<br>帮我把它往死里删，删干净了回来说一声。」', [
              { label: '交给我（去点张赫伦的电脑屏幕）', close: true }
            ]);
          }
        }
      ];
      if (isCoffeeDrink(state.drink)) {
        arr.push({ label: '把手上的「' + drinkInfo(state.drink).name + '」请他喝', act: function () { closeTalk(true); giveDrink('helen', true); } });
      }
      return arr;
    };
    if (state.dogQuest === 0) {
      state.dogQuest = 1;
      addHint('q_dog', '<b>张赫伦的委托</b>：帮他从电脑上删掉站狗');
      setObjective('打开张赫伦的电脑，删掉站狗');
      Sfx.ui();
      openTalk('张赫伦', '火柴人死死盯着屏幕，头也没回，声音都劈叉了：<br>「' + core + '」<br>他咽了口唾沫：「在线八小时，我根本没碰过它……」', banterOpts());
    } else if (state.dogQuest === 1) {
      openTalk('张赫伦', '「' + core + '」<br>他又念叨了一遍，「就那台，我工位上那台。三横屏的是老张的，别碰。」', banterOpts());
    } else if (state.dogQuest === 2) {
      state.dogQuest = 3;
      G.clue();
      say('他凑过来看了一眼，库空了。<br>「……我的法克，真删了。」<br>「谢了。今晚我守着它，看它还能整什么活。」', 8000);
      addHint('q_dog_done', '<b>张赫伦</b>：站狗已卸载');
      setObjective('回 210 看看，还有别的事要做');
    } else {
      openTalk('张赫伦', '「别跟我提站狗。」他盯着屏幕，心有余悸，<br>「我现在听见 Steam 的提示音都后背发凉。让我先数它几个小时没动静了。」', banterOpts());
    }
  }
  function helenSubOpts() {
    const arr = [
      {
        label: '帮你看看？（指给我是哪台电脑）',
        act: function () {
          openTalk('张赫伦', '「就我工位上那台，开着 Steam 的屏幕。」他指了指旁边，<br>「三横屏的是老张的，千万别碰。卸载完回来告诉我一声！」', [{ label: '包在我身上', close: true }]);
        }
      }
    ];
    return arr;
  }

  function dogPC() {
    if (state.dogQuest === 0) {
      G.clue();
      say('屏幕上是 Steam：《站狗》显示「正在运行」。<br>上次运行时间：<em>刚刚</em>。本次在线 8 小时。<br>—— 可张赫伦说他根本没碰过它。', 8200);
      return;
    }
    if (state.dogQuest === 1) {
      state.dogQuest = 2;
      Sfx.ui();
      say('你点开 库 → 管理 → 卸载。<br>「正在卸载 站狗… 已删除 <em>114514</em> 个文件。」<br>Steam 弹出一行小字：<em>「站狗 已卸载。它看起来很难过。」</em>', 9600);
      addHint('dog_gone', '站狗已卸载：回去告诉张赫伦');
      setObjective('回去告诉张赫伦');
      return;
    }
    say('Steam 库干干净净。希望它别再自己回来了。', 4200);
  }


  function updateInv() {
    const map = { flashlight: state.flashlight, fuse: state.fuse, card: state.card, key: state.key, phone: state.phone, ipad: state.ipad };
    if (heldItem && (map[heldItem] || 0) <= 0) heldItem = null;
    for (const k in slots) {
      const n = map[k] || 0;
      const had = slots[k].classList.contains('has');
      slots[k].classList.toggle('has', n > 0);
      let cnt = slots[k].querySelector('.cnt');
      if (!cnt) { cnt = document.createElement('div'); cnt.className = 'cnt'; slots[k].appendChild(cnt); }
      cnt.textContent = n > 1 ? n : '';
      if (n > 0 && !had) { slots[k].classList.remove('pop'); void slots[k].offsetWidth; slots[k].classList.add('pop'); }
    }
    if (drinkCntEl) drinkCntEl.textContent = String(state.monster || 0);
    if (drinkSlotEl) drinkSlotEl.classList.toggle('has', (state.monster || 0) > 0);
    refreshSlotSel();
  }

  function refreshSlotSel() {
    for (const k in slots) {
      let on = false;
      if (k === 'flashlight') on = flashOn && state.flashlight > 0;
      else if (k === 'phone') on = (mode === 'phone');
      else if (k === 'ipad') on = (mode === 'ipad');
      else if (k === 'fuse' || k === 'card' || k === 'key') on = (heldItem === k);
      slots[k].classList.toggle('sel', !!on);
    }
  }

  function useHotbarItem(itemKey) {
    if (mode !== 'playing') return;
    if (itemKey === 'flashlight') {
      if (state.flashlight > 0) toggleFlash();
      else say('手电筒还没拿到（去 210 拉开你自己的抽屉看看）。', 2800);
    } else if (itemKey === 'fuse') {
      if (state.fuse > 0) {
        heldItem = (heldItem === 'fuse' ? null : 'fuse');
        Sfx.ui();
        if (heldItem === 'fuse') say('你拿出了保险丝（身上共 ' + state.fuse + ' 根）。去一楼门厅配电箱按 E 安装。', 2800);
      } else {
        say(state.installed > 0 ? '保险丝已经装进配电箱了（已装 ' + state.installed + '/3）。' : '身上没有保险丝：210 讲台柜、210 储物柜（密码5403）、1F烹饪实训室各有一根。', 4200);
      }
    } else if (itemKey === 'card') {
      if (state.card > 0) {
        heldItem = (heldItem === 'card' ? null : 'card');
        Sfx.ui();
        if (heldItem === 'card') say('你拿出了门禁卡。去四楼电脑房（机房）门边按 E 刷卡开门。', 3200);
      } else {
        say('身上没有门禁卡（去二楼教师食堂的打饭窗口餐台上拿）。', 3600);
      }
    } else if (itemKey === 'key') {
      if (state.key > 0) {
        heldItem = (heldItem === 'key' ? null : 'key');
        Sfx.ui();
        if (heldItem === 'key') say('你拿出了大门钥匙。去一楼学校大门按 E 开门（需先通电）。', 3200);
      } else {
        say('还没有大门钥匙（通电后去四楼机房的主控台抽屉找）。', 3200);
      }
    } else if (itemKey === 'phone') {
      if (state.phone > 0) openPhone();
      else say('身上没有手机（去二楼班主任办公室的朱捷手机保管箱里拿）。', 3200);
    } else if (itemKey === 'ipad') {
      openIPad();
    }
    refreshSlotSel();
  }

  function drinkMonster() {
    if (mode !== 'playing') return;
    if (drinkCd > 0) return;
    if (state.monster <= 0) {
      say('身上没有魔爪了。210 讲台、1F 烹饪实训室、2F 教师食堂、316 工位旁和 4F 机房找找。', 3000);
      return;
    }
    drinkCd = 1.5;
    state.monster--;
    player.stamina = 100;
    player.exhausted = false;
    player.breathT = 0;
    player.stamRegen = 0;
    ui.stam.firstElementChild.style.width = player.stamina + '%';
    ui.stam.classList.toggle('on', player.stamina < 99);
    ui.stam.classList.toggle('low', player.stamina < 28 || player.exhausted);
    updateInv();
    if (window.Sfx && Sfx.drinkMonster) Sfx.drinkMonster();
    drinkAnimT = 0;
    if (drinkSlotEl) {
      drinkSlotEl.classList.add('sel');
      setTimeout(function () { drinkSlotEl.classList.remove('sel'); }, 650);
    }
    say('「嗤——」拉开拉环，仰头灌下一整罐魔爪。<br>体力回满了，腿又有劲了。', 3200);
  }

  function flashScreen(color, ms) {
    ui.flashEl.classList.toggle('red', color === 'red');
    ui.flashEl.classList.add('on');
    setTimeout(() => ui.flashEl.classList.remove('on'), ms || 180);
  }

  /* ---------------- G：给 World 用的接口 ---------------- */
  const G = {
    state: state,
    say: say,
    sfx: function (n) { if (window.Sfx && Sfx[n]) Sfx[n](); },
    pickup: function (k) {
      state[k] = (state[k] || 0) + 1;
      updateInv();
      Sfx.pickup();
      if (k === 'flashlight') {
        flashOn = true;
        say('手电筒亮了。按 <em>F</em> 开关，<em>SHIFT</em> 可以跑。', 5000);
        setObjective('找找教室里还有什么东西');
      }
      if (k === 'card') setObjective('去四楼，用门禁卡开电脑房');
      if (k === 'monster') { updateInv(); say('捡到一罐魔爪。按 <em>G</em> 或点右下角的魔爪图标喝掉，回满体力。', 3600); }
      if (k === 'key') setObjective('回一楼，从大门出去');
      if (k === 'fuse' && state.fuse >= 3) setObjective('去一楼配电箱，把三根保险丝装上');
    },
    clue: function () { state.clues++; },
    addHint: addHint,
    takeChopsticks: takeChopsticks,
    takePaper: takePaper,
    startIPadCutscene: startIPadCutscene,
    useToilet: useToilet,
    lookMirror: lookMirror,
    talkLu: talkLu,
    talkZhang: talkZhang,
    makeCoffee: makeCoffee,
    takePhone: takePhone,
    readZhangScreen: readZhangScreen,
    talkHelen: talkHelen,
    dogPC: dogPC,
    openPC: openPC,
    useCoffeeMachine: useCoffeeMachine,
    coffeePrompt: coffeePrompt,
    takeIng: takeIng,
    icePrompt: icePrompt,
    useIceMaker: useIceMaker,
    fridgePrompt: fridgePrompt,
    useFridge: useFridge,
    drinkSelf: drinkSelf,
    talkYu: talkYu,
    zhangPC: zhangPC,
    openKeypad: openKeypad,
    openBook: openBook,
    installFuse: installFuse,
    changeFloor: changeFloor,
    pos: function () { return player.pos; },
    toggleSit: toggleSit,
    leaveSeat: leaveSeat,
    drinkMonster: drinkMonster,
    isSitting: function () { return sitting; },
    corridorEvent2F: corridorEvent2F,
    stairEvent2F: stairEvent2F,
    stairEvent3F: stairEvent3F,
    stairEvent4F: stairEvent4F,
    classDoorEvent: classDoorEvent,
    onDoorOpened: doorScare,
    canteenScare: canteenScare,
    floor4Event: floor4Event,
    gateEvent: gateEvent
  };

  /* ---------------- 构建世界 ---------------- */
  world = World.build(scene, G);

  /* ---------------- 顶级画质：程序化环境反射（PMREM，所有 Standard 材质生效） ---------------- */
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x05060a);
    const envPlane = function (w, h, color, intensity, px, py, pz) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
      m.position.set(px, py, pz);
      m.lookAt(0, 0, 0);
      envScene.add(m);
      return m;
    };
    envPlane(7, 2.6, 0x8ea8cc, 0.32, 0, 4.2, 0);      // 夜晚环境反射：只保留微弱冷色轮廓，不做白天灯板照明
    envPlane(2.4, 1.6, 0x9cb4d4, 0.16, 3.6, 1.6, 2.4); // 侧窗微弱冷月光
    envPlane(2.4, 1.6, 0x6c7c90, 0.10, -3.6, 1.4, -2.2);
    envPlane(3.2, 1.2, 0x5a4c3c, 0.06, 0, 1.0, 4.2);   // 地面微弱反弹
    const envRT = pmrem.fromScene(envScene, 0.05);
    scene.environment = envRT.texture;
    pmrem.dispose();
  } catch (e) { }

  /* ---------------- 主角 / Boss VRM（异步加载，不阻塞进游戏） ---------------- */
  VRM.init('model/player.glb', 'model/boss.glb', camera, scene, function () {
    VRM.attachPlayer();
  });

  /* ---------------- 性能：灯池 + 静态网格冻结（不损失画面精细度） ---------------- */
  // 1) 每层几十盏灯管的 PointLight 全部退出光照计算（亮度数值照常演化），
  //    由固定数量的“灯池”光源按相机距离映射当前最亮的几盏 —— 着色器每像素只算几盏灯
  const POOL_N = isTouch ? 5 : 7;
  const lampPool = [];
  for (let i = 0; i < POOL_N; i++) {
    const pl = new THREE.PointLight(0xf4f2e8, 0, 9, 1.6);
    scene.add(pl);
    lampPool.push(pl);
  }
  scene.updateMatrixWorld(true);
  for (const k in world.floors) {
    for (const l of world.floors[k].lamps) {
      l.light.visible = false;
      l.wpos = l.light.getWorldPosition(new THREE.Vector3());
    }
  }
  const lampCands = [];

  // 2) 静态网格关闭矩阵自动更新（门扇等会动的除外），省下每帧数千次矩阵重算
  (function freezeStatic() {
    const moving = new Set();
    for (const k in world.floors) {
      world.floors[k].doors.forEach(d => { if (d.leaf && d.leaf.isMesh) moving.add(d.leaf); });
    }
    for (const k in world.floors) {
      world.floors[k].group.traverse(o => {
        if (o.isMesh && !moving.has(o)) { o.updateMatrix(); o.matrixAutoUpdate = false; }
      });
    }
  })();

  (function initSpawn() {
    const sp = world.spawn || { x: -4.9, z: -7.0, yaw: 0, pitch: 0 };
    player.pos.set(sp.x, 0, sp.z);
    player.yaw = sp.yaw || 0;
    player.pitch = sp.pitch || 0;
  })();

  /* ---------------- 剧情动作 ---------------- */
  function installFuse(slots) {
    if (state.power) { say('总闸已经推上去了。', 2200); return; }
    if (state.fuse <= 0) {
      Sfx.locked();
      say('配电箱里空着三个槽。<br>你还没有保险丝。', 3600);
      return;
    }
    const i = state.installed;
    state.fuse--; state.installed++;
    updateInv();
    const s = slots[i];
    if (s) {
      s.slot.material = new THREE.MeshStandardMaterial({ color: 0xc2d6cc, emissive: 0x2c5a3a, emissiveIntensity: 1.2, roughness: 0.2 });
      s.led.material = new THREE.MeshBasicMaterial({ color: 0x3ce07a });
    }
    Sfx.ui();
    if (state.installed >= 3) {
      setTimeout(powerOn, 260);
    } else {
      say('“咔。” 第 ' + state.installed + ' 根装好了。', 2400);
      setObjective('安装保险丝 (' + state.installed + '/3)');
    }
  }

  function powerOn() {
    state.power = true;
    world.setPower();
    Sfx.power();
    flashScreen(null, 220);
    shakeAmp = 0.05;
    say('总闸推上去了。<br>整栋楼的灯，一盏接一盏地亮起来。', 5200);
    setObjective('找到大门钥匙 —— 办公室的门禁也许还能用');
    setTimeout(() => {
      blackoutUntil = performance.now() / 1000 + 0.45;
      Sfx.sting();
      flashScreen('red', 200);
      shakeAmp = 0.09;
      state.scares++;
      setTimeout(() => say('……刚才走廊里，是不是有人走过去？', 3800), 700);
    }, 3200);
  }

  /* ---------------- 楼层切换 ---------------- */
  let transitioning = false;
  function changeFloor(n, side) {
    if (transitioning || mode !== 'playing') return;
    if (n < 1 || n > 4) return;
    let sp = null;
    transitioning = true;
    player.vx = player.vz = 0; player.vy = 0; player.y = 0;
    ui.fade.classList.add('on');
    setTimeout(() => {
      sp = world.setFloor(n);
      if (side) sp = world.stairSpawn(side) || sp;
      if (!sp) {                      // 目标楼层不存在：把画面还原，别卡黑屏
        transitioning = false;
        ui.fade.classList.remove('on');
        say('这层走不过去。', 2200);
        return;
      }
      clearSitSilent();
      player.y = 0; player.vy = 0; player.vx = 0; player.vz = 0;
      player.hSpeed = 0; player.onGround = true; player.crouched = false;
      player.pos.set(sp.x, 0, sp.z);
      player.g = (world.current - 1) * 3.4;
      updateHeight(0.016);
      player.gVis = player.g;
      player.yaw = sp.yaw || 0;
      player.pitch = sp.pitch || 0;
      refreshFocus();
      patchDoors();
      ui.floorTag.textContent = FLOOR_LABEL[n] || (n + 'F');
      if (n === 2) say('你回到 210，站在自己座位旁边。', 2800);
      else say('你到了 ' + n + ' 楼。', 2000);
      transitioning = false;
      setTimeout(() => ui.fade.classList.remove('on'), 60);
    }, 380);
  }

  /* ---------------- 坐下 / 跳跃 ---------------- */
  function toggleSit(x, z, yaw, msg) {
    if (sitting) { doLeaveSeat(); return; }
    if (transitioning || x === undefined || z === undefined) return;
    sitReturn = { x: player.pos.x, z: player.pos.z };
    sitting = true;
    player.vx = 0; player.vz = 0; player.hSpeed = 0;
    player.y = 0; player.vy = 0; player.onGround = true;
    player.roll = 0; player.landDip = 0; player.landVel = 0;
    player.runBlend = 0; player.running = false; player.bobY = 0; player.bobAmp = 0;
    player.crouched = false; player.crouch = 0;
    player.pos.set(x, 0, z);
    player.yaw = (yaw === undefined ? 0 : yaw);
    player.pitch = -0.04;
    if (hintbarEl) {
      if (hintbarOrigHTML === null) hintbarOrigHTML = hintbarEl.innerHTML;
      hintbarEl.textContent = SIT_HINTBAR_TEXT;
    }
    let sitMsg = msg || '你坐下了。按 ESC 离开座位。';
    if (sitMsg.indexOf('ESC') < 0) sitMsg += '<br>按 <em>ESC</em> 或 E 离开座位。';
    say(sitMsg, 3600);
    updateHeight(0.016);
    player.gVis = player.g;
    Sfx.ui();
  }

  function doLeaveSeat() {
    if (!sitting) return;
    sitting = false;
    if (sitReturn) { player.pos.x = sitReturn.x; player.pos.z = sitReturn.z; }
    resolve(player.pos);
    player.vx = 0; player.vz = 0; player.vy = 0; player.y = 0; player.hSpeed = 0;
    player.onGround = true; player.crouched = false; player.crouch = 0;
    player.roll = 0; player.bobY = 0; player.bobAmp = 0;
    if (hintbarEl && hintbarOrigHTML !== null) hintbarEl.innerHTML = hintbarOrigHTML;
    updateHeight(0.016);
    player.gVis = player.g;
    say('你离开了座位。', 1800);
    Sfx.ui();
  }

  function leaveSeat() { if (!sitting) return; toggleSit(); }

  function clearSitSilent() {
    sitting = false;
    if (hintbarEl && hintbarOrigHTML !== null) hintbarEl.innerHTML = hintbarOrigHTML;
  }

  function tryJump() {
    if (mode !== 'playing' || sitting || transitioning || scareLock > 0) return;
    if (!player.onGround || player.jumpCd > 0) return;
    player.vy = 4.3;
    player.y = 0.001;
    player.onGround = false;
    player.jumpCd = 0.2;
    player.airMaxSpd = Math.max(RUN, Math.hypot(player.vx, player.vz));
    if (Sfx.jump) Sfx.jump();
  }
  function toggleCrouch() {
    if (mode !== 'playing' || sitting || transitioning) return;
    player.crouched = !player.crouched;
    Sfx.step(false, true);
  }
  function resetMotionForCutscene() {
    player.vx = 0; player.vz = 0; player.y = 0; player.vy = 0;
    player.onGround = true; player.crouched = false; player.crouch = 0;
    player.roll = 0; player.landDip = 0; player.landVel = 0;
    player.runBlend = 0; player.hSpeed = 0; player.running = false;
    player.bobY = 0; player.bobAmp = 0; player.gVis = player.g;
  }

  // 卡住了按 R：回到本层入口
  function respawn() {
    if (mode !== 'playing' || transitioning) return;
    const sp = world.spawn;
    if (!sp) return;
    transitioning = true;
    player.vx = player.vz = 0; player.vy = 0; player.y = 0;
    ui.fade.classList.add('on');
    setTimeout(() => {
      clearSitSilent(); player.y = 0; player.vy = 0; player.vx = 0; player.vz = 0;
      player.hSpeed = 0; player.onGround = true; player.crouched = false;
      player.g = (world.current - 1) * 3.4;
      player.gVis = player.g;
      player.pos.set(sp.x, 0, sp.z);
      player.yaw = sp.yaw || 0;
      player.pitch = sp.pitch || 0;
      refreshFocus();
      transitioning = false;
      ui.fade.classList.remove('on');
      say('（回到了本层入口）', 2000);
    }, 280);
  }

  /* ---------------- 剧情 ---------------- */
  function corridorEvent2F() {
    state.scares++;
    Sfx.whisper();
    setTimeout(() => {
      spawnShadow(-11.8, 0, 0, true);
      Sfx.buffalo();
      Sfx.sting();
      shakeAmp = 0.07;
      flashScreen('red', 180);
      say('走廊尽头站着一个人，背对着你。<br>他没有影子。', 4600);
      setObjective('往三楼走 —— 316 训练队还有电');
    }, 600);
  }

  function stairEvent2F() {
    Sfx.creak();
    say('楼梯间的灯没亮。台阶上的防滑条被踩得发亮。', 3600);
  }

  function stairEvent3F() {
    Sfx.step(true);
    setTimeout(() => Sfx.step(true), 420);
    say('三楼到了。走廊另一头那扇门挂着 <em>316</em> 的牌子，就在楼梯口旁边。', 4600);
  }

  function stairEvent4F() {
    Sfx.breathe();
    shakeAmp = 0.04;
    say('四楼比下面冷。机房的门禁灯还在闪。', 3600);
  }

  function classDoorEvent() {
    Sfx.creak();
    setTimeout(() => {
      for (let i = 0; i < 6; i++) setTimeout(() => Sfx.ui(), i * 130);
      say('316 里面传出敲键盘的声音。<br>很有节奏，一下，一下，像在打字。<br>门缝底下透出一点冷光。', 5400);
    }, 500);
  }

  function canteenScare() {
    state.scares++;
    Sfx.sting();
    flashScreen('red', 160);
    shakeAmp = 0.08;
    blackoutUntil = performance.now() / 1000 + 0.6;
    setTimeout(() => { Sfx.door(); Sfx.whisper(); }, 260);
    say('灯灭了一下。<br>教师食堂那排椅子，全都转向了你这边。', 5200);
  }

  function floor4Event() {
    spawnShadow(-4.9, -8.4, 2.6);
    Sfx.sting();
    shakeAmp = 0.06;
    say('电脑房最里面，有什么东西站在机柜旁边。<br>你眨了下眼，它不在了。', 4800);
  }

  function gateEvent() {
    Sfx.creak();
    say('门厅的闸机歪在一边。外面全是雾，看不清路。', 4000);
  }

  /* ---------------- 影子 ---------------- */
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x010102, transparent: true, opacity: 0 });
  const shadowGroup = new THREE.Group();
  (function buildShadow() {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 0.26), shadowMat);
    torso.position.y = 1.24; shadowGroup.add(torso);
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.7, 0.24), shadowMat);
    hips.position.y = 0.62; shadowGroup.add(hips);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), shadowMat);
    head.position.y = 1.86; head.scale.set(0.92, 1.16, 0.92); shadowGroup.add(head);
    for (const sx of [-0.28, 0.28]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.9, 0.12), shadowMat);
      arm.position.set(sx, 1.18, 0.02); arm.rotation.z = sx > 0 ? -0.06 : 0.06; shadowGroup.add(arm);
    }
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x8e2118, transparent: true, opacity: 0 });
    for (const sx of [-0.055, 0.055]) {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.012), eyeMat);
      e.position.set(sx, 1.88, 0.135); shadowGroup.add(e);
    }
    shadowGroup.userData.eyeMat = eyeMat;
    shadowGroup.visible = false;
    scene.add(shadowGroup);
  })();

  let shadowT = 0, shadowDur = 0;
  let shadowGazeMode = false, shadowGaze = 0, shadowFade = 0;
  const gazeDir = new THREE.Vector3(), gazeVec = new THREE.Vector3();

  function gazeBlocked(x1, z1, x2, z2) {
    const dx = x2 - x1, dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.18));
    for (let s = 1; s < steps; s++) {
      const t = s / steps, px = x1 + dx * t, pz = z1 + dz * t;
      for (const c of world.colliders) {
        if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ) return true;
      }
    }
    return false;
  }

  function spawnShadow(x, z, dur, gazeMode) {
    shadowGroup.position.set(x, (world.current - 1) * 3.4, z);
    shadowGroup.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z) + Math.PI;
    shadowGroup.visible = true;
    shadowDur = dur || 2;
    shadowT = 0;
    shadowGazeMode = !!gazeMode;
    shadowGaze = 0;
    shadowFade = 0;
  }

  function updateShadow(dt) {
    if (!shadowGroup.visible) return;
    shadowT += dt;
    let o = 0;

    if (shadowGazeMode) {
      // 留级的人：只有玩家无遮挡地正对他的眼睛看满两秒，才会消散
      camera.getWorldDirection(gazeDir);
      gazeVec.set(
        shadowGroup.position.x - camera.position.x,
        shadowGroup.position.y + 1.88 - camera.position.y,
        shadowGroup.position.z - camera.position.z
      );
      const dist = gazeVec.length();
      const dx = shadowGroup.position.x - camera.position.x;
      const dz = shadowGroup.position.z - camera.position.z;
      const horiz = Math.hypot(dx, dz) || 1;
      const facing = (gazeDir.x * dx + gazeDir.z * dz) / horiz;
      const clear = dist < 24 && facing > 0.965 && Math.abs(gazeVec.y) < 1.5 &&
        !gazeBlocked(camera.position.x, camera.position.z, shadowGroup.position.x, shadowGroup.position.z);
      shadowGaze = clear ? shadowGaze + dt : 0;
      if (shadowGaze >= 2) {
        shadowFade += dt;
        o = Math.max(0, 1 - shadowFade / 0.35);
        if (shadowFade >= 0.35) {
          shadowGroup.visible = false;
          shadowGazeMode = false;
          Sfx.whisper();
        }
      } else {
        o = Math.min(0.97, shadowT / 0.25);
      }
    } else {
      const k = shadowT / shadowDur;
      if (k < 0.15) o = k / 0.15;
      else if (k < 0.6) o = 1;
      else o = Math.max(0, 1 - (k - 0.6) / 0.4);
      if (k >= 1) shadowGroup.visible = false;
    }

    shadowMat.opacity = Math.min(o, 0.97);
    shadowGroup.userData.eyeMat.opacity = Math.max(0, o - 0.35) * 1.4;
    // 凝视期间始终面向玩家，确保“对视”成立
    if (shadowGazeMode && shadowGroup.visible) {
      shadowGroup.rotation.y = Math.atan2(player.pos.x - shadowGroup.position.x, player.pos.z - shadowGroup.position.z) + Math.PI;
    }
  }

  /* ---------------- 开门扑脸的黑影 ---------------- */
  const grabMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.82, metalness: 0.05, transparent: true, opacity: 0, depthWrite: false });
  const grabGroup = new THREE.Group();
  const grabArms = [];
  (function buildGrab() {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.95, 0.28), grabMat);
    torso.position.y = 1.22; grabGroup.add(torso);
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.72, 0.26), grabMat);
    hips.position.y = 0.6; grabGroup.add(hips);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), grabMat);
    head.position.y = 1.86; head.scale.set(0.9, 1.18, 0.9); grabGroup.add(head);
    for (const sx of [-0.3, 0.3]) {
      const p = new THREE.Group(); p.position.set(sx, 1.56, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.86, 0.11), grabMat);
      arm.position.y = -0.43; p.add(arm);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.08), grabMat);
      hand.position.set(0, -0.9, 0.02); p.add(hand);
      grabGroup.add(p); grabArms.push(p);
    }
    const ex = new THREE.MeshBasicMaterial({ color: 0xc0261c, transparent: true, opacity: 0 });
    for (const sx of [-0.055, 0.055]) {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.013), ex);
      e.position.set(sx, 1.88, 0.143); grabGroup.add(e);
    }
    grabGroup.userData.eyes = ex;
    // 一点点冷光，让黑影在纯黑背景前也有轮廓
    const rim = new THREE.PointLight(0x8ea4bd, 0.62, 2.6, 2);
    rim.position.set(0, 1.5, 0.55);
    grabGroup.add(rim);
    grabGroup.userData.rim = rim;
    grabGroup.visible = false;
    scene.add(grabGroup);
  })();

  let grabT = -1, scareLock = 0, grabShakes = 0, grabBaseY = 0;
  const grabTarget = new THREE.Vector3();

  function doorScare(d) {
    if (state.doorScare) return;
    if (!d || d.locked) return;
    const lbl = d.label || '';
    if (lbl.indexOf('隔间') >= 0) return;
    if (String(d.key || '').indexOf('gate') === 0) return;
    state.doorScare = true;

    // 默认从门内 2.3 米处钻出来；旁边有课桌就从桌边爬
    // 用世界坐标（门可能挂在带偏移/镜像的 Group 里，如搬到东端的 316）
    d.leaf.updateWorldMatrix(true, false);
    const wp = d.leaf.getWorldPosition(new THREE.Vector3());
    const inner = wp.z < 0 ? -1 : 1;
    let sx = wp.x + (d.w || 1) / 2;
    let sz = wp.z + inner * 2.35;
    let best = null, bd = 5.5;
    for (const c of world.colliders) {
      const w = c.maxX - c.minX, dd = c.maxZ - c.minZ;
      const okA = (w > 0.55 && w < 0.67 && dd > 0.4 && dd < 0.5);
      const okB = (w > 0.4 && w < 0.5 && dd > 0.55 && dd < 0.67);
      if (okA || okB) {
        const cx = (c.minX + c.maxX) / 2, cz = (c.minZ + c.maxZ) / 2;
        const dist = Math.hypot(cx - player.pos.x, cz - player.pos.z);
        if (dist < bd) { bd = dist; best = { x: cx, z: cz }; }
      }
    }
    if (best) {
      sx = best.x + (player.pos.x > best.x ? 0.36 : -0.36);
      sz = best.z + (player.pos.z > best.z ? 0.32 : -0.32);
    }
    grabBaseY = (world.current - 1) * 3.4;
    grabGroup.position.set(sx, grabBaseY - 1.15, sz);
    grabGroup.rotation.set(0, Math.atan2(player.pos.x - sx, player.pos.z - sz), 0);
    grabGroup.scale.set(1, 1, 1);
    grabGroup.visible = true;
    grabMat.opacity = 0; grabGroup.userData.eyes.opacity = 0;
    grabGroup.userData.rim.intensity = 0.65;
    grabT = 0; grabShakes = 0; scareLock = 2.05;
    grabTarget.copy(player.pos);
    Sfx.creak();
    setTimeout(() => { if (grabT >= 0) Sfx.breathe(); }, 420);
  }

  function updateGrab(dt) {
    if (grabT < 0) return;
    grabT += dt;
    const t = grabT;
    if (scareLock > 0) scareLock = Math.max(0, scareLock - dt);

    // 从地下 / 桌子底下钻出来
    const k1 = Math.min(1, t / 0.72);
    const e1 = 1 - Math.pow(1 - k1, 3);
    grabGroup.position.y = grabBaseY - 1.15 + e1 * 1.15;
    grabMat.opacity = Math.min(0.98, k1 * 1.5);
    grabGroup.userData.eyes.opacity = Math.min(0.95, Math.max(0, (k1 - 0.45) * 1.9));

    // 贴着地爬向主角
    if (t > 0.72 && t < 1.3) {
      const dx = grabTarget.x - grabGroup.position.x, dz = grabTarget.z - grabGroup.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist > 0.82) {
        const step = Math.min(dist - 0.82, 2.9 * dt);
        grabGroup.position.x += dx / dist * step;
        grabGroup.position.z += dz / dist * step;
      }
    }

    // 扒住
    const reach = t > 0.78 ? Math.min(1, (t - 0.78) / 0.32) : 0;
    grabArms[0].rotation.x = -reach * 1.55;
    grabArms[1].rotation.x = -reach * 1.55;

    // 晃两下
    if (t > 1.16 && grabShakes < 2 && t > 1.16 + grabShakes * 0.3) {
      grabShakes++;
      shakeAmp = 0.09;
      if (grabShakes === 1) { Sfx.sting(); flashScreen('red', 130); }
      else Sfx.breathe();
    }

    // 突然消失
    if (t > 1.86) {
      const k = Math.min(1, (t - 1.86) / 0.3);
      grabMat.opacity = Math.max(0, 0.98 * (1 - k));
      grabGroup.userData.eyes.opacity = 0;
      grabGroup.scale.setScalar(1 - 0.6 * k);
    }
    if (t > 2.2) {
      grabT = -1;
      grabGroup.visible = false;
      grabGroup.scale.setScalar(1);
      Sfx.whisper();
      state.scares++;
    }
    grabGroup.rotation.y = Math.atan2(player.pos.x - grabGroup.position.x, player.pos.z - grabGroup.position.z);
  }

  /* ---------------- 密码键盘 ---------------- */
  let kpCode = '';
  function buildKeypad() {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清除', '0', '确认'];
    keys.forEach(k => {
      const b = document.createElement('button');
      b.textContent = k;
      if (k === '清除' || k === '确认') b.className = 'wide';
      b.onclick = () => {
        Sfx.ui();
        if (k === '清除') { kpCode = ''; }
        else if (k === '确认') { checkCode(); return; }
        else if (kpCode.length < 4) kpCode += k;
        renderKp();
      };
      ui.kpGrid.appendChild(b);
    });
  }
  buildKeypad();

  function renderKp() {
    let s = '';
    for (let i = 0; i < 4; i++) s += (kpCode[i] || '－') + (i < 3 ? ' ' : '');
    ui.kpDisp.textContent = s;
  }
  renderKp();

  function openKeypad() {
    addHint('cabinet', '储物柜密码 = <b>班号后四位</b>（25403 → 5403）');
    kpOpen = true; kpCode = ''; renderKp();
    mode = 'keypad';
    ui.kp.classList.remove('hidden');
    document.exitPointerLock();
  }
  function closeKeypad() {
    kpOpen = false;
    ui.kp.classList.add('hidden');
    if (mode === 'keypad') { mode = 'playing'; if (!isTouch) canvas.requestPointerLock(); }
  }
  /* ---------------- 画本（水产的速写本） ---------------- */
  const bkScrawlPage = Array.from({ length: 22 }, function (_, i) {
    const left = (i * 37) % 86;
    const top = (i * 53) % 78;
    const rot = ((i * 47) % 56) - 28;
    const scale = 0.78 + (i % 4) * 0.14;
    return '<span class="bk-scrawl" style="left:' + left + '%;top:' + top +
      '%;transform:rotate(' + rot + 'deg) scale(' + scale + ')">不要相信任何人！！！</span>';
  }).join('');
  const BK_PAGES = [
    { d: '2025 年 10 月 29 日',
      t: '我在训练室有了一个位置。<br>账户名是 <b>水产</b>，密码是 <b>root0000</b>。' },
    { d: '2025 年 11 月 6 日',
      t: '还好去听了老张的课，最近上课都很轻松，不听也能学会，不愧是我。最近都在画画了，感觉有点对不起在316的位置，后面还是认真一点专心搞项目吧。' },
    { d: '2026 年 5 月 3 日',
      t: '老张的办公室还真是一应俱全啊，有咖啡牛奶茶叶就算了，居然还给我们买了魔瓜喝' },
    { d: '2026 年 10 月 13 日',
      t: '我的座位左边的人已经两周没来了，他的好哥们都说他退学了不来了，我还以为他们开玩笑的。<br>后来我发现他是真不来了。牛逼。。' },
    { d: '',
      t: '周围的人到了下午就有些不太对劲，是错觉吗？<div style="font-family:KaiTi,STKaiti,"Microsoft YaHei",serif;font-size:13.5px;line-height:1.95;margin-top:14px;color:#4d4335;letter-spacing:.03em;">而且最近班主任查手机也更严格了，就算是训练队的成员也不能再把手机放在316了，有时候登录好不方便。。。所以我把ipad也带过来了，密码是<b>0000</b></div>' },
    { d: '', t: '很多人都被替换了，不要相信在任何地方出现的你的同学' },
    { d: '', t: bkScrawlPage, chaos: true }
  ];
  const bkEl = {
    root: document.getElementById('book'),
    date: document.getElementById('bkDate'),
    body: document.getElementById('bkBody'),
    no: document.getElementById('bkNo'),
    prev: document.getElementById('bkPrev'),
    next: document.getElementById('bkNext'),
    close: document.getElementById('bkClose'),
    corner: document.getElementById('bkCorner')
  };
  function renderBook() {
    const p = BK_PAGES[bkIdx];
    bkEl.date.textContent = p.d;
    bkEl.body.className = p.chaos ? 'bk-body bk-chaos' : 'bk-body';
    bkEl.body.style.overflowWrap = 'break-word';
    bkEl.body.innerHTML = p.t;
    bkEl.no.textContent = (bkIdx + 1) + ' / ' + BK_PAGES.length;
    if (bkEl.corner) {
      bkEl.corner.textContent = p.corner || '';
      bkEl.corner.style.display = p.corner ? 'block' : 'none';
    }
    bkEl.prev.disabled = (bkIdx === 0);
    bkEl.next.disabled = (bkIdx === BK_PAGES.length - 1);
  }
  function openBook() {
    if (bkOpen) return;
    addHint('login', '316 工位：账户 <b>水产</b> / 密码 <b>root0000</b>');
    bkOpen = true; bkIdx = 0; renderBook();
    bkEl.root.classList.remove('hidden');
    mode = 'book';
    Sfx.ui();
    document.exitPointerLock();
  }
  function closeBook() {
    if (!bkOpen) return;
    bkOpen = false;
    bkEl.root.classList.add('hidden');
    if (mode === 'book') { mode = 'playing'; if (!isTouch) canvas.requestPointerLock(); }
  }
  function flipBook(d) {
    const n = bkIdx + d;
    if (n < 0 || n >= BK_PAGES.length) return;
    bkIdx = n; renderBook(); Sfx.ui();
  }
  if (bkEl.prev) {
    bkEl.prev.addEventListener('click', () => flipBook(-1));
    bkEl.next.addEventListener('click', () => flipBook(1));
    bkEl.close.addEventListener('click', () => closeBook());
  }

  /* ---------------- 手机（锁屏 / 密码 / 主屏） ---------------- */
  const phRoot = document.getElementById('phone');
  const phScreen = document.getElementById('phScreen');
  let phOpen = false, phState = 'off', phCode = '';
  const PH_PW = '0121';
  let phWallURL = '';
  function phWall() {
    if (!phWallURL && window.TEX && TEX.phoneLock && TEX.phoneLock.image) {
      try { phWallURL = TEX.phoneLock.image.toDataURL(); } catch (e) { phWallURL = ''; }
    }
    return phWallURL;
  }
  function renderPhone() {
    if (!phScreen) return;
    if (phState === 'off') {
      phScreen.className = 'ph-screen off';
      phScreen.style.backgroundImage = 'none';
      phScreen.innerHTML = '<div class="ph-offhint">— 按一下开机 —</div>';
      phScreen.onclick = function () { if (phState === 'off') { Sfx.ui(); phState = 'lock'; renderPhone(); } };
    } else if (phState === 'lock') {
      phScreen.className = 'ph-screen';
      phScreen.style.backgroundImage = 'url(' + phWall() + ')';
      phScreen.style.backgroundSize = 'cover';
      phScreen.onclick = null;
      phScreen.innerHTML =
        '<div class="ph-status">中国联通 HD　▂▄▆ 92%</div>' +
        '<div class="ph-time">12:41</div>' +
        '<div class="ph-date">12月3日星期四 · 十月廿五</div>' +
        '<div class="ph-notify">3 条未读通知</div>' +
        '<div class="ph-unlock" id="phUnlockBtn">使用指纹或上滑解锁</div>';
      const b = document.getElementById('phUnlockBtn');
      if (b) b.onclick = function () { Sfx.ui(); phState = 'code'; phCode = ''; renderPhone(); };
    } else if (phState === 'code') {
      phScreen.className = 'ph-screen';
      phScreen.style.backgroundImage = 'url(' + phWall() + ')';
      phScreen.style.backgroundSize = 'cover';
      let dots = '';
      for (let i = 0; i < 4; i++) dots += '<i class="' + (phCode[i] ? 'on' : '') + '"></i>';
      let keysHtml = '';
      ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach(function (k) {
        keysHtml += '<button data-k="' + k + '">' + k + '</button>';
      });
      keysHtml += '<button class="fn" data-k="del">删除</button><button data-k="0">0</button><button class="fn" data-k="esc">取消</button>';
      phScreen.innerHTML =
        '<div class="ph-status">中国联通 HD　▂▄▆ 92%</div>' +
        '<div class="ph-dots" id="phDots">' + dots + '</div>' +
        '<div class="ph-pwtip">输入锁屏密码</div>' +
        '<div class="ph-kp">' + keysHtml + '</div>';
      phScreen.querySelectorAll('.ph-kp button').forEach(function (b) {
        b.onclick = function () {
          const k = b.dataset.k;
          if (k === 'del') { phCode = phCode.slice(0, -1); renderPhone(); }
          else if (k === 'esc') { phState = 'lock'; phCode = ''; renderPhone(); }
          else phInput(k);
        };
      });
    } else if (phState === 'home') {
      phScreen.className = 'ph-screen';
      phScreen.style.backgroundImage = 'url(' + phWall() + ')';
      phScreen.style.backgroundSize = 'cover';
      phScreen.onclick = null;
      phScreen.innerHTML =
        '<div class="ph-status">中国联通 HD　▂▄▆ 92%</div>' +
        '<div class="ph-unlocked-tag">已解锁</div>' +
        '<div class="ph-msg"><div class="from">朱捷（班主任）· 22:58</div>' +
        '<div class="txt">手机我收走了，锁在你朱老师办公室的手机箱里。<br>期末考完，来办公室跟我谈。</div></div>' +
        '<div class="ph-msg"><div class="from">卢缪博 · 23:12</div>' +
        '<div class="txt">今晚 <em>316</em> 老样子，别迟到。<br>老张的咖啡你懂的。</div></div>' +
        (state.wechatPaperMsg ?
          '<div class="ph-msg"><div class="from">316 训练队（群）· 老张 · 刚刚</div>' +
          '<div class="txt">我的菊花有重大情况，群里是否勇士愿意给我送纸</div></div>' : '') +
        (state.zhangClue ?
          '<div class="ph-msg"><div class="from">老张 · 刚刚</div>' +
          '<div class="txt">想出去？先把电通了。保险丝有三根：你们班讲台柜一根、你们班储物柜一根、一楼烹饪实训室一根。<br>通了电去四楼机房，主控台抽屉里有<em>大门的钥匙</em>。<br>别跟朱捷说是我说的。</div></div>' : '');
    }
  }
  function phInput(d) {
    if (phCode.length >= 4) return;
    phCode += d;
    Sfx.ui();
    renderPhone();
    if (phCode.length === 4) {
      if (phCode === PH_PW) {
        state.phoneUnlocked = true;
        setTimeout(function () { phState = 'home'; renderPhone(); }, 240);
        setTimeout(function () {
          say('解锁了。未读消息停在两条：<br>朱捷：「手机我收走了，期末考完来办公室谈。」<br>卢缪博：「今晚 <em>316</em> 老样子，别迟到。」', 9000);
          G.clue();
          addHint('phone_open', '手机已解锁：朱捷和卢缪博的消息');
          notifyWechatPaper();
        }, 480);
      } else {
        Sfx.locked();
        const dEl = document.getElementById('phDots');
        if (dEl) dEl.classList.add('err');
        setTimeout(function () { phCode = ''; renderPhone(); }, 400);
      }
    }
  }
  function openPhone() {
    if (state.phone <= 0) { say('你的手机还在朱捷老师的手机箱里。', 2800); refreshSlotSel(); return; }
    phOpen = true;
    mode = 'phone';
    phState = state.phoneUnlocked ? 'home' : 'off';
    phCode = '';
    renderPhone();
    phRoot.classList.remove('hidden');
    document.exitPointerLock();
    refreshSlotSel();
  }
  function closePhone() {
    phOpen = false;
    phRoot.classList.add('hidden');
    if (mode === 'phone') { mode = 'playing'; if (!isTouch) canvas.requestPointerLock(); }
    refreshSlotSel();
  }

  /* ---------------- iPad（锁屏通知中心 / 粉色主屏 / 微信 / 画板 / 消消乐 / 羊了个羊） ---------------- */
  const ipRoot = document.getElementById('ipad');
  const ipScreen = document.getElementById('ipScreen');
  const IP_PW = '0000';
  let ipOpen = false, ipState = 'lock', ipCode = '', ipChat = 0;
  let ipBusy = false, ipNcHidden = false, ipPassTip = '输入四位锁屏密码';
  const IP_CHATS = [
    { name: '老张', av: '#b56576', msgs: [['老张', '04，速写本收好，别乱丢。'], ['老张', '最近学校里面不太平，你们晚上小心一点。'], ['我', '知道了张老师，少喝点咖啡']] },
    { name: '316 训练队', av: '#3d9970', msgs: [['老张', '最近学校里面不太平，你们晚上小心一点。'], ['卢缪博', '收到。'], ['张赫伦', '收到。'], ['虞佳慧', '收到～']] },
    { name: '朱捷（班主任）', av: '#5c6f8c', msgs: [['他', '手机我收走了，锁在办公室的手机箱里。'], ['他', '期末考完，来办公室跟我谈。'], ['我', '好的老师……']] },
    { name: '卢缪博', av: '#7b68a6', msgs: [['他', '今晚 316 老样子，别迟到。'], ['他', '老张的咖啡你懂的。'], ['我', '知道了，枕头人。']] },
    { name: '张赫伦', av: '#d07c3c', msgs: [['他', '我的法克，站狗又自己下回来了。'], ['他', '删了也没用，它还在运行。'], ['我', '……你重启试试？'], ['他', '重启了。它哭了。']] },
    { name: '虞佳慧学姐', av: '#e58ab0', msgs: [['她', '04，速写本记得收好，别乱丢。'], ['她', '还有，少喝点冰的。']] }
  ];
  const IP_APP_BG = {
    clash: 'background:#ffffff;',
    garageband: 'background:linear-gradient(150deg,#25272b,#0d0e10);',
    ai: 'background:rgba(255,255,255,.86);',
    cmcc: 'background:#ffffff;',
    taptap: 'background:linear-gradient(145deg,#18e0d0,#09bfb4);',
    steam: 'background:linear-gradient(155deg,#1f648e,#0d253e);',
    ark: 'background:linear-gradient(150deg,#153746,#2b7e89);',
    star: 'background:linear-gradient(165deg,#fff4b8 0%,#d8efb0 45%,#89cc77 100%);',
    xxl: 'background:linear-gradient(150deg,#7b4be0,#e5489c);',
    ylgy: 'background:linear-gradient(160deg,#fff6d6,#f5cf68);',
    info: 'background:linear-gradient(160deg,#5df26a,#18c93a);',
    music: 'background:linear-gradient(160deg,#ff5d73,#e81e48);',
    mail: 'background:linear-gradient(180deg,#3db4ff,#1467e8);',
    cal: 'background:#ffffff;',
    safari: 'background:#ffffff;',
    photos: 'background:#ffffff;',
    camera: 'background:linear-gradient(160deg,#8d939b,#454950);',
    wechat: 'background:linear-gradient(160deg,#2be34c,#0bc832);',
    game: 'background:linear-gradient(150deg,#4c3f8f,#26204f);',
    draw: 'background:#1b1b1f;',
    tools: 'background:rgba(255,255,255,.92);'
  };

  function takeIPad() {
    if (state.ipad > 0) return;
    state.ipad = 1;
    updateInv();
    Sfx.pickup();
    say('拿起桌上的 iPad。粉色的壳，还留着体温。<br>按 <em>I</em> 或 <em>6</em> 随时使用 —— 锁屏密码 0000（速写本上有）。', 6200);
    addHint('ipad_have', 'iPad 到手：按 <b>I</b> 或 <b>6</b> 使用（锁屏密码 0000 / 速写本上有）');
  }

  function injectIPadStyle() {
    if (document.getElementById('ipadExtraStyle')) return;
    const st = document.createElement('style');
    st.id = 'ipadExtraStyle';
    st.textContent = [
      '#ipad .ip-body{width:min(980px,96vw,calc((100dvh - 52px) * 1.4389));max-width:96vw;max-height:calc(100dvh - 52px);aspect-ratio:1554/1080;padding:clamp(6px,1.3vw,13px);border-radius:clamp(14px,2vw,24px);box-sizing:border-box;}',
      '#ipad .ph-tip{margin-top:8px;font-size:11px;letter-spacing:.16em;color:#9d8d95;text-align:center;}',
      '#ipad .ip-screen{container-type:inline-size;background-size:cover !important;background-position:center !important;background-repeat:no-repeat !important;user-select:none;-webkit-user-select:none;touch-action:manipulation;}',
      '#ipad button{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;}',
      '.ipx-status{position:absolute;top:1.5cqw;right:2.2cqw;display:flex;align-items:center;gap:.65cqw;font-size:1.42cqw;font-weight:600;color:#fff;text-shadow:0 1px 4px rgba(160,70,110,.55);z-index:6;}',
      '.ipx-status svg{width:2.1cqw;height:1.6cqw;display:block;}',
      '.ipx-bat{width:2.5cqw;height:1.2cqw;border:.16cqw solid rgba(255,255,255,.92);border-radius:.32cqw;padding:.12cqw;box-sizing:border-box;position:relative;display:block;}',
      '.ipx-bat:after{content:"";position:absolute;right:-.42cqw;top:.25cqw;width:.22cqw;height:.5cqw;background:rgba(255,255,255,.9);border-radius:0 .2cqw .2cqw 0;}',
      '.ipx-bat i{display:block;height:100%;width:98%;background:#fff;border-radius:.12cqw;}',
      '.ipx-hstat{position:absolute;top:1.35cqw;left:2.4cqw;font-size:1.28cqw;color:rgba(255,255,255,.96);text-shadow:0 1px 4px rgba(150,60,110,.6);z-index:6;letter-spacing:.04em;}',
      '.ipx-lw{position:absolute;left:4.8%;top:8.6cqw;width:15%;color:#c4527b;z-index:3;}',
      '.ipx-ring{width:7cqw;height:7cqw;position:relative;margin-left:.4cqw;}',
      '.ipx-ring svg{width:100%;height:100%;display:block;}',
      '.ipx-bpct{font-size:3.8cqw;font-weight:300;margin-top:.7cqw;letter-spacing:.02em;color:#c95780;}',
      '.ipx-lbtns{display:flex;gap:2.1cqw;margin-top:1.3cqw;margin-left:.4cqw;}',
      '.ipx-lbtn{width:4.3cqw;height:4.3cqw;border-radius:50%;background:rgba(255,255,255,.38);display:flex;align-items:center;justify-content:center;color:#c95780;cursor:pointer;border:none;padding:0;transition:background .15s;}',
      '.ipx-lbtn:hover{background:rgba(255,255,255,.65);}',
      '.ipx-lbtn svg{width:2.3cqw;height:2.3cqw;}',
      '.ipx-memo{margin-top:3.6cqw;margin-left:.2cqw;color:#b65c7d;}',
      '.ipx-memo-t{font-size:1.42cqw;font-weight:600;display:flex;align-items:center;gap:.6cqw;}',
      '.ipx-memo-b{font-size:1.3cqw;margin-top:1.2cqw;color:#bd6a89;}',
      '.ipx-memo-note{margin-top:3.2cqw;font-size:1.22cqw;line-height:1.7;color:#c95780;border-left:.28cqw solid rgba(201,87,128,.45);padding-left:.85cqw;}',
      '.ipx-lclock{position:absolute;top:5.3cqw;left:0;right:0;text-align:center;color:#c95780;z-index:2;pointer-events:none;}',
      '.ipx-ldate{font-size:2.05cqw;font-weight:600;letter-spacing:.06em;margin-bottom:.4cqw;color:#d0608c;}',
      '.ipx-ltime{font-size:9.1cqw;font-weight:200;line-height:1.06;letter-spacing:.03em;color:rgba(211,101,143,.14);-webkit-text-stroke:.19cqw rgba(197,82,125,.8);}',
      '.ipx-nc{position:absolute;left:31.5%;width:37%;top:20.2cqw;z-index:4;}',
      '.ipx-nc-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:.8cqw;padding:0 .9cqw;}',
      '.ipx-nc-title{font-size:2.25cqw;color:#fff;font-weight:500;text-shadow:0 1px 8px rgba(170,80,115,.6);letter-spacing:.06em;}',
      '.ipx-nc-x{width:2.7cqw;height:2.7cqw;border-radius:50%;background:rgba(255,255,255,.94);color:#333;border:0;font-size:1.7cqw;cursor:pointer;line-height:1;padding:0;}',
      '.ipx-nc-empty{background:rgba(255,255,255,.55);backdrop-filter:blur(10px);border:0;border-radius:2cqw;padding:.9cqw 2cqw;color:#a45172;font-size:1.3cqw;cursor:pointer;margin-left:auto;display:block;}',
      '.ipx-nc-list{display:flex;flex-direction:column;gap:.8cqw;}',
      '.ipx-card{display:flex;align-items:center;gap:1.05cqw;background:rgba(255,247,251,.84);backdrop-filter:blur(14px);border-radius:2.2cqw;padding:.85cqw 1.2cqw;box-shadow:0 .4cqw 1.6cqw rgba(180,80,120,.12);min-height:4.6cqw;box-sizing:border-box;cursor:pointer;transition:transform .12s;}',
      '.ipx-card:hover{transform:scale(1.015);}',
      '.ipx-card-ic{width:3.7cqw;height:3.7cqw;border-radius:1cqw;overflow:hidden;flex:none;position:relative;box-shadow:0 1px 3px rgba(0,0,0,.12);}',
      '.ipx-card-tx{flex:1;min-width:0;color:#2f242a;}',
      '.ipx-card-tx .tt{font-size:1.44cqw;font-weight:700;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.ipx-card-tx .bd{font-size:1.24cqw;line-height:1.32;margin-top:.14cqw;color:#3d3037;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.ipx-card-tm{font-size:1.12cqw;color:#8f7c85;flex:none;align-self:flex-start;white-space:nowrap;padding-top:.1cqw;}',
      '.ipx-card-thumb{width:3.1cqw;height:3.1cqw;border-radius:.55cqw;background:linear-gradient(150deg,#d6e6c8,#8cb28a);flex:none;position:relative;overflow:hidden;}',
      '.ipx-card-thumb:after{content:"";position:absolute;left:.5cqw;right:.5cqw;bottom:.45cqw;height:1.1cqw;background:#f5f0e8;border-radius:.2cqw;}',
      '@keyframes ipxPillFloat{0%,100%{transform:translateX(-50%) translateY(0)}50%{transform:translateX(-50%) translateY(-.25cqw)}}',
      '.ipx-unlock{position:absolute;bottom:3.2cqw;left:50%;right:auto;width:max-content;max-width:88%;text-align:center;font-size:1.32cqw;line-height:1.2;letter-spacing:.12em;font-weight:700;color:#b23a6c;background:rgba(255,240,248,.78);border:.14cqw solid rgba(255,255,255,.75);border-radius:999px;box-shadow:0 .5cqw 1.8cqw rgba(165,60,105,.28);backdrop-filter:blur(8px);z-index:40;cursor:pointer;padding:.6cqw 2.4cqw;white-space:nowrap;box-sizing:border-box;animation:ipxPillFloat 1.8s ease-in-out infinite;}',
      '.ipx-homebar{position:absolute;bottom:.55cqw;left:32%;right:32%;height:2cqw;display:flex;align-items:center;justify-content:center;z-index:60;cursor:pointer;}',
      '.ipx-homebar i{width:64%;height:.42cqw;border-radius:1cqw;background:rgba(255,255,255,.92);box-shadow:0 1px 5px rgba(120,40,80,.4);display:block;}',
      '.ipx-homebar.dark i{background:rgba(45,35,45,.5);box-shadow:none;}',
      '.ipx-pass-bg{position:absolute;inset:0;background:rgba(60,24,48,.42);backdrop-filter:blur(9px);z-index:1;}',
      '.ipx-pass-wrap{position:absolute;inset:0;z-index:3;}',
      '.ipx-ptitle{position:absolute;top:9.5cqw;left:0;right:0;text-align:center;font-size:2.2cqw;color:#fff;letter-spacing:.25em;text-shadow:0 1px 8px rgba(120,40,80,.5);}',
      '.ipx-pdots{position:absolute;top:14.4cqw;left:0;right:0;display:flex;gap:2.1cqw;justify-content:center;}',
      '.ipx-pdots i{width:1.75cqw;height:1.75cqw;border-radius:50%;border:.18cqw solid rgba(255,255,255,.92);display:block;box-sizing:border-box;}',
      '.ipx-pdots i.on{background:#fff;}',
      '.ipx-pdots.err i{border-color:#ff9aa8;background:rgba(255,110,130,.45);animation:phShake .32s;}',
      '.ipx-ptip{position:absolute;top:18.3cqw;left:0;right:0;text-align:center;font-size:1.3cqw;color:rgba(255,244,248,.9);letter-spacing:.08em;}',
      '.ipx-kp{position:absolute;left:50%;transform:translateX(-50%);bottom:3.8cqw;display:grid;grid-template-columns:repeat(3,7.1cqw);gap:1.2cqw 2.1cqw;justify-items:center;}',
      '.ipx-kp button{width:7.1cqw;height:7.1cqw;border-radius:50%;border:1px solid rgba(255,255,255,.34);background:rgba(255,255,255,.25);color:#fff;font-size:2.85cqw;font-weight:400;cursor:pointer;backdrop-filter:blur(8px);transition:background .12s;}',
      '.ipx-kp button:hover{background:rgba(255,255,255,.42);}',
      '.ipx-kp button:active{transform:scale(.92);}',
      '.ipx-kp button.fn{background:rgba(255,255,255,.1);font-size:1.5cqw;border-color:rgba(255,255,255,.16);}',
      '.ipx-item{position:absolute;width:7.4%;text-align:center;cursor:pointer;z-index:2;transition:transform .12s;}',
      '.ipx-item:hover{transform:scale(1.06);}',
      '.ipx-item:active{transform:scale(.95);}',
      '.ipx-ic{width:100%;aspect-ratio:1;border-radius:22%;position:relative;}',
      '.ipx-art{width:100%;height:100%;box-sizing:border-box;border-radius:22%;overflow:hidden;display:flex;align-items:center;justify-content:center;position:relative;box-shadow:0 .45cqw 1.2cqw rgba(150,60,110,.24);}',
      '.ipx-art svg{width:100%;height:100%;min-width:0;max-width:100%;flex:0 0 100%;display:block;}',
      '.ipx-folder{position:absolute;inset:0;padding:21%;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:13%;box-sizing:border-box;}',
      '.ipx-folder i{display:block;border-radius:24%;box-shadow:inset 0 -2px 4px rgba(0,0,0,.12);}',
      '.ipx-badge{position:absolute;top:-1.15cqw;right:-1.35cqw;min-width:2.8cqw;height:2.35cqw;padding:0 .65cqw;border-radius:2cqw;background:#ff3b30;color:#fff;font-size:1.38cqw;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(180,0,0,.3);z-index:5;box-sizing:border-box;}',
      '.ipx-nm{margin-top:.6cqw;font-size:1.26cqw;line-height:1.3;font-weight:600;color:#5a2b45;text-shadow:0 1px 2px rgba(255,255,255,.95),0 0 5px rgba(255,255,255,.9),0 0 9px rgba(255,235,245,.75);white-space:nowrap;letter-spacing:.02em;}',
      '.ipx-dock{position:absolute;left:7.4%;right:7.4%;bottom:2.35cqw;height:9.7cqw;border-radius:2.8cqw;background:rgba(255,240,247,.44);backdrop-filter:blur(20px);display:flex;align-items:center;justify-content:space-between;box-shadow:inset 0 0 0 1px rgba(255,255,255,.38),0 1cqw 3cqw rgba(160,70,110,.14);z-index:5;padding:0 1.4cqw;box-sizing:border-box;}',
      '.ipx-dock-it{width:7.15cqw;height:7.15cqw;position:relative;cursor:pointer;transition:transform .12s;flex:none;}',
      '.ipx-dock-it:hover{transform:translateY(-.4cqw) scale(1.07);}',
      '.ip-screen .ip-toast{bottom:11%;font-size:1.5cqw;padding:.9cqw 2.2cqw;border-radius:3cqw;background:rgba(35,22,32,.88);color:#ffeef6;max-width:86%;white-space:normal;text-align:center;line-height:1.5;z-index:90;pointer-events:none;box-shadow:0 8px 28px rgba(0,0,0,.3);}',
      '.ipx-app{position:absolute;inset:0;padding-bottom:2.3cqw;box-sizing:border-box;display:flex;flex-direction:column;}',
      '.ipx-appbar{min-height:34px;background:#f7eef2;border-bottom:1px solid #e8d7de;display:flex;align-items:center;gap:1cqw;padding:1.1cqw 1.8cqw;box-sizing:border-box;color:#5c3c49;font-size:1.55cqw;font-weight:600;flex:none;}',
      '.ipx-back{border:0;background:rgba(210,120,155,.15);color:#a84e70;border-radius:2cqw;padding:.35cqw 1.3cqw;font-size:1.35cqw;cursor:pointer;}',
      '.ipx-ghost-btn{border:1px solid rgba(170,90,120,.25);background:#fff;color:#8c4662;border-radius:1.6cqw;padding:.55cqw 1.5cqw;font-size:1.32cqw;cursor:pointer;}',
      '.ipx-primary-btn{border:0;background:linear-gradient(135deg,#ec6b9a,#d94c80);color:#fff;border-radius:1.6cqw;padding:.65cqw 1.8cqw;font-size:1.35cqw;font-weight:600;cursor:pointer;box-shadow:0 4px 12px rgba(217,76,128,.25);}',
      '.ipx-dbar{display:flex;flex-wrap:wrap;align-items:center;gap:.65cqw;padding:.75cqw 1.4cqw;background:#f3e8ee;border-bottom:1px solid #e5d5dc;flex:none;}',
      '.ipx-clr{width:2.2cqw;min-width:20px;height:2.2cqw;min-height:20px;border-radius:50%;border:.18cqw solid rgba(0,0,0,.15);cursor:pointer;padding:0;}',
      '.ipx-clr.on{box-shadow:0 0 0 .28cqw #e07a9f;}',
      '.ipx-tool{border:1px solid #d7c2cb;background:#fff;border-radius:.9cqw;font-size:1.2cqw;padding:.35cqw .9cqw;cursor:pointer;color:#6a4d58;}',
      '.ipx-tool.on{background:#e57aa0;color:#fff;border-color:#e57aa0;}',
      '.ipx-cwrap{flex:1;position:relative;min-height:0;background:#f6f2ea;}',
      '.ipx-cv{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:crosshair;}',
      '.ipx-wx{position:absolute;inset:0;background:#ededed;display:flex;flex-direction:column;padding-bottom:2.3cqw;box-sizing:border-box;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;}',
      '.ipx-wx-top{height:5cqw;min-height:34px;background:linear-gradient(90deg,#259b58,#1f8c4d);color:#fff;display:flex;align-items:center;padding:0 1.8cqw;gap:1.3cqw;font-size:1.65cqw;font-weight:600;flex:none;box-sizing:border-box;}',
      '.ipx-wx-top button{background:rgba(255,255,255,.2);border:0;color:#fff;border-radius:1.6cqw;padding:.32cqw 1.2cqw;cursor:pointer;font-size:1.3cqw;}',
      '.ipx-wx-body{flex:1;display:flex;min-height:0;}',
      '.ipx-wx-side{width:28%;background:#f7f7f7;border-right:1px solid #dedede;display:flex;flex-direction:column;min-height:0;}',
      '.ipx-wx-search{margin:1cqw;padding:.5cqw;border-radius:.8cqw;background:#eaeaea;color:#999;font-size:1.15cqw;text-align:center;}',
      '.ipx-wx-list{flex:1;overflow-y:auto;}',
      '.ipx-wx-it{display:flex;gap:.85cqw;padding:.9cqw 1cqw;cursor:pointer;align-items:center;border-bottom:1px solid #efefef;}',
      '.ipx-wx-it:hover{background:#eef5f0;}',
      '.ipx-wx-it.on{background:#e2f2e8;}',
      '.ipx-wx-av{width:4.1cqw;height:4.1cqw;min-width:28px;min-height:28px;border-radius:1cqw;color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.8cqw;font-weight:700;flex:none;}',
      '.ipx-wx-av.sm{width:3.5cqw;height:3.5cqw;min-width:24px;min-height:24px;font-size:1.4cqw;border-radius:.8cqw;}',
      '.ipx-wx-nm{font-size:1.28cqw;font-weight:600;color:#222;}',
      '.ipx-wx-pv{font-size:1.1cqw;color:#8a8a8a;margin-top:.25cqw;max-width:19cqw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.ipx-wx-main{flex:1;display:flex;flex-direction:column;min-width:0;background:#f5f5f5;}',
      '.ipx-wx-ct{height:4.1cqw;display:flex;align-items:center;justify-content:space-between;padding:0 1.6cqw;font-size:1.42cqw;font-weight:600;color:#333;border-bottom:1px solid #e6e6e6;background:#fafafa;flex:none;}',
      '.ipx-wx-msgs{flex:1;overflow-y:auto;padding:1.5cqw;display:flex;flex-direction:column;gap:1.05cqw;}',
      '.wx-row{display:flex;gap:.75cqw;align-items:flex-start;max-width:86%;}',
      '.wx-row.me{align-self:flex-end;flex-direction:row-reverse;}',
      '.wx-bub{background:#fff;border-radius:1cqw;padding:.75cqw 1.05cqw;font-size:1.28cqw;line-height:1.55;color:#222;box-shadow:0 1px 2px rgba(0,0,0,.05);word-break:break-word;}',
      '.wx-bub em{color:#b5482e;font-style:normal;font-weight:600;}',
      '.wx-row.me .wx-bub em{color:#7a2e1d;}',
      '.wx-row.me .wx-bub{background:#95ec69;}',
      '.wx-snd{font-size:1.02cqw;color:#999;margin-bottom:.25cqw;}',
      '.ipx-wx-comp{background:#fafafa;border-top:1px solid #e4e4e4;padding:.7cqw 1.1cqw;flex:none;}',
      '.ipx-wx-chips{display:flex;gap:.55cqw;flex-wrap:wrap;margin-bottom:.6cqw;}',
      '.ipx-wx-chips button{border:1px solid #cde8d5;background:#eef9f1;color:#2d8a52;border-radius:2cqw;font-size:1.1cqw;padding:.28cqw .85cqw;cursor:pointer;}',
      '.ipx-wx-ipt{display:flex;gap:.7cqw;}',
      '.ipx-wx-ipt input{flex:1;border:1px solid #ddd;border-radius:.8cqw;padding:.5cqw .9cqw;font-size:1.25cqw;font-family:inherit;outline:none;min-width:0;}',
      '.ipx-wx-ipt button{border:0;background:#1aad19;color:#fff;border-radius:.8cqw;padding:.45cqw 1.4cqw;font-size:1.22cqw;cursor:pointer;}',
      '.ipx-xxl{position:absolute;inset:0;background:radial-gradient(circle at 20% 20%,#fff5fa,#f7e3f1);display:flex;flex-direction:column;padding-bottom:2.3cqw;box-sizing:border-box;}',
      '.ipx-xxl-body{flex:1;display:flex;align-items:center;justify-content:center;gap:2.6cqw;min-height:0;padding:1cqw;}',
      '.ipx-xxl-board{width:46cqw;height:46cqw;max-height:100%;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);gap:.5cqw;background:rgba(255,255,255,.68);padding:.75cqw;border-radius:2cqw;box-shadow:0 1cqw 3cqw rgba(190,90,140,.18);box-sizing:border-box;}',
      '.xxl-cell{border-radius:1.2cqw;display:flex;align-items:center;justify-content:center;cursor:pointer;background:rgba(255,255,255,.78);transition:transform .1s,background .1s;}',
      '.xxl-cell:hover{background:#fff;}',
      '.xxl-cell.sel{background:#ffd3e6;box-shadow:0 0 0 .3cqw #ec5c97;transform:scale(1.05);z-index:2;}',
      '.xxl-cell.clr{animation:xxlPop .24s ease forwards;}',
      '.xxl-cell svg{width:84%;height:84%;pointer-events:none;}',
      '@keyframes xxlPop{to{transform:scale(1.28);opacity:.15;}}',
      '.ipx-xxl-side{width:23cqw;color:#6b3d56;display:flex;flex-direction:column;gap:1.2cqw;}',
      '.xxl-score{font-size:2.7cqw;font-weight:800;color:#d94786;}',
      '.xxl-lab{font-size:1.2cqw;color:#9c6b85;letter-spacing:.12em;}',
      '.xxl-rule{font-size:1.18cqw;line-height:1.7;color:#7d566b;background:rgba(255,255,255,.7);padding:1.1cqw 1.2cqw;border-radius:1.4cqw;}',
      '.ipx-yl{position:absolute;inset:0;background:linear-gradient(180deg,#f7fbe9,#eaf5d8);display:flex;flex-direction:column;padding-bottom:2.3cqw;box-sizing:border-box;}',
      '.ipx-yl-board{position:relative;flex:1;margin:.8cqw 2.6cqw .5cqw;background:linear-gradient(180deg,#d9efc2,#c5e6a2);border-radius:2.2cqw;border:1px solid rgba(120,170,80,.28);overflow:hidden;min-height:0;}',
      '.yl-tile{position:absolute;width:10%;height:19.5%;background:linear-gradient(180deg,#fffdf6,#f5ecd8);border:.22cqw solid #decda9;border-radius:1.25cqw;box-shadow:0 .45cqw 0 #cbb894,0 .7cqw 1.1cqw rgba(80,100,40,.22);display:flex;align-items:center;justify-content:center;cursor:pointer;box-sizing:border-box;transition:transform .1s;}',
      '.yl-tile:not(.blocked):hover{transform:translateY(-.25cqw);}',
      '.yl-tile.blocked{filter:brightness(.76) saturate(.75);cursor:not-allowed;}',
      '.yl-tile svg{width:72%;height:72%;pointer-events:none;}',
      '.yl-tray-wrap{padding:.5cqw 2.6cqw 1cqw;}',
      '.yl-tray{display:grid;grid-template-columns:repeat(7,1fr);gap:.7cqw;background:rgba(120,160,80,.24);padding:.65cqw;border-radius:1.5cqw;}',
      '.yl-slot{height:5.4cqw;background:rgba(255,255,255,.55);border-radius:1cqw;display:flex;align-items:center;justify-content:center;}',
      '.yl-mini{width:100%;height:100%;background:#fffdf5;border-radius:1cqw;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 .2cqw #e2d4b5;box-sizing:border-box;}',
      '.yl-mini svg{width:72%;height:72%;}',
      '.yl-over{position:absolute;inset:0;background:rgba(40,60,30,.42);display:flex;align-items:center;justify-content:center;z-index:70;}',
      '.yl-over-card{background:#fffdf5;border-radius:2.2cqw;padding:2.6cqw 4cqw;text-align:center;color:#4b6b32;box-shadow:0 16px 50px rgba(0,0,0,.25);}',
      '.yl-over-card h3{margin:0 0 1cqw;font-size:2.2cqw;}',
      '.yl-over-card p{margin:0 0 1.8cqw;font-size:1.35cqw;color:#77945c;}',
      '.yl-over-card button{margin:0 .5cqw;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function ipIconArt(kind) {
    const svg = function (s) { return '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' + s + '</svg>'; };
    switch (kind) {
      case 'folder1': case 'folder2': case 'folder3': case 'folder4': case 'folder5': case 'folder6': case 'tools': case 'ai':
        const cols = kind === 'ai' ? ['#111','#e8c53a','#28b463','#eee','#eee','#eee','#eee','#eee','#eee'] : ['#6b7d8c','#34495e','#222','#f0c419','#d4a017','#2d3436','#d63031','#8d6e63','#95a5a6'];
        let fh = '<div class="ipx-folder">';
        for (let i = 0; i < 9; i++) fh += '<i style="background:' + cols[i] + ';' + (kind === 'ai' && i > 2 ? 'opacity:.18;' : '') + '"></i>';
        return fh + '</div>';
      case 'clash':
        return svg('<path d="M24 30 L30 15 L43 25 Q51 22 60 25 L72 15 L77 30 Q83 42 80 62 Q79 80 51 80 Q22 80 20 62 Q18 43 24 30Z" fill="#fff" stroke="#202934" stroke-width="5" stroke-linejoin="round"/><path d="M32 50 q4 -5 8 0 M60 50 q4 -5 8 0 M45 61 q5 4 10 0 M21 56 L10 53 M21 63 L9 64 M79 56 L90 53 M79 63 L91 64" fill="none" stroke="#202934" stroke-width="4" stroke-linecap="round"/><path d="M48 54 h5 l-2.5 3z" fill="#202934"/>');
      case 'garageband':
        return svg('<g transform="rotate(-38 50 52)"><rect x="46" y="8" width="8" height="44" rx="2" fill="#8a4b22"/><rect x="43" y="3" width="14" height="10" rx="2" fill="#5a2d14"/><ellipse cx="50" cy="68" rx="23" ry="26" fill="#f28a1e"/><ellipse cx="50" cy="56" rx="17" ry="15" fill="#ffab38"/><circle cx="50" cy="57" r="8" fill="#3b2010"/><rect x="40" y="77" width="20" height="4" rx="1" fill="#3b2010"/><path d="M47 8 V80 M50 8 V80 M53 8 V80" stroke="#ffe7c4" stroke-width=".9" opacity=".7"/></g>');
      case 'cmcc':
        return '<svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;max-width:100%;display:block;border-radius:inherit;overflow:hidden;"><path d="M22 46 C13 46 12 36 20 33 C20 24 30 20 37 24 C42 14 59 14 64 24 C74 22 80 31 76 38 C86 41 84 50 74 50 L26 50" fill="none" stroke="#208ee8" stroke-width="6" stroke-linecap="round"/><path d="M26 58 H72 M34 64 H64" stroke="#208ee8" stroke-width="4" stroke-linecap="round"/><path d="M0 74 H100 V78 C100 90 92 100 80 100 H20 C8 100 0 90 0 78Z" fill="#e83b62"/><text x="50" y="92" text-anchor="middle" fill="#fff" font-size="16" font-weight="900" font-family="Arial,sans-serif">AI+</text></svg>';
      case 'taptap':
        return svg('<text x="50" y="62" text-anchor="middle" fill="#fff" font-size="35" font-weight="900" font-style="italic" font-family="Arial Black,Arial,sans-serif">Tap</text>');
      case 'steam':
        return svg('<circle cx="67" cy="32" r="17" fill="none" stroke="#fff" stroke-width="6.5"/><circle cx="67" cy="32" r="7" fill="#fff"/><circle cx="30" cy="70" r="12" fill="none" stroke="#fff" stroke-width="6.5"/><path d="M40 62 L55 41 M27 60 L14 53 L21 73 L35 78" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>');
      case 'ark':
        return svg('<path d="M18 88 Q14 34 50 18 Q86 34 82 88Z" fill="#3d2b2a"/><ellipse cx="50" cy="54" rx="23" ry="25" fill="#f7dfd2"/><path d="M26 48 Q28 24 52 24 Q74 26 75 48 Q64 38 56 33 Q46 43 26 48Z" fill="#4b3531"/><path d="M18 52 Q10 74 16 94 L26 90 Q20 70 25 52Z M82 52 Q90 74 84 94 L74 90 Q80 70 75 52Z" fill="#3d2b2a"/><ellipse cx="41" cy="55" rx="3.4" ry="4.5" fill="#2f8d96"/><ellipse cx="60" cy="55" rx="3.4" ry="4.5" fill="#2f8d96"/><path d="M45 68 q5 4 10 0" stroke="#b46a70" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M20 100 Q30 78 50 80 Q70 78 80 100Z" fill="#1e252d"/><path d="M40 82 L50 96 L60 82" fill="#e8eef2"/>');
      case 'star':
        return svg('<path d="M0 64 Q30 44 60 62 T100 58 V100 H0Z" fill="#8ed069"/><path d="M0 78 Q40 62 100 80 V100 H0Z" fill="#5da84b"/><ellipse cx="50" cy="49" rx="22" ry="20" fill="#fff8dc"/><circle cx="42" cy="47" r="3" fill="#333"/><circle cx="58" cy="47" r="3" fill="#333"/><ellipse cx="35" cy="54" rx="5" ry="2.5" fill="#ffb0b8"/><ellipse cx="65" cy="54" rx="5" ry="2.5" fill="#ffb0b8"/><path d="M45 28 Q50 12 57 28 Q50 23 45 28Z" fill="#4ca64c"/><circle cx="74" cy="22" r="9" fill="#ffd84d"/><rect x="0" y="90" width="100" height="10" fill="#1c2328"/>');
      case 'xxl':
        return svg('<circle cx="32" cy="37" r="20" fill="#ff5d8f"/><path d="M20 31 Q32 21 44 31 M20 43 Q32 33 44 43" stroke="#fff" stroke-width="4" fill="none" opacity=".8"/><circle cx="68" cy="62" r="22" fill="#ffd23f"/><path d="M50 58 H86 M52 68 H84" stroke="#ff8b2c" stroke-width="6"/><rect x="13" y="62" width="26" height="26" rx="8" fill="#38d9a9" transform="rotate(18 26 75)"/><circle cx="75" cy="25" r="12" fill="#4dabf7"/><circle cx="28" cy="27" r="4" fill="#fff" opacity=".65"/>');
      case 'ylgy':
        return svg('<g fill="#fff"><circle cx="30" cy="36" r="14"/><circle cx="48" cy="28" r="16"/><circle cx="66" cy="34" r="15"/><circle cx="74" cy="50" r="14"/><circle cx="26" cy="54" r="14"/><circle cx="48" cy="52" r="22"/></g><ellipse cx="18" cy="52" rx="8" ry="5" fill="#e8b89a" transform="rotate(-25 18 52)"/><ellipse cx="78" cy="50" rx="8" ry="5" fill="#e8b89a" transform="rotate(25 78 50)"/><ellipse cx="48" cy="54" rx="18" ry="20" fill="#ffe2c9"/><circle cx="41" cy="52" r="2.8" fill="#333"/><circle cx="55" cy="52" r="2.8" fill="#333"/><path d="M44 62 q4 4 8 0" stroke="#b97b6b" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M66 78 Q82 62 92 76 Q84 92 66 90Z" fill="#58b947"/><path d="M72 86 L88 74" stroke="#b8f09a" stroke-width="2.5"/>');
      case 'info':
        return svg('<path d="M50 22 C27 22 15 34 15 49 C15 60 23 69 36 73 L32 84 L46 75 C48 75 49 75 50 75 C73 75 85 63 85 49 C85 34 73 22 50 22Z" fill="#fff"/>');
      case 'music':
        return svg('<path d="M38 68 V26 L76 18 V60" fill="none" stroke="#fff" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="29" cy="69" rx="13" ry="10" fill="#fff"/><ellipse cx="67" cy="61" rx="13" ry="10" fill="#fff"/>');
      case 'mail':
        return svg('<rect x="12" y="24" width="76" height="52" rx="7" fill="#eaf5ff"/><path d="M15 28 L50 54 L85 28" fill="none" stroke="#4a9bee" stroke-width="5" stroke-linejoin="round"/><path d="M15 73 L40 50 M85 73 L60 50" fill="none" stroke="#b8d9fa" stroke-width="3"/>');
      case 'cal':
        return svg('<text x="50" y="32" text-anchor="middle" fill="#e0393e" font-size="17" font-weight="700" font-family="sans-serif">周一</text><text x="50" y="80" text-anchor="middle" fill="#222" font-size="48" font-weight="400" font-family="sans-serif">7</text>');
      case 'safari':
        return svg('<circle cx="50" cy="50" r="39" fill="#2b9cf2"/><circle cx="50" cy="50" r="32" fill="none" stroke="#9fd4ff" stroke-width="1.5" stroke-dasharray="2 3"/><path d="M68 30 L56 56 L30 70 L44 44Z" fill="#fff"/><path d="M68 30 L56 56 L44 44Z" fill="#ff3b30"/>');
      case 'photos':
        const petals = ['#f7b500','#ff9500','#ff3b30','#e83e8c','#8e44ad','#007aff','#34c759','#a3d9a5'];
        let ph = '';
        for (let i = 0; i < 8; i++) ph += '<ellipse cx="50" cy="29" rx="10" ry="20" fill="' + petals[i] + '" opacity=".82" transform="rotate(' + (i * 45) + ' 50 50)"/>';
        return svg(ph);
      case 'camera':
        return svg('<rect x="10" y="18" width="80" height="64" rx="14" fill="#2b2f36"/><circle cx="50" cy="50" r="25" fill="#151922" stroke="#9aa1ab" stroke-width="3"/><circle cx="50" cy="50" r="17" fill="#243b5a"/><circle cx="44" cy="44" r="7" fill="#5fa8e8" opacity=".6"/><circle cx="57" cy="57" r="4" fill="#9be7ff" opacity=".5"/>');
      case 'wechat':
        return svg('<path d="M39 20 C22 20 10 30 10 42 C10 51 17 58 26 61 L23 69 L33 64 C36 65 39 65 42 64 C40 60 39 56 39 52 C39 40 50 31 63 31 C57 24 49 20 39 20Z" fill="#fff"/><circle cx="30" cy="38" r="3.4" fill="#18c938"/><circle cx="47" cy="38" r="3.4" fill="#18c938"/><path d="M63 35 C48 35 39 44 39 55 C39 66 49 74 63 74 C67 74 70 73 73 72 L82 77 L79 69 C87 65 92 60 92 53 C92 43 80 35 63 35Z" fill="#fff"/><circle cx="57" cy="50" r="3" fill="#18c938"/><circle cx="72" cy="50" r="3" fill="#18c938"/>');
      case 'game':
        return svg('<path d="M28 34 H72 C84 34 90 48 92 66 C93 76 82 80 75 71 L69 64 H31 L25 71 C18 80 7 76 8 66 C10 48 16 34 28 34Z" fill="#fff"/><path d="M29 45 V59 M22 52 H36" stroke="#6c4fd8" stroke-width="5" stroke-linecap="round"/><circle cx="67" cy="48" r="3.5" fill="#ff5d8f"/><circle cx="73" cy="55" r="3.5" fill="#2bc5e8"/>');
      case 'draw':
        return svg('<defs><linearGradient id="brGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#ff3d77"/><stop offset="40%" stop-color="#ffb02e"/><stop offset="70%" stop-color="#38d9a9"/><stop offset="100%" stop-color="#4dabf7"/></linearGradient></defs><path d="M20 82 C34 58 54 34 84 16 C76 38 58 68 30 86Z" fill="url(#brGrad)"/><path d="M26 78 C40 56 56 38 76 24" stroke="#fff" stroke-width="2" opacity=".45" fill="none"/>');
    }
    return svg('<circle cx="50" cy="50" r="30" fill="#fff"/>');
  }

  function ipArtHTML(kind) {
    const bg = IP_APP_BG[kind] || 'background:#fff;';
    return '<div class="ipx-art" style="' + bg + '">' + ipIconArt(kind) + '</div>';
  }
  function ipBadgeHTML(b) { return b ? '<span class="ipx-badge">' + b + '</span>' : ''; }
  function ipStatusHTML() {
    return '<div class="ipx-status"><svg viewBox="0 0 32 24"><path d="M2 8 Q16 -2 30 8 M7 14 Q16 7 25 14 M12 19 Q16 15 20 19" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg><span>98%</span><span class="ipx-bat"><i></i></span></div>';
  }
  function ipCellHTML(col, top, kind, name, badge, appKey, msg) {
    const lefts = [13.0, 27.8, 41.0, 54.4, 67.8, 81.6];
    return '<div class="ipx-item" style="left:' + lefts[col] + '%;top:' + top + 'cqw;" data-iapp="' + appKey + '"' +
      (msg ? ' data-msg="' + msg + '"' : '') + ' title="' + name + '">' +
      '<div class="ipx-ic">' + ipArtHTML(kind) + ipBadgeHTML(badge) + '</div>' +
      (name ? '<div class="ipx-nm">' + name + '</div>' : '') + '</div>';
  }

  function ipWallURL() {
    if (ipWallURL.cache) return ipWallURL.cache;
    try {
      if (typeof TEX !== 'undefined' && TEX.ipadWallpaper && TEX.ipadWallpaper.image) {
        const img = TEX.ipadWallpaper.image;
        if (typeof img.toDataURL === 'function') { ipWallURL.cache = img.toDataURL(); return ipWallURL.cache; }
        const w = img.width || img.naturalWidth || 0, h = img.height || img.naturalHeight || 0;
        if (w && h) {
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0);
          ipWallURL.cache = cv.toDataURL();
          return ipWallURL.cache;
        }
        if (img.src) { ipWallURL.cache = img.src; return ipWallURL.cache; }
      }
    } catch (e) { }
    const cv = document.createElement('canvas');
    cv.width = 1400; cv.height = 973;
    const g = cv.getContext('2d');
    const bg = g.createLinearGradient(0, 0, cv.width, cv.height);
    bg.addColorStop(0, '#f8d7e3'); bg.addColorStop(.5, '#f5c2d6'); bg.addColorStop(1, '#e9a8c7');
    g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
    const glow = g.createRadialGradient(1050, 180, 40, 1050, 260, 720);
    glow.addColorStop(0, 'rgba(255,252,255,.85)'); glow.addColorStop(1, 'rgba(255,220,235,0)');
    g.fillStyle = glow; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = 'rgba(255,255,255,.28)';
    for (let i = 0; i < 6; i++) g.fillRect(820 + i * 95, 0, 26, 660);
    g.fillStyle = '#d98fb1'; g.fillRect(0, 650, cv.width, 323);
    g.fillStyle = '#e8a7c3'; g.fillRect(0, 650, cv.width, 22);
    g.fillStyle = '#f2a4c4';
    g.beginPath(); g.moveTo(150, 560); g.lineTo(255, 560); g.lineTo(268, 700); g.lineTo(138, 700); g.closePath(); g.fill();
    g.fillStyle = '#ffd5e5'; g.fillRect(160, 545, 78, 18);
    g.strokeStyle = '#f8e7ef'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(218, 548); g.lineTo(250, 505); g.stroke();
    g.fillStyle = '#d97ea6'; g.fillRect(156, 602, 96, 44);
    g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText('MILK', 172, 632);
    const hx = 780, hy = 430;
    g.fillStyle = '#f9e4ec';
    g.beginPath(); g.ellipse(hx - 150, hy + 230, 95, 42, -.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(hx + 165, hy + 235, 100, 44, .45, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c9779c';
    g.beginPath(); g.arc(hx, hy, 175, Math.PI * .88, Math.PI * 2.15); g.lineTo(hx + 155, hy + 330); g.lineTo(hx - 160, hy + 330); g.closePath(); g.fill();
    g.beginPath(); g.arc(hx - 138, hy + 118, 48, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe8e2';
    g.beginPath(); g.ellipse(hx, hy + 38, 98, 112, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d889ad';
    g.beginPath(); g.moveTo(hx - 104, hy + 10); g.quadraticCurveTo(hx - 90, hy - 92, hx + 5, hy - 80);
    g.quadraticCurveTo(hx + 105, hy - 75, hx + 104, hy + 22); g.quadraticCurveTo(hx + 45, hy - 40, hx + 12, hy - 20);
    g.quadraticCurveTo(hx - 35, hy - 48, hx - 104, hy + 10); g.fill();
    g.fillStyle = '#b85c86';
    g.beginPath(); g.ellipse(hx - 38, hy + 48, 14, 20, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(hx + 40, hy + 48, 14, 20, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(hx - 42, hy + 41, 5, 0, Math.PI * 2); g.arc(hx + 36, hy + 41, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(240,130,160,.38)';
    g.beginPath(); g.ellipse(hx - 58, hy + 74, 17, 8, 0, 0, Math.PI * 2); g.ellipse(hx + 58, hy + 74, 17, 8, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c96a8f'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.arc(hx + 2, hy + 84, 16, .15 * Math.PI, .85 * Math.PI); g.stroke();
    g.fillStyle = '#f7cad9';
    g.beginPath(); g.moveTo(hx - 125, hy + 150); g.quadraticCurveTo(hx, hy + 115, hx + 125, hy + 150); g.lineTo(hx + 185, hy + 370); g.lineTo(hx - 185, hy + 370); g.closePath(); g.fill();
    g.fillStyle = '#e15f8d';
    g.beginPath(); g.moveTo(hx - 30, hy + 140); g.lineTo(hx + 30, hy + 140); g.lineTo(hx, hy + 215); g.closePath(); g.fill();
    for (let i = 0; i < 28; i++) {
      g.save(); g.translate((i * 211) % cv.width, (i * 137) % cv.height); g.rotate(i * .7);
      g.fillStyle = 'rgba(255,235,244,.65)';
      g.beginPath(); g.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    try { ipWallURL.cache = cv.toDataURL(); } catch (e) { ipWallURL.cache = ''; }
    return ipWallURL.cache;
  }

  function renderIPad() {
    if (!ipScreen) return;
    injectIPadStyle();
    if (ipState === 'lock' || ipState === 'pass') {
      const w = ipWallURL();
      ipScreen.style.backgroundImage = w ? 'url(' + w + ')' : 'none';
      if (ipState === 'lock') {
        const notices = [
          { kind: 'folder1', title: '物流状态更新', body: 'seafoofish，订单到达新站点，查看物流详情&gt;&gt;', time: '24分钟前', thumb: true },
          { kind: 'info', title: '年度必吃榜TOP1是…', body: '请选择你的2026年度榜单&gt;&gt;', time: '昨天 20:20' },
          { kind: 'taptap', title: '白银之城公测前瞻发布', body: '后续庆典、开服卡池、联动信息提前官宣&gt;&gt;&gt;', time: '昨天 19:27' },
          { kind: 'star', title: '星布谷地', body: '下载资源中……', time: '昨天 17:51' },
          { kind: 'mail', title: '智能填表：学生午餐满意度调查', body: '后勤处邀请你填写本学期午餐问卷', time: '昨天 17:20' }
        ];
        let cardsHtml = '';
        if (!ipNcHidden) {
          cardsHtml = '<div class="ipx-nc-list">' + notices.map(function (n) {
            return '<div class="ipx-card"><div class="ipx-card-ic">' + ipArtHTML(n.kind) + '</div>' +
              '<div class="ipx-card-tx"><div class="tt">' + n.title + '</div><div class="bd">' + n.body + '</div></div>' +
              '<div class="ipx-card-tm">' + n.time + '</div>' + (n.thumb ? '<div class="ipx-card-thumb"></div>' : '') + '</div>';
          }).join('') + '</div>';
        } else {
          cardsHtml = '<button class="ipx-nc-empty" id="ipNcShow">展开 5 条通知</button>';
        }
        ipScreen.innerHTML =
          ipStatusHTML() +
          '<div class="ipx-lw"><div class="ipx-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="43" fill="none" stroke="rgba(201,87,128,.16)" stroke-width="9"/><circle cx="50" cy="50" r="43" fill="none" stroke="#c95780" stroke-width="9" stroke-dasharray="270" stroke-dashoffset="6" transform="rotate(-90 50 50)" stroke-linecap="round"/><rect x="37" y="30" width="26" height="40" rx="5" fill="none" stroke="#c95780" stroke-width="5"/><line x1="45" y1="62" x2="55" y2="62" stroke="#c95780" stroke-width="4" stroke-linecap="round"/></svg></div>' +
          '<div class="ipx-bpct">98%</div>' +
          '<div class="ipx-lbtns"><button class="ipx-lbtn" id="ipRotBtn" title="旋转锁定"><svg viewBox="0 0 32 32"><path d="M7 12 A10 10 0 0 1 25 10 M25 5 V11 H19 M25 20 A10 10 0 0 1 7 22 M7 27 V21 H13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>' +
          '<button class="ipx-lbtn" id="ipCastBtn" title="设备投屏"><svg viewBox="0 0 32 32"><rect x="7" y="5" width="18" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="2.6"/><line x1="13" y1="23" x2="19" y2="23" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></div>' +
          '<div class="ipx-memo"><div class="ipx-memo-t"><span>▭</span>备忘录</div><div class="ipx-memo-b">无备忘录</div>' +
          '<div class="ipx-memo-note">今天暂无新日程<br>稍事休息</div></div></div>' +
          '<div class="ipx-lclock"><div class="ipx-ldate">12月7日周一 · 丙午年十月廿九</div><div class="ipx-ltime">08:51</div></div>' +
          '<div class="ipx-nc"><div class="ipx-nc-head"><span class="ipx-nc-title">通知中心</span><button class="ipx-nc-x" id="ipNcX" title="收起通知">×</button></div>' + cardsHtml + '</div>' +
          '<div class="ipx-unlock" id="ipSwipe">⌃ 上滑或点击解锁</div>';
        const lockClick = function () { ipGoPass(); };
        ipScreen.onclick = lockClick;
        document.getElementById('ipSwipe').onclick = function (ev) { ev.stopPropagation(); lockClick(); };
        document.getElementById('ipNcX').onclick = function (ev) { ev.stopPropagation(); ipNcHidden = true; Sfx.ui(); renderIPad(); };
        document.getElementById('ipRotBtn').onclick = function (ev) { ev.stopPropagation(); Sfx.ui(); ipToast('竖排方向锁定已切换'); };
        document.getElementById('ipCastBtn').onclick = function (ev) { ev.stopPropagation(); Sfx.ui(); ipToast('正在搜索 316 无线投屏设备……'); };
        const ncShow = document.getElementById('ipNcShow');
        if (ncShow) ncShow.onclick = function (ev) { ev.stopPropagation(); ipNcHidden = false; Sfx.ui(); renderIPad(); };
        ipAttachChrome(false);
        return;
      }
      let dots = '';
      for (let i = 0; i < 4; i++) dots += '<i class="' + (i < ipCode.length ? 'on' : '') + '"></i>';
      let kb = '';
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'esc', '0', '⌫'].forEach(function (k2) {
        const label = k2 === 'esc' ? '取消' : k2;
        kb += '<button class="' + (k2 === 'esc' || k2 === '⌫' ? 'fn' : '') + '" data-k="' + k2 + '">' + label + '</button>';
      });
      ipScreen.onclick = null;
      ipScreen.innerHTML =
        '<div class="ipx-pass-bg"></div><div class="ipx-pass-wrap">' +
        '<div class="ipx-ptitle">输入密码</div>' +
        '<div class="ipx-pdots" id="ipDots">' + dots + '</div>' +
        '<div class="ipx-ptip" id="ipPwTip">' + ipPassTip + '</div>' +
        '<div class="ipx-kp">' + kb + '</div></div>';
      ipScreen.querySelectorAll('.ipx-kp button').forEach(function (b) {
        b.onclick = function (ev) {
          ev.stopPropagation();
          const k2 = b.dataset.k;
          if (k2 === 'esc') { Sfx.ui(); ipState = 'lock'; ipCode = ''; ipPassTip = '输入四位锁屏密码'; renderIPad(); }
          else if (k2 === '⌫') ipBackspace();
          else ipInput(k2);
        };
      });
      ipAttachChrome(false);
      return;
    }
    ipScreen.onclick = null;
    if (ipState === 'home') renderIpHome();
    else if (ipState === 'draw') renderIpDraw();
    else if (ipState === 'wechat') renderIpWx();
    else if (ipState === 'xxl') renderIpXxl();
    else if (ipState === 'ylgy') renderIpYlgy();
    else if (ipState === 'gamemenu') renderIpGameMenu();
  }

  function ipGoPass() {
    Sfx.ui();
    ipState = 'pass';
    ipCode = '';
    ipBusy = false;
    ipPassTip = '提示：四位密码写在速写本里';
    renderIPad();
  }

  function ipAttachChrome(dark) {
    const bar = document.createElement('div');
    bar.className = 'ipx-homebar' + (dark ? ' dark' : '');
    bar.id = 'ipxHomeBar';
    bar.title = (ipState === 'home' || ipState === 'lock') ? '点击放下 iPad（ESC 也可退出）' : '返回 iPad 主屏';
    bar.innerHTML = '<i></i>';
    bar.onclick = function (ev) {
      ev.stopPropagation();
      Sfx.ui();
      if (ipState === 'home' || ipState === 'lock') closeIPad();
      else ipGoHome();
    };
    ipScreen.appendChild(bar);
  }

  function ipGoHome() {
    ipToken++;
    ipCode = '';
    ipBusy = false;
    ipState = state.ipadUnlocked ? 'home' : 'lock';
    renderIPad();
  }

  function renderIpHome() {
    const w = ipWallURL();
    ipScreen.style.backgroundImage = w ? 'url(' + w + ')' : 'none';
    let h = ipStatusHTML() + '<div class="ipx-hstat">08:51　12月7日周一</div>';
    const fDefs = [
      ['实用工具', '554', 'folder1'], ['系统', '73', 'folder2'], ['社交', '', 'folder3'],
      ['游戏', '1', 'folder4'], ['商业', '38', 'folder5'], ['社交网络', '1', 'folder6']
    ];
    fDefs.forEach(function (f, i) {
      h += ipCellHTML(i, 5.2, f[2], f[0], f[1], f[0] === '游戏' ? 'gamemenu' : 'folder', f[0] + ' 文件夹里都是些用不太上的自带小工具');
    });
    const r2 = [
      ['clash', 'Clash Mi', '', 'clash'], ['garageband', '库乐队', '', 'garageband'], ['ai', 'ai', '', 'ai'],
      ['cmcc', '中国移动云盘', '', 'cmcc'], ['taptap', 'TapTap', '1', 'taptap'], ['steam', 'Steam', '', 'steam']
    ];
    r2.forEach(function (r, i) { h += ipCellHTML(i, 16.4, r[0], r[1], r[2], r[3]); });
    h += ipCellHTML(0, 27.8, 'ark', '明日方舟', '', 'ark');
    h += ipCellHTML(1, 27.8, 'star', '星布谷地', '', 'star');
    h += ipCellHTML(4, 27.8, 'xxl', '消消乐', '', 'xxl');
    h += ipCellHTML(5, 27.8, 'ylgy', '羊了个羊', '', 'ylgy');
    const dock = [
      ['info', '14', 'info'], ['music', '', 'music'], ['mail', '', 'mail'], ['cal', '', 'cal'], ['safari', '', 'safari'],
      ['photos', '', 'photos'], ['camera', '', 'camera'], ['wechat', '', 'wechat'], ['game', '', 'gamemenu'], ['draw', '', 'draw'], ['tools', '', 'tools']
    ];
    h += '<div class="ipx-dock">' + dock.map(function (d) {
      return '<div class="ipx-dock-it" data-iapp="' + d[2] + '"><div class="ipx-ic">' + ipArtHTML(d[0]) + ipBadgeHTML(d[1]) + '</div></div>';
    }).join('') + '</div>';
    ipScreen.innerHTML = h;
    ipScreen.querySelectorAll('[data-iapp]').forEach(function (el) {
      el.onclick = function (ev) {
        ev.stopPropagation();
        ipOpenApp(el.dataset.iapp, el.dataset.msg);
      };
    });
    ipAttachChrome(false);
  }

  function ipInput(d) {
    if (ipState !== 'pass' || ipBusy || ipCode.length >= 4) return;
    ipCode += d;
    if (window.Sfx) Sfx.ui();
    renderIPad();
    if (ipCode.length === 4) {
      ipBusy = true;
      if (ipCode === IP_PW) {
        state.ipadUnlocked = true;
        setTimeout(function () {
          ipBusy = false;
          if (!ipOpen || ipState !== 'pass') return;
          ipState = 'home';
          ipCode = '';
          ipPassTip = '输入四位锁屏密码';
          renderIPad();
        }, 220);
      } else {
        if (window.Sfx) Sfx.locked();
        const dd = document.getElementById('ipDots');
        if (dd) dd.classList.add('err');
        const tip = document.getElementById('ipPwTip');
        if (tip) { tip.textContent = '密码错误，请重试'; tip.style.color = '#ffe0e6'; }
        setTimeout(function () {
          ipBusy = false;
          if (ipState !== 'pass') return;
          ipCode = '';
          renderIPad();
        }, 420);
      }
    }
  }
  function ipBackspace() {
    if (ipState !== 'pass' || ipBusy) return;
    ipCode = ipCode.slice(0, -1);
    if (window.Sfx) Sfx.ui();
    renderIPad();
  }

  function ipToast(txt) {
    if (!ipScreen) return;
    ipScreen.querySelectorAll('.ip-toast').forEach(function (old) { if (old.parentElement) old.remove(); });
    const t = document.createElement('div');
    t.className = 'ip-toast';
    t.textContent = txt;
    ipScreen.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 1900);
    setTimeout(function () { if (t.parentElement) t.remove(); }, 2350);
  }

  const IP_TOAST_TEXT = {
    clash: 'Clash Mi：节点延迟 998ms……在学校还是别指望了',
    garageband: '库乐队：已新建工程「晚自习下课铃 Remix」',
    ai: 'AI：已生成《电脑密码推理报告》——答案在速写本里',
    cmcc: '中国移动云盘：正在备份 316 速写本（0.01 KB / 128 GB）',
    taptap: 'TapTap：今日推荐《消消乐》，主屏右侧就能直接玩！',
    steam: 'Steam：站狗正在运行中……本次在线 8 小时（张赫伦已崩溃）',
    ark: '明日方舟：理智不足，建议喝罐魔瓜，或者去消消乐放松一下',
    star: '《星布谷地》资源下载中…… 87%',
    info: '信息 · 朱捷：期末考完来办公室找我，别装没看见。',
    music: '音乐 · 正在播放：《bell_remix》——下课铃 Remix',
    mail: '邮件：没有新邮件，只有一封《校园网维护通知》',
    cal: '日历：12月7日 周一 · 今天暂无新日程，稍事休息',
    safari: 'Safari：校园网认证页面打不开，明天还要上学，先不刷啦',
    photos: '照片：相册里是三张 316 工位合照和一罐粉色魔瓜',
    camera: '相机：咔嚓——拍下了老张对着三横屏皱眉的瞬间',
    tools: '小工具：水平仪显示桌面很平，老张的脾气不太平'
  };
  function ipOpenApp(app, msg) {
    Sfx.ui();
    if (app === 'draw') { ipToken++; ipState = 'draw'; renderIPad(); }
    else if (app === 'wechat') { ipToken++; ipState = 'wechat'; if (!IP_CHATS[ipChat]) ipChat = 0; renderIPad(); }
    else if (app === 'xxl') { xxlStart(); }
    else if (app === 'ylgy') { ylStart(); }
    else if (app === 'gamemenu') { ipToken++; ipState = 'gamemenu'; renderIPad(); }
    else ipToast(msg || IP_TOAST_TEXT[app] || '明天还要上学，先不刷啦');
  }
  function renderIpGameMenu() {
    ipScreen.style.backgroundImage = 'none';
    ipScreen.innerHTML =
      '<div class="ipx-app" style="background:linear-gradient(160deg,#fff3f8,#f4e6ff);">' +
      '<div class="ipx-appbar"><button class="ipx-back" id="ipGmBack">‹ 返回主屏</button><span style="margin-left:.6cqw;">休闲游戏</span></div>' +
      '<div style="flex:1;display:flex;align-items:center;justify-content:center;gap:4cqw;">' +
      '<button class="ipx-ghost-btn" data-g="xxl" style="padding:2.4cqw 4cqw;border-radius:2.4cqw;display:flex;flex-direction:column;align-items:center;gap:1.2cqw;"><div style="width:9cqw;height:9cqw;">' + ipArtHTML('xxl') + '</div><span style="font-size:1.7cqw;color:#7c3c5d;font-weight:700;">消消乐</span></button>' +
      '<button class="ipx-ghost-btn" data-g="ylgy" style="padding:2.4cqw 4cqw;border-radius:2.4cqw;display:flex;flex-direction:column;align-items:center;gap:1.2cqw;"><div style="width:9cqw;height:9cqw;">' + ipArtHTML('ylgy') + '</div><span style="font-size:1.7cqw;color:#5b7d32;font-weight:700;">羊了个羊</span></button>' +
      '</div></div>';
    document.getElementById('ipGmBack').onclick = function () { ipGoHome(); };
    ipScreen.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { ipOpenApp(b.dataset.g); }; });
    ipAttachChrome(true);
  }

  /* ---------------- Procreate 风格画板（能真的画） ---------------- */
  let ipSavedDrawing = null;
  function renderIpDraw() {
    ipScreen.style.backgroundImage = 'none';
    const colors = ['#2a2a2e', '#d0342c', '#e88a2e', '#e8c52e', '#3a9a4e', '#2e6fd0', '#7a4ed0', '#e87ab0'];
    ipScreen.innerHTML =
      '<div class="ipx-app" style="background:#f6f2ea;"><div class="ipx-dbar">' +
      '<span style="font-size:1.35cqw;font-weight:700;color:#8a5c70;margin-right:.4cqw;">Procreate</span>' +
      colors.map(function (c, i) { return '<button class="ipx-clr' + (i === 0 ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '" title="' + c + '"></button>'; }).join('') +
      '<input type="color" id="ipCustomClr" value="#d94c80" title="自选颜色" style="width:2.4cqw;height:2.4cqw;border:0;background:none;cursor:pointer;padding:0;">' +
      '<button class="ipx-tool" data-t="s">细</button><button class="ipx-tool on" data-t="m">中</button><button class="ipx-tool" data-t="l">粗</button>' +
      '<button class="ipx-tool" data-t="e">橡皮</button><button class="ipx-tool" data-t="u">撤销</button><button class="ipx-tool" data-t="c">清空</button>' +
      '<button class="ipx-tool" data-t="b" style="margin-left:auto;background:#e57aa0;color:#fff;border-color:#e57aa0;">‹ 返回主屏</button>' +
      '</div><div class="ipx-cwrap" id="ipCvWrap"><canvas class="ipx-cv" id="ipCv"></canvas></div></div>';
    const cv2 = document.getElementById('ipCv');
    const wrap = document.getElementById('ipCvWrap');
    cv2.width = Math.max(300, Math.round(wrap.clientWidth || 720));
    cv2.height = Math.max(200, Math.round(wrap.clientHeight || 420));
    const g2 = cv2.getContext('2d');
    g2.fillStyle = '#f6f2ea'; g2.fillRect(0, 0, cv2.width, cv2.height);
    if (ipSavedDrawing) {
      const im = new Image();
      im.onload = function () { if (cv2.parentElement) g2.drawImage(im, 0, 0, cv2.width, cv2.height); };
      im.src = ipSavedDrawing;
    }
    g2.lineCap = 'round'; g2.lineJoin = 'round';
    let color = '#2a2a2e', size = 5, eraser = false, drawing = false, lx2 = 0, ly2 = 0;
    const undoStack = [];
    function pos(ev) {
      const r = cv2.getBoundingClientRect();
      return [(ev.clientX - r.left) * (cv2.width / (r.width || 1)), (ev.clientY - r.top) * (cv2.height / (r.height || 1))];
    }
    cv2.onpointerdown = function (ev) {
      drawing = true;
      try { undoStack.push(g2.getImageData(0, 0, cv2.width, cv2.height)); } catch (e) { }
      if (undoStack.length > 20) undoStack.shift();
      const p = pos(ev); lx2 = p[0]; ly2 = p[1];
      g2.strokeStyle = eraser ? '#f6f2ea' : color;
      g2.lineWidth = eraser ? size * 4 : size;
      g2.beginPath(); g2.moveTo(lx2, ly2); g2.lineTo(lx2 + .01, ly2 + .01); g2.stroke();
      try { cv2.setPointerCapture(ev.pointerId); } catch (err) { }
    };
    cv2.onpointermove = function (ev) {
      if (!drawing) return;
      const p = pos(ev);
      g2.strokeStyle = eraser ? '#f6f2ea' : color;
      g2.lineWidth = eraser ? size * 4 : size;
      g2.beginPath(); g2.moveTo(lx2, ly2); g2.lineTo(p[0], p[1]); g2.stroke();
      lx2 = p[0]; ly2 = p[1];
    };
    const endDraw = function () { if (drawing) { drawing = false; try { ipSavedDrawing = cv2.toDataURL(); } catch (e) { } } };
    cv2.onpointerup = endDraw;
    cv2.onpointercancel = endDraw;
    ipScreen.querySelectorAll('.ipx-clr').forEach(function (b) {
      b.onclick = function () {
        color = b.dataset.c; eraser = false; Sfx.ui();
        ipScreen.querySelectorAll('.ipx-clr,.ipx-tool').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      };
    });
    const ci = document.getElementById('ipCustomClr');
    if (ci) ci.oninput = function () { color = ci.value; eraser = false; };
    ipScreen.querySelectorAll('.ipx-tool').forEach(function (b) {
      b.onclick = function () {
        const t = b.dataset.t;
        Sfx.ui();
        if (t === 's') { size = 2; eraser = false; }
        else if (t === 'm') { size = 5; eraser = false; }
        else if (t === 'l') { size = 10; eraser = false; }
        else if (t === 'e') { eraser = !eraser; b.classList.toggle('on', eraser); }
        else if (t === 'u') { const prev = undoStack.pop(); if (prev) g2.putImageData(prev, 0, 0); }
        else if (t === 'c') { undoStack.push(g2.getImageData(0, 0, cv2.width, cv2.height)); g2.fillStyle = '#f6f2ea'; g2.fillRect(0, 0, cv2.width, cv2.height); }
        else if (t === 'b') { ipToken++; ipState = 'home'; renderIPad(); return; }
        if (t === 's' || t === 'm' || t === 'l') {
          eraser = false;
          ipScreen.querySelectorAll('.ipx-tool').forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
        }
        try { ipSavedDrawing = cv2.toDataURL(); } catch (e) { }
      };
    });
    ipAttachChrome(true);
  }

  /* ---------------- 仿微信（双栏：会话列表 + 聊天详情） ---------------- */
  function escHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function syncIpWechat() {
    const grp = IP_CHATS.find(function (c) { return c.name === '316 训练队'; });
    const zc = IP_CHATS.find(function (c) { return c.name === '老张'; });
    if (state.wechatPaperMsg && grp && !grp.msgs.some(function (m) { return m[1].indexOf('菊花') >= 0; })) {
      grp.msgs.push(['老张', '我的菊花有重大情况，群里是否勇士愿意给我送纸']);
    }
    if (state.zhangClue && zc && !zc.msgs.some(function (m) { return m[1].indexOf('想出去？先把电通了') >= 0; })) {
      zc.msgs.push(['老张', '想出去？先把电通了。保险丝有三根：你们班讲台柜一根、你们班储物柜一根、一楼烹饪实训室一根。通了电去四楼机房，主控台抽屉里有<em>大门的钥匙</em>。别跟朱捷说是我说的。']);
    }
  }
  function renderIpWx() {
    ipScreen.style.backgroundImage = 'none';
    syncIpWechat();
    const oldIn = document.getElementById('ipWxInput');
    const draft = oldIn ? oldIn.value : '';
    const hadFocus = oldIn && document.activeElement === oldIn;
    if (!IP_CHATS[ipChat]) ipChat = 0;
    const c = IP_CHATS[ipChat];
    const chips = c.name === '老张' ? ['老张在吗', '密码是多少？', '我去给你送纸', '收到']
      : (c.name === '316 训练队' ? ['收到', '老张加油', '谁去送纸？', '大家最近小心'] : ['在吗', '收到', '哈哈哈哈', '好的']);
    let msgsHtml = '';
    c.msgs.forEach(function (m) {
      const me = m[0] === '我';
      const who = me ? '我' : m[0];
      const avTxt = me ? '我' : (c.name === '316 训练队' ? who.slice(0, 1) : c.name.slice(0, 1));
      const avBg = me ? '#62b88a' : (c.name === '316 训练队' && who === '老张' ? '#b56576' : (c.name === '316 训练队' && who === '张赫伦' ? '#d07c3c' : (c.name === '316 训练队' && who === '虞佳慧' ? '#e58ab0' : c.av)));
      const senderLine = (!me && c.name === '316 训练队') ? '<div class="wx-snd">' + escHtml(who) + '</div>' : '';
      msgsHtml += '<div class="wx-row' + (me ? ' me' : '') + '"><div class="ipx-wx-av sm" style="background:' + avBg + ';">' + escHtml(avTxt) + '</div>' +
        '<div>' + senderLine + '<div class="wx-bub">' + m[1] + '</div></div></div>';
    });
    ipScreen.innerHTML =
      '<div class="ipx-wx"><div class="ipx-wx-top"><button id="ipWxHome">‹ 主屏</button><span>微信</span><span style="margin-left:auto;font-size:1.2cqw;font-weight:400;opacity:.85;">' + IP_CHATS.length + ' 个会话</span></div>' +
      '<div class="ipx-wx-body"><div class="ipx-wx-side"><div class="ipx-wx-search">搜索</div><div class="ipx-wx-list">' +
      IP_CHATS.map(function (ch, i) {
        const last = ch.msgs[ch.msgs.length - 1][1].replace(/<[^>]+>/g, '');
        const paperDot = (ch.name === '316 训练队' && state.wechatPaperMsg && state.zhangToilet !== 'done') ? '<span style="color:#e64a3b;font-size:1.2cqw;">●</span>' : '';
        return '<div class="ipx-wx-it' + (i === ipChat ? ' on' : '') + '" data-i="' + i + '">' +
          '<div class="ipx-wx-av" style="background:' + ch.av + ';">' + escHtml(ch.name[0]) + '</div>' +
          '<div style="min-width:0;flex:1;"><div class="ipx-wx-nm">' + ch.name + '</div><div class="ipx-wx-pv">' + escHtml(last) + '</div></div>' + paperDot + '</div>';
      }).join('') + '</div></div>' +
      '<div class="ipx-wx-main"><div class="ipx-wx-ct"><span>' + c.name + '</span><span style="font-size:1.1cqw;color:#999;font-weight:400;">聊天中</span></div>' +
      '<div class="ipx-wx-msgs" id="ipWxMsgs">' + msgsHtml + '</div>' +
      '<div class="ipx-wx-comp"><div class="ipx-wx-chips">' + chips.map(function (q) { return '<button data-q="' + q + '">' + q + '</button>'; }).join('') + '</div>' +
      '<div class="ipx-wx-ipt"><input id="ipWxInput" type="text" maxlength="80" placeholder="发一条消息…" value=""><button id="ipWxSend">发送</button></div></div></div></div></div>';
    document.getElementById('ipWxHome').onclick = function () { ipGoHome(); };
    ipScreen.querySelectorAll('.ipx-wx-it').forEach(function (it) {
      it.onclick = function () { Sfx.ui(); ipChat = Number(it.dataset.i); renderIpWx(); };
    });
    ipScreen.querySelectorAll('.ipx-wx-chips button').forEach(function (b) {
      b.onclick = function () { ipSendWx(b.dataset.q); };
    });
    const inp = document.getElementById('ipWxInput');
    inp.value = draft;
    document.getElementById('ipWxSend').onclick = function () { ipSendWx(inp.value); };
    inp.addEventListener('keydown', function (ev) {
      ev.stopPropagation();
      if (ev.key === 'Enter') { ev.preventDefault(); ipSendWx(inp.value); }
    });
    const box = document.getElementById('ipWxMsgs');
    if (box) box.scrollTop = box.scrollHeight;
    if (hadFocus) inp.focus();
    ipAttachChrome(true);
  }
  function wxAutoReply(name, text) {
    if (name === '老张') {
      if (text.indexOf('密码') >= 0) return state.knowZhangPw ? ['老张', '密码 316316，别动我别的文件。'] : ['老张', '密码不急，先给我泡杯咖啡。咖啡机在张赫伦工位后面。'];
      if (text.indexOf('纸') >= 0) {
        if (state.zhangToilet === 'waiting' || state.zhangToilet === 'needPaper' || state.zhangToilet === 'going') return ['老张', '三楼男厕 2 号隔间！纸在卢缪博座位右手边，洗手池旁墙上也有卷纸，救命恩人快来！'];
        return ['老张', '纸够用了，别乱跑。最近学校里面不太平，你小心一点。'];
      }
      if (text.indexOf('在吗') >= 0) return ['老张', '在，改项目呢。最近学校里面不太平，你小心一点。'];
      if (text.indexOf('收到') >= 0) return ['老张', '嗯，懂事。'];
      return ['老张', ['嗯。', '先这样，我忙着呢。', '别熬夜，早点回宿舍。'][Math.floor(Math.random() * 3)]];
    }
    if (name === '316 训练队') {
      if (text.indexOf('纸') >= 0) return (state.zhangToilet === 'waiting' || state.zhangToilet === 'needPaper') ? ['老张', '我我我！三楼男厕 2 号隔间，球球了！'] : ['卢缪博', '厕所纸的事已经解决了，别刷屏。'];
      return [['卢缪博', '收到收到。'], ['张赫伦', '站狗要是也有这么好说话就好了。'], ['虞佳慧', '收到～大家注意身体哦。']][Math.floor(Math.random() * 3)];
    }
    if (name === '张赫伦') return ['他', text.indexOf('站狗') >= 0 ? '别提了，它好像又更新了。' : '嗯嗯，我在盯着我家 Steam。'];
    if (name === '虞佳慧学姐') return ['她', ['好呀好呀～', '记得少喝点冰的，对身体好。', '天使认证收到啦！'][Math.floor(Math.random() * 3)]];
    if (name === '卢缪博') return ['他', '嗯。老张的咖啡你看着办。'];
    return ['他', '收到。期末考试之前少惹事。'];
  }
  function ipSendWx(text) {
    const raw = String(text || '').trim();
    if (!raw || !IP_CHATS[ipChat]) return;
    const c = IP_CHATS[ipChat];
    c.msgs.push(['我', escHtml(raw)]);
    const rep = wxAutoReply(c.name, raw);
    if (window.Sfx) Sfx.ui();
    const curIn = document.getElementById('ipWxInput');
    if (curIn) curIn.value = '';
    renderIpWx();
    setTimeout(function () {
      c.msgs.push(rep);
      if (ipOpen && ipState === 'wechat') renderIpWx();
    }, 360);
  }

  /* ---------------- 消消乐（8×8 三消） ---------------- */
  let ipToken = 0;
  let xxlBoard = [], xxlScore = 0, xxlSel = -1, xxlBusy = false, xxlClear = [], xxlMoves = 0;
  function xxlFruitSVG(t) {
    const s = function (inner) { return '<svg viewBox="0 0 64 64">' + inner + '</svg>'; };
    switch (t) {
      case 0: return s('<path d="M32 54 C16 44 12 28 20 22 Q32 16 44 22 C52 28 48 44 32 54Z" fill="#ff4d6d"/><path d="M22 20 L32 14 L42 20 L36 24 L32 21 L28 24Z" fill="#2fbf62"/><g fill="#ffe58a"><circle cx="25" cy="31" r="1.6"/><circle cx="39" cy="31" r="1.6"/><circle cx="32" cy="38" r="1.6"/><circle cx="24" cy="41" r="1.6"/><circle cx="40" cy="41" r="1.6"/></g>');
      case 1: return s('<circle cx="32" cy="34" r="20" fill="#ffd43b"/><circle cx="26" cy="27" r="6" fill="#fff3bf" opacity=".7"/><path d="M33 15 Q40 5 48 12 Q42 18 33 15Z" fill="#40c057"/>');
      case 2: return s('<g fill="#9775fa"><circle cx="25" cy="26" r="10"/><circle cx="39" cy="26" r="10"/><circle cx="18" cy="39" r="10"/><circle cx="32" cy="39" r="10"/><circle cx="46" cy="39" r="10"/><circle cx="32" cy="50" r="10"/></g><circle cx="22" cy="22" r="3" fill="#d0bfff" opacity=".8"/>');
      case 3: return s('<path d="M10 36 A22 22 0 0 0 54 36Z" fill="#2f9e44"/><path d="M15 36 A17 17 0 0 0 49 36Z" fill="#fff"/><path d="M17 36 A15 15 0 0 0 47 36Z" fill="#fa5252"/><g stroke="#333" stroke-width="2" stroke-linecap="round"><line x1="26" y1="40" x2="26" y2="43"/><line x1="38" y1="40" x2="38" y2="43"/><line x1="32" y1="47" x2="32" y2="50"/></g>');
      case 4: return s('<circle cx="32" cy="34" r="21" fill="#339af0"/><circle cx="32" cy="34" r="15" fill="none" stroke="#1971c2" stroke-width="2" stroke-dasharray="3 3"/><circle cx="25" cy="26" r="5" fill="#a5d8ff" opacity=".8"/>');
      default: return s('<path d="M32 12 L39 24 L53 26 L43 36 L45 50 L32 44 L19 50 L21 36 L11 26 L25 24Z" fill="#f783ac"/><path d="M32 18 L37 27 L47 28" stroke="#ffc9de" stroke-width="3" fill="none" stroke-linecap="round"/>');
    }
  }
  function xxlFindMatches(b) {
    const out = [];
    for (let r = 0; r < 8; r++) {
      let c = 0;
      while (c < 8) {
        const v = b[r * 8 + c], st = c;
        while (c < 8 && b[r * 8 + c] === v) c++;
        if (v >= 0 && c - st >= 3) { for (let k = st; k < c; k++) out.push(r * 8 + k); }
      }
    }
    for (let c = 0; c < 8; c++) {
      let r = 0;
      while (r < 8) {
        const v = b[r * 8 + c], st = r;
        while (r < 8 && b[r * 8 + c] === v) r++;
        if (v >= 0 && r - st >= 3) { for (let k = st; k < r; k++) out.push(k * 8 + c); }
      }
    }
    return out;
  }
  function xxlHasMove(b) {
    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8), c = i % 8;
      const cand = [];
      if (c < 7) cand.push(i + 1);
      if (r < 7) cand.push(i + 8);
      for (const j of cand) {
        const tmp = b[i]; b[i] = b[j]; b[j] = tmp;
        const ok = xxlFindMatches(b).length > 0;
        b[j] = b[i]; b[i] = tmp;
        if (ok) return true;
      }
    }
    return false;
  }
  function xxlFillFresh() {
    xxlBoard = [];
    for (let i = 0; i < 64; i++) {
      const c = i % 8, r = Math.floor(i / 8);
      const banned = [];
      if (c >= 2 && xxlBoard[i - 1] === xxlBoard[i - 2]) banned.push(xxlBoard[i - 1]);
      if (r >= 2 && xxlBoard[i - 8] === xxlBoard[i - 16]) banned.push(xxlBoard[i - 8]);
      let v = Math.floor(Math.random() * 6), guard = 0;
      while (banned.indexOf(v) >= 0 && guard++ < 20) v = Math.floor(Math.random() * 6);
      xxlBoard.push(v);
    }
    if (!xxlHasMove(xxlBoard)) xxlFillFresh();
  }
  function xxlStart() {
    ipToken++;
    xxlScore = 0; xxlSel = -1; xxlBusy = false; xxlClear = []; xxlMoves = 0;
    xxlFillFresh();
    ipState = 'xxl';
    renderIPad();
  }
  function renderIpXxl() {
    ipScreen.style.backgroundImage = 'none';
    ipScreen.innerHTML =
      '<div class="ipx-xxl"><div class="ipx-appbar"><button class="ipx-back" id="ipXxlBack">‹ 主屏</button><span>消消乐 · 水果派对</span><span style="margin-left:auto;font-size:1.2cqw;color:#a26b86;">步数 ' + xxlMoves + '</span></div>' +
      '<div class="ipx-xxl-body"><div class="ipx-xxl-board" id="ipXxlBoard">' +
      xxlBoard.map(function (v, i) {
        const sel = xxlSel === i ? ' sel' : '', clr = xxlClear.indexOf(i) >= 0 ? ' clr' : '';
        return '<div class="xxl-cell' + sel + clr + '" data-i="' + i + '">' + (v >= 0 ? xxlFruitSVG(v) : '') + '</div>';
      }).join('') + '</div>' +
      '<div class="ipx-xxl-side"><div><div class="xxl-lab">SCORE 得分</div><div class="xxl-score">' + xxlScore + '</div></div>' +
      '<div class="xxl-rule">点一颗水果，再点它<strong>上下左右相邻</strong>的一颗交换。<br>三个或以上相同水果连成一线就会消除并自动下落补充。<br>（手机触屏直接点也可以）</div>' +
      '<button class="ipx-primary-btn" id="ipXxlRestart">重新开始</button>' +
      '<button class="ipx-ghost-btn" id="ipXxlShuffle">换一盘</button></div></div></div>';
    document.getElementById('ipXxlBack').onclick = function () { ipGoHome(); };
    document.getElementById('ipXxlRestart').onclick = function () { xxlStart(); };
    document.getElementById('ipXxlShuffle').onclick = function () { if (!xxlBusy) { xxlStart(); } };
    ipScreen.querySelectorAll('.xxl-cell').forEach(function (el) {
      el.onclick = function () { xxlPick(Number(el.dataset.i)); };
    });
    ipAttachChrome(true);
  }
  function xxlPick(i) {
    if (xxlBusy || !xxlBoard.length || xxlBoard[i] < 0) return;
    if (xxlSel < 0) { xxlSel = i; Sfx.ui(); renderIpXxl(); return; }
    if (xxlSel === i) { xxlSel = -1; renderIpXxl(); return; }
    const a = xxlSel, r1 = Math.floor(a / 8), c1 = a % 8, r2 = Math.floor(i / 8), c2 = i % 8;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) { xxlSel = i; Sfx.ui(); renderIpXxl(); return; }
    const tmp = xxlBoard[a]; xxlBoard[a] = xxlBoard[i]; xxlBoard[i] = tmp;
    xxlSel = -1;
    if (!xxlFindMatches(xxlBoard).length) {
      xxlBoard[i] = xxlBoard[a]; xxlBoard[a] = tmp;
      Sfx.locked();
      renderIpXxl();
      ipToast('要交换后凑成三个一样的水果才会消除哦');
      return;
    }
    xxlMoves++;
    xxlBusy = true;
    Sfx.ui();
    renderIpXxl();
    xxlResolve();
  }
  function xxlResolve() {
    if (ipState !== 'xxl') return;
    const tok = ipToken;
    const m = xxlFindMatches(xxlBoard);
    if (!m.length) {
      xxlBusy = false;
      if (!xxlHasMove(xxlBoard)) xxlFillFresh();
      renderIpXxl();
      return;
    }
    xxlClear = m;
    xxlScore += m.length * 10;
    renderIpXxl();
    setTimeout(function () {
      if (!ipOpen || ipState !== 'xxl' || tok !== ipToken) return;
      xxlClear.forEach(function (idx) { xxlBoard[idx] = -1; });
      xxlClear = [];
      for (let c = 0; c < 8; c++) {
        const vals = [];
        for (let r = 7; r >= 0; r--) { const v = xxlBoard[r * 8 + c]; if (v >= 0) vals.push(v); }
        for (let r = 7; r >= 0; r--) {
          const k = 7 - r;
          xxlBoard[r * 8 + c] = k < vals.length ? vals[k] : Math.floor(Math.random() * 6);
        }
      }
      renderIpXxl();
      setTimeout(function () {
        if (!ipOpen || ipState !== 'xxl' || tok !== ipToken) return;
        xxlResolve();
      }, 160);
    }, 230);
  }

  /* ---------------- 羊了个羊（叠牌三消，7 格卡槽） ---------------- */
  let ylTiles = [], ylSlot = [], ylCleared = 0, ylScore = 0, ylOver = '', ylUndoUsed = false;
  const YL_TOTAL = 48;
  function ylSymbolSVG(s) {
    const w = function (inner) { return '<svg viewBox="0 0 64 64">' + inner + '</svg>'; };
    switch (s) {
      case 0: return w('<path d="M18 20 L46 52 L34 56 L14 24Z" fill="#ff922b"/><path d="M16 20 Q8 8 20 10 Q24 4 28 14Z" fill="#51cf66"/>');
      case 1: return w('<circle cx="32" cy="34" r="20" fill="#69db7c"/><path d="M32 16 V52 M20 26 Q32 34 44 24 M22 42 Q32 34 44 42" stroke="#2b8a3e" stroke-width="2.5" fill="none"/>');
      case 2: return w('<ellipse cx="32" cy="34" rx="12" ry="22" fill="#fcc419"/><path d="M20 32 Q32 44 44 32" stroke="#2f9e44" stroke-width="7" fill="none"/>');
      case 3: return w('<path d="M32 18 C16 14 12 30 18 46 C23 56 32 50 32 50 C32 50 41 56 46 46 C52 30 48 14 32 18Z" fill="#fa5252"/><path d="M32 18 Q30 10 36 8" stroke="#6b4423" stroke-width="3" fill="none"/>');
      case 4: return w('<path d="M32 10 C24 26 18 34 18 41 A14 14 0 0 0 46 41 C46 34 40 26 32 10Z" fill="#4dabf7"/><ellipse cx="27" cy="38" rx="3" ry="6" fill="#d0ebff"/>');
      case 5: return w('<circle cx="32" cy="34" r="20" fill="#b197fc"/><path d="M18 26 Q34 34 46 22 M16 38 Q34 44 48 32 M24 16 Q30 34 42 50" stroke="#e5dbff" stroke-width="2.5" fill="none"/>');
      case 6: return w('<path d="M12 32 A20 20 0 0 1 52 32Z" fill="#e8590c"/><rect x="25" y="32" width="14" height="20" rx="5" fill="#fff4e6"/><circle cx="24" cy="23" r="3" fill="#ffe8cc"/><circle cx="39" cy="25" r="3" fill="#ffe8cc"/>');
      default: return w('<path d="M40 14 A20 20 0 1 0 50 46 A16 16 0 1 1 40 14Z" fill="#9775fa"/>');
    }
  }
  function ylStart() {
    ipToken++;
    ylTiles = []; ylSlot = []; ylCleared = 0; ylScore = 0; ylOver = ''; ylUndoUsed = false;
    const pos = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) pos.push({ x: 5 + c * 14, y: 4 + r * 20, layer: 0 });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) pos.push({ x: 12 + c * 14, y: 13 + r * 20, layer: 1 });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) pos.push({ x: 20 + c * 18, y: 22 + r * 20, layer: 2 });
    pos.push({ x: 28, y: 32, layer: 3 }, { x: 44, y: 32, layer: 3 }, { x: 60, y: 32, layer: 3 });
    const pool = [];
    for (let g = 0; g < 16; g++) { pool.push(g % 8, g % 8, g % 8); }
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    pos.forEach(function (p, i) { ylTiles.push({ id: i, x: p.x, y: p.y, layer: p.layer, sym: pool[i], state: 'board' }); });
    ipState = 'ylgy';
    renderIPad();
  }
  function ylBlocked(t) {
    for (const u of ylTiles) {
      if (u.state === 'board' && u.layer > t.layer && Math.abs(u.x - t.x) < 10.4 && Math.abs(u.y - t.y) < 20.5) return true;
    }
    return false;
  }
  function ylPick(id) {
    if (ylOver) return;
    const t = ylTiles.find(function (x) { return x.id === id; });
    if (!t || t.state !== 'board') return;
    if (ylBlocked(t)) { ipToast('这张牌被上面的牌压住了，先清上面的'); return; }
    t.state = 'slot';
    ylSlot.push(t);
    Sfx.ui();
    const sameIdx = [];
    ylSlot.forEach(function (s, i) { if (s.sym === t.sym) sameIdx.push(i); });
    if (sameIdx.length >= 3) {
      const kill = sameIdx.slice(0, 3);
      kill.forEach(function (idx) { ylSlot[idx].state = 'gone'; });
      ylSlot = ylSlot.filter(function (s) { return s.state !== 'gone'; });
      ylCleared += 3;
      ylScore += 100;
      if (window.Sfx && Sfx.pickup) Sfx.pickup();
    }
    if (ylCleared >= YL_TOTAL) ylOver = 'win';
    else if (ylSlot.length >= 7) ylOver = 'lose';
    renderIpYlgy();
  }
  function renderIpYlgy() {
    ipScreen.style.backgroundImage = 'none';
    const board = ylTiles.filter(function (t) { return t.state === 'board'; }).sort(function (a, b) { return a.layer - b.layer; });
    let tilesHtml = '';
    board.forEach(function (t) {
      const b = ylBlocked(t);
      tilesHtml += '<div class="yl-tile' + (b ? ' blocked' : '') + '" data-id="' + t.id + '" style="left:' + t.x + '%;top:' + t.y + '%;z-index:' + (t.layer * 10 + 2) + ';">' + ylSymbolSVG(t.sym) + '</div>';
    });
    let trayHtml = '';
    for (let i = 0; i < 7; i++) trayHtml += '<div class="yl-slot">' + (ylSlot[i] ? '<div class="yl-mini">' + ylSymbolSVG(ylSlot[i].sym) + '</div>' : '') + '</div>';
    ipScreen.innerHTML =
      '<div class="ipx-yl"><div class="ipx-appbar" style="background:#f0f6e2;border-color:#dce8c8;color:#4c6b35;">' +
      '<button class="ipx-back" id="ipYlBack">‹ 主屏</button><span>羊了个羊</span>' +
      '<span style="margin-left:.6cqw;font-size:1.2cqw;color:#729452;">消除 ' + ylCleared + '/' + YL_TOTAL + ' · 得分 ' + ylScore + '</span>' +
      '<span style="margin-left:auto;display:flex;gap:.6cqw;"><button class="ipx-ghost-btn" id="ipYlUndo"' + (ylUndoUsed ? ' disabled style="opacity:.45;"' : '') + '>撤回一张</button>' +
      '<button class="ipx-primary-btn" id="ipYlRestart">重新开始</button></span></div>' +
      '<div class="ipx-yl-board">' + tilesHtml + '</div>' +
      '<div class="yl-tray-wrap"><div class="yl-tray">' + trayHtml + '</div></div>' +
      (ylOver ? '<div class="yl-over"><div class="yl-over-card"><h3>' + (ylOver === 'win' ? '🐑 通关成功！你就是羊王！' : '卡槽满了，挑战失败') + '</h3><p>' + (ylOver === 'win' ? '全部叠牌都被你消除干净啦，老张都直呼内行。' : '别慌，洗牌再来一把说不定就过了～') + '</p><button class="ipx-primary-btn" id="ipYlAgain">再来一局</button><button class="ipx-ghost-btn" id="ipYlHome2">返回主屏</button></div></div>' : '') +
      '</div>';
    document.getElementById('ipYlBack').onclick = function () { ipGoHome(); };
    document.getElementById('ipYlRestart').onclick = function () { ylStart(); };
    ipScreen.querySelectorAll('.yl-tile').forEach(function (el) { el.onclick = function () { ylPick(Number(el.dataset.id)); }; });
    const undoBtn = document.getElementById('ipYlUndo');
    if (undoBtn) undoBtn.onclick = function () {
      if (ylUndoUsed || !ylSlot.length || ylOver) return;
      const t = ylSlot.pop();
      t.state = 'board'; t.layer = 100;
      ylUndoUsed = true;
      Sfx.ui();
      renderIpYlgy();
    };
    if (ylOver) {
      document.getElementById('ipYlAgain').onclick = function () { ylStart(); };
      document.getElementById('ipYlHome2').onclick = function () { ipGoHome(); };
    }
    ipAttachChrome(true);
  }

  function openIPad() {
    if (state.ipad <= 0) {
      say(state.ipadReady ? '老张还你的 iPad 就在 316 你的工位桌上（粉色壳），靠近按 E 触发归还。' : '你的 iPad 还在老张那里（送纸支线完成后会还给你）。', 3200);
      refreshSlotSel();
      return;
    }
    ipOpen = true;
    mode = 'ipad';
    ipState = state.ipadUnlocked ? 'home' : 'lock';
    ipCode = '';
    ipBusy = false;
    ipToken++;
    if (!IP_CHATS[ipChat]) ipChat = 0;
    if (ipRoot) ipRoot.classList.remove('hidden');
    renderIPad();
    if (document.pointerLockElement) document.exitPointerLock();
    refreshSlotSel();
  }
  function closeIPad() {
    ipToken++;
    ipOpen = false;
    if (ipRoot) ipRoot.classList.add('hidden');
    if (mode === 'ipad') {
      mode = 'playing';
      if (!isTouch) { try { canvas.requestPointerLock(); } catch (e) { } }
    }
    refreshSlotSel();
  }

  /* ---------------- 电脑登录（水产 root0000 = 速写本第一页；老张 316316 = 咖啡换的） ---------------- */
  const pcRoot = document.getElementById('pc');
  const pcScreen = document.getElementById('pcScreen');
  const PC_ACCOUNTS = {
    shui: { name: '水 产', avatar: '水', pw: 'root0000', acct: '316 训练队 · 域账户' },
    zhang: { name: '老 张', avatar: '张', pw: '316316', acct: '316 训练队 · 教师账户' }
  };
  let pcOpen = false, pcState = 'login', pcCode = '', pcAccount = 'shui';
  function renderPC() {
    if (!pcScreen) return;
    const acc = PC_ACCOUNTS[pcAccount];
    if (pcState === 'login') {
      pcScreen.style.backgroundImage = 'none';
      let dots = '';
      for (let i = 0; i < pcCode.length; i++) dots += '●';
      const rows = [
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
        ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
        ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
        ['z', 'x', 'c', 'v', 'b', 'n', 'm', '⌫']
      ];
      let kb = '';
      rows.forEach(function (r) {
        kb += '<div class="row">';
        r.forEach(function (k2) { kb += '<button data-k="' + k2 + '">' + k2 + '</button>'; });
        kb += '</div>';
      });
      kb += '<div class="row"><button class="wide" data-k="ok">确认</button><button class="wide" data-k="esc">取消</button></div>';
      pcScreen.innerHTML =
        '<div class="pc-login">' +
        '<div class="pc-avatar">' + acc.avatar + '</div>' +
        '<div class="pc-name">' + acc.name + '</div>' +
        '<div class="pc-pass" id="pcPass">' + dots + '<span class="cur"></span></div>' +
        '<div class="pc-acct">' + acc.acct + '</div>' +
        '</div>' +
        '<div class="pc-kb" style="position:absolute;bottom:8px;left:0;right:0;">' + kb + '</div>';
      pcScreen.querySelectorAll('.pc-kb button').forEach(function (b) {
        b.onclick = function () {
          const k2 = b.dataset.k;
          if (k2 === '⌫') pcBack();
          else if (k2 === 'ok') pcEnter();
          else if (k2 === 'esc') closePC();
          else pcInput(k2);
        };
      });
    } else {
      let url = '';
      try { url = (pcAccount === 'zhang' ? TEX.zhangScreen : TEX.wallGreen).image.toDataURL(); } catch (e) { }
      pcScreen.style.backgroundImage = url ? 'url(' + url + ')' : 'none';
      pcScreen.style.backgroundSize = 'cover';
      if (pcAccount === 'zhang') {
        pcScreen.innerHTML = '';
      } else {
        pcScreen.innerHTML =
          '<div class="pc-desk-icons"><span>此电脑</span><span>回收站</span><span>速写扫描件</span></div>' +
          '<div class="pc-note"><div class="t">夜班记录.txt — 记事本</div>' +
          '<div class="b">23:40  走廊里有人走动。\n23:47  监控断了一下，四楼那格。\n00:12  老张说别查了，跳闸而已。\n\n……真的是跳闸吗。</div></div>';
      }
    }
  }
  function pcInput(ch) {
    if (pcCode.length >= 16) return;
    pcCode += ch;
    Sfx.ui();
    renderPC();
  }
  function pcBack() { pcCode = pcCode.slice(0, -1); renderPC(); }
  function pcEnter() {
    if (pcState !== 'login') return;
    const acc = PC_ACCOUNTS[pcAccount];
    if (pcCode === acc.pw) {
      Sfx.ui();
      if (pcAccount === 'shui') {
        state.pcLogin = true;
        try {
          const f = world.floors[3];
          if (f && f.pcScreen) { f.pcScreen.material.map = TEX.wallGreen; f.pcScreen.material.needsUpdate = true; }
        } catch (e) { }
        pcState = 'desktop';
        renderPC();
        setTimeout(function () {
          say('登录成功。桌面是花房和打开的 Steam，记事本还挂着：<br>「23:40 走廊里有人走动。23:47 监控断了一下，四楼那格。」<br>「00:12 老张说别查了，跳闸而已。」<br>最后一行字隔了很久才敲上去：<em>「……真的是跳闸吗。」</em>', 11000);
          addHint('pc_note', '水产的夜班记录：<b>23:47 监控断了一下（四楼）</b>');
          G.clue();
        }, 420);
      } else {
        state.zhangPcOpen = true;
        try {
          const f = world.floors[3];
          if (f && f.zhangScreenMesh) { f.zhangScreenMesh.material.map = TEX.zhangScreen; f.zhangScreenMesh.material.needsUpdate = true; }
        } catch (e) { }
        pcState = 'desktop';
        renderPC();
        setTimeout(function () {
          state.knowPhonePw = true;
          say('老张的微信没退。置顶是「朱捷（25403 班主任）」：<br>「我手机锁屏密码改成 <em>0121</em> 了」<br>「就锁在办公室的手机箱里」「别让学生看见这条」。', 9800);
          addHint('phone_pw', '手机锁屏密码 = <b>0121</b>');
          if (state.phone > 0) setObjective('输入密码，解锁手机');
          else setObjective('去二楼班主任办公室，把手机偷回来');
          G.clue();
        }, 420);
      }
    } else {
      Sfx.locked();
      const p = document.getElementById('pcPass');
      if (p) p.classList.add('err');
      setTimeout(function () { pcCode = ''; renderPC(); }, 400);
    }
  }
  function openPC(kind) {
    kind = kind || 'shui';
    if (kind === 'zhang' && !state.knowZhangPw) {
      say('锁屏。要密码。<br>老张就坐在旁边 —— 去问他要。', 4200);
      return;
    }
    pcAccount = kind;
    pcOpen = true;
    mode = 'pc';
    pcState = (kind === 'shui' ? state.pcLogin : state.zhangPcOpen) ? 'desktop' : 'login';
    pcCode = '';
    renderPC();
    pcRoot.classList.remove('hidden');
    document.exitPointerLock();
    if (pcState === 'login') {
      setTimeout(function () {
        if (kind === 'shui') say('登录界面。账户：<em>水产</em>。<br>密码……速写本的第一页，好像写过一串。', 5200);
        else say('登录界面。账户：<em>老张</em>。<br>密码他刚告诉你了。', 4200);
      }, 300);
    }
  }
  function closePC() {
    pcOpen = false;
    pcRoot.classList.add('hidden');
    if (mode === 'pc') { mode = 'playing'; if (!isTouch) canvas.requestPointerLock(); }
  }
  /* 老张的电脑：锁着 → 要密码 → 解锁看微信 */
  function zhangPC() {
    if (!state.knowZhangPw) {
      say('锁屏，连密码提示都没有。<br>老张就坐在旁边干活 —— 去问问他。', 4600);
      return;
    }
    if (state.zhangPcOpen) { readZhangScreen(); return; }
    openPC('zhang');
  }

  function checkCode() {    if (kpCode === '5403') {
      kpOpen = false;
      ui.kp.classList.add('hidden');
      mode = 'playing';
      state.cabOpen = true;
      Sfx.ui(); setTimeout(() => Sfx.door(), 180);
      say('“咔哒。” 柜门弹开了。<br>最里面压着一根保险丝，铜丝还是亮的，旁边是半盒粉笔。', 5600);
      G.pickup('fuse');
      refreshFocus();
      setObjective('去三楼 316 训练队看看');
      canvas.requestPointerLock();
    } else {
      Sfx.locked();
      kpCode = '';
      renderKp();
      ui.kpDisp.style.color = '#d9534f';
      setTimeout(() => { ui.kpDisp.style.color = '#7fe0a8'; }, 320);
    }
  }

  /* ---------------- 门：按楼层重新挂逻辑 ---------------- */
  function patchDoors() {
    const D = world.doors || {};

    // 四楼电脑房：门禁卡
    if (D.lab4) {
      const rec = world.interacts.find(r => r.door === D.lab4);
      if (rec) {
        rec.prompt = function () {
          if (D.lab4.open) return '关上 · 四楼电脑房';
          if (D.lab4.locked) return state.card > 0 ? '刷卡 · 四楼电脑房' : '四楼电脑房 · <b>需要门禁卡</b>';
          return '打开 · 四楼电脑房';
        };
        rec.use = function () {
          if (D.lab4.locked) {
            if (state.card > 0) {
              D.lab4.locked = false; state.cardUsed = true;
              Sfx.sign();
              say('“滴 ——” 刷卡器变绿。', 2200);
              setObjective('在主控台找大门钥匙');
              setTimeout(() => { if (D.lab4 && !D.lab4.open) world.toggleDoor(D.lab4); }, 300);
            } else {
              Sfx.locked();
              say('读卡器红灯。<br>得弄一张教师门禁卡 —— 二楼教师食堂的打饭窗口也许有。', 4200);
            }
            return;
          }
          world.toggleDoor(D.lab4);
        };
      }
    }

    // 学校大门
    if (D.gate && D.gate.left) {
      const rec = world.interacts.find(r => r.door === D.gate.left);
      if (rec) {
        rec.prompt = function () {
          if (state.gateOpen) return '走出去';
          if (!state.power) return '学校大门 · <b>没有电</b>';
          if (!state.key) return '学校大门 · <b>需要钥匙</b>';
          return '用钥匙打开大门';
        };
        rec.use = function () {
          if (state.gateOpen) return;
          if (!state.power) { Sfx.locked(); say('电子锁一点反应都没有。得先让这栋楼通电。', 3400); return; }
          if (!state.key) { Sfx.locked(); say('门锁死了。锁孔在中间那道横梁上。', 3200); return; }
          state.gateOpen = true;
          [D.gate.left, D.gate.right].forEach(d => {
            d.locked = false; d.open = true; d.col.off = true;
            d.anim = { from: d.leaf.rotation.y, to: d.baseRy + d.swing, t: 0, dur: 1.6 };
          });
          Sfx.gate();
          shakeAmp = 0.05;
          setObjective('走出去');
          say('铁门被推开了。外面全是雾。', 4200);
        };
      }
    }
  }
  patchDoors();

  /* ---------------- 输入 ---------------- */
  const keys = { w: false, a: false, s: false, d: false, shift: false };
  window.addEventListener('keydown', e => {
    if (mode === 'intro') {
      if (e.code === 'Space') { e.preventDefault(); startIntroHold(); }
      return;
    }
    if (mode === 'book') {
      if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); flipBook(-1); }
      if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); flipBook(1); }
      if (e.key === 'Escape') closeBook();
      return;
    }
    if (mode === 'dialog' || talkOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeTalk(); }
      else if (/^[1-9]$/.test(e.key)) { e.preventDefault(); pickTalk(Number(e.key) - 1); }
      return;
    }
    if (mode === 'phone') {
      const pk = e.key;
      if (pk === 'Escape' || pk.toLowerCase() === 't') { closePhone(); return; }
      if (phState === 'off' && (pk === 'Enter' || pk === ' ')) { e.preventDefault(); Sfx.ui(); phState = 'lock'; renderPhone(); return; }
      if (phState === 'lock' && (pk === 'Enter' || pk === ' ' || pk === 'ArrowUp')) { e.preventDefault(); phState = 'code'; phCode = ''; renderPhone(); return; }
      if (phState === 'code') {
        if (pk >= '0' && pk <= '9') phInput(pk);
        if (pk === 'Backspace') { phCode = phCode.slice(0, -1); renderPhone(); }
      }
      return;
    }
    if (mode === 'pc') {
      const ck = e.key;
      if (ck === 'Escape') { closePC(); return; }
      if (pcState === 'login') {
        if (ck === 'Enter') { pcEnter(); return; }
        if (ck === 'Backspace') { pcBack(); return; }
        if (/^[a-zA-Z0-9]$/.test(ck)) { pcInput(ck.toLowerCase()); return; }
      }
      return;
    }
    if (mode === 'ipad') {
      const ik = e.key;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (ik === 'Escape') { e.target.blur(); closeIPad(); }
        return;
      }
      if (ik === 'Escape' || (ik.toLowerCase() === 'i' && !e.repeat)) { closeIPad(); return; }
      if (ipState === 'lock' && (ik === 'Enter' || ik === ' ' || ik === 'ArrowUp')) { e.preventDefault(); ipState = 'pass'; ipCode = ''; ipBusy = false; renderIPad(); return; }
      if (ipState === 'lock' && ik >= '0' && ik <= '9') { e.preventDefault(); ipState = 'pass'; ipCode = ''; ipBusy = false; renderIPad(); ipInput(ik); return; }
      if (ipState === 'pass') {
        if (ik >= '0' && ik <= '9') ipInput(ik);
        if (ik === 'Backspace') ipBackspace();
      }
      return;
    }
    if (mode === 'playing' && !e.repeat) {
      const dm = /^(?:Digit|Numpad)([1-6])$/.exec(e.code || '');
      if (dm) { e.preventDefault(); useHotbarItem(['flashlight','fuse','card','key','phone','ipad'][+dm[1]-1]); return; }
    }
    const k = e.key.toLowerCase();
    if (e.repeat && (k === 'e' || k === 'f' || k === 't' || k === 'i' || k === 'g' || k === 'c' || e.code === 'Space')) return;
    if (k === 'w' || k === 'arrowup') keys.w = true;
    if (k === 's' || k === 'arrowdown') keys.s = true;
    if (k === 'a' || k === 'arrowleft') keys.a = true;
    if (k === 'd' || k === 'arrowright') keys.d = true;
    if (e.key === 'Shift') keys.shift = true;
    if (k === 'c' && mode === 'playing') toggleCrouch();
    if (e.code === 'ControlLeft' && mode === 'playing' && !e.repeat && !e.metaKey && !e.altKey) { e.preventDefault(); toggleCrouch(); }
    if (k === 'e' && mode === 'playing') doInteract();
    if (k === 'f' && mode === 'playing') toggleFlash();
    if (k === 't' && mode === 'playing') openPhone();
    if (k === 'i' && mode === 'playing') openIPad();
    if (k === 'g' && mode === 'playing') drinkMonster();
    if (e.code === 'Space') { e.preventDefault(); tryJump(); }
    if (k === 'r' && mode === 'playing') respawn();
    if (e.key === 'Escape') {
      if (kpOpen) { closeKeypad(); return; }
      if (mode === 'playing' && sitting) { e.preventDefault(); leaveSeat(); return; }
      if (mode === 'paused' && sitting) leaveSeat();
      if (mode === 'playing') pauseGame();
      else if (mode === 'paused') resumeGame();
    }
  });
  window.addEventListener('keyup', e => {
    if (e.code === 'Space') cancelIntroHold();
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') keys.w = false;
    if (k === 's' || k === 'arrowdown') keys.s = false;
    if (k === 'a' || k === 'arrowleft') keys.a = false;
    if (k === 'd' || k === 'arrowright') keys.d = false;
    if (e.key === 'Shift') keys.shift = false;
  });

  const SENS = 0.0044;
  let freeLook = false;      // 指针锁定不可用时，鼠标直接跟随
  let hadLock = false;
  document.addEventListener('mousemove', e => {
    if (mode !== 'playing' || isTouch) return;
    if (!locked && !freeLook) return;
    const k = (locked ? 1 : 1.35) * settings.sens;
    player.yaw -= e.movementX * SENS * k;
    player.pitch -= e.movementY * SENS * k;
    player.pitch = Math.max(-1.05, Math.min(1.3, player.pitch));
  });

  // 点进画面即锁定鼠标（FPS 标准体验）：光标消失、可无限甩动不出屏，ESC 解锁并暂停
  canvas.addEventListener('click', function () {
    if (mode !== 'playing' || isTouch || locked) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () { });
    } catch (e) { }
  });

  /* ---------------- 触屏：右侧滑动看，左侧摇杆走 ---------------- */
  const touchMove = { x: 0, y: 0 };
  let touchRun = false, resetTouchState = null, tbCrouchBtn = null;
  let lookId = null, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', e => {
    if (!isTouch || mode !== 'playing' || e.pointerType === 'mouse') return;
    lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== lookId || mode !== 'playing') return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    player.yaw -= dx * 0.0062;
    player.pitch = Math.max(-1.05, Math.min(1.3, player.pitch - dy * 0.0062));
  });
  const endLook = e => { if (e.pointerId === lookId) lookId = null; };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);

  (function touchControls() {
    const ui2 = {
      root: document.getElementById('touch'),
      stick: document.getElementById('stick'),
      knob: document.getElementById('stickKnob'),
      e: document.getElementById('tbE'),
      f: document.getElementById('tbF'),
      p: document.getElementById('tbP'),
      j: document.getElementById('tbJump'),
      run: document.getElementById('tbRun'),
      crouch: document.getElementById('tbCrouch')
    };
    if (!ui2.stick) return;
    let sid = null, runPid = null;
    function put(e) {
      const r = ui2.stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const max = r.width / 2 - 12;
      const len = Math.hypot(dx, dy) || 1;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      ui2.knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
      touchMove.x = dx / max;
      touchMove.y = dy / max;
    }
    ui2.stick.addEventListener('pointerdown', e => {
      e.preventDefault();
      sid = e.pointerId;
      try { ui2.stick.setPointerCapture(e.pointerId); } catch (err) { }
      put(e);
    });
    ui2.stick.addEventListener('pointermove', e => { if (e.pointerId === sid) put(e); });
    const rel = e => {
      if (e.pointerId !== sid) return;
      sid = null; touchMove.x = 0; touchMove.y = 0;
      ui2.knob.style.transform = 'translate(-50%,-50%)';
    };
    ui2.stick.addEventListener('pointerup', rel);
    ui2.stick.addEventListener('pointercancel', rel);

    const tap = (el, fn) => el && el.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (mode === 'playing') fn();
    });
    tap(ui2.e, () => doInteract());
    tap(ui2.f, () => toggleFlash());
    tap(ui2.p, () => openPhone());
    tap(ui2.j, () => tryJump());
    tap(ui2.crouch, () => toggleCrouch());
    tbCrouchBtn = ui2.crouch;

    const endRun = e => {
      if (e && runPid !== null && e.pointerId !== runPid) return;
      runPid = null; touchRun = false;
      if (ui2.run) ui2.run.classList.remove('on');
    };
    if (ui2.run) {
      ui2.run.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        if (mode !== 'playing' || (runPid !== null && runPid !== e.pointerId)) return;
        runPid = e.pointerId; touchRun = true;
        ui2.run.classList.add('on');
        try { ui2.run.setPointerCapture(e.pointerId); } catch (err) { }
      });
      ui2.run.addEventListener('pointerup', endRun);
      ui2.run.addEventListener('pointercancel', endRun);
      ui2.run.addEventListener('lostpointercapture', endRun);
    }
    window.addEventListener('pointerup', endRun);
    window.addEventListener('pointercancel', endRun);

    resetTouchState = function () {
      sid = null; runPid = null;
      touchMove.x = 0; touchMove.y = 0; touchRun = false;
      ui2.knob.style.transform = 'translate(-50%,-50%)';
      if (ui2.run) ui2.run.classList.remove('on');
    };

    // 手机上点右上角楼层标签 = 暂停
    const ft = document.getElementById('floorTag');
    if (ft) ft.addEventListener('pointerdown', e => { e.preventDefault(); pauseGame(); });

    window.__touchUI = ui2.root;
  })();

  window.addEventListener('blur', () => {
    keys.w = keys.a = keys.s = keys.d = keys.shift = false;
    touchMove.x = 0; touchMove.y = 0; touchRun = false;
    if (resetTouchState) resetTouchState();
  });

  function toggleFlash() {
    if (state.flashlight <= 0) { say('太黑了，什么也看不见。', 1800); return; }
    flashOn = !flashOn;
    Sfx.ui();
    refreshSlotSel();
  }

  /* ---------------- 碰撞 ---------------- */
  const R = 0.28;
  function resolve(pos) {
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < world.colliders.length; i++) {
        const c = world.colliders[i];
        if (c.off) continue;
        const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        let dx = pos.x - nx, dz = pos.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 < R * R) {
          if (d2 > 1e-7) {
            const d = Math.sqrt(d2);
            pos.x += dx / d * (R - d);
            pos.z += dz / d * (R - d);
          } else {
            const pl = pos.x - c.minX, pr = c.maxX - pos.x;
            const pt = pos.z - c.minZ, pb = c.maxZ - pos.z;
            const m = Math.min(pl, pr, pt, pb);
            if (m === pl) pos.x = c.minX - R;
            else if (m === pr) pos.x = c.maxX + R;
            else if (m === pt) pos.z = c.minZ - R;
            else pos.z = c.maxZ + R;
          }
        }
      }
    }
  }

  /* ---------------- 交互射线 ---------------- */
  const ray = new THREE.Raycaster();
  ray.far = 3.8;
  const center = new THREE.Vector2(0, 0);
  const tmpDir = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();
  let curTarget = null;

  // 给每个可交互物算一个“注视点”，用于射线没打中时的角度容错
  function refreshFocus() {
    scene.updateMatrixWorld(true);
    for (const r of world.interacts) {
      if (!r.obj.parent) continue;
      const b = new THREE.Box3().setFromObject(r.obj);
      if (b.isEmpty()) r.focus = r.obj.getWorldPosition(new THREE.Vector3());
      else r.focus = b.getCenter(new THREE.Vector3());
    }
  }
  refreshFocus();

  function pickFallback() {
    const camPos = camera.position;
    camera.getWorldDirection(tmpDir);
    let best = null, bestScore = 1e9;
    for (const r of world.interacts) {
      if (r.taken || r.hidden || !r.obj.parent || !r.focus) continue;
      tmpVec.copy(r.focus).sub(camPos);
      const d = tmpVec.length();
      if (d > (r.range || 2.8)) continue;
      const dot = tmpVec.normalize().dot(tmpDir);
      if (dot < 0.955) continue;              // 约 17° 的容错锥
      const score = d * (1.02 - dot);
      if (score < bestScore) { bestScore = score; best = r; }
    }
    return best;
  }

  // 相机到目标点的 XZ 线段若“完全穿过”某堵墙再出来才到终点，则视为隔墙
  function occludedByWall(pt) {
    const cols = world.colliders;
    if (!cols || !cols.length) return false;
    const cx = camera.position.x, cz = camera.position.z;
    const dx = pt.x - cx, dz = pt.z - cz;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (!c.wall || c.off) continue;
      let tEnter = -Infinity, tExit = Infinity;
      if (Math.abs(dx) < 1e-8) {
        if (cx < c.minX || cx > c.maxX) continue;
      } else {
        const tx1 = (c.minX - cx) / dx, tx2 = (c.maxX - cx) / dx;
        tEnter = Math.max(tEnter, Math.min(tx1, tx2));
        tExit = Math.min(tExit, Math.max(tx1, tx2));
      }
      if (Math.abs(dz) < 1e-8) {
        if (cz < c.minZ || cz > c.maxZ) continue;
      } else {
        const tz1 = (c.minZ - cz) / dz, tz2 = (c.maxZ - cz) / dz;
        tEnter = Math.max(tEnter, Math.min(tz1, tz2));
        tExit = Math.min(tExit, Math.max(tz1, tz2));
      }
      if (tExit <= tEnter) continue;
      const startT = Math.max(0, tEnter), endT = Math.min(1, tExit);
      if (startT > 0.015 && endT < 0.985 && (endT - startT) > 0.02) return true;
    }
    return false;
  }

  function recOfHit(obj) {
    let o = obj;
    while (o && !(o.userData && o.userData.__rec)) o = o.parent;
    return o && o.userData ? o.userData.__rec : null;
  }

  const aimSeen = new Set();
  const aimTmpV = new THREE.Vector3(), aimTmpV2 = new THREE.Vector3();

  function updateAim() {
    const list = [];
    for (const r of world.interacts) {
      if (r.taken || r.hidden) continue;
      if (!r.obj.parent) continue;
      list.push(r.obj);
    }
    camera.updateMatrixWorld();
    ray.setFromCamera(center, camera);
    const hits = ray.intersectObjects(list, true);
    let rec = null;
    aimSeen.clear();
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      const r = recOfHit(h.object);
      if (!r || aimSeen.has(r)) continue;
      aimSeen.add(r);
      if (r.taken || r.hidden || !r.obj.parent) continue;
      if (h.distance > (r.range || 2.8) + 0.12) continue;
      if (occludedByWall(h.point)) continue;
      rec = r;
      break;
    }
    if (!rec) {
      const fr = pickFallback();
      if (fr && !fr.taken && !fr.hidden && fr.obj.parent) {
        const fp = (typeof fr.focus === 'function') ? fr.focus() : fr.focus;
        if (fp && fp.isVector3) aimTmpV.copy(fp);
        else fr.obj.getWorldPosition(aimTmpV);
        camera.getWorldPosition(aimTmpV2);
        const d = Math.hypot(aimTmpV.x - aimTmpV2.x, aimTmpV.y - aimTmpV2.y, aimTmpV.z - aimTmpV2.z);
        if (d <= (fr.range || 2.8) + 0.12 && !occludedByWall(aimTmpV)) rec = fr;
      }
    }
    curTarget = rec;
    updatePrompt();
  }

  function updatePrompt() {
    let text = null;
    if (curTarget && curTarget.prompt) {
      try { text = curTarget.prompt(); } catch (e) { text = null; }
    }
    if (text && mode === 'playing') {
      ui.prompt.innerHTML = '<b>[E]</b> ' + text;
      ui.prompt.classList.add('on');
      ui.cross.classList.add('act');
    } else {
      ui.prompt.innerHTML = '';
      ui.prompt.classList.remove('on');
      ui.cross.classList.remove('act');
    }
  }

  function doInteract() {
    if (mode !== 'playing') return;
    if (!curTarget) { if (sitting) leaveSeat(); return; }
    const rec = curTarget;
    curTarget = null;
    try { rec.use(); } catch (e) { console.error(e); say('USE_ERR: ' + (e && e.message) + ' @' + (e && e.stack ? e.stack.split('\n')[1] : ''), 9000); }
    updatePrompt();
  }

  /* ---------------- 主循环 ---------------- */
  const clock = new THREE.Clock();
  let rafPrev = 0;

  /* ---------------- 高度：楼梯井内按台阶走，平层贴地 ---------------- */
  let lastFloorTagCur = -1;
  function syncFloorTag() {
    if (!world) return;
    const cur = world.current;
    if (cur !== lastFloorTagCur) {
      lastFloorTagCur = cur;
      if (ui.floorTag) ui.floorTag.textContent = FLOOR_LABEL[cur] || (cur + 'F');
    }
  }
  function updateHeight(dt) {
    syncFloorTag();
    const H = 3.4;
    const sg = world.stairGround(player.pos.x, player.pos.z, player.g);
    if (sg !== null) {
      player.g = sg;
    } else {
      player.g = (world.current - 1) * H;
    }
    const lv = Math.round(player.g / H);
    if (Math.abs(player.g - lv * H) < 0.7) {
      const nf = Math.max(1, Math.min(4, lv + 1));
      if (nf !== world.current) {
        world.showFloor(nf);
        if (ui.floorTag) ui.floorTag.textContent = FLOOR_LABEL[nf] || (nf + 'F');
      }
    }
    if (dt > 0) {
      if (Math.abs(player.g - player.gVis) > 0.5) player.gVis = player.g;
      else player.gVis += (player.g - player.gVis) * (1 - Math.exp(-dt * 16));
    } else {
      player.gVis = player.g;
    }
  }

  function moveTowards(cur, target, maxDelta) {
    const d = target - cur;
    if (Math.abs(d) <= maxDelta) return target;
    return cur + (d > 0 ? 1 : -1) * maxDelta;
  }

  function updatePlayer(dt) {
    if (transitioning) return;
    player.jumpCd = Math.max(0, player.jumpCd - dt);
    drinkCd = Math.max(0, drinkCd - dt);

    // 跳跃 + 重力（跳高约 0.51m，配合纯 2D 碰撞防穿门楣）
    if (!player.onGround || player.vy > 0 || player.y > 0) {
      player.vy -= GRAV * dt;
      player.y += player.vy * dt;
    }
    if (player.y <= 0) {
      if (!player.onGround && player.vy < 0) {
        const impact = -player.vy;
        player.y = 0; player.vy = 0; player.onGround = true; player.jumpCd = 0.15;
        if (impact > 2.2) {
          player.landVel += Math.min(2.6, impact * 0.62);
          shakeAmp = Math.max(shakeAmp, Math.min(0.026, (impact - 2.2) * 0.01));
          if (Sfx.land) Sfx.land(impact);
        }
      } else {
        player.y = 0;
        if (player.vy < 0) player.vy = 0;
        player.onGround = true;
      }
    } else {
      player.onGround = false;
    }
    if (player.y > 0.75) { player.y = 0.75; if (player.vy > 0) player.vy = 0; }

    // 落地镜头欠阻尼弹簧（向下为正）
    const landAcc = -190 * player.landDip - 20 * player.landVel;
    player.landVel += landAcc * dt;
    player.landDip += player.landVel * dt;
    if (player.landDip > 0.13) { player.landDip = 0.13; if (player.landVel > 0) player.landVel = 0; }
    else if (player.landDip < -0.02) { player.landDip = -0.02; if (player.landVel < 0) player.landVel = 0; }

    // 蹲伏过渡（C / Ctrl 开关，指数平滑）
    player.crouch += ((player.crouched ? 1 : 0) - player.crouch) * (1 - Math.exp(-dt * 8));

    // 输入向量（保留全局 keys，只在局部锁输入）
    const lockedInput = sitting || scareLock > 0;
    let f = lockedInput ? 0 : ((keys.w ? 1 : 0) - (keys.s ? 1 : 0) - touchMove.y);
    let s = lockedInput ? 0 : ((keys.d ? 1 : 0) - (keys.a ? 1 : 0) + touchMove.x);
    let mag = 0;
    const rawLen = Math.hypot(f, s);
    if (!lockedInput && rawLen >= 0.12) {
      mag = Math.min(1, rawLen);
      f = f / rawLen;
      s = s / rawLen;
    } else {
      f = 0; s = 0;
    }
    const wantsMove = mag > 0.01;

    // 体力：奔跑耗体力，耗尽强制走路并喘（stamina 归零真正力竭）
    const shiftHeld = !lockedInput && !!(keys.shift || touchRun || Math.hypot(touchMove.x, touchMove.y) > 0.88);
    const wantRun = shiftHeld && wantsMove && player.crouch < 0.35 && !player.exhausted && player.stamina > 0;
    if (wantRun) {
      player.stamina = Math.max(0, player.stamina - 20 * dt);
      player.stamRegen = 1.0;
      if (player.stamina <= 0.001) { player.stamina = 0; player.exhausted = true; }
    } else {
      player.stamRegen -= dt;
      if (player.stamRegen <= 0) player.stamina = Math.min(100, player.stamina + (wantsMove ? 15 : 18) * dt);
      if (player.exhausted && player.stamina >= 28) player.exhausted = false;
    }
    if (player.exhausted && wantsMove) {
      player.breathT -= dt;
      if (player.breathT <= 0) { player.breathT = 1.4; Sfx.breathe(); }
    } else if (!player.exhausted && player.breathT > 0.6) {
      player.breathT = 0.6;
    }
    if (wantRun && player.stamina < 25) {
      player.hbT -= dt;
      if (player.hbT <= 0) { player.hbT = 2.6; Sfx.heartbeat(); }
    } else {
      player.hbT = 0.8;
    }
    player.runBlend += ((wantRun ? 1 : 0) - player.runBlend) * (1 - Math.exp(-dt * 8));

    // 目标速度与水平惯性（moveTowards 线性逼近）
    const cw = player.onGround ? player.crouch : player.crouch * 0.5;
    let targetSpd = (WALK + (RUN - WALK) * (wantRun ? 1 : 0));
    targetSpd = targetSpd * (1 - cw) + CROUCH_SPD * cw;
    targetSpd *= mag;
    const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
    const tvx = (-sy * f + cy * s) * targetSpd;
    const tvz = (-cy * f - sy * s) * targetSpd;

    if (player.onGround) {
      const curSpd = Math.hypot(player.vx, player.vz);
      let rate = ACCEL;
      if (curSpd > 0.05 && targetSpd > 0.05 &&
          (player.vx * tvx + player.vz * tvz) / (curSpd * targetSpd) < -0.3) {
        rate = TURN_ACCEL;
      } else if (!wantsMove || targetSpd < curSpd - 0.05) {
        rate = DECEL;
      }
      player.vx = moveTowards(player.vx, tvx, rate * dt);
      player.vz = moveTowards(player.vz, tvz, rate * dt);
    } else if (wantsMove) {
      player.vx = moveTowards(player.vx, tvx, AIR_ACCEL * dt);
      player.vz = moveTowards(player.vz, tvz, AIR_ACCEL * dt);
    }
    if (!player.onGround) {
      const sp = Math.hypot(player.vx, player.vz);
      const cap = Math.max(player.airMaxSpd || RUN, RUN);
      if (sp > cap && sp > 1e-5) { player.vx *= cap / sp; player.vz *= cap / sp; }
    }

    // 位移、碰撞与跨梯防瞬移（上跨 >0.45 或下跨 <-0.55 回退本帧位移）
    const px0 = player.pos.x, pz0 = player.pos.z;
    let blkX = true, blkZ = true;
    if (!sitting) {
      const wantDx = player.vx * dt, wantDz = player.vz * dt;
      player.pos.x += wantDx;
      player.pos.z += wantDz;
      resolve(player.pos);
      const sgTry = world.stairGround ? world.stairGround(player.pos.x, player.pos.z, player.g) : null;
      if (sgTry !== null && (sgTry - player.g > 0.45 || sgTry - player.g < -0.55)) {
        player.pos.x = px0;
        player.pos.z = pz0;
        resolve(player.pos);
      }
      // 边界（世界已经扩到 x -49.4 ~ 24.4，别再卡在老的 ±19）
      player.pos.x = Math.max(-49.2, Math.min(24.0, player.pos.x));
      player.pos.z = Math.max(-15, Math.min(15.6, player.pos.z));

      const actDx = player.pos.x - px0, actDz = player.pos.z - pz0;
      blkX = Math.abs(wantDx) <= 1e-5; blkZ = Math.abs(wantDz) <= 1e-5;
      if (!blkX && (Math.sign(actDx) !== Math.sign(wantDx) || Math.abs(actDx) < Math.abs(wantDx) * 0.35)) {
        player.vx = 0; blkX = true;
      }
      if (!blkZ && (Math.sign(actDz) !== Math.sign(wantDz) || Math.abs(actDz) < Math.abs(wantDz) * 0.35)) {
        player.vz = 0; blkZ = true;
      }
    } else {
      player.vx = 0; player.vz = 0;
    }

    updateHeight(dt);
    if (!sitting) resolve(player.pos);

    const movedRaw = Math.hypot(player.pos.x - px0, player.pos.z - pz0);
    const movedDist = (movedRaw < 0.0005 || (blkX && blkZ)) ? 0 : movedRaw;
    player.hSpeed = Math.min(8, movedDist / Math.max(dt, 1e-4));
    player.running = wantRun && player.hSpeed > 2.9;

    // 脚步声与 bob 相位：只按碰撞后的真实位移推进
    const stride = (1.08 + (1.48 - 1.08) * player.runBlend) * (1 - player.crouch) + 0.85 * player.crouch;
    if (player.onGround) {
      player.bob += movedDist * Math.PI / stride;
      player.stepAcc += movedDist;
      if (player.stepAcc >= stride) {
        player.stepAcc -= stride;
        const isRunGait = player.runBlend > 0.5 && player.hSpeed > 3.0;
        const sgStep = world.stairGround ? world.stairGround(player.pos.x, player.pos.z, player.g) : null;
        Sfx.step(isRunGait, player.crouch > 0.5, sgStep !== null ? 'concrete' : undefined);
      }
    }

    // bob 幅度 / 呼吸静止浮动
    const spdK = Math.min(1.15, player.hSpeed / 2.6);
    let ampY = 0.020 + (0.040 - 0.020) * player.runBlend;
    ampY = (ampY * (1 - player.crouch) + 0.011 * player.crouch) * spdK;
    const activeTarget = (player.onGround && (movedDist > 0 || player.hSpeed > 0.2)) ? 1 : 0;
    player.bobAmp += (activeTarget - player.bobAmp) * (1 - Math.exp(-dt * 10));
    const activeK = player.bobAmp;
    const nowSec = performance.now() / 1000;
    const bobYTarget = sitting ? 0 : (-Math.abs(Math.sin(player.bob)) * ampY * activeK + Math.sin(nowSec * 1.7) * 0.0025 * (1 - activeK));
    player.bobY += (bobYTarget - player.bobY) * (1 - Math.exp(-dt * 14));

    // 镜头 roll（pitch 不加 bob，保护 VRM 第一人称低头计算）
    const latVel = player.vx * cy - player.vz * sy;
    const strafeRoll = Math.max(-0.011, Math.min(0.011, -latVel * 0.004));
    let rollAmp = 0.0035 + (0.0085 - 0.0035) * player.runBlend;
    rollAmp = rollAmp * (1 - player.crouch) + 0.0018 * player.crouch;
    const wantRoll = strafeRoll + Math.sin(player.bob) * rollAmp * activeK;
    player.roll += (wantRoll - player.roll) * (1 - Math.exp(-dt * 10));

    // 体力条
    ui.stam.classList.toggle('on', player.stamina < 99);
    ui.stam.classList.toggle('low', player.stamina < 28 || player.exhausted);
    ui.stam.firstElementChild.style.width = player.stamina + '%';
    if (tbCrouchBtn) tbCrouchBtn.classList.toggle('on', player.crouched);

    // 相机
    shakeAmp *= Math.pow(0.0016, dt);
    const sh = shakeAmp;
    const eyeH = curEyeH();
    let drinkPitch = 0, drinkRoll = 0;
    if (drinkAnimT >= 0) {
      drinkAnimT += dt;
      const dp = drinkAnimT / 0.85;
      if (dp >= 1) drinkAnimT = -1;
      else {
        const ds = Math.sin(dp * Math.PI);
        drinkPitch = ds * 0.09;
        drinkRoll = ds * 0.035;
      }
    }
    camera.position.set(
      player.pos.x + (sitting ? 0 : (Math.random() - 0.5) * sh),
      player.gVis + player.y + eyeH + player.bobY - player.landDip + (sitting ? 0 : (Math.random() - 0.5) * sh),
      player.pos.z + (sitting ? 0 : (Math.random() - 0.5) * sh)
    );
    camera.rotation.set(player.pitch + drinkPitch, player.yaw, player.roll + drinkRoll);

    // 奔跑 FOV 平滑外扩
    const fovRunK = player.runBlend * Math.max(0, Math.min(1, (player.hSpeed - 2.6) / 2.2)) * (player.exhausted ? 0 : 1);
    const wantFov = BASE_FOV + 4.5 * fovRunK;
    player.fov += (wantFov - player.fov) * (1 - Math.exp(-dt * 6));
    if (Math.abs(wantFov - player.fov) < 0.01) player.fov = wantFov;
    if (Math.abs(camera.fov - player.fov) > 0.005 || (player.fov === wantFov && camera.fov !== wantFov)) {
      camera.fov = player.fov;
      camera.updateProjectionMatrix();
    }

    // 手电
    const want = (flashOn && state.flashlight > 0) ? 3.6 : 0;
    flashLevel += (want - flashLevel) * Math.min(1, dt * 14);
    flashlight.intensity = flashLevel + (flashLevel > 0.1 ? (Math.random() - 0.5) * 0.06 : 0);
    flashlight.castShadow = flashLevel > 0.03;   // 关灯时跳过整个阴影渲染 pass
    refreshSlotSel();
  }

  function updateDoors(dt) {
    for (const d of world.doors) {
      if (!d.anim) continue;
      d.anim.t += dt;
      const k = Math.min(1, d.anim.t / d.anim.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      if (d.foldPanels) {
        // 折叠门：各门板绕铰链交替正反向旋转，之字形折叠
        const p = d.open ? e : 1 - e;
        for (let i = 0; i < d.foldPanels.length; i++) {
          d.foldPanels[i].rotation.y = (i % 2 === 0 ? 1 : -1) * (d.foldAngle || 1.45) * p;
        }
      } else if (d.slideFrom !== undefined) {
        // 推拉门：门扇沿墙滑动
        d.leaf.position.x = d.slideFrom + (d.slideTo - d.slideFrom) * (d.open ? e : 1 - e);
      } else {
        d.leaf.rotation.y = d.anim.from + (d.anim.to - d.anim.from) * e;
      }
      if (k >= 1) {
        d.anim = null;
        if (!d.open && d.col) d.col.off = false;
      }
    }
  }

  function updateLamps(dt) {
    const t = performance.now() / 1000;
    const dark = t < blackoutUntil;
    for (const l of world.lamps) {
      let target = 0;
      if (!dark) {
        if (state.power) {
          if (l.pOn === undefined) l.pOn = (Math.sin(l.phase * 37.7) * 0.5 + 0.5) < 0.52;
          if (l.pOn) {
            target = l.base * 0.88 * (0.92 + 0.08 * Math.sin(t * 2.3 + l.phase));
            const fl = Math.max(l.flick || 0, 0.3);
            if (l.dipUntil && t < l.dipUntil) target *= 0.1;
            else if (Math.random() < fl * 0.12 * dt) { l.dipUntil = t + 0.06 + Math.random() * 0.14; Sfx.flicker(); }
          } else {
            target = 0;
          }
        } else {
          // 通电前：大部分灯死着，偶尔抽搐一下
          const f = Math.sin(t * (0.6 + l.phase * 0.2) + l.phase) * 0.5 + 0.5;
          if (f > 0.997 - l.flick * 0.002) target = 0.22 + Math.random() * 0.2;
        }
      }
      l.light.intensity += (target - l.light.intensity) * Math.min(1, dt * 16);
      const k = Math.min(1, l.light.intensity / 1.2);
      l.tubeMat.color.setRGB(0.10 + k * 0.80, 0.12 + k * 0.84, 0.14 + k * 0.86);
    }

    // 灯池：把当前楼层“最亮且最近”的几盏映射到固定光源，其余只保留灯管自发光
    lampCands.length = 0;
    for (const l of world.lamps) {
      const it = l.light.intensity;
      if (it < 0.03 || !l.wpos) continue;
      const dx = l.wpos.x - camera.position.x, dy = l.wpos.y - camera.position.y, dz = l.wpos.z - camera.position.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 900) continue;                       // 30 米外已经被雾吞掉
      l._s = it / (1 + d2 * 0.03);
      lampCands.push(l);
    }
    lampCands.sort((a, b) => b._s - a._s);
    for (let i = 0; i < lampPool.length; i++) {
      const pl = lampPool[i], l = lampCands[i];
      if (l) {
        pl.position.copy(l.wpos);
        pl.color.copy(l.light.color);
        pl.distance = l.light.distance;
        pl.decay = l.light.decay;
        pl.intensity = l.light.intensity;
      } else if (pl.intensity !== 0) pl.intensity = 0;
    }
  }

  /* ---------------- NPC 巡逻（老张：工位 ↔ 咖啡机，多路点绕开工位椅） ---------------- */
  function updatePatrols(dt) {
    const list = world.patrols || [];
    for (const p of list) {
      if (p.col && p.dx === undefined) {
        p.dx = (p.col.minX + p.col.maxX) / 2 - p.g.position.x;
        p.dz = (p.col.minZ + p.col.maxZ) / 2 - p.g.position.z;
      }
      if (p.wait > 0) {
        p.wait -= dt;
        // 端点停留时转身面对工位 / 咖啡机
        const fr = (p.idx === 0) ? p.faceA : (p.idx === p.pts.length - 1 ? p.faceB : null);
        if (fr !== null && fr !== undefined) {
          let dy = fr - p.g.rotation.y;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          p.g.rotation.y += dy * Math.min(1, dt * 5);
        }
        continue;
      }
      const tgt = p.pts[p.idx];
      const dx = tgt.x - p.g.position.x, dz = tgt.z - p.g.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.06) {
        p.idx += p.dir;
        if (p.idx <= 0) { p.idx = 0; p.dir = 1; p.wait = 2.4 + Math.random() * 2.6; }
        else if (p.idx >= p.pts.length - 1) { p.idx = p.pts.length - 1; p.dir = -1; p.wait = 2.4 + Math.random() * 2.6; }
        continue;
      }
      const step = Math.min(d, p.speed * dt);
      p.g.position.x += dx / d * step;
      p.g.position.z += dz / d * step;
      p.g.rotation.y = Math.atan2(dx, dz);
      if (p.col) {
        const cx = p.g.position.x + p.dx, cz = p.g.position.z + p.dz;
        p.col.minX = cx - p.hw; p.col.maxX = cx + p.hw;
        p.col.minZ = cz - p.hd; p.col.maxZ = cz + p.hd;
      }
    }
  }

  /* 316 在 room316Group 里（整体旋转 180°+平移）：组内坐标 → 世界坐标为 (-x-26.4, -z)。
     走动 NPC 的碰撞盒登记在世界空间，位置却在组内空间，所以 mirror 的 NPC 每帧要换算。 */
  function wbWriteCol(w) {
    if (!w.col) return;
    if (w.mirror) {
      const cx = -w.walkG.position.x - 26.4, cz = -w.walkG.position.z;
      w.col.minX = cx - w.hw; w.col.maxX = cx + w.hw;
      w.col.minZ = cz - w.hd; w.col.maxZ = cz + w.hd;
    } else {
      const cx = w.walkG.position.x + (w.dx || 0), cz = w.walkG.position.z + (w.dz || 0);
      w.col.minX = cx - w.hw; w.col.maxX = cx + w.hw;
      w.col.minZ = cz - w.hd; w.col.maxZ = cz + w.hd;
    }
  }
  /* ---------------- iPad 归还过场动画（送纸奖赏） ---------------- */
  let ipadCs = null;
  const csV1 = new THREE.Vector3(), csLookTarget = new THREE.Vector3();
  function startIPadCutscene() {
    if (mode !== 'playing' || !state.ipadReady || state.ipad > 0 || ipadCs) return;
    const zw = (world.walkabouts || []).find(function (w) { return w.key === 'zhang'; });
    if (!zw) return;
    if (sitting) clearSitSilent();
    resetMotionForCutscene();
    mode = 'cutscene';
    curTarget = null;
    updatePrompt();
    ui.cross.style.opacity = '0';
    ui.hud.classList.add('gone');
    zw.state = 'cutscene';
    zw.walkG.visible = true;
    if (zw.idleG !== zw.walkG) zw.idleG.visible = false;
    world.setZhangWalk(true);
    zw.walkG.position.set(-47.25, 0, -4.95);
    zw.walkG.rotation.y = 0;
    ipadCs = {
      t: 0, zw: zw, stage: 0, idx: 0,
      camFrom: camera.position.clone(),
      camTo: new THREE.Vector3(18.85, 6.8 + 1.58, 3.50),
      look: new THREE.Vector3(18.95, 7.70, 4.55),
      outPts: [{ x: -47.25, z: -3.55 }, { x: -46.02, z: -3.62 }],
      backPts: [{ x: -47.25, z: -3.55 }, { x: -47.25, z: -4.95 }, { x: zw.home.x, z: zw.home.z }]
    };
    csLookTarget.copy(ipadCs.look);
  }

  function csMove(walkG, pts, idx, speed, dt) {
    const tgt = pts[idx];
    const dx = tgt.x - walkG.position.x, dz = tgt.z - walkG.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.04) return idx + 1;
    const step = Math.min(d, speed * dt);
    walkG.position.x += dx / d * step;
    walkG.position.z += dz / d * step;
    walkG.rotation.y = Math.atan2(dx, dz);
    return idx;
  }

  function updateCutscene(dt) {
    const cs = ipadCs;
    if (!cs) return;
    cs.t += dt;
    const t = cs.t;
    const g = cs.zw.walkG;
    const ck = Math.min(1, t / 1.1);
    const ce = ck * ck * (3 - 2 * ck);
    camera.position.lerpVectors(cs.camFrom, cs.camTo, ce);

    if (cs.stage === 0) {
      cs.idx = csMove(g, cs.outPts, cs.idx, 1.05, dt);
      g.getWorldPosition(csV1); csV1.y += 1.22;
      csLookTarget.copy(csV1);
      if (cs.idx >= cs.outPts.length) {
        cs.stage = 1;
        world.setZhangWalk(false);
        if (world.zhangPlayTake) world.zhangPlayTake();
        Sfx.pickup();
        say('老张走到你身侧，把 iPad 递过来：<br>「iPad 还给你咯。上课可别再玩了，不然下次……我就只能让你妈妈来拿了。」', 6600);
      }
    } else if (cs.stage === 1) {
      let dy = (Math.PI / 2) - g.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      g.rotation.y += dy * Math.min(1, dt * 6);
      g.getWorldPosition(csV1); csV1.y += 1.46;
      csLookTarget.copy(csV1);
      if (t > 4.0 && state.ipadReady) {
        state.ipadReady = false;
        world.hideRewardIPad();
        if (state.ipad <= 0) { state.ipad = 1; updateInv(); }
      }
      if (t >= 9.4) {
        cs.stage = 2; cs.idx = 0;
        world.setZhangWalk(true);
      }
    } else if (cs.stage === 2) {
      cs.idx = csMove(g, cs.backPts, cs.idx, 1.15, dt);
      if (t < 10.9) {
        g.getWorldPosition(csV1); csV1.y += 1.25;
        csLookTarget.copy(csV1);
      } else {
        csLookTarget.set(18.95, 7.62, 4.55);
      }
      if (cs.idx >= cs.backPts.length) {
        g.position.set(cs.zw.home.x, 0, cs.zw.home.z);
        g.rotation.y = cs.zw.home.ry;
        world.setZhangWalk(false);
        cs.zw.state = 'idle'; cs.zw.t = 45;
        if (state.zhangToilet === 'returning') state.zhangToilet = 'done';
        state.ipad = 1; state.ipadReady = false; state.ipadCutsceneDone = true;
        updateInv();
        addHint('ipad_have', 'iPad 到手：按 <b>I</b> 或 <b>6</b> 使用（锁屏密码 0000 / 速写本上有）');
        player.yaw = Math.PI; player.pitch = -0.10;
        camera.position.copy(cs.camTo);
        ipadCs = null;
        mode = 'playing';
        ui.hud.classList.remove('gone');
        ui.cross.style.opacity = '';
        say('老张回自己工位去了。iPad 已经在你身上 —— 按 <em>I</em> 或数字键 <em>6</em> 随时拿出来（锁屏密码 0000 / 速写本上有）。', 5600);
        return;
      }
    }
    cs.look.lerp(csLookTarget, 1 - Math.exp(-dt * 4.8));
    camera.lookAt(cs.look);
  }

  /* ---------------- 蹲坑序列：进隔间蹲下方便 → 冲水 → 起身退出 ---------------- */
  let tcs = null;
  const tcsTmpV = new THREE.Vector3();
  function useToilet(idx, obj, door, roomKey) {
    if (mode !== 'playing' || tcs || ipadCs) return;
    if (roomKey === 'wc3a' && idx === 1 && (state.zhangToilet === 'going' || state.zhangToilet === 'waiting' ||
        state.zhangToilet === 'needPaper' || state.zhangToilet === 'given')) {
      Sfx.locked();
      say('你刚要进去，隔间里传出老张的声音：<br>「有人！！……纸！帮我拿纸！」', 4600);
      return;
    }
    if (door && !door.open) {
      world.toggleDoor(door);
      say('你先推开了 ' + (idx + 1) + ' 号隔间的门。', 2200);
      return;
    }
    if (sitting) clearSitSilent();
    resetMotionForCutscene();
    const wp = obj.getWorldPosition(new THREE.Vector3());
    const dir = tcsTmpV.set(player.pos.x - wp.x, 0, player.pos.z - wp.z);
    if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
    dir.normalize();
    mode = 'cutscene';
    curTarget = null; updatePrompt();
    ui.cross.style.opacity = '0';
    ui.hud.classList.add('gone');
    tcs = {
      t: 0, stage: 0,
      wp: wp.clone(), dir: dir.clone(),
      camFrom: camera.position.clone(),
      yawFrom: player.yaw, pitchFrom: player.pitch,
      yawTo: Math.atan2(-dir.x, -dir.z),
      door: door || null
    };
    // 进隔间顺手把门带上（隐私），结束后留在隔间内由玩家自己推门出去
    if (door && door.open) { try { world.toggleDoor(door); } catch (e) { } }
  }

  function updateToiletUse(dt) {
    const c = tcs;
    if (!c) return;
    c.t += dt;
    const t = c.t;
    const smooth = function (a, b, x) { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const baseY = player.g;
    const squatX = c.wp.x + c.dir.x * 0.10, squatZ = c.wp.z + c.dir.z * 0.10;
    const backX = c.wp.x - 0.04, backZ = c.wp.z;
    let eye = standEyeH(), px, pz, yaw, pitch;
    const kIn = smooth(0, 0.9, t);
    const kSq = smooth(0.9, 1.7, t);
    const kUp = smooth(4.1, 4.8, t);
    const kOut = smooth(4.8, 5.6, t);
    if (t < 4.1) {
      px = c.camFrom.x + (squatX - c.camFrom.x) * kIn;
      pz = c.camFrom.z + (squatZ - c.camFrom.z) * kIn;
      eye = (standEyeH() + (1.30 - standEyeH()) * kIn) + (0.88 - 1.30) * kSq;
      let dy = c.yawTo - c.yawFrom;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      yaw = c.yawFrom + dy * kIn;
      pitch = c.pitchFrom + (-0.55 - c.pitchFrom) * kIn + (-0.72 + 0.55) * kSq;
      if (t > 1.7) pitch += Math.sin(t * 2.1) * 0.006;   // 蹲着的呼吸起伏
    } else {
      px = squatX + (backX - squatX) * kOut;
      pz = squatZ + (backZ - squatZ) * kOut;
      eye = 0.88 + (standEyeH() - 0.88) * kUp;
      yaw = c.yawTo;
      pitch = -0.72 + (-0.15 + 0.72) * kUp;
    }
    if (t > 1.85 && c.stage === 0) { c.stage = 1; say('你进了隔间，解下裤子蹲在蹲坑上。', 3200); }
    if (t > 3.3 && c.stage === 1) { c.stage = 2; if (Sfx.flush) Sfx.flush(); say('方便完了。扳下冲水阀——哗。', 3200); }
    camera.position.set(px, baseY + eye, pz);
    camera.rotation.set(pitch, yaw, 0);
    if (t >= 5.6) {
      player.pos.set(c.wp.x - 0.04, 0, c.wp.z);
      resolve(player.pos);
      player.yaw = Math.PI / 2; player.pitch = -0.06;
      player.y = 0; player.vy = 0; player.vx = player.vz = 0;
      player.hSpeed = 0; player.onGround = true; player.gVis = player.g;
      mode = 'playing';
      ui.hud.classList.remove('gone');
      ui.cross.style.opacity = '';
      say('浑身轻松。门还关着，按 E 推开隔间门出去。', 2600);
      if (!isTouch && hadLock) { try { canvas.requestPointerLock(); } catch (e) { } }
      tcs = null;
    }
  }

  /* ---------------- 照镜子 / Boss 心魔（VRM） ---------------- */
  let mirrorCs = null, bossLiveT = 0;
  function lookMirror() {
    if (mode !== 'playing' || mirrorCs) return;
    if (!VRM.isReady()) { say('镜面蒙着一层水汽，什么也看不清。', 3000); return; }
    if (sitting) clearSitSilent();
    resetMotionForCutscene();
    mode = 'cutscene';
    ui.hud.classList.add('gone');
    ui.cross.style.opacity = '0';
    curTarget = null; updatePrompt();
    const yaw = player.yaw;
    VRM.mirrorPose(new THREE.Vector3(player.pos.x, player.g, player.pos.z), yaw);
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    mirrorCs = { t: 0, fx: fx, fz: fz };
    if (!state.mirrorMet) {
      state.mirrorMet = true;
      setTimeout(function () { G.clue(); }, 100);
    }
  }
  function updateMirrorCs(dt) {
    const c = mirrorCs;
    if (!c) return;
    c.t += dt;
    const t = c.t;
    const k = Math.min(1, t / 0.9), e = k * k * (3 - 2 * k);
    camera.position.set(
      player.pos.x + c.fx * (0.3 + 0.5 * e),
      player.g + standEyeH(),
      player.pos.z + c.fz * (0.3 + 0.5 * e));
    const dx = player.pos.x - camera.position.x;
    const dy = (player.g + standEyeH()) - camera.position.y;
    const dz = player.pos.z - camera.position.z;
    const dl = Math.hypot(dx, dy, dz) || 1;
    camera.rotation.set(Math.asin(Math.max(-1, Math.min(1, dy / dl))), Math.atan2(-dx, -dz), 0);
    if (t > 1.2 && !c.s1) { c.s1 = 1; say('镜子里的人盯着你。<br>你扯了扯嘴角。她也笑了 —— 但好像，慢了半拍。', 5200); }
    if (t >= 5.2) {
      VRM.mirrorEnd();
      mirrorCs = null;
      mode = 'playing';
      ui.hud.classList.remove('gone');
      ui.cross.style.opacity = '';
      say('……错觉吧。', 2200);
      if (!isTouch && hadLock) { try { canvas.requestPointerLock(); } catch (e) { } }
    }
  }
  function updateBoss(dt) {
    if (!window.VRM || !VRM.isReady()) return;
    if (!state.bossMet && state.ipadCutsceneDone && world.current === 3 &&
        player.pos.x > 8.5 && player.pos.x < 15 && player.pos.z > -1.4 && player.pos.z < 1.4) {
      state.bossMet = true;
      bossLiveT = 0;
      VRM.spawnBoss(7.1, 6.8, 0, Math.PI / 2);
      Sfx.sting();
      flashScreen('red', 200);
      shakeAmp = 0.09;
      state.scares++;
    }
    if (VRM.bossVisible()) {
      bossLiveT += dt;
      const bp = VRM.bossPos();
      const d = Math.hypot(bp.x - player.pos.x, bp.z - player.pos.z);
      if (d < 2.4 || bossLiveT > 7) {
        VRM.vanishBoss();
        say('走廊尽头站着一个人。<br>校服、头发、身高 —— 和你一模一样。<br>再看过去的时候，只剩感应灯在闪。', 7200);
        addHint('boss_met', '三楼走廊出现过和你<b>一模一样</b>的人');
      }
    }
  }

  const doorTmpV = new THREE.Vector3();

  /* ---------------- 老张：A* 避障寻路 + 平滑转身 + 蹲坑状态机 ---------------- */
  const Z_TOILET_GOAL_W = { x: 7.68, z: 5.30 };   // 三楼男厕 2 号隔间蹲便器中心（世界坐标）
  const Z_STROLL_GOALS = [{ x: 18.8, z: 7.4 }, { x: 21.6, z: 6.8 }, { x: 21.5, z: 4.5 }, { x: 15.6, z: 7.5 }];    // 316 室内空旷处（散步目标，世界坐标）
  const Z_NAV_CELL = 0.25, Z_NAV_R = 0.22;

  function zhangWorldToLocal(w, wx, wz) {
    const baseW = w.walkG.parent.getWorldPosition(new THREE.Vector3());
    const v = new THREE.Vector3(wx, baseW.y, wz);
    w.walkG.parent.worldToLocal(v);
    return { x: v.x, z: v.z };
  }
  function zhangLocalToWorld(w, lx, lz) {
    const baseW = w.walkG.parent.getWorldPosition(new THREE.Vector3());
    const v = w.walkG.parent.localToWorld(new THREE.Vector3(lx, baseW.y, lz));
    return { x: v.x, z: v.z };
  }

  function zhangHomeStandW(w) {
    const hw = zhangLocalToWorld(w, w.home.x, w.home.z);
    return { x: hw.x, z: hw.z + 0.30 };   // 世界 z 增大 = 离身后桌子更远
  }

  function startZhangPlanBack(w, targetState) {
    const p = planZhangPath(w, zhangHomeStandW(w));
    w.navPath = p; w.navIdx = 0;
    w._backTarget = targetState;
    w.state = p ? targetState : 'zhangPlanBack';
  }

  function planZhangPath(w, goalW) {
    const f3 = world.floors[3];
    if (!f3) return null;
    const npcCols = new Set((f3.walkabouts || []).map(x => x.col).filter(Boolean));
    const doorCols = new Set((f3.doors || []).map(d => d.col).filter(Boolean));
    const curW = zhangLocalToWorld(w, w.walkG.position.x, w.walkG.position.z);
    const homeW = zhangLocalToWorld(w, w.home.x, w.home.z);

    const isSmallAround = function (c, pt) {
      return (c.maxX - c.minX) < 0.85 && (c.maxZ - c.minZ) < 0.85 &&
        pt.x >= c.minX - 0.05 && pt.x <= c.maxX + 0.05 && pt.z >= c.minZ - 0.05 && pt.z <= c.maxZ + 0.05;
    };
    const obs = [];
    for (const c of f3.colliders) {
      if (!c || c.off) continue;
      if (npcCols.has(c) || doorCols.has(c)) continue;
      if (isSmallAround(c, homeW)) continue;
      if (isSmallAround(c, goalW)) continue;
      obs.push(c);
    }

    const x0 = 2.0, z0 = -2.5;
    const nx = Math.round((26.5 - x0) / Z_NAV_CELL), nz = Math.round((13.5 - z0) / Z_NAV_CELL);
    const R = Z_NAV_R;
    const blocked = new Uint8Array(nx * nz);
    const circleHits = function (px, pz, r) {
      for (let i = 0; i < obs.length; i++) {
        const c = obs[i];
        const cx = Math.max(c.minX, Math.min(px, c.maxX));
        const cz = Math.max(c.minZ, Math.min(pz, c.maxZ));
        const dx = px - cx, dz = pz - cz;
        if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    };
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const wx = x0 + (ix + 0.5) * Z_NAV_CELL, wz = z0 + (iz + 0.5) * Z_NAV_CELL;
        if (circleHits(wx, wz, R)) blocked[iz * nx + ix] = 1;
      }
    }
    const toCell = function (px, pz) {
      return [Math.max(0, Math.min(nx - 1, Math.floor((px - x0) / Z_NAV_CELL))),
              Math.max(0, Math.min(nz - 1, Math.floor((pz - z0) / Z_NAV_CELL)))];
    };
    const segClear = function (ax, az, bx, bz, r) {
      const L = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(1, Math.ceil(L / 0.025));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        if (circleHits(ax + (bx - ax) * t, az + (bz - az) * t, r)) return false;
      }
      return true;
    };
    const nearestFree = function (px, pz, anchorW) {
      const c0 = toCell(px, pz);
      for (let r = 0; r < 16; r++) {
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
            const ix = c0[0] + dx, iz = c0[1] + dz;
            if (ix < 0 || ix >= nx || iz < 0 || iz >= nz || blocked[iz * nx + ix]) continue;
            const wx = x0 + (ix + 0.5) * Z_NAV_CELL, wz = z0 + (iz + 0.5) * Z_NAV_CELL;
            if (!anchorW || segClear(anchorW.x, anchorW.z, wx, wz, 0.16)) return [ix, iz];
          }
        }
      }
      return null;
    };
    const start = nearestFree(curW.x, curW.z, curW), goal = nearestFree(goalW.x, goalW.z, goalW);
    if (!start || !goal) return null;
    const sIdx = start[1] * nx + start[0], gIdx = goal[1] * nx + goal[0];

    const gScore = new Float32Array(nx * nz).fill(1e9);
    const fScore = new Float32Array(nx * nz).fill(1e9);
    const came = new Int32Array(nx * nz).fill(-1);
    const closed = new Uint8Array(nx * nz);
    gScore[sIdx] = 0; fScore[sIdx] = Math.hypot(goal[0] - start[0], goal[1] - start[1]);
    const open = [sIdx];
    const hFun = (ix, iz) => Math.hypot(goal[0] - ix, goal[1] - iz);
    const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.4142],[1,-1,1.4142],[-1,1,1.4142],[-1,-1,1.4142]];
    let found = false;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (fScore[open[i]] < fScore[open[bi]]) bi = i;
      const cur = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      if (cur === gIdx) { found = true; break; }
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % nx, cz = (cur / nx) | 0;
      for (const d of dirs) {
        const nx2 = cx + d[0], nz2 = cz + d[1];
        if (nx2 < 0 || nx2 >= nx || nz2 < 0 || nz2 >= nz) continue;
        const ni = nz2 * nx + nx2;
        if (blocked[ni] || closed[ni]) continue;
        if (d[0] !== 0 && d[1] !== 0 && (blocked[cz * nx + nx2] || blocked[nz2 * nx + cx])) continue;
        const ng = gScore[cur] + d[2];
        if (ng < gScore[ni]) {
          gScore[ni] = ng; fScore[ni] = ng + hFun(nx2, nz2);
          came[ni] = cur;
          if (open.indexOf(ni) === -1) open.push(ni);
        }
      }
    }
    if (!found) return null;
    const rawCells = [];
    let c = gIdx;
    while (c !== -1) { rawCells.push(c); c = came[c]; }
    rawCells.reverse();
    const ptsW = rawCells.map(idx => [x0 + (idx % nx + 0.5) * Z_NAV_CELL, z0 + (Math.floor(idx / nx) + 0.5) * Z_NAV_CELL]);
    const sm = [];
    let i0 = 0;
    sm.push(ptsW[0]);
    while (i0 < ptsW.length - 1) {
      let j = ptsW.length - 1;
      while (j > i0 + 1 && !segClear(ptsW[i0][0], ptsW[i0][1], ptsW[j][0], ptsW[j][1], 0.23)) j--;
      sm.push(ptsW[j]);
      i0 = j;
    }
    const lastP = sm[sm.length - 1];
    const ordPts = sm.map(p => zhangWorldToLocal(w, p[0], p[1]));
    ordPts[ordPts.length - 1] = segClear(lastP[0], lastP[1], goalW.x, goalW.z, 0.22)
      ? zhangWorldToLocal(w, goalW.x, goalW.z) : ordPts[ordPts.length - 1];
    return ordPts;
  }

  function followZhangPath(w, dt, speed) {
    if (!w.navPath || w.navIdx >= w.navPath.length) return true;
    const tgt = w.navPath[w.navIdx];
    const dx = tgt.x - w.walkG.position.x, dz = tgt.z - w.walkG.position.z;
    const d = Math.hypot(dx, dz);
    const wantRy = Math.atan2(dx, dz);
    let diff = wantRy - w.walkG.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    w.walkG.rotation.y += diff * Math.min(1, dt * 7);
    if (d < 0.06) { w.navIdx++; return w.navIdx >= w.navPath.length; }
    const step = Math.min(d, speed * dt);
    w.walkG.position.x += dx / d * step;
    w.walkG.position.z += dz / d * step;
    if (world.toggleDoor) {
      const centerV = new THREE.Vector3();
      w.walkG.getWorldPosition(doorTmpV);
      const zDoors = (world.floors && world.floors[3] && world.floors[3].doors) || world.doors || [];
      for (const dr of zDoors) {
        if (!dr || dr.open || dr.locked || dr.anim) continue;
        new THREE.Box3().setFromObject(dr.leaf).getCenter(centerV);
        if (Math.abs(centerV.y - doorTmpV.y) > 1.8) continue;
        const ddx = centerV.x - doorTmpV.x, ddz = centerV.z - doorTmpV.z;
        const limD2 = dr.stall ? 0.40 : 1.1;
        if (ddx * ddx + ddz * ddz < limD2) world.toggleDoor(dr, true);
      }
    }
    wbWriteCol(w);
    return false;
  }

  function updateZhangWalkabout(w, dt) {
    if (w.state === 'cutscene') return;
    if (w.state === 'idle') {
      w.t -= dt;
      if (w.t > 0) return;
      const toilet = (state.zhangToilet === 'none');
      if (!toilet && Math.random() > 0.5) { w.t = 20 + Math.random() * 30; return; }
      let path = null;
      if (toilet) path = planZhangPath(w, Z_TOILET_GOAL_W);
      else {
        for (const g of Z_STROLL_GOALS) { path = planZhangPath(w, g); if (path) break; }
      }
      if (!path) { w.t = 6; return; }
      w.navPath = path; w.navIdx = 0;
      w.called = false;
      w.walkG.visible = true;
      if (w.idleG !== w.walkG) w.idleG.visible = false;
      if (world.setZhangWalk) world.setZhangWalk(true);
      if (toilet) { w.state = 'toiletGo'; state.zhangToilet = 'going'; }
      else w.state = 'walk';
      return;
    }
    if (w.state === 'zhangPlanBack') {
      startZhangPlanBack(w, w._backTarget || 'toiletBack');
      return;
    }
    if (w.state === 'walk' || w.state === 'strollBack') {
      const goingHome = w.state === 'strollBack';
      if (followZhangPath(w, dt, w.speed || 0.72)) {
        if (!goingHome) {
          if (world.setZhangWalk) world.setZhangWalk(true);
          startZhangPlanBack(w, 'strollBack');
        } else {
          w.walkG.position.set(w.home.x, 0, w.home.z);
          w.walkG.rotation.y = w.home.ry;
          wbWriteCol(w);
          w.state = 'idle'; w.t = 24 + Math.random() * 36;
          w.navPath = null;
          if (world.setZhangWalk) world.setZhangWalk(false);
        }
      }
      return;
    }
    if (w.state === 'toiletGo') {
      if (followZhangPath(w, dt, w.speed || 0.72)) {
        const loc = zhangWorldToLocal(w, Z_TOILET_GOAL_W.x, Z_TOILET_GOAL_W.z);
        w.walkG.position.set(loc.x, 0, loc.z);
        w.walkG.rotation.y = Math.PI;
        wbWriteCol(w);
        w.state = 'toiletWait'; w.t = 150;
        state.zhangToilet = 'waiting';
        sendZhangPaperMsg();
        if (world.setZhangMode) world.setZhangMode('squat');
        if (world.toggleDoor) {
          w.walkG.getWorldPosition(doorTmpV);
          const zInter = (world.floors && world.floors[3] && world.floors[3].interacts) || world.interacts || [];
          let best = null, bestD2 = 0.6;
          for (const r of zInter) {
            const dr = r && r.door;
            if (!dr || !dr.stall || !dr.open || dr.anim) continue;
            dr.leaf.getWorldPosition(w._doorV || (w._doorV = new THREE.Vector3()));
            if (Math.abs(w._doorV.y - 6.8) > 1.7) continue;
            const ddx = w._doorV.x - doorTmpV.x, ddz = w._doorV.z - doorTmpV.z;
            const d2 = ddx * ddx + ddz * ddz;
            if (d2 < bestD2) { bestD2 = d2; best = dr; }
          }
          if (best) world.toggleDoor(best, true);
        }
      }
      return;
    }
    if (w.state === 'toiletWait') {
      if (world.setZhangMode) world.setZhangMode('squat');
      w.t -= dt;
      if (state.zhangToilet === 'given') {
        if (w.t <= 0) {
          if (Sfx.flush) Sfx.flush();
          if (world.toggleDoor) {
            w.walkG.getWorldPosition(doorTmpV);
            const zInter = (world.floors && world.floors[3] && world.floors[3].interacts) || world.interacts || [];
            let best = null, bestD2 = 0.81;
            for (const r of zInter) {
              const dr = r && r.door;
              if (!dr || !dr.stall || dr.open || dr.anim) continue;
              dr.leaf.getWorldPosition(w._doorV || (w._doorV = new THREE.Vector3()));
              if (Math.abs(w._doorV.y - 6.8) > 1.7) continue;
              const ddx = w._doorV.x - doorTmpV.x, ddz = w._doorV.z - doorTmpV.z;
              const d2 = ddx * ddx + ddz * ddz;
              if (d2 < bestD2) { bestD2 = d2; best = dr; }
            }
            if (best) world.toggleDoor(best, true);
          }
          state.zhangToilet = 'returning';
          state.ipadReady = true;
          if (world.showRewardIPad) world.showRewardIPad();
          refreshFocus();
          addHint('zhang_reward', '老张似乎有什么东西要作为奖赏给你，去 316 看看吧');
          setObjective('老张似乎有什么东西要作为奖赏给你，去 316 看看吧');
          say('隔间门「咔哒」一声开了，老张冲你挤了挤眼：<br>「够意思！你先回 316，我给你拿个好东西。」', 6400);
          if (world.setZhangWalk) world.setZhangWalk(true);
          startZhangPlanBack(w, 'toiletBack');
        }
        return;
      }
      if (!w.called && player.pos.x > 4.8 && player.pos.x < 8.4 && player.pos.z > 1.2 && player.pos.z < 6.8) {
        w.called = true;
        say('男厕 2 号隔间里传出老张有气无力的声音：<br>「……04？是你吗！群里喊送纸没人回，帮我拿点纸！」', 5600);
      }
      if (w.t <= 0) {
        state.zhangToilet = 'none';
        if (world.setZhangWalk) world.setZhangWalk(true);
        startZhangPlanBack(w, 'toiletBack');
      }
      return;
    }
    if (w.state === 'toiletBack') {
      if (followZhangPath(w, dt, w.speed || 0.72)) {
        w.walkG.position.set(w.home.x, 0, w.home.z);
        w.walkG.rotation.y = w.home.ry;
        if (state.zhangToilet === 'returning') state.zhangToilet = 'done';
        w.state = 'idle'; w.t = 24 + Math.random() * 36;
        w.navPath = null;
        wbWriteCol(w);
        if (world.setZhangWalk) world.setZhangWalk(false);
      }
    }
  }

  function updateWalkabouts(dt) {
    const list = world.walkabouts || [];
    for (const w of list) {
      if (w.state === 'cutscene') continue;
      if (w.key === 'zhang') { updateZhangWalkabout(w, dt); continue; }
      if (!w.mirror && w.col && w.dx === undefined) {
        w.dx = (w.col.minX + w.col.maxX) / 2 - w.walkG.position.x;
        w.dz = (w.col.minZ + w.col.maxZ) / 2 - w.walkG.position.z;
      }
      if (w.state === 'idle') {
        w.t -= dt;
        if (w.t > 0) continue;
        // 决定动不动：老张第一次起身必去三楼男厕拉肚子（触发微信群求送纸）
        let toilet = false;
        if (w.key === 'zhang' && state.zhangToilet === 'none') toilet = true;
        if (!toilet && Math.random() > (w.key === 'zhang' ? 0.5 : 0.55)) {
          w.t = 24 + Math.random() * 36;   // 这次不动，过会儿再掷一次
          continue;
        }
        w.state = toilet ? 'toiletGo' : 'walk';
        w.pts = toilet ? w.toiletPts : w.strollPts;
        w.idx = 0; w.dir = 1; w.called = false;
        w.walkG.position.set(w.home.x, 0, w.home.z);
        w.walkG.rotation.y = w.home.ry;
        if (w.idleG !== w.walkG) { w.idleG.visible = false; w.walkG.visible = true; }
        if (w.key === 'zhang' && world.setZhangWalk) world.setZhangWalk(true);
        if (toilet) state.zhangToilet = 'going';
        continue;
      }
      if (w.state === 'toiletWait') {
        w.t -= dt;
        if (state.zhangToilet === 'given') {
          if (w.t <= 0) {
            if (Sfx.flush) Sfx.flush();
            if (world.toggleDoor) {
              w.walkG.getWorldPosition(doorTmpV);
              for (const r of world.interacts) {
                const dr = r.door;
                if (!dr || !dr.stall || dr.open || dr.anim) continue;
                dr.leaf.getWorldPosition(w._doorV || (w._doorV = new THREE.Vector3()));
                if (w._doorV.distanceToSquared(doorTmpV) < 0.81) world.toggleDoor(dr, true);
              }
            }
            state.zhangToilet = 'returning';
            state.ipadReady = true;
            if (world.showRewardIPad) world.showRewardIPad();
            refreshFocus();
            addHint('zhang_reward', '老张似乎有什么东西要作为奖赏给你，去 316 看看吧');
            setObjective('老张似乎有什么东西要作为奖赏给你，去 316 看看吧');
            say('隔间门「咔哒」一声开了，老张冲你挤了挤眼：<br>「够意思！你先回 316，我给你拿个好东西。」', 6400);
            if (w.key === 'zhang' && world.setZhangWalk) world.setZhangWalk(true);
            w.state = 'toiletBack'; w.dir = -1; w.idx = w.pts.length - 1;
          }
          continue;
        }
        // 玩家走近三楼男厕门口或进入男厕时，听到老张求助
        if (!w.called && player.pos.x > 4.8 && player.pos.x < 8.4 && player.pos.z > 1.2 && player.pos.z < 6.8) {
          w.called = true;
          say('男厕 2 号隔间里传出老张有气无力的声音：<br>「……04？是你吗！群里喊送纸没人回，帮我拿点纸！」', 5600);
        }
        if (w.t <= 0) {
          state.zhangToilet = 'none';
          if (w.key === 'zhang' && world.setZhangWalk) world.setZhangWalk(true);
          w.state = 'toiletBack'; w.dir = -1; w.idx = w.pts.length - 1;
        }
        continue;
      }
      // walk / toiletGo / toiletBack：沿路径移动
      const tgt = w.pts[w.idx];
      const dx = tgt.x - w.walkG.position.x, dz = tgt.z - w.walkG.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.08) {
        if (w.state === 'toiletGo' && w.idx === w.pts.length - 1) {
          w.state = 'toiletWait'; w.t = 150;
          state.zhangToilet = 'waiting';
          w.walkG.position.x = tgt.x; w.walkG.position.z = tgt.z;
          if (w.key === 'zhang') {
            sendZhangPaperMsg();
            // 蹲到 2 号隔间蹲坑上，面朝隔间门（ry = home.ry = 0）
            w.walkG.rotation.y = w.home.ry;
            if (world.setZhangMode) world.setZhangMode('squat');
          } else {
            w.walkG.rotation.y = Math.PI;
          }
          if (world.toggleDoor) {
            w.walkG.getWorldPosition(doorTmpV);
            for (const r of world.interacts) {
              const dr = r.door;
              if (!dr || !dr.stall || !dr.open || dr.anim) continue;
              dr.leaf.getWorldPosition(w._doorV || (w._doorV = new THREE.Vector3()));
              if (w._doorV.distanceToSquared(doorTmpV) < 0.64) world.toggleDoor(dr, true);
            }
          }
          continue;
        }
        w.idx += w.dir;
        if (w.idx >= w.pts.length) { w.idx = w.pts.length - 1; w.dir = -1; continue; }
        if (w.idx < 0) {
          // 回到家，坐下 / 站定
          if (w.key === 'zhang' && state.zhangToilet === 'returning') state.zhangToilet = 'done';
          w.state = 'idle'; w.t = 24 + Math.random() * 36;
          w.walkG.position.set(w.home.x, 0, w.home.z);
          w.walkG.rotation.y = w.home.ry;
          if (w.key === 'zhang' && world.setZhangWalk) world.setZhangWalk(false);
          if (w.idleG !== w.walkG) {
            w.idleG.visible = true; w.walkG.visible = false;
            if (w.col) { w.col.minX = 1e9; w.col.maxX = -1e9; w.col.minZ = 1e9; w.col.maxZ = -1e9; }
          } else if (w.col) {
            // 张赫伦：人和碰撞盒都停在家里
            wbWriteCol(w);
          }
          continue;
        }
        continue;
      }
      // NPC 走近关闭的门（含隔间门）时自动推开
      if (world.toggleDoor) {
        if (!w._wp) w._wp = new THREE.Vector3();
        w.walkG.getWorldPosition(w._wp);
        for (const r of world.interacts) {
          const dr = r.door;
          if (!dr || dr.open || dr.locked || dr.anim) continue;
          dr.leaf.getWorldPosition(doorTmpV);
          if (Math.abs(doorTmpV.y - w._wp.y) > 1.8) continue;
          const ddx = doorTmpV.x - w._wp.x, ddz = doorTmpV.z - w._wp.z;
          if (ddx * ddx + ddz * ddz < 1.0) world.toggleDoor(dr, true);
        }
      }
      const step = Math.min(d, w.speed * dt);
      w.walkG.position.x += dx / d * step;
      w.walkG.position.z += dz / d * step;
      w.walkG.rotation.y = Math.atan2(dx, dz);
      wbWriteCol(w);
    }
  }

  function updateTriggers() {
    for (const tg of world.triggers) {
      if (tg.done) continue;
      const dx = player.pos.x - tg.x, dz = player.pos.z - tg.z;
      if (dx * dx + dz * dz < tg.r * tg.r) {
        const consumed = tg.fn();
        if (consumed !== false) tg.done = true;
      }
    }
  }

  let ambientTimer = 0;
  function updateAmbient(dt) {
    ambientTimer -= dt;
    if (ambientTimer <= 0) {
      ambientTimer = 18 + Math.random() * 26;
      const r = Math.random();
      if (r < 0.45) Sfx.creak();
      else if (r < 0.75) Sfx.breathe();
      else if (r < 0.9) { Sfx.creak(); }
      else { Sfx.whisper(); }
    }
  }

  function checkEnd() {
    if (state.gateOpen && player.pos.z > 1.8 && Math.abs(player.pos.x - 4.6) < 1.4) {
      finish();
    }
  }

  let aimTick = 0;
  let perfAcc = 0, perfN = 0, prIdx = 0;
  const PR_STEPS = isTouch ? [1.3, 1.15, 1.0, 0.85] : [2, 1.75, 1.5, 1.25];

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    // 门动画在所有模式下都推进，关门动画结束才恢复碰撞
    updateDoors(dt);

    if (mode === 'playing' || mode === 'keypad' || mode === 'book' || mode === 'phone' || mode === 'pc') {
      if (mode === 'playing') {
        updatePlayer(dt);
        if ((aimTick++ & 1) === 0) updateAim();   // 交互射线隔帧检测，手感无差别
        updateTriggers();
        updateBoss(dt);
        checkEnd();
      }
      if (world.tickRigs) world.tickRigs(dt);
      updateLamps(dt);
      updatePatrols(dt);
      updateWalkabouts(dt);
      updateShadow(dt);
      updateGrab(dt);
      updateAmbient(dt);
      if (window.VRM) {
        VRM.tick(dt, {
          moving: mode === 'playing' && !sitting && !(scareLock > 0) && player.hSpeed > 0.25 && player.onGround,
          run: mode === 'playing' && player.running,
          speed: mode === 'playing' ? player.hSpeed : 0,
          playerPos: player.pos,
          playerY: player.gVis + player.y,
          yaw: player.yaw,
          crouch: player.crouch,
          sitting: sitting
        });
      }
    } else if (mode === 'cutscene') {
      updateCutscene(dt);
      updateToiletUse(dt);
      updateMirrorCs(dt);
      if (world.tickRigs) world.tickRigs(dt);
      updateLamps(dt);
      if (window.VRM) {
        VRM.tick(dt, { moving: false, run: false, speed: 0, playerPos: player.pos, playerY: player.gVis + player.y, yaw: player.yaw, crouch: player.crouch, sitting: sitting });
      }
    } else if (mode === 'menu' || mode === 'paused') {
      // 静止视角，只更新灯
      updateLamps(dt);
      camera.position.set(player.pos.x, curEyeH() + player.g + player.y + player.bobY - player.landDip, player.pos.z);
      camera.rotation.set(player.pitch, player.yaw, 0);
    }
    if (mode !== 'playing') {
      const k = 1 - Math.exp(-dt * 8);
      player.fov += (BASE_FOV - player.fov) * k;
      if (Math.abs(camera.fov - BASE_FOV) > 0.01) { camera.fov = player.fov; camera.updateProjectionMatrix(); }
      else if (Math.abs(camera.fov - BASE_FOV) > 0.0005) { camera.fov = BASE_FOV; player.fov = BASE_FOV; camera.updateProjectionMatrix(); }
      player.roll *= k;
    }
    syncFloorTag();
    renderer.render(scene, camera);

    // 自适应分辨率：帧时间持续偏高就降 pixelRatio，充裕了再升回去
    perfAcc += dt; perfN++;
    if (perfN >= 55) {
      const avg = perfAcc / perfN;
      if (avg > 0.026 && prIdx < PR_STEPS.length - 1) {
        prIdx++; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PR_STEPS[prIdx]));
      } else if (avg < 0.013 && prIdx > 0) {
        prIdx--; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PR_STEPS[prIdx]));
      }
      perfAcc = 0; perfN = 0;
    }
  }

  /* ---------------- 开始 / 暂停 / 结束 ---------------- */
  function startGame() {
    Sfx.init();
    applyAudioSettings();
    Sfx.startAmbient();
    Sfx.startMusic();
    ui.start.classList.add('hidden');
    ui.hud.classList.remove('gone');
    mode = 'playing';
    player.g = 3.4;
    player.gVis = 3.4;
    player.fov = BASE_FOV;
    camera.fov = BASE_FOV;
    camera.updateProjectionMatrix();
    clock.start();
    startTime = performance.now();
    if (isTouch) {
      if (window.__touchUI) window.__touchUI.classList.add('on');
      freeLook = false;
    } else {
      try {
        const pl = canvas.requestPointerLock();
        if (pl && pl.catch) pl.catch(() => { freeLook = true; });
      } catch (err) { freeLook = true; }
      setTimeout(() => { if (!locked && mode === 'playing') freeLook = true; }, 500);
      setTimeout(() => { if (!locked && mode === 'playing') freeLook = true; }, 1600);
    }
    updateInv();
    setTimeout(() => say('晚自习结束以后，灯一盏盏熄了。<br>你在自己的座位上醒过来 —— 210，第三列，第一行。<br>门是从外面关上的。', 8200), 900);
    setTimeout(() => setObjective('拉开你自己的抽屉'), 200);
  }

  if (isTouch) {
    const hb = document.getElementById('hintbar');
    if (hb) {
      const m = /v\d+/.exec(hb.textContent);
      hb.textContent = '左摇杆移动(推满冲刺) · 右侧滑动转视角 · 交互 / 手电 / 奔跑 / 蹲伏 / 跳跃' + (m ? '　·　' + m[0] : '');
    }
  }

  /* ---------------- 片头动画：点开始后播放，长按空格 / 屏幕 3 秒跳过 ---------------- */
  const introEl = document.getElementById('intro');
  const introVid = document.getElementById('introVid');
  const introBar = document.getElementById('introBar');
  let introActive = false, introTimer = null, introRaf = 0, introT0 = 0;

  function playIntro() {
    Sfx.init();
    introActive = true;
    mode = 'intro';
    introEl.classList.remove('fadeout');
    introEl.classList.remove('hidden');
    introVid.muted = true;
    introVid.currentTime = 0;
    introVid.onended = finishIntro;
    introVid.onerror = function () { setTimeout(finishIntro, 400); };
    const p = introVid.play();
    if (p && p.catch) p.catch(function () { });
  }
  function finishIntro() {
    if (!introActive) return;
    introActive = false;
    cancelIntroHold();
    introVid.onended = null; introVid.onerror = null;
    startGame();
    // 视频末帧已淡入到与 210 开场一致的 3D 画面，再交叉淡出到实时游戏画面
    introEl.classList.add('fadeout');
    setTimeout(function () {
      try { introVid.pause(); } catch (e) { }
      introEl.classList.add('hidden');
      introEl.classList.remove('fadeout');
    }, 600);
  }
  function startIntroHold() {
    if (!introActive || introTimer) return;
    introT0 = performance.now();
    introTimer = setTimeout(finishIntro, 3000);
    (function tick() {
      if (!introTimer) return;
      introBar.style.width = Math.min(100, (performance.now() - introT0) / 30) + '%';
      introRaf = requestAnimationFrame(tick);
    })();
  }
  function cancelIntroHold() {
    if (introTimer) { clearTimeout(introTimer); introTimer = null; }
    if (introRaf) { cancelAnimationFrame(introRaf); introRaf = 0; }
    introBar.style.width = '0%';
  }
  introEl.addEventListener('pointerdown', function (e) { e.preventDefault(); startIntroHold(); });
  window.addEventListener('pointerup', cancelIntroHold);
  window.addEventListener('pointercancel', cancelIntroHold);

  document.getElementById('btnStart').addEventListener('click', playIntro);
  document.getElementById('btnAgain').addEventListener('click', () => location.reload());







  /* ---------------- 暂停 / 设置 ---------------- */
  const setEls = {
    sens: document.getElementById('setSens'),
    sfx: document.getElementById('setSfx'),
    bgm: document.getElementById('setBgm')
  };
  function syncSettingsUI() {
    if (!setEls.sens) return;
    setEls.sens.value = Math.round(settings.sens * 100);
    document.getElementById('setSensV').textContent = settings.sens.toFixed(2);
    setEls.sfx.value = Math.round(settings.sfx * 100);
    document.getElementById('setSfxV').textContent = Math.round(settings.sfx * 100) + '%';
    setEls.bgm.value = Math.round(settings.bgm * 100);
    document.getElementById('setBgmV').textContent = Math.round(settings.bgm * 100) + '%';
  }
  if (setEls.sens) {
    setEls.sens.addEventListener('input', () => {
      settings.sens = setEls.sens.value / 100;
      document.getElementById('setSensV').textContent = settings.sens.toFixed(2);
      saveSettings();
    });
    setEls.sfx.addEventListener('input', () => {
      settings.sfx = setEls.sfx.value / 100;
      document.getElementById('setSfxV').textContent = Math.round(settings.sfx * 100) + '%';
      applyAudioSettings(); saveSettings();
      Sfx.ui();
    });
    setEls.bgm.addEventListener('input', () => {
      settings.bgm = setEls.bgm.value / 100;
      document.getElementById('setBgmV').textContent = Math.round(settings.bgm * 100) + '%';
      applyAudioSettings(); saveSettings();
    });
    syncSettingsUI();
  }

  function pauseGame() {
    if (mode !== 'playing') return;
    mode = 'paused';
    keys.w = keys.a = keys.s = keys.d = keys.shift = false;
    touchMove.x = 0; touchMove.y = 0; touchRun = false;
    if (resetTouchState) resetTouchState();
    player.vx = player.vz = 0; player.hSpeed = 0; player.running = false;
    ui.pause.classList.remove('hidden');
    ui.hud.classList.add('gone');
    if (window.__touchUI) window.__touchUI.classList.remove('on');
    syncSettingsUI();
    document.exitPointerLock();
  }
  function resumeGame() {
    if (mode !== 'paused') return;
    ui.pause.classList.add('hidden');
    ui.hud.classList.remove('gone');
    mode = 'playing';
    clock.getDelta();
    if (isTouch) {
      if (window.__touchUI) window.__touchUI.classList.add('on');
    } else {
      canvas.requestPointerLock();
      setTimeout(() => { if (!locked && mode === 'playing') freeLook = true; }, 400);
    }
  }
  const btnResume = document.getElementById('btnResume');
  if (btnResume) btnResume.addEventListener('click', resumeGame);

  document.addEventListener('pointerlockerror', () => { freeLook = true; });

  document.addEventListener('pointerlockchange', () => {
    const wasLocked = locked;
    locked = (document.pointerLockElement === canvas);
    if (locked) { hadLock = true; freeLook = false; }
    if (!locked && mode === 'playing' && !kpOpen && (hadLock || wasLocked)) {
      if (sitting) {
        leaveSeat();
        freeLook = true;
      } else {
        pauseGame();
      }
    } else if (locked && mode === 'playing') {
      ui.hud.classList.remove('gone');
    }
  });

  function finish() {
    if (window.__touchUI) window.__touchUI.classList.remove('on');
    mode = 'end';
    document.exitPointerLock();
    ui.hud.classList.add('gone');
    const ms = performance.now() - startTime;
    const mm = Math.floor(ms / 60000), ss = Math.floor(ms % 60000 / 1000);
    document.getElementById('stTime').textContent = mm + ':' + String(ss).padStart(2, '0');
    document.getElementById('stScare').textContent = state.scares + ' 次';
    document.getElementById('stClue').textContent = state.clues + ' 条';
    flashScreen(null, 900);
    setTimeout(() => {
      ui.end.classList.remove('hidden');
      const q = document.getElementById('endQuiet');
      q.textContent = '……三楼东侧走廊的感应灯，又亮了一下。';
    }, 900);
    Sfx.setTension(0);
  }

  /* ---------------- 窗口尺寸 ---------------- */
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // 防止右键菜单 / 滚动
  window.addEventListener('contextmenu', e => e.preventDefault());

  camera.position.set(player.pos.x, standEyeH(), player.pos.z);
  animate();

  /* 调试接口（不影响正常游玩） */
  window.__G = {
    state, player, world, camera, keys: keys, scope: scene,
    addHint: addHint,
    setObjective: setObjective,
    talkLu: talkLu,
    talkZhang: talkZhang,
    makeCoffee: makeCoffee,
    takeChopsticks: takeChopsticks,
    takeIPad: takeIPad,
    openIPad: openIPad,
    closeIPad: closeIPad,
    renderIPad: renderIPad,
    ipInput: ipInput,
    xxlStart: xxlStart,
    ylStart: ylStart,
    takePaper: takePaper,
    startIPadCutscene: startIPadCutscene,
    notifyWechatPaper: notifyWechatPaper,
    takePhone: takePhone,
    readZhangScreen: readZhangScreen,
    openPhone: openPhone,
    phInput: phInput,
    talkHelen: talkHelen,
    dogPC: dogPC,
    openPC: openPC,
    talkYu: talkYu,
    zhangPC: zhangPC,
    teleport: function (x, z, yaw, pitch) {
      player.pos.x = x; player.pos.z = z;
      if (yaw !== undefined) player.yaw = yaw;
      if (pitch !== undefined) player.pitch = pitch;
      player.vx = 0; player.vz = 0; player.vy = 0; player.y = 0;
      player.hSpeed = 0; player.onGround = true; player.crouched = false;
      player.g = (world.current - 1) * 3.4;
      updateHeight(0);
      player.gVis = player.g;
      resolve(player.pos);
    },
    rec: function (kw) {
      return world.interacts.find(function (r) {
        try { var p = r.prompt && r.prompt(); return !!p && p.indexOf(kw) >= 0; }
        catch (e) { return false; }
      });
    },
    setMode: function (m) { mode = m; },
    openKeypad: openKeypad,
    openBook: openBook,
    spawnShadow: spawnShadow,
    shadow: shadowGroup,
    updateShadow: updateShadow,
    press: function (code) {
      kpCode = code; checkCode();
    },
    useToilet: useToilet,
    tcs: function () { return tcs; },
    drinkMonster: drinkMonster,
    useHotbarItem: useHotbarItem,
    toggleSit: toggleSit,
    leaveSeat: leaveSeat,
    getMode: function () { return mode; },
    isSitting: function () { return sitting; },
    updateAim: updateAim,
    getTarget: function () { return curTarget; },
    updateInv: updateInv,
    pickup: function (k) { G.pickup(k); }
  };

  /* TEMP_DEBUG_VRM_BEGIN */
  if (location.search.indexOf('debug=vrm') >= 0) {
    window.addEventListener('error', function (e) { say('ERR: ' + e.message + ' @' + e.lineno, 12000); });
    setTimeout(function () {
      startGame();
      if (location.search.indexOf('noauto=1') < 0) {
        state.power = true; world.setPower();
        state.flashlight = 1; flashOn = true; updateInv();
      }
    }, 300);
    window.addEventListener('keydown', function (e) {
      if (/^F(?:[2-9]|1[0-2])$/.test(e.code)) e.preventDefault();
      if (mode !== 'playing') return;
      if (e.code === 'F6') {
        world.setFloor(3); player.g = 6.8;
        player.pos.set(6.1, 0, 2.28); player.yaw = Math.PI / 2; player.pitch = -0.15;
      } else if (e.code === 'F7') {
        state.ipadCutsceneDone = true; state.bossMet = false;
        world.setFloor(3); player.g = 6.8;
        player.pos.set(12.5, 0, 0.3); player.yaw = Math.PI / 2; player.pitch = 0;
      } else if (e.code === 'F5') {
        player.pitch = -1.05;
      } else if (e.code === 'F8') {
        lookMirror();
      } else if (e.code === 'F9') {
        world.setFloor(2); player.g = 3.4;
        player.pos.set(6.6, 0, -2.3); player.yaw = 0; player.pitch = -0.1;
      } else if (e.code === 'F10') {
        world.setFloor(3); player.g = 6.8;
        player.pos.set(6.6, 0, 2.3); player.yaw = Math.PI; player.pitch = -0.1;
      } else if (e.code === 'F4') {
        world.setFloor(2); player.g = 3.4;
        player.pos.set(7.1, 0, -0.5); player.yaw = 0; player.pitch = 0;
      } else if (e.code === 'F11') {
        world.setFloor(3); player.g = 6.8;
        player.pos.set(7.1, 0, 0.5); player.yaw = Math.PI; player.pitch = 0;
      } else if (e.code === 'F3') {
        world.setFloor(4); player.g = 10.2;
        player.pos.set(7.1, 0, 0.5); player.yaw = Math.PI; player.pitch = 0;
      } else if (e.code === 'F12') {
        keys.w = true; setTimeout(function () { keys.w = false; }, 1600);
      } else if (e.code === 'KeyU') {
        keys.w = true; keys.shift = true;
        setTimeout(function () { keys.w = false; keys.shift = false; }, 3000);
      } else if (e.code === 'KeyJ') {
        keys.w = true;
        setTimeout(function () { keys.w = false; }, 2000);
      } else if (e.code === 'Digit7') {
        world.setFloor(3); __G.teleport(6.5, 5.325, -Math.PI / 2, -0.05);
      } else if (e.code === 'Digit8') {
        world.setFloor(3); __G.teleport(6.5, 5.325, -Math.PI / 2, -0.75);
      } else if (e.code === 'Digit9') {
        world.setFloor(2); __G.teleport(6.15, -5.05, Math.PI / 2, -0.16);
      } else if (e.code === 'F2') {
        say('POS ' + player.pos.x.toFixed(2) + ' , ' + player.pos.z.toFixed(2) + '  g=' + player.g + '  floor=' + world.current +
          ' | VRM ready=' + VRM.isReady() + ' camKids=' + camera.children.length +
          ' ' + (VRM._dbg ? VRM._dbg() : 'nodbg'), 10000);
      }
    });
    if (location.search.indexOf('dbg=1') >= 0) {
      setInterval(function () {
        if (mode !== 'playing') return;
        document.title = 'M x=' + player.pos.x.toFixed(2) + ' z=' + player.pos.z.toFixed(2) +
          ' g=' + player.g.toFixed(2) + ' y=' + player.y.toFixed(2) +
          ' sp=' + player.hSpeed.toFixed(2) + ' stam=' + player.stamina.toFixed(0) +
          ' mon=' + state.monster + ' ipad=' + state.ipad + ' sit=' + (sitting ? 1 : 0) +
          ' exh=' + (player.exhausted ? 1 : 0) + ' cr=' + player.crouch.toFixed(2) +
          ' onG=' + (player.onGround ? 1 : 0) + ' fov=' + camera.fov.toFixed(1) +
          ' roll=' + player.roll.toFixed(3) +
          ' | POS ' + player.pos.x.toFixed(1) + ',' + player.pos.z.toFixed(1) + ' p=' + player.pitch.toFixed(2) + ' fl=' + world.current +
          ' | ' + (VRM._dbg ? VRM._dbg() : 'nodbg');
      }, 300);
    }
  }
  /* TEMP_DEBUG_VRM_END */
})();
