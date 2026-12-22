/* =========================================================
   逃离现代职业技术学校 —— 主程序
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- 渲染基础 ---------------- */
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (isTouch) document.body.classList.add('touch');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.3 : 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04050a);
  scene.fog = new THREE.FogExp2(0x070910, 0.052);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.05, 130);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  /* ---------------- 光照 ---------------- */
  const hemi = new THREE.HemisphereLight(0x2c3c54, 0x0a0c0e, 0.62);
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0x1a2431, 0.38);
  scene.add(amb);
  // 窗外的一点冷月光，用来把形体勾出来
  const moon = new THREE.DirectionalLight(0x3d5478, 0.35);
  moon.position.set(-26, 14, -12);
  scene.add(moon);

  const flashlight = new THREE.SpotLight(0xffe6bc, 0, 30, Math.PI / 6.4, 0.55, 1.3);
  flashlight.position.set(0.24, -0.16, 0);
  flashlight.castShadow = true;
  flashlight.shadow.mapSize.set(isTouch ? 512 : 1024, isTouch ? 512 : 1024);
  flashlight.shadow.camera.near = 0.25;
  flashlight.shadow.camera.far = 26;
  flashlight.shadow.bias = -0.0016;
  flashlight.shadow.radius = 2;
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
    phone: 0, knowPhonePw: false, phoneUnlocked: false,
    dogQuest: 0, pcLogin: false,
    knowZhangPw: false, zhangPcOpen: false, coffeeHinted: false, yuMet: false,
    ipad: 0, ipadUnlocked: false, zhangToilet: 'none', paper: 0, zhangClue: false,
    wechatPaperMsg: false, wechatNotified: false, ipadReady: false, ipadCutsceneDone: false,
    ing: { powder: 0, ice: 0, milk: 0, tea: 0 }, drink: null
  };

  const EYE = 1.62;
  const EYE_SIT = 1.16;
  const player = {
    pos: new THREE.Vector3(-5.3, 0, -8.2),
    yaw: 0, pitch: 0, bob: 0, bobY: 0, stepAcc: 0,
    y: 0, vy: 0, g: 3.4
  };
  let sitting = false;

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
    floorTag: document.getElementById('floorTag')
  };
  const FLOOR_LABEL = { 1: '门厅 · 1F', 2: '210 · 2F', 3: '316 · 3F', 4: '机房 · 4F' };
  const slots = {};
  document.querySelectorAll('.slot').forEach(el => { slots[el.dataset.item] = el; });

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

  /* ---------------- 卢缪博 / 老张 / 咖啡 / 筷子 ---------------- */
  function takeChopsticks() {
    if (state.chopTaken) { say('已经抓了一把，够用了。', 2200); return; }
    state.chopTaken = true;
    Sfx.pickup();
    say('你从筷子桶里抽了一把一次性筷子，纸套上印着「教师专用」。<br>你把它塞进校服兜里。', 6200);
    addHint('chop_have', '筷子到手了：回 316 交给卢缪博');
    if (state.chopQuest === 1) setObjective('把筷子带回 316 交给卢缪博');
  }

  function talkLu() {
    if (giveDrink('lu')) return;
    if (state.zhangToilet === 'waiting' || state.zhangToilet === 'needPaper') {
      say('「老张？拉肚子蹲三楼男厕去了，在群里喊了半天送纸。」卢缪博头也没抬。<br>「我座位右手边有包餐巾纸，你拿去给他吧 —— 或者男厕洗手池靠门口的墙上也有卷纸。」', 8600);
      addHint('q_paper', '<b>老张的委托</b>：卢缪博座位右手边有餐巾纸，男厕洗手池旁墙上也有卷纸');
      setObjective('拿纸给三楼男厕 2 号隔间的老张');
      return;
    }
    if (state.chopQuest === 0) {
      state.chopQuest = 1;
      if (state.chopTaken) {
        state.chopQuest = 2;
        say('枕头后面传出闷闷的声音：<br>「哟，已经拿来了？行啊。……张赫伦还说不敢呢。」', 7200);
        addHint('q_chop_done', '<b>卢缪博</b>：筷子拿到了');
        addHint('q_coffee', '<b>老张</b>：咖啡机在张赫伦工位后面，给他泡杯咖啡也许能问出话');
      } else {
        say('枕头人把脸转过来，眼镜片反着光：<br>「你就是 04 吧？教师食堂有一次性的筷子，帮我拿一把。<br>我和张赫伦一人一半 —— 他自己不带，天天蹭我的。」', 9800);
        addHint('q_chop', '<b>卢缪博的委托</b>：去二楼教师食堂拿一把一次性筷子');
        setObjective('去二楼教师食堂，拿一把一次性筷子');
        Sfx.ui();
      }
    } else if (state.chopQuest === 1 && !state.chopTaken) {
      say('「筷子呢？教师食堂，二楼南侧。<br>别拿成勺子，也别让老张看见。」', 5600);
    } else if (state.chopQuest === 1 && state.chopTaken) {
      state.chopQuest = 2;
      Sfx.pickup();
      say('卢缪博接过筷子，抽了两双塞进袖子：<br>「够意思。张赫伦那边我去说。」<br>他顿了顿，「老张一天三杯咖啡，你给他泡一杯，他什么都告诉你。」', 9800);
      addHint('q_chop_done', '<b>卢缪博</b>：筷子拿到了');
      addHint('q_coffee', '<b>老张</b>：咖啡机在张赫伦工位后面，给他泡杯咖啡也许能问出话');
      setObjective('泡杯咖啡给老张（咖啡机在张赫伦工位后面）');
    } else {
      say('「别跟老张说筷子是我让你拿的。」<br>枕头底下传出闷闷的笑声。', 5200);
    }
  }

  function makeCoffee() {
    if (state.coffeeMade) { say('咖啡已经泡好了，再泡就溢了。', 2600); return; }
    state.coffeeMade = true;
    Sfx.ui();
    say('咖啡机嗡嗡响了一阵，接出小半杯黑的。<br>老张的杯子就搁在旁边，杯口印着一圈咖啡渍。', 6200);
    addHint('coffee_ready', '咖啡好了：端给机柜旁的老张');
    setObjective('把咖啡端给老张');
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
    // 他在厕所：没带纸 → 给纸 → 5 秒后出来 → 回 316 拿 iPad 奖赏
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
        const zw = (world.walkabouts || []).find(function (w) { return w.key === 'zhang'; });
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
    // 端着咖啡来：他告诉你他电脑的密码
    if (state.drink === 'coffee') {
      state.drink = null;
      state.coffeeGiven = true;
      state.knowZhangPw = true;
      Sfx.pickup();
      if (world.zhangTakeCoffee) world.zhangTakeCoffee();
      say('老张接过咖啡，喝了一大口，盯着屏幕看了两秒：<br>「……行吧。我电脑密码 <em>316316</em>，别动我别的文件。」', 8600);
      addHint('zhang_pw', '老张的电脑密码 = <b>316316</b>');
      setObjective('解锁老张的电脑');
      return;
    }
    if (state.drink === 'icemilk' || state.drink === 'tea') {
      state.drink = null; Sfx.pickup();
      say('「我不喝这个。」他摆摆手，眼睛没离开屏幕，<br>「……放桌上吧，等下喝。」', 5200);
      return;
    }
    if (!state.metZhang) {
      state.metZhang = true;
      say('老张头也没回，手指还在键盘上敲：<br>「最近学校里面不太平，你小心一点。」', 7200);
      addHint('q_zhang', '<b>老张</b>：在赶项目、备课，别惹他');
      return;
    }
    if (!state.knowZhangPw) {
      if (!state.coffeeHinted) {
        state.coffeeHinted = true;
        say('「我电脑的密码？」他瞥了你一眼。<br>「给我泡杯咖啡就告诉你。咖啡机在张赫伦后面，粉在机子边上的罐子里。」', 8600);
        addHint('q_coffee2', '给老张泡杯咖啡 → 他告诉我他电脑的密码');
        setObjective('泡杯咖啡给老张（咖啡机在张赫伦工位后面）');
      } else {
        say('「咖啡呢？」他敲着键盘，「粉在机子旁边的罐子里，自己拿。」', 5200);
      }
      return;
    }
    say('「最近学校里面不太平，你小心一点。」<br>他又重复了一遍，像在说服自己。', 5600);
  }

  /* ---------------- 饮料系统：咖啡粉 / 冰块 / 牛奶 / 茶叶 ---------------- */
  function coffeePrompt() {
    if (state.drink) return '咖啡机 · 你手上有饮料';
    if (state.ing.powder > 0) return '泡一杯咖啡';
    if (state.ing.tea > 0) return '接热水泡茶';
    return '咖啡机 · 需要咖啡粉';
  }
  function useCoffeeMachine() {
    if (state.drink) { say('你手里已经有饮料了。', 2600); return; }
    if (state.ing.powder > 0) {
      state.ing.powder--; state.drink = 'coffee'; state.coffeeMade = true;
      Sfx.ui();
      say('咖啡机嗡嗡响了一阵，接出小半杯黑的。<br>热气往上飘。', 5200);
      if (state.knowZhangPw) setObjective('咖啡泡好了（给自己或别人）');
      else setObjective('把咖啡端给老张');
      return;
    }
    if (state.ing.tea > 0) {
      state.ing.tea--; state.drink = 'tea';
      Sfx.ui();
      say('接了杯热水，茶叶慢慢沉下去。', 4200);
      return;
    }
    say('咖啡机是空的。<br>咖啡粉罐就在机子旁边；想喝别的，学姐工位后面有制冰机和冰箱。', 6200);
  }
  function takeIng(k) {
    if (k === 'powder') {
      if (state.ing.powder > 0) { say('咖啡粉拿过了。', 2400); return; }
      state.ing.powder = 1; Sfx.pickup();
      say('舀了一勺咖啡粉，用滤纸兜着。', 3600);
    }
  }
  function icePrompt() {
    if (!state.drink && state.ing.milk > 0 && state.ing.ice > 0) return '做一杯冰牛奶';
    return state.ing.ice > 0 ? '制冰机 · 拿过了' : '拿冰块';
  }
  function useIceMaker() {
    if (!state.drink && state.ing.milk > 0 && state.ing.ice > 0) {
      state.ing.milk--; state.ing.ice--; state.drink = 'icemilk';
      Sfx.ui();
      say('冰块哐当倒进杯子，倒上牛奶。<br>一杯冰牛奶做好了。', 5200);
      return;
    }
    if (state.ing.ice > 0) { say('冰块拿过了。', 2400); return; }
    state.ing.ice = 1; Sfx.pickup();
    say('拿了几块冰，凉得扎手。', 3600);
  }
  function fridgePrompt() {
    if (state.ing.milk < 1) return '拿牛奶';
    if (state.ing.tea < 1) return '拿茶叶';
    return '冰箱 · 没什么了';
  }
  function useFridge() {
    if (state.ing.milk < 1) { state.ing.milk = 1; Sfx.pickup(); say('拿了一盒牛奶。', 3200); return; }
    if (state.ing.tea < 1) { state.ing.tea = 1; Sfx.pickup(); say('拿了一包茶叶。', 3200); return; }
    say('冰箱里只剩半颗柠檬。算了。', 3200);
  }
  function drinkSelf() {
    if (!state.drink) return;
    const d = state.drink; state.drink = null;
    Sfx.ui();
    say(d === 'icemilk' ? '冰牛奶一口气喝掉半杯，凉快多了。' : '热茶下肚，后颈没那么僵了。', 4200);
  }
  /* 给训练队成员递饮料的通用台词 */
  function giveDrink(who) {
    if (state.drink !== 'icemilk' && state.drink !== 'tea') return false;
    const d = state.drink; state.drink = null;
    Sfx.pickup();
    if (who === 'lu') {
      say(d === 'icemilk'
        ? '「哦？冰的。」枕头人接过杯子，吸管戳进去的声音特别响。<br>「……谢了。」'
        : '「热的。行。」他隔着枕头吹了吹。', 5600);
    } else if (who === 'helen') {
      say('「……给我的？」他接过去，眼睛没离开屏幕。<br>「谢了。」', 5200);
    } else {
      say('「哎呀，给我的？」学姐的翅膀轻轻扇了两下。<br>「谢谢小朋友。」', 5600);
    }
    return true;
  }

  /* ---------------- 虞佳慧学姐 ---------------- */
  function talkYu() {
    if (giveDrink('yu')) return;
    if (!state.yuMet) {
      state.yuMet = true;
      say('学姐的头微微一歪，头上的翅膀轻轻收拢：<br>「你是 04 吧？坐我斜对面那个。」<br>「老张今天赶项目，别惹他。……咖啡机在张赫伦后面，自己弄。」', 8600);
      addHint('q_yu', '<b>虞佳慧学姐</b>：制冰机和冰箱在她工位后面');
      return;
    }
    say('「站狗那事我听说了。」她敲着键盘，<br>「这屋里的电脑，最近都不太对劲。」', 6200);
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
    if (state.dogQuest === 0) {
      state.dogQuest = 1;
      say('火柴人盯着自己的屏幕，头也没回：<br>「我的法克，我遇到鬼了。」<br>「我昨天晚上把<em>站狗</em>删了。今天打开 Steam 一看 —— 它自己下回来了。」<br>「而且还在运行。」他顿了顿，「在线八小时。我根本没碰过它。」', 11000);
      addHint('q_dog', '<b>张赫伦的委托</b>：帮他从电脑上删掉站狗');
      setObjective('打开张赫伦的电脑，删掉站狗');
      Sfx.ui();
    } else if (state.dogQuest === 1) {
      say('「就那台，我工位上那台。三横屏的是老张的，别碰。」<br>「帮我删了它。往死里删。」', 5200);
    } else if (state.dogQuest === 2) {
      state.dogQuest = 3;
      G.clue();
      say('他凑过来看了一眼，库空了。<br>「……我的法克，真删了。」<br>「谢了。今晚我守着它，看它还能整什么活。」', 8000);
      addHint('q_dog_done', '<b>张赫伦</b>：站狗已卸载');
      setObjective('回 210 看看，还有别的事要做');
    } else {
      say('「别跟我提站狗。」他盯着屏幕，「我在数它几个小时没动静了。」', 5200);
    }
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
    const map = { flashlight: state.flashlight, fuse: state.fuse, card: state.card, key: state.key, phone: state.phone };
    for (const k in slots) {
      const n = map[k] || 0;
      const had = slots[k].classList.contains('has');
      slots[k].classList.toggle('has', n > 0);
      let cnt = slots[k].querySelector('.cnt');
      if (!cnt) { cnt = document.createElement('div'); cnt.className = 'cnt'; slots[k].appendChild(cnt); }
      cnt.textContent = n > 1 ? n : '';
      if (n > 0 && !had) { slots[k].classList.remove('pop'); void slots[k].offsetWidth; slots[k].classList.add('pop'); }
    }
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
      if (k === 'key') setObjective('回一楼，从大门出去');
      if (k === 'fuse' && state.fuse >= 3) setObjective('去一楼配电箱，把三根保险丝装上');
    },
    clue: function () { state.clues++; },
    addHint: addHint,
    takeChopsticks: takeChopsticks,
    takePaper: takePaper,
    startIPadCutscene: startIPadCutscene,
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
      sitting = false;
      player.y = 0; player.vy = 0;
      player.pos.set(sp.x, 0, sp.z);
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
  function toggleSit(x, z, yaw) {
    if (transitioning) return;
    sitting = !sitting;
    if (sitting) {
      player.pos.set(x, 0, z);
      player.yaw = (yaw === undefined ? 0 : yaw);
      player.pitch = -0.03;
      player.y = 0; player.vy = 0;
      say('你坐回自己的位置。桌面上还留着昨天画的网线图。', 3800);
    } else {
      say('你站起来了。', 1800);
    }
    Sfx.ui();
  }

  function tryJump() {
    if (mode !== 'playing' || sitting || transitioning) return;
    if (player.y > 0.001) return;
    player.vy = 5.2;
    player.y = 0.001;
  }

  // 卡住了按 R：回到本层入口
  function respawn() {
    if (mode !== 'playing' || transitioning) return;
    const sp = world.spawn;
    if (!sp) return;
    transitioning = true;
    ui.fade.classList.add('on');
    setTimeout(() => {
      sitting = false; player.y = 0; player.vy = 0;
      player.g = (world.current - 1) * 3.4;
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
      t: '还好去听了老张的课，最近上课都很轻松，不听也能学会，不愧是我。<br>最近都在画画了，感觉有点对不起在316的位置，后面还是认真一点专心搞项目吧。',
      corner: '天降刀竹马病娇偏执牛头囚禁精神折磨贵族平民强制爱' },
    { d: '2026 年 5 月 3 日',
      t: '老张的办公室还真是一应俱全啊，有咖啡牛奶茶叶就算了，居然还给我们买了魔瓜喝' },
    { d: '2026 年 10 月 13 日',
      t: '我的座位左边的人已经两周没来了，他的好哥们都说他退学了不来了，我还以为他们开玩笑的。<br>后来我发现他是真不来了。牛逼。。' },
    { d: '', t: '周围的人到了下午就有些不太对劲，是错觉吗？<br><br>而且最近班主任查手机也更严格了，就算是训练队的成员也不能再把手机放在316了，有时候登录好不方便。。。所以我把ipad也带过来了，密码是<b>0000</b>' },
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
    if (state.phone <= 0) { say('你的手机还在朱捷老师的手机箱里。', 2800); return; }
    phOpen = true;
    mode = 'phone';
    phState = state.phoneUnlocked ? 'home' : 'off';
    phCode = '';
    renderPhone();
    phRoot.classList.remove('hidden');
    document.exitPointerLock();
  }
  function closePhone() {
    phOpen = false;
    phRoot.classList.add('hidden');
    if (mode === 'phone') { mode = 'playing'; if (!isTouch) canvas.requestPointerLock(); }
  }

  /* ---------------- iPad（316 我的工位上拿走：绘画 / 微信 / 游戏图标） ---------------- */
  const ipRoot = document.getElementById('ipad');
  const ipScreen = document.getElementById('ipScreen');
  const IP_PW = '0000';      // 速写本第 5 页写着
  let ipOpen = false, ipState = 'lock', ipCode = '', ipChat = -1;
  const IP_CHATS = [
    { name: '朱捷（班主任）', msgs: [['他', '手机我收走了，锁在办公室的手机箱里。'], ['他', '期末考完，来办公室跟我谈。'], ['我', '好的老师……']] },
    { name: '卢缪博', msgs: [['他', '今晚 316 老样子，别迟到。'], ['他', '老张的咖啡你懂的。'], ['我', '知道了，枕头人。']] },
    { name: '张赫伦', msgs: [['他', '我的法克，站狗又自己下回来了。'], ['他', '删了也没用，它还在运行。'], ['我', '……你重启试试？'], ['他', '重启了。它哭了。']] },
    { name: '316 训练队', msgs: [['老张', '最近学校里面不太平，你们晚上小心一点。'], ['卢缪博', '收到。'], ['张赫伦', '收到。'], ['虞佳慧', '收到～']] },
    { name: '虞佳慧学姐', msgs: [['她', '04，速写本记得收好，别乱丢。'], ['她', '还有，少喝点冰的。']] }
  ];

  function takeIPad() {
    if (state.ipad > 0) return;
    state.ipad = 1;
    Sfx.pickup();
    say('拿起桌上的 iPad。粉色的壳，还留着体温。<br>按 <em>I</em> 使用 —— 锁屏要密码，速写本上好像写过。', 6200);
    addHint('ipad_have', 'iPad 到手：按 <b>I</b> 使用（锁屏密码在速写本上）');
  }

  function renderIPad() {
    if (!ipScreen) return;
    if (ipState === 'lock') {
      ipScreen.style.backgroundImage = 'url(tex/ipad_lock.jpg)';
      ipScreen.innerHTML = '<div class="ip-swipe" id="ipSwipe">⌃ 上滑解锁</div>';
      document.getElementById('ipSwipe').onclick = function () { Sfx.ui(); ipState = 'pass'; ipCode = ''; renderIPad(); };
    } else if (ipState === 'pass') {
      ipScreen.style.backgroundImage = 'url(tex/ipad_lock.jpg)';
      let dots = '';
      for (let i = 0; i < 4; i++) dots += '<i class="' + (i < ipCode.length ? 'on' : '') + '"></i>';
      let kb = '';
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].forEach(function (k2) {
        kb += k2 === '' ? '<span></span>' : '<button data-k="' + k2 + '">' + k2 + '</button>';
      });
      ipScreen.innerHTML =
        '<div class="ip-dim"></div>' +
        '<div class="ip-pass-tip">输入密码</div>' +
        '<div class="ip-dots" id="ipDots">' + dots + '</div>' +
        '<div class="ip-kp">' + kb + '</div>';
      ipScreen.querySelectorAll('.ip-kp button').forEach(function (b) {
        b.onclick = function () {
          const k2 = b.dataset.k;
          if (k2 === '⌫') { ipCode = ipCode.slice(0, -1); renderIPad(); }
          else ipInput(k2);
        };
      });
    } else if (ipState === 'home') {
      ipScreen.style.backgroundImage = 'url(tex/ipad_home.jpg)';
      ipScreen.innerHTML =
        '<div class="ip-zone" style="left:61.9%;top:87.2%;width:7%;height:8.8%" data-app="wechat" title="微信"></div>' +
        '<div class="ip-zone" style="left:77.1%;top:87.2%;width:7%;height:8.8%" data-app="draw" title="绘画"></div>' +
        '<div class="ip-zone" style="left:26.1%;top:38.5%;width:7.4%;height:11%" data-app="star" title="星布谷地"></div>' +
        '<div class="ip-app" style="left:39.2%;top:38.5%" data-app="xxl"><div class="ic">🧩</div><div class="nm">消消乐</div></div>' +
        '<div class="ip-app" style="left:53.3%;top:38.5%" data-app="ylgy"><div class="ic">🐑</div><div class="nm">羊了个羊</div></div>';
      ipScreen.querySelectorAll('[data-app]').forEach(function (z) {
        z.onclick = function () { ipOpenApp(z.dataset.app); };
      });
    } else if (ipState === 'draw') { renderIpDraw(); }
    else if (ipState === 'wechat') { renderIpWx(); }
  }

  function ipInput(d) {
    if (ipCode.length >= 4) return;
    ipCode += d;
    Sfx.ui();
    renderIPad();
    if (ipCode.length === 4) {
      if (ipCode === IP_PW) {
        state.ipadUnlocked = true;
        setTimeout(function () { ipState = 'home'; renderIPad(); }, 220);
      } else {
        Sfx.locked();
        const dd = document.getElementById('ipDots');
        if (dd) dd.classList.add('err');
        setTimeout(function () { ipCode = ''; renderIPad(); }, 400);
      }
    }
  }

  function ipToast(txt) {
    const t = document.createElement('div');
    t.className = 'ip-toast';
    t.textContent = txt;
    ipScreen.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 1700);
    setTimeout(function () { if (t.parentElement) t.remove(); }, 2200);
  }

  function ipOpenApp(app) {
    Sfx.ui();
    if (app === 'draw') { ipState = 'draw'; renderIPad(); }
    else if (app === 'wechat') { ipState = 'wechat'; ipChat = -1; renderIPad(); }
    else if (app === 'star') ipToast('《星布谷地》资源下载中…… 87%');
    else if (app === 'xxl') ipToast('《消消乐》还在下载资源，敬请期待');
    else if (app === 'ylgy') ipToast('《羊了个羊》还在下载资源，敬请期待');
  }

  /* 绘画软件：能真的画 */
  function renderIpDraw() {
    ipScreen.style.backgroundImage = 'none';
    ipScreen.innerHTML =
      '<div class="ip-draw">' +
      '<div class="ip-draw-bar"><span class="ip-draw-title">绘 画</span>' +
      ['#2a2a2e', '#d0342c', '#e88a2e', '#e8c52e', '#3a9a4e', '#2e6fd0', '#7a4ed0', '#e87ab0'].map(function (c) {
        return '<button class="ip-clr" data-c="' + c + '" style="background:' + c + '"></button>';
      }).join('') +
      '<button class="ip-tool" data-t="s">细</button><button class="ip-tool" data-t="m">中</button><button class="ip-tool" data-t="l">粗</button>' +
      '<button class="ip-tool" data-t="e">橡皮</button><button class="ip-tool" data-t="c">清空</button>' +
      '<button class="ip-tool back" data-t="b">‹ 返回</button>' +
      '</div><canvas class="ip-cv" id="ipCv"></canvas></div>';
    const cv2 = document.getElementById('ipCv');
    cv2.width = cv2.parentElement.clientWidth;
    cv2.height = cv2.parentElement.clientHeight - 34;
    const g2 = cv2.getContext('2d');
    g2.fillStyle = '#f6f2ea'; g2.fillRect(0, 0, cv2.width, cv2.height);
    g2.lineCap = 'round'; g2.lineJoin = 'round';
    let color = '#2a2a2e', size = 4, eraser = false, drawing = false, lx2 = 0, ly2 = 0;
    function pos(ev) { const r = cv2.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
    cv2.onpointerdown = function (ev) {
      drawing = true;
      const p = pos(ev); lx2 = p[0]; ly2 = p[1];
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
    cv2.onpointerup = function () { drawing = false; };
    ipScreen.querySelectorAll('.ip-clr').forEach(function (b) {
      b.onclick = function () { color = b.dataset.c; eraser = false; Sfx.ui(); };
    });
    ipScreen.querySelectorAll('.ip-tool').forEach(function (b) {
      b.onclick = function () {
        const t = b.dataset.t;
        Sfx.ui();
        if (t === 's') { size = 2; eraser = false; }
        else if (t === 'm') { size = 5; eraser = false; }
        else if (t === 'l') { size = 10; eraser = false; }
        else if (t === 'e') eraser = true;
        else if (t === 'c') { g2.fillStyle = '#f6f2ea'; g2.fillRect(0, 0, cv2.width, cv2.height); }
        else if (t === 'b') { ipState = 'home'; renderIPad(); }
      };
    });
  }

  /* 微信 */
  function renderIpWx() {
    ipScreen.style.backgroundImage = 'none';
    if (ipChat < 0) {
      ipScreen.innerHTML =
        '<div class="ip-wx"><div class="ip-wx-bar"><span class="ip-wx-back" id="ipWxHome">‹</span>微信</div>' +
        '<div class="ip-wx-list">' +
        IP_CHATS.map(function (c, i) {
          return '<div class="ip-wx-item" data-i="' + i + '"><div class="av">' + c.name[0] + '</div>' +
            '<div class="tt"><div class="nm">' + c.name + '</div><div class="pv">' +
            c.msgs[c.msgs.length - 1][1] + '</div></div></div>';
        }).join('') + '</div></div>';
      document.getElementById('ipWxHome').onclick = function () { ipState = 'home'; renderIPad(); };
      ipScreen.querySelectorAll('.ip-wx-item').forEach(function (it) {
        it.onclick = function () { Sfx.ui(); ipChat = Number(it.dataset.i); renderIpWx(); };
      });
    } else {
      const c = IP_CHATS[ipChat];
      ipScreen.innerHTML =
        '<div class="ip-wx"><div class="ip-wx-bar"><span class="ip-wx-back" id="ipWxBack">‹</span>' + c.name + '</div>' +
        '<div class="ip-wx-msgs">' +
        c.msgs.map(function (m) {
          return '<div class="ip-bub' + (m[0] === '我' ? ' me' : '') + '">' + m[1] + '</div>';
        }).join('') + '</div></div>';
      document.getElementById('ipWxBack').onclick = function () { ipChat = -1; renderIpWx(); };
    }
  }

  function openIPad() {
    if (state.ipad <= 0) {
      say(state.ipadReady ? 'iPad 就在你 316 的电脑桌上。' : '你的 iPad 还在老张那里。', 2800);
      return;
    }
    ipOpen = true;
    mode = 'ipad';
    ipState = state.ipadUnlocked ? 'home' : 'lock';
    ipCode = '';
    renderIPad();
    ipRoot.classList.remove('hidden');
    document.exitPointerLock();
  }
  function closeIPad() {
    ipOpen = false;
    ipRoot.classList.add('hidden');
    if (mode === 'ipad') { mode = 'playing'; if (!isTouch) canvas.requestPointerLock(); }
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
              setTimeout(() => world.doors.toggle(D.lab4), 300);
            } else {
              Sfx.locked();
              say('读卡器红灯。<br>得弄一张教师门禁卡 —— 二楼教师食堂的打饭窗口也许有。', 4200);
            }
            return;
          }
          world.doors.toggle(D.lab4);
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
      if (ik === 'Escape' || ik.toLowerCase() === 'i') { closeIPad(); return; }
      if (ipState === 'lock' && (ik === 'Enter' || ik === ' ' || ik === 'ArrowUp')) { e.preventDefault(); ipState = 'pass'; ipCode = ''; renderIPad(); return; }
      if (ipState === 'pass') {
        if (ik >= '0' && ik <= '9') ipInput(ik);
        if (ik === 'Backspace') { ipCode = ipCode.slice(0, -1); renderIPad(); }
      }
      return;
    }
    const k = e.key.toLowerCase();
    if (e.repeat && (k === 'e' || k === 'f' || k === 't' || k === 'i' || e.code === 'Space')) return;
    if (k === 'w' || k === 'arrowup') keys.w = true;
    if (k === 's' || k === 'arrowdown') keys.s = true;
    if (k === 'a' || k === 'arrowleft') keys.a = true;
    if (k === 'd' || k === 'arrowright') keys.d = true;
    if (e.key === 'Shift') keys.shift = true;
    if (k === 'e' && mode === 'playing') doInteract();
    if (k === 'f' && mode === 'playing') toggleFlash();
    if (k === 't' && mode === 'playing') openPhone();
    if (k === 'i' && mode === 'playing') openIPad();
    if (e.code === 'Space') { e.preventDefault(); tryJump(); }
    if (k === 'r' && mode === 'playing') respawn();
    if (e.key === 'Escape') {
      if (kpOpen) { closeKeypad(); return; }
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
    player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch));
  });

  /* ---------------- 触屏：右侧滑动看，左侧摇杆走 ---------------- */
  const touchMove = { x: 0, y: 0 };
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
    player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - dy * 0.0062));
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
      j: document.getElementById('tbJump')
    };
    if (!ui2.stick) return;
    let sid = null;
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

    // 手机上点右上角楼层标签 = 暂停
    const ft = document.getElementById('floorTag');
    if (ft) ft.addEventListener('pointerdown', e => { e.preventDefault(); pauseGame(); });

    window.__touchUI = ui2.root;
  })();

  function toggleFlash() {
    if (state.flashlight <= 0) { say('太黑了，什么也看不见。', 1800); return; }
    flashOn = !flashOn;
    Sfx.ui();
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

  function updateAim() {
    const list = [];
    for (const r of world.interacts) {
      if (r.taken || r.hidden) continue;
      if (!r.obj.parent) continue;
      list.push(r.obj);
    }
    ray.setFromCamera(center, camera);
    const hits = ray.intersectObjects(list, true);
    let rec = null;
    if (hits.length) {
      let o = hits[0].object;
      while (o && !o.userData.__rec) o = o.parent;
      if (o) rec = o.userData.__rec;
    }
    if (!rec) rec = pickFallback();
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
    if (!curTarget) return;
    const rec = curTarget;
    curTarget = null;
    try { rec.use(); } catch (e) { console.error(e); }
    updatePrompt();
  }

  /* ---------------- 主循环 ---------------- */
  const clock = new THREE.Clock();
  let rafPrev = 0;

  /* ---------------- 高度：楼梯井内按台阶走，平层贴地 ---------------- */
  function updateHeight() {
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
  }

  function updatePlayer(dt) {
    if (transitioning) return;
    if (sitting) { keys.w = keys.a = keys.s = keys.d = false; keys.shift = false; }
    if (scareLock > 0) { keys.w = keys.a = keys.s = keys.d = false; keys.shift = false; }

    // 跳跃
    if (player.y > 0 || player.vy !== 0) {
      player.vy -= 12.5 * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) { player.y = 0; player.vy = 0; }
    }

    const run = keys.shift;
    const speed = run ? 4.9 : 2.65;
    let f = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    let s = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    if (Math.abs(touchMove.y) > 0.12) f += -touchMove.y;
    if (Math.abs(touchMove.x) > 0.12) s += touchMove.x;
    f = Math.max(-1, Math.min(1, f));
    s = Math.max(-1, Math.min(1, s));
    let moving = false;
    if (f || s) {
      const len = Math.hypot(f, s);
      f /= len; s /= len;
      const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
      const dx = (-sy * f + cy * s) * speed * dt;
      const dz = (-cy * f - sy * s) * speed * dt;
      const px0 = player.pos.x, pz0 = player.pos.z;
      player.pos.x += dx;
      player.pos.z += dz;
      resolve(player.pos);
      // 台阶太高（比如横着跨到另一跑楼梯）就退回，别瞬移上去
      const sgTry = world.stairGround(player.pos.x, player.pos.z, player.g);
      if (sgTry !== null && sgTry - player.g > 0.45) {
        player.pos.x = px0;
        player.pos.z = pz0;
        resolve(player.pos);
      }
      updateHeight();
      moving = true;

      player.stepAcc += Math.hypot(dx, dz);
      const stride = run ? 2.3 : 1.75;
      if (player.stepAcc > stride) {
        player.stepAcc = 0;
        Sfx.step(run);
      }
    }
    // 呼吸 / 走动起伏
    const targetBob = moving ? (run ? 15 : 9.5) : 1.2;
    player.bob += dt * targetBob;
    const amp = moving ? (run ? 0.055 : 0.034) : 0.008;
    player.bobY += (Math.sin(player.bob) * amp - player.bobY) * Math.min(1, dt * 14);

    // 边界（世界已经扩到 x -49.4 ~ 24.4，别再卡在老的 ±19）
    player.pos.x = Math.max(-49.2, Math.min(24.0, player.pos.x));
    player.pos.z = Math.max(-15, Math.min(15.6, player.pos.z));

    // 相机
    shakeAmp *= Math.pow(0.0016, dt);
    const sh = shakeAmp;
    camera.position.set(
      player.pos.x + (Math.random() - 0.5) * sh,
      (sitting ? EYE_SIT : EYE) + player.g + player.y + player.bobY + (Math.random() - 0.5) * sh,
      player.pos.z + (Math.random() - 0.5) * sh
    );
    camera.rotation.set(player.pitch, player.yaw, Math.sin(player.bob * 0.5) * 0.006);

    // 手电
    const want = (flashOn && state.flashlight > 0) ? 2.9 : 0;
    flashLevel += (want - flashLevel) * Math.min(1, dt * 14);
    flashlight.intensity = flashLevel + (flashLevel > 0.1 ? (Math.random() - 0.5) * 0.06 : 0);
    flashlight.castShadow = flashLevel > 0.03;   // 关灯时跳过整个阴影渲染 pass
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
      if (k >= 1) d.anim = null;
    }
  }

  function updateLamps(dt) {
    const t = performance.now() / 1000;
    const dark = t < blackoutUntil;
    for (const l of world.lamps) {
      let target = 0;
      if (!dark) {
        if (state.power) {
          target = l.base * (0.93 + 0.07 * Math.sin(t * 2.3 + l.phase));
          if (l.flick > 0) {
            if (l.dipUntil && t < l.dipUntil) target *= 0.12;
            else if (Math.random() < l.flick * 0.10 * dt) { l.dipUntil = t + 0.07 + Math.random() * 0.12; Sfx.flicker(); }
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
    if (sitting) sitting = false;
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
        addHint('ipad_have', 'iPad 到手：按 <b>I</b> 使用（锁屏密码在速写本上）');
        player.yaw = Math.PI; player.pitch = -0.10;
        camera.position.copy(cs.camTo);
        ipadCs = null;
        mode = 'playing';
        ui.hud.classList.remove('gone');
        ui.cross.style.opacity = '';
        say('老张回自己工位去了。iPad 已经在你身上 —— 按 <em>I</em> 随时拿出来（锁屏密码在速写本上）。', 5600);
        return;
      }
    }
    cs.look.lerp(csLookTarget, 1 - Math.exp(-dt * 4.8));
    camera.lookAt(cs.look);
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
      for (const dr of (world.doors || [])) {
        if (!dr || dr.open || dr.locked || dr.anim) continue;
        new THREE.Box3().setFromObject(dr.leaf).getCenter(centerV);
        if (Math.abs(centerV.y - doorTmpV.y) > 1.8) continue;
        const ddx = centerV.x - doorTmpV.x, ddz = centerV.z - doorTmpV.z;
        if (ddx * ddx + ddz * ddz < 1.1) world.toggleDoor(dr, true);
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
          for (const r of world.interacts) {
            const dr = r.door;
            if (!dr || !dr.stall || !dr.open || dr.anim) continue;
            dr.leaf.getWorldPosition(w._doorV || (w._doorV = new THREE.Vector3()));
            if (w._doorV.distanceToSquared(doorTmpV) < 1.2) world.toggleDoor(dr, true);
          }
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
      else if (r < 0.9) { Sfx.step(false); }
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
  const PR_STEPS = isTouch ? [1.3, 1.15, 1.0, 0.85] : [1.75, 1.5, 1.25, 1.05];

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (mode === 'playing' || mode === 'keypad' || mode === 'book' || mode === 'phone' || mode === 'pc') {
      if (mode === 'playing') {
        updatePlayer(dt);
        if ((aimTick++ & 1) === 0) updateAim();   // 交互射线隔帧检测，手感无差别
        updateTriggers();
        checkEnd();
      }
      updateDoors(dt);
      if (world.tickRigs) world.tickRigs(dt);
      updateLamps(dt);
      updatePatrols(dt);
      updateWalkabouts(dt);
      updateShadow(dt);
      updateGrab(dt);
      updateAmbient(dt);
    } else if (mode === 'cutscene') {
      updateCutscene(dt);
      updateDoors(dt);
      if (world.tickRigs) world.tickRigs(dt);
      updateLamps(dt);
    } else if (mode === 'menu' || mode === 'paused') {
      // 静止视角，只更新灯
      updateLamps(dt);
      updateDoors(dt);
      camera.position.set(player.pos.x, EYE + player.g + player.bobY, player.pos.z);
      camera.rotation.set(player.pitch, player.yaw, 0);
    }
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
      hb.textContent = '左摇杆移动 · 右侧滑动转视角 · 交互 / 手电 / 跳跃' + (m ? '　·　' + m[0] : '');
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
      pauseGame();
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

  camera.position.set(player.pos.x, EYE, player.pos.z);
  animate();

  /* 调试接口（不影响正常游玩） */
  window.__G = {
    state, player, world, camera, scope: scene,
    addHint: addHint,
    setObjective: setObjective,
    talkLu: talkLu,
    talkZhang: talkZhang,
    makeCoffee: makeCoffee,
    takeChopsticks: takeChopsticks,
    takeIPad: takeIPad,
    openIPad: openIPad,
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
    }
  };
})();
