/* メジャーバトル — ゲームデータ（メジャー・ズレモン・ステージ・ミッション・実績） */
(function (MB) {
  'use strict';
  const D = {};

  // ---------- メジャー（武器） ----------
  // standout = まっすぐ立っていられる限界（cm）。超えると振った時に折れることがある。
  D.TAPES = {
    std: {
      name: 'スタンダード', sub: '2m・19mm幅', maxLen: 200, standout: 150, tip: 10,
      swingBase: 0.13, swingK: 0.0015, recover: 0.12, power: 1.0, hp: 100,
      special: 'issen', sp: '全長一閃', spPower: 2.4, spDesc: '最大まで伸ばして、画面の敵すべてを斬る。',
      cost: 0, req: null, desc: 'まずはこれ。クセのないバランス型。',
    },
    pocket: {
      name: 'ポケット', sub: '1m・キーホルダー型', maxLen: 100, standout: 100, tip: 12,
      swingBase: 0.085, swingK: 0.0011, recover: 0.08, power: 0.82, hp: 110,
      special: 'renda', sp: '千本ピッタリ', spDesc: '近くの敵の急所を、自動で6連続ピッタリ斬り。',
      cost: 300, req: '1-2', desc: '短いけど速い。絶対に折れない接近戦の名手。',
    },
    cloth: {
      name: '布メジャー', sub: '150cm・洋裁用', maxLen: 150, standout: 999, tip: 9, whip: 3,
      swingBase: 0.11, swingK: 0.0013, recover: 0.1, power: 1.12, hp: 95,
      special: 'bind', sp: 'ぐるぐる巻き', spDesc: '敵すべてを4秒しばる。しばっている間はダメージ1.5倍。',
      cost: 600, req: '1-4', desc: 'しなるムチ。折れないかわりに先端が±3cmブレる。',
    },
    pro: {
      name: 'プロ・ワイド', sub: '5.5m・25mm幅', maxLen: 280, standout: 225, tip: 10,
      swingBase: 0.17, swingK: 0.0018, recover: 0.15, power: 1.3, hp: 120,
      special: 'issen', sp: '全長一閃・極', spPower: 3.2, spDesc: '2.8mの全長で、画面の敵すべてを叩き斬る。',
      cost: 900, req: '1-5', desc: '長くて重い。遠くの敵ほど大ダメージ。',
    },
    laser: {
      name: 'レーザー', sub: '光学式距離計', maxLen: 250, standout: 250, tip: 10, guide: true,
      swingBase: 0.12, swingK: 0.0012, recover: 0.1, power: 0.85, hp: 100,
      special: 'lockon', sp: 'ロックオン', spDesc: '次の8回、長さを自動で急所に合わせる。',
      cost: 1200, req: '2-5', desc: '着地点が床に光る。ピッタリの練習にも。',
    },
    gold: {
      name: '黄金メジャー', sub: '伝説の一本', maxLen: 260, standout: 230, tip: 12,
      swingBase: 0.12, swingK: 0.0013, recover: 0.1, power: 1.5, hp: 130,
      special: 'jikan', sp: '時よ止まれ', spDesc: '5秒間、敵の時間を止める。',
      cost: 3000, req: '3-5', desc: 'すべてが最高級。世界に一本だけ。',
    },
  };
  D.TAPE_ORDER = ['std', 'pocket', 'cloth', 'pro', 'laser', 'gold'];

  // ---------- メジャー強化（メジャーごと・各3段階） ----------
  D.UPGRADES = {
    reach: { name: 'リーチ', desc: (lv) => `最大の長さ +${lv * 5}cm・限界 +${lv * 6}cm` },
    speed: { name: '速さ', desc: (lv) => `振り・戻りが ${lv * 6}% 速い` },
    power: { name: '威力', desc: (lv) => `ダメージ +${lv * 8}%` },
  };
  D.UPG_ORDER = ['reach', 'speed', 'power'];
  D.UPG_MAX = 3;
  const UPG_TIER = { std: 1, pocket: 1, cloth: 1.2, pro: 1.5, laser: 1.5, gold: 2 };
  D.upgCost = (tapeId, lv) => Math.round([150, 350, 700][lv] * (UPG_TIER[tapeId] || 1) / 10) * 10;
  // 強化と刻印を反映したメジャーの性能（今日の測定・デモは強化なしの公平ルール）
  D.tapeStats = function (id, save, mode) {
    const t = { ...D.TAPES[id] };
    if (!save || mode === 'daily' || mode === 'demo') return t;
    const u = (save.upg && save.upg[id]) || {};
    const r = u.reach || 0, s = u.speed || 0, p = u.power || 0;
    t.maxLen += r * 5;
    if (t.standout < 999) t.standout = Math.min(t.maxLen, t.standout + r * 6);
    const k = 1 - s * 0.06;
    t.swingBase *= k; t.swingK *= k; t.recover *= k;
    t.power *= 1 + p * 0.08;
    return t;
  };

  // ---------- 刻印（買って装備。今日の測定では無効） ----------
  D.PERKS = {
    seimitsu: { name: '精密', desc: 'ピッタリの判定が 1.5cm → 2.2cm に広がる', cost: 900 },
    sentan: { name: '鋭い先端', desc: '先端・急所・ピッタリのダメージ +20%', cost: 700 },
    kamae: { name: '見切り', desc: 'ジャストガードの受付が 0.2秒 → 0.28秒', cost: 600 },
    meisou: { name: '瞑想', desc: '集中ゲージが 1.5倍長持ち', cost: 450 },
    tsuri: { name: '釣り名人', desc: 'フックで引き寄せる距離 +50%・気絶 +0.5秒', cost: 600 },
    zone: { name: '没頭', desc: 'ゾーンの時間 +3秒', cost: 800 },
    ganjo: { name: '頑丈', desc: '最大HP +20', cost: 550 },
    kinun: { name: '金運', desc: 'もらえるコイン +25%', cost: 1000 },
  };
  D.PERK_ORDER = Object.keys(D.PERKS);
  D.perkSlots = (save) => (save.cleared['4-5'] ? 3 : 2);

  // ---------- 着せ替え ----------
  D.SKINS = {
    classic: { name: 'クラシック', case: '#E8322B', caseDark: '#A9201B', blade: '#FFD21F', tick: '#1B1B1F', num: '#E8322B', cost: 0 },
    mint: { name: 'ミントソーダ', case: '#35C4A8', caseDark: '#1F8E79', blade: '#F7FFFB', tick: '#16443B', num: '#E8322B', cost: 300 },
    sakura: { name: 'さくら', case: '#F58AB0', caseDark: '#C9567F', blade: '#FFF0F5', tick: '#5C2338', num: '#D6336C', cost: 300 },
    stealth: { name: 'ステルス', case: '#2A2B30', caseDark: '#111216', blade: '#2F3036', tick: '#FFD21F', num: '#FFD21F', cost: 400 },
    wood: { name: '木目', case: '#9A6A3E', caseDark: '#6B4524', blade: '#F3E3C0', tick: '#3A2614', num: '#B23A1E', cost: 400 },
    neon: { name: 'ネオン', case: '#1D1F2B', caseDark: '#0B0C12', blade: '#B6FF3B', tick: '#10140A', num: '#FF2E7E', cost: 500 },
    gold: { name: '黄金', case: '#D9A520', caseDark: '#9C7410', blade: '#FFE58A', tick: '#5A3E00', num: '#B3261E', cost: 1500 },
    cosmo: { name: 'コスモ', case: '#3B3F8F', caseDark: '#232663', blade: '#E7ECFF', tick: '#1B1D45', num: '#FF4FA3', cost: 800 },
  };
  D.SKIN_ORDER = ['classic', 'mint', 'sakura', 'stealth', 'wood', 'neon', 'gold', 'cosmo'];

  // ---------- ズレモン（敵） ----------
  // w,h: 大きさ(cm) / reach: 攻撃が届く距離 / weak: 急所（ox: 中心からのずれ cm, oy: 高さの割合, r: 半径 cm）
  D.ENEMIES = {
    slime: { name: 'ズレスライム', hp: 30, w: 32, h: 26, speed: 20, beh: 'walk', reach: 6, atk: 8, windup: 0.75, cool: 1.3, weak: [{ ox: 0, oy: 0.5, r: 5 }], score: 100, color: '#62C370', desc: 'のそのそ近づく基本のズレモン。体のまん中が急所。' },
    hopper: { name: 'ピョンスライム', hp: 36, w: 30, h: 28, speed: 0, beh: 'hop', hopDist: 34, hopT: 0.36, hopRest: 0.95, reach: 6, atk: 9, windup: 0.7, cool: 1.2, weak: [{ ox: 0, oy: 0.5, r: 5 }], score: 120, color: '#4FB3E8', desc: '跳ねて近づく。着地して止まった瞬間がねらい目。' },
    box: { name: 'ダンボッチ', hp: 80, w: 48, h: 46, speed: 15, beh: 'stopgo', walkT: 1.5, stopT: 1.1, reach: 6, atk: 13, windup: 0.9, cool: 1.5, kbRes: 0.45, weak: [{ ox: 14, oy: 0.86, r: 5 }], score: 200, color: '#C8935A', desc: 'かたい段ボール。急所は背中側のフタ。いつもより少し長めに。' },
    knight: { name: 'クギ兵', hp: 60, w: 40, h: 56, speed: 18, beh: 'stopgo', walkT: 1.2, stopT: 0.9, reach: 8, atk: 14, windup: 0.85, cool: 1.4, kbRes: 0.3, shield: { w: 13, hp: 3 }, weak: [{ ox: 11, oy: 0.78, r: 5 }], score: 220, color: '#8A94A6', desc: '前の板は先端を弾く。盾の後ろの急所をねらうか、3回たたいて壊せ。' },
    fly: { name: 'トンボット', hp: 34, w: 34, h: 18, fly: { y: 62, amp: 8 }, speed: 26, beh: 'fly', reach: 34, atk: 10, windup: 0.65, cool: 1.6, weak: [{ ox: 0, oy: 0.5, r: 6 }], score: 180, color: '#3FC1B0', desc: '空を飛ぶ。届く長さは床の距離ではなく「ナナメの長さ」。横80・高さ60なら100cm！' },
    hound: { name: 'ダッシュわんこ', hp: 46, w: 46, h: 30, speed: 45, beh: 'dash', standoff: 175, aimT: 1.15, dashSpeed: 230, reach: 6, atk: 15, windup: 0.1, cool: 0.6, weak: [{ ox: -14, oy: 0.7, r: 5 }], score: 220, color: '#E0A33A', desc: '遠くで身構えて一気に突進。止まっている間に斬るか、突っ込む先を読め。' },
    thrower: { name: 'ネジ投げ職人', hp: 50, w: 34, h: 50, speed: 30, beh: 'thrower', hold: [140, 190], throwCd: 2.6, projDmg: 10, reach: 6, atk: 8, windup: 0.8, cool: 1.5, weak: [{ ox: 0, oy: 0.8, r: 5 }], score: 220, color: '#B86FD9', desc: '遠くからネジを投げる。ジャストガードか、メジャーの先端を当てれば打ち返せる！' },
    ninja: { name: 'マアイ忍者', hp: 64, w: 30, h: 50, speed: 120, beh: 'maai', margin: 16, react: 0.45, reach: 8, atk: 16, windup: 0.35, cool: 0.9, weak: [{ ox: 0, oy: 0.7, r: 4 }], score: 300, color: '#3D4A5C', desc: 'キミのメジャーの長さを読んで、間合いのすぐ外に立つ。素早く伸ばして斬れ！' },
    turtle: { name: 'カメジャク', hp: 90, w: 58, h: 34, speed: 11, beh: 'walk', reach: 6, atk: 14, windup: 1.0, cool: 1.6, armor: true, kbRes: 0.6, weak: [{ ox: -24, oy: 0.55, r: 4 }], score: 280, color: '#6E9E4F', desc: '甲羅は急所以外をぜんぶ弾く。前に出た顔の◎をピッタリねらえ。' },
    bomb: { name: 'バクダンボール', hp: 22, w: 32, h: 32, speed: 24, beh: 'bomb', reach: 6, fuse: 0.9, boom: { r: 55, dmg: 45, pdmg: 18 }, weak: [{ ox: 0, oy: 0.5, r: 6 }], score: 150, color: '#E2574C', desc: '先端で叩くと爆発して、まわりの敵を巻きこむ。近づかれると自爆。' },
    healer: { name: 'ボンドさん', hp: 55, w: 32, h: 46, speed: 36, beh: 'healer', hold: 210, healCd: 3.6, heal: 14, reach: 6, atk: 6, windup: 0.9, cool: 1.5, weak: [{ ox: 0, oy: 0.75, r: 5 }], score: 260, color: '#F4F1E8', desc: '後ろで仲間を回復する。長く伸ばして先に倒そう。' },
    spring: { name: 'バネット', hp: 50, w: 30, h: 42, speed: 9, beh: 'spring', amp: 45, freq: 2.2, reach: 6, atk: 12, windup: 0.6, cool: 1.3, weak: [{ ox: 0, oy: 0.62, r: 5 }], score: 240, color: '#D6A21E', desc: 'びよんびよん前後する。往復の端で止まる一瞬をねらえ。' },
    splitter: { name: 'ワレスライム', hp: 50, w: 44, h: 34, speed: 16, beh: 'walk', reach: 6, atk: 10, windup: 0.8, cool: 1.3, split: 'mini', weak: [{ ox: 0, oy: 0.5, r: 5 }], score: 200, color: '#9B6BD6', desc: '倒すと2匹に分裂する。' },
    mini: { name: 'コズレ', hp: 14, w: 18, h: 16, speed: 34, beh: 'walk', reach: 5, atk: 5, windup: 0.5, cool: 1.0, weak: [{ ox: 0, oy: 0.5, r: 4 }], score: 60, color: '#B794E6', desc: '分裂した小さいズレモン。すばやい。' },
    ukisura: { name: 'ウキスライム', hp: 40, w: 32, h: 26, fly: { y: 58, amp: 28 }, speed: 18, beh: 'fly', reach: 34, atk: 10, windup: 0.7, cool: 1.6, weak: [{ ox: 0, oy: 0.5, r: 5 }], score: 220, color: '#B58CFF', desc: '無重力でふわふわ上下する。高さが変わるとナナメの長さも変わる。低いところに来た瞬間をねらえ。' },
    drone: { name: '測量ドローン', hp: 44, w: 36, h: 18, fly: { y: 72, amp: 6 }, speed: 30, beh: 'drone', hold: [105, 150], shotCd: 3.4, projDmg: 10, reach: 34, atk: 10, windup: 0.6, cool: 1.4, weak: [{ ox: 0, oy: 0.5, r: 5 }], score: 260, color: '#5AD1E6', desc: '遠くから赤いレーザーで撃ってくる（打ち返せない）。ガードで防いで、ナナメの長さで撃ち落とせ。' },
    // ---- 目測10本勝負の的（図鑑には出ない） ----
    mato: { hidden: true, name: '的', hp: 1, w: 16, h: 46, speed: 0, beh: 'mato', reach: 0, atk: 0, weak: [{ ox: 0, oy: 0.78, r: 3 }], score: 0, color: '#F4F1E8', desc: '' },
    matoFly: { hidden: true, name: '風船の的', hp: 1, w: 22, h: 22, fly: { y: 70, amp: 0 }, speed: 0, beh: 'mato', reach: 0, atk: 0, weak: [{ ox: 0, oy: 0.5, r: 3 }], score: 0, color: '#FF6B8A', desc: '' },
    // ---- ボス ----
    rival: { boss: true, rival: true, name: 'ライバル マキ', hp: 420, w: 30, h: 58, speed: 70, beh: 'rival', reach: 6, atk: 16, windup: 0.6, cool: 0.9, kbRes: 0.55, weak: [{ ox: 0, oy: 0.62, r: 5 }], score: 4000, color: '#2E8BFF', desc: 'もう一人のメジャー使い。頭の上の数字がマキのメジャーの長さ。キミまでの距離より短ければ届かない――その時がスキ！ ふだんは先端を受け流す。' },
    kingbox: { boss: true, name: 'キングダンボール', hp: 620, w: 100, h: 118, speed: 7, beh: 'kingbox', reach: 8, atk: 22, windup: 1.1, cool: 2.0, kbRes: 0.88, weak: [{ ox: 0, oy: 1.0, r: 7, open: true }], score: 3000, color: '#B8834A', desc: '工房の主。フタが開いた時だけ急所が見える。手下を呼ぶ。' },
    nogisu: { boss: true, name: 'ノギス将軍', hp: 950, w: 70, h: 130, speed: 70, beh: 'nogisu', reach: 10, atk: 20, windup: 0.9, cool: 1.4, kbRes: 0.8, margin: 22, react: 0.6, clampReach: 150, weak: [{ ox: 14, oy: 0.72, r: 4 }], score: 5000, color: '#A9B4C2', desc: 'すべてを測る将軍。間合いを読み、遠くからアゴではさみに来る。アゴが開いた瞬間がチャンス。' },
    genki: { boss: true, name: 'メートル原器', hp: 1500, w: 56, h: 150, speed: 30, beh: 'genki', reach: 10, atk: 24, windup: 1.0, cool: 1.6, kbRes: 0.9, weak: [{ ox: 0, oy: 0.6, r: 6 }], score: 8000, color: '#D9D4C7', desc: '世界の「1m」を決めていた原器。寸法を狂わせる第3章の主。' },
    zeroking: { boss: true, name: 'ゼロテン大王', hp: 1900, w: 64, h: 140, speed: 26, beh: 'zeroking', reach: 10, atk: 24, windup: 0.95, cool: 1.5, kbRes: 0.85, weak: [{ ox: 0, oy: 0.55, r: 6 }], score: 12000, color: '#7A5CFF', desc: 'メジャーの「0」をずらしてくる宇宙の支配者。表示の数字ではなく、床の着地点と「あと何cm」を信じろ。' },
  };

  // ---------- ステージ ----------
  // waves: [{ msg?, list: [[敵, 出現秒, {x, still}]] }]
  const W = (list, msg) => ({ list, msg });
  D.WORLDS = [
    { name: '第1章 工房', sub: 'メジャーの基本をおぼえよう', bgm: 'w1', bg: 'workshop' },
    { name: '第2章 建設現場', sub: '空・突進・飛び道具・間合い読み', bgm: 'w2', bg: 'site' },
    { name: '第3章 寸法の果て', sub: '狂った寸法を取り戻せ', bgm: 'w3', bg: 'edge' },
    { name: '第4章 宇宙ステーション', sub: '無重力・送風口・低い通路・スロープ', bgm: 'w4', bg: 'space' },
    { name: '外伝 ライバル', sub: 'もう一人のメジャー使い（2-5 クリアで解放）', bgm: 'rival', bg: 'dojo', req: '2-5' },
  ];
  D.STAGES = [
    { id: '1-1', world: 0, name: 'はじめての計測', reward: 60, par: 90, waves: [
      W([['slime', 0, { x: 95, still: true }]], '画面を上下にドラッグ（↑↓キー・ホイール）でメジャーを伸ばして、タップ（スペース）で振り下ろせ！'),
      W([['slime', 0, { x: 112, still: true }], ['slime', 0.2, { x: 142, still: true }]], '赤い◎が急所。先端をピッタリ当てると大ダメージ！'),
      W([['slime', 0], ['slime', 3.2]], '敵は近づいて攻撃してくる！「ガード」で防げ。攻撃の直前に押すとジャストガード！'),
      W([['slime', 0], ['slime', 2.2], ['hopper', 4.4], ['slime', 6]]),
    ], missions: [{ t: 'perfect', n: 1 }, { t: 'dmg', max: 20 }, { t: 'just', n: 3 }] },
    { id: '1-2', world: 0, name: 'ぴょんぴょん工房', reward: 80, par: 90, waves: [
      W([['hopper', 0], ['hopper', 2.5], ['hopper', 5]], '跳ねる敵は、着地して止まった瞬間をねらえ！'),
      W([['slime', 0], ['hopper', 1.5], ['slime', 3], ['hopper', 4.5]]),
      W([['hopper', 0], ['hopper', 1], ['slime', 2.5], ['hopper', 3.5], ['slime', 5], ['hopper', 6]]),
    ], missions: [{ t: 'just', n: 6 }, { t: 'combo', n: 5 }, { t: 'noBody' }] },
    { id: '1-3', world: 0, name: 'ダンボッチ来襲', reward: 100, par: 110, intro: true, waves: [
      W([['box', 0, { x: 112, still: true }]], 'ダンボッチの急所は背中側のフタ！ 体の前より少し長めに伸ばそう。'),
      W([['box', 0], ['slime', 2], ['slime', 4]]),
      W([['box', 0], ['hopper', 1.5], ['box', 4], ['slime', 5.5]]),
    ], missions: [{ t: 'perfect', n: 3 }, { t: 'dmg', max: 30 }, { t: 'time', max: 100 }] },
    { id: '1-4', world: 0, name: '盾と釘', reward: 120, par: 120, intro: true, waves: [
      W([['knight', 0, { x: 118, still: true }]], 'クギ兵の前の板は先端を弾く！ 盾の後ろをねらうか、3回たたいて壊せ。'),
      W([['knight', 0], ['slime', 2.5], ['hopper', 4]]),
      W([['knight', 0], ['box', 2], ['knight', 4.5], ['hopper', 6]]),
    ], missions: [{ t: 'just', n: 8 }, { t: 'noBuckle' }, { t: 'avgErr', max: 6 }] },
    { id: '1-5', world: 0, name: 'BOSS キングダンボール', reward: 250, par: 150, boss: true, waves: [
      W([['slime', 0], ['hopper', 1.5], ['box', 3]]),
      W([['kingbox', 0]], 'キングダンボールのフタが開いた時だけ、急所をねらえる！'),
    ], missions: [{ t: 'perfect', n: 3 }, { t: 'dmg', max: 45 }, { t: 'combo', n: 8 }] },

    { id: '2-1', world: 1, name: '空からトンボ', reward: 140, par: 110, intro: true, waves: [
      W([['fly', 0, { x: 80, still: true }]], '空中の敵は「ナナメの長さ」！ 横80cm・高さ60cmなら、100cmで届く。'),
      W([['fly', 0], ['slime', 1.5], ['fly', 3.5]]),
      W([['fly', 0], ['hopper', 1], ['fly', 2.5], ['box', 4], ['fly', 5.5]]),
    ], missions: [{ t: 'just', n: 8 }, { t: 'dmg', max: 30 }, { t: 'combo', n: 6 }] },
    { id: '2-2', world: 1, name: 'ダッシュわんこ', reward: 150, par: 120, intro: true, waves: [
      W([['hound', 0]], 'わんこは遠くで止まってから突進してくる。止まっている間がチャンス！'),
      W([['hound', 0], ['slime', 1.5], ['hound', 4]]),
      W([['hound', 0], ['fly', 1.5], ['knight', 3], ['hound', 5]]),
    ], missions: [{ t: 'perfect', n: 3 }, { t: 'jg', n: 2 }, { t: 'dmg', max: 40 }] },
    { id: '2-3', world: 1, name: 'ネジ投げ職人', reward: 160, par: 120, intro: true, waves: [
      W([['thrower', 0]], '飛んでくるネジはガードで防げる。ジャストガードか、メジャーの先端を当てれば打ち返せる！'),
      W([['thrower', 0], ['slime', 1], ['hopper', 3], ['thrower', 4]]),
      W([['thrower', 0], ['knight', 1.5], ['fly', 3], ['thrower', 5], ['hound', 6]]),
    ], missions: [{ t: 'reflect', n: 1 }, { t: 'just', n: 10 }, { t: 'time', max: 110 }] },
    { id: '2-4', world: 1, name: '間合い外しの忍', reward: 180, par: 130, intro: true, waves: [
      W([['ninja', 0]], 'マアイ忍者はキミの長さを読んで、すぐ外に立つ。一気に伸ばして斬れ！'),
      W([['ninja', 0], ['slime', 1.5], ['fly', 3]]),
      W([['ninja', 0], ['ninja', 3], ['hound', 4.5], ['thrower', 6]]),
    ], missions: [{ t: 'just', n: 10 }, { t: 'jg', n: 3 }, { t: 'avgErr', max: 6 }] },
    { id: '2-5', world: 1, name: 'BOSS ノギス将軍', reward: 400, par: 180, boss: true, waves: [
      W([['knight', 0], ['fly', 1.5], ['hound', 3]]),
      W([['nogisu', 0]], 'ノギス将軍はアゴで遠くからはさむ！ アゴが開いたら前の大きな◎が急所だ。'),
    ], missions: [{ t: 'perfect', n: 4 }, { t: 'jg', n: 3 }, { t: 'dmg', max: 50 }] },

    { id: '3-1', world: 2, name: 'カメの甲羅', reward: 200, par: 130, intro: true, waves: [
      W([['turtle', 0]], 'カメジャクの甲羅は急所以外を弾く。前に出た顔の◎だけをねらえ！'),
      W([['bomb', 0], ['slime', 0.6], ['slime', 1.2], ['turtle', 3]], 'バクダンボールは先端で叩くと爆発！ 敵が集まったところで叩こう。'),
      W([['turtle', 0], ['bomb', 2], ['hopper', 2.6], ['knight', 4], ['bomb', 6]]),
    ], missions: [{ t: 'perfect', n: 4 }, { t: 'combo', n: 8 }, { t: 'dmg', max: 40 }] },
    { id: '3-2', world: 2, name: 'バネ地獄', reward: 220, par: 140, intro: true, waves: [
      W([['spring', 0]], 'バネットは前後にゆれる。往復の端で止まる一瞬をねらえ！'),
      W([['splitter', 0], ['spring', 2], ['fly', 3.5]]),
      W([['spring', 0], ['splitter', 1.5], ['spring', 3], ['hound', 4.5], ['thrower', 6]]),
    ], missions: [{ t: 'just', n: 12 }, { t: 'noBuckle' }, { t: 'time', max: 120 }] },
    { id: '3-3', world: 2, name: 'ボンドの癒し手', reward: 240, par: 140, intro: true, waves: [
      W([['healer', 0], ['box', 1], ['slime', 2]], 'ボンドさんは後ろで仲間を回復する。長く伸ばして先に倒せ！'),
      W([['healer', 0], ['turtle', 1], ['knight', 2.5], ['fly', 4]]),
      W([['healer', 0], ['ninja', 1.5], ['bomb', 3], ['splitter', 4], ['thrower', 5.5]]),
    ], missions: [{ t: 'perfect', n: 5 }, { t: 'combo', n: 10 }, { t: 'avgErr', max: 5 }] },
    { id: '3-4', world: 2, name: '総力戦', reward: 280, par: 160, waves: [
      W([['hound', 0], ['fly', 1], ['thrower', 2], ['spring', 3.5]]),
      W([['ninja', 0], ['turtle', 1], ['bomb', 2.5], ['healer', 3], ['knight', 4.5]]),
      W([['splitter', 0], ['ninja', 1.5], ['hound', 3], ['fly', 3.5], ['thrower', 5], ['box', 6]]),
    ], missions: [{ t: 'perfect', n: 6 }, { t: 'jg', n: 4 }, { t: 'dmg', max: 50 }] },
    { id: '3-5', world: 2, name: 'BOSS メートル原器', reward: 600, par: 220, boss: true, waves: [
      W([['fly', 0], ['knight', 1], ['spring', 2.5], ['thrower', 4]]),
      W([['genki', 0]], 'メートル原器は寸法を狂わせる。床の数字が信じられなくなったら、自分の目を信じろ！'),
    ], missions: [{ t: 'perfect', n: 6 }, { t: 'combo', n: 12 }, { t: 'dmg', max: 60 }] },
    // ---- 第4章：地形ギミック ----
    { id: '4-1', world: 3, name: '無重力区画', reward: 320, par: 130, intro: true, env: { float: { amp: 7, freq: 0.75 } }, waves: [
      W([['slime', 0, { x: 120, still: true }]], '無重力でメジャーの先端がふわふわ伸び縮みする！ 下の「今 +4cm」を見て、ズレが0に近い瞬間に振れ！'),
      W([['ukisura', 0], ['slime', 1.5], ['hopper', 3]], 'ウキスライムは上下に漂う。低い位置に来た時がナナメの長さが短い。'),
      W([['ukisura', 0], ['knight', 1], ['ukisura', 2.5], ['hound', 4]]),
    ], missions: [{ t: 'perfect', n: 4 }, { t: 'zone', n: 1 }, { t: 'dmg', max: 40 }] },
    { id: '4-2', world: 3, name: '送風ダクト', reward: 340, par: 130, intro: true, env: { wind: { max: 9, period: 4.5 } }, waves: [
      W([['slime', 0, { x: 100, still: true }], ['slime', 0.3, { x: 135, still: true }]], '送風口の風で、先端が流される！ 画面上の「風 →+6cm」なら、その分だけ短く伸ばそう。'),
      W([['drone', 0], ['slime', 1], ['hound', 2.5]], '測量ドローンのレーザーは打ち返せない。ガードで防いで、ナナメで撃ち落とせ。'),
      W([['drone', 0], ['thrower', 1.5], ['ukisura', 3], ['knight', 4.5]]),
    ], missions: [{ t: 'just', n: 10 }, { t: 'jg', n: 3 }, { t: 'avgErr', max: 6 }] },
    { id: '4-3', world: 3, name: '低い通路', reward: 360, par: 140, intro: true, env: { ceiling: 112 }, waves: [
      W([['box', 0, { x: 130, still: true }]], '天井が低くて、天井より長いメジャーは振りかぶれない（威力が落ちる）。先端で当てたら下ドラッグ（↓キー）でフック！ 引き寄せて短く斬れ！'),
      W([['ninja', 0], ['slime', 1.5], ['thrower', 3]], 'フックで引き寄せた敵は少し気絶する。そのまま同じ長さで斬れば、また同じ場所に当たる！'),
      W([['knight', 0], ['ninja', 1.5], ['healer', 2.5], ['turtle', 4]]),
    ], missions: [{ t: 'hook', n: 5 }, { t: 'perfect', n: 4 }, { t: 'dmg', max: 45 }] },
    { id: '4-4', world: 3, name: 'スロープ', reward: 380, par: 150, intro: true, env: { slope: { x0: 85, deg: 24 } }, waves: [
      W([['slime', 0, { x: 135, still: true }]], '坂の床の目盛りは「床にそった長さ」。メジャーはまっすぐ届くから、坂の上では目盛りより少し短くていい！'),
      W([['hopper', 0], ['box', 1], ['spring', 2.5], ['fly', 4]]),
      W([['bomb', 0], ['splitter', 1], ['drone', 2.5], ['knight', 3.5], ['hound', 5]]),
    ], missions: [{ t: 'perfect', n: 5 }, { t: 'zone', n: 1 }, { t: 'combo', n: 10 }] },
    { id: '4-5', world: 3, name: 'FINAL ゼロテン大王', reward: 1000, par: 240, boss: true, env: {}, waves: [
      W([['ukisura', 0], ['drone', 1], ['knight', 2.5], ['ninja', 4]]),
      W([['zeroking', 0]], 'ゼロテン大王はメジャーの「0」をずらす！ 表示の数字はウソになる。床の着地点と「あと何cm」を信じろ！'),
    ], missions: [{ t: 'perfect', n: 8 }, { t: 'hook', n: 3 }, { t: 'dmg', max: 70 }] },
    // ---- 外伝：ライバル（2-5 クリアで解放） ----
    { id: 'R-1', world: 4, req: '2-5', name: 'ライバル登場', reward: 300, par: 120, intro: true, waves: [
      W([['rival', 0, { hpMul: 0.6 }]], 'ライバルのマキが勝負をいどんできた！ 頭の上の数字がマキのメジャーの長さ。キミまでの距離（足元の目盛り）より短ければ届かない！'),
    ], missions: [{ t: 'jg', n: 2 }, { t: 'revenge', n: 1 }, { t: 'dmg', max: 32 }] },
    { id: 'R-2', world: 4, name: 'マキの特訓', reward: 350, par: 150, intro: true, waves: [
      W([['hound', 0], ['knight', 1.5], ['slime', 3], ['hopper', 4.5]], 'マキ「まずは準備運動！」 目の前まで来た敵は「バチン」（Qキー）ではじき飛ばせる。メジャーは5cmに戻るよ。'),
      W([['rival', 0, { hpMul: 0.8 }], ['knight', 4], ['hopper', 9]], 'マキ「仲間も連れてきたよ。近づかれたらバチン！」'),
    ], missions: [{ t: 'snap', n: 2 }, { t: 'perfect', n: 4 }, { t: 'jg', n: 3 }] },
    { id: 'R-3', world: 4, name: '決着！ライバル', reward: 600, par: 200, boss: true, waves: [
      W([['ninja', 0], ['fly', 1.5], ['spring', 3], ['thrower', 4.5]]),
      W([['rival', 0, { hpMul: 1.15 }], ['ninja', 12]], 'マキ「本気でいくよ！」 体力が減ると、キミのメジャーを引っぱって長さを狂わせてくる。「！」が出たらガード！'),
    ], missions: [{ t: 'revenge', n: 2 }, { t: 'jg', n: 4 }, { t: 'dmg', max: 50 }] },
  ];
  D.stageById = (id) => D.STAGES.find((s) => s.id === id);
  // 遊べるか：前のステージをクリア（外伝は req のステージ）
  D.stageOpen = function (i, save) {
    const s = D.STAGES[i];
    if (!s) return false;
    if (s.req) return !!save.cleared[s.req];
    return i === 0 || !!save.cleared[D.STAGES[i - 1].id];
  };
  // クリア後の「次へ」：同じ章の次、または解放条件のない次の章
  D.nextStage = function (id) {
    const i = D.STAGES.findIndex((s) => s.id === id);
    const n = D.STAGES[i + 1];
    if (!n) return null;
    return n.world === D.STAGES[i].world || !n.req ? n : null;
  };

  // ---------- ミッション ----------
  D.missionText = function (m) {
    switch (m.t) {
      case 'perfect': return `ピッタリ ${m.n}回以上`;
      case 'just': return `急所ヒット ${m.n}回以上`;
      case 'combo': return `最大コンボ ${m.n}以上`;
      case 'dmg': return `被ダメージ ${m.max}以下`;
      case 'time': return `${m.max}秒以内にクリア`;
      case 'noBody': return '腹打ち 0回';
      case 'noBuckle': return '折れ 0回';
      case 'avgErr': return `平均誤差 ${m.max}cm以下`;
      case 'jg': return `ジャストガード ${m.n}回以上`;
      case 'reflect': return `ネジ打ち返し ${m.n}回以上`;
      case 'hook': return `フックで引き寄せ ${m.n}回以上`;
      case 'zone': return `ゾーン突入 ${m.n}回以上`;
      case 'revenge': return `リベンジ ${m.n}回以上`;
      case 'snap': return `バチンではじく ${m.n}回以上`;
      default: return '';
    }
  };
  D.missionOk = function (m, r) {
    const s = r.stats;
    switch (m.t) {
      case 'perfect': return s.perfect >= m.n;
      case 'just': return s.perfect + s.just >= m.n;
      case 'combo': return s.maxCombo >= m.n;
      case 'dmg': return s.dmgTaken <= m.max;
      case 'time': return r.time <= m.max;
      case 'noBody': return s.body === 0;
      case 'noBuckle': return s.buckle === 0;
      case 'avgErr': return r.avgErr != null && r.avgErr <= m.max;
      case 'jg': return s.jg >= m.n;
      case 'reflect': return s.reflect >= m.n;
      case 'hook': return s.hook >= m.n;
      case 'zone': return s.zone >= m.n;
      case 'revenge': return (s.revenge || 0) >= m.n;
      case 'snap': return (s.snap || 0) >= m.n;
      default: return false;
    }
  };

  // ---------- 無限道場：ウェーブを越えるたびに選ぶ強化（その回だけ） ----------
  D.BOONS = {
    reach: { name: 'のびるメジャー', desc: '最大の長さ +10cm・限界 +10cm', max: 3, apply: (b) => { b.tape.maxLen += 10; if (b.tape.standout < 999) b.tape.standout = Math.min(b.tape.maxLen, b.tape.standout + 10); } },
    speed: { name: '早業', desc: '振りと戻りが 8% 速くなる', max: 3, apply: (b) => { b.tape.swingBase *= 0.92; b.tape.swingK *= 0.92; b.tape.recover *= 0.92; } },
    power: { name: '鋭い刃', desc: 'ダメージ +12%', max: 5, apply: (b) => { b.tape.power *= 1.12; } },
    ptol: { name: '精密な目', desc: 'ピッタリの判定 +0.4cm', max: 3, apply: (b) => { b.ptol += 0.4; } },
    heal: { name: 'ひと休み', desc: '今すぐ HP を 35 回復', max: 99, apply: (b) => { b.p.hp = Math.min(b.p.maxHp, b.p.hp + 35); } },
    maxhp: { name: 'たくましさ', desc: '最大HP +15（そのぶん回復も）', max: 3, apply: (b) => { b.p.maxHp += 15; b.p.hp += 15; } },
    pheal: { name: 'ピッタリ回復', desc: 'ピッタリを出すたびに HP +3', max: 3 },
    hook: { name: '釣り上手', desc: 'フックで引く距離 +35%・気絶 +0.4秒', max: 2 },
    gauge: { name: '必殺充電', desc: '必殺ゲージのたまり +25%', max: 3 },
    zone: { name: '没入', desc: 'ゾーンが ピッタリ2連続で始まる', max: 1 },
    revenge: { name: '倍返し', desc: 'リベンジの威力 1.5倍 → 2.5倍', max: 1 },
    snap: { name: 'バネ仕掛け', desc: 'バチンの待ち時間が半分・はじく距離 1.5倍', max: 1 },
    jg: { name: '見切り', desc: 'ジャストガードの受付 +0.08秒', max: 2, apply: (b) => { b.jgWin += 0.08; } },
    risk: { name: '背水の陣', desc: 'スコア +30%・受けるダメージ +30%', max: 3 },
    chain: { name: '衝撃波', desc: 'ピッタリで、となりの敵にも 40% のダメージ', max: 1 },
    focus: { name: '深呼吸', desc: '集中ゲージの回復が 2倍', max: 1 },
  };
  D.BOON_ORDER = Object.keys(D.BOONS);
  D.pickBoons = function (have, r, hpRatio) {
    const pool = D.BOON_ORDER.filter((k) => (have[k] || 0) < D.BOONS[k].max);
    const w = (k) => (k === 'heal' ? (hpRatio < 0.5 ? 3 : hpRatio < 0.85 ? 1 : 0.2) : 1);
    const out = [];
    while (out.length < 3 && pool.length) {
      const tot = pool.reduce((a, k) => a + w(k), 0);
      let x = r() * tot, i = 0;
      for (; i < pool.length - 1; i++) { x -= w(pool[i]); if (x <= 0) break; }
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  };

  // ---------- 測定パズル（詰めメジャー） ----------
  // 敵は動かない。振れる回数が決まっている。体力は「●」：ピッタリ3・急所2・先端1（腹打ち0）
  // v = { dx: 全体のずらし, k: 大きさの倍率 }（今日の1問で数字を変えるため）
  const PZ = (id, o) => ({ id, dx: [-6, 6], ...o });
  D.PUZZLES = [
    PZ('P1', { name: 'はじめの一問', tape: 'std', n: 2, best: 2, msg: '敵の上の●が体力。ピッタリ＝3、急所＝2、先端＝1 削れる。2振りで全部たおせ！',
      list: (v) => [['slime', { x: 70 + v.dx, pips: 3 }], ['slime', { x: 125 + v.dx, pips: 3 }]] }),
    PZ('P2', { name: 'ドカンと一発', tape: 'std', n: 1, best: 1, msg: 'バクダンボールを先端で叩くと爆発！ まわりの敵も巻きこむ。1振りで全部たおせ！',
      list: (v) => [['slime', { x: 40 + v.dx, pips: 3 }], ['bomb', { x: 95 + v.dx, pips: 1 }], ['slime', { x: 148 + v.dx, pips: 3 }]] }),
    PZ('P3', { name: '誘爆', tape: 'std', n: 1, best: 1, msg: '爆発でたおれたバクダンも爆発する。メジャーが届かない敵も、爆発なら届く！',
      list: (v) => [['bomb', { x: 60 + v.dx, pips: 1 }], ['bomb', { x: 115 + v.dx, pips: 1 }], ['bomb', { x: 170 + v.dx, pips: 1 }], ['slime', { x: 225 + v.dx, pips: 3 }]] }),
    PZ('P4', { name: 'ナナメの一太刀', tape: 'std', n: 1, best: 1, dx: [0, 0], msg: '空中の敵までは「ナナメの長さ」。床の敵と同じ長さなら、1振りで2体斬れる！',
      list: (v) => [['slime', { x: Math.round(100 * v.k), pips: 3 }], ['fly', { x: Math.round(80 * v.k), y: Math.round(60 * v.k), pips: 3 }]] }),
    PZ('P5', { name: '盾をはがせ', tape: 'pocket', n: 2, best: 2, perf: 1, msg: 'ポケット（1m）では盾の後ろの急所に届かない…。盾に当てて、すぐ下へ払う（↓キー）と「フック」！ 引き寄せて盾もはがせる。',
      list: (v) => [['knight', { x: 105 + v.dx, pips: 3 }]] }),
    PZ('P6', { name: '引き寄せてドカン', tape: 'pro', n: 2, best: 2, dx: [-6, 4], msg: '遠くの敵（●4）は、先端で叩いてフック。バクダンのそばまで引き寄せろ！',
      list: (v) => [['bomb', { x: 90 + v.dx, pips: 1 }], ['slime', { x: 145 + v.dx, pips: 3 }], ['slime', { x: 230 + v.dx, pips: 4 }]] }),
    PZ('P7', { name: '天井の下で', tape: 'std', n: 2, best: 2, env: () => ({ ceiling: 100 }), msg: '天井より長いと振りかぶれず、ピッタリでも1しか削れない。カメはフックで引き寄せて、短く斬れ！',
      list: (v) => [['turtle', { x: 150 + v.dx, pips: 3 }]] }),
    PZ('P8', { name: '坂の上', tape: 'std', n: 4, best: 2, env: (v) => ({ slope: { x0: 60 + v.dx, deg: 30 } }), msg: '坂の目盛りは「床にそった長さ」。メジャーはまっすぐ届くから、目盛りより少し短い！ 2振りなら★2。',
      list: (v) => [['slime', { x: 100 + v.dx, pips: 3 }], ['slime', { x: 140 + v.dx, pips: 3 }]] }),
    PZ('P9', { name: '分裂注意', tape: 'std', n: 3, best: 2, msg: 'ワレスライムは、たおすと2匹に分かれる。どっちから斬る？ 順番が大事！',
      list: (v) => [['splitter', { x: 100 + v.dx, pips: 3 }], ['bomb', { x: 145 + v.dx, pips: 1 }]] }),
    PZ('P10', { name: '総仕上げ', tape: 'std', n: 2, best: 2, dx: [-6, 0], msg: 'いちばん奥の敵は●4。ピッタリでも1振りでは足りない。フックとバクダン、順番を考えろ！',
      list: (v) => [['bomb', { x: 40 + v.dx, pips: 1 }], ['knight', { x: 110 + v.dx, pips: 3 }], ['slime', { x: 165 + v.dx, pips: 4 }]] }),
  ];
  D.makePuzzle = function (tpl, v = { dx: 0, k: 1 }) {
    return { id: tpl.id, name: tpl.name, tape: tpl.tape, n: tpl.n, best: tpl.best, perf: tpl.perf || 0, msg: tpl.msg, env: tpl.env ? tpl.env(v) : {}, list: tpl.list(v) };
  };
  D.puzzleById = (id) => D.PUZZLES.find((p) => p.id === id);
  // 今日の1問：日付で問題をえらび、位置を少しずらす（毎日数字が変わる）
  D.dailyPuzzle = function (seed, key) {
    const r = MB.U.mulberry32(seed);
    const pool = D.PUZZLES.slice(1);
    const tpl = pool[Math.floor(r() * pool.length)];
    const dx = Math.round(tpl.dx[0] + r() * (tpl.dx[1] - tpl.dx[0]));
    const k = [0.8, 0.9, 1, 1.1, 1.2][Math.floor(r() * 5)];
    const P = D.makePuzzle(tpl, { dx, k });
    P.id = 'D-' + key;
    P.daily = true;
    P.base = tpl.id;
    P.name = '今日の1問「' + tpl.name + '」';
    return P;
  };

  // ---------- デイリーの変化 ----------
  D.MODS = {
    noRuler: { name: '目かくし定規', desc: '床の数字が消える。目測だけが頼り！' },
    tinyWeak: { name: '急所ちっちゃ', desc: '急所の大きさが半分。' },
    fast: { name: 'せっかち', desc: '敵の動きが1.3倍速い。' },
    heavy: { name: '重いメジャー', desc: '振りが遅いが、威力1.3倍。' },
    glass: { name: 'ガラスの体', desc: 'HPが半分。かわりにスコア1.5倍。' },
    giant: { name: '巨大化', desc: '敵も急所も大きくなる。' },
    wind: { name: '強風', desc: '風で先端が流される。風の数字を読んで補正！', env: { wind: { max: 8, period: 5 } } },
    ceiling: { name: '低い天井', desc: '天井が低くて長いメジャーは振りかぶれない。フックを使え！', env: { ceiling: 135 } },
    float: { name: '無重力', desc: '先端がふわふわ伸び縮みする。タイミングが命！', env: { float: { amp: 6, freq: 0.8 } } },
  };
  D.MOD_ORDER = Object.keys(D.MODS);

  // ---------- 目測ランク ----------
  D.rankOf = function (avg) {
    if (avg == null) return { name: '—', tier: 0 };
    if (avg <= 1.5) return { name: '神の目', tier: 6 };
    if (avg <= 3) return { name: '匠', tier: 5 };
    if (avg <= 5) return { name: '職人', tier: 4 };
    if (avg <= 8) return { name: '一人前', tier: 3 };
    if (avg <= 12) return { name: '見習い', tier: 2 };
    return { name: '目分量', tier: 1 };
  };

  // ---------- 実績（称号） ----------
  D.ACHIEVEMENTS = [
    { id: 'firstPerfect', name: 'はじめてのピッタリ', desc: 'ピッタリを1回出す', test: (s) => s.total.perfect >= 1 },
    { id: 'perfect50', name: 'ピッタリ職人', desc: 'ピッタリ通算50回', test: (s) => s.total.perfect >= 50 },
    { id: 'perfect300', name: 'ミリの申し子', desc: 'ピッタリ通算300回', test: (s) => s.total.perfect >= 300 },
    { id: 'combo10', name: 'リズム測量', desc: '10コンボ達成', test: (s) => s.total.bestCombo >= 10 },
    { id: 'combo30', name: '連続測定マシーン', desc: '30コンボ達成', test: (s) => s.total.bestCombo >= 30 },
    { id: 'jg10', name: 'ジャストガーディアン', desc: 'ジャストガード通算10回', test: (s) => s.total.jg >= 10 },
    { id: 'reflect', name: 'ネジ返し', desc: 'ネジを打ち返す', test: (s) => s.total.reflect >= 1 },
    { id: 'buckle', name: '折れても曲がらない', desc: 'メジャーを折ってしまう', test: (s) => s.total.buckle >= 1 },
    { id: 'long', name: 'ロングレンジ', desc: '200cm以上でピッタリ', test: (s) => s.total.perfectLong },
    { id: 'short', name: 'ゼロ距離', desc: '25cm以下でピッタリ', test: (s) => s.total.perfectShort },
    { id: 'noDamage', name: 'ノーダメ測量士', desc: 'ダメージ0でステージクリア', test: (s) => s.total.noDamageClear },
    { id: 'godEye', name: '神の目', desc: '10回以上振って平均誤差1.5cm以下でクリア', test: (s) => s.total.godEye },
    { id: 'boss1', name: 'ダンボール解体', desc: 'キングダンボールを倒す', test: (s) => !!s.cleared['1-5'] },
    { id: 'boss2', name: 'ノギス超え', desc: 'ノギス将軍を倒す', test: (s) => !!s.cleared['2-5'] },
    { id: 'boss3', name: '新しい1m', desc: 'メートル原器を倒す', test: (s) => !!s.cleared['3-5'] },
    { id: 'stars', name: '完全測定', desc: 'ストーリーの★をすべて集める', test: (s) => Object.values(s.stars).reduce((a, b) => a + b, 0) >= D.STAGES.length * 3 },
    { id: 'daily3', name: '三日坊主卒業', desc: '今日の測定を3日連続', test: (s) => s.daily.streak >= 3 },
    { id: 'daily7', name: '毎日測定', desc: '今日の測定を7日連続', test: (s) => s.daily.streak >= 7 },
    { id: 'endless10', name: '無限の間合い', desc: '無限道場で10ウェーブ到達', test: (s) => s.endlessWave >= 10 },
    { id: 'collector', name: 'メジャーコレクター', desc: 'メジャーをすべて集める', test: (s) => D.TAPE_ORDER.every((k) => s.tapes[k]) },
    { id: 'boss4', name: 'ゼロ点回復', desc: 'ゼロテン大王を倒す', test: (s) => !!s.cleared['4-5'] },
    { id: 'hook20', name: '引っかけ名人', desc: 'フックで通算20回引き寄せる', test: (s) => (s.total.hook || 0) >= 20 },
    { id: 'zone1', name: 'ゾーン突入', desc: 'ピッタリ3連続でゾーンに入る', test: (s) => (s.total.zone || 0) >= 1 },
    { id: 'zone10', name: '没頭の境地', desc: 'ゾーン通算10回', test: (s) => (s.total.zone || 0) >= 10 },
    { id: 'maxed', name: '改造の鬼', desc: 'メジャー1本をすべて最大まで強化', test: (s) => Object.values(s.upg || {}).some((u) => u.reach >= 3 && u.speed >= 3 && u.power >= 3) },
    { id: 'perks', name: '刻印師', desc: '刻印を4つ集める', test: (s) => Object.keys(s.perks || {}).length >= 4 },
    { id: 'revenge1', name: 'やり返し', desc: '惜しかった次の一振りでピッタリ（リベンジ）', test: (s) => (s.total.revenge || 0) >= 1 },
    { id: 'revenge20', name: '倍返し職人', desc: 'リベンジ通算20回', test: (s) => (s.total.revenge || 0) >= 20 },
    { id: 'snap10', name: 'バチン名人', desc: 'バチンで通算10体はじく', test: (s) => (s.total.snap || 0) >= 10 },
    { id: 'rival', name: '好敵手', desc: 'ライバル マキに勝つ', test: (s) => !!s.cleared['R-3'] },
    { id: 'endless20', name: '道場の主', desc: '無限道場で20ウェーブ到達', test: (s) => s.endlessWave >= 20 },
    { id: 'puzzle5', name: '詰めメジャー初段', desc: '測定パズルを5問クリア', test: (s) => D.PUZZLES.filter((p) => ((s.puzzle || {}).stars || {})[p.id] >= 1).length >= 5 },
    { id: 'puzzleAll', name: '詰めメジャー名人', desc: '測定パズル全問で★3', test: (s) => D.PUZZLES.every((p) => ((s.puzzle || {}).stars || {})[p.id] >= 3) },
    { id: 'eye800', name: '目測の達人', desc: '目測10本勝負で800点以上', test: (s) => ((s.eye || {}).best || 0) >= 800 },
    { id: 'challenge', name: '受けて立つ', desc: '挑戦状の相手に勝つ', test: (s) => (s.total.chWin || 0) >= 1 },
  ];

  D.TIPS = [
    '前回の着地点は床にうっすら残る。「あと何cm」を目で覚えよう。',
    'ドラッグ中は時間がゆっくりになる（集中ゲージ）。使いすぎ注意。',
    '長いほど威力は上がるが、振りが遅くなる。限界を超えると折れることも。',
    '敵の攻撃の直前にガードを押すとジャストガード。必殺ゲージがたまる。',
    '敵が攻撃のために力をためている時に斬ると、カウンターで1.5倍。',
    '空中の敵は「ナナメの長さ」。三平方の定理が武器になる。',
    '結果画面の「クセ診断」で、短めに振りがちか長めに振りがちかがわかる。',
    '「今日の測定」は毎日ちがう敵とメジャー。結果をシェアして友だちと勝負！',
    '先端で当てた直後に下ドラッグ（↓キー）でフック。敵を引き寄せて、盾もはがせる。',
    'ピッタリ3連続でゾーン突入。敵がゆっくりになって、スコア2倍！',
    '刻印は2つまで装備できる（4-5クリアで3つ）。ショップの「刻印」から。',
    '風の日は「風 →+5cm」なら5cm短く。坂の上は床の目盛りより少し短く。',
    '「惜しい！」の次の一振りでピッタリを出すと「リベンジ」。威力1.5倍！',
    '目の前まで来た敵は「バチン」（Qキー）ではじき飛ばせる。メジャーは5cmに戻る。',
    'ライバルのマキは、頭の上の数字が自分までの距離より短いと届かない。そこがスキ！',
    '結果画面の「挑戦状」で、同じ条件の勝負を友だちに送れる。',
  ];

  MB.DATA = D;
})(window.MB);
