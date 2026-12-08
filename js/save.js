/* メジャーバトル — セーブデータ（この端末の localStorage のみ。サーバーなし＝0円） */
(function (MB) {
  'use strict';
  const KEY = 'majorbattle.save.v1';
  const defaults = () => ({
    coins: 0,
    stars: {},        // stageId → 0..3（取ったミッションのビット）
    missions: {},     // stageId → [bool,bool,bool]
    cleared: {},
    best: {},         // stageId → score
    tapes: { std: true },
    equip: 'std',
    skins: { classic: true },
    skin: 'classic',
    upg: {},          // tapeId → { reach, speed, power }（0..3）
    perks: {},        // 持っている刻印
    perkEq: [],       // 装備中の刻印（2つ。4-5 クリアで3つ）
    ach: {},
    title: '',
    seenEnemies: {},
    endlessBest: 0,
    endlessWave: 0,
    daily: { date: '', best: 0, streak: 0, last: '', plays: 0 },
    puzzle: { stars: {}, used: {} },  // 測定パズル：id → ★の数・最少の振り数
    dpuzzle: { date: '', stars: 0, used: 0 }, // 今日の1問
    eye: { best: 0, plays: 0, today: '', todayBest: 0 },
    name: '',         // 挑戦状に入れる名前（なくてもよい）
    total: { swings: 0, perfect: 0, just: 0, jg: 0, reflect: 0, buckle: 0, kills: 0, hook: 0, zone: 0, revenge: 0, snap: 0, chWin: 0, bestCombo: 0, perfectLong: false, perfectShort: false, noDamageClear: false, godEye: false, plays: 0 },
    settings: { se: 0.8, bgm: 0.55, vib: true, sens: 1, swingMode: 'tap', guide: false, lefty: false, reduce: false, focus: true, speed: 1 },
  });
  const S = { data: defaults(), ok: true };

  function merge(base, saved) {
    for (const k of Object.keys(saved || {})) {
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && saved[k] && typeof saved[k] === 'object') merge(base[k], saved[k]);
      else base[k] = saved[k];
    }
    return base;
  }
  S.load = function () {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) S.data = merge(defaults(), JSON.parse(raw));
    } catch (e) { S.ok = false; }
  };
  S.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { S.ok = false; }
  };
  S.reset = function () {
    S.data = defaults();
    S.save();
  };
  S.totalStars = () => Object.values(S.data.stars).reduce((a, b) => a + b, 0);
  S.load();
  MB.Save = S;
})(window.MB);
