/* =========================================================
   程序化贴图（全部 Canvas 现场绘制，零外部素材）
   参照：上海市现代职业技术学校 番禺路137号 教学楼实景
   木纹地板 / 白墙+米色墙裙 / 蓝色课桌 / 绿板+大屏 / 黑板报
   ========================================================= */
(function () {
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function cx(c) { return c.getContext('2d'); }

  let _noisePat = null, _noiseTile = null;
  function noise(ctx, w, h, amp) {
    if (!_noisePat) {
      const n = cv(256, 256), nx = cx(n), img = nx.createImageData(256, 256), d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = Math.random();
        if (r < 0.09) {
          const a = 14 + Math.floor(Math.random() * 34);
          d[i] = 236; d[i + 1] = 240; d[i + 2] = 234; d[i + 3] = a;
        } else if (r < 0.17) {
          const a = 9 + Math.floor(Math.random() * 24);
          d[i] = 12; d[i + 1] = 16; d[i + 2] = 14; d[i + 3] = a;
        }
      }
      nx.putImageData(img, 0, 0);
      _noiseTile = n;
      _noisePat = ctx.createPattern(n, 'repeat');
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0.1, Math.min(0.8, (amp || 8) / 16));
    ctx.fillStyle = _noisePat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  function blotch(ctx, x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + color + ',' + a + ')');
    g.addColorStop(0.6, 'rgba(' + color + ',' + (a * 0.4) + ')');
    g.addColorStop(1, 'rgba(' + color + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  const IS_TOUCH_TEX = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  /* 由画布亮度派生凹凸贴图（暗缝凹、亮面凸），让地板砖缝/木纹/漆面都有立体起伏 */
  function deriveBump(canvas, t) {
    let bc = t.userData.bumpCanvas;
    if (!bc) {
      const bw = Math.min(512, canvas.width), bh = Math.min(512, canvas.height);
      bc = cv(bw, bh);
      t.userData.bumpCanvas = bc;
      const bt = new THREE.CanvasTexture(bc);
      bt.wrapS = bt.wrapT = THREE.RepeatWrapping;
      t.userData.bump = bt;
    }
    const bx = cx(bc);
    bx.drawImage(canvas, 0, 0, bc.width, bc.height);
    const img = bx.getImageData(0, 0, bc.width, bc.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      d[i] = d[i + 1] = d[i + 2] = l;
    }
    bx.putImageData(img, 0, 0);
    t.userData.bump.needsUpdate = true;
    return t.userData.bump;
  }
  function mk(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 16;
    if (!IS_TOUCH_TEX && canvas.width >= 256 && canvas.height >= 96) deriveBump(canvas, t);
    return t;
  }
  /* 纯色材质共用的细微颗粒凹凸 */
  function detailBump() {
    const S = 256, c = cv(S, S), x = cx(c);
    x.fillStyle = '#7f7f7f'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 3200; i++) {
      const v = (Math.random() * 255) | 0;
      x.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.04 + Math.random() * 0.16) + ')';
      x.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    for (let i = 0; i < 60; i++) blotch(x, Math.random() * S, Math.random() * S, 10 + Math.random() * 46, Math.random() < 0.5 ? '235,235,235' : '20,20,20', 0.05);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  /* ---------------- 通用精细绘制辅助 ---------------- */
  const FONT_CN = '"Microsoft YaHei", sans-serif';
  function rr(x, px, py, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    x.beginPath();
    x.moveTo(px + r, py);
    x.arcTo(px + w, py, px + w, py + h, r);
    x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r);
    x.arcTo(px, py, px + w, py, r);
    x.closePath();
  }
  function starPath(x, cx0, cy0, r, inner, rot, n) {
    n = n || 5;
    x.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (rot || 0) + i * Math.PI / n, rr2 = i % 2 ? r * (inner || 0.45) : r;
      const px = cx0 + Math.cos(a) * rr2, py = cy0 + Math.sin(a) * rr2;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath();
  }
  function sparkle(x, px, py, r, color) {
    x.save();
    x.fillStyle = color;
    x.beginPath();
    x.moveTo(px, py - r);
    x.quadraticCurveTo(px, py, px + r, py);
    x.quadraticCurveTo(px, py, px, py + r);
    x.quadraticCurveTo(px, py, px - r, py);
    x.quadraticCurveTo(px, py, px, py - r);
    x.fill();
    x.restore();
  }
  function bow(x, cx0, cy0, s, fill, edge) {
    x.save();
    x.translate(cx0, cy0);
    x.scale(s, s);
    x.fillStyle = fill;
    x.strokeStyle = edge || 'rgba(120,40,70,0.45)';
    x.lineWidth = 2.2;
    x.beginPath();
    x.moveTo(0, 0); x.bezierCurveTo(-34, -34, -64, -20, -58, 8); x.bezierCurveTo(-52, 30, -24, 26, 0, 0);
    x.closePath(); x.fill(); x.stroke();
    x.beginPath();
    x.moveTo(0, 0); x.bezierCurveTo(34, -34, 64, -20, 58, 8); x.bezierCurveTo(52, 30, 24, 26, 0, 0);
    x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(-6, 6); x.quadraticCurveTo(-24, 34, -30, 52); x.lineTo(-14, 46); x.quadraticCurveTo(-6, 28, 2, 10); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(6, 6); x.quadraticCurveTo(24, 34, 30, 52); x.lineTo(14, 46); x.quadraticCurveTo(6, 28, -2, 10); x.closePath(); x.fill();
    x.beginPath(); x.ellipse(0, 0, 11, 10, 0, 0, 7); x.fill(); x.stroke();
    x.restore();
  }
  function chalkText(x, str, px, py, font, color, align, alpha) {
    x.save();
    x.font = font;
    x.textAlign = align || 'left';
    x.textBaseline = 'alphabetic';
    x.globalAlpha = (alpha == null ? 0.9 : alpha) * 0.45;
    x.fillStyle = color;
    x.fillText(str, px + 0.8, py - 0.6);
    x.globalAlpha = alpha == null ? 0.9 : alpha;
    x.fillText(str, px, py);
    x.restore();
  }
  function boardBase(x, W, H, base, wipeAmt) {
    x.fillStyle = base || '#1e3f31';
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) {
      blotch(x, Math.random() * W, Math.random() * H, 50 + Math.random() * 160, i % 2 ? '14,34,25' : '48,86,68', 0.22);
    }
    const wa = wipeAmt == null ? 1 : wipeAmt;
    for (let i = 0; i < Math.round(40 * wa); i++) {
      x.save();
      x.translate(Math.random() * W, Math.random() * H);
      x.rotate((Math.random() - 0.5) * 0.35);
      x.fillStyle = 'rgba(206,218,206,' + ((0.010 + Math.random() * 0.024) * wa) + ')';
      x.beginPath();
      x.ellipse(0, 0, 70 + Math.random() * 160, 8 + Math.random() * 28, 0, 0, 7);
      x.fill();
      x.restore();
    }
    const vg = x.createRadialGradient(W * 0.5, H * 0.46, H * 0.25, W * 0.5, H * 0.5, W * 0.62);
    vg.addColorStop(0, 'rgba(120,160,130,0.07)');
    vg.addColorStop(1, 'rgba(4,14,10,0.42)');
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(215,224,214,0.05)';
    for (let i = 0; i < 260; i++) x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1);
  }


  /* ---------------- 照片贴图：先铺底色，图片到了再覆盖 ---------------- */
  function photoInto(canvas, path, after) {
    const x = canvas.getContext('2d');
    const img = new Image();
    img.onload = function () {
      x.clearRect(0, 0, canvas.width, canvas.height);
      x.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (after) after(x, canvas.width, canvas.height);
      if (canvas.__tex) {
        canvas.__tex.needsUpdate = true;
        if (!IS_TOUCH_TEX) deriveBump(canvas, canvas.__tex);
      }
    };
    img.src = path;
  }

  /* ---------------- 木纹地板（教室 / 走廊） ---------------- */
  function woodFloor() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#8a5a2c'; x.fillRect(0, 0, S, S);
    const ph = S / 4;
    for (let i = 0; i < 4; i++) {
      const y = i * ph;
      const v = 146 + Math.random() * 30;
      x.fillStyle = 'rgb(' + (v | 0) + ',' + ((v * 0.66) | 0) + ',' + ((v * 0.38) | 0) + ')';
      x.fillRect(0, y, S, ph - 2);
      for (let g = 0; g < 46; g++) {
        x.strokeStyle = 'rgba(86,50,22,' + (0.05 + Math.random() * 0.13) + ')';
        x.lineWidth = 0.5 + Math.random() * 1.7;
        const gy = y + Math.random() * ph;
        x.beginPath(); x.moveTo(0, gy);
        for (let px = 0; px <= S; px += 32) x.lineTo(px, gy + Math.sin(px * 0.02 + g) * 1.4);
        x.stroke();
      }
      x.fillStyle = 'rgba(56,32,12,0.45)'; x.fillRect(0, y + ph - 2, S, 2);
      x.fillRect(Math.random() * S, y, 2, ph - 2);
      x.fillStyle = 'rgba(255,236,200,0.07)'; x.fillRect(0, y + 1, S, 2);
    }
    for (let k = 0; k < 18; k++) blotch(x, Math.random() * S, Math.random() * S, 16 + Math.random() * 70, '70,44,20', 0.16);
    noise(x, S, S, 10);
    return mk(c);
  }

  /* ---------------- 浅色木地板（24403 / 24305 教室） ---------------- */
  function lightFloor() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#c8a878'; x.fillRect(0, 0, S, S);
    const ph = S / 4;
    for (let i = 0; i < 4; i++) {
      const y = i * ph;
      const v = 198 + Math.random() * 22;
      x.fillStyle = 'rgb(' + (v | 0) + ',' + ((v * 0.83) | 0) + ',' + ((v * 0.60) | 0) + ')';
      x.fillRect(0, y, S, ph - 2);
      for (let g = 0; g < 40; g++) {
        x.strokeStyle = 'rgba(150,110,62,' + (0.04 + Math.random() * 0.10) + ')';
        x.lineWidth = 0.5 + Math.random() * 1.4;
        const gy = y + Math.random() * ph;
        x.beginPath(); x.moveTo(0, gy);
        for (let px = 0; px <= S; px += 32) x.lineTo(px, gy + Math.sin(px * 0.02 + g) * 1.2);
        x.stroke();
      }
      x.fillStyle = 'rgba(120,90,50,0.38)'; x.fillRect(0, y + ph - 2, S, 2);
      x.fillRect(Math.random() * S, y, 2, ph - 2);
      x.fillStyle = 'rgba(255,244,220,0.10)'; x.fillRect(0, y + 1, S, 2);
    }
    for (let k = 0; k < 14; k++) blotch(x, Math.random() * S, Math.random() * S, 16 + Math.random() * 60, '140,105,62', 0.10);
    noise(x, S, S, 8);
    return mk(c);
  }

  /* ---------------- 「别撞我!!!我是玻璃」红色贴纸（透明底） ---------------- */
  function glassWarn() {
    const S = 256, c = cv(S, S), x = cx(c);
    x.clearRect(0, 0, S, S);
    const red = '#c0392b';
    x.strokeStyle = red; x.fillStyle = red;
    x.lineWidth = 7; x.lineCap = 'round';
    x.beginPath(); x.moveTo(38, 52); x.quadraticCurveTo(S / 2, 28, S - 38, 52); x.stroke();
    x.beginPath(); x.moveTo(38, 206); x.quadraticCurveTo(S / 2, 230, S - 38, 206); x.stroke();
    // 手掌
    x.save(); x.translate(64, 122);
    x.beginPath(); x.ellipse(0, 18, 20, 26, 0, 0, 7); x.fill();
    for (let i = 0; i < 4; i++) {
      x.beginPath(); x.ellipse(-15 + i * 10, -12 - ((i === 1 || i === 2) ? 6 : 0), 5, 16, 0, 0, 7); x.fill();
    }
    x.beginPath(); x.ellipse(-23, 10, 6, 12, -0.6, 0, 7); x.fill();
    x.restore();
    // 文字
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.font = 'bold 42px "Microsoft YaHei", sans-serif';
    x.fillText('别撞我!!!', 98, 102);
    x.lineWidth = 4;
    x.beginPath(); x.moveTo(98, 134); x.lineTo(234, 134); x.stroke();
    x.font = 'bold 30px "Microsoft YaHei", sans-serif';
    x.fillText('我是玻璃', 108, 168);
    return mk(c);
  }

  /* ---------------- 老张的屏幕：微信聊天窗口（手机密码线索） ---------------- */
  function zhangScreen() {
    const W = 512, H = 320, c = cv(W, H), x = cx(c);
    x.fillStyle = '#22303a'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#f2f2f2'; x.fillRect(56, 24, 400, 272);
    x.fillStyle = '#3a4149'; x.fillRect(56, 24, 400, 34);
    x.fillStyle = '#e8e8e8'; x.font = '15px "Microsoft YaHei", sans-serif';
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('微信 — 朱捷（25403 班主任）', 68, 41);
    function bubble(ty, tw, text, me) {
      const bx = me ? 440 - tw : 72;
      x.fillStyle = me ? '#9eea6a' : '#ffffff';
      x.fillRect(bx, ty, tw, 34);
      x.strokeStyle = 'rgba(0,0,0,0.14)'; x.lineWidth = 1;
      x.strokeRect(bx, ty, tw, 34);
      x.fillStyle = '#222'; x.font = '14px "Microsoft YaHei", sans-serif';
      x.fillText(text, bx + 10, ty + 17);
    }
    bubble(78, 274, '老张，我手机锁屏密码改成 0121 了', false);
    bubble(122, 240, '就锁在办公室的手机箱里', false);
    bubble(166, 210, '别让学生看见这条', false);
    bubble(210, 196, '收到。机器人值班中', true);
    x.fillStyle = '#e6e6e6'; x.fillRect(56, 258, 400, 38);
    x.fillStyle = '#9a9a9a'; x.font = '13px "Microsoft YaHei", sans-serif';
    x.fillText('输入消息…', 70, 277);
    noise(x, W, H, 4);
    return mk(c);
  }

  /* ---------------- 手机背面：菱格纹手机壳 + 圆形四摄 ---------------- */
  function phoneBack() {
    const W = 256, H = 512, c = cv(W, H), x = cx(c);
    x.fillStyle = '#efe6d2'; x.fillRect(0, 0, W, H);       // 奶白边框
    const m = 14;
    x.save(); x.beginPath(); x.rect(m, m, W - 2 * m, H - 2 * m); x.clip();
    const cols = ['#3d4854', '#9db4c6', '#e9e7df', '#2e3640'];
    const s = 34;
    for (let j = -1; j < H / s + 2; j++) {
      for (let i = -1; i < W / s + 2; i++) {
        x.fillStyle = cols[(((i + j * 2) % 4) + 4) % 4];
        x.beginPath();
        x.moveTo(m + i * s + s / 2, m + j * s);
        x.lineTo(m + i * s + s, m + j * s + s / 2);
        x.lineTo(m + i * s + s / 2, m + j * s + s);
        x.lineTo(m + i * s, m + j * s + s / 2);
        x.fill();
      }
    }
    x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 1.4; x.setLineDash([4, 4]);
    for (let d = -H; d < W + H; d += s) {
      x.beginPath(); x.moveTo(d + m, m); x.lineTo(d + H + m, H - m); x.stroke();
      x.beginPath(); x.moveTo(d + m, H - m); x.lineTo(d + H + m, m); x.stroke();
    }
    x.setLineDash([]);
    x.restore();
    // 圆形摄像头模组
    const px = W / 2, py = 92, R = 62;
    x.fillStyle = '#f3ecd9'; x.beginPath(); x.arc(px, py, R, 0, 7); x.fill();
    x.strokeStyle = '#14161a'; x.lineWidth = 7;
    x.beginPath(); x.arc(px, py, R - 4, 0, 7); x.stroke();
    for (const lp of [[-26, -26], [26, -26], [-26, 26], [26, 26]]) {
      x.fillStyle = '#101216'; x.beginPath(); x.arc(px + lp[0], py + lp[1], 15, 0, 7); x.fill();
      x.fillStyle = '#2c3a46'; x.beginPath(); x.arc(px + lp[0], py + lp[1], 8, 0, 7); x.fill();
      x.fillStyle = 'rgba(160,200,230,0.85)'; x.beginPath(); x.arc(px + lp[0] - 3, py + lp[1] - 3, 3, 0, 7); x.fill();
    }
    x.fillStyle = '#b9d2e2'; x.beginPath(); x.arc(px, py, 12, 0, 7); x.fill();
    x.fillStyle = '#5a7484'; x.font = '9px sans-serif'; x.textAlign = 'center';
    x.fillText('AI CAMERA', px, py + 3);
    return mk(c);
  }

  /* ---------------- 手机锁屏壁纸：紫色星空魔法少女 ---------------- */
  function phoneLock(withClock) {
    const W = 512, H = 1024, c = cv(W, H), x = cx(c);
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#120b26'); g.addColorStop(0.24, '#251743');
    g.addColorStop(0.52, '#4a2d73'); g.addColorStop(0.8, '#6f4598'); g.addColorStop(1, '#4c2b73');
    x.fillStyle = g; x.fillRect(0, 0, W, H);

    // 星云柔光
    for (const nb of [[120, 260, 180, '150,90,200', 0.24], [410, 420, 200, '210,110,190', 0.20],
                      [70, 760, 190, '95,110,235', 0.22], [420, 840, 210, '185,120,220', 0.24],
                      [260, 560, 240, '130,80,190', 0.25]]) {
      const rg = x.createRadialGradient(nb[0], nb[1], 0, nb[0], nb[1], nb[2]);
      rg.addColorStop(0, 'rgba(' + nb[3] + ',' + nb[4] + ')');
      rg.addColorStop(1, 'rgba(' + nb[3] + ',0)');
      x.fillStyle = rg; x.fillRect(0, 0, W, H);
    }

    // 星星
    for (let i = 0; i < 210; i++) {
      const sy = Math.random() * H * 0.86;
      x.fillStyle = 'rgba(255,244,255,' + (0.18 + Math.random() * 0.65) + ')';
      const r = Math.random() < 0.1 ? 2.1 : 1.1;
      x.beginPath(); x.arc(Math.random() * W, sy, r, 0, 7); x.fill();
    }
    for (let i = 0; i < 26; i++) {
      sparkle(x, 20 + Math.random() * (W - 40), 40 + Math.random() * 360, 4 + Math.random() * 9, 'rgba(248,230,255,' + (0.35 + Math.random() * 0.5) + ')');
    }

    // 月亮与月晕
    const mg = x.createRadialGradient(404, 182, 12, 404, 182, 88);
    mg.addColorStop(0, 'rgba(240,220,255,0.32)'); mg.addColorStop(1, 'rgba(240,220,255,0)');
    x.fillStyle = mg; x.beginPath(); x.arc(404, 182, 88, 0, 7); x.fill();
    x.fillStyle = '#f3e6ff';
    x.beginPath();
    x.moveTo(434, 150);
    x.bezierCurveTo(356, 156, 360, 228, 436, 214);
    x.bezierCurveTo(404, 205, 396, 164, 434, 150);
    x.closePath(); x.fill();
    x.fillStyle = 'rgba(196,170,230,0.45)';
    x.beginPath(); x.arc(384, 186, 5, 0, 7); x.fill();
    x.beginPath(); x.arc(398, 206, 3, 0, 7); x.fill();

    // 背景魔法阵
    x.save(); x.translate(256, 610);
    x.strokeStyle = 'rgba(232,208,255,0.26)';
    for (const mr of [214, 202, 166, 158, 104]) {
      x.lineWidth = mr === 202 || mr === 158 ? 2.2 : 1.3;
      x.beginPath(); x.arc(0, 0, mr, 0, 7); x.stroke();
    }
    x.lineWidth = 1.5;
    for (let tri = 0; tri < 2; tri++) {
      x.beginPath();
      for (let k = 0; k <= 3; k++) {
        const a = tri * Math.PI / 3 - Math.PI / 2 + k * Math.PI * 2 / 3;
        if (k === 0) x.moveTo(Math.cos(a) * 200, Math.sin(a) * 200);
        else x.lineTo(Math.cos(a) * 200, Math.sin(a) * 200);
      }
      x.stroke();
    }
    x.lineWidth = 1.4;
    for (let k = 0; k < 72; k++) {
      const a = k * Math.PI / 36, r1 = 166, r2 = k % 3 === 0 ? 182 : 173;
      x.beginPath(); x.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); x.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); x.stroke();
    }
    x.restore();

    // 后发（深紫长发披在肩后）
    const hairBack = x.createLinearGradient(0, 380, 0, 920);
    hairBack.addColorStop(0, '#552e78'); hairBack.addColorStop(0.6, '#3a1f5c'); hairBack.addColorStop(1, '#261342');
    x.fillStyle = hairBack;
    x.beginPath();
    x.moveTo(176, 402); x.bezierCurveTo(108, 470, 116, 660, 96, 860);
    x.bezierCurveTo(150, 830, 172, 890, 206, 852);
    x.lineTo(306, 852); x.bezierCurveTo(346, 894, 372, 828, 418, 862);
    x.bezierCurveTo(398, 650, 402, 470, 336, 402); x.closePath(); x.fill();

    // 裙摆（深靛紫多层荷叶裙）
    const skirtG = x.createLinearGradient(0, 660, 0, 1024);
    skirtG.addColorStop(0, '#332066'); skirtG.addColorStop(0.6, '#4d2f8a'); skirtG.addColorStop(1, '#24164d');
    x.fillStyle = skirtG;
    x.beginPath();
    x.moveTo(186, 648); x.bezierCurveTo(110, 760, 68, 880, 44, 1004);
    x.lineTo(468, 1004); x.bezierCurveTo(444, 880, 402, 760, 326, 648); x.closePath(); x.fill();
    for (const band of [[0.86, 24, 'rgba(165,126,226,0.55)'], [0.94, 14, 'rgba(228,198,250,0.6)']]) {
      x.fillStyle = band[2];
      x.beginPath();
      x.moveTo(62, H * band[0]);
      for (let k = 0; k <= 12; k++) x.quadraticCurveTo(44 + k * 38 + 19, H * band[0] + 18, 44 + (k + 1) * 38, H * band[0] + 2);
      x.lineTo(470, H * band[0] + band[1]); x.lineTo(62, H * band[0] + band[1]); x.closePath(); x.fill();
    }

    // 蓬袖（左右大泡泡袖）
    for (const sd of [-1, 1]) {
      const sx = 256 + sd * 128, sy = 668;
      const sg = x.createRadialGradient(sx - 18, sy - 22, 8, sx, sy, 86);
      sg.addColorStop(0, '#a882de'); sg.addColorStop(0.6, '#704cae'); sg.addColorStop(1, '#472a7c');
      x.fillStyle = sg;
      x.beginPath(); x.ellipse(sx, sy, 74, 86, sd * 0.28, 0, 7); x.fill();
      x.strokeStyle = 'rgba(235,214,255,0.42)'; x.lineWidth = 2;
      for (let k = -2; k <= 2; k++) {
        x.beginPath(); x.moveTo(sx + k * 18, sy - 60); x.quadraticCurveTo(sx + k * 26, sy, sx + k * 14, sy + 64); x.stroke();
      }
      x.fillStyle = '#d8bef4';
      x.beginPath(); x.ellipse(sx - sd * 8, sy + 74, 46, 20, sd * 0.2, 0, 7); x.fill();
    }

    // 上身连衣裙与白色翻领
    x.fillStyle = '#3d246e';
    x.beginPath(); x.moveTo(198, 556); x.lineTo(314, 556); x.lineTo(336, 690); x.lineTo(176, 690); x.closePath(); x.fill();
    x.fillStyle = '#f7ebfb';
    x.beginPath(); x.moveTo(204, 544); x.lineTo(256, 596); x.lineTo(308, 544); x.quadraticCurveTo(256, 528, 204, 544); x.fill();
    x.strokeStyle = '#cfa7e8'; x.lineWidth = 2;
    for (let k = 0; k < 9; k++) {
      x.beginPath(); x.arc(210 + k * 11.5, 554 + Math.sin(k * 0.8) * 5, 6, 0, Math.PI); x.stroke();
    }

    // 脖子与脸
    x.fillStyle = '#f6d7e3'; x.fillRect(238, 514, 36, 38);
    const skinG = x.createLinearGradient(0, 404, 0, 536);
    skinG.addColorStop(0, '#fff6f8'); skinG.addColorStop(1, '#f9dce8');
    x.fillStyle = skinG;
    x.beginPath();
    x.moveTo(184, 444);
    x.bezierCurveTo(182, 500, 214, 534, 256, 538);
    x.bezierCurveTo(298, 534, 330, 500, 328, 444);
    x.bezierCurveTo(328, 392, 184, 392, 184, 444);
    x.fill();

    // 腮红
    x.fillStyle = 'rgba(245,130,175,0.32)';
    x.beginPath(); x.ellipse(210, 498, 16, 9, -0.15, 0, 7); x.fill();
    x.beginPath(); x.ellipse(302, 498, 16, 9, 0.15, 0, 7); x.fill();

    // 大眼睛
    for (const ex of [224, 288]) {
      x.fillStyle = '#ffffff';
      x.beginPath(); x.ellipse(ex, 472, 16, 21, 0, 0, 7); x.fill();
      const ig = x.createLinearGradient(0, 450, 0, 492);
      ig.addColorStop(0, '#4a1f6e'); ig.addColorStop(0.5, '#923ea8'); ig.addColorStop(1, '#e39be2');
      x.fillStyle = ig;
      x.beginPath(); x.ellipse(ex, 473, 13, 19, 0, 0, 7); x.fill();
      x.fillStyle = '#2c1045';
      x.beginPath(); x.ellipse(ex, 469, 6.5, 10, 0, 0, 7); x.fill();
      x.fillStyle = '#ffffff';
      x.beginPath(); x.arc(ex - 4.5, 463, 5.2, 0, 7); x.fill();
      x.beginPath(); x.arc(ex + 5, 481, 2.6, 0, 7); x.fill();
      x.strokeStyle = '#3a184f'; x.lineWidth = 4.6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(ex - 17, 464); x.quadraticCurveTo(ex, 442, ex + 18, 460); x.stroke();
      x.lineWidth = 2.4;
      x.beginPath(); x.moveTo(ex - 11, 492); x.quadraticCurveTo(ex, 496, ex + 11, 492); x.stroke();
    }
    x.fillStyle = '#e895b0'; x.beginPath(); x.arc(256, 494, 2.2, 0, 7); x.fill();
    x.fillStyle = '#d96f94';
    x.beginPath(); x.ellipse(256, 510, 5.5, 6.5, 0, 0, 7); x.fill();

    // 刘海（粉紫渐变 + 分层发丝 + 高光弧）
    const bangG = x.createLinearGradient(0, 360, 0, 470);
    bangG.addColorStop(0, '#e28ac4'); bangG.addColorStop(0.55, '#b65da8'); bangG.addColorStop(1, '#8a3f8f');
    x.fillStyle = bangG;
    x.beginPath();
    x.moveTo(168, 456);
    x.bezierCurveTo(154, 360, 210, 330, 256, 332);
    x.bezierCurveTo(306, 330, 358, 362, 344, 458);
    x.bezierCurveTo(334, 436, 326, 420, 318, 452);
    x.bezierCurveTo(308, 426, 298, 410, 290, 456);
    x.bezierCurveTo(278, 424, 266, 410, 258, 458);
    x.bezierCurveTo(246, 422, 234, 414, 226, 454);
    x.bezierCurveTo(214, 420, 202, 418, 194, 452);
    x.bezierCurveTo(184, 430, 176, 438, 168, 456);
    x.closePath(); x.fill();
    // 两侧垂发
    x.fillStyle = '#a54f9e';
    for (const sd of [-1, 1]) {
      x.beginPath();
      x.moveTo(256 + sd * 72, 396);
      x.bezierCurveTo(256 + sd * 92, 450, 256 + sd * 88, 528, 256 + sd * 104, 596);
      x.bezierCurveTo(256 + sd * 78, 582, 256 + sd * 64, 522, 256 + sd * 64, 450);
      x.closePath(); x.fill();
    }
    x.strokeStyle = 'rgba(255,205,238,0.62)'; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath(); x.moveTo(204, 378); x.quadraticCurveTo(256, 362, 308, 378); x.stroke();
    x.lineWidth = 2.4;
    for (const hx of [212, 234, 278, 300]) {
      x.beginPath(); x.moveTo(hx, 382); x.quadraticCurveTo(hx + (256 - hx) * 0.2, 408, hx + (256 - hx) * 0.12, 430); x.stroke();
    }

    // 褶边头饰（波奈特）与右侧大蝴蝶结
    x.fillStyle = '#d9b5ee';
    x.beginPath();
    x.moveTo(158, 416);
    x.bezierCurveTo(158, 326, 354, 326, 354, 416);
    for (let k = 0; k < 8; k++) {
      const ax = 354 - (k + 0.5) * 24.5;
      x.quadraticCurveTo(ax, 382 + (k % 2) * 6, 354 - (k + 1) * 24.5, 412 - Math.sin((k + 1) / 8 * Math.PI) * 36);
    }
    x.closePath(); x.fill();
    x.strokeStyle = '#f6e8ff'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(164, 408); x.quadraticCurveTo(256, 336, 348, 408); x.stroke();
    x.strokeStyle = 'rgba(110,60,150,0.45)'; x.lineWidth = 1.6;
    for (let k = 1; k < 8; k++) {
      x.beginPath(); x.moveTo(172 + k * 21, 392 - Math.sin(k / 8 * Math.PI) * 20); x.lineTo(180 + k * 19, 410 - Math.sin(k / 8 * Math.PI) * 24); x.stroke();
    }
    bow(x, 354, 374, 1.05, '#d6a3ea', 'rgba(92,42,128,0.6)');

    // 领结宝石与交握的手套手
    bow(x, 256, 580, 0.62, '#f0c8ea', 'rgba(120,60,130,0.5)');
    x.fillStyle = '#e36fb8'; x.beginPath(); x.arc(256, 580, 8, 0, 7); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(253, 577, 2.6, 0, 7); x.fill();
    x.fillStyle = '#5d3892';
    x.beginPath(); x.ellipse(244, 548, 17, 13, 0.5, 0, 7); x.fill();
    x.beginPath(); x.ellipse(262, 562, 19, 13, -0.4, 0, 7); x.fill();
    x.fillStyle = '#cdb0ee';
    x.beginPath(); x.ellipse(224, 566, 12, 7, 0.4, 0, 7); x.fill();
    x.beginPath(); x.ellipse(280, 574, 12, 7, -0.3, 0, 7); x.fill();

    // 珍珠链与星星吊坠
    for (const ch of [[168, 836, 256, 900, 344, 826], [176, 882, 268, 946, 352, 866]]) {
      for (let t = 0; t <= 1; t += 0.025) {
        const mt = 1 - t;
        const px = mt * mt * ch[0] + 2 * mt * t * ch[2] + t * t * ch[4];
        const py = mt * mt * ch[1] + 2 * mt * t * ch[3] + t * t * ch[5];
        x.fillStyle = '#f7ebff'; x.beginPath(); x.arc(px, py, 2.4, 0, 7); x.fill();
      }
    }
    x.strokeStyle = '#f5e4ff'; x.lineWidth = 3;
    starPath(x, 256, 902, 17, 0.45, -Math.PI / 2); x.stroke();
    starPath(x, 284, 948, 13, 0.45, -Math.PI / 2); x.stroke();

    // 前景闪光粒子
    for (let i = 0; i < 34; i++) {
      sparkle(x, Math.random() * W, 260 + Math.random() * (H - 280), 3 + Math.random() * 8, 'rgba(255,236,252,' + (0.35 + Math.random() * 0.55) + ')');
    }
    for (let i = 0; i < 12; i++) blotch(x, Math.random() * W, 520 + Math.random() * 440, 12 + Math.random() * 26, '255,214,246', 0.14);

    // 时钟区压暗与底部柔暗（配合 HTML 白字；密码页/主屏共用也干净）
    const topShade = x.createLinearGradient(0, 0, 0, 320);
    topShade.addColorStop(0, 'rgba(10,6,24,0.48)'); topShade.addColorStop(0.8, 'rgba(14,8,30,0.24)'); topShade.addColorStop(1, 'rgba(14,8,30,0)');
    x.fillStyle = topShade; x.fillRect(0, 0, W, 320);

    if (withClock) {
      x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '20px ' + FONT_CN; x.fillText('使用指纹或上滑解锁', W / 2, 168);
      x.font = '200 112px "Microsoft YaHei", sans-serif'; x.fillText('12:41', W / 2, 264);
      x.font = '22px ' + FONT_CN; x.fillText('12月3日星期四 · 十月廿五', W / 2, 336);
    }
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 张赫伦：二维火柴人（脸上写着名字） ---------------- */
  function stickman() {
    const W = 256, H = 512, c = cv(W, H), x = cx(c);
    x.clearRect(0, 0, W, H);
    x.strokeStyle = '#1a1c20'; x.fillStyle = '#1a1c20';
    x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
    // 头
    x.beginPath(); x.arc(W / 2, 78, 52, 0, 7); x.stroke();
    // 脸上的名字
    x.font = 'bold 30px "Microsoft YaHei", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('张赫伦', W / 2, 78);
    // 身体
    x.beginPath(); x.moveTo(W / 2, 130); x.lineTo(W / 2, 300); x.stroke();
    // 左手叉腰，右手指向前方（指着电脑）
    x.beginPath(); x.moveTo(W / 2, 175); x.lineTo(W / 2 - 52, 235); x.lineTo(W / 2 - 26, 262); x.stroke();
    x.beginPath(); x.moveTo(W / 2, 175); x.lineTo(W / 2 + 66, 150); x.stroke();
    // 腿 + 脚
    x.beginPath(); x.moveTo(W / 2, 300); x.lineTo(W / 2 - 44, 428); x.stroke();
    x.beginPath(); x.moveTo(W / 2, 300); x.lineTo(W / 2 + 44, 428); x.stroke();
    x.beginPath(); x.moveTo(W / 2 - 44, 428); x.lineTo(W / 2 - 62, 428); x.stroke();
    x.beginPath(); x.moveTo(W / 2 + 44, 428); x.lineTo(W / 2 + 62, 428); x.stroke();
    return mk(c);
  }

  /* ---------------- 张赫伦的屏幕：Steam 里的《站狗》正在自己运行 ---------------- */
  function steamDog() {
    const W = 512, H = 304, c = cv(W, H), x = cx(c);
    x.fillStyle = '#1b2838'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#171a21'; x.fillRect(0, 0, W, 30);
    x.fillStyle = '#8f98a0'; x.font = '13px "Microsoft YaHei", sans-serif';
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('商店    库    社区    个人资料', 16, 15);
    // 左侧游戏列表
    x.fillStyle = '#101822'; x.fillRect(0, 30, 128, H - 30);
    const games = ['战地风云', '站狗', '星露谷物语', 'wallpaper'];
    games.forEach(function (g2, i) {
      x.fillStyle = g2 === '站狗' ? '#2a475e' : '#101822';
      x.fillRect(0, 38 + i * 26, 128, 24);
      x.fillStyle = g2 === '站狗' ? '#66c0f4' : '#6b7683';
      x.fillText(g2, 10, 50 + i * 26);
    });
    // 主区域：站狗 banner + 简笔狗
    const g3 = x.createLinearGradient(128, 30, W, 210);
    g3.addColorStop(0, '#4a2a10'); g3.addColorStop(1, '#8a5a20');
    x.fillStyle = g3; x.fillRect(128, 30, W - 128, 180);
    x.strokeStyle = '#f0e0c8'; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath(); x.arc(300, 112, 26, 0, 7); x.stroke();
    x.beginPath(); x.moveTo(283, 94); x.lineTo(272, 72); x.stroke();
    x.beginPath(); x.moveTo(317, 94); x.lineTo(328, 72); x.stroke();
    x.fillStyle = '#f0e0c8';
    x.beginPath(); x.arc(291, 107, 3, 0, 7); x.fill();
    x.beginPath(); x.arc(309, 107, 3, 0, 7); x.fill();
    x.font = 'bold 40px "Microsoft YaHei", sans-serif';
    x.fillText('站狗', 348, 102);
    x.font = '15px "Microsoft YaHei", sans-serif';
    x.fillStyle = '#c8b89a';
    x.fillText('STAND DOG', 350, 132);
    // 状态：正在运行
    x.fillStyle = '#1b2838'; x.fillRect(128, 210, W - 128, H - 210);
    x.fillStyle = '#66c0f4'; x.font = 'bold 16px "Microsoft YaHei", sans-serif';
    x.fillText('● 正在运行中…', 150, 236);
    x.fillStyle = '#8f98a0'; x.font = '13px "Microsoft YaHei", sans-serif';
    x.fillText('上次运行：刚刚（你没碰过它） · 本次在线 8 小时', 150, 264);
    x.fillStyle = '#2a3a2a'; x.fillRect(392, 222, 100, 32);
    x.fillStyle = '#5a6a5a'; x.textAlign = 'center';
    x.fillText('停 止', 442, 238);
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 青色动漫风壁纸（316 大家的桌面，照片同款氛围） ---------------- */
  function animeWall(x, W, H) {
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#7fb2c4'); g.addColorStop(0.55, '#a8ccd8'); g.addColorStop(1, '#d9e8ec');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(245,250,252,0.9)';
    x.beginPath(); x.arc(W * 0.68, H * 0.32, H * 0.22, 0, 7); x.fill();
    x.fillStyle = 'rgba(52,84,102,0.85)';
    const base = H * 0.78;
    [[0.3, 1.0], [0.45, 0.86], [0.58, 0.94]].forEach(function (p) {
      const cxp = W * p[0], s = H * 0.16 * p[1];
      x.beginPath(); x.arc(cxp, base - s * 1.5, s * 0.42, 0, 7); x.fill();
      x.beginPath(); x.ellipse(cxp, base - s * 0.55, s * 0.5, s * 0.75, 0, 0, 7); x.fill();
    });
    x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 3; x.lineCap = 'round';
    x.beginPath(); x.moveTo(W * 0.12, H * 0.2); x.lineTo(W * 0.3, H * 0.14); x.stroke();
    x.beginPath(); x.moveTo(W * 0.75, H * 0.6); x.lineTo(W * 0.9, H * 0.55); x.stroke();
    x.font = 'bold ' + Math.round(H * 0.06) + 'px Georgia, serif';
    x.fillStyle = 'rgba(255,255,255,0.7)'; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('Nightlight', W * 0.06, H * 0.88);
  }
  function animeDesk() {
    const W = 512, H = 304, c = cv(W, H), x = cx(c);
    animeWall(x, W, H);
    x.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 6; i++) x.fillRect(14, 16 + i * 34, 18, 18);
    x.fillStyle = '#1a2a33'; x.fillRect(0, H - 14, W, 14);
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 水产的电脑：登录界面 / 桌面 ---------------- */
  function pcLogin() {
    const W = 512, H = 320, c = cv(W, H), x = cx(c);
    animeWall(x, W, H);
    x.fillStyle = 'rgba(20,34,44,0.55)'; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(250,252,253,0.94)';
    x.fillRect(W / 2 - 110, 62, 220, 196);
    x.fillStyle = '#7fb2c4'; x.beginPath(); x.arc(W / 2, 110, 30, 0, 7); x.fill();
    x.fillStyle = '#eef6f8'; x.beginPath(); x.arc(W / 2, 102, 11, 0, 7); x.fill();
    x.beginPath(); x.ellipse(W / 2, 128, 17, 12, 0, Math.PI, 0); x.fill();
    x.fillStyle = '#2a3a44'; x.font = 'bold 17px "Microsoft YaHei", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('水产', W / 2, 156);
    x.fillStyle = '#ffffff'; x.fillRect(W / 2 - 80, 174, 160, 28);
    x.strokeStyle = '#9fb4c0'; x.lineWidth = 1.5; x.strokeRect(W / 2 - 80, 174, 160, 28);
    x.fillStyle = '#8a99a3'; x.font = '12px "Microsoft YaHei", sans-serif';
    x.fillText('输入密码 · 回车确认', W / 2, 188);
    x.fillStyle = '#5a6a74'; x.font = '11px "Microsoft YaHei", sans-serif';
    x.fillText('账户：水产 · 316 训练队', W / 2, 226);
    noise(x, W, H, 3);
    return mk(c);
  }
  function pcDesktop() {
    const W = 512, H = 320, c = cv(W, H), x = cx(c);
    animeWall(x, W, H);
    const icons = ['此电脑', '回收站', '速写扫描件'];
    x.textAlign = 'left'; x.textBaseline = 'middle';
    icons.forEach(function (nm, i) {
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(14, 16 + i * 44, 20, 20);
      x.fillStyle = '#22333d'; x.font = '11px "Microsoft YaHei", sans-serif';
      x.fillText(nm, 40, 26 + i * 44);
    });
    x.fillStyle = '#f5f3ec'; x.fillRect(120, 50, 300, 214);
    x.fillStyle = '#3a4a54'; x.fillRect(120, 50, 300, 24);
    x.fillStyle = '#e8eef2'; x.font = '12px "Microsoft YaHei", sans-serif';
    x.fillText('夜班记录.txt — 记事本', 130, 62);
    x.fillStyle = '#2a343a'; x.font = '13px "Microsoft YaHei", sans-serif';
    const lines = ['23:40  走廊里有人走动。', '23:47  监控断了一下，四楼那格。', '00:12  老张说别查了，跳闸而已。', '', '……真的是跳闸吗。'];
    lines.forEach(function (ln, i) { x.fillText(ln, 134, 94 + i * 26); });
    x.fillStyle = '#1a2a33'; x.fillRect(0, H - 14, W, 14);
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 水产的桌面壁纸：花房 + Steam 库 + 夜班记录（登录后） ---------------- */
  function wallGreen() {
    const W = 768, H = 456, c = cv(W, H), x = cx(c);
    const g = x.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, '#f2f7e8'); g.addColorStop(0.4, '#d5ead2'); g.addColorStop(0.78, '#b4d7b8'); g.addColorStop(1, '#93bfa0');
    x.fillStyle = g; x.fillRect(0, 0, W, H);

    // 花房玻璃格与铁艺拱框
    x.strokeStyle = 'rgba(255,255,255,0.78)'; x.lineWidth = 4;
    for (let i = 0; i <= 6; i++) {
      x.beginPath(); x.moveTo(i * W / 6, 0); x.lineTo(i * W / 6, H); x.stroke();
      x.strokeStyle = 'rgba(120,160,128,0.18)'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(i * W / 6 + 4, 0); x.lineTo(i * W / 6 + 4, H); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.78)'; x.lineWidth = 4;
    }
    for (const yy of [H * 0.24, H * 0.56, H * 0.84]) {
      x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke();
    }
    // 斜射阳光束
    for (let i = 0; i < 5; i++) {
      x.fillStyle = 'rgba(255,253,232,' + (0.14 - i * 0.02) + ')';
      x.beginPath();
      x.moveTo(40 + i * 120, 0); x.lineTo(120 + i * 120, 0);
      x.lineTo(320 + i * 120, H); x.lineTo(210 + i * 120, H); x.closePath(); x.fill();
    }

    function leaf(px, py, s, rot, col) {
      x.save(); x.translate(px, py); x.rotate(rot); x.scale(s, s);
      x.fillStyle = col;
      x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(-10, -10, 0, -22); x.quadraticCurveTo(10, -10, 0, 0); x.fill();
      x.strokeStyle = 'rgba(40,90,50,0.35)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, -1); x.lineTo(0, -18); x.stroke();
      x.restore();
    }
    function flower(px, py, r, petalCol, coreCol, petals) {
      for (let k = 0; k < petals; k++) {
        const a = k * Math.PI * 2 / petals;
        x.fillStyle = petalCol;
        x.beginPath(); x.ellipse(px + Math.cos(a) * r * 0.58, py + Math.sin(a) * r * 0.58, r * 0.5, r * 0.3, a, 0, 7); x.fill();
      }
      x.fillStyle = coreCol; x.beginPath(); x.arc(px, py, r * 0.32, 0, 7); x.fill();
    }

    // 垂吊藤蔓
    for (let i = 0; i < 11; i++) {
      const vx = 18 + i * 72 + (i % 3) * 9, vl = 60 + (i * 37 % 110);
      x.strokeStyle = 'rgba(74,124,80,0.72)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(vx, 0); x.bezierCurveTo(vx + 10, vl * 0.3, vx - 8, vl * 0.7, vx + 4, vl); x.stroke();
      for (let y = 12; y < vl; y += 15) leaf(vx + (y % 2 ? 4 : -4), y, 0.85, (y % 2 ? 0.9 : -0.9), i % 2 ? '#7cb486' : '#94c79b');
    }

    // 窗台与盆栽花丛
    x.fillStyle = '#e9efe2'; x.fillRect(0, H - 40, W, 40);
    x.fillStyle = 'rgba(90,120,96,0.25)'; x.fillRect(0, H - 44, W, 4);
    for (let i = 0; i < 8; i++) {
      const px = 34 + i * 96, potY = H - 40;
      for (let l = 0; l < 5; l++) leaf(px + 16, potY - 14, 1.4, -1.2 + l * 0.6, l % 2 ? '#5f9c6b' : '#78b184');
      x.fillStyle = '#c78d62';
      x.beginPath(); x.moveTo(px, potY - 32); x.lineTo(px + 32, potY - 32); x.lineTo(px + 26, potY); x.lineTo(px + 6, potY); x.closePath(); x.fill();
      x.fillStyle = '#d9a279'; x.fillRect(px - 2, potY - 36, 36, 7);
      flower(px + 8, potY - 44, 13, ['#f09aa8', '#f5d56c', '#9abce8', '#f6b5c8'][i % 4], '#e09a3c', 7);
      flower(px + 24, potY - 50, 11, ['#f6b5c8', '#f09aa8', '#f5d56c', '#9abce8'][i % 4], '#e09a3c', 6);
    }
    for (let i = 0; i < 18; i++) blotch(x, Math.random() * W, Math.random() * H, 10 + Math.random() * 28, '255,255,235', 0.16);

    // Steam 窗口（带阴影圆角）
    x.save();
    x.shadowColor = 'rgba(20,40,28,0.38)'; x.shadowBlur = 24; x.shadowOffsetY = 8;
    rr(x, 108, 64, 486, 316, 8); x.fillStyle = '#1b2838'; x.fill();
    x.restore();
    x.save(); rr(x, 108, 64, 486, 316, 8); x.clip();
    x.fillStyle = '#171a21'; x.fillRect(108, 64, 486, 34);
    x.fillStyle = '#8f98a0'; x.font = '13px ' + FONT_CN;
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('商店      库      社区      水产', 126, 81);
    x.fillStyle = '#2a475e'; rr(x, 492, 71, 88, 20, 10); x.fill();
    x.fillStyle = '#a4d4f5'; x.font = '11px ' + FONT_CN; x.textAlign = 'center'; x.fillText('STEAM', 536, 81);
    x.textAlign = 'left';
    x.fillStyle = '#101822'; x.fillRect(108, 98, 122, 282);
    const games = ['wallpaper', '星露谷物语', '站狗(已卸载)', '午夜俱乐部', 'FF14', '雀魂', '双人成行'];
    games.forEach(function (gm, i) {
      x.fillStyle = i === 2 ? '#2a475e' : (i % 2 ? '#101822' : '#13202c');
      x.fillRect(108, 104 + i * 37, 122, 35);
      x.fillStyle = ['#6a8c7a', '#d8b25a', '#b56a48', '#6c7ec4', '#c95c7a', '#67a8c8', '#e0889a'][i];
      x.fillRect(114, 109 + i * 37, 22, 25);
      x.fillStyle = i === 2 ? '#66c0f4' : '#8e9aa6'; x.font = '11px ' + FONT_CN;
      x.fillText(gm, 142, 122 + i * 37);
    });
    const g2 = x.createLinearGradient(230, 98, 594, 270);
    g2.addColorStop(0, '#2c4a3a'); g2.addColorStop(0.5, '#5a8a6a'); g2.addColorStop(1, '#274233');
    x.fillStyle = g2; x.fillRect(230, 98, 364, 176);
    for (let i = 0; i < 12; i++) flower(260 + i * 30, 150 + (i % 3) * 26, 16, 'rgba(240,170,190,0.5)', 'rgba(250,220,120,0.6)', 6);
    x.fillStyle = '#e8f2ec'; x.font = 'bold 22px ' + FONT_CN;
    x.fillText('深夜花房', 252, 130);
    x.fillStyle = '#a9d6b4'; x.font = '13px ' + FONT_CN;
    x.fillText('正在运行 · 花房壁纸引擎', 252, 252);
    x.fillStyle = '#5c994c'; rr(x, 248, 292, 168, 36, 4); x.fill();
    x.fillStyle = '#eff8ea'; x.font = 'bold 15px ' + FONT_CN;
    x.fillText('√  正在运行', 272, 310);
    x.fillStyle = '#8fa3b2'; x.font = '12px ' + FONT_CN;
    x.fillText('上次运行：刚刚', 436, 310);
    x.restore();

    // 夜班记录记事本窗口（右下角，和剧情一致）
    x.save();
    x.shadowColor = 'rgba(20,35,25,0.35)'; x.shadowBlur = 20; x.shadowOffsetY = 7;
    rr(x, 416, 212, 326, 214, 6); x.fillStyle = '#fbf8ef'; x.fill();
    x.restore();
    x.fillStyle = '#3f5a4c'; rr(x, 416, 212, 326, 28, 6); x.fill();
    x.fillRect(416, 228, 326, 12);
    x.fillStyle = '#eef5ef'; x.font = '12px ' + FONT_CN; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('夜班记录.txt — 记事本', 428, 226);
    x.fillStyle = '#c96b6b'; x.beginPath(); x.arc(724, 226, 5, 0, 7); x.fill();
    x.fillStyle = '#2c352e'; x.font = '13px ' + FONT_CN;
    const lines = ['23:40  走廊里有人走动。', '23:47  监控断了一下，四楼那格。', '00:12  老张说别查了，跳闸而已。', '', '……真的是跳闸吗。'];
    lines.forEach(function (ln, i) {
      x.fillStyle = i === 4 ? '#7a2626' : '#2c352e';
      x.fillText(ln, 430, 264 + i * 31);
    });
    x.fillStyle = '#8fbf9a'; rr(x, 0, H - 24, W, 24, 0); x.fill();
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 水产副屏：品红动漫壁纸 + 微信 ---------------- */
  function wallPink() {
    const W = 512, H = 304, c = cv(W, H), x = cx(c);
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#8e2440'); g.addColorStop(0.6, '#6e1832'); g.addColorStop(1, '#4a1024');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // 大蝴蝶结
    x.fillStyle = '#e88aa8';
    x.beginPath(); x.ellipse(W * 0.82, 60, 46, 26, -0.5, 0, 7); x.fill();
    x.beginPath(); x.ellipse(W * 0.95, 78, 46, 26, 0.5, 0, 7); x.fill();
    x.fillStyle = '#c05a7c'; x.beginPath(); x.arc(W * 0.885, 69, 14, 0, 7); x.fill();
    // 猫脸线稿
    x.strokeStyle = 'rgba(240,200,215,0.8)'; x.lineWidth = 3;
    x.beginPath(); x.arc(W * 0.3, H * 0.78, 52, 0, 7); x.stroke();
    x.beginPath(); x.moveTo(W * 0.3 - 40, H * 0.78 - 34); x.lineTo(W * 0.3 - 52, H * 0.78 - 66); x.lineTo(W * 0.3 - 16, H * 0.78 - 48); x.stroke();
    x.beginPath(); x.moveTo(W * 0.3 + 40, H * 0.78 - 34); x.lineTo(W * 0.3 + 52, H * 0.78 - 66); x.lineTo(W * 0.3 + 16, H * 0.78 - 48); x.stroke();
    x.beginPath(); x.moveTo(W * 0.3 - 20, H * 0.78 - 6); x.lineTo(W * 0.3 - 8, H * 0.78 + 6); x.stroke();
    x.beginPath(); x.moveTo(W * 0.3 - 8, H * 0.78 - 6); x.lineTo(W * 0.3 - 20, H * 0.78 + 6); x.stroke();
    x.beginPath(); x.moveTo(W * 0.3 + 8, H * 0.78 - 6); x.lineTo(W * 0.3 + 20, H * 0.78 + 6); x.stroke();
    x.beginPath(); x.moveTo(W * 0.3 + 20, H * 0.78 - 6); x.lineTo(W * 0.3 + 8, H * 0.78 + 6); x.stroke();
    // 手写日文风涂鸦
    x.fillStyle = 'rgba(245,220,230,0.8)'; x.font = 'bold 22px "Microsoft YaHei", sans-serif';
    x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('すき', W * 0.08, H * 0.2);
    x.fillText('25時、ナイトコードで。', W * 0.06, H * 0.94);
    // 微信窗口
    x.fillStyle = '#f2f2f2'; x.fillRect(300, 60, 180, 170);
    x.fillStyle = '#3a4149'; x.fillRect(300, 60, 180, 20);
    x.fillStyle = '#e8e8e8'; x.font = '10px "Microsoft YaHei", sans-serif';
    x.fillText('25403 班委群', 308, 70);
    for (let i = 0; i < 4; i++) {
      x.fillStyle = i % 2 ? '#9eea6a' : '#ffffff';
      x.fillRect(i % 2 ? 350 : 308, 88 + i * 34, 120, 26);
      x.strokeStyle = 'rgba(0,0,0,0.1)'; x.strokeRect(i % 2 ? 350 : 308, 88 + i * 34, 120, 26);
    }
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 老张的锁屏 ---------------- */
  function zhangLock() {
    const W = 512, H = 304, c = cv(W, H), x = cx(c);
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#232a31'); g.addColorStop(1, '#12161a');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // 锁图标
    x.strokeStyle = '#8fa4b4'; x.lineWidth = 8; x.lineCap = 'round';
    x.beginPath(); x.arc(W / 2, 118, 26, Math.PI, 0); x.stroke();
    x.fillStyle = '#8fa4b4';
    x.fillRect(W / 2 - 36, 118, 72, 56);
    x.fillStyle = '#232a31'; x.beginPath(); x.arc(W / 2, 142, 8, 0, 7); x.fill();
    x.fillRect(W / 2 - 3, 142, 6, 16);
    x.fillStyle = '#c8d4dc'; x.font = 'bold 18px "Microsoft YaHei", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('老张的电脑', W / 2, 210);
    x.fillStyle = '#6a7a86'; x.font = '13px "Microsoft YaHei", sans-serif';
    x.fillText('已锁定 · 需要密码', W / 2, 238);
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 走廊/通用白墙：干净平滑白色乳胶漆（纯平铺、无墙裙色带） ---------------- */
  function wallWhite() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#eceee9'; x.fillRect(0, 0, S, S);
    noise(x, S, S, 2);
    const t = mk(c);
    c.__tex = t;
    photoInto(c, 'tex/wall_paint_white.jpg');
    return t;
  }

  /* ---------------- 教室白墙砖：白色亮面方砖 + 浅灰细砖缝（纯平铺） ---------------- */
  function wallTileWhite() {
    const S = 1024, n = 12, step = S / n, c = cv(S, S), x = cx(c);
    x.fillStyle = '#9fa6a8'; x.fillRect(0, 0, S, S);
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
      x.fillStyle = '#eceeed'; x.fillRect(col * step + 3, r * step + 3, step - 6, step - 6);
    }
    const t = mk(c);
    c.__tex = t;
    photoInto(c, 'tex/wall_tile_white.jpg');
    return t;
  }

  /* ---------------- 走廊浅驼色护墙板：细竖纹浅木色（纯平铺，配独立压条/踢脚线） ---------------- */
  function wallDadoTan() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#cbab8a'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 160; i++) {
      x.fillStyle = 'rgba(160,125,92,' + (0.03 + Math.random() * 0.04) + ')';
      x.fillRect(Math.random() * S, 0, 1 + Math.random() * 3, S);
    }
    const t = mk(c);
    c.__tex = t;
    photoInto(c, 'tex/wall_dado_tan.jpg');
    return t;
  }

  /* ---------------- 吊顶（矿棉板） ---------------- */
  function ceiling() {
    const S = 1024, n = 4, t = S / n, c = cv(S, S), x = cx(c);
    x.fillStyle = '#cfcec6'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 206 + Math.random() * 14;
      x.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + ((v - 6) | 0) + ')';
      x.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
    }
    x.fillStyle = 'rgba(150,148,140,0.65)';
    for (let i = 0; i <= n; i++) { x.fillRect(i * t - 1, 0, 2, S); x.fillRect(0, i * t - 1, S, 2); }
    x.fillStyle = 'rgba(160,158,148,0.20)';
    for (let i = 0; i < 1400; i++) { x.beginPath(); x.arc(Math.random() * S, Math.random() * S, Math.random() * 1.1, 0, 7); x.fill(); }
    for (let k = 0; k < 4; k++) blotch(x, Math.random() * S, Math.random() * S, 30 + Math.random() * 60, '150,132,90', 0.18);
    noise(x, S, S, 8);
    return mk(c);
  }

  /* ---------------- 前黑板（擦干净的绿板，不留字；全教室共享） ---------------- */
  function chalkboard() {
    const W = 1024, H = 512, c = cv(W, H), x = cx(c);
    boardBase(x, W, H, '#1f4234', 1.15);
    // 板擦弧形擦拭轨迹（柔和粉笔灰）
    x.save();
    for (let i = 0; i < 26; i++) {
      x.strokeStyle = 'rgba(210,222,210,' + (0.012 + Math.random() * 0.022) + ')';
      x.lineWidth = 22 + Math.random() * 26; x.lineCap = 'round';
      const ax = 80 + Math.random() * (W - 160), ay = 60 + Math.random() * (H - 120);
      x.beginPath(); x.arc(ax, ay, 90 + Math.random() * 140, Math.random() * 2, 0.8 + Math.random() * 2); x.stroke();
    }
    x.restore();
    // 下沿粉笔灰积粉与槽影
    const tg = x.createLinearGradient(0, H - 48, 0, H);
    tg.addColorStop(0, 'rgba(215,225,212,0)'); tg.addColorStop(1, 'rgba(215,225,212,0.14)');
    x.fillStyle = tg; x.fillRect(0, H - 48, W, 48);
    x.fillStyle = 'rgba(6,16,11,0.42)'; x.fillRect(0, H - 5, W, 5);
    x.fillStyle = 'rgba(255,255,255,0.05)'; x.fillRect(0, 0, W, 4);
    noise(x, W, H, 6);
    return mk(c);
  }

  /* ---------------- 黑板报 / 各班后墙黑板（按 o.sig 班号区分） ---------------- */
  function newsBoard(o) {
    o = o || {};
    const T1 = o.t1 || '薪火相传';
    const T2 = o.t2 || '青春答卷';
    const SIG = String(o.sig || '25403');
    const POEM = o.poem || [
      '且以青春赴山海，把每个明天都写进夜里亮着的机房。',
      '网线在脚下蜿蜒，像一条条不肯回头的路。'
    ];
    const W = 1024, H = 400, c = cv(W, H), x = cx(c);
    const CH = 'rgba(236,238,226,', PK = 'rgba(238,150,182,', YL = 'rgba(240,206,102,';

    function chalkStroke(color, lw, alpha, pathFn) {
      x.save();
      x.strokeStyle = color; x.globalAlpha = alpha == null ? 0.85 : alpha;
      x.lineWidth = lw; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); pathFn(); x.stroke();
      x.globalAlpha *= 0.45; x.lineWidth = lw * 0.55;
      x.beginPath(); pathFn(); x.stroke();
      x.restore();
    }
    function chalkStar(px, py, r, col, rot) {
      x.save(); x.fillStyle = col; x.globalAlpha = 0.88;
      starPath(x, px, py, r, 0.42, rot == null ? -Math.PI / 2 : rot); x.fill(); x.restore();
    }
    function dove(dx, dy, s, col) {
      x.save(); x.fillStyle = col || 'rgba(238,238,226,0.88)';
      x.beginPath();
      x.moveTo(dx, dy);
      x.bezierCurveTo(dx + 18 * s, dy - 26 * s, dx + 46 * s, dy - 18 * s, dx + 52 * s, dy);
      x.bezierCurveTo(dx + 40 * s, dy + 8 * s, dx + 20 * s, dy + 12 * s, dx, dy);
      x.fill();
      x.beginPath(); x.moveTo(dx + 14 * s, dy - 4 * s); x.quadraticCurveTo(dx + 8 * s, dy - 30 * s, dx + 30 * s, dy - 32 * s); x.quadraticCurveTo(dx + 26 * s, dy - 12 * s, dx + 20 * s, dy); x.fill();
      x.restore();
    }
    function finish() {
      for (let i = 0; i < 34; i++) blotch(x, Math.random() * W, Math.random() * H, 10 + Math.random() * 36, '210,220,210', 0.045);
      // 边框粉笔淡线与底部粉笔槽
      x.strokeStyle = 'rgba(200,214,200,0.12)'; x.lineWidth = 3; x.strokeRect(6, 6, W - 12, H - 12);
      noise(x, W, H, 7);
      return mk(c);
    }

    /* ===== 25305：纯黑板（干净无字） ===== */
    if (SIG === '25305') {
      boardBase(x, W, H, '#1b3a2e', 0.32);
      return finish();
    }

    /* ===== 24403：干净黑板（粉笔灰擦拭痕迹，无字） ===== */
    if (SIG === '24403') {
      boardBase(x, W, H, '#204335', 1.0);
      x.fillStyle = 'rgba(215,225,214,0.10)'; x.fillRect(0, H - 26, W, 26);
      return finish();
    }

    /* ===== 24305：黑板上贴 6~10 张歪斜白 / 浅橙纸张（作品与奖状） ===== */
    if (SIG === '24305') {
      boardBase(x, W, H, '#1d3d2f', 0.65);
      chalkText(x, T1, 330, 56, 'bold 40px ' + FONT_CN, '#dfe6da', 'center', 0.34);
      chalkText(x, T2, 622, 56, 'bold 40px ' + FONT_CN, '#dfe6da', 'center', 0.30);
      // 左上角班牌纸
      x.save(); x.translate(118, 104); x.rotate(0.12);
      x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(-46, -28, 100, 62);
      x.fillStyle = '#f4f6f4'; x.fillRect(-50, -32, 100, 62);
      x.fillStyle = '#2b74b8'; x.fillRect(-50, -32, 100, 14);
      x.font = 'bold 24px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(SIG, 0, 4); x.restore();

      const sheets = [
        [304, 156, 94, 126, -0.13, '#f6f1e2', 1], [408, 128, 96, 130, 0.08, '#f4f0e4', 2],
        [514, 122, 102, 128, -0.045, '#f3c58e', 0], [618, 132, 96, 126, 0.11, '#f6f2e6', 1],
        [722, 154, 92, 122, -0.12, '#f2c187', 0],
        [352, 286, 102, 104, 0.12, '#f2c99b', 0], [462, 270, 96, 114, -0.085, '#f7f3e8', 3],
        [568, 276, 98, 110, 0.095, '#f4efe0', 2], [674, 282, 100, 104, -0.11, '#f3c58e', 0]
      ];
      sheets.forEach(function (p, idx) {
        x.save(); x.translate(p[0], p[1]); x.rotate(p[4]);
        x.fillStyle = 'rgba(0,0,0,0.34)'; x.fillRect(-p[2] / 2 + 4, -p[3] / 2 + 5, p[2], p[3]);
        x.fillStyle = p[5]; x.fillRect(-p[2] / 2, -p[3] / 2, p[2], p[3]);
        // 纸面印刷行 / 简笔画
        x.fillStyle = idx % 3 === 0 ? 'rgba(196,78,42,0.85)' : 'rgba(70,80,90,0.65)';
        x.fillRect(-p[2] / 2 + 10, -p[3] / 2 + 10, p[2] - 20, 8);
        x.fillStyle = 'rgba(90,88,80,0.48)';
        for (let ln = 0; ln < 6; ln++) {
          const lw2 = (p[2] - 24) * (0.5 + ((idx * 7 + ln * 3) % 10) / 20);
          x.fillRect(-p[2] / 2 + 11, -p[3] / 2 + 28 + ln * 13, lw2, 3);
        }
        if (p[6] === 3) {
          x.strokeStyle = 'rgba(70,96,130,0.7)'; x.lineWidth = 2;
          x.beginPath(); x.arc(0, 18, 16, 0, 7); x.stroke();
        }
        // 红色圆章 / 五角星
        x.strokeStyle = 'rgba(198,52,40,0.78)'; x.lineWidth = 2;
        x.beginPath(); x.arc(p[2] / 2 - 22, p[3] / 2 - 22, 11, 0, 7); x.stroke();
        x.fillStyle = 'rgba(198,52,40,0.72)';
        starPath(x, p[2] / 2 - 22, p[3] / 2 - 22, 6, 0.42, -Math.PI / 2); x.fill();
        // 顶部胶带或图钉
        x.fillStyle = idx % 2 ? 'rgba(230,222,196,0.82)' : 'rgba(200,52,44,0.9)';
        if (idx % 2) { x.save(); x.translate(0, -p[3] / 2 + 2); x.rotate(0.08); x.fillRect(-16, -5, 32, 10); x.restore(); }
        else { x.beginPath(); x.arc(0, -p[3] / 2 + 8, 4.5, 0, 7); x.fill(); }
        x.restore();
      });
      // 边角粉笔涂鸦与箭头（像学生们随手画的标记）
      chalkStar(882, 86, 18, YL + '0.65)'); chalkStar(916, 126, 11, PK + '0.6)', 0.2);
      chalkStar(832, 314, 13, PK + '0.55)', -0.4); chalkStar(196, 256, 12, YL + '0.5)', 0.6);
      chalkStroke(YL + '0.55)', 2.6, 0.65, function () {
        x.moveTo(196, 214); x.quadraticCurveTo(238, 192, 262, 204);
        x.moveTo(250, 194); x.lineTo(262, 204); x.lineTo(246, 212);
      });
      chalkText(x, '作品展示', 168, 344, '22px ' + FONT_CN, '#e6ecdc', 'center', 0.42);
      chalkText(x, SIG, 850, 62, 'bold 22px ' + FONT_CN, '#dfe8dc', 'center', 0.28);
      return finish();
    }

    /* ===== 25402：带值日表 / 少量粉笔字的黑板 ===== */
    if (SIG === '25402') {
      boardBase(x, W, H, '#1d3e30', 0.9);
      // 上方淡淡未擦净旧标题
      chalkText(x, T1, 420, 84, 'bold 62px ' + FONT_CN, '#d8e2d2', 'center', 0.18);
      // 左侧值日表（彩色粉笔框线）
      chalkStroke(PK + '0.85)', 4, 0.85, function () { rr(x, 54, 76, 340, 266, 10); });
      chalkText(x, '值 日 生 表', 224, 120, 'bold 30px ' + FONT_CN, '#f2c8d4', 'center', 0.9);
      chalkStroke('rgba(230,236,222,0.75)', 2.5, 0.8, function () {
        x.moveTo(64, 138); x.lineTo(384, 138);
        for (let r = 1; r < 5; r++) { x.moveTo(64, 138 + r * 38); x.lineTo(384, 138 + r * 38); }
        x.moveTo(150, 138); x.lineTo(150, 328);
        x.moveTo(270, 138); x.lineTo(270, 328);
      });
      chalkText(x, '星期', 106, 166, 'bold 18px ' + FONT_CN, '#f3e8a8', 'center', 0.88);
      chalkText(x, '值日', 210, 166, 'bold 18px ' + FONT_CN, '#f3e8a8', 'center', 0.88);
      chalkText(x, '擦黑板', 326, 166, 'bold 18px ' + FONT_CN, '#f3e8a8', 'center', 0.88);
      const days = [['周一', '陈茗'], ['周二', '顾嘉懿'], ['周三', '贾创'], ['周四', '卢缪博']];
      days.forEach(function (d, i) {
        const yy = 204 + i * 38;
        chalkText(x, d[0], 106, yy, '19px ' + FONT_CN, '#e8eee0', 'center', 0.85);
        chalkText(x, d[1], 210, yy, '19px ' + FONT_CN, '#e8eee0', 'center', 0.85);
        chalkText(x, '√', 326, yy, 'bold 22px ' + FONT_CN, '#a8e0b4', 'center', 0.8);
      });
      // 右侧少量作业粉笔字
      chalkText(x, '今日作业', 480, 104, 'bold 32px ' + FONT_CN, '#f2e39c', 'left', 0.88);
      chalkStroke('rgba(242,227,156,0.7)', 3, 0.7, function () { x.moveTo(480, 118); x.lineTo(652, 114); });
      const hw = ['1. 数学练习册 P42—43', '2. 英语 Unit 6 单词背诵', '3. 速写一张（人体比例）', '晚自习 19:00 准时到'];
      hw.forEach(function (s, i) {
        chalkText(x, s, 486, 168 + i * 44, '23px ' + FONT_CN, i === 3 ? '#f2b6c8' : '#e6ecdc', 'left', 0.84);
      });
      // 粉笔小插画：右上月亮星星、右下小花
      chalkStroke('rgba(240,222,140,0.75)', 3, 0.8, function () { x.arc(898, 78, 26, 0.5, 5.2); });
      chalkStar(934, 52, 11, YL + '0.85)'); chalkStar(862, 44, 7, PK + '0.8)');
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 2 / 5;
        x.fillStyle = 'rgba(238,160,190,0.65)';
        x.beginPath(); x.ellipse(906 + Math.cos(a) * 16, 318 + Math.sin(a) * 16, 11, 7, a, 0, 7); x.fill();
      }
      x.fillStyle = 'rgba(248,222,112,0.85)'; x.beginPath(); x.arc(906, 318, 7, 0, 7); x.fill();
      return finish();
    }

    /* ===== 25401：彩色板报（左红旗火炬 + 中央大字标题 + 右侧奖状） ===== */
    if (SIG === '25401') {
      boardBase(x, W, H, '#1c3c2e', 0.45);
      // 左侧红旗 / 红领巾飘扬色块
      const fg = x.createLinearGradient(10, 30, 250, 320);
      fg.addColorStop(0, 'rgba(186,40,32,0.88)'); fg.addColorStop(1, 'rgba(128,24,26,0.86)');
      x.fillStyle = fg;
      x.beginPath();
      x.moveTo(12, 22); x.bezierCurveTo(86, 6, 160, 48, 214, 26);
      x.bezierCurveTo(190, 96, 216, 146, 172, 212);
      x.bezierCurveTo(116, 198, 70, 226, 14, 202); x.closePath(); x.fill();
      // 金红飘带火苗向右延伸
      x.fillStyle = 'rgba(226,64,44,0.62)';
      x.beginPath(); x.moveTo(150, 130); x.bezierCurveTo(240, 96, 270, 172, 354, 122); x.bezierCurveTo(300, 198, 236, 166, 166, 208); x.closePath(); x.fill();
      x.fillStyle = YL + '0.88)';
      x.beginPath();
      x.moveTo(40, 210); x.bezierCurveTo(30, 160, 64, 146, 58, 112);
      x.bezierCurveTo(92, 138, 112, 176, 92, 214); x.closePath(); x.fill();
      chalkStroke(YL + '0.85)', 3.5, 0.85, function () {
        x.moveTo(54, 222); x.quadraticCurveTo(110, 262, 164, 286);
      });
      chalkStar(84, 64, 24, YL + '0.92)');
      chalkStar(146, 96, 12, YL + '0.85)');

      // 中央双行大标题
      x.save(); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.font = 'bold 66px ' + FONT_CN;
      x.lineWidth = 8; x.strokeStyle = 'rgba(214,84,68,0.65)'; x.strokeText(T1, 490, 118);
      chalkText(x, T1, 490, 118, 'bold 66px ' + FONT_CN, '#f4efe0', 'center', 0.92);
      x.font = 'bold 54px ' + FONT_CN;
      x.lineWidth = 6; x.strokeStyle = 'rgba(238,150,170,0.5)'; x.strokeText(T2, 490, 192);
      chalkText(x, T2, 490, 192, 'bold 54px ' + FONT_CN, YL + '0.94)', 'center', 0.94);
      x.restore();

      // 彩色粉笔星与花边装饰
      chalkStar(328, 66, 17, PK + '0.9)'); chalkStar(648, 72, 19, YL + '0.85)');
      chalkStar(350, 196, 12, YL + '0.8)', 0.3); chalkStar(634, 196, 13, PK + '0.85)', 0.6);
      chalkStroke(PK + '0.75)', 3, 0.8, function () {
        x.moveTo(282, 230); x.bezierCurveTo(380, 258, 560, 214, 686, 246);
      });
      // 底部一排彩色粉笔小花
      const fcols = [PK + '0.85)', YL + '0.85)', 'rgba(150,214,230,0.8)', 'rgba(180,230,160,0.8)'];
      for (let i = 0; i < 16; i++) {
        const fx = 254 + i * 30, fy = 344 + Math.sin(i * 0.8) * 8;
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 2 / 5;
          x.fillStyle = fcols[i % 4];
          x.beginPath(); x.arc(fx + Math.cos(a) * 7, fy + Math.sin(a) * 7, 5, 0, 7); x.fill();
        }
        x.fillStyle = '#f6e29a'; x.beginPath(); x.arc(fx, fy, 3.5, 0, 7); x.fill();
      }

      // 右侧 4 张奖状（红金框 + 奖状字 + 印章）
      const certPos = [[762, 92, 114, 84, -0.02], [896, 96, 108, 82, 0.025], [766, 214, 116, 86, 0.015], [900, 218, 108, 84, -0.03]];
      certPos.forEach(function (cp) {
        x.save(); x.translate(cp[0], cp[1]); x.rotate(cp[4]);
        x.fillStyle = 'rgba(0,0,0,0.32)'; x.fillRect(-cp[2] / 2 + 3, -cp[3] / 2 + 4, cp[2], cp[3]);
        x.fillStyle = '#f6e4bc'; x.fillRect(-cp[2] / 2, -cp[3] / 2, cp[2], cp[3]);
        x.strokeStyle = '#c94934'; x.lineWidth = 3; x.strokeRect(-cp[2] / 2 + 3, -cp[3] / 2 + 3, cp[2] - 6, cp[3] - 6);
        x.strokeStyle = '#d9a544'; x.lineWidth = 1.2; x.strokeRect(-cp[2] / 2 + 7, -cp[3] / 2 + 7, cp[2] - 14, cp[3] - 14);
        x.fillStyle = '#c43528'; x.font = 'bold 21px ' + FONT_CN; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText('奖  状', 0, -16);
        x.fillStyle = 'rgba(110,80,50,0.55)';
        x.fillRect(-cp[2] / 2 + 14, 2, cp[2] - 36, 3);
        x.fillRect(-cp[2] / 2 + 14, 10, cp[2] - 28, 3);
        x.strokeStyle = 'rgba(198,50,38,0.85)'; x.lineWidth = 1.8;
        x.beginPath(); x.arc(cp[2] / 2 - 22, cp[3] / 2 - 20, 10, 0, 7); x.stroke();
        x.fillStyle = '#c43528';
        starPath(x, -cp[2] / 2 + 16, -cp[3] / 2 + 16, 5, 0.42, -Math.PI / 2); x.fill();
        x.restore();
      });
      chalkText(x, SIG, 956, 38, 'bold 22px ' + FONT_CN, '#dfe8dc', 'center', 0.42);
      return finish();
    }

    /* ===== 25403（默认）：彩色粉笔画黑板报（粉框文字 + 动漫人物 + 绿团子 + 左侧竖排标题） ===== */
    if (SIG === '25403') {
      boardBase(x, W, H, '#1b3b2e', 0.4);
      // 左侧红色粉笔晕染底与竖排大标题 T1
      const rg = x.createRadialGradient(92, 190, 10, 92, 190, 150);
      rg.addColorStop(0, 'rgba(146,36,46,0.65)'); rg.addColorStop(1, 'rgba(146,36,46,0)');
      x.fillStyle = rg; x.beginPath(); x.arc(92, 190, 150, 0, 7); x.fill();
      x.save();
      x.font = 'bold 72px ' + FONT_CN; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 0; i < T1.length && i < 5; i++) {
        x.lineWidth = 7; x.strokeStyle = PK + '0.82)'; x.strokeText(T1[i], 88, 64 + i * 76);
        x.lineWidth = 2.5; x.strokeStyle = 'rgba(255,240,246,0.85)'; x.strokeText(T1[i], 88, 64 + i * 76);
        x.fillStyle = 'rgba(242,206,220,0.3)'; x.fillText(T1[i], 88, 64 + i * 76);
      }
      x.restore();
      chalkStar(168, 66, 20, YL + '0.9)'); chalkStar(40, 342, 14, YL + '0.85)', 0.3);
      chalkStroke(PK + '0.7)', 3, 0.8, function () { x.moveTo(146, 90); x.bezierCurveTo(186, 130, 132, 208, 176, 262); });
      dove(158, 326, 1.05, 'rgba(242,224,232,0.85)'); dove(204, 354, 0.8, PK + '0.85)');

      // 左上竖排粉笔小诗 / 文字列
      for (let col = 0; col < 6; col++) {
        const tx = 208 + col * 19;
        for (let row = 0; row < 8 - (col % 3); row++) {
          x.fillStyle = col % 2 ? 'rgba(232,236,222,0.55)' : 'rgba(240,190,208,0.5)';
          x.fillRect(tx, 36 + row * 15, 9, 10);
        }
      }

      // 中央上方黄色星球 / 光球与粉色彩带
      const pg = x.createRadialGradient(468, 74, 4, 468, 74, 44);
      pg.addColorStop(0, 'rgba(240,224,120,0.85)'); pg.addColorStop(0.6, 'rgba(168,204,96,0.7)'); pg.addColorStop(1, 'rgba(120,180,100,0)');
      x.fillStyle = pg; x.beginPath(); x.arc(468, 74, 44, 0, 7); x.fill();
      chalkStroke(PK + '0.85)', 5, 0.85, function () {
        x.moveTo(428, 96); x.bezierCurveTo(492, 40, 560, 116, 650, 62);
      });
      chalkStar(548, 52, 12, PK + '0.85)'); chalkStar(654, 108, 10, YL + '0.85)');

      // 中央粉色异形花边框（多层云朵轮廓）
      const bx0 = 316, by0 = 118, bw = 352, bh = 236;
      function cloudFrame(inset) {
        const l = bx0 + inset, t = by0 + inset, r = bx0 + bw - inset, b = by0 + bh - inset;
        x.beginPath();
        x.moveTo(l + 40, t);
        x.bezierCurveTo(l + 80, t - 22, l + 120, t + 6, l + 156, t - 10);
        x.bezierCurveTo(l + 200, t - 26, l + 230, t + 8, l + 268, t - 8);
        x.bezierCurveTo(r - 20, t - 16, r + 12, t + 16, r, t + 48);
        x.bezierCurveTo(r + 22, t + 92, r - 12, b - 70, r + 8, b - 38);
        x.bezierCurveTo(r + 8, b + 10, r - 30, b + 16, r - 52, b);
        x.bezierCurveTo(r - 100, b + 18, l + 140, b - 4, l + 96, b + 12);
        x.bezierCurveTo(l + 46, b + 22, l + 10, b + 2, l + 6, b - 26);
        x.bezierCurveTo(l - 18, b - 60, l + 8, t + 76, l, t + 44);
        x.bezierCurveTo(l - 6, t + 16, l + 14, t - 4, l + 40, t);
        x.closePath();
      }
      x.fillStyle = 'rgba(58,26,44,0.48)'; cloudFrame(0); x.fill();
      chalkStroke(PK + '0.92)', 7, 0.92, function () { cloudFrame(0); });
      chalkStroke('rgba(255,214,230,0.85)', 2.2, 0.85, function () { cloudFrame(9); });
      chalkText(x, '青 春 宣 言', bx0 + bw / 2, by0 + 46, 'bold 28px ' + FONT_CN, '#f7d4e2', 'center', 0.95);
      chalkStroke(PK + '0.65)', 2.5, 0.7, function () { x.moveTo(bx0 + 66, by0 + 60); x.lineTo(bx0 + bw - 66, by0 + 58); });
      POEM.forEach(function (s, i) {
        const txt = s.length > 19 ? s.slice(0, 19) : s;
        chalkText(x, txt, bx0 + bw / 2, by0 + 92 + i * 34, '17px ' + FONT_CN, '#f2eee2', 'center', 0.9);
      });
      chalkText(x, '愿我们心里的灯，永远不灭。', bx0 + bw / 2, by0 + 164, 'bold 19px ' + FONT_CN, PK + '0.95)', 'center', 0.95);
      chalkText(x, '—— ' + SIG + ' 宣传委员', bx0 + bw / 2, by0 + 198, '15px ' + FONT_CN, 'rgba(232,214,224,0.88)', 'center', 0.88);

      // 右上粉笔五线谱音符、螺旋线与星座点缀（粉笔画氛围）
      function musicNote(mx2, my2, s, col) {
        x.save(); x.fillStyle = col; x.strokeStyle = col; x.lineWidth = 3 * s;
        x.beginPath(); x.ellipse(mx2, my2, 8 * s, 5.5 * s, -0.35, 0, 7); x.fill();
        x.beginPath(); x.moveTo(mx2 + 7 * s, my2 - 2 * s); x.lineTo(mx2 + 7 * s, my2 - 32 * s);
        x.quadraticCurveTo(mx2 + 22 * s, my2 - 24 * s, mx2 + 18 * s, my2 - 10 * s); x.stroke();
        x.restore();
      }
      musicNote(706, 58, 0.95, PK + '0.85)');
      musicNote(936, 74, 1.05, 'rgba(150,218,232,0.8)');
      musicNote(972, 42, 0.8, YL + '0.85)');
      chalkStroke('rgba(140,210,220,0.6)', 2.2, 0.65, function () {
        x.moveTo(680, 28); x.bezierCurveTo(740, 8, 800, 46, 860, 22); x.bezierCurveTo(900, 8, 936, 18, 956, 10);
      });
      chalkStar(764, 42, 13, YL + '0.85)'); chalkStar(824, 70, 10, PK + '0.8)', 0.3); chalkStar(878, 44, 12, YL + '0.8)', -0.3);

      // 右侧动漫女孩粉笔插画（灰紫短发 + 贝雷帽 + 水手领）
      const gx = 788, gy = 182;
      // 后发底色块
      x.fillStyle = 'rgba(126,112,150,0.78)';
      x.beginPath();
      x.moveTo(gx - 56, gy - 24); x.bezierCurveTo(gx - 72, gy + 36, gx - 52, gy + 70, gx, gy + 72);
      x.bezierCurveTo(gx + 52, gy + 70, gx + 72, gy + 36, gx + 56, gy - 24); x.closePath(); x.fill();
      // 身体（水手服深色块 + 白领巾）
      x.fillStyle = 'rgba(54,46,68,0.88)';
      x.beginPath(); x.moveTo(gx - 38, gy + 64); x.lineTo(gx + 38, gy + 64); x.lineTo(gx + 58, gy + 132); x.lineTo(gx - 58, gy + 132); x.closePath(); x.fill();
      // 脸
      x.fillStyle = '#f4e8ec';
      x.beginPath(); x.ellipse(gx, gy + 10, 42, 42, 0, 0, 7); x.fill();
      // 刘海（短尖发梢在眼睛上方，不遮眼）
      x.fillStyle = 'rgba(118,104,144,0.95)';
      x.beginPath();
      x.moveTo(gx - 46, gy - 2);
      x.quadraticCurveTo(gx - 40, gy - 40, gx, gy - 38);
      x.quadraticCurveTo(gx + 40, gy - 40, gx + 46, gy - 2);
      x.lineTo(gx + 34, gy + 2); x.lineTo(gx + 22, gy - 12); x.lineTo(gx + 10, gy + 4);
      x.lineTo(gx - 2, gy - 12); x.lineTo(gx - 14, gy + 4); x.lineTo(gx - 26, gy - 12); x.lineTo(gx - 36, gy + 2);
      x.closePath(); x.fill();
      // 两侧垂发
      for (const sd of [-1, 1]) {
        x.beginPath();
        x.moveTo(gx + sd * 46, gy - 8);
        x.bezierCurveTo(gx + sd * 54, gy + 20, gx + sd * 50, gy + 48, gx + sd * 46, gy + 62);
        x.lineTo(gx + sd * 36, gy + 54); x.quadraticCurveTo(gx + sd * 40, gy + 20, gx + sd * 36, gy + 4);
        x.closePath(); x.fill();
      }
      // 贝雷帽（粉色粉笔滚边）
      x.fillStyle = 'rgba(76,64,96,0.94)';
      x.beginPath(); x.ellipse(gx - 2, gy - 38, 58, 24, -0.14, 0, 7); x.fill();
      chalkStroke(PK + '0.78)', 2.5, 0.8, function () { x.ellipse(gx - 2, gy - 34, 52, 19, -0.14, 0.1, 3.05); });
      // 大眼睛（最后画在皮肤层上，保证双眼清晰）
      for (const ex of [gx - 17, gx + 17]) {
        x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(ex, gy + 18, 10, 12, 0, 0, 7); x.fill();
        x.fillStyle = '#4a3464'; x.beginPath(); x.ellipse(ex, gy + 19, 8, 10.5, 0, 0, 7); x.fill();
        x.fillStyle = '#b98ae0'; x.beginPath(); x.ellipse(ex, gy + 23, 5.5, 4.5, 0, 0, 7); x.fill();
        x.fillStyle = '#ffffff'; x.beginPath(); x.arc(ex - 2.8, gy + 15, 3.2, 0, 7); x.fill();
        chalkStroke('rgba(58,38,80,0.9)', 2.2, 0.9, function () { x.moveTo(ex - 11, gy + 11); x.quadraticCurveTo(ex, gy + 3, ex + 11, gy + 10); });
      }
      x.fillStyle = 'rgba(242,130,166,0.5)';
      x.beginPath(); x.ellipse(gx - 27, gy + 30, 8, 4, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(gx + 27, gy + 30, 8, 4, 0, 0, 7); x.fill();
      x.strokeStyle = '#b85c80'; x.lineWidth = 2; x.lineCap = 'round';
      x.beginPath(); x.arc(gx, gy + 31, 4, 0.2, Math.PI - 0.2); x.stroke();
      // 白领巾与粉色蝴蝶结
      x.fillStyle = '#f4f0f2';
      x.beginPath(); x.moveTo(gx - 34, gy + 62); x.lineTo(gx, gy + 92); x.lineTo(gx + 34, gy + 62); x.lineTo(gx + 22, gy + 60); x.lineTo(gx, gy + 80); x.lineTo(gx - 22, gy + 60); x.closePath(); x.fill();
      bow(x, gx, gy + 88, 0.22, '#e886a8', 'rgba(90,30,50,0.6)');
      // 发饰小花
      x.fillStyle = PK + '0.9)';
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 2 / 5;
        x.beginPath(); x.arc(gx + 34 + Math.cos(a) * 6, gy - 20 + Math.sin(a) * 6, 4.2, 0, 7); x.fill();
      }
      x.fillStyle = '#f8e08a'; x.beginPath(); x.arc(gx + 34, gy - 20, 3, 0, 7); x.fill();

      // 黄绿圆团子吉祥物（右下，照片同款）
      const mx = 938, my = 276;
      x.fillStyle = 'rgba(176,210,88,0.92)';
      x.beginPath(); x.arc(mx, my, 42, 0, 7); x.fill();
      chalkStroke('rgba(76,118,44,0.9)', 3.4, 0.9, function () { x.arc(mx, my, 42, 0, 6.28); });
      x.fillStyle = 'rgba(126,176,70,0.92)';
      x.beginPath(); x.moveTo(mx - 6, my - 40); x.quadraticCurveTo(mx + 8, my - 66, mx + 22, my - 50); x.quadraticCurveTo(mx + 8, my - 42, mx - 6, my - 40); x.fill();
      for (const ex of [mx - 16, mx + 15]) {
        x.fillStyle = '#f8f096'; x.beginPath(); x.ellipse(ex, my - 6, 11, 14, 0, 0, 7); x.fill();
        x.fillStyle = '#2c3c1c'; x.beginPath(); x.arc(ex + 1, my - 4, 5.5, 0, 7); x.fill();
        x.fillStyle = '#ffffff'; x.beginPath(); x.arc(ex - 1, my - 8, 2.4, 0, 7); x.fill();
      }
      chalkStroke('rgba(46,68,26,0.95)', 3, 0.95, function () { x.arc(mx - 1, my + 10, 15, 0.2, Math.PI - 0.2); });
      // 团子周围粉笔小星星与爱心线稿
      chalkStar(884, 232, 11, PK + '0.85)'); chalkStar(988, 214, 12, YL + '0.85)', 0.2);
      chalkStroke(PK + '0.8)', 2.4, 0.85, function () {
        x.moveTo(716, 318); x.bezierCurveTo(704, 306, 698, 322, 716, 332); x.bezierCurveTo(734, 322, 728, 306, 716, 318);
      });
      chalkText(x, T2, 912, 370, 'bold 26px ' + FONT_CN, YL + '0.9)', 'center', 0.88);
      chalkStar(704, 368, 12, YL + '0.85)'); chalkStar(734, 382, 8, PK + '0.85)', 0.4);
      // 底边粉笔花边小圆点
      for (let i = 0; i < 14; i++) {
        x.fillStyle = i % 2 ? PK + '0.6)' : YL + '0.6)';
        x.beginPath(); x.arc(286 + i * 30, 382 + (i % 2) * 4, 3, 0, 7); x.fill();
      }
      return finish();
    }

    /* ===== 其它班（如 24401 / 24402 或自定义标题）：通用彩色粉笔板报 ===== */
    boardBase(x, W, H, '#1c3d2f', 0.5);
    const hueAcc = SIG === '24401' ? PK : 'rgba(244,206,112,';
    x.fillStyle = 'rgba(158,38,36,0.78)';
    x.beginPath(); x.moveTo(0, 18); x.bezierCurveTo(70, 4, 130, 40, 176, 20); x.lineTo(160, 170); x.bezierCurveTo(110, 190, 60, 164, 0, 184); x.closePath(); x.fill();
    chalkStar(64, 64, 24, YL + '0.9)'); chalkStar(118, 104, 12, YL + '0.85)');
    chalkText(x, T1, 520, 128, 'bold 78px ' + FONT_CN, '#f4efe2', 'center', 0.92);
    chalkText(x, T2, 520, 218, 'bold 62px ' + FONT_CN, hueAcc + '0.95)', 'center', 0.94);
    chalkStroke(PK + '0.8)', 4, 0.85, function () {
      x.moveTo(250, 248); x.bezierCurveTo(400, 270, 620, 236, 786, 258);
    });
    chalkText(x, POEM[0] || '', 512, 302, '20px ' + FONT_CN, 'rgba(236,238,224,0.86)', 'center', 0.88);
    chalkText(x, '—— ' + SIG + ' 宣传委员', 512, 346, '16px ' + FONT_CN, PK + '0.88)', 'center', 0.88);
    dove(170, 300, 1.2, 'rgba(240,236,228,0.88)'); dove(132, 338, 0.85, PK + '0.8)');
    dove(804, 298, 1.15, 'rgba(240,236,228,0.88)');
    chalkStar(248, 78, 20, PK + '0.85)'); chalkStar(792, 76, 22, YL + '0.88)');
    chalkStar(214, 238, 12, YL + '0.8)'); chalkStar(824, 232, 13, PK + '0.8)');
    for (let i = 0; i < 12; i++) chalkStar(260 + i * 46, 374 + (i % 2) * 6, 6, i % 2 ? PK + '0.7)' : YL + '0.7)', i);
    return finish();
  }

  /* ---------------- 蓝色课桌面 ---------------- */
  function blueDesk() {
    const S = 512, c = cv(S, S), x = cx(c);
    x.fillStyle = '#4a7fbd'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 120; i++) {
      x.fillStyle = 'rgba(255,255,255,' + (0.01 + Math.random() * 0.05) + ')';
      x.fillRect(0, Math.random() * S, S, 1 + Math.random() * 2);
    }
    for (let i = 0; i < 26; i++) blotch(x, Math.random() * S, Math.random() * S, 8 + Math.random() * 40, '30,60,110', 0.16);
    x.strokeStyle = 'rgba(28,50,92,0.30)'; x.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      x.beginPath(); const px = Math.random() * S, py = Math.random() * S;
      x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 70, py + (Math.random() - 0.5) * 40); x.stroke();
    }
    noise(x, S, S, 9);
    return mk(c);
  }

  /* ---------------- 铁皮储物柜 ---------------- */
  function lockerBank() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#9aa0a3'; x.fillRect(0, 0, S, S);
    const n = 4, w = S / n;
    for (let i = 0; i < n; i++) {
      const px = i * w;
      x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(px + 3, 0, w - 6, S);
      x.fillStyle = 'rgba(60,66,70,0.55)'; x.fillRect(px + w - 3, 0, 3, S);
      x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(px + 6, S * 0.10, w - 16, 2);
      x.fillStyle = '#767c80'; x.fillRect(px + w / 2 - 4, S * 0.46, 8, 16);
      x.fillStyle = '#4b5155'; x.fillRect(px + w / 2 - 2, S * 0.485, 4, 8);
      x.fillStyle = 'rgba(226,226,220,0.55)'; x.fillRect(px + w / 2 - 9, S * 0.30, 18, 7);
    }
    for (let i = 0; i < 24; i++) blotch(x, Math.random() * S, Math.random() * S, 10 + Math.random() * 40, '60,64,66', 0.12);
    noise(x, S, S, 9);
    return mk(c);
  }

  /* ---------------- 大屏（黑镜面） ---------------- */
  function screenGlass() {
    const W = 1024, H = 576, c = cv(W, H), x = cx(c);
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0a0f14'); g.addColorStop(0.45, '#11181f'); g.addColorStop(1, '#070a0e');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(120,150,180,0.06)';
    x.beginPath(); x.moveTo(0, H); x.lineTo(W * 0.55, 0); x.lineTo(W * 0.78, 0); x.lineTo(W * 0.2, H); x.fill();
    x.strokeStyle = 'rgba(120,130,140,0.18)'; x.lineWidth = 6; x.strokeRect(3, 3, W - 6, H - 6);
    return mk(c);
  }

  /* ---------------- 教室地面：棕色木纹砖 + 灰色砖缝 ---------------- */
  function classFloor() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#8a6a48'; x.fillRect(0, 0, S, S);
    const t = mk(c);
    c.__tex = t;
    photoInto(c, 'tex/brown_floor_tiles.jpg');
    return t;
  }

  /* ---------------- 每层走廊：米色自流平 ---------------- */
  function beigeFloor() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#ded6ba'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 110; i++) blotch(x, Math.random() * S, Math.random() * S, 20 + Math.random() * 130, '196,188,164', 0.10);
    for (let i = 0; i < 40; i++) blotch(x, Math.random() * S, Math.random() * S, 10 + Math.random() * 46, '130,120,96', 0.06);
    x.strokeStyle = 'rgba(120,112,92,0.12)'; x.lineWidth = 0.8;
    for (let i = 0; i < 16; i++) {
      const px = Math.random() * S, py = Math.random() * S;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 170, py + (Math.random() - 0.5) * 170); x.stroke();
    }
    noise(x, S, S, 5);
    return mk(c);
  }

  function stairStep() {
    const S = 512, c = cv(S, S), x = cx(c);
    x.fillStyle = '#cdb894'; x.fillRect(0, 0, S, S);

    function nose(g, W, H) {
      g.fillStyle = '#151515'; g.fillRect(0, H - 46, W, 46);
      g.fillStyle = 'rgba(198,202,204,0.85)';
      g.fillRect(0, H - 36, W, 4);
      g.fillRect(0, H - 24, W, 4);
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, H - 48, W, 2);
    }
    nose(x, S, S);

    const t = mk(c);
    c.__tex = t;
    photoInto(c, 'tex/brown_planks_05.jpg', function (g, W, H) { nose(g, W, H); });
    return t;
  }

  /* ---------------- 金属 ---------------- */
  function metal() {
    const S = 512, c = cv(S, S), x = cx(c);
    x.fillStyle = '#4e585f'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 30; i++) {
      x.fillStyle = 'rgba(255,255,255,' + (0.01 + Math.random() * 0.04) + ')';
      x.fillRect(0, Math.random() * S, S, 1 + Math.random() * 4);
    }
    for (let i = 0; i < 20; i++) {
      x.strokeStyle = 'rgba(198,202,206,' + (0.05 + Math.random() * 0.10) + ')'; x.lineWidth = 0.7;
      const px = Math.random() * S, py = Math.random() * S;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - 0.5) * 80, py + (Math.random() - 0.5) * 24); x.stroke();
    }
    for (let i = 0; i < 10; i++) blotch(x, Math.random() * S, S - Math.random() * 80, 10 + Math.random() * 34, '92,52,26', 0.24);
    noise(x, S, S, 10);
    return mk(c);
  }

  /* ---------------- 水泥地 ---------------- */
  function concreteFloor() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#8e8b82'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) blotch(x, Math.random() * S, Math.random() * S, 20 + Math.random() * 110, '96,94,86', 0.26);
    for (let i = 0; i < 30; i++) blotch(x, Math.random() * S, Math.random() * S, 12 + Math.random() * 44, '180,178,168', 0.14);
    x.strokeStyle = 'rgba(70,68,62,0.35)'; x.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      x.beginPath(); x.moveTo(i * S / 4, 0); x.lineTo(i * S / 4, S); x.stroke();
      x.beginPath(); x.moveTo(0, i * S / 4); x.lineTo(S, i * S / 4); x.stroke();
    }
    noise(x, S, S, 12);
    return mk(c);
  }


  /* ---------------- 机房地面：灰白地砖 ---------------- */
  function labFloor() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#6f6f6a'; x.fillRect(0, 0, S, S);
    const n = 4, t = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 224 + Math.random() * 16;
      x.fillStyle = 'rgb(' + (v | 0) + ',' + ((v - 2) | 0) + ',' + ((v - 8) | 0) + ')';
      x.fillRect(i * t + 3, j * t + 3, t - 6, t - 6);
      for (let k = 0; k < 10; k++) blotch(x, i * t + Math.random() * t, j * t + Math.random() * t, 8 + Math.random() * 30, '120,120,112', 0.08);
    }
    noise(x, S, S, 6);
    return mk(c);
  }

  /* ---------------- 食堂黑色格栅吊顶 ---------------- */
  function canteenCeil() {
    const S = 512, c = cv(S, S), x = cx(c);
    x.fillStyle = '#141416'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) {
      x.fillStyle = 'rgba(70,70,76,0.5)'; x.fillRect(i * 16, 0, 6, S);
      x.fillStyle = 'rgba(50,50,54,0.4)'; x.fillRect(0, i * 16, S, 5);
    }
    noise(x, S, S, 8);
    return mk(c);
  }

  /* ---------------- 门牌 ---------------- */
  function plate(text, sub) {
    const W = 256, H = 128, c = cv(W, H), x = cx(c);
    x.fillStyle = '#20304a'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(220,220,210,0.55)'; x.lineWidth = 4; x.strokeRect(8, 8, W - 16, H - 16);
    x.fillStyle = '#e6e2d2'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 54px "Microsoft YaHei", sans-serif';
    x.fillText(text, W / 2, sub ? 50 : H / 2);
    if (sub) { x.font = '19px "Microsoft YaHei", sans-serif'; x.fillStyle = 'rgba(220,216,200,0.75)'; x.fillText(sub, W / 2, 96); }
    noise(x, W, H, 8);
    return mk(c);
  }

  /* ---------------- 纸张 / 笔记本 ---------------- */
  function paper() {
    const W = 512, H = 720, c = cv(W, H), x = cx(c);
    x.fillStyle = '#cfc9b4'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) blotch(x, Math.random() * W, Math.random() * H, 12 + Math.random() * 50, '150,138,110', 0.25);
    x.strokeStyle = 'rgba(120,112,92,0.22)'; x.lineWidth = 1;
    for (let y = 40; y < H; y += 28) { x.beginPath(); x.moveTo(14, y); x.lineTo(W - 14, y); x.stroke(); }

    // 只有这一行字，越往下写得越用力
    x.save();
    x.translate(0, 0);
    x.rotate(-0.012);
    x.fillStyle = 'rgba(28,26,22,0.86)';
    x.font = '27px KaiTi, STKaiti, "Microsoft YaHei", serif';
    x.fillText('不要相信任何人，', 26, 150);
    x.fillStyle = 'rgba(24,22,20,0.92)';
    x.font = 'bold 30px KaiTi, STKaiti, "Microsoft YaHei", serif';
    x.fillText('包括你自己。', 40, 208);
    x.restore();

    // 最后那个句号被描了两遍
    x.strokeStyle = 'rgba(30,26,22,0.35)'; x.lineWidth = 2.4;
    x.beginPath(); x.arc(214, 200, 5, 0, 7); x.stroke();

    noise(x, W, H, 12);
    return mk(c);
  }

  /* ---------------- 点名册 ---------------- */
  function roster() {
    const W = 512, H = 812, c = cv(W, H), x = cx(c);
    x.fillStyle = '#ddd7c2'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) blotch(x, Math.random() * W, Math.random() * H, 20 + Math.random() * 70, '150,138,110', 0.22);
    x.fillStyle = '#8e2f22'; x.fillRect(0, 0, W, 46);
    x.fillStyle = '#f2eee0'; x.font = 'bold 21px "Microsoft YaHei", sans-serif';
    x.fillText('25403  晚自习点名册', 20, 31);
    x.fillStyle = 'rgba(40,36,30,0.8)'; x.font = '15px "Microsoft YaHei", sans-serif';
    x.fillText('学号', 24, 68); x.fillText('姓名', 96, 68); x.fillText('签到', 300, 68); x.fillText('备注', 372, 68);

    // 真实名单：01-03、05-12 已确认；04 是主控（被水泡糊）；13 休学；14 之后待补
    const names = ['陈茗', '陈浩', '范嘉程', '——', '顾嘉懿',
      '顾陈嘉', '贾创', '金灏彤', '蒋伟浩', '李琦',
      '卢缪博', '林嘉濠', '——', '——', '——',
      '——', '——', '——', '——', '——', '——', '——'];

    for (let i = 0; i < 22; i++) {
      const y = 98 + i * 28;
      x.strokeStyle = 'rgba(110,102,84,0.30)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(16, y + 13); x.lineTo(W - 16, y + 13); x.stroke();
      x.fillStyle = 'rgba(34,30,26,0.82)'; x.font = '16px "Microsoft YaHei", sans-serif';
      x.fillText(String(i + 1).padStart(2, '0'), 26, y);

      if (i === 3) {
        x.save(); x.globalAlpha = 0.85;
        x.fillStyle = '#b9b099'; x.fillRect(92, y - 13, 108, 24);
        x.restore();
      } else {
        x.fillText(names[i], 96, y);
      }

      if (i === 12) {
        // 13 号：休学，名字没划掉
        x.fillStyle = 'rgba(150,36,26,0.88)'; x.font = 'bold 15px "Microsoft YaHei", sans-serif';
        x.fillText('休学', 374, y);
        x.strokeStyle = 'rgba(150,36,26,0.35)'; x.lineWidth = 1.4;
        x.beginPath(); x.moveTo(370, y + 6); x.lineTo(414, y + 6); x.stroke();
      } else {
        x.fillStyle = 'rgba(34,30,26,0.7)'; x.font = '16px "Microsoft YaHei", sans-serif';
        x.fillText('✓', 312, y);
      }
    }

    // 第 23 行：留级的学长，没有学号
    const sy = 98 + 22 * 28 + 10;
    x.strokeStyle = 'rgba(110,102,84,0.30)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(16, sy + 13); x.lineTo(W - 16, sy + 13); x.stroke();
    x.fillStyle = 'rgba(34,30,26,0.6)'; x.font = '16px "Microsoft YaHei", sans-serif';
    x.fillText('—', 30, sy);
    x.fillStyle = 'rgba(34,30,26,0.86)'; x.font = '19px KaiTi, STKaiti, "Microsoft YaHei", serif';
    x.fillText('学长', 96, sy);
    x.fillStyle = 'rgba(96,86,70,0.75)'; x.font = '14px KaiTi, STKaiti, serif';
    x.fillText('留级 · 三年级', 372, sy);
    x.fillStyle = 'rgba(34,30,26,0.55)'; x.font = '16px "Microsoft YaHei", sans-serif';
    x.fillText('✓', 312, sy);

    x.fillStyle = 'rgba(120,30,22,0.7)'; x.font = '15px KaiTi, STKaiti, serif';
    x.fillText('应到 23 人   实到 22 人', 26, sy + 44);
    noise(x, W, H, 10);
    return mk(c);
  }

  /* ---------------- 空位：休学标签 ---------------- */
  function vacTag() {
    const W = 160, H = 112, c = cv(W, H), x = cx(c);
    x.fillStyle = '#e6e2d4'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(150,36,26,0.75)'; x.lineWidth = 3; x.strokeRect(5, 5, W - 10, H - 10);
    x.fillStyle = 'rgba(150,36,26,0.88)';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 34px KaiTi, STKaiti, "Microsoft YaHei", serif';
    x.fillText('休学', W / 2, 46);
    x.fillStyle = 'rgba(90,82,66,0.7)'; x.font = '16px "Microsoft YaHei", sans-serif';
    x.fillText('13', W / 2, 84);
    noise(x, W, H, 10);
    return mk(c);
  }

  /* ---------------- 学号贴纸 ---------------- */
  function deskTag() {
    const W = 128, H = 96, c = cv(W, H), x = cx(c);
    x.fillStyle = '#dfe3e6'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(60,54,44,0.35)'; x.lineWidth = 2; x.strokeRect(3, 3, W - 6, H - 6);
    x.fillStyle = 'rgba(38,50,66,0.82)'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 46px "Microsoft YaHei", sans-serif';
    x.fillText('04', W / 2, 44);
    x.font = '14px "Microsoft YaHei", sans-serif';
    x.fillText('25403', W / 2, 76);
    noise(x, W, H, 12);
    return mk(c);
  }

  /* ---------------- 海报 ---------------- */
  function poster(kind) {
    const W = 256, H = 360, c = cv(W, H), x = cx(c);
    if (kind === 'eye') {
      x.fillStyle = '#f2f0e6'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#2c2c2c'; x.font = 'bold 20px "Microsoft YaHei", sans-serif';
      x.fillText('视 力 表', 84, 30);
      const rows = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3];
      rows.forEach((dir, i) => {
        const sz = 44 - i * 3;
        x.font = 'bold ' + sz + 'px Arial, sans-serif';
        x.fillStyle = '#222';
        x.save(); x.translate(W / 2 + 70, 58 + i * 24);
        x.rotate(dir * Math.PI / 2);
        x.fillText('E', -sz * 0.32, sz * 0.34);
        x.restore();
      });
    } else {
      x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#b32017'; x.fillRect(0, 0, W, 54);
      x.fillStyle = '#fff'; x.font = 'bold 17px "Microsoft YaHei", sans-serif';
      x.fillText('社会主义核心价值观', 18, 34);
      x.fillStyle = 'rgba(150,30,24,0.85)';
      x.font = '15px KaiTi, STKaiti, serif';
      ['富强  民主  文明  和谐', '自由  平等  公正  法治', '爱国  敬业  诚信  友善'].forEach((s, i) => x.fillText(s, 22, 96 + i * 34));
      x.fillStyle = 'rgba(120,40,30,0.20)';
      x.fillRect(22, 214, W - 44, 90);
      x.fillStyle = 'rgba(90,80,64,0.6)'; x.font = '13px KaiTi, serif';
      x.fillText('长宁区文明校园 · 行为规范示范校', 20, 330);
    }
    noise(x, W, H, 8);
    return mk(c);
  }


  /* ---------------- 316 墙上的红底标语（请党放心 强国有我） ---------------- */
  function posterSkill() {
    const W = 420, H = 620, c = cv(W, H), x = cx(c);
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#b81f1a'); g.addColorStop(0.55, '#9d1714'); g.addColorStop(1, '#7d100f');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // 金色内框
    x.strokeStyle = 'rgba(240,205,120,0.85)'; x.lineWidth = 4;
    x.strokeRect(18, 18, W - 36, H - 36);
    x.strokeStyle = 'rgba(240,205,120,0.35)'; x.lineWidth = 1.5;
    x.strokeRect(28, 28, W - 56, H - 56);
    // 顶部金色徽记（简化的光芒 + 五角星）
    x.save(); x.translate(W / 2, 118);
    x.fillStyle = 'rgba(246,214,132,0.92)';
    for (let i = 0; i < 16; i++) {
      x.save(); x.rotate(i * Math.PI / 8);
      x.beginPath(); x.moveTo(-7, -46); x.lineTo(0, -66); x.lineTo(7, -46); x.closePath(); x.fill();
      x.restore();
    }
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 25 : 52;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.closePath(); x.fill();
    x.restore();
    // 主标语
    x.fillStyle = '#fdf6e6'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 92px "Microsoft YaHei", "Heiti SC", sans-serif';
    x.fillText('请党放心', W / 2, 300);
    x.fillText('强国有我', W / 2, 412);
    x.font = 'bold 22px "Microsoft YaHei", sans-serif';
    x.fillStyle = 'rgba(250,232,190,0.85)';
    x.fillText('青 春 向 党 · 技 能 报 国', W / 2, 500);
    x.fillStyle = 'rgba(250,232,190,0.55)'; x.font = '16px "Microsoft YaHei", sans-serif';
    x.fillText('上海市现代职业技术学校 · 网络技术训练队', W / 2, 548);
    noise(x, W, H, 7);
    return mk(c);
  }

  /* ---------------- 电脑桌面（粉绿花丛 × 玫红蕾丝双拼可爱壁纸 + 双窗口） ---------------- */
  function desktop(kind) {
    const W = 768, H = 480, c = cv(W, H), x = cx(c);
    const isWin = kind === 'win';

    // —— 左半：浅绿奶油花丛渐变 ——
    const lg = x.createLinearGradient(0, 0, 384, H);
    lg.addColorStop(0, '#eef6e2'); lg.addColorStop(0.45, '#cfe8cc'); lg.addColorStop(0.82, '#b8dcc2'); lg.addColorStop(1, '#f6dce8');
    x.fillStyle = lg; x.fillRect(0, 0, 390, H);
    x.fillStyle = 'rgba(255,250,235,0.28)';
    x.beginPath(); x.arc(230, 90, 120, 0, 7); x.fill();

    function leafL(px, py, s, rot, col) {
      x.save(); x.translate(px, py); x.rotate(rot); x.scale(s, s);
      x.fillStyle = col;
      x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-14, -10, -12, -26, 0, -32); x.bezierCurveTo(12, -26, 14, -10, 0, 0); x.fill();
      x.strokeStyle = 'rgba(60,110,70,0.35)'; x.lineWidth = 1.1;
      x.beginPath(); x.moveTo(0, -2); x.lineTo(0, -26); x.stroke();
      x.restore();
    }
    function bloom(px, py, r, c1, c2) {
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        x.fillStyle = c1;
        x.beginPath(); x.ellipse(px + Math.cos(a) * r * 0.56, py + Math.sin(a) * r * 0.56, r * 0.5, r * 0.28, a, 0, 7); x.fill();
      }
      x.fillStyle = c2; x.beginPath(); x.arc(px, py, r * 0.34, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.arc(px - r * 0.1, py - r * 0.1, r * 0.12, 0, 7); x.fill();
    }
    // 手绘藤蔓与枝叶
    for (let v = 0; v < 8; v++) {
      const vx = 30 + v * 50, vh = 140 + (v * 53 % 220);
      x.strokeStyle = 'rgba(96,152,102,0.55)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(vx, H); x.bezierCurveTo(vx - 24, H - vh * 0.4, vx + 28, H - vh * 0.7, vx + (v % 2 ? 16 : -14), H - vh); x.stroke();
      for (let t = 0.12; t < 0.96; t += 0.16) {
        const ly = H - vh * t, lx = vx + Math.sin(t * 9 + v) * 10;
        leafL(lx - 4, ly, 0.9, -0.85, v % 2 ? '#8ec494' : '#a9d6a4');
        leafL(lx + 4, ly - 12, 0.85, 0.85, v % 2 ? '#b8dfb2' : '#7eb488');
      }
      if (v % 2 === 0) bloom(vx + (v % 4 ? 12 : -10), H - vh, 15, '#f7b9cd', '#f5d76e');
      else bloom(vx, H - vh, 13, '#ffffff', '#f0b45a');
    }
    // 花盆与窗台植物
    for (let p = 0; p < 4; p++) {
      const px = 26 + p * 90, py = H - 34;
      for (let l = 0; l < 6; l++) leafL(px + 20, py - 22, 1.35, -1.1 + l * 0.45, l % 2 ? '#78b182' : '#98cc9d');
      x.fillStyle = '#d9a07c'; x.fillRect(px, py - 28, 40, 28);
      x.fillStyle = '#e8b892'; x.fillRect(px - 3, py - 32, 46, 7);
      bloom(px + 12, py - 40, 11, '#f6a8be', '#f4cf5c');
      bloom(px + 28, py - 46, 10, '#fff7fa', '#f0b44c');
    }
    for (let i = 0; i < 16; i++) blotch(x, Math.random() * 380, Math.random() * H, 12 + Math.random() * 28, '255,255,240', 0.22);
    for (let i = 0; i < 18; i++) sparkle(x, 12 + Math.random() * 360, 16 + Math.random() * (H - 60), 3 + Math.random() * 6, 'rgba(255,255,255,0.85)');

    // —— 右半：玫红粉色蕾丝波点拼贴 ——
    const rg = x.createLinearGradient(384, 0, W, H);
    rg.addColorStop(0, '#8b2746'); rg.addColorStop(0.48, '#a53559'); rg.addColorStop(1, '#691a35');
    x.fillStyle = rg; x.fillRect(384, 0, W - 384, H);
    // 深色扇形拼贴块
    x.fillStyle = 'rgba(82,16,38,0.55)';
    for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(432 + k * 80, 148, 44, 0, Math.PI); x.fill(); }
    // 波点
    for (let yy = 18; yy < H - 30; yy += 22) {
      for (let xx = 396 + (yy % 44 ? 11 : 0); xx < W - 6; xx += 22) {
        x.fillStyle = 'rgba(255,205,222,0.12)'; x.beginPath(); x.arc(xx, yy, 2.6, 0, 7); x.fill();
      }
    }
    // 上下蕾丝花边
    function laceBand(y0, flip) {
      x.save(); x.translate(0, y0); x.scale(1, flip);
      x.fillStyle = 'rgba(248,196,214,0.34)'; x.fillRect(384, 0, W - 384, 14);
      for (let lx = 384; lx < W + 16; lx += 18) {
        x.beginPath(); x.arc(lx + 9, 14, 10, 0, Math.PI); x.fill();
        x.strokeStyle = 'rgba(255,228,238,0.55)'; x.lineWidth = 1.2;
        x.beginPath(); x.arc(lx + 9, 14, 6, 0, Math.PI); x.stroke();
      }
      x.restore();
    }
    laceBand(0, 1); laceBand(H - 24, -1);
    // 蕾丝圆垫（doily）
    for (const d of [[688, 176, 58], [452, 366, 52]]) {
      x.strokeStyle = 'rgba(250,210,224,0.45)';
      x.setLineDash([3, 4]); x.lineWidth = 2;
      for (const rr2 of [d[2], d[2] * 0.8, d[2] * 0.55]) { x.beginPath(); x.arc(d[0], d[1], rr2, 0, 7); x.stroke(); }
      x.setLineDash([]);
    }
    // 虚线拼贴色块 + 文字贴纸
    x.save();
    x.fillStyle = 'rgba(240,150,180,0.22)';
    rr(x, 646, 228, 92, 110, 8); x.fill();
    x.strokeStyle = 'rgba(255,224,236,0.65)'; x.setLineDash([5, 4]); x.lineWidth = 1.6;
    rr(x, 650, 232, 84, 102, 6); x.stroke(); x.setLineDash([]);
    x.translate(690, 286); x.rotate(-0.14);
    x.fillStyle = 'rgba(255,236,244,0.86)'; x.font = 'bold 22px ' + FONT_CN; x.textAlign = 'center';
    x.fillText('すき', 0, 0); x.font = 'bold 13px ' + FONT_CN; x.fillText('CUTE!', 0, 22);
    x.restore();
    // 蝴蝶结、口红、星星色块
    bow(x, 708, 66, 0.72, '#f08fb0', 'rgba(110,20,50,0.6)');
    bow(x, 430, 292, 0.5, '#f7b4ca', 'rgba(110,20,50,0.5)');
    x.save(); x.translate(676, 128); x.rotate(0.48);
    x.fillStyle = '#2b1d28'; rr(x, -13, 0, 26, 44, 4); x.fill();
    x.fillStyle = '#e8b86a'; x.fillRect(-12, -8, 24, 10);
    x.fillStyle = '#f2789f'; x.beginPath(); x.moveTo(-10, -8); x.lineTo(-10, -30); x.quadraticCurveTo(0, -40, 10, -28); x.lineTo(10, -8); x.closePath(); x.fill();
    x.restore();
    x.fillStyle = 'rgba(255,206,224,0.7)';
    starPath(x, 628, 74, 14, 0.45, -Math.PI / 2); x.fill();
    starPath(x, 752, 214, 10, 0.45, -0.4); x.fill();

    // —— 桌面图标（左侧一列） ——
    const icons = [['此电脑', '#8ec7e8'], ['回收站', '#d8e4e6'], ['速写本', '#f4c6d4'], ['画板', '#f5d97a'], ['音乐', '#c5a8e8']];
    icons.forEach(function (it, i) {
      const iy = 22 + i * 56;
      x.fillStyle = it[1]; rr(x, 18, iy, 24, 24, 6); x.fill();
      x.strokeStyle = 'rgba(80,60,70,0.4)'; x.lineWidth = 1.4;
      if (i === 0) { x.strokeRect(22, iy + 5, 16, 11); x.beginPath(); x.moveTo(26, iy + 20); x.lineTo(34, iy + 20); x.stroke(); }
      else if (i === 1) { x.beginPath(); x.moveTo(24, iy + 8); x.lineTo(36, iy + 8); x.moveTo(26, iy + 8); x.lineTo(27, iy + 20); x.lineTo(33, iy + 20); x.lineTo(34, iy + 8); x.stroke(); }
      else if (i === 3) { x.fillStyle = '#c96a8a'; x.beginPath(); x.arc(30, iy + 12, 6, 0, 7); x.fill(); }
      else { x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(24, iy + 6, 12, 2); x.fillRect(24, iy + 11, 12, 2); x.fillRect(24, iy + 16, 8, 2); }
      x.font = '11px ' + FONT_CN; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = 'rgba(60,40,52,0.45)'; x.fillText(it[0], 30.5, iy + 36.5);
      x.fillStyle = '#ffffff'; x.fillText(it[0], 30, iy + 36);
    });

    // —— 窗口 1：粉紫聊天 / 社区窗口（带头像列表） ——
    const wx = isWin ? 92 : 78, wy = isWin ? 44 : 68, ww = 430, wh = 350;
    x.save();
    x.shadowColor = 'rgba(60,20,50,0.36)'; x.shadowBlur = 26; x.shadowOffsetX = 4; x.shadowOffsetY = 10;
    rr(x, wx, wy, ww, wh, 12); x.fillStyle = '#fbf5fa'; x.fill();
    x.restore();
    x.save(); rr(x, wx, wy, ww, wh, 12); x.clip();
    // 顶栏
    const tg = x.createLinearGradient(wx, wy, wx + ww, wy);
    tg.addColorStop(0, '#d9a7e6'); tg.addColorStop(0.5, '#d48fd0'); tg.addColorStop(1, '#c87ab8');
    x.fillStyle = tg; x.fillRect(wx, wy, ww, 34);
    x.fillStyle = '#ffffff'; x.font = 'bold 13px ' + FONT_CN; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('★  秘密花园 · 社区', wx + 16, wy + 17);
    for (let b = 0; b < 3; b++) {
      x.fillStyle = ['rgba(255,255,255,0.75)', 'rgba(255,230,245,0.8)', '#ff7d9c'][b];
      x.beginPath(); x.arc(wx + ww - 56 + b * 19, wy + 17, 5, 0, 7); x.fill();
    }
    // 左侧头像列表栏
    x.fillStyle = '#f3e6f5'; x.fillRect(wx, wy + 34, 122, wh - 34);
    x.fillStyle = '#ffffff'; rr(x, wx + 10, wy + 44, 102, 24, 12); x.fill();
    x.fillStyle = '#b18bbd'; x.font = '11px ' + FONT_CN; x.fillText('搜索好友…', wx + 20, wy + 56);
    const contacts = [
      ['小葵', '#f7c6d9', '#b86a88'], ['团子', '#c8e4c8', '#5f8f6a'], ['Momo', '#d8ccf4', '#7358a8'],
      ['阿棠', '#f9ddb2', '#a87438'], ['星野', '#c6dcf6', '#4d76a8']
    ];
    contacts.forEach(function (ct, i) {
      const ry = wy + 80 + i * 52;
      if (i === 0) { x.fillStyle = '#e5c4ec'; rr(x, wx + 6, ry - 6, 110, 46, 8); x.fill(); }
      x.fillStyle = ct[1]; x.beginPath(); x.arc(wx + 28, ry + 17, 16, 0, 7); x.fill();
      x.fillStyle = '#fff6f8'; x.beginPath(); x.arc(wx + 28, ry + 19, 10, 0, 7); x.fill();
      x.fillStyle = ct[2];
      x.beginPath(); x.arc(wx + 28, ry + 13, 10, Math.PI, 0); x.fill();
      x.beginPath(); x.arc(wx + 24, ry + 19, 1.5, 0, 7); x.arc(wx + 32, ry + 19, 1.5, 0, 7); x.fill();
      x.fillStyle = '#6ec98a'; x.beginPath(); x.arc(wx + 39, ry + 28, 4, 0, 7); x.fill();
      x.fillStyle = '#5a3b68'; x.font = '12px ' + FONT_CN; x.fillText(ct[0], wx + 50, ry + 14);
      x.fillStyle = '#ad94b8'; x.font = '10px ' + FONT_CN; x.fillText(i === 0 ? '在画新裙子~' : '刚刚在线', wx + 50, ry + 30);
    });
    // 右侧聊天区
    x.fillStyle = '#fdf9fc'; x.fillRect(wx + 122, wy + 34, ww - 122, wh - 34);
    x.fillStyle = '#8c6b99'; x.font = 'bold 12px ' + FONT_CN;
    x.fillText('小葵  (在线)', wx + 136, wy + 50);
    x.fillStyle = 'rgba(190,150,200,0.35)'; x.fillRect(wx + 134, wy + 66, ww - 150, 1);
    function bubble(tx, ty, tw, th, mine, txt) {
      x.fillStyle = mine ? '#f3b9da' : '#ffffff';
      rr(x, tx, ty, tw, th, 10); x.fill();
      x.strokeStyle = 'rgba(180,120,165,0.25)'; x.lineWidth = 1; x.stroke();
      x.fillStyle = '#4d3358'; x.font = '12px ' + FONT_CN;
      x.fillText(txt, tx + 12, ty + th / 2);
    }
    bubble(wx + 140, wy + 80, 178, 34, false, '今晚晚自习一起画画吗？');
    bubble(wx + 238, wy + 124, 152, 34, true, '好呀！我带新速写本');
    bubble(wx + 140, wy + 168, 200, 34, false, '给你看我刚画的小裙子 ★');
    // 一张小插画贴纸（裙子色块）
    x.fillStyle = '#f8e6f2'; rr(x, wx + 140, wy + 210, 104, 62, 8); x.fill();
    x.fillStyle = '#d98ec4';
    x.beginPath(); x.moveTo(wx + 184, wy + 218); x.lineTo(wx + 200, wy + 218); x.lineTo(wx + 214, wy + 260); x.lineTo(wx + 170, wy + 260); x.closePath(); x.fill();
    x.fillStyle = '#f7c8e2'; x.beginPath(); x.arc(wx + 192, wy + 238, 10, 0, Math.PI); x.fill();
    bow(x, wx + 192, wy + 224, 0.14, '#f36fa2');
    bubble(wx + 256, wy + 226, 134, 34, true, '好可爱！！');
    // 输入框
    x.fillStyle = '#f4e9f5'; x.fillRect(wx + 122, wy + wh - 44, ww - 122, 44);
    x.fillStyle = '#ffffff'; rr(x, wx + 134, wy + wh - 34, 206, 24, 12); x.fill();
    x.fillStyle = '#b39abe'; x.font = '11px ' + FONT_CN; x.fillText('输入消息…', wx + 146, wy + wh - 22);
    x.fillStyle = '#d48fd0'; rr(x, wx + 352, wy + wh - 34, 62, 24, 12); x.fill();
    x.fillStyle = '#ffffff'; x.font = '12px ' + FONT_CN; x.textAlign = 'center';
    x.fillText('发送', wx + 383, wy + wh - 22);
    x.textAlign = 'left';
    x.restore();

    // —— 窗口 2：白色小记事 / 便签窗口（带阴影圆角 + 和纸胶带） ——
    const nx = isWin ? 434 : 470, ny = isWin ? 138 : 164, nw = 268, nh = 246;
    x.save();
    x.shadowColor = 'rgba(70,25,45,0.32)'; x.shadowBlur = 22; x.shadowOffsetX = 3; x.shadowOffsetY = 9;
    rr(x, nx, ny, nw, nh, 12); x.fillStyle = '#fffdf8'; x.fill();
    x.restore();
    x.save(); rr(x, nx, ny, nw, nh, 12); x.clip();
    x.fillStyle = '#f9d5e2'; x.fillRect(nx, ny, nw, 34);
    x.fillStyle = '#9e4768'; x.font = 'bold 12px ' + FONT_CN; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.fillText('★ 便签 · 今日备忘', nx + 16, ny + 17);
    x.strokeStyle = 'rgba(235,170,190,0.32)'; x.lineWidth = 1.2;
    for (let ly = ny + 76; ly < ny + nh - 18; ly += 28) {
      x.beginPath(); x.moveTo(nx + 18, ly); x.lineTo(nx + nw - 18, ly); x.stroke();
    }
    x.fillStyle = '#5a3c4a'; x.font = '13px ' + FONT_CN;
    x.fillText('√  速写本明天要交', nx + 22, ny + 66);
    x.fillText('□  晚自习 19:00 别迟到', nx + 22, ny + 94);
    x.fillText('□  买一盒草莓牛奶', nx + 22, ny + 122);
    x.fillStyle = '#c95279'; x.font = 'bold 14px ' + FONT_CN;
    x.fillText('316 老样子，别忘记！', nx + 22, ny + 178);
    // 小心形涂鸦
    x.fillStyle = '#ee7ea3';
    x.beginPath();
    x.moveTo(nx + nw - 42, ny + 186);
    x.bezierCurveTo(nx + nw - 58, ny + 172, nx + nw - 66, ny + 190, nx + nw - 42, ny + 204);
    x.bezierCurveTo(nx + nw - 18, ny + 190, nx + nw - 26, ny + 172, nx + nw - 42, ny + 186);
    x.fill();
    x.restore();
    // 顶部和纸胶带
    x.save(); x.translate(nx + nw * 0.5, ny); x.rotate(-0.04);
    x.fillStyle = 'rgba(244,170,198,0.72)'; x.fillRect(-36, -10, 72, 20);
    x.strokeStyle = 'rgba(255,255,255,0.65)'; x.setLineDash([4, 3]); x.strokeRect(-34, -8, 68, 16); x.setLineDash([]);
    x.restore();

    // —— 屏幕下方任务栏 ——
    x.fillStyle = 'rgba(255,236,245,0.84)'; x.fillRect(0, H - 24, W, 24);
    x.fillStyle = 'rgba(200,120,155,0.35)'; x.fillRect(0, H - 24, W, 1);
    x.fillStyle = '#d96992'; x.beginPath(); x.arc(20, H - 12, 7, 0, 7); x.fill();
    x.fillStyle = '#fff4f8'; x.beginPath(); x.arc(20, H - 12, 3, 0, 7); x.fill();
    const tbCols = ['#8ec7e8', '#f4c6d4', '#d9a7e6', '#9ed4a8', '#f5d97a', '#ee8fab'];
    tbCols.forEach(function (tc, i) {
      x.fillStyle = tc; rr(x, 38 + i * 26, H - 19, 14, 14, 4); x.fill();
    });
    x.fillStyle = '#8a4a66'; x.font = '11px ' + FONT_CN; x.textAlign = 'right';
    x.fillText('12:41  周三', W - 14, H - 11);

    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 国旗 ---------------- */
  function flagTex() {
    const W = 320, H = 213, c = cv(W, H), x = cx(c);
    x.fillStyle = '#c2261c'; x.fillRect(0, 0, W, H);
    function star(cx0, cy0, r, rot) {
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = rot + i * Math.PI / 5, rr = i % 2 ? r * 0.382 : r;
        x.lineTo(cx0 + Math.cos(a) * rr, cy0 + Math.sin(a) * rr);
      }
      x.closePath(); x.fill();
    }
    x.fillStyle = '#f2d24b';
    star(64, 60, 30, -Math.PI / 2);
    star(112, 28, 11, -Math.PI / 2 + 0.35);
    star(132, 56, 11, -Math.PI / 2 + 0.7);
    star(132, 92, 11, -Math.PI / 2 + 0.9);
    star(112, 118, 11, -Math.PI / 2 + 1.2);
    noise(x, W, H, 6);
    return mk(c);
  }


  /* ---------------- 蓝色房号牌 ---------------- */
  function numPlate(text) {
    const W = 160, H = 80, c = cv(W, H), x = cx(c);
    x.fillStyle = '#2f6ea8'; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(0, 0, W, 6);
    x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const fs = Math.min(44, Math.floor(150 / Math.max(1, text.length)));
    x.font = 'bold ' + fs + 'px "Microsoft YaHei", sans-serif';
    x.fillText(text, W / 2, H / 2 + 2);
    return mk(c);
  }

  /* ---------------- 雾 ---------------- */
  function mist() {
    const W = 256, H = 256, c = cv(W, H), x = cx(c);
    const g = x.createRadialGradient(W / 2, H * 0.5, 6, W / 2, H * 0.5, W * 0.62);
    g.addColorStop(0, 'rgba(214,230,255,0.9)');
    g.addColorStop(0.4, 'rgba(150,176,210,0.5)');
    g.addColorStop(0.72, 'rgba(70,92,124,0.2)');
    g.addColorStop(1, 'rgba(10,16,26,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    return mk(c);
  }


  /* ---------------- 走廊公告栏（不是班级黑板报） ---------------- */
  function noticeBoard() {
    const W = 1024, H = 400, c = cv(W, H), x = cx(c);
    // 木框
    x.fillStyle = '#7a5a38'; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(0, 0, W, 5);
    x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(0, H - 6, W, 6);
    // 绿色毛毡
    x.fillStyle = '#2f4238'; x.fillRect(20, 20, W - 40, H - 40);
    for (let i = 0; i < 260; i++) {
      x.fillStyle = 'rgba(' + (i % 2 ? '210,220,210' : '10,20,14') + ',' + (0.02 + Math.random() * 0.05) + ')';
      x.fillRect(20 + Math.random() * (W - 40), 20 + Math.random() * (H - 40), 3, 1 + Math.random() * 2);
    }
    // 顶部红条
    x.fillStyle = '#9d2a20'; x.fillRect(20, 20, W - 40, 46);
    x.fillStyle = '#f4ece2'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 30px "Microsoft YaHei", sans-serif';
    x.fillText('公　告　栏', W / 2, 44);

    // 贴的纸
    const papers = [
      [70, 96, 168, 232, -0.02, '#f6f3e8', ''],
      [262, 88, 150, 210, 0.015, '#fbf8ee', ''],
      [430, 100, 150, 200, -0.01, '#f2efe2', ''],
      [600, 92, 160, 220, 0.02, '#f8f4e6', ''],
      [782, 104, 170, 200, -0.015, '#f4f0e2', '']
    ];
    papers.forEach(function (p, idx) {
      x.save();
      x.translate(p[0] + p[2] / 2, p[1] + p[3] / 2);
      x.rotate(p[4]);
      x.fillStyle = 'rgba(0,0,0,0.25)';
      x.fillRect(-p[2] / 2 + 3, -p[3] / 2 + 4, p[2], p[3]);
      x.fillStyle = p[5];
      x.fillRect(-p[2] / 2, -p[3] / 2, p[2], p[3]);
      // 标题横线
      x.fillStyle = idx === 2 ? 'rgba(157,42,32,0.85)' : 'rgba(60,60,60,0.75)';
      x.fillRect(-p[2] / 2 + 16, -p[3] / 2 + 16, p[2] - 32, 9);
      // 正文行
      x.fillStyle = 'rgba(110,110,110,0.55)';
      for (let i = 0; i < 9; i++) {
        const ww = (p[2] - 40) * (0.55 + Math.random() * 0.45);
        x.fillRect(-p[2] / 2 + 18, -p[3] / 2 + 42 + i * 17, ww, 4);
      }
      // 图钉
      x.fillStyle = idx % 2 ? '#c0392b' : '#2f6ea8';
      x.beginPath(); x.arc(0, -p[3] / 2 + 8, 5, 0, 7); x.fill();
      x.restore();
    });

    // 右下角小表格（值班表）
    x.fillStyle = '#f6f3e8'; x.fillRect(782, 300, 170, 60);
    x.strokeStyle = 'rgba(90,90,90,0.6)'; x.lineWidth = 1;
    for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(782, 300 + i * 20); x.lineTo(952, 300 + i * 20); x.stroke(); }
    x.fillStyle = 'rgba(70,70,70,0.7)'; x.font = '13px "Microsoft YaHei", sans-serif';
    x.textAlign = 'left';
    x.fillText('实训室值班表', 790, 292);

    noise(x, W, H, 6);
    return mk(c);
  }


  /* ---------------- 楼梯踏步警示条（小心台阶） ---------------- */
  function warnStrip() {
    const W = 512, H = 96, c = cv(W, H), x = cx(c);
    x.fillStyle = '#e8c73c'; x.fillRect(0, 0, W, H);
    // 两端红色斜条
    x.save();
    x.beginPath(); x.rect(0, 0, 78, H); x.clip();
    x.fillStyle = '#b8342a';
    for (let i = -2; i < 6; i++) { x.save(); x.translate(i * 26, 0); x.rotate(-0.5); x.fillRect(0, -30, 14, 160); x.restore(); }
    x.restore();
    x.save();
    x.beginPath(); x.rect(W - 78, 0, 78, H); x.clip();
    x.fillStyle = '#b8342a';
    for (let i = -2; i < 6; i++) { x.save(); x.translate(W - 78 + i * 26, 0); x.rotate(-0.5); x.fillRect(0, -30, 14, 160); x.restore(); }
    x.restore();
    x.fillStyle = '#2a2a24'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 40px "Microsoft YaHei", sans-serif';
    x.fillText('小心台阶', W / 2 - 40, H / 2);
    x.font = 'bold 22px Arial, sans-serif';
    x.fillText('WATCH YOUR STEP', W / 2 + 118, H / 2 + 2);
    noise(x, W, H, 4);
    return mk(c);
  }

  /* 无字警示胶带（横向铺在踏面上） */
  function warnTape() {
    const W = 512, H = 64, c = cv(W, H), x = cx(c);
    x.fillStyle = '#e8c73c'; x.fillRect(0, 0, W, H);
    for (const ox of [0, W - 120]) {
      x.save();
      x.beginPath(); x.rect(ox, 0, 120, H); x.clip();
      x.fillStyle = '#b8342a';
      for (let i = -2; i < 8; i++) { x.save(); x.translate(ox + i * 30, 0); x.rotate(-0.55); x.fillRect(0, -30, 16, 140); x.restore(); }
      x.restore();
    }
    x.fillStyle = 'rgba(40,40,30,0.75)';
    for (let i = 0; i < 26; i++) x.fillRect(130 + i * 10, H / 2 - 2, 5, 4);
    noise(x, W, H, 4);
    return mk(c);
  }


  /* ---------------- 厕所暗红地砖 ---------------- */
  function tileRed() {
    const S = 1024, c = cv(S, S), x = cx(c);
    x.fillStyle = '#5a2a24'; x.fillRect(0, 0, S, S);
    const n = 4, t = S / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 92 + Math.random() * 26;
      x.fillStyle = 'rgb(' + (v | 0) + ',' + ((v * 0.45) | 0) + ',' + ((v * 0.36) | 0) + ')';
      x.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
      for (let k = 0; k < 8; k++) blotch(x, i * t + Math.random() * t, j * t + Math.random() * t, 6 + Math.random() * 22, '40,18,14', 0.10);
    }
    noise(x, S, S, 5);
    return mk(c);
  }

  /* ---------------- 厕所镜面（暗环境里的假反射） ---------------- */
  function mirrorTex() {
    const W = 512, H = 256, c = cv(W, H), x = cx(c);
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#5d6b70'); g.addColorStop(0.45, '#3e4a4e'); g.addColorStop(1, '#262e31');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // 对面墙 + 灯管的模糊倒影
    x.fillStyle = 'rgba(190,205,205,0.20)'; x.fillRect(0, 0, W, 26);
    x.fillStyle = 'rgba(220,235,232,0.35)'; x.fillRect(W * 0.28, 18, W * 0.44, 10);
    x.fillStyle = 'rgba(230,240,238,0.16)'; x.fillRect(W * 0.28, 32, W * 0.44, 60);
    x.fillStyle = 'rgba(20,26,28,0.35)'; x.fillRect(0, H * 0.72, W, H * 0.28);
    for (let i = 0; i < 5; i++) {
      x.fillStyle = 'rgba(210,225,222,' + (0.03 + i * 0.008) + ')';
      x.fillRect(30 + i * 90, 46, 40, H * 0.6);
    }
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 314 木格栅墙 ---------------- */
  function slatTex() {
    const W = 1024, H = 1024, c = cv(W, H), x = cx(c);
    x.fillStyle = '#b08a5e'; x.fillRect(0, 0, W, H);
    const w = 26;
    for (let i = 0; i < W / w; i++) {
      const v = 168 + Math.random() * 28;
      x.fillStyle = 'rgb(' + (v | 0) + ',' + ((v * 0.76) | 0) + ',' + ((v * 0.52) | 0) + ')';
      x.fillRect(i * w + 1, 0, w - 4, H);
      x.fillStyle = 'rgba(60,40,24,0.55)';
      x.fillRect(i * w + w - 3, 0, 3, H);
      x.fillStyle = 'rgba(255,240,214,0.18)';
      x.fillRect(i * w + 2, 0, 2, H);
    }
    for (let i = 0; i < 40; i++) {
      x.fillStyle = 'rgba(90,60,34,0.10)';
      x.fillRect(Math.random() * W, 0, 1, H);
    }
    noise(x, W, H, 4);
    return mk(c);
  }

  /* ---------------- 小心地滑 A 字牌 ---------------- */
  function wetFloor() {
    const W = 320, H = 520, c = cv(W, H), x = cx(c);
    x.fillStyle = '#e8c22e'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#2a2410'; x.lineWidth = 8; x.strokeRect(10, 10, W - 20, H - 20);
    // 黑色三角 + 滑倒小人
    x.fillStyle = '#1d1a10';
    x.beginPath(); x.moveTo(W / 2, 96); x.lineTo(W / 2 + 78, 226); x.lineTo(W / 2 - 78, 226); x.closePath(); x.fill();
    x.fillStyle = '#e8c22e'; x.font = 'bold 62px Arial'; x.textAlign = 'center'; x.fillText('!', W / 2, 208);
    x.fillStyle = '#1d1a10';
    x.beginPath(); x.arc(W / 2 + 6, 262, 12, 0, 6.3); x.fill();
    x.save(); x.translate(W / 2 + 6, 300); x.rotate(-0.5);
    x.fillRect(-6, -16, 30, 12); x.fillRect(-22, 2, 40, 10); x.restore();
    x.font = 'bold 56px "Microsoft YaHei", sans-serif';
    x.fillText('小心地滑', W / 2, 404);
    x.font = 'bold 20px Arial, sans-serif';
    x.fillText('CAUTION  WET FLOOR', W / 2, 444);
    noise(x, W, H, 4);
    return mk(c);
  }

  /* ---------------- 314 藕粉色窗帘（带褶） ---------------- */
  function curtainTex() {
    const W = 512, H = 1024, c = cv(W, H), x = cx(c);
    x.fillStyle = '#7e5c64'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) {
      const bx = i * 16;
      const g = x.createLinearGradient(bx, 0, bx + 16, 0);
      g.addColorStop(0, 'rgba(30,16,22,0.42)');
      g.addColorStop(0.45, 'rgba(190,150,158,0.30)');
      g.addColorStop(1, 'rgba(30,16,22,0.42)');
      x.fillStyle = g; x.fillRect(bx, 0, 16, H);
    }
    // 顶部褶皱阴影
    const vg = x.createLinearGradient(0, 0, 0, 70);
    vg.addColorStop(0, 'rgba(20,10,14,0.5)'); vg.addColorStop(1, 'rgba(20,10,14,0)');
    x.fillStyle = vg; x.fillRect(0, 0, W, 70);
    noise(x, W, H, 3);
    return mk(c);
  }

  /* ---------------- 卢缪博的枕头（黑-灰-黑） ---------------- */
  function pillowTex() {
    const W = 256, H = 256, c = cv(W, H), x = cx(c);
    x.fillStyle = '#1b1c1f'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#5d6064'; x.fillRect(0, 74, W, 108);
    // fabric grain
    for (let i = 0; i < 500; i++) {
      x.fillStyle = 'rgba(255,255,255,' + (0.012 + Math.random() * 0.02) + ')';
      x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1);
    }
    // 缝线
    x.strokeStyle = 'rgba(20,20,22,0.75)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, 74); x.lineTo(W, 74); x.stroke();
    x.beginPath(); x.moveTo(0, 182); x.lineTo(W, 182); x.stroke();
    x.strokeStyle = 'rgba(200,200,200,0.18)';
    x.beginPath(); x.moveTo(6, 6); x.lineTo(W - 6, 6); x.stroke();
    x.beginPath(); x.moveTo(6, H - 6); x.lineTo(W - 6, H - 6); x.stroke();
    noise(x, W, H, 5);
    return mk(c);
  }

  /* ---------------- 老张的脸（用户照片裁剪） ---------------- */
  function faceZhang() {
    const W = 256, H = 300, c = cv(W, H), x = cx(c);
    x.fillStyle = '#2b2622'; x.fillRect(0, 0, W, H);
    const DATA = 'data:image/jpeg;base64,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';
    const img = new Image();
    img.onload = function () {
      try { x.drawImage(img, 0, 0, W, H); } catch (e) { }
      t.needsUpdate = true;
    };
    img.src = DATA;
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }


  /* ---------------- 老张的背面（用户照片抠图） ---------------- */
  function backZhang() {
    const W = 470, H = 1120, c = cv(W, H), x = cx(c);
    const DATA = 'data:image/png;base64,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';
    const img = new Image();
    img.onload = function () {
      try { x.clearRect(0, 0, W, H); x.drawImage(img, 0, 0, W, H); } catch (e) { }
      t.needsUpdate = true;
    };
    img.src = DATA;
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ---------------- iPad 壁纸：柔和粉色洛丽塔房间 + 粉棕发丸子头少女插画 ---------------- */
  function drawIPadArt(x, W, H, forLock) {
    // 墙面柔粉多层渐变
    const bg = x.createLinearGradient(0, 0, W * 0.8, H);
    bg.addColorStop(0, '#fdf0f4'); bg.addColorStop(0.42, '#f9d9e4'); bg.addColorStop(0.8, '#f1bdd1'); bg.addColorStop(1, '#e6a6bf');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);

    // 壁纸菱形暗纹
    x.fillStyle = 'rgba(216,128,162,0.08)';
    for (let yy = 20; yy < 520; yy += 34) {
      for (let xx = (yy % 68 ? 17 : 0); xx < W; xx += 34) {
        x.beginPath(); x.moveTo(xx, yy - 4); x.lineTo(xx + 3, yy); x.lineTo(xx, yy + 4); x.lineTo(xx - 3, yy); x.closePath(); x.fill();
      }
    }

    // 右侧高窗与明亮窗光
    const winG = x.createLinearGradient(0, 0, 0, 560);
    winG.addColorStop(0, '#fffafc'); winG.addColorStop(1, '#ffeaf2');
    x.fillStyle = winG;
    x.fillRect(520, 0, 410, 560);
    x.strokeStyle = 'rgba(196,122,156,0.42)'; x.lineWidth = 7;
    x.strokeRect(520, -6, 410, 566);
    x.lineWidth = 5;
    for (const mx of [622, 725, 828]) { x.beginPath(); x.moveTo(mx, 0); x.lineTo(mx, 560); x.stroke(); }
    x.beginPath(); x.moveTo(520, 250); x.lineTo(930, 250); x.stroke();
    // 纱帘（柔粉竖向褶皱）
    for (const sc of [[488, 96, 1], [912, 110, -1]]) {
      for (let i = 0; i < 5; i++) {
        const cx0 = sc[0] + i * 22 * sc[2];
        const cg = x.createLinearGradient(cx0 - 12, 0, cx0 + 12, 0);
        cg.addColorStop(0, 'rgba(244,196,214,0.55)'); cg.addColorStop(0.5, 'rgba(255,248,251,0.78)'); cg.addColorStop(1, 'rgba(238,182,204,0.55)');
        x.fillStyle = cg;
        x.beginPath(); x.moveTo(cx0 - 14, 0); x.lineTo(cx0 + 14, 0);
        x.quadraticCurveTo(cx0 + 20, 300, cx0 + 26, 570); x.lineTo(cx0 - 8, 570); x.closePath(); x.fill();
      }
    }

    // 护墙板腰线（洛丽塔房间粉色护墙）
    x.fillStyle = '#f4c8d8'; x.fillRect(0, 500, 540, 268);
    x.fillStyle = '#eaa8c0'; x.fillRect(0, 494, 540, 10);
    x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(0, 504, 540, 3);
    x.strokeStyle = 'rgba(214,132,164,0.35)'; x.lineWidth = 3;
    for (let px = 28; px < 520; px += 124) x.strokeRect(px, 526, 96, 180);

    // 左侧床头柜 + 草莓牛奶盒 + 小花瓶
    x.save();
    x.shadowColor = 'rgba(160,80,115,0.18)'; x.shadowBlur = 24; x.shadowOffsetY = 8;
    x.fillStyle = '#fbe9f0'; rr(x, 44, 486, 204, 236, 14); x.fill();
    x.restore();
    x.fillStyle = '#f1c6d7'; x.fillRect(44, 486, 204, 16);
    x.strokeStyle = 'rgba(198,124,154,0.35)'; x.lineWidth = 2;
    x.strokeRect(64, 520, 164, 84); x.strokeRect(64, 620, 164, 82);
    x.fillStyle = '#d894ae';
    x.beginPath(); x.arc(146, 562, 6, 0, 7); x.fill(); x.beginPath(); x.arc(146, 662, 6, 0, 7); x.fill();

    // 草莓牛奶盒（参考 #46 桌上的粉色盒子）
    x.save(); x.translate(112, 428); x.rotate(-0.03);
    const pkG = x.createLinearGradient(-34, 0, 36, 0);
    pkG.addColorStop(0, '#f28fb1'); pkG.addColorStop(0.6, '#f9b5cb'); pkG.addColorStop(1, '#e5789f');
    x.fillStyle = pkG; x.fillRect(-34, 0, 70, 58);
    x.fillStyle = '#fbd7e4';
    x.beginPath(); x.moveTo(-34, 0); x.lineTo(-20, -18); x.lineTo(38, -18); x.lineTo(36, 0); x.closePath(); x.fill();
    x.fillStyle = '#fff2f7'; x.fillRect(-20, -26, 58, 9);
    x.strokeStyle = '#f6d4e2'; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath(); x.moveTo(12, -22); x.lineTo(24, -42); x.lineTo(34, -42); x.stroke();
    x.fillStyle = 'rgba(255,245,250,0.85)'; x.font = 'bold 11px ' + FONT_CN; x.textAlign = 'center';
    x.fillText('STRAW', 1, 24); x.fillText('MILK', 1, 38);
    x.restore();

    // 花瓶与玫瑰
    x.fillStyle = '#f7dce8'; x.beginPath(); x.ellipse(204, 462, 18, 24, 0, 0, 7); x.fill();
    x.strokeStyle = '#8db08d'; x.lineWidth = 2;
    for (const dx of [-10, 0, 10]) { x.beginPath(); x.moveTo(204, 442); x.lineTo(204 + dx, 412); x.stroke(); }
    for (const dx of [-10, 0, 10]) {
      x.fillStyle = '#ee7fa4'; x.beginPath(); x.arc(204 + dx, 410, 9, 0, 7); x.fill();
      x.fillStyle = '#f8b8cc'; x.beginPath(); x.arc(204 + dx - 2, 408, 4, 0, 7); x.fill();
    }

    // 铁艺床架（参考 #46/#47 右侧紫粉铁艺栏杆与心形卷草）
    const iron = '#b27694', ironDk = '#925576', ironHi = '#d9a2bc';
    function ironBar(x1, y1, x2, y2, w) {
      x.lineCap = 'round';
      x.strokeStyle = ironDk; x.lineWidth = w + 3;
      x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
      x.strokeStyle = iron; x.lineWidth = w;
      x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
      x.strokeStyle = ironHi; x.lineWidth = Math.max(1.5, w * 0.28);
      x.beginPath(); x.moveTo(x1 - 2, y1); x.lineTo(x2 - 2, y2); x.stroke();
    }
    // 后方床头圆拱与栏杆
    x.strokeStyle = iron; x.lineWidth = 7;
    x.beginPath(); x.moveTo(596, 560); x.lineTo(596, 330); x.bezierCurveTo(596, 180, 880, 180, 880, 330); x.lineTo(880, 620); x.stroke();
    for (const vx of [644, 694, 744, 794, 840]) {
      ironBar(vx, 236, vx, 580, 6);
      x.strokeStyle = iron; x.lineWidth = 3.5;
      x.beginPath(); x.arc(vx, 322, 16, 0, 7); x.stroke();
      x.beginPath(); x.moveTo(vx - 14, 376); x.quadraticCurveTo(vx, 360, vx + 14, 376); x.quadraticCurveTo(vx, 392, vx - 14, 376); x.stroke();
    }
    ironBar(590, 448, 886, 448, 8);
    // 右侧前景斜向栏杆与高立柱
    ironBar(782, 0, 782, 768, 13);
    ironBar(1004, 0, 1004, 768, 15);
    ironBar(782, 382, 1030, 574, 11);
    ironBar(782, 566, 1030, 742, 9);
    for (const px of [782, 1004]) {
      x.fillStyle = iron; x.beginPath(); x.arc(px, 28, 16, 0, 7); x.fill();
      x.fillStyle = ironHi; x.beginPath(); x.arc(px - 4, 24, 6, 0, 7); x.fill();
    }
    for (let t = 0.15; t < 0.95; t += 0.2) {
      const bx = 782 + (1004 - 782) * t, by = 382 + (574 - 382) * t;
      x.strokeStyle = iron; x.lineWidth = 4;
      x.beginPath(); x.arc(bx, by + 42, 18, 0, 7); x.stroke();
      ironBar(bx, by, bx, by + 140, 5);
    }

    // 床品与被褥（软粉多层）
    const qg = x.createLinearGradient(0, 560, 0, H);
    qg.addColorStop(0, '#fdeaf1'); qg.addColorStop(0.5, '#f8d3e2'); qg.addColorStop(1, '#efb7ce');
    x.fillStyle = qg;
    x.beginPath(); x.moveTo(230, 742); x.bezierCurveTo(250, 620, 420, 592, 620, 598); x.bezierCurveTo(820, 592, 980, 620, 1024, 650); x.lineTo(1024, 768); x.lineTo(230, 768); x.closePath(); x.fill();
    // 枕头与白色小翅膀抱枕
    x.save(); x.translate(356, 606); x.rotate(-0.12);
    x.fillStyle = '#fff5f9'; rr(x, -104, -44, 208, 96, 40); x.fill();
    x.strokeStyle = 'rgba(224,150,180,0.5)'; x.lineWidth = 2; x.setLineDash([4, 4]); rr(x, -94, -36, 188, 80, 34); x.stroke(); x.setLineDash([]);
    bow(x, 0, 6, 0.36, '#ef9abb');
    x.restore();
    // 小翅膀玩偶（参考 #47 左侧白色翅膀抱枕）
    x.fillStyle = '#fffafc';
    for (const sd of [-1, 1]) {
      x.beginPath();
      x.moveTo(292, 632); x.quadraticCurveTo(292 + sd * 72, 600, 292 + sd * 88, 646);
      x.quadraticCurveTo(292 + sd * 56, 642, 292 + sd * 44, 664); x.closePath(); x.fill();
    }
    x.fillStyle = '#f9dfe9'; x.beginPath(); x.arc(292, 652, 34, 0, 7); x.fill();

    // 少女整体柔光背景
    blotch(x, 560, 350, 240, '255,246,250', 0.55);

    // 后发（垂落的粉棕卷发）
    const hairDk = '#9d566b', hairMid = '#c77d90', hairLt = '#e59fb1', lineCol = 'rgba(122,58,78,0.55)';
    x.fillStyle = hairDk;
    x.beginPath();
    x.moveTo(462, 280); x.bezierCurveTo(414, 390, 432, 548, 448, 636);
    x.quadraticCurveTo(478, 614, 500, 640); x.lineTo(634, 640);
    x.quadraticCurveTo(664, 612, 686, 636); x.bezierCurveTo(700, 530, 706, 384, 656, 280); x.closePath(); x.fill();

    // 双丸子头（两侧低丸子 + 粉发圈 + 垂发缕）
    for (const sd of [-1, 1]) {
      const bx = 560 + sd * 104, by = 292;
      x.fillStyle = hairMid;
      x.beginPath(); x.ellipse(bx, by, 42, 38, sd * 0.3, 0, 7); x.fill();
      x.strokeStyle = hairDk; x.lineWidth = 3;
      x.beginPath(); x.arc(bx - sd * 4, by + 2, 27, -0.6, 2.2); x.stroke();
      x.beginPath(); x.arc(bx + sd * 4, by, 17, 1.2, 4.8); x.stroke();
      x.fillStyle = '#f49ebb';
      x.beginPath(); x.ellipse(560 + sd * 78, by + 24, 10, 17, sd * 0.7, 0, 7); x.fill();
      bow(x, 560 + sd * 84, by + 38, 0.28, '#f7abc6', 'rgba(170,80,115,0.45)');
      // 丸子下散落卷丝
      x.strokeStyle = hairMid; x.lineWidth = 7; x.lineCap = 'round';
      x.beginPath(); x.moveTo(bx - sd * 8, by + 34); x.bezierCurveTo(bx - sd * 22, by + 86, bx + sd * 10, by + 124, bx - sd * 6, by + 160); x.stroke();
    }

    // 身体（ oversized 粉白针织开衫 + 水手领 + 蝴蝶结）
    const bodyG = x.createLinearGradient(0, 460, 0, 740);
    bodyG.addColorStop(0, '#fdebf1'); bodyG.addColorStop(0.6, '#f8d2e0'); bodyG.addColorStop(1, '#edb6cc');
    x.fillStyle = bodyG;
    x.strokeStyle = 'rgba(182,104,134,0.42)'; x.lineWidth = 2.4;
    x.beginPath();
    x.moveTo(486, 478); x.quadraticCurveTo(560, 452, 638, 478);
    x.bezierCurveTo(704, 504, 734, 606, 748, 730);
    x.lineTo(382, 730); x.bezierCurveTo(396, 606, 424, 504, 486, 478);
    x.closePath(); x.fill(); x.stroke();
    // 针织竖纹与麻花细节
    x.strokeStyle = 'rgba(206,128,158,0.22)'; x.lineWidth = 2;
    for (let k = -5; k <= 5; k++) {
      x.beginPath(); x.moveTo(562 + k * 22, 536); x.quadraticCurveTo(560 + k * 26, 640, 558 + k * 32, 730); x.stroke();
    }
    // 水手领
    x.fillStyle = '#fff6fa';
    x.beginPath(); x.moveTo(494, 466); x.lineTo(560, 546); x.lineTo(630, 466); x.lineTo(646, 488); x.lineTo(560, 574); x.lineTo(476, 488); x.closePath(); x.fill();
    x.strokeStyle = '#df95b2'; x.lineWidth = 2.5; x.stroke();
    // 胸前大蝴蝶结与徽章
    bow(x, 560, 558, 0.66, '#d97899', 'rgba(130,50,80,0.5)');
    x.fillStyle = '#c96a8b';
    x.beginPath(); x.arc(560, 558, 9, 0, 7); x.fill();
    x.fillStyle = 'rgba(190,104,134,0.55)';
    x.beginPath(); x.arc(498, 624, 20, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,240,246,0.8)'; x.lineWidth = 2; x.beginPath(); x.arc(498, 624, 13, 0, 7); x.stroke();

    // 脖颈与脸
    x.fillStyle = '#f6cdd9'; x.fillRect(538, 428, 44, 46);
    x.fillStyle = '#e8aebf';
    x.beginPath(); x.ellipse(560, 448, 24, 10, 0, 0, Math.PI); x.fill();
    const skG = x.createLinearGradient(0, 270, 0, 452);
    skG.addColorStop(0, '#fff8fa'); skG.addColorStop(1, '#fde2ea');
    x.fillStyle = skG;
    x.beginPath();
    x.moveTo(474, 322);
    x.bezierCurveTo(470, 392, 512, 440, 560, 446);
    x.bezierCurveTo(608, 440, 650, 392, 646, 322);
    x.bezierCurveTo(646, 248, 474, 248, 474, 322);
    x.fill();

    // 耳朵
    x.fillStyle = '#fbe0e8';
    x.beginPath(); x.ellipse(472, 356, 11, 18, -0.12, 0, 7); x.fill();
    x.beginPath(); x.ellipse(648, 356, 11, 18, 0.12, 0, 7); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(648, 368, 4, 0, 7); x.fill();

    // 腮红与斜线
    for (const bx of [506, 614]) {
      x.fillStyle = 'rgba(246,128,164,0.32)'; x.beginPath(); x.ellipse(bx, 386, 19, 10, 0, 0, 7); x.fill();
      x.strokeStyle = 'rgba(232,112,152,0.35)'; x.lineWidth = 1.6;
      for (let b = -1; b <= 1; b++) { x.beginPath(); x.moveTo(bx + b * 7 - 2, 381); x.lineTo(bx + b * 7 + 2, 390); x.stroke(); }
    }

    // 粉棕大眼妆
    for (const ex of [522, 598]) {
      x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(ex, 356, 20, 24, 0, 0, 7); x.fill();
      const ig = x.createLinearGradient(0, 332, 0, 380);
      ig.addColorStop(0, '#8a4258'); ig.addColorStop(0.5, '#c46a85'); ig.addColorStop(1, '#f0a9bb');
      x.fillStyle = ig; x.beginPath(); x.ellipse(ex, 358, 16.5, 22, 0, 0, 7); x.fill();
      x.fillStyle = '#6d2f43'; x.beginPath(); x.ellipse(ex, 354, 8, 12, 0, 0, 7); x.fill();
      x.fillStyle = '#ffffff';
      x.beginPath(); x.arc(ex - 6, 347, 6.5, 0, 7); x.fill();
      x.beginPath(); x.arc(ex + 6, 367, 3.4, 0, 7); x.fill();
      x.strokeStyle = '#7c364d'; x.lineWidth = 5.4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(ex - 22, 344); x.quadraticCurveTo(ex, 322, ex + 23, 341); x.stroke();
      x.lineWidth = 2.6;
      x.beginPath(); x.moveTo(ex - 14, 377); x.quadraticCurveTo(ex, 383, ex + 14, 377); x.stroke();
      // 眉毛
      x.strokeStyle = 'rgba(166,96,114,0.7)'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(ex - 15, 320); x.quadraticCurveTo(ex, 313, ex + 14, 319); x.stroke();
    }
    x.fillStyle = '#e8a2b2'; x.beginPath(); x.arc(560, 380, 2.8, 0, 7); x.fill();
    // 微笑张嘴
    x.fillStyle = '#cf6582';
    x.beginPath(); x.moveTo(546, 398); x.quadraticCurveTo(560, 392, 574, 398); x.bezierCurveTo(572, 418, 548, 418, 546, 398); x.fill();
    x.fillStyle = '#f59bb4';
    x.beginPath(); x.ellipse(560, 408, 9, 5, 0, 0, Math.PI); x.fill();

    // 刘海与两侧垂发（粉棕发色块层次 + 高光）
    const bangG = x.createLinearGradient(0, 214, 0, 342);
    bangG.addColorStop(0, '#dfa0af'); bangG.addColorStop(0.5, '#c67b8e'); bangG.addColorStop(1, '#a65d72');
    x.fillStyle = bangG;
    x.beginPath();
    x.moveTo(458, 348);
    x.bezierCurveTo(446, 238, 504, 206, 560, 208);
    x.bezierCurveTo(620, 206, 676, 240, 662, 348);
    x.bezierCurveTo(650, 320, 640, 298, 632, 336);
    x.bezierCurveTo(620, 306, 608, 288, 596, 336);
    x.bezierCurveTo(582, 300, 568, 288, 558, 340);
    x.bezierCurveTo(546, 302, 532, 292, 520, 336);
    x.bezierCurveTo(508, 302, 494, 298, 486, 340);
    x.bezierCurveTo(476, 316, 466, 326, 458, 348);
    x.closePath(); x.fill();
    // 鬓角垂发
    x.fillStyle = '#b9697e';
    for (const sd of [-1, 1]) {
      x.beginPath();
      x.moveTo(560 + sd * 92, 292);
      x.bezierCurveTo(560 + sd * 112, 356, 560 + sd * 102, 424, 560 + sd * 120, 482);
      x.bezierCurveTo(560 + sd * 92, 468, 560 + sd * 80, 410, 560 + sd * 82, 340);
      x.closePath(); x.fill();
    }
    // 发带光环高光与发丝线
    x.strokeStyle = 'rgba(255,222,232,0.68)'; x.lineWidth = 7; x.lineCap = 'round';
    x.beginPath(); x.moveTo(494, 256); x.quadraticCurveTo(560, 236, 626, 256); x.stroke();
    x.lineWidth = 2; x.strokeStyle = 'rgba(255,226,236,0.45)';
    for (const hx of [488, 512, 536, 584, 608, 630]) {
      x.beginPath(); x.moveTo(hx, 264); x.quadraticCurveTo(hx + (560 - hx) * 0.14, 294, hx + (560 - hx) * 0.1, 320); x.stroke();
    }
    x.strokeStyle = 'rgba(132,64,86,0.38)'; x.lineWidth = 1.8;
    for (const sx of [518, 554, 590]) {
      x.beginPath(); x.moveTo(sx, 238); x.quadraticCurveTo(sx + (560 - sx) * 0.2, 276, sx + (560 - sx) * 0.1, 312); x.stroke();
    }
    // 侧边发夹（参考 #47 刘海上的两只小发卡）
    x.strokeStyle = '#f7c6d8'; x.lineWidth = 4; x.lineCap = 'round';
    x.beginPath(); x.moveTo(482, 296); x.lineTo(504, 312); x.moveTo(486, 284); x.lineTo(508, 300); x.stroke();
    x.strokeStyle = 'rgba(150,70,96,0.5)'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(482, 296); x.lineTo(504, 312); x.moveTo(486, 284); x.lineTo(508, 300); x.stroke();

    // 右手托腮（抬起的小臂与袖口）
    x.fillStyle = '#f8d3e1';
    x.strokeStyle = 'rgba(182,104,134,0.4)'; x.lineWidth = 2.2;
    x.beginPath();
    x.moveTo(652, 712); x.bezierCurveTo(694, 650, 712, 552, 668, 444);
    x.lineTo(618, 452); x.bezierCurveTo(636, 548, 614, 638, 602, 712); x.closePath(); x.fill(); x.stroke();
    // 手（轻靠脸颊）
    x.fillStyle = '#fde4ec';
    x.beginPath();
    x.moveTo(620, 452); x.bezierCurveTo(614, 424, 624, 402, 640, 402);
    x.bezierCurveTo(656, 404, 666, 422, 664, 448); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(178,98,126,0.45)'; x.lineWidth = 2;
    for (let f = 0; f < 3; f++) {
      x.beginPath(); x.moveTo(630 + f * 9, 414); x.lineTo(634 + f * 9, 434); x.stroke();
    }
    // 袖口蝴蝶结
    bow(x, 646, 466, 0.28, '#e79ab6', 'rgba(140,60,90,0.4)');

    // 散落花瓣与闪光粒子
    for (let i = 0; i < 28; i++) {
      const px = 30 + Math.random() * (W - 60), py = 20 + Math.random() * (H - 80);
      x.save(); x.translate(px, py); x.rotate(Math.random() * 6.28);
      x.fillStyle = 'rgba(255,214,228,' + (0.28 + Math.random() * 0.35) + ')';
      x.beginPath(); x.ellipse(0, 0, 7, 4, 0, 0, 7); x.fill(); x.restore();
    }
    for (let i = 0; i < 34; i++) {
      sparkle(x, Math.random() * W, Math.random() * H, 4 + Math.random() * 9, 'rgba(255,255,255,' + (0.4 + Math.random() * 0.45) + ')');
    }
    // 柔光圆斑（bokeh，避开正中央脸部）
    for (let i = 0; i < 22; i++) {
      const px = Math.random() < 0.5 ? Math.random() * 320 : 700 + Math.random() * 310;
      const py = Math.random() * H, r = 16 + Math.random() * 46;
      const rg = x.createRadialGradient(px, py, 0, px, py, r);
      rg.addColorStop(0, 'rgba(255,248,252,0.22)'); rg.addColorStop(0.8, 'rgba(255,236,246,0.12)'); rg.addColorStop(1, 'rgba(255,236,246,0)');
      x.fillStyle = rg; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    // 左上角图标区轻度柔白，保证做壁纸不喧宾夺主
    const veil = x.createLinearGradient(0, 0, 0, H * 0.5);
    veil.addColorStop(0, 'rgba(255,244,248,' + (forLock ? 0.42 : 0.26) + ')'); veil.addColorStop(1, 'rgba(255,244,248,0)');
    x.fillStyle = veil; x.fillRect(0, 0, W, H * 0.5);
    noise(x, W, H, 3);
  }
  function ipadWallpaper() {
    const W = 1024, H = 768, c = cv(W, H), x = cx(c);
    drawIPadArt(x, W, H, false);
    return mk(c);
  }
  function ipadLock() {
    const W = 1024, H = 768, c = cv(W, H), x = cx(c);
    drawIPadArt(x, W, H, true);
    return mk(c);
  }

  window.TEX = {
    woodFloor: woodFloor(),
    classFloor: classFloor(),
    lightFloor: lightFloor(),
    glassWarn: glassWarn(),
    zhangScreen: zhangScreen(),
    phoneBack: phoneBack(),
    phoneLock: phoneLock(),
    stickman: stickman(),
    steamDog: steamDog(),
    animeDesk: animeDesk(),
    pcLogin: pcLogin(),
    pcDesktop: pcDesktop(),
    wallGreen: wallGreen(),
    wallPink: wallPink(),
    zhangLock: zhangLock(),
    beigeFloor: beigeFloor(),
    wall: wallWhite(),
    wallTileWhite: wallTileWhite(),
    wallDadoTan: wallDadoTan(),
    ceiling: ceiling(),
    board: chalkboard(),
    news: newsBoard(),
    notice: noticeBoard(),
    warn: warnStrip(),
    warnTape: warnTape(),
    tileRed: tileRed(),
    mirror: mirrorTex(),
    slat: slatTex(),
    wetFloor: wetFloor(),
    curtain: curtainTex(),
    pillow: pillowTex(),
    faceZhang: faceZhang(),
    backZhang: backZhang(),
    newsFor: newsBoard,
    blueDesk: blueDesk(),
    locker: lockerBank(),
    screen: screenGlass(),
    stair: stairStep(),
    metal: metal(),
    concrete: concreteFloor(),
    canteenCeil: canteenCeil(),
    paper: paper(), deskTag: deskTag(),
    posterSC: poster('sc'), posterEye: poster('eye'),
    posterSkill: posterSkill(),
    deskA: desktop('desk'), deskB: desktop('win'),
    numPlate: numPlate,
    roster: roster(),
    vacTag: vacTag(),
    labFloor: labFloor(),
    flag: flagTex(),
    mist: mist(),
    plate: plate,
    detailBump: detailBump(),
    deriveBump: deriveBump,
    ipadWallpaper: ipadWallpaper(),
    ipadLock: ipadLock()
  };
})();
