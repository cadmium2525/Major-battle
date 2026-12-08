/* メジャーバトル — 描画（すべてコードで描く＝画像素材 0 個） */
(function (MB) {
  'use strict';
  const U = MB.U;
  const R = {};
  const DEG = Math.PI / 180;
  const INK = '#1B1B1F';
  const FONT_D = '"Dela Gothic One", "Hiragino Sans", "Yu Gothic", sans-serif';
  const FONT_R = '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif';
  let v = { W: 1, H: 1, u: 1, ox: 0, fy: 0, rb: 30, top: 60, portrait: true, ctrlTop: 0 };
  const bgCache = {};

  R.layout = function (W, H) {
    const portrait = H > W * 1.12;
    const top = H < 480 ? 50 : 64;
    const rb = U.clamp(Math.min(W, H) * 0.075, 28, 46);
    let bottom = portrait ? U.clamp(H * 0.3, 190, 330) : U.clamp(H * 0.17, 74, 120);
    let fy = H - bottom - rb;
    // 横画面は高さが足りないので、立てたメジャーの上の方は画面外に出してもよい
    let u = Math.min(W / 362, (fy - top - 10) / (portrait ? 300 : 215));
    if (portrait) {
      // 余った縦幅は操作エリアへ
      const need = top + 10 + 310 * u;
      if (fy > need) fy = need;
    }
    const ox = W / 2 - 140 * u;
    v = { W, H, u, ox, fy, rb, top, portrait, ctrlTop: fy + rb };
    for (const k in bgCache) delete bgCache[k];
    return v;
  };
  R.view = () => v;
  const wx = (x) => v.ox + x * v.u;
  const wy = (y) => v.fy - y * v.u;
  R.wx = wx;
  R.wy = wy;

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  R.rr = rr;
  function outline(ctx, w) {
    ctx.lineWidth = w;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  function text(ctx, s, x, y, size, color, o = {}) {
    ctx.font = `${o.weight || ''} ${size}px ${o.font || FONT_D}`;
    if (o.maxW) {
      const w = ctx.measureText(s).width;
      if (w > o.maxW) { size = Math.max(8, Math.floor(size * o.maxW / w)); ctx.font = `${o.weight || ''} ${size}px ${o.font || FONT_D}`; }
    }
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'middle';
    if (o.stroke) {
      ctx.lineWidth = o.strokeW || size * 0.22;
      ctx.strokeStyle = o.stroke;
      ctx.lineJoin = 'round';
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  R.text = text;

  // ================= 背景 =================
  const WORLD_BG = {
    workshop: { sky: ['#F7C873', '#EFA94B'], far: '#D98A35', name: 'workshop' },
    site: { sky: ['#FF8F5A', '#FFD39A'], far: '#3B2C3E', name: 'site' },
    edge: { sky: ['#0C2429', '#16444C'], far: '#2E7F86', name: 'edge' },
    dojo: { sky: ['#F4EFE3', '#E6DCC6'], far: '#6B4A2B', name: 'dojo' },
    space: { sky: ['#070B22', '#1A2350'], far: '#2E3A66', name: 'space' },
  };
  function buildBg(name) {
    const c = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.ceil(v.W * dpr);
    c.height = Math.ceil(v.H * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const B = WORLD_BG[name] || WORLD_BG.workshop;
    const grd = g.createLinearGradient(0, 0, 0, v.fy);
    grd.addColorStop(0, B.sky[0]);
    grd.addColorStop(1, B.sky[1]);
    g.fillStyle = grd;
    g.fillRect(0, 0, v.W, v.fy + 2);
    const u = v.u;
    if (B.name === 'workshop') {
      // 有孔ボード
      g.fillStyle = 'rgba(120,64,10,0.16)';
      const step = Math.max(14, 16 * u);
      for (let y = v.top + step; y < v.fy - 10; y += step) for (let x = (y / step) % 2 ? step / 2 : 0; x < v.W; x += step) { g.beginPath(); g.arc(x, y, Math.max(1.4, 1.8 * u), 0, 7); g.fill(); }
      // 窓
      const wxx = wx(40), wyy = wy(250), ww = 90 * u, wh = 70 * u;
      g.fillStyle = '#FFF1C9';
      rr(g, wxx, wyy, ww, wh, 6);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.moveTo(wxx + ww * 0.2, wyy + wh); g.lineTo(wxx + ww * 0.55, wyy + wh); g.lineTo(wxx + ww * 1.4, v.fy); g.lineTo(wxx + ww * 0.6, v.fy); g.fill();
      g.strokeStyle = '#B9772E'; g.lineWidth = Math.max(3, 4 * u);
      rr(g, wxx, wyy, ww, wh, 6); g.stroke();
      g.beginPath(); g.moveTo(wxx + ww / 2, wyy); g.lineTo(wxx + ww / 2, wyy + wh); g.moveTo(wxx, wyy + wh / 2); g.lineTo(wxx + ww, wyy + wh / 2); g.stroke();
      // 棚と工具のシルエット
      g.fillStyle = B.far;
      const sy = wy(185);
      g.fillRect(wx(150), sy, 150 * u, 5 * u);
      const tools = [[160, 28, 8], [176, 18, 14], [198, 34, 6], [212, 22, 18], [240, 30, 10], [262, 16, 22], [290, 26, 8]];
      for (const [x, h, w] of tools) { rr(g, wx(x), sy - h * u, w * u, h * u, 2 * u); g.fill(); }
      g.fillRect(wx(-60), wy(120), 70 * u, 4 * u);
      rr(g, wx(-50), wy(150), 16 * u, 30 * u, 3); g.fill();
      rr(g, wx(-28), wy(138), 22 * u, 18 * u, 3); g.fill();
    } else if (B.name === 'site') {
      // 鉄骨
      g.strokeStyle = B.far; g.lineWidth = Math.max(4, 6 * u);
      const bx = wx(120), by = wy(30);
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(bx + i * 60 * u, by); g.lineTo(bx + i * 60 * u, wy(300)); g.stroke(); }
      for (let j = 1; j < 5; j++) { g.beginPath(); g.moveTo(bx, wy(j * 60)); g.lineTo(bx + 180 * u, wy(j * 60)); g.stroke(); }
      g.lineWidth = Math.max(2, 2.5 * u);
      for (let i = 0; i < 3; i++) for (let j = 1; j < 5; j++) { g.beginPath(); g.moveTo(bx + i * 60 * u, wy(j * 60)); g.lineTo(bx + (i + 1) * 60 * u, wy(j * 60 - 60)); g.stroke(); }
      // クレーン
      g.lineWidth = Math.max(3, 4 * u);
      g.beginPath(); g.moveTo(wx(-30), wy(0)); g.lineTo(wx(-30), wy(330)); g.lineTo(wx(260), wy(330)); g.stroke();
      g.beginPath(); g.moveTo(wx(160), wy(330)); g.lineTo(wx(160), wy(250)); g.stroke();
      g.fillStyle = B.far; g.fillRect(wx(150), wy(250), 20 * u, 12 * u);
      // コーン
      for (const x of [-48, 250]) {
        g.fillStyle = '#FF6B2C';
        g.beginPath(); g.moveTo(wx(x - 7), wy(0)); g.lineTo(wx(x), wy(26)); g.lineTo(wx(x + 7), wy(0)); g.fill();
        g.fillStyle = '#fff'; g.fillRect(wx(x - 4), wy(14), 8 * u, 4 * u);
      }
    } else if (B.name === 'edge') {
      // ゆがんだ方眼
      g.strokeStyle = 'rgba(80,200,210,0.18)';
      g.lineWidth = 1;
      for (let x = -60; x < 420; x += 20) {
        g.beginPath();
        for (let y = 0; y <= 330; y += 10) {
          const dx = Math.sin(y * 0.03 + x * 0.05) * 6;
          const X = wx(x + dx), Y = wy(y);
          if (y === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
        }
        g.stroke();
      }
      for (let y = 0; y <= 330; y += 20) {
        g.beginPath();
        for (let x = -80; x <= 440; x += 10) {
          const dy = Math.sin(x * 0.03 + y * 0.07) * 5;
          const X = wx(x), Y = wy(y + dy);
          if (x === -80) g.moveTo(X, Y); else g.lineTo(X, Y);
        }
        g.stroke();
      }
      // 浮かぶ定規のかけら
      const frags = [[30, 250, 50, -0.3], [200, 280, 70, 0.25], [120, 200, 40, 0.6], [260, 170, 35, -0.5], [-40, 210, 45, 0.2]];
      for (const [x, y, l, a] of frags) {
        g.save(); g.translate(wx(x), wy(y)); g.rotate(a);
        g.fillStyle = 'rgba(255,210,31,0.22)'; g.fillRect(0, 0, l * u, 7 * u);
        g.fillStyle = 'rgba(27,27,31,0.3)';
        for (let i = 0; i < l; i += 5) g.fillRect(i * u, 0, 1, (i % 10 ? 2 : 4) * u);
        g.restore();
      }
      g.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 40; i++) { const sx = (i * 97.3) % v.W, sy = (i * 53.7) % (v.fy - v.top) + v.top; g.fillRect(sx, sy, 1.5, 1.5); }
    } else if (B.name === 'dojo') {
      // 障子
      g.strokeStyle = 'rgba(107,74,43,0.35)';
      g.lineWidth = Math.max(1.5, 2 * u);
      const cw = 30 * u, ch = 40 * u;
      for (let x = wx(-80); x < v.W; x += cw) { g.beginPath(); g.moveTo(x, v.top); g.lineTo(x, wy(40)); g.stroke(); }
      for (let y = wy(40); y > v.top; y -= ch) { g.beginPath(); g.moveTo(0, y); g.lineTo(v.W, y); g.stroke(); }
      g.fillStyle = B.far;
      g.fillRect(0, wy(40), v.W, 8 * u);
      g.fillRect(0, v.top, v.W, 10 * u);
      // 掛け軸
      const kx = wx(170), ky = wy(270);
      g.fillStyle = '#F9F5EC'; g.fillRect(kx, ky, 40 * u, 110 * u);
      g.strokeStyle = B.far; g.lineWidth = 3; g.strokeRect(kx, ky, 40 * u, 110 * u);
      g.fillStyle = INK;
      g.font = `${Math.max(16, 30 * u)}px ${FONT_D}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('寸', kx + 20 * u, ky + 40 * u);
      g.fillText('心', kx + 20 * u, ky + 78 * u);
    } else if (B.name === 'space') {
      // 星
      for (let i = 0; i < 110; i++) {
        const sx = (i * 137.51) % v.W, sy = ((i * 71.37) % Math.max(1, v.fy - 20)) + 10;
        g.fillStyle = `rgba(255,255,255,${0.3 + (i % 5) * 0.13})`;
        const r = i % 9 === 0 ? 2 : 1.2;
        g.fillRect(sx, sy, r, r);
      }
      // 骨組み
      g.fillStyle = B.far;
      g.fillRect(wx(-75), v.top - 20, 12 * u, v.fy - v.top + 20);
      g.fillRect(wx(300), v.top - 20, 12 * u, v.fy - v.top + 20);
      g.fillRect(0, wy(292), v.W, 9 * u);
      g.fillStyle = 'rgba(120,150,220,0.25)';
      for (let x = -60; x < 360; x += 40) g.fillRect(wx(x), wy(292), 2 * u, 9 * u);
      // 地球が見える丸窓
      const cx = wx(200), cy = wy(205), R0 = 58 * u;
      g.save();
      g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.clip();
      g.fillStyle = '#04061A'; g.fillRect(cx - R0, cy - R0, R0 * 2, R0 * 2);
      const eg = g.createRadialGradient(cx + R0 * 0.5, cy + R0 * 1.1, R0 * 0.2, cx + R0 * 0.5, cy + R0 * 1.1, R0 * 1.25);
      eg.addColorStop(0, '#5FB4FF'); eg.addColorStop(0.75, '#2A6BD1'); eg.addColorStop(0.92, '#8FD0FF'); eg.addColorStop(1, 'rgba(143,208,255,0)');
      g.fillStyle = eg; g.beginPath(); g.arc(cx + R0 * 0.5, cy + R0 * 1.1, R0 * 1.25, 0, 7); g.fill();
      g.fillStyle = 'rgba(90,200,120,0.75)';
      g.beginPath(); g.ellipse(cx + R0 * 0.1, cy + R0 * 0.45, R0 * 0.32, R0 * 0.14, -0.4, 0, 7); g.fill();
      g.beginPath(); g.ellipse(cx + R0 * 0.75, cy + R0 * 0.3, R0 * 0.2, R0 * 0.1, 0.3, 0, 7); g.fill();
      g.fillStyle = '#fff';
      for (let i = 0; i < 12; i++) g.fillRect(cx - R0 + ((i * 37) % (R0 * 2)), cy - R0 + ((i * 23) % R0), 1.4, 1.4);
      g.restore();
      g.strokeStyle = '#8A97C2'; g.lineWidth = Math.max(5, 8 * u);
      g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.stroke();
      g.strokeStyle = '#2E3A66'; g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy, R0 + 4 * u, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.fillStyle = '#C9D2F0'; g.beginPath(); g.arc(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0, 2.2 * u, 0, 7); g.fill(); }
      // 手すりと計器
      g.strokeStyle = 'rgba(180,200,255,0.35)'; g.lineWidth = Math.max(2, 3 * u);
      g.beginPath(); g.moveTo(0, wy(38)); g.lineTo(v.W, wy(38)); g.stroke();
      for (let x = -80; x < 380; x += 60) { g.beginPath(); g.moveTo(wx(x), wy(38)); g.lineTo(wx(x), wy(0)); g.stroke(); }
      g.fillStyle = '#2E3A66'; rr(g, wx(40), wy(140), 70 * u, 44 * u, 6); g.fill();
      for (let i = 0; i < 6; i++) { g.fillStyle = ['#5BE37D', '#FFD21F', '#FF6B6B', '#38E1FF'][i % 4]; g.fillRect(wx(46 + i * 11), wy(128), 6 * u, 4 * u); }
      g.strokeStyle = '#38E1FF'; g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i <= 20; i++) { const X = wx(46 + i * 3), Y = wy(112 + Math.sin(i * 0.9) * 6); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }
      g.stroke();
    }
    // 操作エリア
    if (v.portrait) {
      g.fillStyle = '#18181C';
      g.fillRect(0, v.ctrlTop, v.W, v.H - v.ctrlTop);
    } else {
      g.fillStyle = 'rgba(24,24,28,0.92)';
      g.fillRect(0, v.ctrlTop, v.W, v.H - v.ctrlTop);
    }
    return c;
  }
  function drawBg(ctx, name) {
    const key = `${name}:${Math.round(v.W)}x${Math.round(v.H)}`;
    if (!bgCache[key]) bgCache[key] = buildBg(name);
    ctx.drawImage(bgCache[key], 0, 0, v.W, v.H);
  }

  // ================= 定規の床 =================
  function drawRuler(ctx, b) {
    const u = v.u, y0 = v.fy, rb = v.rb;
    const grd = ctx.createLinearGradient(0, y0, 0, y0 + rb);
    grd.addColorStop(0, '#FFE066');
    grd.addColorStop(1, '#F2B705');
    ctx.fillStyle = grd;
    ctx.fillRect(0, y0, v.W, rb);
    ctx.fillStyle = INK;
    ctx.fillRect(0, y0 - 1, v.W, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, y0 + rb - 3, v.W, 3);
    const noNum = b && b.mods && b.mods.noRuler;
    const scr = b && b.scramble;
    if (b && b.mode === 'eye') {
      text(ctx, '目盛りなし — 目で測れ！', wx(150), y0 + rb * 0.55, U.clamp(rb * 0.34, 10, 14), 'rgba(27,27,31,0.5)', { font: FONT_R, weight: 800 });
      ctx.fillStyle = INK; ctx.fillRect(Math.round(wx(0)), y0, 2, rb * 0.6);
      text(ctx, '0', wx(0) + 4, y0 + rb * 0.76, U.clamp(rb * 0.34, 10, 15), INK, { align: 'left', font: FONT_R, weight: 800 });
      return;
    }
    const step = u >= 3 ? 1 : u >= 1.2 ? 2 : 5;
    const numFs = U.clamp(rb * 0.34, 10, 15);
    const numEvery = [10, 20, 50].find((n) => n * u >= numFs * 1.9 + 2) || 50;
    ctx.fillStyle = INK;
    const xmin = Math.floor((-v.ox / u) / step) * step;
    const xmax = Math.ceil((v.W - v.ox) / u);
    for (let x = Math.max(0, xmin); x <= Math.min(330, xmax); x += step) {
      const X = Math.round(wx(x));
      let h = rb * 0.16;
      if (x % 5 === 0) h = rb * 0.26;
      if (x % 10 === 0) h = rb * 0.42;
      if (x % 50 === 0) h = rb * 0.6;
      ctx.fillRect(X, y0, x % 10 === 0 ? 1.6 : 1, h);
    }
    const slope = b && b.env && b.env.slope;
    if (!noNum) {
      const fs = numFs;
      for (let x = 0; x <= (slope ? slope.x0 - 6 : 320); x += numEvery) {
        let label = x;
        if (scr) label = Math.max(0, Math.round(x * scr.k + scr.off));
        const red = x % 100 === 0 && x > 0;
        text(ctx, String(label), wx(x) + 2, y0 + rb * 0.76, fs, red ? '#D7261E' : INK, { align: 'left', font: FONT_R, weight: 800 });
      }
    } else {
      text(ctx, '目かくし定規', wx(150), y0 + rb * 0.72, U.clamp(rb * 0.32, 10, 14), 'rgba(27,27,31,0.45)', { font: FONT_R, weight: 800 });
    }
    if (scr) {
      ctx.fillStyle = `rgba(140,60,255,${0.12 + 0.08 * Math.sin(b.realT * 20)})`;
      ctx.fillRect(0, y0, v.W, rb);
    }
  }

  // ================= 地形（天井・坂） =================
  function drawCeiling(ctx, b) {
    const c = b.env.ceiling;
    if (!c) return;
    const Y = wy(c);
    ctx.fillStyle = '#2A2E3A';
    ctx.fillRect(0, 0, v.W, Y);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let x = -80; x < 380; x += 40) ctx.fillRect(wx(x), 0, 2, Y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, Y - 16, v.W, 7);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, Y - 9, v.W, 9); ctx.clip();
    ctx.fillStyle = '#FFD21F'; ctx.fillRect(0, Y - 9, v.W, 9);
    ctx.fillStyle = INK;
    for (let x = -20; x < v.W + 20; x += 18) { ctx.beginPath(); ctx.moveTo(x, Y); ctx.lineTo(x + 9, Y); ctx.lineTo(x + 18, Y - 9); ctx.lineTo(x + 9, Y - 9); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = INK; ctx.fillRect(0, Y - 1, v.W, 2);
    text(ctx, `天井 ${c}cm`, Math.max(8, wx(-70)), Y - 27, 13, '#FFD21F', { align: 'left', font: FONT_R, weight: 800 });
  }
  function drawSlope(ctx, b) {
    const sl = b.env.slope;
    if (!sl) return;
    const u = v.u, th = sl.deg * DEG, cs = Math.cos(th), tn = Math.tan(th);
    // 坂は敵が来る 345cm まで。その先は平らな台
    const xe = 345, ye = (xe - sl.x0) * tn;
    const X0 = wx(sl.x0);
    // 坂の先の平らな定規は床でかくす
    ctx.fillStyle = '#3A3F4C';
    ctx.fillRect(X0, v.fy, v.W - X0, v.rb);
    ctx.beginPath(); ctx.moveTo(X0, v.fy); ctx.lineTo(wx(xe), wy(ye)); ctx.lineTo(v.W + 4, wy(ye)); ctx.lineTo(v.W + 4, v.fy + v.rb); ctx.lineTo(X0, v.fy + v.rb); ctx.closePath();
    ctx.fillStyle = '#5A6278'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 2;
    for (let x = sl.x0; x < xe; x += 24) { ctx.beginPath(); ctx.moveTo(wx(x), v.fy + v.rb); ctx.lineTo(wx(x + 40), wy((x - sl.x0) * tn) - 6); ctx.stroke(); }
    ctx.restore();
    // 坂の上の定規（床にそった長さ）
    const rt = v.rb * 0.72;
    const len = ((xe - sl.x0) / cs) * u;
    ctx.save();
    ctx.translate(X0, v.fy);
    ctx.rotate(-th);
    const grd = ctx.createLinearGradient(0, 0, 0, rt);
    grd.addColorStop(0, '#FFE066'); grd.addColorStop(1, '#F2B705');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, len, rt);
    ctx.fillStyle = INK; ctx.fillRect(0, -1, len, 2);
    const step = u >= 3 ? 1 : u >= 1.2 ? 2 : 5;
    const numFs = U.clamp(v.rb * 0.32, 10, 14);
    const numEvery = [10, 20, 50].find((n) => n * u >= numFs * 1.9 + 2) || 50;
    const s0 = Math.ceil(sl.x0 / step) * step;
    for (let sv = s0; (sv - sl.x0) * u < len; sv += step) {
      const X = (sv - sl.x0) * u;
      let h = rt * 0.2;
      if (sv % 5 === 0) h = rt * 0.32;
      if (sv % 10 === 0) h = rt * 0.5;
      ctx.fillRect(X, 0, sv % 10 === 0 ? 1.6 : 1, h);
    }
    if (!b.mods.noRuler) {
      for (let sv = Math.ceil((sl.x0 + 4) / numEvery) * numEvery; (sv - sl.x0) * u < len; sv += numEvery) {
        text(ctx, String(sv), (sv - sl.x0) * u + 2, rt * 0.74, numFs, sv % 100 === 0 ? '#D7261E' : INK, { align: 'left', font: FONT_R, weight: 800 });
      }
    }
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X0, v.fy); ctx.lineTo(wx(xe), wy(ye)); ctx.lineTo(v.W + 4, wy(ye)); ctx.stroke();
  }

  // ================= メジャー（刃） =================
  function bladePath(L, ang, bendFn) {
    const n = Math.max(6, Math.ceil(L / (L > 150 ? 5 : 3)));
    const seg = L / n;
    const pts = [{ x: 0, y: 0, a: ang * DEG }];
    let x = 0, y = 0;
    for (let k = 0; k < n; k++) {
      const s = (k + 0.5) * seg;
      const a = (ang - bendFn(s)) * DEG;
      x += Math.cos(a) * seg;
      y += Math.sin(a) * seg;
      pts.push({ x, y, a });
    }
    return { pts, seg };
  }
  function drawBlade(ctx, b, L, ang, o = {}) {
    const u = v.u;
    const tape = b.tape;
    const skin = o.gold ? MB.DATA.SKINS.gold : b.skin;
    const S = tape.standout;
    const t = b.realT;
    let bend;
    if (o.fold) bend = (s) => (s > S ? Math.min(150, (s - S) * 3) * o.fold : 0);
    else if (tape.whip) bend = (s) => Math.sin(t * 3 + s * 0.04) * (s / Math.max(L, 1)) * (ang > 45 ? 7 : 2);
    else bend = (s) => (s > S && !o.gold ? 0.06 * (s - S) * (s - S) + Math.sin(t * 22) * (s - S) * 0.12 : 0);
    const { pts, seg } = bladePath(L, ang, bend);
    const bw = U.clamp(2.4 * u + 6, 9, 20);
    // 帯
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; const X = wx(p.x), Y = wy(p.y); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; ctx.lineTo(wx(p.x) - Math.sin(p.a) * bw, wy(p.y) - Math.cos(p.a) * bw); }
    ctx.closePath();
    const over = L > S && !o.gold && !o.fold;
    ctx.fillStyle = over ? mix(skin.blade, '#FF5A3C', 0.35 + 0.2 * Math.sin(t * 18)) : skin.blade;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.stroke();
    if (o.gold || b.zone > 0) { ctx.shadowColor = '#FFD21F'; ctx.shadowBlur = o.gold ? 18 : 12; ctx.stroke(); ctx.shadowBlur = 0; }
    // 目盛り
    const at = (s) => {
      const k = Math.min(pts.length - 2, Math.floor(s / seg));
      const f = s / seg - k;
      const a = pts[k], c = pts[k + 1];
      return { x: a.x + (c.x - a.x) * f, y: a.y + (c.y - a.y) * f, a: c.a };
    };
    const tickStep = u >= 2.6 ? 1 : u >= 1.3 ? 2 : 5;
    ctx.beginPath();
    for (let s = tickStep; s < L; s += tickStep) {
      const p = at(s);
      const X = wx(p.x), Y = wy(p.y);
      const nx = -Math.sin(p.a), ny = -Math.cos(p.a);
      const l = s % 10 === 0 ? bw * 0.62 : s % 5 === 0 ? bw * 0.42 : bw * 0.26;
      ctx.moveTo(X, Y);
      ctx.lineTo(X + nx * l, Y + ny * l);
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = skin.tick;
    ctx.stroke();
    // 数字（いつも読める向き）
    const every = 10 * u >= 16 ? 10 : 20 * u >= 16 ? 20 : 50;
    const fs = U.clamp(bw * 0.62, 8, 12);
    const zo = b.zeroOff || 0;
    for (let s = every; s < L - 2; s += every) {
      const p = at(s);
      if (p.y < 15 && ang > 60) continue; // ケースに隠れる
      const nx = -Math.sin(p.a), ny = -Math.cos(p.a);
      const red = s % 50 === 0;
      // 0点ずらし中は、刃の数字もウソになる
      text(ctx, String(s + zo), wx(p.x) + nx * bw * 0.72, wy(p.y) + ny * bw * 0.72, fs, zo ? '#7A3CFF' : red ? skin.num : skin.tick, { font: FONT_R, weight: 800 });
    }
    // 限界の印
    if (S < L + 40 && S < tape.maxLen && !o.gold) {
      const p = at(Math.min(S, L - 0.01));
      if (S <= L) {
        ctx.fillStyle = '#E8322B';
        const X = wx(p.x), Y = wy(p.y);
        ctx.beginPath();
        ctx.arc(X - Math.sin(p.a) * bw * 0.5, Y - Math.cos(p.a) * bw * 0.5, Math.max(2.5, bw * 0.22), 0, 7);
        ctx.fill();
      }
    }
    // 先端のツメ
    const tp = pts[pts.length - 1];
    const TX = wx(tp.x), TY = wy(tp.y);
    ctx.save();
    ctx.translate(TX, TY);
    ctx.rotate(-tp.a);
    ctx.fillStyle = '#5B6370';
    ctx.fillRect(-1, -bw - 1, 4, bw + 5);
    ctx.fillStyle = '#9AA3AE';
    ctx.fillRect(-1, -bw - 1, 2, bw + 5);
    if (o.hook) {
      ctx.strokeStyle = `rgba(255,210,31,${0.6 + 0.4 * Math.sin(t * 16)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(1, 2, bw * 0.8, 0, 7); ctx.stroke();
    }
    ctx.restore();
    return { tip: tp, bw, X: TX, Y: TY };
  }
  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
    const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
    const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return `rgb(${r},${g},${bl})`;
  }

  // ================= プレイヤー =================
  function drawCase(ctx, b, k) {
    const skin = b.skin;
    const x = wx(-18), y = wy(17), w = 18 * v.u, h = 17 * v.u;
    ctx.save();
    if (b.p.guard) { ctx.translate(wx(-9), wy(8)); ctx.rotate(-0.12); ctx.translate(-wx(-9), -wy(8)); }
    rr(ctx, x, y, w, h, 4 * k);
    ctx.fillStyle = skin.case;
    ctx.fill();
    outline(ctx, Math.max(1.5, 1.4 * k));
    ctx.fillStyle = skin.caseDark;
    rr(ctx, x, y + h * 0.72, w, h * 0.28, 3 * k);
    ctx.fill();
    ctx.fillStyle = '#F4F4F4';
    ctx.beginPath();
    ctx.arc(x + w * 0.45, y + h * 0.42, h * 0.22, 0, 7);
    ctx.fill();
    text(ctx, 'M', x + w * 0.45, y + h * 0.43, h * 0.26, skin.caseDark);
    ctx.fillStyle = INK;
    rr(ctx, x + w * 0.62, y - 2.5 * k, w * 0.3, 3.5 * k, 1.5);
    ctx.fill();
    ctx.restore();
  }
  function drawPlayer(ctx, b) {
    const p = b.p, t = b.realT, u = v.u;
    const k = Math.max(u, 0.9) * 1.12;
    const X = wx(-31);
    let Y = wy(0);
    const sw = p.swing && p.state === 'swing';
    let lean = 0;
    if (sw) lean = 0.18 * (1 - p.swing.ang / 90);
    else if (p.state === 'recover') lean = 0.18 * (p.recT / p.recMax);
    if (p.guard) lean = -0.06;
    if (p.hurtT > 0) lean = -0.2 * (p.hurtT / 0.45);
    let jump = 0;
    if (p.winT > 0) jump = Math.abs(Math.sin(p.winT * 6)) * 14 * k;
    const bob = Math.sin(t * 3.2) * 0.8 * k;
    // 影
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(X, Y, 15 * k, 3.5 * k, 0, 0, 7);
    ctx.fill();
    ctx.save();
    ctx.translate(X, Y - jump);
    ctx.rotate(lean);
    // 足
    ctx.fillStyle = '#2E3A59';
    rr(ctx, -9 * k, -14 * k, 7 * k, 14 * k, 3 * k); ctx.fill(); outline(ctx, 1.4);
    rr(ctx, 2 * k, -14 * k, 7 * k, 14 * k, 3 * k); ctx.fill(); outline(ctx, 1.4);
    ctx.fillStyle = '#3B2A20';
    rr(ctx, -10 * k, -4 * k, 9 * k, 4 * k, 2 * k); ctx.fill();
    rr(ctx, 2 * k, -4 * k, 9 * k, 4 * k, 2 * k); ctx.fill();
    // 胴（作業ベスト）
    ctx.fillStyle = '#FF8A1F';
    rr(ctx, -12 * k, -33 * k + bob, 24 * k, 21 * k, 6 * k); ctx.fill(); outline(ctx, 1.6);
    ctx.fillStyle = '#E9F7F7';
    ctx.fillRect(-12 * k, -24 * k + bob, 24 * k, 3 * k);
    // 腕（ケースへ）
    ctx.strokeStyle = '#FFD7B0';
    ctx.lineWidth = 5 * k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4 * k, -28 * k + bob);
    ctx.lineTo(15 * k, -17 * k);
    ctx.stroke();
    // 頭
    const hy = -45 * k + bob;
    ctx.fillStyle = '#FFD7B0';
    ctx.beginPath(); ctx.arc(0, hy, 12 * k, 0, 7); ctx.fill(); outline(ctx, 1.6);
    // 顔
    ctx.fillStyle = INK;
    if (p.state === 'stun') {
      for (const ex of [1, 7]) { ctx.beginPath(); ctx.arc(ex * k, hy + 1 * k, 2 * k, 0, 5.5); ctx.lineWidth = 1.2; ctx.stroke(); }
    } else if (p.hurtT > 0) {
      ctx.lineWidth = 1.6;
      for (const ex of [1, 7]) { ctx.beginPath(); ctx.moveTo((ex - 2) * k, hy - 1 * k); ctx.lineTo((ex + 1.5) * k, hy + 1 * k); ctx.lineTo((ex - 2) * k, hy + 3 * k); ctx.stroke(); }
    } else if (p.winT > 0) {
      ctx.lineWidth = 1.6;
      for (const ex of [1, 7]) { ctx.beginPath(); ctx.arc(ex * k, hy + 2 * k, 2 * k, Math.PI, 0); ctx.stroke(); }
    } else {
      ctx.beginPath(); ctx.ellipse(2 * k, hy + 1 * k, 1.6 * k, 2.3 * k, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(8 * k, hy + 1 * k, 1.6 * k, 2.3 * k, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,120,120,0.5)';
    ctx.beginPath(); ctx.arc(-1 * k, hy + 5 * k, 2.2 * k, 0, 7); ctx.fill();
    // ヘルメット
    ctx.fillStyle = '#FFD21F';
    ctx.beginPath(); ctx.arc(0, hy - 2 * k, 13 * k, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill(); outline(ctx, 1.6);
    rr(ctx, -13 * k, hy - 4 * k, 30 * k, 4 * k, 2 * k); ctx.fill(); outline(ctx, 1.4);
    ctx.fillStyle = '#E8322B';
    rr(ctx, -3 * k, hy - 12 * k, 7 * k, 5 * k, 1.5 * k); ctx.fill();
    ctx.restore();
    // 気絶の星
    if (p.state === 'stun') for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * Math.PI * 2) / 3;
      drawStar(ctx, X + Math.cos(a) * 14 * k, Y - 66 * k + Math.sin(a) * 4 * k, 4 * k, '#FFD21F');
    }
  }
  function drawGuard(ctx, b) {
    const p = b.p, k = v.u;
    if (!p.guard && p.jgT <= 0) return;
    const jg = p.jgT > 0;
    ctx.save();
    ctx.strokeStyle = jg ? 'rgba(120,230,255,0.95)' : 'rgba(120,200,255,0.75)';
    ctx.lineWidth = jg ? 6 : 4;
    ctx.shadowColor = '#7FE0FF';
    ctx.shadowBlur = jg ? 22 : 10;
    ctx.beginPath();
    ctx.arc(wx(-6), wy(28), (jg ? 46 : 40) * k, -1.05, 1.05);
    ctx.stroke();
    ctx.restore();
  }
  function drawStar(ctx, x, y, r, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rr2 = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
    }
    ctx.closePath();
    ctx.fill();
  }

  // ================= 敵 =================
  function eyes(ctx, x, y, r, angry, t, look = -1) {
    for (const dx of [-r * 1.25, r * 1.25]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(x + dx, y, r, r * 1.15, 0, 0, 7); ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(x + dx + look * r * 0.35, y + r * 0.1, r * 0.5, 0, 7); ctx.fill();
    }
    if (angry) {
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, r * 0.4);
      ctx.beginPath();
      ctx.moveTo(x - r * 2.3, y - r * 1.5); ctx.lineTo(x - r * 0.4, y - r * 0.8);
      ctx.moveTo(x + r * 2.3, y - r * 1.5); ctx.lineTo(x + r * 0.4, y - r * 0.8);
      ctx.stroke();
    }
  }
  const SPR = {
    slime(ctx, e, X, Y, W, H, c, t, u) {
      const sq = 1 + Math.sin(t * 6) * 0.05;
      ctx.beginPath();
      ctx.moveTo(X - W / 2, Y);
      ctx.bezierCurveTo(X - W / 2, Y - H * 1.25 * sq, X + W / 2, Y - H * 1.25 * sq, X + W / 2, Y);
      ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(X + W * 0.15, Y - H * 0.7, W * 0.12, H * 0.08, -0.4, 0, 7); ctx.fill();
      eyes(ctx, X - W * 0.12, Y - H * 0.55, Math.max(2, W * 0.1), e.state === 'windup', t);
    },
    hopper(ctx, e, X, Y, W, H, c, t, u) {
      SPR.slime(ctx, e, X, Y, W, H * (e.hopY > 0 ? 1.15 : 0.9), c, t, u);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X, Y - H); ctx.quadraticCurveTo(X + 4 * u, Y - H - 10 * u, X + 8 * u, Y - H - 8 * u); ctx.stroke();
      ctx.fillStyle = '#FFD21F'; ctx.beginPath(); ctx.arc(X + 8 * u, Y - H - 8 * u, 2.5 * u, 0, 7); ctx.fill();
    },
    mini(ctx, e, X, Y, W, H, c, t, u) { SPR.slime(ctx, e, X, Y, W, H, c, t, u); },
    splitter(ctx, e, X, Y, W, H, c, t, u) {
      SPR.slime(ctx, e, X, Y, W, H, c, t, u);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X + W * 0.1, Y - H * 0.95); ctx.lineTo(X + W * 0.02, Y - H * 0.75); ctx.lineTo(X + W * 0.12, Y - H * 0.6); ctx.stroke();
    },
    box(ctx, e, X, Y, W, H, c, t, u, king) {
      rr(ctx, X - W / 2, Y - H, W, H, 3);
      ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(X + W * 0.18, Y - H, W * 0.32, H);
      // フタ
      const open = e.flapOpen ? 1 : 0;
      ctx.fillStyle = mix(c, '#000000', 0.12);
      ctx.save(); ctx.translate(X - W / 2, Y - H); ctx.rotate(-0.35 - open * 0.9);
      ctx.fillRect(0, -3, W * 0.48, 5); ctx.strokeRect(0, -3, W * 0.48, 5); ctx.restore();
      ctx.save(); ctx.translate(X + W / 2, Y - H); ctx.rotate(0.35 + open * 0.9);
      ctx.fillRect(-W * 0.48, -3, W * 0.48, 5); ctx.strokeRect(-W * 0.48, -3, W * 0.48, 5); ctx.restore();
      if (e.flapOpen) {
        ctx.fillStyle = '#FFE58A';
        ctx.shadowColor = '#FFD21F'; ctx.shadowBlur = 16;
        ctx.fillRect(X - W * 0.3, Y - H - 2, W * 0.6, 4);
        ctx.shadowBlur = 0;
      }
      // テープ
      ctx.fillStyle = 'rgba(255,230,150,0.75)'; ctx.fillRect(X - W / 2, Y - H * 0.62, W, H * 0.1);
      eyes(ctx, X - W * 0.2, Y - H * 0.42, Math.max(2.2, W * 0.07), e.state === 'windup', t);
      if (king) {
        ctx.fillStyle = '#FFD21F';
        const cy = Y - H - (e.flapOpen ? 16 : 6) * u;
        ctx.beginPath(); ctx.moveTo(X - 18 * u, cy); ctx.lineTo(X - 18 * u, cy - 14 * u); ctx.lineTo(X - 9 * u, cy - 6 * u); ctx.lineTo(X, cy - 16 * u); ctx.lineTo(X + 9 * u, cy - 6 * u); ctx.lineTo(X + 18 * u, cy - 14 * u); ctx.lineTo(X + 18 * u, cy); ctx.closePath();
        ctx.fill(); outline(ctx, 1.6);
      }
    },
    kingbox(ctx, e, X, Y, W, H, c, t, u) { SPR.box(ctx, e, X, Y, W, H, c, t, u, true); },
    knight(ctx, e, X, Y, W, H, c, t, u) {
      // 胴
      rr(ctx, X - W * 0.3, Y - H * 0.72, W * 0.6, H * 0.6, 5); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = '#5E6675'; ctx.fillRect(X - W * 0.22, Y - H * 0.14, W * 0.14, H * 0.14); ctx.fillRect(X + W * 0.08, Y - H * 0.14, W * 0.14, H * 0.14);
      // くぎの頭
      ctx.fillStyle = '#B9C1CC'; rr(ctx, X - W * 0.42, Y - H, W * 0.84, H * 0.12, 3); ctx.fill(); outline(ctx, 2);
      ctx.fillRect(X - W * 0.08, Y - H * 0.9, W * 0.16, H * 0.2);
      eyes(ctx, X - W * 0.05, Y - H * 0.55, Math.max(2, W * 0.08), e.state === 'windup', t);
      // 盾
      if (e.shieldHp > 0) {
        const sw = e.def.shield.w * u;
        rr(ctx, X - W / 2 - 2, Y - H * 0.85, sw + 2, H * 0.8, 3);
        ctx.fillStyle = '#C9A46A'; ctx.fill(); outline(ctx, 2);
        ctx.fillStyle = '#8A6A3A';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(X - W / 2 + sw / 2, Y - H * (0.75 - i * 0.25), 1.8, 0, 7); ctx.fill(); }
        ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        for (let i = 0; i < 3 - e.shieldHp; i++) { ctx.beginPath(); ctx.moveTo(X - W / 2, Y - H * (0.7 - i * 0.2)); ctx.lineTo(X - W / 2 + sw * 0.7, Y - H * (0.6 - i * 0.2)); ctx.stroke(); }
      }
    },
    fly(ctx, e, X, Y, W, H, c, t, u) {
      const f = Math.sin(t * 40) * 0.5 + 0.5;
      ctx.fillStyle = 'rgba(220,250,255,0.75)';
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(X - W * 0.05, Y - H * 0.5 + s * (4 + f * 6) * u, W * 0.32, H * 0.28, s * 0.3, 0, 7); ctx.fill(); outline(ctx, 1);
        ctx.beginPath(); ctx.ellipse(X + W * 0.2, Y - H * 0.5 + s * (3 + f * 5) * u, W * 0.26, H * 0.22, s * 0.4, 0, 7); ctx.fill(); outline(ctx, 1);
      }
      rr(ctx, X - W / 2, Y - H * 0.75, W, H * 0.5, H * 0.25); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = INK;
      for (let i = 1; i < 6; i++) ctx.fillRect(X - W / 2 + (W / 6) * i, Y - H * 0.75, 1, H * (i % 2 ? 0.15 : 0.25));
      eyes(ctx, X - W * 0.38, Y - H * 0.5, Math.max(2, H * 0.17), e.state === 'windup', t);
    },
    hound(ctx, e, X, Y, W, H, c, t, u) {
      const crouch = e.state === 'aim' ? 0.85 + Math.sin(t * 30) * 0.02 : 1;
      const run = e.state === 'dashing' ? Math.sin(t * 40) * 3 * u : 0;
      ctx.fillStyle = INK;
      for (const lx of [-0.3, -0.1, 0.15, 0.32]) ctx.fillRect(X + W * lx, Y - H * 0.3, 4 * u, H * 0.3 + (lx < 0 ? run : -run));
      rr(ctx, X - W * 0.4, Y - H * crouch, W * 0.85, H * 0.72 * crouch, 6); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X + W * 0.05, Y - H * 0.62 * crouch, H * 0.2, 0, 7); ctx.fill(); outline(ctx, 1.2);
      // 頭
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X - W * 0.4, Y - H * 0.85 * crouch, H * 0.32, 0, 7); ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = mix(c, '#000000', 0.3);
      ctx.beginPath(); ctx.ellipse(X - W * 0.3, Y - H * 1.12 * crouch, 4 * u, 7 * u, 0.5, 0, 7); ctx.fill();
      eyes(ctx, X - W * 0.45, Y - H * 0.88 * crouch, Math.max(1.8, H * 0.08), e.state === 'aim' || e.state === 'dashing', t);
      // しっぽ（テープ）
      ctx.strokeStyle = '#FFD21F'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(X + W * 0.45, Y - H * 0.6); ctx.quadraticCurveTo(X + W * 0.7, Y - H * (0.9 + Math.sin(t * 12) * 0.2), X + W * 0.6, Y - H * 1.1); ctx.stroke();
    },
    thrower(ctx, e, X, Y, W, H, c, t, u) {
      rr(ctx, X - W * 0.35, Y - H * 0.7, W * 0.7, H * 0.7, 6); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = '#FFD7B0'; ctx.beginPath(); ctx.arc(X, Y - H * 0.82, W * 0.3, 0, 7); ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = '#4A4A55'; rr(ctx, X - W * 0.36, Y - H * 1.02, W * 0.72, H * 0.1, 3); ctx.fill();
      eyes(ctx, X - W * 0.08, Y - H * 0.82, Math.max(1.8, W * 0.07), e.state === 'throwWind', t);
      const arm = e.state === 'throwWind' ? -1.2 + (e.st / 0.4) * 2 : 0.3;
      ctx.save(); ctx.translate(X - W * 0.2, Y - H * 0.55); ctx.rotate(arm);
      ctx.fillStyle = '#9AA3AE'; ctx.fillRect(-2, -14 * u, 4, 14 * u); ctx.restore();
    },
    ninja(ctx, e, X, Y, W, H, c, t, u) {
      ctx.strokeStyle = '#E8322B'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(X + W * 0.2, Y - H * 0.78); ctx.quadraticCurveTo(X + W * 0.9, Y - H * (0.8 + Math.sin(t * 9) * 0.1), X + W * 1.3, Y - H * 0.6); ctx.stroke();
      rr(ctx, X - W / 2, Y - H, W, H, W * 0.4); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = '#FFD7B0'; rr(ctx, X - W * 0.42, Y - H * 0.8, W * 0.7, H * 0.14, 3); ctx.fill();
      ctx.fillStyle = INK;
      const ey = Y - H * 0.73;
      ctx.fillRect(X - W * 0.32, ey - 1, W * 0.14, 2.5); ctx.fillRect(X - W * 0.05, ey - 1, W * 0.14, 2.5);
      if (e.state === 'rush' || e.state === 'windup') { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X + W * 0.6, Y - H * (0.2 + i * 0.2)); ctx.lineTo(X + W * 1.6, Y - H * (0.2 + i * 0.2)); ctx.stroke(); } }
    },
    turtle(ctx, e, X, Y, W, H, c, t, u) {
      ctx.fillStyle = '#9BCB6E';
      const hx = X - W / 2 - 2 * u + Math.sin(t * 3) * 1.5 * u;
      ctx.beginPath(); ctx.ellipse(hx, Y - H * 0.5, W * 0.13, H * 0.22, 0, 0, 7); ctx.fill(); outline(ctx, 2);
      eyes(ctx, hx - 2 * u, Y - H * 0.55, Math.max(1.6, H * 0.06), e.state === 'windup', t);
      ctx.fillStyle = INK; for (const lx of [-0.3, 0.25]) ctx.fillRect(X + W * lx, Y - 6 * u, 6 * u, 6 * u);
      ctx.beginPath(); ctx.ellipse(X + W * 0.05, Y - H * 0.35, W * 0.45, H * 0.65, 0, Math.PI, 0); ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(X + W * (0.05 + i * 0.22), Y - H * 0.35); ctx.lineTo(X + W * (0.05 + i * 0.16), Y - H * 0.85); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(X - W * 0.3, Y - H * 0.42, W * 0.7, 2);
    },
    bomb(ctx, e, X, Y, W, H, c, t, u) {
      const hot = e.state === 'fuse' && Math.sin(t * 40) > 0;
      rr(ctx, X - W / 2, Y - H, W, H, 4); ctx.fillStyle = hot ? '#FFFFFF' : c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = INK; ctx.fillRect(X - W / 2, Y - H * 0.55, W, H * 0.12);
      text(ctx, '!', X + W * 0.25, Y - H * 0.28, H * 0.4, '#FFD21F');
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X, Y - H); ctx.quadraticCurveTo(X + 6 * u, Y - H - 10 * u, X + 2 * u, Y - H - 14 * u); ctx.stroke();
      drawStar(ctx, X + 2 * u, Y - H - 15 * u, (3 + Math.sin(t * 30)) * u, '#FF9F0A');
      eyes(ctx, X - W * 0.12, Y - H * 0.75, Math.max(1.8, W * 0.08), true, t);
    },
    healer(ctx, e, X, Y, W, H, c, t, u) {
      rr(ctx, X - W / 2, Y - H * 0.8, W, H * 0.8, 6); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = '#FF8A1F'; rr(ctx, X - W * 0.22, Y - H, W * 0.44, H * 0.22, 3); ctx.fill(); outline(ctx, 1.6);
      ctx.fillStyle = '#FFE0B8'; rr(ctx, X - W * 0.4, Y - H * 0.58, W * 0.8, H * 0.24, 2); ctx.fill();
      text(ctx, 'のり', X, Y - H * 0.46, Math.max(8, H * 0.14), '#C2410C', { font: FONT_R, weight: 800 });
      eyes(ctx, X - W * 0.1, Y - H * 0.7, Math.max(1.8, W * 0.07), false, t);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X - W * 0.1, Y - H * (1.05 + ((t * 0.8) % 1) * 0.3), 3 * u, 0, 7); ctx.fill();
    },
    spring(ctx, e, X, Y, W, H, c, t, u) {
      const s = 1 + Math.sin(e.t * e.def.freq * 2) * 0.12;
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) { const yy = Y - (H * 0.55 * s * i) / 8; ctx.lineTo(X + (i % 2 ? W * 0.35 : -W * 0.35), yy); }
      ctx.stroke();
      ctx.strokeStyle = c; ctx.lineWidth = 1.8; ctx.stroke();
      const hy = Y - H * 0.55 * s;
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X, hy - H * 0.22, H * 0.25, 0, 7); ctx.fill(); outline(ctx, 2);
      eyes(ctx, X - W * 0.1, hy - H * 0.24, Math.max(1.8, W * 0.08), e.state === 'windup', t);
    },
    nogisu(ctx, e, X, Y, W, H, c, t, u) {
      // 本尺
      const bx = X + W * 0.05;
      rr(ctx, bx - W * 0.12, Y - H, W * 0.24, H, 3); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = INK; for (let i = 0; i < 20; i++) ctx.fillRect(bx - W * 0.12, Y - H + (H / 20) * i, i % 5 ? 4 : 8, 1);
      // アゴ
      const open = e.jaw || 0;
      const reach = e.state === 'clamp' ? Math.max(0, (e.x - e.w / 2 - 4)) * u * (1 - Math.min(1, e.st / 0.5)) * 0.9 : 0;
      ctx.fillStyle = '#D5DCE5';
      const jy1 = Y - H * 0.78 - open * 10 * u, jy2 = Y - H * 0.42 + open * 10 * u;
      for (const jy of [jy1, jy2]) {
        ctx.beginPath(); ctx.moveTo(bx, jy); ctx.lineTo(bx - W * 0.55 - reach, jy); ctx.lineTo(bx - W * 0.6 - reach, jy + (jy === jy1 ? 10 : -10) * u); ctx.lineTo(bx, jy + (jy === jy1 ? 12 : -12) * u); ctx.closePath();
        ctx.fill(); outline(ctx, 2);
      }
      // スライダー（顔）
      rr(ctx, bx - W * 0.25, Y - H * 0.7, W * 0.5, H * 0.3, 5); ctx.fillStyle = '#8D99A8'; ctx.fill(); outline(ctx, 2);
      eyes(ctx, bx - W * 0.05, Y - H * 0.56, Math.max(2.2, W * 0.06), e.state !== 'walk', t);
      // かぶと
      ctx.fillStyle = '#B3261E'; ctx.beginPath(); ctx.moveTo(bx - W * 0.2, Y - H); ctx.lineTo(bx, Y - H - 16 * u); ctx.lineTo(bx + W * 0.2, Y - H); ctx.closePath(); ctx.fill(); outline(ctx, 1.6);
    },
    genki(ctx, e, X, Y, W, H, c, t, u) {
      const fl = Math.sin(t * 2) * 4 * u;
      const y0 = Y - 10 * u + fl;
      ctx.save();
      ctx.shadowColor = '#E7F9FF'; ctx.shadowBlur = 20;
      // X 字断面の柱
      rr(ctx, X - W * 0.18, y0 - H, W * 0.36, H, 3); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#B7B1A2';
      ctx.fillRect(X - W * 0.5, y0 - H * 0.92, W, H * 0.06);
      ctx.fillRect(X - W * 0.5, y0 - H * 0.14, W, H * 0.06);
      ctx.strokeRect(X - W * 0.5, y0 - H * 0.92, W, H * 0.06);
      ctx.strokeRect(X - W * 0.5, y0 - H * 0.14, W, H * 0.06);
      ctx.restore();
      ctx.fillStyle = INK;
      for (let i = 0; i < 10; i++) ctx.fillRect(X - W * 0.18, y0 - H * 0.86 + (H * 0.7 / 10) * i, i % 5 ? 4 : 9, 1);
      eyes(ctx, X, y0 - H * 0.75, Math.max(2.4, W * 0.07), e.state !== 'walk' || e.phase > 1, t);
      if (e.phase >= 2) {
        ctx.strokeStyle = `rgba(160,90,255,${0.4 + 0.3 * Math.sin(t * 10)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(X, y0 - H * 0.5, W * 0.8, H * 0.6, t, 0, 7); ctx.stroke();
      }
    },
    ukisura(ctx, e, X, Y, W, H, c, t, u) {
      // ふわふわの輪
      ctx.strokeStyle = 'rgba(210,190,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(X, Y + 4 * u + Math.sin(t * 4) * 1.5 * u, W * 0.58, H * 0.16, 0, 0, 7); ctx.stroke();
      SPR.slime(ctx, e, X, Y, W, H, c, t, u);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(X, Y - H * 0.55, W * 0.62, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X + W * 0.05, Y - H * 0.98); ctx.lineTo(X + W * 0.14, Y - H - 8 * u); ctx.stroke();
      drawStar(ctx, X + W * 0.14, Y - H - 9 * u, 3.5 * u, '#FFE58A');
    },
    drone(ctx, e, X, Y, W, H, c, t, u) {
      const cy = Y - H * 0.5;
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(X - W * 0.5, cy - H * 0.45); ctx.lineTo(X + W * 0.5, cy - H * 0.45); ctx.stroke();
      ctx.fillStyle = 'rgba(225,240,255,0.75)';
      for (const sx of [-1, 1]) {
        const rw = W * 0.3 * (0.55 + 0.45 * Math.abs(Math.sin(t * 31 + sx)));
        ctx.beginPath(); ctx.ellipse(X + sx * W * 0.5, cy - H * 0.62, rw, 2.4 * u, 0, 0, 7); ctx.fill(); outline(ctx, 1);
      }
      rr(ctx, X - W * 0.36, cy - H * 0.38, W * 0.72, H * 0.86, 5); ctx.fillStyle = c; ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = INK; for (let i = 0; i < 6; i++) ctx.fillRect(X - W * 0.02 + i * W * 0.05, cy + H * 0.22, 1, i % 2 ? 2 : 4);
      const charging = e.state === 'aimShot' && e.st < 0.9;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(X - W * 0.2, cy + H * 0.02, H * 0.3, 0, 7); ctx.fill();
      ctx.save();
      if (charging) { ctx.shadowColor = '#FF3B30'; ctx.shadowBlur = 14; }
      ctx.fillStyle = charging ? '#FF3B30' : '#7FE0FF';
      ctx.beginPath(); ctx.arc(X - W * 0.2, cy + H * 0.02, H * (charging ? 0.2 : 0.15), 0, 7); ctx.fill();
      ctx.restore();
    },
    zeroking(ctx, e, X, Y, W, H, c, t, u) {
      const zo = e.zo || 0;
      const bh = H * 0.6, by = Y - bh;
      ctx.save();
      if (zo) { ctx.shadowColor = '#B79CFF'; ctx.shadowBlur = 24; }
      // ケースの体
      rr(ctx, X - W / 2, by, W, bh, 14 * u); ctx.fillStyle = c; ctx.fill();
      ctx.restore();
      rr(ctx, X - W / 2, by, W, bh, 14 * u); outline(ctx, 2.5);
      ctx.fillStyle = mix(c, '#000000', 0.3); rr(ctx, X - W / 2, Y - bh * 0.2, W, bh * 0.2, 10 * u); ctx.fill();
      // 出てくるテープとツメ
      ctx.fillStyle = '#FFD21F'; ctx.fillRect(X - W / 2 - 20 * u, Y - bh * 0.17, 20 * u, 6 * u); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(X - W / 2 - 20 * u, Y - bh * 0.17, 20 * u, 6 * u);
      ctx.fillStyle = INK; for (let i = 0; i < 6; i++) ctx.fillRect(X - W / 2 - 19 * u + i * 3 * u, Y - bh * 0.17, 1, i % 2 ? 2 : 3);
      ctx.fillStyle = '#5B6370'; ctx.fillRect(X - W / 2 - 22 * u, Y - bh * 0.17 - 2 * u, 3 * u, 10 * u);
      // 0 の文字盤
      const dx = X + W * 0.06, dy = by + bh * 0.52, dr = W * 0.27;
      ctx.fillStyle = '#F4F1FF'; ctx.beginPath(); ctx.arc(dx, dy, dr, 0, 7); ctx.fill(); outline(ctx, 2);
      ctx.strokeStyle = 'rgba(27,27,31,0.5)'; ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + t * (zo ? 3 : 0.3); ctx.beginPath(); ctx.moveTo(dx + Math.cos(a) * dr * 0.78, dy + Math.sin(a) * dr * 0.78); ctx.lineTo(dx + Math.cos(a) * dr * 0.92, dy + Math.sin(a) * dr * 0.92); ctx.stroke(); }
      text(ctx, zo ? U.signed(zo) : '0', dx, dy + 1, dr * (zo ? 0.78 : 1.25), zo ? '#7A3CFF' : INK);
      // 頭
      const hy = by - H * 0.12;
      ctx.fillStyle = mix(c, '#FFFFFF', 0.25);
      ctx.beginPath(); ctx.ellipse(X, by + 2 * u, W * 0.4, H * 0.16, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); outline(ctx, 2);
      eyes(ctx, X - W * 0.08, hy + H * 0.06, Math.max(2.4, W * 0.07), e.state !== 'walk' || e.phase > 1, t);
      // 王冠
      const cyy = by - H * 0.15;
      ctx.fillStyle = '#FFD21F';
      ctx.beginPath();
      ctx.moveTo(X - 20 * u, cyy); ctx.lineTo(X - 22 * u, cyy - 16 * u); ctx.lineTo(X - 10 * u, cyy - 7 * u); ctx.lineTo(X, cyy - 20 * u);
      ctx.lineTo(X + 10 * u, cyy - 7 * u); ctx.lineTo(X + 22 * u, cyy - 16 * u); ctx.lineTo(X + 20 * u, cyy); ctx.closePath();
      ctx.fill(); outline(ctx, 1.6);
      ctx.fillStyle = '#E8322B'; ctx.beginPath(); ctx.arc(X, cyy - 6 * u, 2.6 * u, 0, 7); ctx.fill();
      if (e.phase >= 2) {
        ctx.strokeStyle = `rgba(183,156,255,${0.35 + 0.3 * Math.sin(t * 9)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(X, Y - H * 0.45, W * 0.85, H * 0.55, -t * 0.8, 0, 7); ctx.stroke();
      }
    },
    rival(ctx, e, X, Y, W, H, c, t, u) {
      const s = H / 58;
      const bob = e.state === 'walk' ? Math.sin(t * 7) * 0.8 * s : 0;
      ctx.fillStyle = '#26324A';
      rr(ctx, X - 8 * s, Y - 17 * s, 7 * s, 17 * s, 3 * s); ctx.fill(); outline(ctx, 1.4);
      rr(ctx, X + 1 * s, Y - 17 * s, 7 * s, 17 * s, 3 * s); ctx.fill(); outline(ctx, 1.4);
      ctx.fillStyle = '#1B1B1F';
      rr(ctx, X - 10 * s, Y - 4 * s, 9 * s, 4 * s, 2 * s); ctx.fill();
      rr(ctx, X + 1 * s, Y - 4 * s, 9 * s, 4 * s, 2 * s); ctx.fill();
      // ベスト
      ctx.fillStyle = c;
      rr(ctx, X - 12 * s, Y - 38 * s + bob, 24 * s, 22 * s, 6 * s); ctx.fill(); outline(ctx, 1.6);
      ctx.fillStyle = '#E9F7F7'; ctx.fillRect(X - 12 * s, Y - 29 * s + bob, 24 * s, 3 * s);
      // 腕とケース（左手に青いメジャー）
      ctx.strokeStyle = '#F5C9A0'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X - 4 * s, Y - 33 * s + bob); ctx.lineTo(X - 14 * s, Y - 18 * s); ctx.stroke();
      ctx.fillStyle = '#1F5FBF';
      rr(ctx, X - 23 * s, Y - 24 * s, 12 * s, 11 * s, 3 * s); ctx.fill(); outline(ctx, 1.4);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X - 17 * s, Y - 19 * s, 2.6 * s, 0, 7); ctx.fill();
      // 頭
      const hy = Y - 49 * s + bob;
      ctx.fillStyle = '#F5C9A0';
      ctx.beginPath(); ctx.arc(X, hy, 10.5 * s, 0, 7); ctx.fill(); outline(ctx, 1.6);
      // 髪（とがった前髪）とハチマキ
      ctx.fillStyle = '#22283A';
      ctx.beginPath();
      ctx.moveTo(X - 11 * s, hy - 1 * s);
      ctx.lineTo(X - 14 * s, hy - 9 * s); ctx.lineTo(X - 7 * s, hy - 8 * s);
      ctx.lineTo(X - 6 * s, hy - 15 * s); ctx.lineTo(X + 1 * s, hy - 10 * s);
      ctx.lineTo(X + 5 * s, hy - 16 * s); ctx.lineTo(X + 8 * s, hy - 9 * s);
      ctx.lineTo(X + 14 * s, hy - 10 * s); ctx.lineTo(X + 11 * s, hy - 1 * s);
      ctx.closePath(); ctx.fill(); outline(ctx, 1.4);
      ctx.fillStyle = '#FFD21F'; ctx.fillRect(X - 10.5 * s, hy - 5 * s, 21 * s, 3 * s);
      ctx.fillStyle = '#FFD21F'; ctx.beginPath(); ctx.moveTo(X + 10 * s, hy - 4 * s); ctx.lineTo(X + 18 * s, hy - 7 * s + Math.sin(t * 9) * 2 * s); ctx.lineTo(X + 17 * s, hy - 1 * s + Math.sin(t * 9) * 2 * s); ctx.closePath(); ctx.fill();
      const surprised = e.state === 'open' || e.stun > 0.05;
      eyes(ctx, X - 3 * s, hy + 1 * s, 2.1 * s, !surprised, t, -1);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (surprised) ctx.arc(X - 3 * s, hy + 6 * s, 1.8 * s, 0, 7);
      else { ctx.moveTo(X - 6 * s, hy + 6 * s); ctx.quadraticCurveTo(X - 3 * s, hy + 7.5 * s, X, hy + 5.5 * s); }
      ctx.stroke();
    },
    mato(ctx, e, X, Y, W, H, c, t, u) {
      ctx.fillStyle = '#9A6A3E';
      rr(ctx, X - 2.5 * u, Y - H * 0.78, 5 * u, H * 0.78, 2); ctx.fill(); outline(ctx, 1.4);
      rr(ctx, X - 9 * u, Y - 3 * u, 18 * u, 3 * u, 2); ctx.fill(); outline(ctx, 1.4);
      const R0 = W * 0.75;
      ctx.fillStyle = '#F4F1E8';
      ctx.beginPath(); ctx.arc(X, Y - H * 0.78, R0, 0, 7); ctx.fill(); outline(ctx, 2);
      ctx.strokeStyle = '#E8322B'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X, Y - H * 0.78, R0 * 0.66, 0, 7); ctx.stroke();
      if (e.n) text(ctx, `${e.n}本目`, X, Y - H * 0.78 - R0 - 10, 12, '#fff', { font: FONT_R, weight: 800, stroke: INK, strokeW: 3 });
    },
    matoFly(ctx, e, X, Y, W, H, c, t, u) {
      ctx.strokeStyle = 'rgba(27,27,31,0.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.quadraticCurveTo(X + Math.sin(t * 2) * 6, (Y + v.fy) / 2, X, v.fy); ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(X, Y - H * 0.5, W * 0.5, H * 0.55, 0, 0, 7); ctx.fill(); outline(ctx, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(X - W * 0.18, Y - H * 0.72, W * 0.1, H * 0.14, -0.5, 0, 7); ctx.fill();
      if (e.n) text(ctx, `${e.n}本目`, X, Y - H * 1.25 - 8, 12, '#fff', { font: FONT_R, weight: 800, stroke: INK, strokeW: 3 });
    },
  };

  function drawWeak(ctx, X, Y, r, t, real = true) {
    const pulse = 1 + Math.sin(t * 8) * 0.08;
    const R0 = Math.max(4.5, r * v.u) * pulse;
    ctx.save();
    if (real) { ctx.shadowColor = '#FF3B30'; ctx.shadowBlur = 8; }
    ctx.fillStyle = '#E8322B';
    ctx.beginPath(); ctx.arc(X, Y, R0, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(X, Y, R0 * 0.66, 0, 7); ctx.fill();
    ctx.fillStyle = '#E8322B';
    ctx.beginPath(); ctx.arc(X, Y, R0 * 0.33, 0, 7); ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.arc(X, Y, R0, 0, 7); ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(ctx, b, e) {
    const u = v.u, t = b.realT;
    const W = e.w * u, H = e.h * u;
    let X = wx(e.x), Y = wy(e.y + (e.hopY || 0));
    if (e.state === 'windup' || e.state === 'fuse' || e.state === 'jawOpen') X += Math.sin(t * 60) * 1.5;
    if (e.def.fly) Y += H * 0.5;
    if (e.dead) {
      const k = Math.max(0, e.dying / 0.5);
      ctx.globalAlpha = k;
      Y -= (1 - k) * 20;
    }
    // 影
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(wx(e.x), wy(e.def.fly ? b.gnd(e.x) : e.y), W * 0.45, Math.max(2, 3 * u), 0, 0, 7); ctx.fill();
    const col = e.flash > 0 ? '#FFFFFF' : e.def.color;
    e.zo = b.zeroOff;
    (SPR[e.id] || SPR.slime)(ctx, e, X, Y, W, H, col, t, u);
    ctx.globalAlpha = 1;
    if (e.dead) return;
    // しばり（布メジャー）
    if (e.bound > 0) {
      ctx.strokeStyle = '#FFD21F'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(X - W * 0.55, Y - H * (0.25 + i * 0.25)); ctx.lineTo(X + W * 0.55, Y - H * (0.35 + i * 0.25)); ctx.stroke(); }
    }
    // 急所
    const ws = b.activeWeak(e);
    for (const w of ws) {
      const wxp = e.def.fly ? X : wx(e.x + w.ox);
      const wyp = e.def.fly ? Y - H * 0.5 : wy(e.y + e.h * (w.oy != null ? w.oy : 0.5) + (e.hopY || 0)) + (e.def.beh === 'genki' ? Math.sin(t * 2) * 4 * u - 10 * u : 0);
      drawWeak(ctx, wxp, wyp, w.r, t, true);
    }
    if (e.decoys) for (const d of e.decoys) drawWeak(ctx, wx(e.x + d), wy(e.y + e.h * 0.6) + Math.sin(t * 2) * 4 * u - 10 * u, e.weak[0].r, t + 1, false);
    // 予備動作の「！」
    if (e.state === 'windup' || e.state === 'fuse' || e.state === 'jawOpen' || e.state === 'aim' || e.state === 'throwWind' || e.state === 'yankWind' || (e.state === 'aimShot' && e.st < 0.9)) {
      const yy = Y - H - (e.def.fly ? H * 0.2 : 0) - 14 - (e.def.beh === 'rival' ? 30 : 0);
      const big = e.state === 'windup' || e.state === 'fuse' || e.state === 'jawOpen' || e.state === 'yankWind';
      text(ctx, '!', X, yy - (big ? 6 : 0), big ? 26 : 18, big ? '#FF3B30' : '#FFB020', { stroke: '#fff', strokeW: 5 });
    }
    if (e.stun > 0.05 && !e.bound) for (let i = 0; i < 2; i++) {
      const a = t * 6 + i * Math.PI;
      drawStar(ctx, X + Math.cos(a) * W * 0.35, Y - H - 6 + Math.sin(a) * 3, 4, '#FFD21F');
    }
    if (e.def.beh === 'rival') drawRivalTape(ctx, b, e, X, Y, W, H);
    // HP（パズルは●）
    if (e.pips) drawPips(ctx, e, X, Y - H - (e.def.fly ? H * 0.2 : 0) - 12);
    else if (e.hp < e.maxHp && !e.def.boss) {
      const bw = Math.max(26, W * 0.9), bh = 4;
      const bx = X - bw / 2, by = Y - H - (e.def.fly ? H * 0.2 : 0) - 8;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#5BE37D'; ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }
  }

  // パズルの体力「●」
  function drawPips(ctx, e, X, Y) {
    const n = e.maxHp, r = 5.5, gap = 3;
    const w = n * r * 2 + (n - 1) * gap;
    ctx.fillStyle = 'rgba(27,27,31,0.82)';
    rr(ctx, X - w / 2 - 5, Y - r - 4, w + 10, r * 2 + 8, r + 4); ctx.fill();
    let x = X - w / 2 + r;
    for (let i = 0; i < n; i++) {
      ctx.beginPath(); ctx.arc(x, Y, r, 0, 7);
      ctx.fillStyle = i < e.hp ? '#FF3B30' : '#4A4A55'; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff'; ctx.stroke();
      x += r * 2 + gap;
    }
  }
  // ライバルのメジャー：立てる → キミへ振り下ろす。頭の上に長さ
  function drawRivalTape(ctx, b, e, X, Y, W, H) {
    const u = v.u, t = b.realT;
    const L = Math.max(8, e.rl || 20);
    const hx = e.x - e.w / 2 - 1, hy = e.y + 16;
    let ang = 90;
    if (e.state === 'strike') ang = 90 + 90 * U.easeInQuad(Math.min(1, e.st / 0.16));
    else if (e.state === 'open') ang = 180;
    if (ang > 150) ang += ((Math.asin(Math.min(1, hy / L)) * 180) / Math.PI) * ((ang - 150) / 30);
    const a = ang * DEG;
    const bw = U.clamp(2 * u + 5, 7, 15);
    const dx = Math.cos(a), dy = -Math.sin(a); // 画面上の向き
    const nx = -dy * bw, ny = dx * bw; // 本体側へ帯の幅
    const x0 = wx(hx), y0 = wy(hy), x1 = x0 + dx * L * u, y1 = y0 + dy * L * u;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1 + nx, y1 + ny); ctx.lineTo(x0 + nx, y0 + ny); ctx.closePath();
    ctx.fillStyle = '#E3EEFF'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
    const step = u >= 2.6 ? 2 : 5;
    ctx.beginPath();
    for (let s = step; s < L; s += step) {
      const px = x0 + dx * s * u, py = y0 + dy * s * u;
      const l = s % 10 === 0 ? 0.6 : 0.3;
      ctx.moveTo(px, py); ctx.lineTo(px + nx * l, py + ny * l);
    }
    ctx.lineWidth = 1; ctx.strokeStyle = '#1F3A66'; ctx.stroke();
    const every = 10 * u >= 16 ? 10 : 20 * u >= 16 ? 20 : 50;
    for (let s = every; s < L - 3; s += every) text(ctx, String(s), x0 + dx * s * u + nx * 1.25, y0 + dy * s * u + ny * 1.25, U.clamp(bw * 0.62, 8, 11), s % 50 === 0 ? '#E8322B' : '#1F3A66', { font: FONT_R, weight: 800 });
    ctx.fillStyle = '#5B6370'; ctx.beginPath(); ctx.arc(x1, y1, Math.max(2.5, bw * 0.3), 0, 7); ctx.fill();
    // 頭の上の長さ（キミまでの距離とくらべる）
    const show = e.state === 'ready' || e.state === 'windup' || e.state === 'strike' || e.state === 'open' || L > 26;
    if (!show || e.dead) return;
    const by = Y - H - 26;
    const label = String(Math.round(L));
    const fs = 20;
    ctx.font = `${fs}px ${FONT_D}`;
    const tw = ctx.measureText(label).width + 34;
    const hot = e.state === 'windup' || e.state === 'strike';
    ctx.fillStyle = 'rgba(27,27,31,0.92)';
    rr(ctx, X - tw / 2, by - 15, tw, 30, 10); ctx.fill();
    ctx.lineWidth = hot ? 3 : 2;
    ctx.strokeStyle = hot ? `rgba(255,59,48,${0.6 + 0.4 * Math.sin(t * 20)})` : '#4FB3FF';
    ctx.stroke();
    ctx.fillStyle = 'rgba(27,27,31,0.92)';
    ctx.beginPath(); ctx.moveTo(X - 6, by + 15); ctx.lineTo(X + 6, by + 15); ctx.lineTo(X, by + 22); ctx.closePath(); ctx.fill();
    text(ctx, label, X - 8, by + 1, fs, '#FFD21F');
    text(ctx, 'cm', X + tw / 2 - 16, by + 4, 11, '#C8CBD2', { font: FONT_R, weight: 800 });
    if (e.state === 'open') text(ctx, 'スキあり！', X, by - 26, 15, '#FFB020', { stroke: INK, strokeW: 4 });
  }

  // ================= 飛び道具 =================
  function drawProj(ctx, b, pj) {
    const u = v.u;
    if (pj.kind === 'beam' && pj.laser) {
      const x0 = wx(2), y0 = wy(30), x1 = wx(pj.x), y1 = wy(pj.y);
      ctx.save();
      if (pj.t < pj.warn) {
        ctx.strokeStyle = `rgba(255,59,48,${0.35 + 0.35 * Math.sin(pj.t * 30)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x0, y0); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = '#FF3B30'; ctx.lineWidth = 7 * Math.max(0.7, v.u);
        ctx.shadowColor = '#FF3B30'; ctx.shadowBlur = 18; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x0, y0); ctx.stroke();
        ctx.shadowBlur = 0; ctx.strokeStyle = '#FFF2F0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x0, y0); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    if (pj.kind === 'beam') {
      const a = pj.t < pj.warn ? 0.25 + 0.25 * Math.sin(pj.t * 30) : 1;
      ctx.fillStyle = pj.t < pj.warn ? `rgba(255,59,48,${a})` : 'rgba(255,240,180,0.95)';
      const hgt = pj.t < pj.warn ? 3 : 14 * u;
      ctx.fillRect(wx(0), wy(40) - hgt / 2, wx(pj.x) - wx(0), hgt);
      if (pj.t >= pj.warn) { ctx.shadowColor = '#FFD21F'; ctx.shadowBlur = 20; ctx.fillRect(wx(0), wy(40) - hgt / 2, wx(pj.x) - wx(0), hgt); ctx.shadowBlur = 0; }
      return;
    }
    if (pj.kind === 'bar') {
      if (pj.t < pj.warn) {
        ctx.fillStyle = `rgba(255,59,48,${0.3 + 0.3 * Math.sin(pj.t * 25)})`;
        ctx.beginPath(); ctx.ellipse(wx(pj.x), wy(0), 22 * u, 5 * u, 0, 0, 7); ctx.fill();
        text(ctx, '↓', wx(pj.x), wy(90), 22, '#FF3B30', { stroke: '#fff', strokeW: 4 });
        return;
      }
      ctx.save(); ctx.translate(wx(pj.x), wy(pj.y));
      rr(ctx, -22 * u, -5 * u, 44 * u, 10 * u, 2); ctx.fillStyle = '#D9D4C7'; ctx.fill(); outline(ctx, 2);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(wx(pj.x), wy(pj.y));
    ctx.rotate(pj.rot);
    ctx.fillStyle = pj.reflected ? '#FFD21F' : '#B8C0CA';
    rr(ctx, -6 * u, -2 * u, 12 * u, 4 * u, 1); ctx.fill(); outline(ctx, 1.2);
    ctx.fillRect(-8 * u, -4 * u, 3 * u, 8 * u);
    ctx.restore();
  }

  // ================= パーティクル・ポップ =================
  function drawParts(ctx, b) {
    for (const p of b.parts) {
      const k = Math.max(0, p.life / p.max);
      const X = wx(p.x), Y = wy(p.y);
      ctx.globalAlpha = Math.min(1, k * 1.5);
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 3 * k + 1;
        ctx.beginPath(); ctx.ellipse(X, Y, p.size * v.u * (1.4 - k), p.size * v.u * (1.4 - k) * (p.y === 0 ? 0.3 : 1), 0, 0, 7); ctx.stroke();
      } else if (p.kind === 'dust') {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(X + s * (1 - k) * 16, Y - 3, (1 - k) * 6 + 2, 0, 7); ctx.fill(); }
      } else if (p.kind === 'star') drawStar(ctx, X, Y, p.size, p.color);
      else if (p.kind === 'heal') text(ctx, '+', X, Y, 14, p.color, { stroke: '#fff', strokeW: 3 });
      else {
        ctx.save(); ctx.translate(X, Y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.kind === 'spark' ? p.size / 2.5 : p.size);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
  const POP = {
    dmg: [18, '#fff'], 'q-oshii': [28, '#FF8A1F'], 'q-perfect': [30, '#FF3B30'], 'q-just': [24, '#FF9F0A'], 'q-tip': [21, '#FFD21F'], 'q-body': [18, '#C8CBD2'], 'q-miss': [20, '#8FB3FF'],
  };
  function drawPops(ctx, b) {
    for (const p of b.pops) {
      const [size0, col0] = POP[p.style] || POP.dmg;
      const k = p.t / p.life;
      const sc = p.t < 0.15 ? U.easeOutBack(p.t / 0.15) : 1;
      const rise = (p.style === 'dmg' ? 30 : 16) * U.easeOutCubic(Math.min(1, p.t / 0.6));
      const X = U.clamp(wx(p.x), 50, v.W - 50), Y = wy(p.y) - rise;
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      const size = Math.round(size0 * sc * (v.u < 1.2 ? 0.9 : 1));
      text(ctx, p.text, X, Y, size, p.color || col0, { stroke: INK, strokeW: Math.max(3, size * 0.2) });
      if (p.sub) {
        ctx.font = `800 ${Math.round(15 * sc)}px ${FONT_R}`;
        const w = ctx.measureText(p.sub).width + 16;
        const sy = Y + size * 0.55 + 14;
        ctx.fillStyle = 'rgba(20,20,24,0.88)';
        rr(ctx, X - w / 2, sy - 11, w, 22, 11);
        ctx.fill();
        text(ctx, p.sub, X, sy + 1, Math.round(15 * sc), '#fff', { font: FONT_R, weight: 800 });
      }
    }
    ctx.globalAlpha = 1;
  }

  // ================= 画面演出 =================
  function drawStamp(ctx, b) {
    const s = b.fx.stamp;
    if (!s) return;
    const k = s.t / s.life;
    const sc = s.t < 0.18 ? 2.2 - 1.2 * U.easeOutBack(s.t / 0.18) : 1;
    const cx = v.W / 2, cy = v.top + (v.fy - v.top) * 0.3;
    ctx.save();
    ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    ctx.translate(cx, cy);
    ctx.rotate(-0.12);
    ctx.scale(sc, sc);
    const w = Math.min(v.W * 0.62, 260), h = w * 0.36;
    rr(ctx, -w / 2, -h / 2, w, h, h * 0.18);
    ctx.fillStyle = 'rgba(232,50,43,0.95)';
    ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; rr(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, h * 0.14); ctx.stroke();
    if (s.revenge != null) {
      text(ctx, 'リベンジ!!', 0, -h * 0.06, h * 0.42, '#FFE58A');
      text(ctx, `${Math.round(Math.abs(s.revenge))}cm ${s.revenge < 0 ? '足りなかった' : '長かった'} → ピッタリ`, 0, h * 0.32, h * 0.16, '#FFE0DE', { font: FONT_R, weight: 800 });
    } else {
      text(ctx, 'ピッタリ', 0, -h * 0.06, h * 0.5, '#fff');
      text(ctx, `誤差 ${s.err.toFixed(1)}cm`, 0, h * 0.32, h * 0.18, '#FFE0DE', { font: FONT_R, weight: 800 });
    }
    ctx.restore();
  }
  function drawBanner(ctx, b) {
    const bn = b.fx.banner;
    if (!bn) return;
    const k = bn.t / bn.life;
    const inK = Math.min(1, bn.t / 0.25);
    const outK = k > 0.8 ? (1 - k) / 0.2 : 1;
    const cy = v.top + (v.fy - v.top) * 0.42;
    const h = bn.boss ? 74 : 52;
    ctx.save();
    ctx.globalAlpha = outK;
    ctx.translate((1 - U.easeOutCubic(inK)) * -v.W, 0);
    if (bn.zone) {
      ctx.fillStyle = 'rgba(27,27,31,0.88)';
      ctx.fillRect(0, cy - h / 2 - 6, v.W, h + 12);
      const zg = ctx.createLinearGradient(0, 0, v.W, 0);
      zg.addColorStop(0, '#FFD21F'); zg.addColorStop(0.5, '#FFF3B0'); zg.addColorStop(1, '#FF9F0A');
      ctx.fillStyle = zg;
      ctx.fillRect(0, cy - h / 2 - 6, v.W, 4);
      ctx.fillRect(0, cy + h / 2 + 2, v.W, 4);
      text(ctx, bn.text, v.W / 2, cy - 6, 30, '#FFD21F', { stroke: INK, strokeW: 5 });
      text(ctx, bn.sub || '', v.W / 2, cy + 19, 13, '#fff', { font: FONT_R, weight: 800 });
    } else if (bn.boss) {
      ctx.fillStyle = '#FFD21F';
      ctx.fillRect(0, cy - h / 2, v.W, h);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, cy - h / 2, v.W, h); ctx.clip();
      ctx.fillStyle = INK;
      for (let x = -40 + ((b.realT * 80) % 40); x < v.W + 40; x += 40) { ctx.beginPath(); ctx.moveTo(x, cy - h / 2); ctx.lineTo(x + 20, cy - h / 2); ctx.lineTo(x - 10, cy + h / 2); ctx.lineTo(x - 30, cy + h / 2); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = INK; rr(ctx, v.W / 2 - 150, cy - h / 2 + 6, 300, h - 12, 10); ctx.fill();
      text(ctx, bn.text || 'BOSS', v.W / 2, cy - 10, 28, bn.text === 'RIVAL' ? '#4FB3FF' : '#FF3B30');
      text(ctx, bn.sub || '', v.W / 2, cy + 18, 15, '#fff', { font: FONT_R, weight: 800 });
    } else {
      ctx.fillStyle = bn.special ? 'rgba(232,50,43,0.92)' : 'rgba(27,27,31,0.85)';
      ctx.fillRect(0, cy - h / 2, v.W, h);
      ctx.fillStyle = '#FFD21F';
      ctx.fillRect(0, cy - h / 2, v.W, 3);
      ctx.fillRect(0, cy + h / 2 - 3, v.W, 3);
      text(ctx, bn.text, v.W / 2, cy + 1, bn.special ? 28 : 24, bn.special ? '#FFE58A' : '#fff');
    }
    ctx.restore();
  }
  function drawBossBar(ctx, b) {
    const e = b.boss;
    if (!e || e.dead) return;
    const w = Math.min(v.W - 40, 440), x = (v.W - w) / 2, y = v.top + 4;
    text(ctx, e.def.name, x, y + 9, 13, '#fff', { align: 'left', font: FONT_R, weight: 800, stroke: INK, strokeW: 4 });
    ctx.fillStyle = INK; rr(ctx, x, y + 18, w, 12, 6); ctx.fill();
    ctx.fillStyle = '#FF3B30'; rr(ctx, x + 2, y + 20, (w - 4) * Math.max(0, e.hp / e.maxHp), 8, 4); ctx.fill();
  }
  function drawGhost(ctx, b) {
    const g = b.ghost;
    const u = v.u;
    if (g && !b.mods.noRuler) {
      const X = wx(g.lx != null ? g.lx : g.x), Y = g.ly ? wy(g.ly) : v.fy;
      ctx.strokeStyle = 'rgba(27,27,31,0.55)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X, Y - 26); ctx.lineTo(X, Y + v.rb * 0.5); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(27,27,31,0.75)';
      rr(ctx, X - 22, Y - 42, 44, 16, 8); ctx.fill();
      text(ctx, `前回${g.L + (b.zeroOff || 0)}`, X, Y - 33.5, 10, '#fff', { font: FONT_R, weight: 800 });
    }
    // 着地ガイド（レーザー／設定）
    if ((b.tape.guide || MB.Save.data.settings.guide) && b.p.state !== 'swing' && b.mode !== 'eye' && b.mode !== 'replay') {
      const lx = b.landX(Math.max(5, b.p.L + b.envOff()));
      const X = wx(lx), Y = wy(b.gnd(lx));
      ctx.fillStyle = b.tape.guide ? 'rgba(56,225,255,0.9)' : 'rgba(255,59,48,0.75)';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.ellipse(X, Y, 6, 3, 0, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
      if (b.tape.guide) { ctx.strokeStyle = 'rgba(56,225,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx(0), wy(b.p.L)); ctx.lineTo(X, Y); ctx.stroke(); }
    }
    // 振りの軌跡
    const sw = b.p.swing;
    if (sw && b.p.state === 'swing') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(wx(0), wy(0), sw.Leff * u, -(sw.a0 != null ? sw.a0 : 90) * DEG, -sw.ang * DEG, false);
      ctx.stroke();
    }
  }

  // ================= 操作エリア・長さ表示 =================
  function drawControls(ctx, b) {
    const L = b.p.L, S = b.tape.standout;
    const zo = b.zeroOff || 0;
    const over = L > S;
    const warn = !over && L > S - 12 && S < b.tape.maxLen;
    let cx = v.W / 2, cy;
    if (v.portrait) {
      cy = v.ctrlTop + 46;
      // 目盛りホイール
      const top = v.ctrlTop + 104, bot = v.H - 30;
      if (bot - top > 60) {
        const ww = 64, x0 = cx - ww / 2;
        ctx.save();
        ctx.beginPath(); rr(ctx, x0, top, ww, bot - top, 14); ctx.clip();
        ctx.fillStyle = '#232329'; ctx.fillRect(x0, top, ww, bot - top);
        const mid = (top + bot) / 2, pxPerCm = 5;
        for (let c = Math.floor(L - (mid - top) / pxPerCm) - 1; c <= L + (bot - mid) / pxPerCm + 1; c++) {
          if (c < 0) continue;
          const yy = mid + (L - c) * pxPerCm;
          // 目盛りは左から、数字は右寄せ（線と数字が重ならないように）
          const lw = c % 10 === 0 ? ww * 0.46 : c % 5 === 0 ? ww * 0.3 : ww * 0.17;
          ctx.fillStyle = c % 10 === 0 ? '#FFD21F' : '#6B6B76';
          ctx.fillRect(x0 + 6, yy - (c % 10 === 0 ? 1 : 0.5), lw, c % 10 === 0 ? 2 : 1);
          if (c % 10 === 0) text(ctx, String(c + zo), x0 + ww - 6, yy, 10, zo ? '#B79CFF' : '#B4B4BE', { align: 'right', font: FONT_R, weight: 800 });
        }
        const g = ctx.createLinearGradient(0, top, 0, bot);
        g.addColorStop(0, 'rgba(24,24,28,1)'); g.addColorStop(0.25, 'rgba(24,24,28,0)'); g.addColorStop(0.75, 'rgba(24,24,28,0)'); g.addColorStop(1, 'rgba(24,24,28,1)');
        ctx.fillStyle = g; ctx.fillRect(x0, top, ww, bot - top);
        ctx.fillStyle = '#E8322B';
        ctx.fillRect(x0, mid - 1, ww * 0.6, 2);
        ctx.beginPath(); ctx.moveTo(x0, mid - 6); ctx.lineTo(x0 + 7, mid); ctx.lineTo(x0, mid + 6); ctx.closePath(); ctx.fill();
        ctx.restore();
        text(ctx, '▲ のばす', cx, top - 8, 11, '#8A8A96', { font: FONT_R, weight: 800 });
        text(ctx, '▼ ちぢめる', cx, bot + 12, 11, '#8A8A96', { font: FONT_R, weight: 800 });
      }
    } else {
      cy = v.ctrlTop + Math.min(40, (v.H - v.ctrlTop) * 0.45);
    }
    const big = v.portrait ? 44 : U.clamp((v.H - v.ctrlTop) * 0.42, 26, 40);
    const col = zo ? '#B79CFF' : over ? '#FF4D3D' : warn ? '#FFB020' : '#FFFFFF';
    const shown = String(L + zo);
    ctx.font = `${big}px ${FONT_D}`;
    const nw = ctx.measureText(shown).width;
    const gl = zo ? Math.sin(b.realT * 40) * 1.5 : 0;
    text(ctx, shown, cx - 10 + gl, cy, big, col, { align: 'center' });
    text(ctx, 'cm', cx - 10 + nw / 2 + 4, cy + big * 0.18, big * 0.36, '#C8CBD2', { align: 'left', font: FONT_R, weight: 800 });
    let sub;
    if (over) sub = `限界超え！ 折れ率 ${Math.round(Math.min(1, (L - S) / 25) * 100)}%`;
    else if (S < b.tape.maxLen) sub = `限界 ${S}cm`;
    else sub = b.tape.whip ? '布：折れない（±3cmブレ）' : '折れない';
    const envs = [];
    if (b.wind) envs.push(`風 ${U.signed(b.wind.v)}cm`);
    if (b.env.float) envs.push(`無重力 ${U.signed(Math.round(b.floatOff()))}cm`);
    if (b.env.ceiling && L > b.env.ceiling) envs.push('天井でつかえる');
    if (envs.length && !over) sub = (S < b.tape.maxLen ? `限界${S}・` : '') + envs.join('・');
    if (b.lockon > 0) sub = `ロックオン 残り${b.lockon}回`;
    if (zo) sub = `0点ズレ！ 表示が ${U.signed(zo)}cm ずれてる`;
    text(ctx, sub, cx, cy + big * 0.74, 12, zo ? '#B79CFF' : over ? '#FF8A7A' : envs.length ? '#9FE7FF' : '#9A9AA6', { font: FONT_R, weight: 800 });
    // 集中ゲージ
    const fw = 110, fx0 = cx - fw / 2, fy0 = cy - big * 0.62 - 6;
    ctx.fillStyle = '#2C2C34'; rr(ctx, fx0, fy0, fw, 5, 3); ctx.fill();
    ctx.fillStyle = b.focusOn ? '#38E1FF' : '#2F8FA8'; rr(ctx, fx0, fy0, fw * b.focus, 5, 3); ctx.fill();
    // リベンジのチャンス（惜しかった次の一振り）
    if (b.revenge && !b.ended) {
      const rv = b.revenge;
      const lbl = `リベンジ！ さっきは ${Math.round(Math.abs(rv.err))}cm ${rv.err < 0 ? '短い' : '長い'}`;
      ctx.font = `800 13px ${FONT_R}`;
      const w = ctx.measureText(lbl).width + 22;
      const y = fy0 - 16 - Math.abs(Math.sin(b.realT * 6)) * 2;
      ctx.globalAlpha = Math.min(1, rv.t / 0.4);
      ctx.fillStyle = '#FF8A1F'; rr(ctx, cx - w / 2, y - 11, w, 22, 11); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      text(ctx, lbl, cx, y + 1, 13, '#fff', { font: FONT_R, weight: 800 });
      ctx.globalAlpha = 1;
    }
  }
  function drawOverlays(ctx, b) {
    const fx = b.fx;
    if (b.focusOn) {
      const g = ctx.createRadialGradient(v.W / 2, v.fy * 0.6, Math.min(v.W, v.H) * 0.3, v.W / 2, v.fy * 0.6, Math.max(v.W, v.H) * 0.75);
      g.addColorStop(0, 'rgba(40,120,200,0)');
      g.addColorStop(1, 'rgba(20,80,160,0.38)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, v.W, v.ctrlTop);
      text(ctx, '集中', 46, v.top + 50, 14, 'rgba(180,230,255,0.9)', { font: FONT_R, weight: 800 });
    }
    if (b.zone > 0) {
      const g = ctx.createRadialGradient(v.W / 2, v.fy * 0.6, Math.min(v.W, v.H) * 0.28, v.W / 2, v.fy * 0.6, Math.max(v.W, v.H) * 0.75);
      g.addColorStop(0, 'rgba(255,210,31,0)');
      g.addColorStop(1, `rgba(255,190,20,${0.3 + 0.08 * Math.sin(b.realT * 6)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, v.W, v.ctrlTop);
      const bw = 150, bx = v.W / 2 - bw / 2, by = v.top + (b.boss ? 44 : 12);
      text(ctx, 'ZONE  スコア×2', v.W / 2, by + 6, 14, '#FFD21F', { stroke: INK, strokeW: 4 });
      ctx.fillStyle = INK; rr(ctx, bx, by + 16, bw, 8, 4); ctx.fill();
      ctx.fillStyle = '#FFD21F'; rr(ctx, bx + 1.5, by + 17.5, (bw - 3) * U.clamp(b.zone / b.zoneCap, 0, 1), 5, 3); ctx.fill();
    }
    drawEnvHud(ctx, b);
    if (b.timeStop > 0) {
      ctx.fillStyle = 'rgba(80,70,40,0.25)';
      ctx.fillRect(0, 0, v.W, v.ctrlTop);
      text(ctx, `時間停止 ${b.timeStop.toFixed(1)}`, v.W / 2, v.top + 44, 16, '#FFE58A', { stroke: INK, strokeW: 4 });
    }
    if (fx.red > 0) {
      const g = ctx.createRadialGradient(v.W / 2, v.H / 2, Math.min(v.W, v.H) * 0.25, v.W / 2, v.H / 2, Math.max(v.W, v.H) * 0.7);
      g.addColorStop(0, 'rgba(255,0,0,0)');
      g.addColorStop(1, `rgba(220,20,20,${0.45 * fx.red})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, v.W, v.H);
    }
    if (fx.flash > 0 && !MB.Save.data.settings.reduce) {
      ctx.globalAlpha = Math.min(0.8, fx.flash);
      ctx.fillStyle = fx.flashColor;
      ctx.fillRect(0, 0, v.W, v.H);
      ctx.globalAlpha = 1;
    }
  }

  // フック受付中の案内（プレイヤーの頭の上）
  function drawHookPrompt(ctx, b) {
    const h = b.hookable;
    if (!h || b.mode === 'demo' || b.p.state === 'swing') return;
    const few = (MB.Save.data.total.hook || 0) + b.stats.hook < 12;
    const label = few ? '↓ 下へ払って フック！' : '↓ フック';
    const k = Math.max(v.u, 0.9) * 1.12;
    const bx = Math.max(wx(-31), 0) + 4, by = wy(0) - 82 * k - Math.abs(Math.sin(b.realT * 10)) * 4;
    ctx.font = `800 14px ${FONT_R}`;
    const w = ctx.measureText(label).width + 20;
    const x0 = U.clamp(bx - 22, 6, v.W - w - 6);
    ctx.globalAlpha = Math.min(1, h.t / 0.12);
    ctx.fillStyle = 'rgba(27,27,31,0.92)'; rr(ctx, x0, by - 14, w, 28, 14); ctx.fill();
    ctx.strokeStyle = '#FFD21F'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(27,27,31,0.92)';
    ctx.beginPath(); ctx.moveTo(bx - 6, by + 13); ctx.lineTo(bx + 6, by + 13); ctx.lineTo(bx, by + 21); ctx.closePath(); ctx.fill();
    text(ctx, label, x0 + w / 2, by + 1, 14, '#FFD21F', { font: FONT_R, weight: 800 });
    ctx.fillStyle = '#FFD21F'; rr(ctx, x0 + 10, by + 10, (w - 20) * U.clamp(h.t / 0.6, 0, 1), 2.5, 1.5); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 風・無重力の表示（左上）
  function drawEnvHud(ctx, b) {
    if (b.mode === 'demo') return;
    let y = v.top + 76;
    const x = 12;
    if (b.wind) {
      const w = b.wind;
      const arrow = w.v > 0 ? '→' : w.v < 0 ? '←' : '';
      // 旗
      ctx.fillStyle = '#C9D2F0'; ctx.fillRect(x, y - 12, 2, 26);
      const fl = U.clamp(w.v / 8, -1, 1);
      ctx.fillStyle = '#FF6B3D';
      ctx.beginPath(); ctx.moveTo(x + 2, y - 12);
      ctx.lineTo(x + 2 + 18 * fl + Math.sin(b.realT * 14) * 2 * Math.abs(fl), y - 7); ctx.lineTo(x + 2, y - 2); ctx.closePath(); ctx.fill();
      text(ctx, `風 ${arrow}${U.signed(w.v)}cm`, x + 26, y - 4, 15, '#fff', { align: 'left', stroke: INK, strokeW: 4 });
      if (w.t < 1.3 && w.next !== w.v) {
        const blink = Math.sin(b.realT * 18) > -0.3;
        if (blink) text(ctx, `まもなく ${w.next > 0 ? '→' : w.next < 0 ? '←' : ''}${U.signed(w.next)}`, x + 26, y + 14, 12, '#FFD21F', { align: 'left', font: FONT_R, weight: 800, stroke: INK, strokeW: 3 });
      }
      y += 38;
    }
    if (b.env.float) {
      const off = b.floatOff();
      text(ctx, `無重力 ${U.signed(off, 1)}cm`, x + 26, y - 4, 15, '#D9C8FF', { align: 'left', stroke: INK, strokeW: 4 });
      // ゆれのメーター
      const mw = 18, mx = x + 1, my = y - 4;
      ctx.fillStyle = 'rgba(27,27,31,0.7)'; rr(ctx, mx - 1, my - 9, 6, 18, 3); ctx.fill();
      const k = off / (b.env.float.amp || 1);
      ctx.fillStyle = Math.abs(k) < 0.25 ? '#5BE37D' : '#B58CFF';
      ctx.beginPath(); ctx.arc(mx + 2, my - k * 7, 3, 0, 7); ctx.fill();
      void mw;
    }
  }

  // ================= 必殺カットイン =================
  const CUTIN_COL = {
    std: ['#F0473F', '#7A0F0B', '#FFE58A'],
    pocket: ['#22B89B', '#0A4A3F', '#FFE58A'],
    cloth: ['#F2709F', '#6E1A40', '#FFF3B0'],
    pro: ['#4A4B57', '#111114', '#FFD21F'],
    laser: ['#1E86A8', '#06182A', '#7FF3FF'],
    gold: ['#B8800C', '#3A2600', '#FFF6C8'],
  };
  // 気合いの顔アップ（原点＝胸の下の中央、s＝絵の高さ）
  function drawPortrait(ctx, s, t, tapeId) {
    const col = CUTIN_COL[tapeId] || CUTIN_COL.std;
    const lw = Math.max(2.5, s * 0.016);
    const ol = () => { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); };
    // 肩と作業ベスト
    ctx.fillStyle = '#FF8A1F';
    ctx.beginPath();
    ctx.moveTo(-s * 0.46, 0);
    ctx.quadraticCurveTo(-s * 0.44, -s * 0.36, -s * 0.12, -s * 0.4);
    ctx.lineTo(s * 0.12, -s * 0.4);
    ctx.quadraticCurveTo(s * 0.44, -s * 0.36, s * 0.46, 0);
    ctx.closePath(); ctx.fill(); ol();
    ctx.fillStyle = '#E9F7F7';
    ctx.fillRect(-s * 0.43, -s * 0.2, s * 0.86, s * 0.05);
    ctx.fillStyle = '#FFD7B0';
    ctx.fillRect(-s * 0.07, -s * 0.46, s * 0.14, s * 0.08);
    // 頭
    const hy = -s * 0.66, hr = s * 0.25;
    ctx.fillStyle = '#FFD7B0';
    ctx.beginPath(); ctx.arc(0, hy, hr, 0, 7); ctx.fill(); ol();
    // 目（右＝敵のほうをにらむ）
    for (const ex of [-0.02, 0.15]) {
      const x = ex * s, y = hy + s * 0.02;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(x, y, s * 0.055, s * 0.04, 0, 0, 7); ctx.fill();
      ctx.lineWidth = lw * 0.8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(x + s * 0.02, y, s * 0.028, 0, 7); ctx.fill();
      ctx.fillStyle = col[2];
      ctx.beginPath(); ctx.arc(x + s * 0.027, y - s * 0.012, s * 0.009, 0, 7); ctx.fill();
    }
    // まゆ（つり上がり）
    ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = s * 0.022;
    ctx.beginPath(); ctx.moveTo(-s * 0.08, hy - s * 0.075); ctx.lineTo(s * 0.03, hy - s * 0.035); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.21, hy - s * 0.08); ctx.lineTo(s * 0.11, hy - s * 0.04); ctx.stroke();
    // さけぶ口
    const shout = 1 + Math.sin(t * 40) * 0.06;
    ctx.fillStyle = '#8E1B17';
    ctx.beginPath(); ctx.ellipse(s * 0.07, hy + s * 0.12, s * 0.06, s * 0.045 * shout, 0, 0, 7); ctx.fill();
    ctx.lineWidth = lw * 0.8; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(s * 0.03, hy + s * 0.085, s * 0.08, s * 0.016);
    ctx.fillStyle = 'rgba(255,110,110,0.55)';
    ctx.beginPath(); ctx.arc(-s * 0.1, hy + s * 0.08, s * 0.035, 0, 7); ctx.fill();
    // ヘルメット
    ctx.fillStyle = '#FFD21F';
    ctx.beginPath(); ctx.arc(0, hy - s * 0.03, hr * 1.06, Math.PI * 1.03, Math.PI * 1.97); ctx.closePath(); ctx.fill(); ol();
    rr(ctx, -hr * 1.08, hy - s * 0.07, hr * 2.5, s * 0.07, s * 0.03); ctx.fill(); ol();
    ctx.fillStyle = '#E8322B';
    rr(ctx, -s * 0.05, hy - hr * 1.02, s * 0.12, s * 0.08, s * 0.02); ctx.fill();
    // メジャーのケースを突き出す手
    const cx = s * 0.36, cy = -s * 0.24;
    ctx.fillStyle = '#FFD7B0';
    ctx.beginPath(); ctx.arc(cx - s * 0.06, cy + s * 0.05, s * 0.06, 0, 7); ctx.fill(); ol();
    rr(ctx, cx - s * 0.08, cy - s * 0.12, s * 0.22, s * 0.2, s * 0.05);
    ctx.fillStyle = col[0]; ctx.fill(); ol();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + s * 0.03, cy - s * 0.02, s * 0.045, 0, 7); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx + s * 0.03, cy - s * 0.02, s * 0.018, 0, 7); ctx.fill();
  }
  function drawCutin(ctx, b) {
    const c = b.fx.cutin;
    if (!c) return;
    const t = c.t, L = c.life;
    const col = CUTIN_COL[c.tapeId] || CUTIN_COL.std;
    const kIn = U.clamp(t / 0.16, 0, 1);
    const kOut = U.clamp((t - (L - 0.18)) / 0.18, 0, 1);
    const W = v.W;
    const areaTop = v.top, areaBot = v.portrait ? v.ctrlTop : v.fy;
    const cy = (areaTop + areaBot) / 2 + 10;
    const bh = U.clamp((areaBot - areaTop) * (v.portrait ? 0.46 : 0.6), 110, 240);
    ctx.save();
    // 暗転
    ctx.fillStyle = `rgba(8,8,12,${0.62 * Math.min(1, t / 0.08) * (1 - kOut)})`;
    ctx.fillRect(0, 0, W, v.H);
    // 帯（右から飛び込み、左へ抜ける）
    const slide = (1 - U.easeOutCubic(kIn)) * W * 1.3 - U.easeInQuad(kOut) * W * 1.3;
    ctx.translate(W / 2 + slide, cy);
    ctx.rotate(-0.12);
    const half = W * 0.9;
    ctx.save();
    ctx.beginPath(); ctx.rect(-half, -bh / 2, half * 2, bh); ctx.clip();
    const g = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
    g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
    ctx.fillStyle = g;
    ctx.fillRect(-half, -bh / 2, half * 2, bh);
    // 集中線（横に流れる）
    let sd = c.seed;
    const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
    for (let i = 0; i < 34; i++) {
      const y = (rnd() - 0.5) * bh;
      const len = 60 + rnd() * 220;
      const sp = 1600 + rnd() * 1800;
      const x = half - ((rnd() * half * 2 + t * sp) % (half * 2 + len));
      ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.28})`;
      ctx.fillRect(x, y, len, 1 + rnd() * 3);
    }
    // 走るメジャーの目盛り
    const ty = bh * 0.2, th = bh * 0.16;
    ctx.fillStyle = '#FFD21F';
    ctx.fillRect(-half, ty, half * 2, th);
    ctx.fillStyle = INK;
    const off = (t * 900) % 40;
    for (let x = -half - off; x < half; x += 4) {
      const i = Math.round((x + off + half) / 4);
      ctx.fillRect(x, ty, 1.5, i % 10 === 0 ? th * 0.7 : i % 5 === 0 ? th * 0.45 : th * 0.25);
    }
    ctx.restore();
    // 帯のふち
    ctx.fillStyle = col[2];
    ctx.fillRect(-half, -bh / 2 - 5, half * 2, 5);
    ctx.fillRect(-half, bh / 2, half * 2, 5);
    ctx.fillStyle = INK;
    ctx.fillRect(-half, -bh / 2 - 8, half * 2, 3);
    ctx.fillRect(-half, bh / 2 + 5, half * 2, 3);
    // 顔アップ（帯から上にはみ出す）
    // 顔アップは左端で少し見切れるくらいに置き、残りを技名に使う
    const ps = bh * (v.portrait ? 1.08 : 1.2);
    const px = -W / 2 + Math.min(ps * 0.34, W * 0.2);
    const pk = U.clamp((t - 0.05) / 0.16, 0, 1);
    ctx.save();
    ctx.translate(px - (1 - U.easeOutCubic(pk)) * 60, bh / 2 + 4);
    drawPortrait(ctx, ps, t, c.tapeId);
    ctx.restore();
    // 技名
    const tk = U.clamp((t - 0.12) / 0.14, 0, 1);
    if (tk > 0) {
      const x0 = px + ps * 0.52;
      const room = W / 2 - 14 - x0;
      const n = [...c.name].length;
      const fs = Math.min(bh * 0.34, room / (n * 1.02), 64);
      const sc = tk < 1 ? 2.2 - 1.2 * U.easeOutBack(tk) : 1 + Math.sin(t * 30) * 0.01;
      const tx = x0 + room / 2, tyy = -bh * 0.06;
      ctx.save();
      ctx.translate(tx, tyy);
      ctx.scale(sc, sc);
      ctx.globalAlpha = Math.min(1, tk * 2);
      // 「必殺」の札
      ctx.font = `800 ${Math.round(fs * 0.34)}px ${FONT_R}`;
      const lab = '必殺';
      const lw2 = ctx.measureText(lab).width + 14;
      ctx.fillStyle = INK; rr(ctx, -lw2 / 2, -fs * 0.98, lw2, fs * 0.42, fs * 0.12); ctx.fill();
      text(ctx, lab, 0, -fs * 0.77, Math.round(fs * 0.3), col[2], { font: FONT_R, weight: 800 });
      // 技名（太いふち＋光る）
      ctx.font = `${fs}px ${FONT_D}`;
      const tw = ctx.measureText(c.name).width;
      const tg = ctx.createLinearGradient(0, -fs / 2, 0, fs / 2);
      tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(0.5, col[2]); tg.addColorStop(1, '#FFB020');
      text(ctx, c.name, 4, 5, fs, INK, { stroke: INK, strokeW: fs * 0.3 });
      text(ctx, c.name, 0, 0, fs, tg, { stroke: INK, strokeW: fs * 0.2 });
      // キラッ
      const gk = U.clamp((t - 0.35) / 0.3, 0, 1);
      if (gk > 0 && gk < 1) {
        ctx.save();
        ctx.beginPath(); ctx.rect(-tw / 2, -fs / 2, tw, fs); ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        const gx = -tw / 2 - fs + gk * (tw + fs * 2);
        const gg = ctx.createLinearGradient(gx - fs * 0.4, 0, gx + fs * 0.4, 0);
        gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.75)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gg;
        ctx.fillRect(-tw / 2, -fs / 2, tw, fs);
        ctx.restore();
      }
      // メジャーの名前
      text(ctx, c.tape, 0, fs * 0.78, Math.round(fs * 0.28), '#fff', { font: FONT_R, weight: 800, stroke: INK, strokeW: 4 });
      ctx.restore();
    }
    ctx.restore();
    // 入りの白フラッシュ
    if (t < 0.1 && !MB.Save.data.settings.reduce) {
      ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - t / 0.1)})`;
      ctx.fillRect(0, 0, W, v.H);
    }
  }

  // ================= メイン =================
  // 戦場（背景・床・敵・メジャー・プレイヤー・粒・ポップ）。リプレイでも使う
  function drawScene(ctx, b) {
    drawBg(ctx, b.bg);
    // ズレの裂け目（敵の出口）
    if (b.mode !== 'eye' && b.mode !== 'puzzle') {
      const px = wx(320), py = wy(60 + b.gnd(320));
      ctx.save();
      ctx.translate(px, py);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 60 * v.u);
      g.addColorStop(0, 'rgba(30,10,50,0.95)');
      g.addColorStop(0.6, 'rgba(90,30,140,0.55)');
      g.addColorStop(1, 'rgba(90,30,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, 26 * v.u, 66 * v.u, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,210,31,0.6)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = -b.realT * 30;
      ctx.beginPath(); ctx.ellipse(0, 0, 22 * v.u, 60 * v.u, 0, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    drawCeiling(ctx, b);
    drawRuler(ctx, b);
    drawSlope(ctx, b);
    drawGhost(ctx, b);
    const sorted = b.enemies.slice().sort((a, c) => c.x - a.x);
    for (const e of sorted) drawEnemy(ctx, b, e);
    for (const pj of b.projs) drawProj(ctx, b, pj);
    // プレイヤーとメジャー
    drawPlayer(ctx, b);
    const p = b.p;
    if (b.sp && b.sp.kind === 'issen') {
      const k = U.clamp(b.sp.t / b.sp.T, 0, 1);
      drawBlade(ctx, b, b.tape.maxLen, 90 * (1 - U.easeInQuad(k)), { gold: true });
    } else if (b.snapFx) {
      // バチン：一気に巻き戻る
      const f = b.snapFx;
      const k = U.clamp(f.t / f.T, 0, 1);
      drawBlade(ctx, b, Math.max(5, f.L0 * (1 - U.easeInQuad(k))), f.ang0 * (1 - k) + 8 * k);
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const yy = wy(8 + i * 9); ctx.beginPath(); ctx.moveTo(wx(6), yy); ctx.lineTo(wx(6 + (1 - k) * 46), yy); ctx.stroke(); }
    } else if (p.state === 'swing') drawBlade(ctx, b, p.swing.Leff, p.swing.ang);
    else if (p.state === 'stun' && p.swing) drawBlade(ctx, b, p.swing.L, 90 * Math.max(0, 1 - p.swing.fold * 0.2), { fold: p.swing.fold });
    else if (b.pullFx) {
      // フックで巻き取り中
      const f = b.pullFx;
      const k = U.easeOutCubic(Math.min(1, f.t / f.T));
      drawBlade(ctx, b, Math.max(5, f.L0 + (f.L1 - f.L0) * k), f.ang, { hook: true });
    } else if (b.hookable) {
      const h = b.hookable;
      drawBlade(ctx, b, h.L, h.ang, { hook: true });
    } else if (p.state === 'recover' && p.swing) {
      const k = 1 - p.recT / p.recMax;
      const hold = 0.35;
      const lie = p.swing.aEnd || 0;
      const top = b.ceilAng(p.L);
      const ang = k < hold ? lie : lie + (top - lie) * U.easeOutCubic((k - hold) / (1 - hold));
      drawBlade(ctx, b, k < hold ? p.swing.Leff : p.L, ang);
    } else {
      // 無重力では先端がふわふわ伸び縮みする
      const Ld = Math.max(5, p.L + b.floatOff());
      const top = b.ceilAng(Ld);
      let ang = p.guard ? Math.min(80, top) : top;
      if (b.riseT > 0) ang *= 1 - b.riseT / 0.14;
      drawBlade(ctx, b, Ld, ang);
    }
    drawCase(ctx, b, Math.max(v.u, 0.9));
    drawGuard(ctx, b);
    drawParts(ctx, b);
    drawPops(ctx, b);
  }
  R.render = function (ctx, b) {
    ctx.save();
    if (b && b.fx.shake > 0) ctx.translate((Math.random() - 0.5) * b.fx.shake, (Math.random() - 0.5) * b.fx.shake);
    if (!b) { drawBg(ctx, 'workshop'); drawRuler(ctx, null); ctx.restore(); return; }
    drawScene(ctx, b);
    drawHookPrompt(ctx, b);
    ctx.restore();
    drawBossBar(ctx, b);
    drawOverlays(ctx, b);
    drawModeHud(ctx, b);
    drawStamp(ctx, b);
    drawBanner(ctx, b);
    if (b.mode !== 'demo') drawControls(ctx, b);
    drawCutin(ctx, b);
  };

  // パズルの「のこり○振り」・目測の「○本目／残り時間」
  function drawModeHud(ctx, b) {
    if (b.mode === 'puzzle') {
      const n = b.puzzle.n, left = b.swingsLeft;
      const r = 9, gap = 6, w = n * r * 2 + (n - 1) * gap + 104;
      const x0 = v.W / 2 - w / 2, y = v.top + 18;
      ctx.fillStyle = 'rgba(27,27,31,0.88)'; rr(ctx, x0, y - 16, w, 32, 16); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = left ? '#FFD21F' : '#FF3B30'; ctx.stroke();
      text(ctx, 'のこり', x0 + 32, y + 1, 13, '#fff', { font: FONT_R, weight: 800 });
      let x = x0 + 64 + r;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i < left ? '#FFD21F' : '#4A4A55';
        rr(ctx, x - r, y - r, r * 2, r * 2, 4); ctx.fill();
        x += r * 2 + gap;
      }
      text(ctx, '振り', x + 6, y + 1, 13, '#fff', { font: FONT_R, weight: 800 });
    } else if (b.mode === 'eye' && b.eye) {
      const E = b.eye;
      const w = Math.min(260, v.W - 40), x0 = v.W / 2 - w / 2, y = v.top + 14;
      text(ctx, `${Math.min(E.i + 1, 10)} / 10 本目`, v.W / 2, y, 16, '#fff', { stroke: INK, strokeW: 4 });
      ctx.fillStyle = INK; rr(ctx, x0, y + 13, w, 10, 5); ctx.fill();
      const k = U.clamp(E.tLeft / 30, 0, 1);
      ctx.fillStyle = k < 0.25 ? '#FF3B30' : '#38E1FF'; rr(ctx, x0 + 2, y + 15, (w - 4) * k, 6, 3); ctx.fill();
      text(ctx, `${E.tLeft.toFixed(1)}秒`, x0 + w + 6, y + 18, 12, '#fff', { align: 'left', font: FONT_R, weight: 800, stroke: INK, strokeW: 3 });
    }
  }

  // ================= リプレイ・シェア画像 =================
  function viewForClip(cw, ch, clip) {
    const info = clip.info;
    const L = info.Leff || info.L;
    const x0 = -46, x1 = Math.max(L + 55, 150);
    const rb = U.clamp(ch * 0.09, 12, 28);
    const fy = ch - rb - 2;
    const hNeed = Math.min(L, 210) * 0.72 + 30;
    const u = Math.min(cw / (x1 - x0), (fy - 4) / hNeed);
    const ox = (cw - (x1 - x0) * u) / 2 - x0 * u;
    return { W: cw, H: ch, u, ox, fy, rb, top: 0, portrait: false, ctrlTop: ch };
  }
  function clipFrameAt(clip, t) {
    let f = clip.frames[0];
    for (const fr of clip.frames) { if (fr.t <= t) f = fr; else break; }
    return f;
  }
  function drawClipFrame(ctx, cw, ch, clip, base, f) {
    const saveV = v;
    v = viewForClip(cw, ch, clip);
    const fake = Object.create(base);
    Object.assign(fake, {
      p: { ...f.p }, enemies: f.en, parts: f.parts || [], pops: (f.pops || []).filter((q) => q.style !== 'dmg' || q.t < 0.6), projs: [],
      fx: { shake: 0, flash: 0, red: 0, special: 0, stamp: null, banner: null, cutin: null, hitstop: 0, slow: 1, slowT: 0 },
      sp: null, pullFx: null, hookable: null, snapFx: null, riseT: f.riseT || 0, zeroOff: f.zo || 0, realT: f.t, ghost: null,
      boss: null, zone: 0, focusOn: false, mode: 'replay', scramble: null, lockon: 0, timeStop: 0,
    });
    try { drawScene(ctx, fake); } finally { v = saveV; }
  }
  // 結果画面のベストショット（tt：命中からの秒。マイナスは振る前）
  R.renderReplay = function (canvas, clip, base, tt) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || 320, ch = canvas.clientHeight || 180;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, cw, ch); ctx.clip();
    drawClipFrame(ctx, cw, ch, clip, base, clipFrameAt(clip, clip.impact + tt));
    const info = clip.info;
    // 上の帯
    ctx.fillStyle = 'rgba(27,27,31,0.78)'; ctx.fillRect(0, 0, cw, 24);
    text(ctx, 'ベストショット', 8, 12, 12, '#FFD21F', { align: 'left', font: FONT_R, weight: 800 });
    text(ctx, 'スロー ×0.3', cw - 8, 12, 11, '#C8CBD2', { align: 'right', font: FONT_R, weight: 800 });
    if (tt >= 0.02) {
      const k = Math.min(1, (tt - 0.02) / 0.12);
      ctx.save();
      ctx.globalAlpha = k;
      // 場面の中のポップと重ならないよう、左上に小さく
      const lbl = info.kind === 'perfect' ? (info.revenge ? 'リベンジ!!' : 'ピッタリ!!') : '急所!';
      text(ctx, lbl, 8, 40, 17 + (1 - k) * 8, info.kind === 'perfect' ? '#FF3B30' : '#FF9F0A', { align: 'left', stroke: '#fff', strokeW: 4 });
      text(ctx, `${Math.round(info.Leff)}cm・誤差 ${Math.abs(info.err).toFixed(1)}cm`, 8, 60, 11, '#fff', { align: 'left', font: FONT_R, weight: 800, stroke: INK, strokeW: 3 });
      ctx.restore();
    }
    ctx.restore();
  };
  R.clipRange = (clip) => ({ from: clip.frames[0].t - clip.impact, to: clip.frames[clip.frames.length - 1].t - clip.impact });
  // シェア用の画像（1200×630）
  R.shareCard = function (clip, base, o) {
    const c = document.createElement('canvas');
    const CW = 1200, CH = 630;
    c.width = CW; c.height = CH;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#18181C'; ctx.fillRect(0, 0, CW, CH);
    const SW = clip ? 720 : 0;
    if (clip) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, SW, CH); ctx.clip();
      // 当たる直前（刃がまだ立っていて、動きが見える瞬間）
      drawClipFrame(ctx, SW, CH, clip, base, clipFrameAt(clip, clip.impact - 0.035));
      ctx.restore();
      ctx.fillStyle = '#FFD21F'; ctx.fillRect(SW, 0, 8, CH);
    }
    // 右の札
    const X0 = SW + 8, PW = CW - X0, cx = X0 + PW / 2;
    ctx.fillStyle = '#FFD21F'; ctx.fillRect(X0, 0, PW, CH);
    ctx.fillStyle = INK;
    for (let x = X0; x < CW; x += 10) ctx.fillRect(x, 0, 2, x % 50 < 10 ? 34 : 18);
    const mw = PW - 48;
    text(ctx, 'メジャーバトル', cx, 86, 40, '#FFD21F', { stroke: INK, strokeW: 10, maxW: mw });
    let y = 160;
    if (o.label) { text(ctx, o.label, cx, y + 16, 40, INK, { maxW: mw }); y += 58; }
    if (o.big) { text(ctx, o.big, cx, y + 44, o.bigSize || 96, '#E8322B', { stroke: INK, strokeW: 10, maxW: mw }); y += 118; }
    // 目測10本勝負などの「1本ずつの結果」
    if (o.cells && o.cells.length) {
      const n = o.cells.length, gap = 8, cw = Math.min(64, (mw - gap * (n - 1)) / n), ch = 52;
      let x = cx - (n * cw + (n - 1) * gap) / 2;
      for (const c of o.cells) {
        rr(ctx, x, y, cw, ch, 8);
        ctx.fillStyle = c.color; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        text(ctx, c.text, x + cw / 2, y + ch / 2 + 1, Math.min(22, cw * 0.42), c.ink || INK);
        x += cw + gap;
      }
      y += ch + 30;
    }
    for (const ln of o.lines || []) { text(ctx, ln, cx, y + 10, 26, INK, { font: FONT_R, weight: 800, maxW: mw }); y += 40; }
    if (o.url) text(ctx, o.url, cx, CH - 34, 18, 'rgba(27,27,31,0.75)', { font: FONT_R, weight: 800, maxW: mw });
    return c;
  };

  // 図鑑・ステージ選択用の小さな敵アイコン
  R.enemyIcon = function (canvas, id) {
    const def = MB.DATA.ENEMIES[id];
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const S0 = canvas.clientWidth || 48;
    canvas.width = S0 * dpr;
    canvas.height = S0 * dpr;
    ctx.scale(dpr, dpr);
    const k = (S0 * 0.72) / Math.max(def.w, def.h + (def.fly ? 10 : 0));
    const e = { id, def, w: def.w, h: def.h, state: 'walk', t: 0, st: 0, hopY: 0, flapOpen: false, shieldHp: def.shield ? def.shield.hp : 0, jaw: 0, phase: 1, x: 0 };
    const save = v;
    v = { ...v, u: k };
    (SPR[id] || SPR.slime)(ctx, e, S0 / 2, def.fly ? S0 * 0.8 : S0 * 0.88, def.w * k, def.h * k, def.color, 0, k);
    v = save;
  };

  MB.Draw = R;
})(window.MB);
