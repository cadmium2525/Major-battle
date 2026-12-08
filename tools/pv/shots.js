/* メジャーバトル PV：ゲームの中で動く「ショット」の台本（record.mjs が iframe に読み込む）
 *
 * PV.setup(id) でショットを準備（早回しで見せたい瞬間の直前まで進める。この間の音は記録しない）。
 * PV.step(t, T) を 1 コマごとに呼ぶ（t：ショットの中の時間、T：PV 全体の時間）。
 * 時間はページの外（Playwright の clock）が進めるので、ゲームは本物のループのまま動く。
 * 鳴った効果音は PV.events に「PV の何秒目か」つきで残し、あとで BGM と重ねる。
 */
(function () {
  'use strict';
  const MB = window.MB, D = MB.DATA, UI = MB.UI, S = MB.Save;
  const PV = (window.PV = { marks: [], events: [], rec: false, T: 0, now0: 0, done: {}, nImpact: 0, prevState: '' });

  // 音は鳴らさずに記録だけ
  MB.Audio.play = (n, o) => {
    if (PV.rec) PV.events.push({ n, t: PV.T + (performance.now() - PV.now0) / 1000, rate: (o && o.rate) || 1, vol: o && o.vol != null ? o.vol : 1 });
  };
  MB.Audio.playBgm = () => {};
  MB.Audio.setFocus = () => {};
  // 撮影にいらない表示（コーチの吹き出し・実績のお知らせ）
  const css = document.createElement('style');
  css.textContent = '#coach,#toast{display:none!important}';
  document.head.appendChild(css);
  S.save = () => {};
  Object.assign(S.data.settings, { speed: 1, guide: false, focus: true, reduce: false, vib: false });
  S.data.coins = 12800;
  // タイトル画面は「遊びこんだ人」の見た目にする（無限道場も開いている）
  for (const s of D.STAGES) if (!/^R/.test(s.id) && s.world < 3) S.data.cleared[s.id] = S.data.cleared[s.id] || 3;
  if (UI.refreshCoins) UI.refreshCoins();
  if (MB.showSpeed) MB.showSpeed();

  const mark = (m) => PV.marks.push(m);
  const B = () => MB.battle;
  const ff = (sec) => { const b = B(); for (let i = 0; i < Math.round(sec * 60); i++) b.update(1 / 60); };
  const ffUntil = (cond, max = 240) => { const b = B(); let t = 0; while (t < max && !cond(b)) { b.update(1 / 60); t += 1 / 60; } return t; };
  const stage = (world, list) => ({ id: 'PV', world, name: 'PV', reward: 0, par: 90, waves: [{ list }], missions: [] });
  const closeModals = () => document.querySelectorAll('.screen.modal').forEach((m) => m.classList.remove('show'));
  const start = (cfg) => { closeModals(); UI.startBattle({ skinId: 'classic', tapeId: 'std', seed: 7, ...cfg }); return B(); };
  const enemy = (id) => B().alive().find((e) => e.id === id);
  const wc = (e, k = 0) => { const b = B(); const g = b.geo(e); const w = b.activeWeak(e)[k]; return Math.round(b.wcOf(e, g, w ? w.ox : 0)); };
  // 長さをドラッグしているように 1 コマ n cm ずつ変える
  function roll(target, per) {
    const b = B();
    const d = Math.round(target) - b.p.L;
    if (!d) { b.setAdjusting(false); return true; }
    b.setAdjusting(true);
    b.adjust(Math.sign(d) * Math.min(Math.abs(d), per));
    b.lastAdjustAt = b.realT;
    return false;
  }
  function swing() { const b = B(); b.setAdjusting(false); b.swing(); }
  // 一番近い（地上の）敵の急所に合わせて振る
  function aim(per = 7) {
    const b = B();
    if (b.p.state !== 'idle') return;
    const e = b.alive().filter((x) => !x.def.fly && wc(x) < (b.tape.standout || b.tape.maxLen) - 3).sort((x, y) => x.x - y.x)[0];
    if (!e) return;
    // 歩いてくる敵は、振りが届くまでに進む分だけ先をねらう
    const L = Math.round(wc(e) + (e.vx || 0) * b.swingTime(wc(e)) * (b.zone > 0 ? 0.55 : 1));
    if (roll(L, per)) swing();
  }

  const SHOTS = {
    // 「この敵まで何cm？」→ あと3cm → 直してリベンジ
    hook: {
      setup() {
        const b = start({ mode: 'story', stage: stage(1, [['slime', 0, { x: 120, still: true, hpMul: 2 }], ['slime', 0, { x: 142, still: true }], ['slime', 0, { x: 300, still: true }]]) });
        ff(1.9);
        b.setLength(64);
        // 1 回目（あと3cm）では後ろに飛ばさない：同じ場所に「直して」もう一振りを見せる
        const e = b.alive().find((x) => x.x < 160);
        PV.hookE = e;
        PV.hookDef = e.def;
        e.def = Object.assign({}, e.def, { kbRes: 1 });
      },
      step(t, at) {
        if (PV.nImpact >= 1 && PV.hookE) at('kb', 0, () => { PV.hookE.def = PV.hookDef; });
        // 最初の問いかけ（この敵まで何cm？）を読む間をとってから伸ばす
        if (t > 0.55 && t < 1.15) roll(117, 4);
        at('sw1', 1.22, swing);
        at('fix', 2.45, () => mark('fix'));
        if (t >= 2.5 && t < 2.95) { const b = B(); b.setAdjusting(true); b.lastAdjustAt = b.realT; }
        at('a1', 2.55, () => B().adjust(1));
        at('a2', 2.7, () => B().adjust(1));
        at('a3', 2.85, () => B().adjust(1));
        at('sw2', 3.0, swing);
        // うしろのもう 1 体にも、続けてピッタリ
        if (t > 3.6 && t < 4.7) aim(3);
      },
    },
    title: { setup() {}, step() {} },
    // ① 伸ばす ② 振る ③ ピッタリ（2 回目のピッタリで倒す）
    howto: {
      setup() {
        const b = start({ mode: 'story', stage: stage(0, [['box', 0, { x: 104, still: true }], ['slime', 0, { x: 250, still: true, hpMul: 2 }]]) });
        ff(1.9);
        b.setLength(30);
      },
      step(t, at) {
        const e = enemy('box');
        if (t < 1.05 && e) roll(wc(e), 3);
        at('m2', 0.98, () => mark('swing1'));
        at('sw1', 1.2, swing);
        // 飛ばされた箱が止まってから、もう一度ねらう
        if (t > 2.1 && t < 2.46 && e) roll(wc(e) + (e.kbv || 0) / 9, 2);
        at('sw2', 2.5, () => { if (e) B().setLength(Math.round(wc(e) + (e.kbv || 0) / 9)); swing(); });
      },
    },
    // 空中の敵はナナメの長さ（横80・高さ60 → 100cm）
    naname: {
      setup() {
        const b = start({ mode: 'story', stage: stage(0, [['fly', 0, { x: 80, still: true }], ['slime', 0, { x: 250, still: true, hpMul: 2 }]]) });
        ff(1.9);
        b.setLength(52);
        // トンボは上下に 3cm ゆれる。当たる瞬間にちょうど高さ 60cm になるよう、ゆれの位相をそろえる
        enemy('fly').t = 4.227;
      },
      step(t, at) {
        if (t < 0.5) roll(100, 4);
        at('sw', 0.58, swing);
      },
    },
    // フック：盾に当てて引き寄せ → ピッタリ
    pull: {
      setup() {
        const b = start({ mode: 'story', stage: stage(1, [['knight', 0, { x: 128, still: true, hpMul: 1.5 }], ['slime', 0, { x: 250, still: true, hpMul: 2 }]]) });
        ff(1.9);
        b.setLength(112);
      },
      step(t, at) {
        const b = B();
        at('sw1', 0.04, swing);
        if (PV.nImpact >= 1 && b.hookable) at('pull', 0, () => b.pull());
        const e = enemy('knight');
        if (PV.done.pull && t > 0.62 && t < 0.95 && e) roll(wc(e), 4);
        if (PV.done.pull && t >= 0.95) at('sw2', 0, () => { if (e) b.setLength(wc(e)); swing(); });
      },
    },
    // ライバル：頭の上の数字（届かない長さ）→ スキあり
    rival: {
      setup() {
        const b = start({ mode: 'story', stage: D.stageById('R-1'), seed: 3 });
        ffUntil((x) => x.alive().some((e) => e.def.beh === 'rival' && e.state === 'ready'), 20);
        ff(0.62);
        b.setLength(151);
      },
      step(t, at) {
        const r = B().alive().find((e) => e.def.beh === 'rival');
        if (r && r.state === 'open') at('sw', 0, () => { B().setLength(wc(r)); swing(); });
      },
    },
    // 必殺技（カットイン）：カットインの途中から入って、1 小節の中で技が当たるところまで見せる
    special: {
      setup() {
        const b = start({ mode: 'story', stage: stage(2, [['slime', 0, { x: 92, still: true, hpMul: 4 }], ['hopper', 0, { x: 138, still: true, hpMul: 4 }], ['knight', 0, { x: 182, still: true, hpMul: 3 }], ['box', 0, { x: 228, still: true, hpMul: 3 }]]) });
        ff(1.9);
        b.setLength(80);
        b.gauge = 100;
        b.special();
        ff(0.3);
      },
      step(t, at) { at('snd', 0, () => MB.Audio.play('special')); },
    },
    // ZONE：ピッタリを続けると ZONE に入る（ここからは急所にピッタリを当て続ける）
    zone: {
      setup() {
        start({ mode: 'story', tapeId: 'pro', stage: stage(3, [['slime', 0, { x: 120 }], ['slime', 0.2, { x: 150 }], ['slime', 0.4, { x: 200 }], ['slime', 1.4], ['slime', 2.2], ['slime', 3]]) });
        ff(1.5);
      },
      step(t, at) {
        at('z', 0.02, () => B().enterZone());
        if (t > 0.04) aim();
      },
    },
    // ラスボス：0 をずらす
    boss: {
      setup() {
        const b = start({ mode: 'story', tapeId: 'pro', stage: D.stageById('4-5'), seed: 5 });
        b.bot = true;
        ffUntil((x) => x.zeroOff !== 0 && x.zeroT > 2.2 && x.p.state === 'idle', 260);
        b.p.hp = b.p.maxHp;
      },
      step() {},
    },
    // 測定パズル「誘爆」
    puzzle: {
      setup() {
        closeModals();
        UI.startPuzzle(D.makePuzzle(D.puzzleById('P3')));
        ff(1.9);
        B().setLength(36);
      },
      step(t, at) {
        if (t < 0.36) roll(60, 4);
        at('sw', 0.4, swing);
      },
    },
    // 目測10本勝負
    eye: {
      setup() {
        closeModals();
        UI.startEye({ seed: 20261208 });
        ffUntil((x) => x.eye.cur && !x.eye.cur.dead, 5);
        B().setLength(40);
      },
      step(t, at) {
        const b = B(), E = b.eye;
        const target = E.cur && !E.cur.dead ? b.geo(E.cur).c : null;
        if (t < 0.6 && target) roll(target, 5);
        at('sw', 0.66, swing);
      },
    },
    // 無限道場：強化3択
    boon: {
      setup() {
        const b = start({ mode: 'endless', world: 3 });
        for (let i = 0; i < 1200 && !b.choosing; i++) {
          for (const e of b.enemies) if (!e.dead) b.kill(e);
          b.queue.length = 0;
          b.update(1 / 60);
        }
      },
      step(t, at) {
        at('snd', 0.02, () => MB.Audio.play('boon'));
        at('pick', 1.12, () => { const b = B(); if (b.offer) UI.pickBoon(b.offer.opts[1]); });
      },
    },
    // 挑戦状が届いた
    challenge: {
      setup() {
        closeModals();
        UI.startDemo();
        UI.show('title');
      },
      step(t, at) {
        at('ch', 0.05, () => UI.offerChallenge({ m: 'd', t: 'pro', x: 'wind', s: 12345, i: '2026-12-08', sc: 18420, n: 'たろう', f: 1 }));
      },
    },
    // おわり：タイトル画面（後ろでデモが動く）
    end: {
      setup() {
        closeModals();
        UI.startDemo();
        UI.show('title');
      },
      step() {},
    },
  };

  PV.setup = function (id) {
    PV.rec = false;
    PV.cur = SHOTS[id];
    PV.done = {};
    PV.nImpact = 0;
    PV.marks.length = 0;
    // 撮るたびに同じ動きになるよう、乱数もショットごとに固定する
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    Math.random = MB.U.mulberry32(h || 1);
    PV.cur.setup();
    PV.prevState = B() && B().p ? B().p.state : '';
    PV.rec = true;
  };
  PV.step = function (t, T) {
    PV.T = T;
    PV.now0 = performance.now();
    const b = B();
    // 振りが当たった瞬間（swing → それ以外）を数える
    if (b && b.p) {
      const s = b.p.state;
      if (PV.prevState === 'swing' && s !== 'swing') { PV.nImpact++; mark('impact' + PV.nImpact); }
      PV.prevState = s;
    }
    const at = (k, when, fn) => { if (t >= when && !PV.done[k]) { PV.done[k] = 1; fn(); } };
    PV.cur.step(t, at);
    return PV.marks.splice(0);
  };
})();
