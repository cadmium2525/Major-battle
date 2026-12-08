/* メジャーバトル — 起動・ループ・入力 */
(function (MB) {
  'use strict';
  const U = MB.U, S = MB.Save, UI = MB.UI;
  const cv = document.getElementById('stage');
  const ctx = cv.getContext('2d');
  let W = 1, H = 1;

  // ---------- 画面サイズ ----------
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth || window.innerWidth;
    H = cv.clientHeight || window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    MB.Draw.layout(W, H);
    document.getElementById('rotateHint').classList.toggle('hidden', H >= 300);
  }

  // ---------- 状態 ----------
  const inBattle = () => {
    const b = MB.battle;
    return b && b.mode !== 'demo' && !b.ended && !b.paused;
  };
  const sens = () => S.data.settings.sens || 1;

  // ---------- ドラッグで長さを変える ----------
  // ゆっくり動かすと 1cm 単位、速く払うと一気に伸び縮み（速度で加速）
  const ptrs = new Map();
  let dragId = null;
  cv.addEventListener('pointerdown', (ev) => {
    MB.Audio.unlock();
    if (!inBattle()) return;
    if (ev.button === 2) { MB.battle.guard(true); return; }
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    const p = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, y: ev.clientY, t0: performance.now(), t: performance.now(), moved: false, speed: 0, carry: 0 };
    ptrs.set(ev.pointerId, p);
    if (dragId == null) dragId = ev.pointerId;
  });
  cv.addEventListener('pointermove', (ev) => {
    const p = ptrs.get(ev.pointerId);
    if (!p || !MB.battle) return;
    const now = performance.now();
    const dy = ev.clientY - p.y;
    const dt = Math.max(1, now - p.t);
    p.y = ev.clientY;
    p.t = now;
    if (!p.moved && Math.hypot(ev.clientX - p.x0, ev.clientY - p.y0) > 7) {
      p.moved = true;
      if (dragId == null) dragId = p.id;
    }
    if (!p.moved || dragId !== p.id || !inBattle()) return;
    const b = MB.battle;
    if (p.pulled) return; // フックを引いた指は、離すまで長さを変えない
    p.speed = p.speed * 0.6 + (Math.abs(dy) / dt) * 0.4; // px/ms
    // フック：当てた直後に下へ払うと引き寄せる
    if (b.hookable && dy > 0) {
      p.hookDy = (p.hookDy || 0) + dy;
      if (p.hookDy >= 22) {
        p.hookDy = 0;
        if (b.pull()) { p.pulled = true; p.carry = 0; return; }
      } else return;
    }
    if (p.hookDy) { p.carry += -p.hookDy * 0.2 * sens(); p.hookDy = 0; }
    b.setAdjusting(true);
    const accel = 1 + U.clamp((p.speed - 0.25) * 2.6, 0, 3.6);
    p.carry += -dy * 0.2 * sens() * accel;
    const whole = Math.trunc(p.carry);
    if (whole !== 0) { MB.battle.adjust(whole); p.carry -= whole; }
  });
  function endPtr(ev, cancelled) {
    const p = ptrs.get(ev.pointerId);
    if (ev.button === 2 && MB.battle) { MB.battle.guard(false); return; }
    if (!p) return;
    ptrs.delete(ev.pointerId);
    if (dragId === p.id) {
      dragId = null;
      if (MB.battle) MB.battle.setAdjusting(false);
    }
    if (cancelled || !inBattle()) return;
    if (p.pulled) return;
    if (p.hookDy && MB.battle.hookable) MB.battle.dropHook();
    const quick = performance.now() - p.t0 < 350;
    const mode = S.data.settings.swingMode;
    if (!p.moved && quick) MB.battle.swing();
    else if (p.moved && mode === 'release') MB.battle.swing();
  }
  cv.addEventListener('pointerup', (ev) => endPtr(ev, false));
  cv.addEventListener('pointercancel', (ev) => endPtr(ev, true));
  cv.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // ホイール（Shift で 1cm ずつ）
  let wheelAcc = 0;
  cv.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    if (!inBattle()) return;
    let d = ev.deltaY || ev.deltaX;
    if (ev.deltaMode === 1) d *= 16;
    else if (ev.deltaMode === 2) d *= 300;
    const b = MB.battle;
    if (b.hookable && d > 0 && b.pull()) return;
    if (ev.shiftKey) {
      wheelAcc += d;
      if (Math.abs(wheelAcc) >= 25) { b.adjust(-Math.sign(wheelAcc)); wheelAcc = 0; }
    } else b.adjust(-Math.round(U.clamp(d * 0.06 * sens(), -30, 30)) || -Math.sign(d));
    b.lastAdjustAt = b.realT;
  }, { passive: false });

  // ---------- ボタン ----------
  function holdBtn(el, down, up) {
    el.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      MB.Audio.unlock();
      try { el.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
      el.classList.add('held');
      down();
    });
    const release = () => { el.classList.remove('held'); if (up) up(); };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }
  holdBtn(document.getElementById('btnSwing'), () => { if (inBattle()) MB.battle.swing(); });
  holdBtn(document.getElementById('btnGuard'), () => { if (inBattle()) MB.battle.guard(true); }, () => { if (MB.battle) MB.battle.guard(false); });
  // 倍速（×1 → ×1.5 → ×2）
  const SPEEDS = [1, 1.5, 2];
  function showSpeed() {
    const sp = S.data.settings.speed || 1;
    const el = document.getElementById('btnSpeed');
    el.textContent = '×' + sp;
    el.classList.toggle('fast', sp > 1);
  }
  function cycleSpeed() {
    const i = SPEEDS.indexOf(S.data.settings.speed || 1);
    S.data.settings.speed = SPEEDS[(i + 1) % SPEEDS.length];
    S.save();
    showSpeed();
    MB.Audio.play('ui');
  }
  document.getElementById('btnSpeed').addEventListener('click', cycleSpeed);
  MB.showSpeed = showSpeed;
  holdBtn(document.getElementById('btnSpecial'), () => { if (inBattle()) MB.battle.special(); });
  holdBtn(document.getElementById('btnSnap'), () => { if (inBattle()) MB.battle.snap(); });

  // ---------- キーボード ----------
  const held = { up: 0, down: 0 };
  const shown = (id) => document.getElementById(id).classList.contains('show');
  window.addEventListener('keydown', (ev) => {
    MB.Audio.unlock();
    const k = ev.key;
    const b = MB.battle;
    const playing = b && b.mode !== 'demo';
    if (!playing) {
      if (k === 'Escape') {
        if (shown('scr-confirm')) document.getElementById('btnConfirmNo').click();
        else if (shown('scr-chin')) document.getElementById('btnChinNo').click();
        else if (UI.cur && UI.cur !== 'title') UI.back();
      } else if (k === 'Enter' && shown('scr-chin')) document.getElementById('btnChinGo').click();
      return;
    }
    if (shown('scr-img')) {
      if (k === 'Escape') document.getElementById('btnImgClose').click();
      return;
    }
    // 無限道場：強化を選ぶ（1〜3）
    if (b.choosing) {
      const n = '123'.indexOf(k);
      if (n >= 0 && b.offer && b.offer.opts[n]) { UI.pickBoon(b.offer.opts[n]); ev.preventDefault(); }
      return;
    }
    if (shown('scr-result')) {
      if (k === 'r' || k === 'R') UI.retry();
      else if (k === 'Enter' && !document.getElementById('btnNext').classList.contains('hidden')) document.getElementById('btnNext').click();
      return;
    }
    if (k === 'p' || k === 'P' || k === 'Escape') { UI.pause(!b.paused); ev.preventDefault(); return; }
    if (b.paused) {
      if (k === 'r' || k === 'R') UI.retry();
      return;
    }
    if (ev.repeat && !['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(k)) return;
    switch (k) {
      case 'ArrowUp': case 'w': case 'W':
        if (!held.up) { b.adjust(1); held.up = performance.now(); held.carry = 0; }
        b.setAdjusting(true);
        ev.preventDefault();
        break;
      case 'ArrowDown': case 's': case 'S':
        // フック中に ↓ を押すと引き寄せる（押しっぱなしなら少し後から縮める）
        if (!held.down && b.hookable && b.pull()) { held.down = performance.now() + 250; held.carry = 0; ev.preventDefault(); break; }
        if (!held.down) { b.adjust(-1); held.down = performance.now(); held.carry = 0; }
        b.setAdjusting(true);
        ev.preventDefault();
        break;
      case ' ': case 'j': case 'J': case 'Enter':
        b.swing();
        ev.preventDefault();
        break;
      case 'k': case 'K':
        b.guard(true);
        break;
      case 'e': case 'E':
        b.special();
        break;
      case 'q': case 'Q':
        b.snap();
        break;
      case 'f': case 'F':
        cycleSpeed();
        break;
    }
  });
  window.addEventListener('keyup', (ev) => {
    const k = ev.key, b = MB.battle;
    if (['ArrowUp', 'w', 'W'].includes(k)) held.up = 0;
    if (['ArrowDown', 's', 'S'].includes(k)) held.down = 0;
    if ((k === 'k' || k === 'K') && b) b.guard(false);
    if (!held.up && !held.down && b && dragId == null) b.setAdjusting(false);
  });
  window.addEventListener('blur', () => {
    held.up = held.down = 0;
    if (MB.battle) { MB.battle.guard(false); MB.battle.setAdjusting(false); }
  });
  // 押しっぱなしは 0.2 秒後から加速して連続で伸び縮み（Shift は低速）
  function keyRepeat(dt, shift) {
    const dir = held.up ? 1 : held.down ? -1 : 0;
    if (!dir || !inBattle()) return;
    const since = (performance.now() - (held.up || held.down)) / 1000;
    if (since < 0.2) return;
    const rate = shift ? 8 : Math.min(160, 22 + (since - 0.2) * 120);
    held.carry = (held.carry || 0) + rate * dt;
    const n = Math.floor(held.carry);
    if (n > 0) { MB.battle.adjust(dir * n); held.carry -= n; }
  }
  let shiftDown = false;
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Shift') shiftDown = true; });
  window.addEventListener('keyup', (ev) => { if (ev.key === 'Shift') shiftDown = false; });

  // ---------- 一時停止・復帰 ----------
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (inBattle()) UI.pause(true);
      if (MB.Audio.ctx) MB.Audio.ctx.suspend().catch(() => {});
    } else if (MB.Audio.ctx) MB.Audio.ctx.resume().catch(() => {});
  });
  document.addEventListener('pointerdown', () => MB.Audio.unlock(), { capture: true });

  // ---------- ループ ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const b = MB.battle;
    try {
      if (b) {
        keyRepeat(dt, shiftDown);
        // 目測10本勝負は制限時間があるので倍速なし
        b.update(b.mode === 'demo' || b.mode === 'eye' ? dt : dt * (S.data.settings.speed || 1));
      }
      MB.Draw.render(ctx, b);
      UI.tick();
    } catch (e) {
      console.error(e);
    }
    requestAnimationFrame(frame);
  }

  // ---------- 起動 ----------
  function boot() {
    S.load();
    UI.init();
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 200));
    showSpeed();
    UI.startDemo();
    UI.show('title');
    requestAnimationFrame(frame);
    // 挑戦状のリンク（#c=...）で開かれたとき
    UI.checkHash();
    window.addEventListener('hashchange', () => { const b = MB.battle; if (!b || b.mode === 'demo' || b.ended) UI.checkHash(); });
    // フォント読み込み後に背景キャッシュを作り直す
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize).catch(() => {});
    // PWA（ホーム画面に追加でオフライン動作）。使えない環境では何もしない
    try {
      const okHost = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      if ('serviceWorker' in navigator && okHost && window.top === window.self) {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      }
    } catch (e) { /* noop */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.MB);
