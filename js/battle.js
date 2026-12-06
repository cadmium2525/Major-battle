/*
 * メジャーバトル — バトルエンジン
 * 座標は cm。x=0 がメジャーの出口（床の定規の 0）、y=0 が床。
 * メジャーは (0,0) を支点に、真上(90°) → 前(0°) へ振り下ろす。先端の着地点 = 長さ L。
 */
(function (MB) {
  'use strict';
  const U = MB.U;
  const D = MB.DATA;
  const SPAWN_X = 318;
  const PERFECT_TOL = 1.5;
  const JG_WIN = 0.2;
  const MIN_L = 5;
  const Q_RANK = { miss: 0, body: 1, shield: 1, armor: 1, tip: 2, just: 3, perfect: 4 };
  const Q_MULT = { body: 0.4, tip: 1, just: 2, perfect: 3, shield: 0, armor: 0 };
  const Q_KB = { body: 60, tip: 150, just: 230, perfect: 330 };
  const HOOK_OK = { body: 1, tip: 1, just: 1, perfect: 1, shield: 1, armor: 1 };
  const HOOK_WIN = 0.6;
  // 無限道場で 5 ウェーブごとに変わる地形
  const ENDLESS_ENV = {
    wind: { env: { wind: { max: 8, period: 5 } }, msg: '地形：強風！ 風の数字のぶん、長さを直そう。' },
    ceiling: { env: { ceiling: 130 }, msg: '地形：低い天井！ 長いメジャーは振りかぶれない。フックを使え！' },
    float: { env: { float: { amp: 6, freq: 0.8 } }, msg: '地形：無重力！ 先端のズレが0に近い瞬間に振れ！' },
    slope: { env: { slope: { x0: 90, deg: 20 } }, msg: '地形：スロープ！ 坂の上は床の目盛りより少し短く。' },
  };
  let uid = 1;

  class Battle {
    constructor(cfg) {
      this.cfg = cfg;
      this.mode = cfg.mode;
      this.stage = cfg.stage || null;
      this.tapeId = cfg.tapeId;
      const sv = MB.Save.data;
      // 強化と刻印（今日の測定・デモは公平ルールで無効）
      this.tape = D.tapeStats(cfg.tapeId, cfg.noUpg ? null : sv, this.mode);
      this.perk = {};
      if (this.mode !== 'daily' && this.mode !== 'demo') {
        for (const k of cfg.perks || sv.perkEq || []) if (D.PERKS[k] && (cfg.perks || sv.perks[k])) this.perk[k] = true;
      }
      this.ptol = this.perk.seimitsu ? 2.2 : PERFECT_TOL;
      this.jgWin = this.perk.kamae ? 0.28 : JG_WIN;
      this.skin = D.SKINS[cfg.skinId] || D.SKINS.classic;
      this.mods = cfg.mods || {};
      this.rng = cfg.seed != null ? U.mulberry32(cfg.seed) : Math.random;
      this.world = cfg.world != null ? cfg.world : this.stage ? this.stage.world : 3;
      this.bg = cfg.bg || (this.stage ? D.WORLDS[this.stage.world].bg : this.mode === 'demo' ? 'workshop' : 'dojo');
      this.bot = !!cfg.bot;
      this.t = 0;
      this.realT = 0;
      const hp = Math.round(this.tape.hp * (this.mods.glass ? 0.5 : 1)) + (this.perk.ganjo ? 20 : 0);
      this.p = { hp, maxHp: hp, state: 'idle', L: Math.min(60, this.tape.maxLen), guard: false, guardAt: -9, stun: 0, hurtT: 0, swing: null, recT: 0, recMax: 0.1, jgT: 0, winT: 0 };
      this.Lf = this.p.L;
      this.adjusting = false;
      this.lastAdjustAt = -9;
      this.retractAcc = 0;
      this.focus = 1;
      this.focusOn = false;
      this.gauge = 0;
      this.combo = 0;
      this.enemies = [];
      this.projs = [];
      this.parts = [];
      this.pops = [];
      this.fx = { shake: 0, flash: 0, flashColor: '#fff', hitstop: 0, slow: 1, slowT: 0, stamp: null, banner: null, red: 0, special: 0 };
      this.waveIdx = -1;
      this.queue = [];
      this.waveT = 0;
      this.waveGap = -1;
      this.waves = this.buildWaves();
      this.stats = { swings: 0, perfect: 0, just: 0, tip: 0, body: 0, miss: 0, blocked: 0, buckle: 0, errs: [], maxCombo: 0, dmgTaken: 0, jg: 0, reflect: 0, kills: 0, hook: 0, zone: 0, maxL: 0, minL: 999, perfectLong: false, perfectShort: false, timeline: [] };
      this.score = 0;
      this.ended = false;
      this.result = null;
      this.endT = 0;
      this.sp = null;
      this.lockon = 0;
      this.timeStop = 0;
      this.ghost = null;
      this.boss = null;
      this.coach = null;
      this.hints = new Set();
      this.paused = false;
      this.bufferedSwing = false;
      this.scramble = null;
      this.listeners = {};
      // フック・ゾーン・地形
      this.hookable = null;
      this.pullFx = null;
      this.riseT = 0;
      this.zone = 0;
      this.zoneCap = 12;
      this.pstreak = 0;
      this.zeroOff = 0;
      this.zeroT = 0;
      const env = { ...((this.stage && this.stage.env) || {}), ...(cfg.env || {}) };
      for (const k of Object.keys(this.mods)) if (D.MODS[k] && D.MODS[k].env) Object.assign(env, D.MODS[k].env);
      this.setEnv(env);
      this.nextWave();
    }

    // ---------- 地形（天井・風・坂・無重力） ----------
    setEnv(env) {
      this.env = env || {};
      const w = this.env.wind;
      this.wind = w ? { v: this.windPick(w.max), next: this.windPick(w.max), t: w.period, max: w.max, period: w.period } : null;
    }
    windPick(max) {
      let v = 0;
      for (let i = 0; i < 6; i++) { v = Math.round((this.rng() * 2 - 1) * max); if (Math.abs(v) >= 2) break; }
      return v;
    }
    floatOff(t = this.t) {
      const f = this.env.float;
      return f ? f.amp * Math.sin(t * f.freq * Math.PI * 2) : 0;
    }
    // 振った瞬間に先端がずれる量（風＋無重力）
    envOff() { return (this.wind ? this.wind.v : 0) + this.floatOff(); }
    // 天井より長いと、その角度からしか振れない
    ceilAng(L) {
      const c = this.env.ceiling;
      return c && L > c ? (Math.asin(c / L) * 180) / Math.PI : 90;
    }
    gnd(x) {
      const s = this.env.slope;
      return s && x > s.x0 ? (x - s.x0) * Math.tan((s.deg * Math.PI) / 180) : 0;
    }
    radAt(x) { return this.env.slope ? Math.hypot(x, this.gnd(x)) : x; }
    // 長さ L の先端が床（坂）に着く x
    landX(L) {
      if (!this.env.slope || L <= this.env.slope.x0) return L;
      let lo = this.env.slope.x0, hi = L;
      for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (this.radAt(m) < L) lo = m; else hi = m; }
      return (lo + hi) / 2;
    }
    landAng(L) {
      const x = this.landX(L);
      return (Math.atan2(this.gnd(x), x) * 180) / Math.PI;
    }

    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, a) { (this.listeners[ev] || []).forEach((f) => f(a)); }
    sfx(name, o) { if (this.mode !== 'demo') MB.Audio.play(name, o); }
    vib(ms) { if (this.mode !== 'demo') U.vibrate(ms); }

    // ---------- ウェーブ ----------
    buildWaves() {
      if (this.mode === 'story') return this.stage.waves;
      if (this.mode === 'daily') {
        const r = this.rng;
        const waves = [];
        for (let n = 2; n <= 7; n++) waves.push(this.genWave(n, r));
        waves.push({ list: [[U.pick(['kingbox', 'nogisu'], r), 0, { hpMul: 0.55 }], ['slime', 3], ['fly', 6]] });
        return waves;
      }
      return null; // endless / demo は都度つくる
    }
    genWave(n, r = Math.random) {
      if (this.mode !== 'daily' && n % 5 === 0) {
        const bosses = ['kingbox', 'nogisu', 'genki', 'zeroking'];
        const b = bosses[Math.floor(n / 5 - 1) % 4];
        return { list: [[b, 0, { hpMul: 0.55 + n * 0.03 }], ['slime', 4], ['hopper', 8]] };
      }
      const pool = [['slime', 1], ['hopper', 1.2]];
      if (n >= 2) pool.push(['box', 2]);
      if (n >= 3) pool.push(['knight', 2], ['fly', 1.5]);
      if (n >= 4) pool.push(['hound', 2], ['thrower', 2]);
      if (n >= 6) pool.push(['ninja', 3], ['turtle', 2.5], ['bomb', 1.5]);
      if (n >= 7) pool.push(['ukisura', 2], ['drone', 2.5]);
      if (n >= 8) pool.push(['healer', 2.5], ['spring', 2], ['splitter', 2.5]);
      let budget = 3 + n * 1.6;
      const list = [];
      let t = 0;
      const gap = Math.max(0.9, 2.6 - n * 0.12);
      while (budget > 0.9 && list.length < 10) {
        const [id, cost] = U.pick(pool, r);
        list.push([id, t, { hpMul: 1 + Math.max(0, n - 6) * 0.07 }]);
        budget -= cost;
        t += gap * (0.7 + r() * 0.6);
      }
      return { list };
    }
    nextWave() {
      this.waveIdx++;
      let wave;
      if (this.waves) {
        if (this.waveIdx >= this.waves.length) { this.allWavesDone = true; return; }
        wave = this.waves[this.waveIdx];
      } else {
        wave = this.genWave(this.waveIdx + 1);
        if (this.waveIdx > 0 && this.mode === 'endless') {
          this.p.hp = Math.min(this.p.maxHp, this.p.hp + 8);
          this.addScore(300 * this.waveIdx);
          const n = this.waveIdx + 1;
          if (n % 5 === 0) this.setEnv({});
          else if (n > 5 && n % 5 === 1) {
            const k = U.pick(Object.keys(ENDLESS_ENV), this.rng);
            this.setEnv(ENDLESS_ENV[k].env);
            this.envMsg = ENDLESS_ENV[k].msg;
          }
        }
      }
      this.queue = wave.list.map(([id, at, o]) => ({ id, at, o: o || {} }));
      this.waveT = 0;
      this.waveGap = -1;
      const isBoss = wave.list.some(([id]) => D.ENEMIES[id].boss);
      const total = this.waves ? this.waves.length : null;
      if (this.mode !== 'demo') {
        if (isBoss) {
          this.fx.banner = { text: 'BOSS', sub: D.ENEMIES[wave.list.find(([id]) => D.ENEMIES[id].boss)[0]].name, t: 0, life: 2.4, boss: true };
          this.sfx('bossWarn');
          this.emit('boss', wave.list.find(([id]) => D.ENEMIES[id].boss)[0]);
        } else {
          this.fx.banner = { text: `WAVE ${this.waveIdx + 1}${total ? ' / ' + total : ''}`, t: 0, life: 1.6 };
          this.sfx('wave');
        }
      }
      if (wave.msg) this.say(wave.msg, 6.5);
      else if (this.envMsg) this.say(this.envMsg, 4);
      this.envMsg = null;
    }
    say(text, life = 4) {
      this.coach = { text, t: 0, life };
      this.emit('coach', this.coach);
    }
    hint(key, text) {
      if (this.mode !== 'story' || this.bot) return;
      if (!(this.stage.world === 0 || this.stage.intro)) return;
      if (this.hints.has(key)) return;
      this.hints.add(key);
      this.say(text, 4.2);
    }

    spawn(id, o = {}) {
      const def = D.ENEMIES[id];
      const giant = this.mods.giant ? 1.25 : 1;
      const w = def.w * giant, h = def.h * giant;
      const hpMul = (o.hpMul || 1) * (this.mode === 'endless' || this.mode === 'demo' ? 1 + this.waveIdx * 0.04 : 1);
      const e = {
        uid: uid++, id, def, w, h,
        x: o.x != null ? o.x : SPAWN_X + w / 2,
        y: def.fly ? def.fly.y : 0,
        hp: Math.round(def.hp * hpMul), maxHp: Math.round(def.hp * hpMul),
        state: 'walk', st: 0, t: this.rng() * 10, kbv: 0, stun: 0, flash: 0, bound: 0,
        dead: false, dying: 0, still: !!o.still, vx: 0, px: 0, hopY: 0, gt: 0,
        shieldHp: def.shield ? def.shield.hp : 0,
        weak: def.weak.map((w0) => ({ ...w0, ox: w0.ox * giant, r: w0.r * giant * (this.mods.tinyWeak ? 0.55 : 1) })),
        flapOpen: false, decoys: null, phase: 1, timer: 0, timer2: 0, hold: null, targetX: null, jaw: 0,
      };
      if (def.fly && o.x != null && o.still) e.y = 60; // チュートリアル：横80・高さ60
      if (def.beh === 'thrower') e.hold = def.hold[0] + this.rng() * (def.hold[1] - def.hold[0]);
      if (def.beh === 'spring') e.anchor = e.x;
      e.px = e.x;
      this.enemies.push(e);
      if (def.boss) {
        this.boss = e;
        this.sfx('bossIntro');
      }
      MB.Save.data.seenEnemies[id] = true;
      return e;
    }

    // ---------- 入力 ----------
    canAdjust() {
      return !this.ended && !this.paused && (this.p.state === 'idle' || this.p.state === 'recover') && !this.sp && !this.pullFx;
    }
    adjust(dcm) {
      if (!this.canAdjust()) return;
      if (this.hookable) this.dropHook();
      const prev = this.p.L;
      this.Lf = U.clamp(this.Lf + dcm, MIN_L, this.tape.maxLen);
      const now = Math.round(this.Lf);
      this.lastAdjustAt = this.realT;
      if (now === prev) return;
      this.p.L = now;
      if (Math.floor(now / 10) !== Math.floor(prev / 10)) {
        this.sfx('tick10', { rate: 0.9 + Math.min(now, 280) / 600 });
        this.vib(4);
      } else this.sfx('tick', { rate: 0.85 + Math.min(now, 280) / 400 });
      if (now < prev) {
        this.retractAcc += prev - now;
        if (this.retractAcc > 40) { this.sfx('retract'); this.retractAcc = 0; }
      } else this.retractAcc = 0;
    }
    setLength(L) { this.Lf = L; this.p.L = Math.round(L); }
    setAdjusting(on) { this.adjusting = on; }
    swing() {
      if (this.ended || this.paused || this.sp) return;
      const st = this.p.state;
      if (this.pullFx) this.bufferedSwing = true;
      else if (st === 'idle' && !this.p.guard) this.startSwing();
      else if (st === 'recover' || st === 'swing') this.bufferedSwing = true;
    }
    guard(on) {
      if (this.ended) return;
      if (on && !this.p.guard) this.p.guardAt = this.t;
      this.p.guard = on;
      if (on) { this.bufferedSwing = false; if (this.hookable) this.dropHook(); }
    }
    special() {
      if (this.ended || this.paused || this.gauge < 100 || this.sp) return false;
      if (!(this.p.state === 'idle' || this.p.state === 'recover')) return false;
      this.gauge = 0;
      const p = this.p;
      p.guard = false;
      p.state = 'idle';
      p.swing = null;
      this.bufferedSwing = false;
      this.hookable = null;
      this.pullFx = null;
      this.sfx('special');
      this.vib(30);
      this.emit('special');
      // カットイン（この間は時間が止まる）→ 終わったら技が出る
      const life = this.bot ? 0 : MB.Save.data.settings.reduce ? 0.8 : 1.15;
      if (life > 0) {
        this.sp = { kind: 'cutin' };
        this.fx.cutin = { t: 0, life, tapeId: this.tapeId, name: this.tape.sp, tape: this.tape.name, seed: Math.random() * 1000 };
      } else this.startSpecial();
      return true;
    }
    startSpecial() {
      const k = this.tape.special;
      this.sp = null;
      this.fx.special = 1.2;
      this.hitstop(0.06);
      if (k === 'issen') {
        this.sp = { kind: 'issen', t: 0, T: 0.6, done: false, prevL: this.p.L };
        this.p.state = 'special';
      } else if (k === 'renda') {
        this.sp = { kind: 'renda', n: 6, prevL: this.p.L };
        this.p.state = 'idle';
        this.rendaNext();
      } else if (k === 'bind') {
        this.sfx('bind');
        for (const e of this.alive()) { e.bound = 4; if (e.state === 'windup') { e.state = 'walk'; e.st = 0; } }
      } else if (k === 'lockon') {
        this.sfx('lockon');
        this.lockon = 8;
      } else if (k === 'jikan') {
        this.sfx('timestop');
        this.timeStop = 5;
      }
    }
    rendaNext() {
      const sp = this.sp;
      const tgt = this.autoTarget();
      if (!tgt || sp.n <= 0) {
        this.setLength(sp.prevL);
        this.sp = null;
        return;
      }
      sp.n--;
      this.startSwing({ L: U.clamp(Math.round(tgt.wc + tgt.e.vx * 0.08), MIN_L, this.tape.maxLen), T: 0.08, auto: true });
    }
    autoTarget(any) {
      let best = null;
      for (const e of this.alive()) {
        const g = this.geo(e);
        const ws = this.activeWeak(e);
        const wc = ws.length ? this.wcOf(e, g, ws[0].ox) : g.c;
        if (wc > this.tape.maxLen && !any) continue;
        if (!best || g.r0 < best.r0) best = { e, wc, r0: g.r0 };
      }
      return best;
    }

    // ---------- フック（当てた直後に下へ払うと引き寄せる） ----------
    dropHook() {
      this.hookable = null;
      if (this.p.state !== 'swing') this.riseT = 0.14;
    }
    pull() {
      const h = this.hookable;
      if (!h || this.ended || this.paused || this.sp) return false;
      const e = h.e;
      this.hookable = null;
      if (e.dead) { this.riseT = 0.14; return false; }
      const boss = !!e.def.boss;
      const front = e.x - e.w / 2;
      const res = e.def.kbRes || 0;
      let amt = U.clamp((front - 12) * 0.65, 0, 110) * (1 - res * 0.7) * (this.perk.tsuri ? 1.5 : 1);
      amt = Math.round(U.clamp(amt, 0, Math.max(0, front - 10)));
      e.pull = { from: e.x, to: e.x - amt, t: 0, T: 0.2 };
      e.kbv = 0;
      e.hookCd = 2.5;
      e.stun = Math.max(e.stun, (boss ? 0.4 : 0.9) + (this.perk.tsuri ? 0.5 : 0));
      if (e.state === 'windup' || e.state === 'fuse' || e.state === 'jawOpen' || e.state === 'aim' || e.state === 'aimShot') { e.state = 'walk'; e.st = 0; e.jawWeak = null; e.jaw = 0; }
      let sub = amt > 0 ? `${amt}cm 引き寄せ` : '気絶';
      if (e.def.shield && e.shieldHp > 0) {
        e.shieldHp = 0;
        sub = '盾はがし！';
        this.sfx('shieldBreak');
        for (let i = 0; i < 10; i++) this.addPart({ kind: 'chip', x: e.x - e.w / 2, y: e.y + e.h * 0.5, vx: U.rnd(-160, -20), vy: U.rnd(40, 180), life: 0.8, color: '#C9A46A', size: 5 });
      }
      if (e.def.beh === 'maai') { e.stun = Math.max(e.stun, 1.4); e.targetX = null; e.timer = e.def.react; sub = '引きずり出し！'; }
      if (e.def.beh === 'thrower') e.hold = 0;
      if (e.def.beh === 'spring') e.anchor -= amt;
      if (e.def.beh === 'drone') e.hold = Math.max(70, (e.hold || 120) - amt);
      if (e.def.beh === 'nogisu') { e.targetX = null; e.timer = e.def.react; }
      this.pullFx = { t: 0, T: 0.2, L0: h.L, L1: h.L - amt, ang: h.ang };
      this.setLength(U.clamp(this.Lf - amt, MIN_L, this.tape.maxLen));
      this.stats.hook++;
      this.addScore(150);
      this.addGauge(8);
      this.sfx('pull');
      this.vib(20);
      this.hitstop(0.05);
      this.shake(5);
      this.addPop(e.x, e.y + e.h + 18, 'フック！', 'q-just', sub);
      this.emit('pull');
      return true;
    }

    // ---------- 振り ----------
    startSwing(o = {}) {
      const p = this.p;
      let L = o.L != null ? o.L : p.L;
      if (this.lockon > 0 && !o.auto) {
        const tgt = this.autoTarget();
        if (tgt) {
          const T0 = this.swingTime(tgt.wc);
          L = U.clamp(Math.round(tgt.wc + tgt.e.vx * T0 - this.envOff()), MIN_L, this.tape.maxLen);
          this.setLength(L);
          this.lockon--;
          this.addPart({ kind: 'ring', x: L, y: 0, life: 0.4, color: '#38E1FF', size: 14 });
        }
      }
      if (o.L != null) p.L = L;
      const S = this.tape.standout;
      let buckle = false, whip = 1;
      if (L > S && !o.auto) {
        const ex = L - S;
        const pb = Math.min(1, ex / 25);
        if (this.rng() < pb) buckle = true;
        else whip = 1 + Math.min(1, ex / 25) * 0.8;
      }
      const jitter = this.tape.whip && !o.auto ? (this.rng() * 2 - 1) * this.tape.whip : 0;
      const off = o.auto ? 0 : this.envOff();
      const Leff = Math.max(MIN_L, L + jitter + off);
      // 天井：天井より長いと途中の角度から振る（速いが弱い）
      const a0 = o.auto ? 90 : this.ceilAng(Leff);
      const aEnd = this.landAng(Leff);
      let T = o.T || this.swingTime(L);
      if (a0 < 90) T *= Math.max(0.35, Math.pow(a0 / 90, 0.7));
      const cut = a0 < 90 ? 0.55 + (0.45 * a0) / 90 : 1;
      p.swing = { L, Leff, T, t: 0, ang: a0, prevAng: a0, a0, aEnd, cut, off, buckle, buckled: false, whip, results: [], hitIds: new Set(), auto: !!o.auto, fold: 0 };
      p.state = 'swing';
      this.bufferedSwing = false;
      this.hookable = null;
      this.pullFx = null;
      this.riseT = 0;
      if (!o.auto) {
        this.stats.swings++;
        this.stats.maxL = Math.max(this.stats.maxL, L);
        this.stats.minL = Math.min(this.stats.minL, L);
      }
      this.sfx(T > 0.38 ? 'swingHeavy' : 'swing', { rate: U.clamp(0.35 / T, 0.8, 1.25) });
    }
    swingTime(L) { return (this.tape.swingBase + L * this.tape.swingK) * (this.mods.heavy ? 1.3 : 1); }

    updateSwing(dt) {
      const p = this.p, sw = p.swing;
      sw.t += dt;
      const pr = U.clamp(sw.t / sw.T, 0, 1);
      sw.prevAng = sw.ang;
      sw.ang = sw.aEnd + (sw.a0 - sw.aEnd) * (1 - U.easeInQuad(pr));
      if (sw.buckle && pr >= 0.5 && !sw.buckled) {
        sw.buckled = true;
        this.onBuckle();
        return;
      }
      // 空中の敵：刃がその角度を通過した瞬間に判定
      for (const e of this.alive()) {
        if (!e.def.fly || sw.hitIds.has(e.uid)) continue;
        const phi = (Math.atan2(e.y, e.x) * 180) / Math.PI;
        if (sw.prevAng >= phi && sw.ang < phi) {
          sw.hitIds.add(e.uid);
          sw.results.push(this.resolveHit(e, sw));
        }
      }
      // 飛び道具：先端で打ち返し
      const a = (sw.ang * Math.PI) / 180;
      const tx = Math.cos(a) * sw.Leff, ty = Math.sin(a) * sw.Leff;
      for (const pj of this.projs) {
        if (pj.reflected || pj.kind === 'beam') continue;
        if (Math.hypot(pj.x - tx, pj.y - ty) < 14) this.reflect(pj);
      }
      if (pr >= 1) this.impact();
    }

    impact() {
      const p = this.p, sw = p.swing;
      for (const e of this.alive()) {
        if (e.def.fly || sw.hitIds.has(e.uid)) continue;
        sw.hitIds.add(e.uid);
        sw.results.push(this.resolveHit(e, sw));
      }
      this.sfx('land');
      const lx = this.landX(sw.Leff);
      this.addPart({ kind: 'dust', x: lx, y: this.gnd(lx), life: 0.35, size: 10 });
      const best = this.summarize(sw);
      p.state = 'recover';
      p.recMax = this.tape.recover + sw.L * 0.0006 + 0.05;
      p.recT = p.recMax;
      if (this.sp && this.sp.kind === 'renda') { p.recMax = p.recT = 0.04; }
      // フック：地上の敵に当てた直後なら、下へ払うと引き寄せられる
      if (!sw.auto && best && best.e && !best.e.dead && !best.e.def.fly && HOOK_OK[best.kind] && !(best.e.hookCd > 0) && !this.ended && !this.bufferedSwing) {
        this.hookable = { e: best.e, t: HOOK_WIN, L: sw.Leff, ang: sw.aEnd };
        if ((MB.Save.data.total.hook || 0) + this.stats.hook < 3) this.hint('hook', '当てた直後に下へ払う（↓キー）と「フック」！ 敵を引き寄せて気絶させる。盾もはがせる！');
      }
    }

    onBuckle() {
      const p = this.p;
      this.sfx('buckle');
      this.stats.buckle++;
      this.stats.timeline.push('x');
      this.combo = 0;
      this.addPop(p.swing.L * 0.7, 60, '折れた！', 'q-miss', `限界 ${this.tape.standout}cm を超えた`);
      this.shake(6);
      p.state = 'stun';
      p.stun = 0.75;
      p.swing.fold = 1;
      this.setLength(this.tape.standout);
      this.hint('buckle', `限界（${this.tape.standout}cm）を超えると折れることがある！ 赤い印より短くしよう。`);
      this.vib([20, 30, 20]);
    }

    // ---------- 判定 ----------
    geo(e) {
      if (e.def.fly) {
        const c = Math.hypot(e.x, e.y);
        return { r0: c - e.w / 2, r1: c + e.w / 2, c, base: c };
      }
      if (this.env.slope) {
        // 坂：届く長さは「床にそった長さ」ではなく、まっすぐの距離
        const c = this.radAt(e.x);
        return { r0: this.radAt(e.x - e.w / 2), r1: this.radAt(e.x + e.w / 2), c, base: c, slope: true };
      }
      return { r0: e.x - e.w / 2, r1: e.x + e.w / 2, c: e.x, base: e.x };
    }
    wcOf(e, g, ox) { return g.slope ? this.radAt(e.x + ox) : g.base + ox; }
    activeWeak(e) {
      const ws = e.weak.filter((w) => !w.open || e.flapOpen);
      if (e.jawWeak) ws.push(e.jawWeak);
      return ws;
    }
    evaluate(e, L) {
      const g = this.geo(e);
      const ws = this.activeWeak(e);
      let wc = g.c, wr = 0;
      if (ws.length) {
        let bd = Infinity;
        for (const w of ws) {
          const c = this.wcOf(e, g, w.ox);
          if (Math.abs(L - c) < bd) { bd = Math.abs(L - c); wc = c; wr = w.r; }
        }
      }
      const err = L - wc;
      const sh = e.def.shield && e.shieldHp > 0;
      let kind;
      if (L < g.r0) kind = 'miss';
      else if (L <= g.r1) {
        if (sh && L <= g.r0 + e.def.shield.w) kind = 'shield';
        else if (ws.length && Math.abs(err) <= Math.max(wr, this.ptol)) kind = Math.abs(err) <= this.ptol ? 'perfect' : 'just';
        else kind = 'tip';
      } else kind = sh ? 'shield' : 'body';
      if (e.decoys && kind === 'tip' && e.decoys.some((d) => Math.abs(L - this.wcOf(e, g, d)) <= 6)) e.decoyHit = true;
      if (e.def.armor && (kind === 'tip' || kind === 'body')) kind = 'armor';
      return { kind, err, wc, g };
    }
    resolveHit(e, sw) {
      const L = sw.Leff;
      const r = this.evaluate(e, L);
      r.e = e;
      if (r.kind === 'miss') return r;
      const q = r.kind;
      if (q === 'shield') {
        e.shieldHp--;
        e.flash = 0.08;
        if (e.shieldHp <= 0) {
          this.sfx('shieldBreak');
          this.addPop(e.x, e.h + 10, '盾破壊！', 'q-just');
          for (let i = 0; i < 10; i++) this.addPart({ kind: 'chip', x: e.x - e.w / 2 + 5, y: e.h * 0.5, vx: U.rnd(-60, 60), vy: U.rnd(40, 160), life: 0.8, color: '#C9A46A', size: 5 });
        } else {
          this.sfx('blocked');
          this.addPop(e.x - e.w / 2, e.h * 0.6, 'ガキン！', 'q-body', `盾 あと${e.shieldHp}回`);
        }
        this.hint('shield', '盾は先端を弾く！ 盾の後ろの◎をねらうか、3回たたいて壊そう。');
        return r;
      }
      if (q === 'armor') {
        this.sfx('blocked');
        e.flash = 0.06;
        this.addPop(e.x, e.h + 8, 'カキン！', 'q-body', '急所しか効かない');
        this.hint('armor', 'かたい甲羅！ 急所（◎）にピッタリ当てた時しかダメージが入らない。');
        return r;
      }
      let mult = Q_MULT[q] * sw.whip * (sw.cut || 1);
      const good = q === 'tip' || q === 'just' || q === 'perfect';
      if (good && this.perk.sentan) mult *= 1.2;
      if (good && e.state === 'windup') {
        mult *= 1.5;
        e.state = 'walk';
        e.st = 0;
        e.stun = Math.max(e.stun, 0.8);
        r.counter = true;
        this.addPop(e.x, e.h + 26, 'カウンター！', 'q-tip');
      }
      if (e.bound > 0) mult *= 1.5;
      if (e.def.beh === 'kingbox' && !e.flapOpen && q === 'tip') mult *= 0.5;
      const combo = 1 + Math.min(this.combo, 50) * 0.01;
      const base = this.tape.power * (8 + sw.L * 0.1) * (this.mods.heavy ? 1.3 : 1);
      const dmg = Math.max(1, Math.round(base * mult * combo));
      r.dmg = dmg;
      this.damageEnemy(e, dmg, q);
      if (this.boss === e) this.emit('bossHp');
      const kb = (Q_KB[q] || 0) * (1 - (e.def.kbRes || 0));
      e.kbv = Math.max(e.kbv, kb);
      if (q === 'just') e.stun = Math.max(e.stun, 0.35);
      if (q === 'perfect') e.stun = Math.max(e.stun, 0.8);
      this.addScore(dmg * 10 * (1 + this.combo * 0.05) + ({ perfect: 500, just: 150, tip: 30 }[q] || 0));
      if (e.def.beh === 'bomb' && good && !e.dead) this.explode(e, true);
      if (e.def.beh === 'healer' && !e.dead) e.x = Math.min(300, e.x + 30);
      if (sw.cut < 1 && good) this.hint('ceiling', '天井が低いと振りかぶれず、威力が落ちる。短く振るか、フックで引き寄せよう！');
      return r;
    }
    damageEnemy(e, dmg, q) {
      if (e.dead) return;
      e.hp -= dmg;
      e.flash = 0.12;
      const col = q === 'perfect' ? '#FF3B30' : q === 'just' ? '#FF9F0A' : '#FFFFFF';
      this.addPop(e.x + U.rnd(-6, 6), e.y + e.h + 6, String(dmg), 'dmg', null, col);
      const n = q === 'perfect' ? 16 : q === 'just' ? 10 : 5;
      for (let i = 0; i < n; i++) {
        this.addPart({ kind: q === 'perfect' ? 'spark' : 'chip', x: e.x - e.w / 3, y: e.y + e.h * 0.5, vx: U.rnd(-40, 160), vy: U.rnd(40, 220), life: U.rnd(0.35, 0.7), color: q === 'perfect' ? '#FFD21F' : e.def.color, size: U.rnd(3, 6) });
      }
      if (e.hp <= 0) this.kill(e);
    }
    kill(e) {
      if (e.dead) return;
      e.dead = true;
      e.dying = 0.5;
      this.stats.kills++;
      this.addScore(e.def.score || 100);
      this.sfx('die');
      for (let i = 0; i < 14; i++) this.addPart({ kind: 'star', x: e.x, y: e.y + e.h * 0.5, vx: U.rnd(-120, 120), vy: U.rnd(60, 260), life: U.rnd(0.5, 0.9), color: i % 2 ? '#FFD21F' : e.def.color, size: U.rnd(4, 8) });
      if (e.def.split && !this.bossDown) {
        this.spawn(e.def.split, { x: e.x - 12 });
        this.spawn(e.def.split, { x: e.x + 14 });
      }
      if (this.boss === e) {
        this.boss = null;
        this.bossDown = true;
        this.scramble = null;
        this.zeroOff = 0;
        this.zeroT = 0;
        this.slowmo(0.25, 1.2);
        this.fx.flash = 1;
        this.fx.flashColor = '#fff';
        this.shake(20);
        this.emit('bossHp');
        for (const o of this.alive()) if (o !== e) this.kill(o);
      }
    }
    explode(e, byPlayer) {
      const b = e.def.boom;
      this.sfx('explode');
      this.shake(12);
      for (let i = 0; i < 26; i++) this.addPart({ kind: 'spark', x: e.x, y: e.h * 0.5, vx: U.rnd(-220, 220), vy: U.rnd(-40, 260), life: U.rnd(0.4, 0.9), color: i % 3 ? '#FF9F0A' : '#FFD21F', size: U.rnd(4, 9) });
      this.addPart({ kind: 'ring', x: e.x, y: e.h * 0.5, life: 0.45, color: '#FF6B3D', size: b.r });
      e.hp = 0;
      this.kill(e);
      if (byPlayer) {
        for (const o of this.alive()) {
          if (o === e) continue;
          if (Math.abs(o.x - e.x) <= b.r + o.w / 2) { this.damageEnemy(o, b.dmg, 'tip'); o.kbv = 180; }
        }
      }
    }
    reflect(pj) {
      pj.reflected = true;
      pj.vx = 300;
      pj.vy = 90;
      this.stats.reflect++;
      this.addGauge(15);
      this.addScore(300);
      this.sfx('reflect');
      this.hitstop(0.05);
      this.addPop(pj.x, pj.y + 14, '打ち返し！', 'q-just');
    }

    summarize(sw) {
      const res = sw.results;
      let best = null;
      for (const r of res) {
        if (r.kind === 'miss') continue;
        if (!best || Q_RANK[r.kind] > Q_RANK[best.kind] || (Q_RANK[r.kind] === Q_RANK[best.kind] && Math.abs(r.err) < Math.abs(best.err))) best = r;
      }
      let fb = best;
      if (!best) {
        // 空振り：一番近い「届かなかった敵」との差を出す
        let near = null;
        for (const r of res) if (r.kind === 'miss' && (!near || r.g.r0 < near.g.r0)) near = r;
        fb = near;
      }
      const kind = best ? best.kind : 'miss';
      const st = sw.auto ? { timeline: [], errs: [] } : this.stats;
      const L = sw.Leff;
      if (kind === 'perfect') st.perfect++;
      else if (kind === 'just') st.just++;
      else if (kind === 'tip') st.tip++;
      else if (kind === 'body') st.body++;
      else if (kind === 'shield' || kind === 'armor') st.blocked++;
      else st.miss++;
      st.timeline.push({ perfect: 'P', just: 'J', tip: 'T', body: 'B', shield: 'B', armor: 'B', miss: 'M' }[kind]);
      if (fb) st.errs.push(fb.err);
      const good = kind === 'tip' || kind === 'just' || kind === 'perfect';
      if (good) {
        this.combo++;
        this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
        if (this.combo % 10 === 0) {
          this.sfx('combo');
          this.addPop(L, 120, `${this.combo} COMBO!`, 'q-just');
        }
      } else this.combo = 0;
      this.addGauge({ perfect: 22, just: 12, tip: 5 }[kind] || 0);
      // ゾーン：ピッタリ3連続（急所は連続を切らない）
      if (!sw.auto && !this.ended) {
        if (kind === 'perfect') {
          this.pstreak++;
          if (this.zone > 0) this.zone = Math.min(this.zone + 2, this.zoneCap);
          else if (this.pstreak >= 3) this.enterZone();
          else if (this.pstreak === 2) this.addPop(L, 150, 'ゾーンまで あと1！', 'q-tip');
        } else if (kind !== 'just') this.pstreak = 0;
      }
      if (this.gauge >= 100 && !this.gaugeHinted) { this.gaugeHinted = true; this.hint('gauge', '必殺ゲージMAX！「必殺」ボタン（Eキー）で大技を出そう！'); }
      // 演出
      const errTxt = fb ? errLabel(fb.err, kind) : null;
      const labels = { perfect: 'ピッタリ!!', just: '急所!', tip: '先端!', body: '腹打ち', miss: fb ? '届かない' : '空振り', shield: '', armor: '' };
      if (labels[kind]) this.addPop(L, kind === 'miss' ? 30 : 58, labels[kind], 'q-' + (kind === 'shield' || kind === 'armor' ? 'body' : kind), errTxt);
      const glx = this.landX(L);
      this.ghost = { x: L, L: sw.L, kind, t: this.realT, err: fb ? fb.err : null, lx: glx, ly: this.gnd(glx), off: sw.off || 0 };
      if (kind === 'perfect') {
        this.sfx('perfect');
        this.hitstop(0.13);
        this.slowmo(0.3, 0.38);
        this.shake(10);
        this.fx.flash = 0.55;
        this.fx.flashColor = '#FFF6C9';
        this.fx.stamp = { t: 0, life: 1.1, err: fb ? Math.abs(fb.err) : 0 };
        this.addPart({ kind: 'ring', x: L, y: 0, life: 0.5, color: '#FF3B30', size: 40 });
        if (sw.L >= 200 && !sw.auto) st.perfectLong = true;
        if (sw.L <= 25 && !sw.auto) st.perfectShort = true;
        this.vib(35);
        this.hint('perfect', 'ピッタリ!! 誤差1.5cm以内の神業。威力3倍＆必殺ゲージ大幅アップ！');
      } else if (kind === 'just') {
        this.sfx('just');
        this.hitstop(0.07);
        this.shake(6);
        this.vib(18);
      } else if (kind === 'tip') {
        this.sfx('tip');
        this.hitstop(0.035);
        this.shake(3);
        this.vib(8);
      } else if (kind === 'body') {
        this.sfx('body');
        this.hitstop(0.02);
        this.hint('body', `伸ばしすぎ！ 根元で叩くと威力は0.4倍。${fb ? Math.round(Math.abs(fb.err)) + 'cm 短くしてみよう。' : ''}`);
      } else if (kind === 'miss') {
        this.sfx('miss');
        if (fb) this.hint('miss', `あと${Math.round(-fb.err)}cm 足りない！ もう少し伸ばしてみよう。床の前回の着地点が目安になる。`);
      }
      if (res.some((r) => r.e && r.e.def.fly) && kind === 'miss') this.hint('fly', '空中の敵は床の距離より長く！ ナナメの長さ＝√(横²＋高さ²)。');
      this.emit('swing', { kind, err: fb ? fb.err : null });
      return best;
    }
    enterZone() {
      const T = 8 + (this.perk.zone ? 3 : 0);
      this.zone = T;
      this.zoneCap = 12 + (this.perk.zone ? 3 : 0);
      this.pstreak = 0;
      this.stats.zone++;
      this.sfx('zone');
      this.vib([30, 40, 30]);
      this.fx.banner = { text: 'ZONE!!', sub: 'スコア2倍・敵がゆっくり', t: 0, life: 1.7, zone: true };
      this.fx.flash = 0.5;
      this.fx.flashColor = '#FFE58A';
      this.emit('zone', true);
    }
    endZone(silent) {
      if (this.zone <= 0 && !silent) return;
      this.zone = 0;
      if (!silent) { this.sfx('zoneEnd'); this.addPop(150, 150, 'ゾーン終了', 'q-body'); }
      this.emit('zone', false);
    }
    addGauge(n) { this.gauge = Math.min(100, this.gauge + n * (this.zone > 0 ? 1.5 : 1)); }

    // ---------- プレイヤーへの攻撃 ----------
    playerHit(src, dmg, kind = 'melee') {
      if (this.ended) return;
      const p = this.p;
      const since = this.t - p.guardAt;
      if (p.guard) {
        if (since >= 0 && since <= this.jgWin) {
          this.sfx('justGuard');
          this.stats.jg++;
          this.addGauge(25);
          this.addScore(200);
          this.addPop(8, 70, 'ジャストガード!', 'q-just');
          this.hitstop(0.08);
          this.fx.flash = 0.35;
          this.fx.flashColor = '#CFF6FF';
          p.jgT = 0.35;
          if (src && src.def && kind !== 'proj') {
            src.stun = Math.max(src.stun, 1.2);
            src.kbv = 220 * (1 - (src.def.kbRes || 0));
            src.state = 'walk';
            src.st = 0;
          }
          this.vib(15);
          return 'jg';
        }
        const chip = kind === 'proj' ? 0 : Math.round(dmg * 0.2);
        this.sfx('guard');
        this.addPop(8, 64, 'ガード', 'q-body', chip ? `-${chip}` : null);
        this.shake(3);
        if (chip) this.takeDamage(chip);
        return;
      }
      this.sfx('hurt');
      this.takeDamage(dmg);
      this.combo = 0;
      p.hurtT = 0.45;
      this.fx.red = 1;
      this.shake(9);
      this.vib(60);
      this.addPop(-10, 70, `-${dmg}`, 'dmg', null, '#FF5A4E');
      this.hint('hurt', '攻撃を受けた！ 敵が「！」を出したら「ガード」。直前に押せばジャストガード！');
    }
    takeDamage(d) {
      const p = this.p;
      p.hp = Math.max(0, p.hp - d);
      this.stats.dmgTaken += d;
      if (p.hp <= 0 && !this.ended) {
        if (this.mode === 'demo') { p.hp = p.maxHp; return; }
        this.finish(false);
      }
    }

    // ---------- 更新 ----------
    update(dtReal) {
      if (this.paused) return;
      this.realT += dtReal;
      const fx = this.fx;
      fx.shake = Math.max(0, fx.shake - dtReal * 40);
      fx.flash = Math.max(0, fx.flash - dtReal * 3);
      fx.red = Math.max(0, fx.red - dtReal * 2.5);
      fx.special = Math.max(0, fx.special - dtReal);
      if (fx.stamp) { fx.stamp.t += dtReal; if (fx.stamp.t > fx.stamp.life) fx.stamp = null; }
      if (fx.banner) { fx.banner.t += dtReal; if (fx.banner.t > fx.banner.life) fx.banner = null; }
      if (this.coach) { this.coach.t += dtReal; if (this.coach.t > this.coach.life) this.coach = null; }
      this.updatePops(dtReal);
      if (fx.cutin) {
        const c = fx.cutin;
        c.t += dtReal;
        if (!c.hit && c.t > 0.14) { c.hit = true; this.sfx('swingHeavy'); this.shake(8); }
        if (c.t >= c.life) { fx.cutin = null; this.startSpecial(); }
        return;
      }
      if (fx.hitstop > 0) { fx.hitstop -= dtReal; return; }
      // 集中（ドラッグ中はスロー）
      const wantFocus = MB.Save.data.settings.focus && !this.bot && !this.ended && (this.adjusting || this.realT - this.lastAdjustAt < 0.18) && this.canAdjust();
      if (wantFocus && this.focus > 0) {
        if (!this.focusOn) this.sfx('focus');
        this.focusOn = true;
        this.focus = Math.max(0, this.focus - (dtReal * 0.42) / (this.perk.meisou ? 1.5 : 1));
      } else {
        this.focusOn = false;
        this.focus = Math.min(1, this.focus + dtReal * (this.adjusting ? 0 : 0.28));
      }
      if (this.mode !== 'demo') MB.Audio.setFocus(this.focusOn);
      let scale = 1;
      if (fx.slowT > 0) { fx.slowT -= dtReal; scale = fx.slow; }
      if (this.focusOn) scale = Math.min(scale, 0.35);
      const dt = dtReal * scale;
      this.t += dt;
      // ゾーン中は敵がゆっくり
      if (this.zone > 0 && !this.ended) {
        this.zone -= dtReal;
        if (this.zone <= 0) this.endZone();
      }
      const edt = this.zone > 0 ? dt * 0.7 : dt;
      if (this.wind && !this.ended) {
        const w = this.wind;
        w.t -= dt;
        if (w.t <= 0) {
          w.v = w.next;
          w.next = this.windPick(w.max);
          w.t = w.period;
          this.sfx('wind');
          this.addPop(150, 230, `風 ${w.v > 0 ? '→' : w.v < 0 ? '←' : ''}${U.signed(w.v)}cm`, 'q-miss');
          this.hint('wind', `風で先端が ${Math.abs(w.v)}cm ${w.v > 0 ? '遠く' : '手前'}に流される！ そのぶん長さを直そう。`);
        }
      }
      if (this.zeroT > 0) {
        this.zeroT -= dt;
        if (this.zeroT <= 0) { this.zeroOff = 0; this.sfx('zero', { rate: 0.8 }); this.addPop(0, 120, '0点 もどった', 'q-tip'); }
      }

      this.updatePlayer(dt, dtReal);
      if (this.bot) this.updateBot(dtReal);
      this.updateWaves(edt);
      if (this.timeStop > 0) this.timeStop -= dt;
      else {
        for (const e of this.enemies) this.updateEnemy(e, edt);
        this.updateProjs(edt);
      }
      this.updateDying(dt);
      this.updateParts(dt);
      this.enemies = this.enemies.filter((e) => !e.dead || e.dying > 0);
      if (this.scramble) {
        this.scramble.t -= dt;
        if (this.scramble.t <= 0) this.scramble = { t: 2, off: Math.round(U.rnd(-40, 40) / 5) * 5, k: U.pick([0.8, 0.9, 1.1, 1.25]) };
      }
      if (this.ended) this.endT += dtReal;
    }
    updatePlayer(dt) {
      const p = this.p;
      p.hurtT = Math.max(0, p.hurtT - dt);
      p.jgT = Math.max(0, p.jgT - dt);
      this.riseT = Math.max(0, this.riseT - dt);
      if (this.hookable) {
        this.hookable.t -= dt;
        if (this.hookable.t <= 0 || this.hookable.e.dead || p.state === 'stun') this.dropHook();
      }
      if (this.pullFx) {
        this.pullFx.t += dt;
        if (this.pullFx.t >= this.pullFx.T) {
          this.pullFx = null;
          this.riseT = 0.12;
          if (this.bufferedSwing && p.state === 'idle' && !p.guard) this.startSwing();
        }
      }
      if (this.ended && this.result && this.result.win) p.winT += dt;
      if (p.state === 'swing') this.updateSwing(dt);
      else if (p.state === 'recover') {
        p.recT -= dt;
        if (p.recT <= 0) {
          p.state = 'idle';
          p.swing = null;
          if (this.sp && this.sp.kind === 'renda') this.rendaNext();
          else if (this.bufferedSwing && !p.guard && !this.pullFx) this.startSwing();
        }
      } else if (p.state === 'stun') {
        p.stun -= dt;
        if (p.swing) p.swing.fold = Math.max(0, p.stun / 0.75);
        if (p.stun <= 0) { p.state = 'idle'; p.swing = null; }
      } else if (p.state === 'special') this.updateSpecial(dt);
    }
    updateSpecial(dt) {
      const sp = this.sp;
      sp.t += dt;
      if (!sp.done && sp.t >= sp.T * 0.8) {
        sp.done = true;
        this.sfx('issen');
        this.shake(18);
        this.hitstop(0.15);
        this.fx.flash = 0.8;
        this.fx.flashColor = '#FFE58A';
        const dmg = Math.round(this.tape.power * (8 + this.tape.maxLen * 0.1) * (this.tape.spPower || 2.4));
        for (const e of this.alive()) {
          if (this.geo(e).r0 > this.tape.maxLen + 20) continue;
          this.damageEnemy(e, dmg, 'perfect');
          e.kbv = 260 * (1 - (e.def.kbRes || 0) * 0.5);
          e.stun = Math.max(e.stun, 1);
          if (this.boss === e) this.emit('bossHp');
        }
        this.projs = [];
        this.addScore(1000);
      }
      if (sp.t >= sp.T + 0.25) {
        this.sp = null;
        this.p.state = 'idle';
      }
    }

    updateWaves(dt) {
      if (this.ended) return;
      this.waveT += dt;
      while (this.queue.length && this.queue[0].at <= this.waveT) {
        const q = this.queue.shift();
        this.spawn(q.id, q.o);
      }
      if (!this.queue.length && !this.alive().length) {
        if (this.waveGap < 0) this.waveGap = 1.1;
        this.waveGap -= dt;
        if (this.waveGap <= 0) {
          this.nextWave();
          if (this.allWavesDone) this.finish(true);
        }
      }
    }

    alive() { return this.enemies.filter((e) => !e.dead); }

    // ---------- 敵 AI ----------
    updateEnemy(e, dt) {
      if (e.dead) return;
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      if (e.hookCd > 0) e.hookCd -= dt;
      if (e.pull) {
        // フックで引き寄せられている
        const pl = e.pull;
        pl.t += dt;
        const k = Math.min(1, pl.t / pl.T);
        e.x = pl.from + (pl.to - pl.from) * U.easeOutCubic(k);
        if (k >= 1) e.pull = null;
        this.clampEnemy(e);
        e.px = e.x;
        return;
      }
      if (e.kbv) {
        e.x += e.kbv * dt;
        e.kbv *= Math.exp(-dt * 9);
        if (Math.abs(e.kbv) < 3) e.kbv = 0;
      }
      if (e.bound > 0) { e.bound -= dt; return; }
      if (e.stun > 0) {
        e.stun -= dt;
        if (e.state === 'windup' || e.state === 'fuse') { e.state = 'walk'; e.st = 0; }
        this.clampEnemy(e);
        return;
      }
      if (e.still) {
        // 今のメジャーではどうやっても届かない止まった敵は、少しすると歩いてくる（詰み防止）
        if (this.geo(e).r0 > this.tape.maxLen - 2) {
          e.farT = (e.farT || 0) + dt;
          if (e.farT > 3) { e.still = false; e.state = 'walk'; }
        } else e.farT = 0;
        if (e.def.fly) e.y = 60 + Math.sin(e.t * 2) * 3;
        this.clampEnemy(e);
        e.vx = 0;
        return;
      }
      const B = BEH[e.def.beh] || BEH.walk;
      B.call(this, e, dt);
      this.clampEnemy(e);
      e.vx = U.lerp(e.vx, (e.x - e.px) / Math.max(dt, 1e-4), 0.3);
      e.px = e.x;
    }
    clampEnemy(e) {
      e.x = U.clamp(e.x, e.w / 2 + 3, 340);
      if (!e.def.fly) e.y = this.gnd(e.x);
      else if (this.env.ceiling) e.y = Math.min(e.y, this.env.ceiling - e.h / 2 - 3);
    }
    spd(e) { return (e.def.speed || 0) * (this.mods.fast ? 1.3 : 1); }
    melee(e, dt, moveFn) {
      const front = e.x - e.w / 2;
      const wind = e.def.windup * (this.mods.fast ? 0.8 : 1);
      if (e.state === 'walk') {
        if (front <= e.def.reach) {
          e.state = 'windup';
          e.st = 0;
          this.sfx('windup');
        } else if (moveFn) moveFn();
        else e.x -= this.spd(e) * dt;
      } else if (e.state === 'windup') {
        e.st += dt;
        if (e.st >= wind) {
          this.playerHit(e, e.def.atk);
          e.state = 'cool';
          e.st = 0;
        }
      } else if (e.state === 'cool') {
        e.st += dt;
        if (e.st >= e.def.cool) { e.state = 'walk'; e.st = 0; }
      } else e.state = 'walk';
    }
    updateProjs(dt) {
      for (const pj of this.projs) {
        pj.t += dt;
        if (pj.kind === 'beam') {
          if (!pj.fired && pj.owner && pj.owner.dead) { pj.gone = true; continue; }
          if (pj.laser && !pj.fired && pj.owner) { pj.x = pj.owner.x - pj.owner.w / 2; pj.y = pj.owner.y; }
          if (pj.t >= pj.warn && !pj.fired) {
            pj.fired = true;
            if (pj.laser) this.sfx('laser');
            this.playerHit(pj.owner, pj.dmg, 'beam');
            this.shake(pj.laser ? 4 : 6);
          }
          if (pj.t >= pj.warn + 0.3) pj.gone = true;
          continue;
        }
        if (pj.kind === 'bar' && pj.t < pj.warn) continue;
        pj.vy -= pj.g * dt;
        pj.x += pj.vx * dt;
        pj.y += pj.vy * dt;
        pj.rot += dt * 14;
        if (pj.reflected) {
          for (const e of this.alive()) {
            const g = this.geo(e);
            const hit = e.def.fly ? Math.hypot(pj.x - e.x, pj.y - e.y) < e.w / 2 + 6 : Math.abs(pj.x - e.x) < e.w / 2 + 4 && pj.y < e.h + 6;
            if (hit && g) {
              this.damageEnemy(e, Math.round(30 * this.tape.power), 'just');
              e.stun = Math.max(e.stun, 0.6);
              if (this.boss === e) this.emit('bossHp');
              pj.gone = true;
              break;
            }
          }
        } else if (pj.x <= 12 && pj.y <= 75 && pj.y >= -5) {
          // ネジをジャストガードすると、そのまま打ち返す
          if (this.playerHit(pj.owner, pj.dmg, 'proj') === 'jg' && pj.kind === 'screw') { pj.x = 14; this.reflect(pj); continue; }
          pj.gone = true;
          for (let i = 0; i < 5; i++) this.addPart({ kind: 'chip', x: 10, y: pj.y, vx: U.rnd(20, 120), vy: U.rnd(40, 140), life: 0.5, color: '#9AA3AE', size: 4 });
        }
        if (pj.y < -5 || pj.x > 360 || pj.x < -60) pj.gone = true;
      }
      this.projs = this.projs.filter((p) => !p.gone);
    }
    throwScrew(e) {
      const y0 = e.y + e.h * 0.8, T = 1.15, g = 300;
      const x0 = e.x - e.w / 2;
      this.projs.push({ kind: 'screw', x: x0, y: y0, vx: -(x0 - 6) / T, vy: (g * T) / 2 - (y0 - 40) / T, g, t: 0, rot: 0, dmg: e.def.projDmg, owner: e });
      this.sfx('throw');
      this.hint('screw', '飛んでくるネジはガードで防げる。ジャストガードか先端を当てれば打ち返せる！');
    }
    fireLaser(e) {
      this.projs.push({ kind: 'beam', laser: true, x: e.x - e.w / 2, y: e.y, t: 0, warn: 0.9, dmg: e.def.projDmg || 10, owner: e });
      this.sfx('windup');
      this.hint('laser', '赤い線はレーザーの合図！ 打ち返せないので「ガード」で防ごう。');
    }
    dropBar(e, dmg) {
      this.projs.push({ kind: 'bar', x: 6, y: 260, vx: 0, vy: -40, g: 900, t: 0, warn: 1.0, rot: 0, dmg, owner: e });
    }
    updateDying(dt) {
      for (const e of this.enemies) if (e.dead) e.dying -= dt;
    }

    // ---------- 演出 ----------
    addPop(x, y, text, style, sub, color) {
      this.pops.push({ x, y, text, style, sub, color, t: 0, life: style === 'dmg' ? 0.8 : 1.15 });
      if (this.pops.length > 40) this.pops.shift();
    }
    updatePops(dt) {
      for (const p of this.pops) p.t += dt;
      this.pops = this.pops.filter((p) => p.t < p.life);
    }
    addPart(o) {
      o.t = 0;
      o.max = o.life;
      o.vx = o.vx || 0;
      o.vy = o.vy || 0;
      o.rot = Math.random() * 6;
      this.parts.push(o);
      if (this.parts.length > 260) this.parts.shift();
    }
    updateParts(dt) {
      for (const p of this.parts) {
        p.t += dt;
        p.life -= dt;
        if (p.kind === 'chip' || p.kind === 'star' || p.kind === 'spark' || p.kind === 'confetti') {
          p.vy -= (p.kind === 'confetti' ? 120 : 420) * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y < 0) { p.y = 0; p.vy *= -0.35; p.vx *= 0.6; }
          p.rot += dt * 8;
        } else if (p.kind === 'heal') {
          p.y += 40 * dt;
        }
      }
      this.parts = this.parts.filter((p) => p.life > 0);
    }
    shake(n) { if (!MB.Save.data.settings.reduce) this.fx.shake = Math.max(this.fx.shake, n); }
    hitstop(s) { this.fx.hitstop = Math.max(this.fx.hitstop, s); }
    slowmo(scale, secs) { this.fx.slow = scale; this.fx.slowT = Math.max(this.fx.slowT, secs); }
    addScore(n) { this.score += Math.round(n * (this.mods.glass ? 1.5 : 1) * (this.zone > 0 ? 2 : 1)); }

    // ---------- 終了 ----------
    finish(win) {
      if (this.ended) return;
      this.ended = true;
      this.p.guard = false;
      this.hookable = null;
      if (this.zone > 0) this.endZone(true);
      const st = this.stats;
      const time = Math.round(this.t);
      if (win) {
        this.addScore(this.p.hp * 20 + Math.max(0, ((this.stage && this.stage.par) || 120) - time) * 10);
        this.sfx('win');
        for (let i = 0; i < 60; i++) this.addPart({ kind: 'confetti', x: U.rnd(0, 300), y: U.rnd(150, 300), vx: U.rnd(-30, 30), vy: U.rnd(-20, 60), life: U.rnd(1.6, 3), color: U.pick(['#FFD21F', '#E8322B', '#35C4A8', '#4FB3E8', '#fff']), size: U.rnd(4, 8) });
      } else {
        this.sfx('lose');
      }
      const errs = st.errs;
      const n = errs.length;
      const avgErr = n ? errs.reduce((a, b) => a + Math.abs(b), 0) / n : null;
      const mean = n ? errs.reduce((a, b) => a + b, 0) / n : null;
      const sd = n ? Math.sqrt(errs.reduce((a, b) => a + (b - mean) * (b - mean), 0) / n) : null;
      const r = {
        win, mode: this.mode, stageId: this.stage ? this.stage.id : null, tapeId: this.tapeId,
        score: this.score, time, stats: st, avgErr, meanErr: mean, sdErr: sd,
        rank: n >= 3 ? D.rankOf(avgErr) : D.rankOf(null), wave: this.waveIdx + 1, mods: this.mods, perks: Object.keys(this.perk),
      };
      if (this.stage) r.missions = this.stage.missions.map((m) => ({ text: D.missionText(m), ok: win && D.missionOk(m, r) }));
      this.result = r;
      setTimeout(() => this.emit('end', r), win ? 1500 : 1300);
    }

    // ---------- デモ用の自動プレイ ----------
    updateBot(dt) {
      const p = this.p;
      this.botCd = (this.botCd || 0) - dt;
      const threat = this.alive().find((e) => (e.state === 'windup' || e.state === 'fuse' || e.state === 'jawOpen') && e.x - e.w / 2 <= (e.def.reach || 0) + (e.state === 'jawOpen' ? e.def.clampReach : 6));
      const shot = this.projs.find((pj) => (pj.kind === 'beam' ? !pj.fired && pj.t > pj.warn - 0.3 : !pj.reflected && pj.x < 34));
      // フック：盾持ち・忍者・ネジ投げは引き寄せる。ほかはときどき
      const cap0 = Math.min(this.tape.maxLen, this.tape.standout);
      if (this.hookable) {
        const he = this.hookable.e;
        const hg = this.geo(he), hw = this.activeWeak(he);
        const far = (hw.length ? this.wcOf(he, hg, hw[0].ox) : hg.c) > cap0;
        if (far || (he.def.shield && he.shieldHp > 0) || he.def.beh === 'maai' || he.def.beh === 'thrower' || this.rng() < 0.25) this.pull();
        else this.dropHook();
      }
      if ((threat || shot) && !p.guard && (p.state === 'idle' || p.state === 'recover')) this.guard(true);
      if (!threat && !shot && p.guard) this.guard(false);
      if (p.guard || (p.state !== 'idle' && p.state !== 'recover') || this.pullFx) return;
      const cap = Math.min(this.tape.maxLen, this.tape.standout);
      let want;
      const tgt = this.autoTarget(true);
      if (!tgt) return;
      const T = this.swingTime(tgt.wc);
      const aim = tgt.wc + tgt.e.vx * T + (this.botErr || 0) - this.envOff();
      // 間合いを読む敵は、短く構えて誘い出してから一気に伸ばす。
      // 急所が遠い地上の敵は、体の前を先端で叩いてフックで引き寄せる
      let front = false;
      if (aim > cap) {
        const r0 = this.geo(tgt.e).r0 + tgt.e.vx * T - this.envOff();
        const fr = Math.min(r0 + 4, cap);
        if (tgt.e.def.margin) want = 30;
        else if (!tgt.e.def.fly && r0 + 1 <= cap) { want = U.clamp(fr, 6, cap); front = true; }
        else want = cap - 5;
      } else want = U.clamp(aim, 6, cap);
      const d = want - this.Lf;
      const step = Math.sign(d) * Math.min(Math.abs(d), 380 * dt);
      if (Math.abs(d) > 0.6) this.adjust(step);
      else if ((aim <= cap || front) && p.state === 'idle' && this.botCd <= 0) {
        this.startSwing();
        this.botCd = U.rnd(0.15, 0.5);
        this.botErr = U.rnd(-4, 4);
      }
    }
  }

  function errLabel(err, kind) {
    const a = Math.abs(err);
    if (kind === 'perfect') return `誤差 ${a.toFixed(1)}cm`;
    if (a < 0.5) return 'ピッタリ';
    return err < 0 ? `あと${Math.round(a)}cm` : `${Math.round(a)}cm 長い`;
  }

  // ---------- 行動パターン ----------
  const BEH = {
    walk(e, dt) { this.melee(e, dt); },
    hop(e, dt) {
      const d = e.def;
      this.melee(e, dt, () => {
        e.gt += dt;
        const cyc = d.hopRest + d.hopT;
        const ph = e.gt % cyc;
        if (ph > d.hopRest) {
          const k = (ph - d.hopRest) / d.hopT;
          e.x -= (d.hopDist / d.hopT) * dt * (this.mods.fast ? 1.3 : 1);
          e.hopY = Math.sin(k * Math.PI) * 18;
        } else e.hopY = 0;
      });
      if (e.state !== 'walk') e.hopY = 0;
    },
    stopgo(e, dt) {
      const d = e.def;
      this.melee(e, dt, () => {
        e.gt += dt;
        if (e.gt % (d.walkT + d.stopT) < d.walkT) e.x -= this.spd(e) * dt;
      });
    },
    fly(e, dt) {
      const d = e.def;
      const front = e.x - e.w / 2;
      if (e.state === 'walk') {
        e.y = U.lerp(e.y, d.fly.y + Math.sin(e.t * 2.2) * d.fly.amp, 0.1);
        if (front <= d.reach) { e.state = 'windup'; e.st = 0; this.sfx('windup'); } else e.x -= this.spd(e) * dt;
      } else if (e.state === 'windup') {
        e.st += dt;
        e.y = U.lerp(e.y, d.fly.y + 14, 0.08);
        if (e.st >= d.windup) { e.state = 'swoop'; e.st = 0; }
      } else if (e.state === 'swoop') {
        e.st += dt;
        e.y = U.lerp(e.y, 30, 0.35);
        e.x -= 120 * dt;
        if (e.st >= 0.18) { this.playerHit(e, d.atk); e.state = 'back'; e.st = 0; }
      } else if (e.state === 'back') {
        e.st += dt;
        e.x += 150 * dt;
        e.y = U.lerp(e.y, d.fly.y, 0.06);
        if (e.st >= 0.6) { e.state = 'walk'; e.st = 0; }
      } else e.state = 'walk';
    },
    dash(e, dt) {
      const d = e.def;
      const front = e.x - e.w / 2;
      switch (e.state) {
        case 'walk':
          if (front <= d.standoff) { e.state = 'aim'; e.st = 0; } else e.x -= this.spd(e) * dt;
          break;
        case 'aim':
          e.st += dt;
          if (e.st >= d.aimT * (this.mods.fast ? 0.8 : 1)) { e.state = 'dashing'; e.st = 0; this.sfx('dash'); }
          break;
        case 'dashing':
          e.x -= d.dashSpeed * (this.mods.fast ? 1.2 : 1) * dt;
          if (e.x - e.w / 2 <= d.reach) { this.playerHit(e, d.atk); e.state = 'retreat'; e.st = 0; }
          break;
        case 'retreat':
          e.st += dt;
          if (e.st > 0.35) e.x += this.spd(e) * 1.6 * dt;
          if (e.x - e.w / 2 >= d.standoff - 20) { e.state = 'aim'; e.st = 0; }
          break;
        default: e.state = 'walk';
      }
    },
    thrower(e, dt) {
      const d = e.def;
      if (e.hold === 0) { this.melee(e, dt); return; }
      if (e.state === 'walk') {
        if (e.x > e.hold) e.x -= this.spd(e) * dt;
        else { e.state = 'hold'; e.st = d.throwCd * 0.5; }
      } else if (e.state === 'hold') {
        e.st += dt;
        if (e.st >= d.throwCd) { e.state = 'throwWind'; e.st = 0; }
        if (e.x - e.w / 2 <= d.reach + 2) { e.state = 'walk'; e.hold = 0; }
      } else if (e.state === 'throwWind') {
        e.st += dt;
        if (e.st >= 0.4) { this.throwScrew(e); e.state = 'hold'; e.st = 0; }
      } else this.melee(e, dt);
    },
    maai(e, dt) {
      const d = e.def;
      const p = this.p;
      const front = e.x - e.w / 2;
      const busy = p.state === 'swing' || p.state === 'recover' || p.state === 'stun';
      if (e.state === 'walk' || e.state === 'hold') {
        e.timer -= dt;
        if (e.timer <= 0 && !busy) {
          e.timer = d.react;
          e.targetX = U.clamp(p.L + d.margin + e.w / 2, 40, 290);
        }
        if (e.targetX == null) e.targetX = U.clamp(p.L + d.margin + e.w / 2, 40, 290);
        if (busy && front < 150 && p.state !== 'stun' && this.rng() < dt * 3) { e.state = 'rush'; e.st = 0; this.sfx('dash'); return; }
        const dx = e.targetX - e.x;
        e.x += Math.sign(dx) * Math.min(Math.abs(dx), this.spd(e) * dt);
        if (front <= d.reach) { e.state = 'windup'; e.st = 0; this.sfx('windup'); }
      } else if (e.state === 'rush') {
        e.x -= 260 * dt;
        if (e.x - e.w / 2 <= d.reach) { e.state = 'windup'; e.st = 0; this.sfx('windup'); }
      } else if (e.state === 'windup') {
        e.st += dt;
        if (e.st >= d.windup) { this.playerHit(e, d.atk); e.state = 'cool'; e.st = 0; }
      } else if (e.state === 'cool') {
        e.st += dt;
        e.x += 120 * dt;
        if (e.st >= d.cool) { e.state = 'walk'; e.st = 0; e.timer = 0; }
      } else e.state = 'walk';
    },
    spring(e, dt) {
      const d = e.def;
      if (e.state === 'walk') {
        if (e.anchor - d.amp - e.w / 2 > d.reach + 4) e.anchor -= this.spd(e) * dt;
        const nx = e.anchor + d.amp * Math.sin(e.t * d.freq * (this.mods.fast ? 1.3 : 1));
        e.x = nx;
        if (e.x - e.w / 2 <= d.reach) { e.state = 'windup'; e.st = 0; this.sfx('windup'); }
      } else {
        this.melee(e, dt);
        if (e.state === 'walk') e.anchor = e.x + d.amp;
      }
    },
    bomb(e, dt) {
      const d = e.def;
      if (e.state === 'walk') {
        if (e.x - e.w / 2 <= d.reach) { e.state = 'fuse'; e.st = 0; this.sfx('windup'); } else e.x -= this.spd(e) * dt;
      } else if (e.state === 'fuse') {
        e.st += dt;
        if (e.st >= d.fuse) {
          const p = this.p;
          const jg = p.guard && this.t - p.guardAt <= this.jgWin;
          if (jg) { this.playerHit(e, 0); e.x += 70; this.explode(e, true); }
          else { this.playerHit(e, d.boom.pdmg); this.explode(e, false); }
        }
      } else e.state = 'walk';
    },
    healer(e, dt) {
      const d = e.def;
      const others = this.alive().filter((o) => o !== e && !o.def.boss);
      if (!others.length) { this.melee(e, dt); return; }
      if (e.state !== 'walk') e.state = 'walk';
      if (e.x > d.hold) e.x -= this.spd(e) * dt;
      e.timer += dt;
      if (e.timer >= d.healCd) {
        e.timer = 0;
        this.sfx('heal');
        for (const o of others) {
          o.hp = Math.min(o.maxHp, o.hp + d.heal);
          for (let i = 0; i < 4; i++) this.addPart({ kind: 'heal', x: o.x + U.rnd(-10, 10), y: o.h * U.rnd(0.3, 1), life: 0.8, color: '#5BE37D', size: 6 });
        }
        if (this.boss) this.emit('bossHp');
        this.hint('heal', 'ボンドさんが回復している！ 後ろの敵を長く伸ばしてねらおう。');
      }
    },
    kingbox(e, dt) {
      const half = e.hp < e.maxHp * 0.5;
      e.timer += dt;
      const closed = half ? 4 : 5, open = half ? 2 : 2.6;
      const ph = e.timer % (closed + open);
      const was = e.flapOpen;
      e.flapOpen = ph >= closed;
      if (e.flapOpen && !was) this.addPop(e.x, e.h + 24, 'フタが開いた！', 'q-tip');
      e.timer2 += dt;
      if (e.timer2 >= (half ? 7 : 9)) {
        e.timer2 = 0;
        this.spawn(half ? U.pick(['box', 'hopper']) : 'slime', { x: e.x + 40 });
        this.spawn('slime', { x: e.x + 70 });
      }
      this.melee(e, dt);
    },
    nogisu(e, dt) {
      const d = e.def;
      const p = this.p;
      const ph2 = e.hp < e.maxHp * 0.5;
      if (ph2 && e.phase === 1) {
        e.phase = 2;
        this.say('ノギス将軍が本気を出した！ 忍者を呼んだぞ！', 3);
        this.spawn('ninja', { x: 300 });
      }
      const front = e.x - e.w / 2;
      e.timer2 += dt;
      const every = ph2 ? 3.2 : 4.6;
      if (e.state === 'walk') {
        e.timer -= dt;
        if (e.timer <= 0) { e.timer = ph2 ? 0.4 : d.react; e.targetX = U.clamp(p.L + d.margin + e.w / 2, 120, 285); }
        if (e.targetX == null) e.targetX = 230;
        const dx = e.targetX - e.x;
        e.x += Math.sign(dx) * Math.min(Math.abs(dx), this.spd(e) * dt);
        if (front <= d.reach) { e.state = 'windup'; e.st = 0; this.sfx('windup'); }
        else if (e.timer2 >= every && front <= d.clampReach + 60) {
          e.state = 'jawOpen'; e.st = 0; e.timer2 = 0;
          e.jawWeak = { ox: -e.w / 2 + 8, r: 8, oy: 0.5 };
          this.sfx('windup');
          this.addPop(e.x, e.h + 20, '!!', 'q-miss');
        }
      } else if (e.state === 'jawOpen') {
        e.st += dt;
        e.jaw = Math.min(1, e.st / 0.3);
        if (e.st >= (ph2 ? 0.7 : 0.95)) {
          e.state = 'clamp'; e.st = 0; e.jawWeak = null;
          if (front <= d.clampReach) this.playerHit(e, d.atk);
          else this.addPop(front - 20, 40, 'スカ', 'q-body');
        }
      } else if (e.state === 'clamp') {
        e.st += dt;
        e.jaw = 1 - Math.min(1, e.st / 0.5);
        if (e.st >= 0.9) { e.state = 'walk'; e.jaw = 0; }
      } else if (e.state === 'windup' || e.state === 'cool') {
        this.melee(e, dt);
        if (e.state === 'walk') e.x += 40;
      } else e.state = 'walk';
      if (e.stun > 0) e.jawWeak = null;
    },
    genki(e, dt) {
      const d = e.def;
      const r = e.hp / e.maxHp;
      const phase = r > 0.66 ? 1 : r > 0.33 ? 2 : 3;
      if (phase !== e.phase) {
        e.phase = phase;
        if (phase === 2) {
          this.scramble = { t: 0, off: 0, k: 1 };
          this.say('寸法崩壊！ 床の数字が狂い始めた。メジャーの数字と自分の目を信じろ！', 4.5);
          this.sfx('bossWarn');
        }
        if (phase === 3) {
          this.say('ニセの急所が現れた！ 本物は一つだけ。光り方をよく見ろ！', 4);
          this.spawn('ninja', { x: 300 });
        }
      }
      // ふわふわ移動
      e.y = 0;
      const home = 175 + Math.sin(e.t * 0.5) * 50;
      if (e.state === 'walk') {
        e.x = U.lerp(e.x, home, 0.02);
        if (e.x - e.w / 2 <= d.reach) { e.state = 'windup'; e.st = 0; this.sfx('windup'); }
      }
      if (phase >= 2) e.weak[0].ox = Math.sin(e.t * 1.4) * 16;
      if (phase === 3) {
        e.timer2 -= dt;
        if (e.timer2 <= 0) {
          e.timer2 = 2.5;
          const slots = [-18, 0, 18].sort(() => this.rng() - 0.5);
          e.weak[0].ox = slots[0];
          e.decoys = slots.slice(1);
        }
      } else e.decoys = null;
      e.timer += dt;
      const every = phase === 1 ? 3.4 : phase === 2 ? 2.8 : 2.2;
      if (e.timer >= every && e.state === 'walk') {
        e.timer = 0;
        e.atkN = (e.atkN || 0) + 1;
        if (phase >= 2 && e.atkN % 3 === 0) {
          this.projs.push({ kind: 'beam', x: e.x, y: 60, t: 0, warn: 1.1, dmg: 18, owner: e });
          this.sfx('windup');
          this.addPop(e.x, e.h + 16, '定規ビーム!', 'q-miss');
        } else if (e.atkN % 4 === 0) {
          this.spawn(U.pick(['slime', 'hopper', 'fly', 'spring']), { x: 310 });
        } else {
          this.dropBar(e, 14);
          this.sfx('windup');
        }
      }
      if (e.state !== 'walk') this.melee(e, dt);
    },
    // 測量ドローン：離れてレーザー。撃つたびに少し近づく
    drone(e, dt) {
      const d = e.def;
      if (e.hold == null) e.hold = d.hold[0] + this.rng() * (d.hold[1] - d.hold[0]);
      e.y = U.lerp(e.y, d.fly.y + Math.sin(e.t * 1.6) * d.fly.amp, 0.08);
      if (e.state === 'walk') {
        if (e.x > e.hold) e.x -= this.spd(e) * dt;
        else { e.state = 'hold'; e.st = d.shotCd * 0.4; }
      } else if (e.state === 'hold') {
        e.st += dt;
        if (e.x > e.hold + 2) e.x -= this.spd(e) * dt;
        if (e.st >= d.shotCd) { e.state = 'aimShot'; e.st = 0; this.fireLaser(e); }
      } else if (e.state === 'aimShot') {
        e.st += dt;
        if (e.st >= 1.2) { e.state = 'hold'; e.st = 0; e.hold = Math.max(70, e.hold - 14); }
      } else e.state = 'walk';
    },
    // ゼロテン大王：メジャーの「0」をずらす。体力が減ると風・無重力
    zeroking(e, dt) {
      const d = e.def;
      const r = e.hp / e.maxHp;
      const phase = r > 0.66 ? 1 : r > 0.33 ? 2 : 3;
      if (phase !== e.phase) {
        e.phase = phase;
        if (phase === 2) {
          this.setEnv({ ...this.env, wind: { max: 7, period: 4.5 } });
          this.say('大王が送風口を開けた！ 「風 →+5cm」なら 5cm 短く！', 4.5);
          this.sfx('bossWarn');
        }
        if (phase === 3) {
          this.setEnv({ ...this.env, float: { amp: 6, freq: 0.7 } });
          this.say('重力が消えた！ 先端のズレが0に近い瞬間をねらえ！', 4.5);
          this.spawn('ninja', { x: 300 });
          this.sfx('bossWarn');
        }
      }
      // 0点ずらし（表示の数字がウソになる）
      e.timer3 = (e.timer3 || 0) + dt;
      if (!this.zeroOff && e.timer3 >= (phase === 1 ? 5 : 3.5)) {
        e.timer3 = 0;
        this.zeroOff = U.pick([-20, -12, 12, 20], this.rng);
        this.zeroT = 6;
        this.sfx('zero');
        this.addPop(e.x, e.h + 24, '0点ずらし！', 'q-miss', `表示が ${U.signed(this.zeroOff)}cm ずれた`);
        if (!this.zeroTold) { this.zeroTold = true; this.say('メジャーの数字がウソになった！ 床の定規と「あと何cm」を信じろ！', 4.5); }
      }
      const home = 172 + Math.sin(e.t * 0.45) * 40;
      if (e.state === 'walk') {
        // フックで引き寄せられると、戻るのに少し時間がかかる
        e.x += (home - e.x) * Math.min(1, dt * (e.x < home - 20 ? 0.45 : 1.2));
        if (e.x - e.w / 2 <= d.reach) { e.state = 'windup'; e.st = 0; this.sfx('windup'); }
      }
      e.timer += dt;
      const every = phase === 1 ? 3.2 : phase === 2 ? 2.8 : 2.3;
      if (e.timer >= every && e.state === 'walk') {
        e.timer = 0;
        e.atkN = (e.atkN || 0) + 1;
        if (e.atkN % 3 === 0) {
          this.projs.push({ kind: 'beam', x: e.x, y: 60, t: 0, warn: 1.0, dmg: 16, owner: e });
          this.sfx('windup');
          this.addPop(e.x, e.h + 16, 'ゼロ点ビーム!', 'q-miss');
        } else if (e.atkN % 4 === 0) {
          this.spawn(U.pick(['ukisura', 'drone', 'slime', 'hopper'], this.rng), { x: 310 });
        } else {
          this.dropBar(e, 14);
          this.sfx('windup');
        }
      }
      if (e.state !== 'walk') this.melee(e, dt);
    },
  };

  MB.Battle = Battle;
  MB.SPAWN_X = SPAWN_X;
})(window.MB);
