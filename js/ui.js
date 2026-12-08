/* メジャーバトル — 画面（メニュー・HUD・結果・シェア・進行） */
(function (MB) {
  'use strict';
  const U = MB.U, D = MB.DATA, S = MB.Save;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const UI = { stack: [], world: 0, cfg: null, prep: null, shopTab: 'tapes', bookTab: 'enemies' };
  const sd = () => S.data;
  const play = (n) => MB.Audio.play(n);

  // ---------- 画面切り替え ----------
  UI.show = function (name, push = true) {
    $$('.screen:not(.modal)').forEach((el) => el.classList.remove('show'));
    const el = $('#scr-' + name);
    if (el) el.classList.add('show');
    if (push) UI.stack.push(name);
    UI.cur = name;
    const r = UI.render[name];
    if (r) r();
    if (name === 'title') { UI.stack = ['title']; MB.Audio.playBgm('title'); }
    refreshCoins();
  };
  UI.back = function () {
    play('back');
    UI.stack.pop();
    UI.show(UI.stack.pop() || 'title');
  };
  function refreshCoins() {
    $$('[data-coins]').forEach((el) => (el.textContent = U.fmt(sd().coins)));
    $('#titleCoins').textContent = U.fmt(sd().coins);
    $('#titleName').textContent = sd().title ? `称号「${sd().title}」` : '';
    const today = U.dateKey();
    $('#dailyBadge').textContent = sd().daily.date === today ? '' : 'NEW';
    const endlessOpen = !!sd().cleared['1-5'];
    $('#btnEndless').disabled = !endlessOpen;
    $('#btnEndless').innerHTML = endlessOpen ? '無限道場' : '無限道場<small class="lock">1-5 クリアで解放</small>';
    $('#puzzleBadge').textContent = (sd().dpuzzle || {}).date === today ? '' : 'NEW';
  }
  UI.refreshCoins = refreshCoins;
  function modal(id, on) { $('#scr-' + id).classList.toggle('show', on); }

  UI.toastQ = [];
  // quick：連続で買ったときなどは、待たせずに中身を差しかえる
  let toastTimer = null;
  UI.toast = function (html, quick) {
    const q = UI.toastQ;
    const last = q[q.length - 1];
    if (quick && last && last.quick) {
      last.html = html;
      if (q.length === 1) { $('#toast').innerHTML = html; clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 1500); }
      return;
    }
    q.push({ html, quick: !!quick });
    if (q.length === 1) nextToast();
  };
  function nextToast() {
    const t = $('#toast');
    if (!UI.toastQ.length) return;
    t.innerHTML = UI.toastQ[0].html;
    t.classList.add('show');
    toastTimer = setTimeout(hideToast, UI.toastQ[0].quick ? 1500 : 2400);
  }
  function hideToast() {
    $('#toast').classList.remove('show');
    setTimeout(() => { UI.toastQ.shift(); nextToast(); }, 320);
  }
  function confirmBox(text, yes) {
    $('#confirmText').textContent = text;
    modal('confirm', true);
    $('#btnConfirmYes').onclick = () => { modal('confirm', false); yes(); };
    $('#btnConfirmNo').onclick = () => modal('confirm', false);
  }

  // ---------- 各画面の描画 ----------
  UI.render = {};
  const starsHtml = (n, size) => [0, 1, 2].map((i) => `<i class="star ${i < n ? 'on' : ''}" ${size ? `style="width:${size}px;height:${size}px"` : ''}></i>`).join('');
  const unlockedStage = (i) => D.stageOpen(i, sd());
  const lockText = (s) => (s.req ? `${s.req} クリアで解放` : '前のステージをクリアで解放');
  const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

  UI.render.stages = function () {
    const tabs = $('#worldTabs');
    tabs.innerHTML = D.WORLDS.map((w, i) => {
      const first = D.STAGES.findIndex((s) => s.world === i);
      return `<button class="tab ${i === UI.world ? 'on' : ''}" data-world="${i}" ${unlockedStage(first) ? '' : 'disabled'} title="${unlockedStage(first) ? '' : U.esc(lockText(D.STAGES[first]))}">${U.esc(w.name)}</button>`;
    }).join('');
    $('#worldSub').textContent = D.WORLDS[UI.world].sub + `　★ ${S.totalStars()} / ${D.STAGES.length * 3}`;
    $('#stageList').innerHTML = D.STAGES.map((s, i) => {
      if (s.world !== UI.world) return '';
      const open = unlockedStage(i);
      const best = sd().best[s.id];
      return `<button class="stage ${s.boss ? 'boss' : ''} ${open ? '' : 'locked'}" data-stage="${s.id}" ${open ? '' : 'aria-disabled="true"'}>
        <span class="no">${s.id}</span>
        <span class="nm">${U.esc(s.name)}<small>${open ? (best ? 'ベスト ' + U.fmt(best) : 'はじめて') : lockText(s)}</small></span>
        <span class="stars">${starsHtml(sd().stars[s.id] || 0)}</span></button>`;
    }).join('');
  };

  const upgOf = (id) => (sd().upg && sd().upg[id]) || { reach: 0, speed: 0, power: 0 };
  const upgTag = (id) => {
    const u = upgOf(id);
    const n = (u.reach || 0) + (u.speed || 0) + (u.power || 0);
    return n ? ` <span class="upg-tag">強化+${n}</span>` : '';
  };
  function tapeStats(id) {
    const t = D.tapeStats(id, sd(), 'story');
    const speed = 1 - U.clamp((t.swingBase + 150 * t.swingK - 0.2) / 0.3, 0, 0.9);
    return `<div class="stat"><span>リーチ</span><div><i style="width:${(t.maxLen / 280) * 100}%"></i></div></div>
      <div class="stat"><span>速さ</span><div><i style="width:${speed * 100}%"></i></div></div>
      <div class="stat"><span>威力</span><div><i style="width:${(t.power / 1.5) * 100}%"></i></div></div>
      <div class="stat"><span>限界</span><div><i style="width:${Math.min(100, (t.standout / 250) * 100)}%"></i></div></div>`;
  }
  function tapePicker(sel, onPick) {
    const el = $('#prepTapes');
    const ids = D.TAPE_ORDER.filter((k) => sd().tapes[k]);
    el.innerHTML = ids.map((k) => {
      const t = D.TAPES[k];
      const ts = D.tapeStats(k, sd(), 'story');
      return `<button class="tape-card ${k === sel ? 'on' : ''}" data-tape="${k}"><h5>${U.esc(t.name)}${upgTag(k)}</h5><p>${U.esc(t.sub)}・限界${ts.standout >= 999 ? 'なし' : ts.standout + 'cm'}・必殺「${U.esc(t.sp)}」</p>${tapeStats(k)}</button>`;
    }).join('');
    el.onclick = (ev) => {
      const b = ev.target.closest('[data-tape]');
      if (!b) return;
      play('ui');
      onPick(b.dataset.tape);
    };
  }
  function enemyChips(ids) {
    const el = $('#prepEnemies');
    el.innerHTML = ids.map((id) => `<span class="enemy-chip"><canvas data-icon="${id}"></canvas>${sd().seenEnemies[id] ? U.esc(D.ENEMIES[id].name) : '？？？'}</span>`).join('');
    el.querySelectorAll('canvas[data-icon]').forEach((c) => MB.Draw.enemyIcon(c, c.dataset.icon));
  }

  UI.render.prep = function () {
    const P = UI.prep;
    if (!P) return;
    if (P.mode === 'story') {
      const s = D.stageById(P.stageId);
      $('#prepTitle').textContent = '出撃準備';
      $('#prepSub').textContent = D.WORLDS[s.world].name + '　' + s.id;
      $('#prepName').textContent = s.name;
      $('#prepBest').innerHTML = sd().best[s.id] ? `ベスト<b>${U.fmt(sd().best[s.id])}</b>` : '';
      const got = sd().missions[s.id] || [];
      $('#prepInfo').innerHTML = `<h4 class="sec" style="margin-top:0">ミッション（★）</h4><ul class="missions">${s.missions.map((m, i) => `<li><span class="chk ${got[i] ? 'ok' : ''}">${got[i] ? '✓' : ''}</span>${U.esc(D.missionText(m))}</li>`).join('')}</ul>`;
      const ids = [...new Set(s.waves.flatMap((w) => w.list.map((x) => x[0])))];
      enemyChips(ids);
    } else {
      $('#prepTitle').textContent = '無限道場';
      $('#prepSub').textContent = 'エンドレス';
      $('#prepName').textContent = 'どこまで斬れる？';
      $('#prepBest').innerHTML = `最高<b>${U.fmt(sd().endlessBest)}</b>ウェーブ ${sd().endlessWave}`;
      $('#prepInfo').innerHTML = '<p style="margin:0;font-weight:800">ウェーブごとに敵が強くなる。5ウェーブごとにボス。ウェーブを越えるとHPが少し回復。</p>';
      enemyChips(Object.keys(D.ENEMIES).filter((k) => k !== 'mini' && !D.ENEMIES[k].hidden));
      $('#prepInfo').insertAdjacentHTML('beforeend', '<p style="margin:6px 0 0;font-weight:800">ウェーブを越えるたびに、その回だけ効く強化を3つから1つ選べる。</p>');
    }
    $('#prepTapeHead').textContent = '使うメジャー';
    tapePicker(sd().equip, (k) => { sd().equip = k; S.save(); UI.render.prep(); });
    const eq = (sd().perkEq || []).filter((k) => D.PERKS[k] && sd().perks[k]);
    const owned = Object.keys(sd().perks || {}).length;
    $('#prepPerks').innerHTML = `<span class="pp-head">刻印 ${eq.length}/${D.perkSlots(sd())}</span>${eq.length ? eq.map((k) => `<span class="perk-chip">${U.esc(D.PERKS[k].name)}</span>`).join('') : `<span class="pp-none">${owned ? 'なし（ショップの「刻印」で装備）' : 'なし（ショップの「刻印」で買える）'}</span>`}`;
  };

  UI.dailyInfo = function () {
    const key = U.dateKey();
    const seed = U.hashStr('majorbattle-daily-' + key);
    const r = U.mulberry32(seed);
    const tapeId = D.TAPE_ORDER[Math.floor(r() * D.TAPE_ORDER.length)];
    const mod = D.MOD_ORDER[Math.floor(r() * D.MOD_ORDER.length)];
    return { key, seed, tapeId, mod };
  };
  UI.render.daily = function () {
    const di = UI.dailyInfo();
    const t = D.TAPES[di.tapeId], m = D.MODS[di.mod];
    const dd = sd().daily;
    const today = dd.date === di.key;
    $('#dailyDate').textContent = U.dateLabel();
    $('#dailyTape').innerHTML = `${U.esc(t.name)}<small>${U.esc(t.sub)}・必殺「${U.esc(t.sp)}」（今日だけレンタル）</small>`;
    $('#dailyMod').innerHTML = `${U.esc(m.name)}<small>${U.esc(m.desc)}</small>`;
    $('#dailyBest').textContent = today ? U.fmt(dd.best) : '0';
    $('#dailyStreak').textContent = dd.last && (dd.last === di.key || U.daysBetween(dd.last, di.key) === 1) ? dd.streak : 0;
    $('#dailyPlays').textContent = today ? dd.plays : 0;
  };

  // ---------- 測定パズル ----------
  const pz = () => { const d = sd(); d.puzzle = d.puzzle || { stars: {}, used: {} }; d.puzzle.got = d.puzzle.got || {}; return d.puzzle; };
  function puzzleStars() { const P = pz(); return D.PUZZLES.reduce((a, p) => a + (P.stars[p.id] || 0), 0); }
  const puzzleOpen = (i) => i === 0 || (pz().stars[D.PUZZLES[i - 1].id] || 0) >= 1;
  UI.dailyPuzzleInfo = function () {
    const key = U.dateKey();
    const seed = U.hashStr('majorbattle-puzzle-' + key);
    return { key, seed, P: D.dailyPuzzle(seed, key) };
  };
  UI.render.puzzle = function () {
    const di = UI.dailyPuzzleInfo();
    const dp = sd().dpuzzle || {};
    const today = dp.date === di.key;
    $('#btnDailyPuzzle').innerHTML = `<span class="no">今日の<br>1問</span><span class="nm">${U.esc(di.P.name)}<small>${U.dateLabel()}・${di.P.n}振り・${U.esc(D.TAPES[di.P.tape].name)}${today && dp.used ? `・${dp.used}振りでクリア済み` : '・毎日かわる'}</small></span><span class="stars">${starsHtml(today ? dp.stars || 0 : 0)}</span>`;
    const P = pz();
    $('#puzzleList').innerHTML = D.PUZZLES.map((p, i) => {
      const open = puzzleOpen(i);
      const used = P.used[p.id];
      return `<button class="stage ${open ? '' : 'locked'}" data-puzzle="${p.id}" ${open ? '' : 'aria-disabled="true"'}>
        <span class="no pz">${p.id}</span>
        <span class="nm">${U.esc(p.name)}<small>${open ? `${p.n}振り・${U.esc(D.TAPES[p.tape].name)}${used ? `・最少 ${used}振り` : ''}` : '前の問題をクリアで解放'}</small></span>
        <span class="stars">${starsHtml(P.stars[p.id] || 0)}</span></button>`;
    }).join('');
  };
  UI.startPuzzle = function (P, extra) {
    UI.startBattle({ mode: 'puzzle', puzzle: P, tapeId: P.tape, skinId: sd().skin, env: P.env, world: 3, ...(extra || {}) });
  };

  // ---------- 目測10本勝負 ----------
  UI.render.eye = function () {
    const e = sd().eye || {};
    $('#eyeBest').textContent = U.fmt(e.best || 0);
    $('#eyeToday').textContent = U.fmt(e.today === U.dateKey() ? e.todayBest || 0 : 0);
    $('#eyePlays').textContent = U.fmt(e.plays || 0);
  };
  UI.startEye = function (extra) {
    UI.startBattle({ mode: 'eye', tapeId: 'std', skinId: sd().skin, seed: newSeed(), world: 3, ...(extra || {}) });
  };

  // ---------- 挑戦状（URL に条件とスコアを入れる。サーバーなし） ----------
  const b64e = (str) => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = (str) => decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4))));
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  function shareBase() {
    if (/^https?:$/.test(location.protocol) && !/claude|localhost|127\.0\.0\.1/.test(location.hostname)) return location.origin + location.pathname;
    return '';
  }
  // 結果から挑戦状の中身を作る（挑戦状で遊んだ結果なら、同じ条件のまま）
  function challengeOf(r) {
    let c;
    if (r.challenge) {
      const { m, s, t, x, i } = r.challenge;
      c = { m, s, t, x, i };
    } else if (r.mode === 'daily') c = { m: 'd', s: r.seed, t: r.tapeId, x: Object.keys(r.mods).find((k) => D.MODS[k]) || '', i: U.dateKey() };
    else if (r.mode === 'story') c = { m: 's', i: r.stageId, t: r.tapeId, s: r.seed };
    else if (r.mode === 'puzzle') c = r.puzzle.daily ? { m: 'p', i: r.puzzle.id, s: r.seed } : { m: 'p', i: r.puzzle.id };
    else if (r.mode === 'eye') c = { m: 'e', s: r.seed };
    else return null;
    for (const k of Object.keys(c)) if (c[k] == null || c[k] === '') delete c[k];
    // f：強化・刻印なしの記録か（相手に「公平な勝負か」を見せる）
    const u = upgOf(r.tapeId);
    const plain = !(r.perks && r.perks.length) && !((u.reach || 0) + (u.speed || 0) + (u.power || 0));
    return { v: 1, ...c, sc: r.score, n: (sd().name || '').slice(0, 10), f: r.fair || r.challenge || plain ? 1 : 0 };
  }
  UI.parseChallenge = function (code) {
    try {
      const str = String(code || '').trim();
      const mm = str.match(/[#&?]c=([A-Za-z0-9_-]+)/);
      const raw = mm ? mm[1] : str;
      if (!/^[A-Za-z0-9_-]{8,1500}$/.test(raw)) return null;
      const o = JSON.parse(b64d(raw));
      if (!o || o.v !== 1) return null;
      const seed = o.s != null && Number.isFinite(+o.s) ? Math.floor(+o.s) >>> 0 : null;
      const c = { m: o.m, sc: U.clamp(Math.floor(+o.sc || 0), 0, 99999999), n: String(o.n || '').replace(/[\u0000-\u001f]/g, '').slice(0, 10), f: o.f ? 1 : 0 };
      if (o.m === 'd') {
        if (!D.TAPES[o.t] || !D.MODS[o.x] || seed == null) return null;
        Object.assign(c, { t: o.t, x: o.x, s: seed, i: DATE_RE.test(o.i) ? o.i : '' });
      } else if (o.m === 's') {
        if (!D.stageById(o.i) || !D.TAPES[o.t]) return null;
        Object.assign(c, { i: o.i, t: o.t, s: seed });
      } else if (o.m === 'p') {
        if (typeof o.i !== 'string') return null;
        if (o.i.startsWith('D-')) { if (!DATE_RE.test(o.i.slice(2)) || seed == null) return null; }
        else if (!D.puzzleById(o.i)) return null;
        Object.assign(c, { i: o.i, s: seed });
      } else if (o.m === 'e') {
        if (seed == null) return null;
        c.s = seed;
      } else return null;
      return c;
    } catch (e) {
      return null;
    }
  };
  function challengeCfg(c) {
    const skinId = sd().skin;
    if (c.m === 'd') return { mode: 'daily', tapeId: c.t, skinId, mods: { [c.x]: true }, seed: c.s, world: 3, challenge: c };
    if (c.m === 's') return { mode: 'story', stage: D.stageById(c.i), tapeId: c.t, skinId, seed: c.s != null ? c.s : undefined, fair: true, challenge: c };
    if (c.m === 'p') {
      const P = c.i.startsWith('D-') ? D.dailyPuzzle(c.s, c.i.slice(2)) : D.makePuzzle(D.puzzleById(c.i));
      return { mode: 'puzzle', puzzle: P, tapeId: P.tape, skinId, env: P.env, world: 3, seed: c.s != null ? c.s : undefined, challenge: c };
    }
    return { mode: 'eye', tapeId: 'std', skinId, seed: c.s, world: 3, challenge: c };
  }
  function challengeWhat(c) {
    if (c.m === 'd') return `今日の測定${c.i ? `（${+c.i.slice(5, 7)}/${+c.i.slice(8)}）` : ''}　${D.TAPES[c.t].name}・変化「${D.MODS[c.x].name}」`;
    if (c.m === 's') { const s = D.stageById(c.i); return `ストーリー ${s.id}「${s.name}」　${D.TAPES[c.t].name}`; }
    if (c.m === 'p') {
      if (c.i.startsWith('D-')) return `測定パズル 今日の1問（${+c.i.slice(7, 9)}/${+c.i.slice(10)}）`;
      const p = D.puzzleById(c.i);
      return `測定パズル ${p.id}「${p.name}」`;
    }
    return '目測10本勝負';
  }
  UI.offerChallenge = function (c) {
    UI.pendingCh = c;
    $('#chinFrom').textContent = `${c.n || 'だれか'} さんから`;
    $('#chinBody').innerHTML = `<span>${U.esc(challengeWhat(c))}</span><span><b>${U.fmt(c.sc)}</b> 点を超えろ！</span>${c.f ? '' : '<small>（相手は強化・刻印ありの記録。キミは強化なしの公平ルール）</small>'}`;
    modal('chin', true);
    play('unlock');
  };
  UI.checkHash = function () {
    const h = location.hash || '';
    if (!/[#&]c=/.test(h)) return;
    const c = UI.parseChallenge(h);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* noop */ }
    if (c) UI.offerChallenge(c);
    else UI.toast('挑戦状が読めませんでした');
  };
  UI.render.challenge = function () {
    $('#chName').value = sd().name || '';
  };

  // ---------- ショップ ----------
  function tapeIcon(c, id) {
    const ctx = c.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const s = 72;
    c.width = s * dpr; c.height = s * dpr;
    ctx.scale(dpr, dpr);
    const col = { std: ['#E8322B', '#FFD21F'], pocket: ['#35C4A8', '#FFD21F'], cloth: ['#F58AB0', '#FFF6E0'], pro: ['#2A2B30', '#FFD21F'], laser: ['#3D4A5C', '#38E1FF'], gold: ['#D9A520', '#FFE58A'] }[id];
    const big = id === 'pro' ? 1.15 : id === 'pocket' ? 0.8 : 1;
    ctx.fillStyle = col[1];
    ctx.strokeStyle = '#1B1B1F';
    ctx.lineWidth = 2;
    if (id === 'laser') {
      ctx.strokeStyle = 'rgba(255,59,48,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(44, 46); ctx.lineTo(70, 46); ctx.stroke();
      ctx.fillStyle = '#FF3B30'; ctx.beginPath(); ctx.arc(68, 46, 3, 0, 7); ctx.fill();
    } else {
      ctx.beginPath(); ctx.rect(40, 48, 30 * big, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1B1B1F'; for (let x = 44; x < 40 + 30 * big; x += 4) ctx.fillRect(x, 48, 1, x % 8 ? 3 : 5);
    }
    const w = 40 * big, h = 38 * big;
    MB.Draw.rr(ctx, 40 - w + 4, 56 - h, w, h, 9);
    ctx.fillStyle = col[0]; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1B1B1F'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(40 - w / 2 + 4, 56 - h / 2, h * 0.22, 0, 7); ctx.fill();
  }
  function skinIcon(c, id) {
    const sk = D.SKINS[id];
    const ctx = c.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = 72 * dpr; c.height = 72 * dpr;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = sk.blade; ctx.strokeStyle = '#1B1B1F'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(46, 8, 10, 52); ctx.fill(); ctx.stroke();
    ctx.fillStyle = sk.tick; for (let y = 12; y < 58; y += 4) ctx.fillRect(46, y, y % 8 ? 3 : 6, 1);
    ctx.fillStyle = sk.num; ctx.font = '800 7px sans-serif'; ctx.fillText('50', 47, 24);
    MB.Draw.rr(ctx, 12, 34, 34, 30, 8); ctx.fillStyle = sk.case; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = sk.caseDark; MB.Draw.rr(ctx, 12, 55, 34, 9, 5); ctx.fill();
  }
  UI.render.shop = function () {
    $$('[data-shoptab]').forEach((b) => b.classList.toggle('on', b.dataset.shoptab === UI.shopTab));
    const el = $('#shopList');
    if (UI.shopTab === 'tapes') {
      el.innerHTML = D.TAPE_ORDER.map((k) => {
        const t = D.TAPES[k];
        const own = sd().tapes[k];
        const reqOk = !t.req || sd().cleared[t.req];
        let btn;
        if (own) btn = sd().equip === k ? '<button class="btn" disabled>使用中</button>' : `<button class="btn primary" data-equip="${k}">これを使う</button>`;
        else if (!reqOk) btn = `<button class="btn" disabled>${t.req} クリアで解放</button>`;
        else btn = `<button class="btn primary" data-buy="${k}" ${sd().coins < t.cost ? 'disabled' : ''}><span class="coin">${U.fmt(t.cost)}</span>で買う</button>`;
        return `<div class="card shop-item"><div class="top"><canvas data-tapeicon="${k}"></canvas><div><h4>${U.esc(t.name)}</h4><div class="sub">${U.esc(t.sub)}・最大${t.maxLen}cm・限界${t.standout >= 999 ? 'なし' : t.standout + 'cm'}・HP${t.hp}</div></div></div>
          <p class="desc">${U.esc(t.desc)}</p>${tapeStats(k)}<p class="sp">必殺「<b>${U.esc(t.sp)}</b>」${U.esc(t.spDesc)}</p>${btn}</div>`;
      }).join('');
      el.querySelectorAll('[data-tapeicon]').forEach((c) => tapeIcon(c, c.dataset.tapeicon));
    } else if (UI.shopTab === 'upg') {
      const ids = D.TAPE_ORDER.filter((k) => sd().tapes[k]);
      el.innerHTML = '<p class="world-sub">メジャーごとに3段階ずつ強化できる（今日の測定では強化なしの公平ルール）</p>' + ids.map((k) => {
        const t = D.TAPES[k], u = upgOf(k);
        const rows = D.UPG_ORDER.map((st) => {
          const lv = u[st] || 0;
          const pips = [0, 1, 2].map((i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
          const info = D.UPGRADES[st];
          let btn;
          if (lv >= D.UPG_MAX) btn = '<button class="btn" disabled>最大</button>';
          else { const c = D.upgCost(k, lv); btn = `<button class="btn primary" data-upg="${k}:${st}" ${sd().coins < c ? 'disabled' : ''}><span class="coin">${U.fmt(c)}</span></button>`; }
          return `<div class="upg-row"><div class="upg-name">${info.name}<span class="pips">${pips}</span><small>${U.esc(lv >= D.UPG_MAX ? info.desc(lv) : `Lv${lv + 1}で ${info.desc(lv + 1)}`)}</small></div>${btn}</div>`;
        }).join('');
        return `<div class="card shop-item"><div class="top"><canvas data-tapeicon="${k}"></canvas><div><h4>${U.esc(t.name)}${upgTag(k)}</h4><div class="sub">${sd().equip === k ? '使用中' : U.esc(t.sub)}</div></div></div>${rows}${tapeStats(k)}</div>`;
      }).join('');
      el.querySelectorAll('[data-tapeicon]').forEach((c) => tapeIcon(c, c.dataset.tapeicon));
    } else if (UI.shopTab === 'perks') {
      const eq = sd().perkEq || [];
      const slots = D.perkSlots(sd());
      el.innerHTML = `<p class="world-sub">装備中 ${eq.length} / ${slots}${slots < 3 ? '（4-5 クリアで3つ目の枠）' : ''}　今日の測定では無効</p>` + D.PERK_ORDER.map((k) => {
        const pk = D.PERKS[k];
        const own = sd().perks[k];
        const on = eq.includes(k);
        let btn;
        if (!own) btn = `<button class="btn primary" data-perkbuy="${k}" ${sd().coins < pk.cost ? 'disabled' : ''}><span class="coin">${U.fmt(pk.cost)}</span>で買う</button>`;
        else if (on) btn = `<button class="btn" data-perkeq="${k}">はずす</button>`;
        else btn = `<button class="btn primary" data-perkeq="${k}" ${eq.length >= slots ? 'disabled' : ''}>${eq.length >= slots ? '枠がいっぱい' : '装備する'}</button>`;
        return `<div class="card shop-item perk ${on ? 'on' : ''}"><div class="top"><div class="perk-badge">${U.esc(pk.name.slice(0, 1))}</div><div><h4>${U.esc(pk.name)}${on ? ' <span class="upg-tag">装備中</span>' : ''}</h4><div class="sub">${U.esc(pk.desc)}</div></div></div>${btn}</div>`;
      }).join('');
    } else {
      el.innerHTML = D.SKIN_ORDER.map((k) => {
        const s = D.SKINS[k];
        const own = sd().skins[k];
        let btn;
        if (own) btn = sd().skin === k ? '<button class="btn" disabled>使用中</button>' : `<button class="btn primary" data-skin="${k}">着せ替える</button>`;
        else btn = `<button class="btn primary" data-buyskin="${k}" ${sd().coins < s.cost ? 'disabled' : ''}><span class="coin">${U.fmt(s.cost)}</span>で買う</button>`;
        return `<div class="card shop-item"><div class="top"><canvas data-skinicon="${k}"></canvas><div><h4>${U.esc(s.name)}</h4><div class="sub">ケースと刃の色が変わる</div></div></div>${btn}</div>`;
      }).join('');
      el.querySelectorAll('[data-skinicon]').forEach((c) => skinIcon(c, c.dataset.skinicon));
    }
  };

  // ---------- 図鑑・実績 ----------
  UI.render.book = function () {
    $$('[data-booktab]').forEach((b) => b.classList.toggle('on', b.dataset.booktab === UI.bookTab));
    const el = $('#bookList');
    if (UI.bookTab === 'enemies') {
      const ids = Object.keys(D.ENEMIES).filter((k) => !D.ENEMIES[k].hidden);
      const seen = ids.filter((k) => sd().seenEnemies[k]).length;
      el.innerHTML = `<p class="world-sub">発見 ${seen} / ${ids.length}</p><div class="book-grid">${ids.map((k) => {
        const e = D.ENEMIES[k];
        const s = sd().seenEnemies[k];
        return `<div class="card book-item ${s ? '' : 'unknown'}"><canvas data-icon="${k}"></canvas><div><h4>${s ? U.esc(e.name) : '？？？'}${e.boss ? '（ボス）' : ''}</h4><p>${s ? U.esc(e.desc) : 'まだ出会っていない。'}</p>${s ? `<p class="note">HP ${e.hp}・大きさ ${e.w}cm</p>` : ''}</div></div>`;
      }).join('')}</div>`;
      el.querySelectorAll('canvas[data-icon]').forEach((c) => { if (sd().seenEnemies[c.dataset.icon]) MB.Draw.enemyIcon(c, c.dataset.icon); });
    } else if (UI.bookTab === 'ach') {
      const n = D.ACHIEVEMENTS.filter((a) => sd().ach[a.id]).length;
      el.innerHTML = `<p class="world-sub">獲得 ${n} / ${D.ACHIEVEMENTS.length}　獲得した実績は称号にできる</p><div class="book-grid">${D.ACHIEVEMENTS.map((a) => {
        const got = sd().ach[a.id];
        const on = sd().title === a.name;
        return `<div class="card ach ${got ? 'got' : ''}"><div class="medal">${got ? '★' : '?'}</div><div><h4>${U.esc(a.name)}</h4><p>${U.esc(a.desc)}</p></div>${got ? `<button class="btn ${on ? '' : 'primary'}" data-title="${a.id}">${on ? 'はずす' : '称号にする'}</button>` : ''}</div>`;
      }).join('')}</div>`;
    } else {
      const t = sd().total;
      const acc = t.swings ? Math.round(((t.perfect + t.just) / t.swings) * 100) : 0;
      el.innerHTML = `<div class="card"><dl class="kv">
        <dt>総スイング</dt><dd>${U.fmt(t.swings)}</dd><dt>ピッタリ</dt><dd>${U.fmt(t.perfect)}</dd><dt>急所ヒット</dt><dd>${U.fmt(t.just)}</dd>
        <dt>急所率</dt><dd>${acc}%</dd><dt>最大コンボ</dt><dd>${t.bestCombo}</dd><dt>ジャストガード</dt><dd>${U.fmt(t.jg)}</dd>
        <dt>打ち返し</dt><dd>${U.fmt(t.reflect)}</dd><dt>フック</dt><dd>${U.fmt(t.hook || 0)}</dd><dt>ゾーン</dt><dd>${U.fmt(t.zone || 0)}</dd>
        <dt>折れた回数</dt><dd>${U.fmt(t.buckle)}</dd><dt>倒したズレモン</dt><dd>${U.fmt(t.kills)}</dd>
        <dt>ストーリー★</dt><dd>${S.totalStars()} / ${D.STAGES.length * 3}</dd><dt>無限道場 最高</dt><dd>${U.fmt(sd().endlessBest)}（W${sd().endlessWave}）</dd>
        <dt>リベンジ</dt><dd>${U.fmt(t.revenge || 0)}</dd><dt>バチン</dt><dd>${U.fmt(t.snap || 0)}</dd>
        <dt>パズル★</dt><dd>${puzzleStars()} / ${D.PUZZLES.length * 3}</dd><dt>目測 最高</dt><dd>${U.fmt((sd().eye || {}).best || 0)}点</dd>
        <dt>挑戦状の勝ち</dt><dd>${U.fmt(t.chWin || 0)}</dd>
        <dt>今日の測定 連続</dt><dd>${sd().daily.streak}日</dd><dt>プレイ回数</dt><dd>${U.fmt(t.plays)}</dd></dl></div>`;
    }
  };

  // ---------- 設定 ----------
  UI.render.settings = function () {
    const s = sd().settings;
    $('#setSe').value = s.se;
    $('#setBgm').value = s.bgm;
    $('#setSens').value = s.sens;
    $('#setSwing').value = s.swingMode;
    $('#setFocus').checked = s.focus;
    $('#setGuide').checked = s.guide;
    $('#setLefty').checked = s.lefty;
    $('#setVib').checked = s.vib;
    $('#setReduce').checked = s.reduce;
  };
  function applySettings() {
    document.body.classList.toggle('lefty', sd().settings.lefty);
    MB.Audio.applyVolumes();
    if (MB.showSpeed) MB.showSpeed();
  }
  UI.applySettings = applySettings;

  // ---------- バトル ----------
  UI.startBattle = function (cfg) {
    UI.cfg = cfg;
    const b = new MB.Battle(cfg);
    MB.battle = b;
    $$('.screen').forEach((el) => el.classList.remove('show'));
    $('#hud').classList.remove('hidden');
    $('#hud').classList.toggle('no-fight', cfg.mode === 'puzzle' || cfg.mode === 'eye');
    $('#coach').classList.add('hidden');
    modal('boon', false);
    UI.hudCache = {};
    // 曲：ステージ → ボス（ゼロテン大王・ライバルは専用曲）。ゾーン中はゾーンの曲
    let base = cfg.mode === 'story' ? D.WORLDS[cfg.stage.world].bgm : cfg.mode === 'puzzle' ? 'puzzle' : 'dojo';
    MB.Audio.playBgm(base);
    const showCoach = (c) => {
      $('#coachText').textContent = c.text;
      const el = $('#coach');
      el.classList.remove('hidden');
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    };
    b.on('coach', showCoach);
    if (b.coach) showCoach(b.coach); // 最初のウェーブのひとことは、つなぐ前に出ている
    b.on('boss', (id) => { base = id === 'zeroking' ? 'boss2' : D.ENEMIES[id] && D.ENEMIES[id].rival ? 'rival' : 'boss'; if (!(b.zone > 0)) MB.Audio.playBgm(base); });
    b.on('zone', (on) => { if (MB.battle === b) MB.Audio.playBgm(on ? 'zone' : base); });
    b.on('boon', (offer) => { if (MB.battle === b) showBoon(b, offer); });
    b.on('end', (r) => { if (MB.battle === b) UI.showResult(r, b); });
    sd().total.plays++;
  };
  UI.startDemo = function () {
    MB.battle = new MB.Battle({ mode: 'demo', bot: true, tapeId: 'std', skinId: sd().skin, world: 0 });
    $('#hud').classList.add('hidden');
  };
  UI.retry = function () {
    modal('result', false);
    modal('pause', false);
    modal('img', false);
    const c = { ...UI.cfg };
    // 目測はもう一回ごとに的の位置を変える（挑戦状のときは同じ位置）
    if (c.mode === 'eye' && !c.challenge) c.seed = newSeed();
    if (c.puzzle) c.puzzle = c.puzzle.daily ? UI.dailyPuzzleInfo().P : D.makePuzzle(D.puzzleById(c.puzzle.id));
    if (c.challenge && c.mode === 'puzzle') c.puzzle = challengeCfg(c.challenge).puzzle;
    UI.startBattle(c);
  };
  // 無限道場：ウェーブを越えたら強化を3つから1つ選ぶ
  function showBoon(b, offer) {
    $('#boonTitle').textContent = `WAVE ${offer.wave} クリア！`;
    $('#boonList').innerHTML = offer.opts.map((id, i) => {
      const B = D.BOONS[id];
      const lv = b.boons[id] || 0;
      return `<button class="boon-opt" data-boon="${id}"><span class="perk-badge">${U.esc(B.name.slice(0, 1))}</span><span><h4><span class="key">${i + 1}</span>${U.esc(B.name)}${B.max > 1 && B.max < 99 ? ` Lv${lv + 1}` : ''}</h4><p>${U.esc(B.desc)}</p></span></button>`;
    }).join('');
    const have = Object.entries(b.boons);
    $('#boonHave').textContent = have.length ? '持っている強化：' + have.map(([k, n]) => D.BOONS[k].name + (n > 1 ? '×' + n : '')).join('・') : '';
    modal('boon', true);
  }
  UI.pickBoon = function (id) {
    const b = MB.battle;
    if (!b || !b.choosing || !b.offer || !b.offer.opts.includes(id)) return;
    modal('boon', false);
    b.pickBoon(id);
  };
  UI.toMenu = function () {
    modal('result', false);
    modal('pause', false);
    UI.startDemo();
    modal('img', false);
    modal('boon', false);
    const c = UI.cfg;
    if (c && c.challenge) UI.show('title');
    else if (c && c.mode === 'puzzle') { UI.stack = ['title', 'puzzle']; UI.show('puzzle', false); }
    else if (c && c.mode === 'eye') { UI.stack = ['title', 'eye']; UI.show('eye', false); }
    else if (c && c.mode === 'story') { UI.stack = ['title', 'stages']; UI.show('stages', false); }
    else if (c && c.mode === 'daily') { UI.stack = ['title', 'daily']; UI.show('daily', false); }
    else if (c && c.mode === 'endless') { UI.stack = ['title', 'prep']; UI.show('prep', false); }
    else UI.show('title');
    MB.Audio.playBgm('title');
  };
  UI.pause = function (on) {
    const b = MB.battle;
    if (!b || b.mode === 'demo' || b.ended || b.choosing) return;
    b.paused = on;
    b.guard(false);
    $('#pauseTip').textContent = b.puzzle ? 'この問題：' + b.puzzle.msg : 'ヒント：' + U.pick(D.TIPS);
    modal('pause', on);
  };

  UI.hudCache = {};
  UI.tick = function () {
    const b = MB.battle;
    if (!b || b.mode === 'demo') return;
    const c = UI.hudCache;
    const set = (k, v, fn) => { if (c[k] !== v) { c[k] = v; fn(v); } };
    set('hp', b.p.hp + '/' + b.p.maxHp, () => {
      const r = b.p.hp / b.p.maxHp;
      const f = $('#hpFill');
      f.style.width = r * 100 + '%';
      f.classList.toggle('low', r < 0.3);
      $('#hpNum').textContent = Math.ceil(b.p.hp);
    });
    set('score', b.score, (v) => ($('#scoreNum').textContent = U.fmt(v)));
    const wt = b.puzzle ? (b.puzzle.daily ? '今日の1問' : 'パズル ' + b.puzzle.id) : b.mode === 'eye' ? '目測'
      : b.waves ? `WAVE ${Math.min(b.waveIdx + 1, b.waves.length)}/${b.waves.length}` : `WAVE ${b.waveIdx + 1}`;
    set('wave', wt, (v) => ($('#waveNum').textContent = v));
    set('combo', b.combo, (v) => {
      $('#combo').classList.toggle('hidden', v < 2);
      $('#comboNum').textContent = v;
      const el = $('#combo');
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    });
    const g = Math.floor(b.gauge);
    set('gauge', g, (v) => {
      const el = $('#btnSpecial');
      el.style.setProperty('--g', v);
      el.classList.toggle('ready', v >= 100);
    });
    // バチン（待ち時間のリング）
    const sn = b.canSnap() ? Math.round(100 - (b.snapCd / b.snapCdMax()) * 100) : -1;
    set('snap', sn, (v) => {
      const el = $('#btnSnap');
      el.style.setProperty('--c', Math.max(0, v));
      el.classList.toggle('ready', v >= 100);
    });
    if (!b.coach && !$('#coach').classList.contains('hidden')) $('#coach').classList.add('hidden');
  };

  // ---------- 結果 ----------
  function applyResult(r) {
    const d = sd();
    const t = d.total;
    const st = r.stats;
    t.swings += st.swings;
    t.perfect += st.perfect;
    t.just += st.just;
    t.jg += st.jg;
    t.reflect += st.reflect;
    t.buckle += st.buckle;
    t.kills += st.kills;
    t.hook = (t.hook || 0) + (st.hook || 0);
    t.zone = (t.zone || 0) + (st.zone || 0);
    t.revenge = (t.revenge || 0) + (st.revenge || 0);
    t.snap = (t.snap || 0) + (st.snap || 0);
    t.bestCombo = Math.max(t.bestCombo, st.maxCombo);
    if (st.perfectLong) t.perfectLong = true;
    if (st.perfectShort) t.perfectShort = true;
    let coins = 0;
    const info = { newStars: [], newBest: false, unlocked: [] };
    if (r.challenge) {
      // 挑戦状：進行には残さない。勝てば記録
      const c = r.challenge;
      info.ch = r.score > c.sc ? 'win' : r.score === c.sc ? 'draw' : 'lose';
      if (info.ch === 'win') t.chWin = (t.chWin || 0) + 1;
      coins += Math.floor(r.score / (r.mode === 'puzzle' ? 100 : r.mode === 'eye' ? 25 : 400)) + (info.ch === 'win' ? 50 : 0);
    } else if (r.mode === 'story') {
      const id = r.stageId;
      const s = D.stageById(id);
      if (r.win) {
        if (!d.cleared[id]) {
          d.cleared[id] = true;
          coins += s.reward;
          D.TAPE_ORDER.forEach((k) => { if (D.TAPES[k].req === id && !d.tapes[k]) info.unlocked.push(D.TAPES[k].name); });
          if (id === '1-5') info.unlocked.push('無限道場');
          if (D.STAGES.some((x) => x.req === id)) info.unlocked.push('外伝「' + D.WORLDS[D.STAGES.find((x) => x.req === id).world].name.replace(/^外伝\s*/, '') + '」');
        }
        if (st.dmgTaken === 0) t.noDamageClear = true;
        if (st.swings >= 10 && r.avgErr != null && r.avgErr <= 1.5) t.godEye = true;
        const prev = d.missions[id] || [false, false, false];
        r.missions.forEach((m, i) => { if (m.ok && !prev[i]) { info.newStars.push(i); coins += 30; } prev[i] = prev[i] || m.ok; });
        d.missions[id] = prev;
        d.stars[id] = prev.filter(Boolean).length;
      }
      if (r.score > (d.best[id] || 0)) { d.best[id] = r.score; info.newBest = r.win; }
      coins += Math.floor(r.score / (r.win ? 200 : 400));
    } else if (r.mode === 'endless') {
      if (r.score > d.endlessBest) { d.endlessBest = r.score; info.newBest = true; }
      d.endlessWave = Math.max(d.endlessWave, r.wave);
      coins += Math.floor(r.score / 250);
    } else if (r.mode === 'daily') {
      const key = U.dateKey();
      const dd = d.daily;
      if (dd.date !== key) {
        dd.streak = dd.last && U.daysBetween(dd.last, key) === 1 ? dd.streak + 1 : 1;
        dd.date = key;
        dd.last = key;
        dd.best = 0;
        dd.plays = 0;
        coins += 100;
      }
      dd.plays++;
      if (r.score > dd.best) { dd.best = r.score; info.newBest = true; }
      coins += Math.floor(r.score / 200);
    } else if (r.mode === 'puzzle') {
      const P = r.puzzle;
      if (P.daily) {
        const key = U.dateKey();
        const dp = d.dpuzzle = d.dpuzzle || { date: '', stars: 0, used: 0 };
        if (dp.date !== key) { dp.date = key; dp.stars = 0; dp.used = 0; dp.got = [false, false, false]; }
        const got = dp.got || [false, false, false];
        if (r.win && !got[0]) coins += 100;
        P.stars.forEach((ok, i) => { if (ok && !got[i]) { info.newStars.push(i); coins += 30; } got[i] = got[i] || ok; });
        dp.got = got;
        dp.stars = got.filter(Boolean).length;
        if (r.win && (!dp.used || P.used < dp.used)) { dp.used = P.used; info.newBest = true; }
        info.got = got;
      } else {
        const Z = pz();
        const got = Z.got[P.id] || [false, false, false];
        if (r.win && !got[0]) coins += 60;
        P.stars.forEach((ok, i) => { if (ok && !got[i]) { info.newStars.push(i); coins += 30; } got[i] = got[i] || ok; });
        Z.got[P.id] = got;
        Z.stars[P.id] = got.filter(Boolean).length;
        if (r.win && (!Z.used[P.id] || P.used < Z.used[P.id])) { Z.used[P.id] = P.used; info.newBest = true; }
        info.got = got;
      }
      coins += Math.floor(r.score / 200);
    } else if (r.mode === 'eye') {
      const e = d.eye = d.eye || { best: 0, plays: 0, today: '', todayBest: 0 };
      const key = U.dateKey();
      if (e.today !== key) { e.today = key; e.todayBest = 0; }
      e.plays++;
      if (r.score > e.best) { e.best = r.score; info.newBest = true; }
      e.todayBest = Math.max(e.todayBest, r.score);
      coins += Math.floor(r.score / 20);
    }
    if (!r.fair && r.perks && r.perks.includes('kinun')) coins = Math.round(coins * 1.25);
    d.coins += coins;
    info.coins = coins;
    // 実績
    for (const a of D.ACHIEVEMENTS) {
      if (!d.ach[a.id] && a.test(d)) {
        d.ach[a.id] = U.dateKey();
        UI.toast(`実績解除！ <b>${U.esc(a.name)}</b>`);
        setTimeout(() => play('achieve'), 900);
      }
    }
    S.save();
    return info;
  }

  const chk = (ok, text, isNew) => `<li><span class="chk ${ok ? 'ok' : ''}">${ok ? '✓' : ''}</span>${U.esc(text)}${isNew ? ' <span class="tag">NEW</span>' : ''}</li>`;
  const eyeColor = (a) => (a <= 1 ? '#E8322B' : a <= 4 ? '#FF9F0A' : a <= 10 ? '#FFD21F' : '#C8CBD2');
  function puzzleStarTexts(P) { return ['クリア', `${P.best}振り以内でクリア`, P.perf ? `ピッタリ${P.perf}回以上でクリア` : 'ぜんぶピッタリでクリア']; }

  UI.showResult = function (r, battle) {
    const info = applyResult(r);
    UI.lastResult = r;
    UI.resBattle = battle || MB.battle;
    UI.resInfo = info;
    const head = $('.res-head');
    const st = r.stats;
    const c = r.challenge;
    let win = r.win;
    if (r.mode === 'story') {
      const s = D.stageById(r.stageId);
      $('#resTitle').textContent = r.win ? 'クリア！' : 'ざんねん…';
      $('#resSub').textContent = `${s.id} ${s.name}`;
    } else if (r.mode === 'daily') {
      $('#resTitle').textContent = r.win ? '測定完了！' : '測定終了';
      $('#resSub').textContent = c ? '今日の測定' : `今日の測定 ${U.dateLabel()}`;
    } else if (r.mode === 'puzzle') {
      $('#resTitle').textContent = r.win ? 'クリア！' : '失敗…';
      $('#resSub').textContent = r.puzzle.daily ? r.puzzle.name : `${r.puzzle.id} ${r.puzzle.name}`;
    } else if (r.mode === 'eye') {
      $('#resTitle').textContent = '測定終了';
      $('#resSub').textContent = '目測10本勝負';
      win = true;
    } else {
      $('#resTitle').textContent = `WAVE ${r.wave}`;
      $('#resSub').textContent = '無限道場';
    }
    if (c) {
      $('#resTitle').textContent = info.ch === 'win' ? '挑戦状に勝った！' : info.ch === 'draw' ? '引き分け！' : '挑戦状に負けた…';
      $('#resSub').textContent = `挑戦状（${c.n || 'だれか'} さんから）`;
      win = info.ch !== 'lose';
    }
    head.classList.toggle('lose', !win);
    $('#resScore').textContent = U.fmt(r.score);
    $('#resNew').classList.toggle('hidden', !info.newBest || !!c);
    // 星とミッション
    const vs = c ? `<li><div class="vs"><span>キミ <b class="${info.ch === 'win' ? 'win' : ''}">${U.fmt(r.score)}</b></span><span>VS</span><span>${U.esc(c.n || 'あいて')} <b class="${info.ch === 'lose' ? 'lose' : ''}">${U.fmt(c.sc)}</b></span></div></li>` : '';
    let stars = '', ms = '';
    if (r.mode === 'story' && !c) {
      const got = sd().missions[r.stageId] || [];
      stars = got.map((g, i) => `<i class="star ${g ? 'on' : ''}" style="animation-delay:${0.2 + i * 0.25}s"></i>`).join('');
      ms = r.missions.map((m, i) => chk(m.ok, m.text, info.newStars.includes(i))).join('');
    } else if (r.mode === 'story') {
      ms = r.missions.map((m) => chk(m.ok, m.text)).join('');
    } else if (r.mode === 'puzzle') {
      const P = r.puzzle;
      const got = info.got || P.stars;
      stars = got.map((g, i) => `<i class="star ${g ? 'on' : ''}" style="animation-delay:${0.2 + i * 0.25}s"></i>`).join('');
      const tx = puzzleStarTexts(P);
      ms = P.stars.map((ok, i) => chk(ok, tx[i] + (i === 1 ? `（${P.used}振り）` : ''), info.newStars.includes(i))).join('');
    } else if (r.mode === 'eye') {
      const res = r.eye.res;
      const cells = [];
      for (let i = 0; i < r.eye.n; i++) {
        const x = res[i];
        cells.push(x ? `<i style="background:${eyeColor(Math.abs(x.err))}" title="${x.fly ? '風船' : '床'} 正解${Math.round(x.d)}cm ずれ${U.signed(x.err, 1)}cm">${x.pts}</i>` : '<i style="background:#3D4A5C;color:#fff">−</i>');
      }
      ms = `<li style="display:block"><div class="eye-row">${cells.join('')}</div></li>`
        + `<li>${res.length < r.eye.n ? `時間切れ（${res.length}本）` : '10本 完走'}${r.avgErr != null ? `　平均ずれ ${r.avgErr.toFixed(1)}cm` : ''}</li>`;
    } else if (r.mode === 'daily') {
      const mk = Object.keys(r.mods)[0];
      ms = `<li>メジャー：${U.esc(D.TAPES[r.tapeId].name)}　変化：${U.esc(D.MODS[mk] ? D.MODS[mk].name : 'なし')}</li>`;
    } else {
      const bs = Object.entries(r.boons || {});
      ms = `<li>到達ウェーブ ${r.wave}（最高 ${sd().endlessWave}）</li>` + (bs.length ? `<li>強化：${bs.map(([k, n]) => U.esc(D.BOONS[k].name) + (n > 1 ? '×' + n : '')).join('・')}</li>` : '');
    }
    $('#resStars').innerHTML = stars;
    $('#resMissions').innerHTML = vs + ms;
    info.newStars.forEach((_, k) => setTimeout(() => play('star'), 500 + k * 250));
    // 判定
    let rows;
    if (r.mode === 'eye') {
      const ae = r.eye.res.map((x) => Math.abs(x.err));
      rows = [['±1cm', ae.filter((a) => a <= 1).length, '#E8322B'], ['±4cm', ae.filter((a) => a > 1 && a <= 4).length, '#FF9F0A'], ['±10cm', ae.filter((a) => a > 4 && a <= 10).length, '#F2B705'], ['それ以上', ae.filter((a) => a > 10).length, '#9AA3AE'], ['時間切れ', r.eye.n - ae.length, '#3D4A5C']];
    } else rows = [['ピッタリ', st.perfect, '#E8322B'], ['急所', st.just, '#FF9F0A'], ['先端', st.tip, '#F2B705'], ['腹打ち', st.body + st.blocked, '#9AA3AE'], ['空振り', st.miss + st.buckle, '#3D4A5C']];
    const mx = Math.max(1, ...rows.map((x) => x[1]));
    $('#resJudge').innerHTML = rows.map(([n, v, col]) => `<div class="jrow"><span>${n}</span><div><i style="width:${(v / mx) * 100}%;background:${col}"></i></div><b>${v}</b></div>`).join('')
      + (r.mode === 'eye' ? '' : `<div class="jrow"><span>最大コンボ</span><span></span><b>${st.maxCombo}</b></div>`)
      + (st.hook ? `<div class="jrow"><span>フック</span><span></span><b>${st.hook}</b></div>` : '')
      + (st.zone ? `<div class="jrow"><span>ゾーン</span><span></span><b>${st.zone}</b></div>` : '')
      + (st.revenge ? `<div class="jrow"><span>リベンジ</span><span></span><b>${st.revenge}</b></div>` : '')
      + (st.snap ? `<div class="jrow"><span>バチン</span><span></span><b>${st.snap}</b></div>` : '');
    // クセ診断（誤差のヒストグラム）
    const bins = new Array(11).fill(0);
    for (const e of r.errs || st.errs) bins[U.clamp(Math.round(e / 4) + 5, 0, 10)]++;
    const bm = Math.max(1, ...bins);
    $('#resHist').innerHTML = bins.map((n, i) => `<i class="${i === 5 ? 'mid' : ''}" style="height:${(n / bm) * 100}%" title="${(i - 5) * 4}cm: ${n}回"></i>`).join('');
    let bias;
    if (r.meanErr == null) bias = '振った回数が少なくて診断できない。';
    else if (r.meanErr < -2) bias = `短めに振るクセ（平均 ${U.signed(r.meanErr, 1)}cm）。次は あと${Math.round(-r.meanErr)}cm 長めを意識！`;
    else if (r.meanErr > 2) bias = `伸ばしすぎのクセ（平均 ${U.signed(r.meanErr, 1)}cm）。次は ${Math.round(r.meanErr)}cm 短めを意識！`;
    else bias = `クセなし（平均 ${U.signed(r.meanErr, 1)}cm）。ブレ幅 ±${r.sdErr.toFixed(1)}cm を縮めればランクアップ！`;
    $('#resBias').innerHTML = `<span class="hist-axis"><span>−20cm 短い</span><span>ピッタリ</span><span>長い +20cm</span></span>${U.esc(bias)}`;
    $('#resRank').textContent = r.rank.name;
    $('#resAvg').textContent = r.avgErr != null ? `平均誤差 ${r.avgErr.toFixed(1)}cm` : '';
    const parts = [`<span class="coin">+${U.fmt(info.coins)}</span>`];
    if (info.unlocked.length) parts.push(`解放：${info.unlocked.map(U.esc).join('・')}`);
    $('#resCoins').innerHTML = parts.join('　');
    if (info.unlocked.length) setTimeout(() => { play('unlock'); UI.toast(`<b>${info.unlocked.map(U.esc).join('・')}</b> が解放された！`); }, 1200);
    // ボタン
    let next = null;
    if (!c && r.win && r.mode === 'story') {
      const n = D.nextStage(r.stageId);
      if (n) next = () => UI.startBattle({ mode: 'story', stage: n, tapeId: sd().equip, skinId: sd().skin, seed: newSeed() });
    } else if (!c && r.win && r.mode === 'puzzle' && !r.puzzle.daily) {
      const i = D.PUZZLES.findIndex((p) => p.id === r.puzzle.id);
      const n = D.PUZZLES[i + 1];
      if (n) next = () => UI.startPuzzle(D.makePuzzle(n));
    }
    $('#btnNext').classList.toggle('hidden', !next);
    $('#btnNext').onclick = () => { play('ok'); modal('result', false); next(); };
    $('#btnChallenge').classList.toggle('hidden', !challengeOf(r));
    $('#shareBox').classList.add('hidden');
    modal('result', true);
    $('#scr-result .card').scrollTop = 0;
    startReplay(r);
    refreshCoins();
  };

  // ベストショットのリプレイ（結果画面で、スローでくり返す）
  let replayRaf = 0;
  function startReplay(r) {
    cancelAnimationFrame(replayRaf);
    const box = $('#resReplay');
    const base = UI.resBattle;
    if (!r.clip || !base) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const cv = $('#replayCv');
    const rg = MB.Draw.clipRange(r.clip);
    const to = Math.min(rg.to, 0.85);
    let tt = rg.from, last = performance.now(), hold = 0;
    const step = (now) => {
      if (!$('#scr-result').classList.contains('show') || UI.lastResult !== r) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (hold > 0) { hold -= dt; if (hold <= 0) tt = rg.from; }
      else { tt += dt * 0.3; if (tt >= to) { tt = to; hold = 1.2; } }
      try { MB.Draw.renderReplay(cv, r.clip, base, tt); }
      catch (e) { console.error(e); box.classList.add('hidden'); return; }
      replayRaf = requestAnimationFrame(step);
    };
    replayRaf = requestAnimationFrame(step);
  }

  // ---------- シェア ----------
  function resultHead(r) {
    if (r.mode === 'story') {
      const s = D.stageById(r.stageId);
      const stars = sd().stars[s.id] || 0;
      return `メジャーバトル ${s.id}「${s.name}」${r.win ? 'クリア' : '挑戦中'} ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
    }
    if (r.mode === 'daily') {
      const mk = Object.keys(r.mods)[0];
      return `メジャーバトル 今日の測定 ${U.dateLabel()}\nスコア ${U.fmt(r.score)}（${D.TAPES[r.tapeId].name}／${mk ? D.MODS[mk].name : ''}）`;
    }
    if (r.mode === 'puzzle') {
      const P = r.puzzle, n = P.stars.filter(Boolean).length;
      return `メジャーバトル ${P.daily ? `今日の1問 ${U.dateLabel()}` : `測定パズル ${P.id}「${P.name}」`} ${'★'.repeat(n)}${'☆'.repeat(3 - n)}\n${r.win ? `${P.used}振りでクリア（目標${P.best}振り）` : '失敗…'}`;
    }
    if (r.mode === 'eye') return `メジャーバトル 目測10本勝負 ${U.fmt(r.score)}点`;
    return `メジャーバトル 無限道場 WAVE ${r.wave}\nスコア ${U.fmt(r.score)}`;
  }
  function shareText(r) {
    const st = r.stats;
    const avg = r.avgErr != null ? `平均誤差${r.avgErr.toFixed(1)}cm` : '';
    const rows = [];
    let body;
    if (r.mode === 'eye') {
      rows.push(r.eye.res.map((x) => { const a = Math.abs(x.err); return a <= 1 ? '🎯' : a <= 4 ? '🟥' : a <= 10 ? '🟨' : '⬜'; }).join('') + '⬛'.repeat(Math.max(0, r.eye.n - r.eye.res.length)));
      body = `${avg ? avg.replace('誤差', 'ずれ') + ' ' : ''}目測ランク【${r.rank.name}】`;
    } else {
      const emo = { P: '🟥', J: '🟧', T: '🟨', B: '⬜', M: '⬛', x: '💥' };
      const tl = st.timeline.slice(-30);
      for (let i = 0; i < tl.length; i += 10) rows.push(tl.slice(i, i + 10).map((c) => emo[c] || '⬛').join(''));
      body = `ピッタリ${st.perfect} 急所${st.just} ${avg} 目測ランク【${r.rank.name}】`;
    }
    const lines = [resultHead(r), body, ...rows];
    const tags = r.mode === 'daily' ? '#メジャーバトル #今日の測定' : r.mode === 'puzzle' && r.puzzle.daily ? '#メジャーバトル #今日の1問' : '#メジャーバトル';
    const url = shareBase();
    return lines.join('\n') + '\n' + tags + (url ? '\n' + url : '');
  }
  function challengeText(r) {
    const c = challengeOf(r);
    if (!c) return '';
    const code = b64e(JSON.stringify(c));
    const url = shareBase();
    const lines = ['メジャーバトル 挑戦状！', challengeWhat(c), `${c.n ? c.n + ' の' : ''}スコア ${U.fmt(c.sc)} を超えられる？`];
    if (url) lines.push(url + '#c=' + code);
    else lines.push('挑戦状コード：' + code, '（メジャーバトルの「挑戦状」画面に貼りつけてね）');
    lines.push('#メジャーバトル');
    return lines.join('\n');
  }
  UI.challengeText = challengeText;
  function fillShare() {
    const r = UI.lastResult;
    const t = UI.shareMode === 'challenge' ? challengeText(r) : shareText(r);
    $('#shareText').textContent = t;
    $('#shareX').href = 'https://x.com/intent/post?text=' + encodeURIComponent(t);
    $('#shareLine').href = 'https://line.me/R/share?text=' + encodeURIComponent(t);
  }
  function openShare(mode) {
    UI.shareMode = mode;
    $('#shareNameRow').classList.toggle('hidden', mode !== 'challenge');
    $('#shareName').value = sd().name || '';
    $('#btnNativeShare').classList.toggle('hidden', !navigator.share);
    fillShare();
    $('#shareBox').classList.remove('hidden');
    $('#shareBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  async function copyShare() {
    const t = $('#shareText').textContent;
    try {
      await navigator.clipboard.writeText(t);
      UI.toast('コピーしました');
    } catch (e) {
      const range = document.createRange();
      range.selectNodeContents($('#shareText'));
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      UI.toast(ok ? 'コピーしました' : 'テキストを長押ししてコピーしてください');
    }
  }
  // シェア画像（ベストショット＋結果の札）
  function openImage() {
    const r = UI.lastResult;
    const clip = r.clip;
    const lines = [];
    let big = null, label = null, bigSize;
    if (clip) {
      const ci = clip.info;
      label = ci.kind === 'perfect' ? (ci.revenge ? 'リベンジ!!' : 'ピッタリ!!') : '急所ヒット!';
      big = `${Math.round(ci.Leff)}cm`;
      lines.push(`誤差 ${Math.abs(ci.err).toFixed(1)}cm で ${ci.name}${ci.boss ? ' を撃破' : ''}`);
    } else if (r.mode === 'eye') {
      big = `${r.score}点`;
      label = '目測 10本';
    } else {
      big = U.fmt(r.score);
      label = 'SCORE';
      bigSize = 84;
    }
    let cells = null;
    if (r.mode === 'eye') {
      cells = [];
      for (let i = 0; i < r.eye.n; i++) {
        const x = r.eye.res[i];
        cells.push(x ? { text: String(x.pts), color: eyeColor(Math.abs(x.err)) } : { text: '−', color: '#3D4A5C', ink: '#fff' });
      }
      if (r.avgErr != null) lines.push(`平均ずれ ${r.avgErr.toFixed(1)}cm`);
    } else {
      const head = resultHead(r).replace(/^メジャーバトル\s*/, '').split('\n');
      lines.push(...head.slice(0, 2));
      if (clip) lines.push(`スコア ${U.fmt(r.score)}`);
    }
    lines.push(`目測ランク【${r.rank.name}】`);
    try {
      const cv = MB.Draw.shareCard(clip, UI.resBattle, { big, bigSize, label, cells, lines: lines.slice(0, 4), url: shareBase().replace(/^https?:\/\//, '') });
      const url = cv.toDataURL('image/png');
      $('#shareImg').src = url;
      $('#btnImgSave').href = url;
      $('#btnImgSave').download = `majorbattle-${U.dateKey()}.png`;
      modal('img', true);
    } catch (e) {
      console.error(e);
      UI.toast('画像を作れませんでした');
    }
  }

  function checkAch() {
    for (const a of D.ACHIEVEMENTS) if (!sd().ach[a.id] && a.test(sd())) { sd().ach[a.id] = U.dateKey(); UI.toast(`実績解除！ <b>${U.esc(a.name)}</b>`); setTimeout(() => play('achieve'), 600); }
  }

  // ---------- イベント ----------
  UI.init = function () {
    document.addEventListener('click', (ev) => {
      const go = ev.target.closest('[data-go]');
      if (go) {
        if (go.disabled) return;
        play('ok');
        const to = go.dataset.go;
        if (to === 'endless') UI.prep = { mode: 'endless' };
        UI.show(to === 'endless' ? 'prep' : to);
        return;
      }
      if (ev.target.closest('[data-back]')) { UI.back(); return; }
      const w = ev.target.closest('[data-world]');
      if (w && !w.disabled) { play('ui'); UI.world = +w.dataset.world; UI.render.stages(); return; }
      const st = ev.target.closest('[data-stage]');
      if (st) {
        const i = D.STAGES.findIndex((s) => s.id === st.dataset.stage);
        if (!unlockedStage(i)) { play('back'); UI.toast(D.STAGES[i].req ? `${D.STAGES[i].req} をクリアすると遊べる` : '前のステージをクリアすると遊べる'); return; }
        play('ok');
        UI.prep = { mode: 'story', stageId: st.dataset.stage };
        UI.show('prep');
        return;
      }
      const pzb = ev.target.closest('[data-puzzle]');
      if (pzb) {
        const i = D.PUZZLES.findIndex((p) => p.id === pzb.dataset.puzzle);
        if (!puzzleOpen(i)) { play('back'); UI.toast('前の問題をクリアすると遊べる'); return; }
        play('ok');
        UI.startPuzzle(D.makePuzzle(D.PUZZLES[i]));
        return;
      }
      const bo = ev.target.closest('[data-boon]');
      if (bo) { play('ok'); UI.pickBoon(bo.dataset.boon); return; }
      const tab = ev.target.closest('[data-shoptab]');
      if (tab) { play('ui'); UI.shopTab = tab.dataset.shoptab; UI.render.shop(); return; }
      const bt = ev.target.closest('[data-booktab]');
      if (bt) { play('ui'); UI.bookTab = bt.dataset.booktab; UI.render.book(); return; }
      const buy = ev.target.closest('[data-buy]');
      if (buy) {
        const k = buy.dataset.buy, t = D.TAPES[k];
        if (sd().coins < t.cost) return;
        sd().coins -= t.cost; sd().tapes[k] = true; sd().equip = k; S.save();
        play('coin'); play('unlock'); UI.toast(`<b>${U.esc(t.name)}</b> を手に入れた！`);
        checkAch();
        S.save(); UI.render.shop(); refreshCoins(); return;
      }
      const ug = ev.target.closest('[data-upg]');
      if (ug) {
        const [k, st] = ug.dataset.upg.split(':');
        const d = sd();
        d.upg = d.upg || {};
        const u = d.upg[k] = d.upg[k] || { reach: 0, speed: 0, power: 0 };
        const lv = u[st] || 0;
        const c = D.upgCost(k, lv);
        if (lv >= D.UPG_MAX || d.coins < c) return;
        d.coins -= c; u[st] = lv + 1;
        play('upgrade'); UI.toast(`${U.esc(D.TAPES[k].name)}の${D.UPGRADES[st].name}が Lv${lv + 1} に！`, true);
        checkAch();
        S.save(); UI.render.shop(); refreshCoins(); return;
      }
      const pb = ev.target.closest('[data-perkbuy]');
      if (pb) {
        const k = pb.dataset.perkbuy, pk = D.PERKS[k], d = sd();
        if (d.perks[k] || d.coins < pk.cost) return;
        d.coins -= pk.cost; d.perks[k] = true;
        if ((d.perkEq || []).length < D.perkSlots(d)) d.perkEq = [...(d.perkEq || []), k];
        play('upgrade'); UI.toast(`刻印「<b>${U.esc(pk.name)}</b>」を手に入れた！`, true);
        checkAch();
        S.save(); UI.render.shop(); refreshCoins(); return;
      }
      const pe = ev.target.closest('[data-perkeq]');
      if (pe) {
        const k = pe.dataset.perkeq, d = sd();
        const eqs = d.perkEq || [];
        if (eqs.includes(k)) d.perkEq = eqs.filter((x) => x !== k);
        else if (eqs.length < D.perkSlots(d)) d.perkEq = [...eqs, k];
        else return;
        play('ok'); S.save(); UI.render.shop(); return;
      }
      const eq = ev.target.closest('[data-equip]');
      if (eq) { play('ok'); sd().equip = eq.dataset.equip; S.save(); UI.render.shop(); return; }
      const bs = ev.target.closest('[data-buyskin]');
      if (bs) {
        const k = bs.dataset.buyskin, s = D.SKINS[k];
        if (sd().coins < s.cost) return;
        sd().coins -= s.cost; sd().skins[k] = true; sd().skin = k; S.save();
        play('coin'); UI.toast(`着せ替え <b>${U.esc(s.name)}</b> を手に入れた！`);
        UI.render.shop(); refreshCoins(); UI.startDemo(); return;
      }
      const sk = ev.target.closest('[data-skin]');
      if (sk) { play('ok'); sd().skin = sk.dataset.skin; S.save(); UI.render.shop(); UI.startDemo(); return; }
      const ti = ev.target.closest('[data-title]');
      if (ti) {
        const a = D.ACHIEVEMENTS.find((x) => x.id === ti.dataset.title);
        play('ok');
        sd().title = sd().title === a.name ? '' : a.name;
        S.save(); UI.render.book(); refreshCoins(); return;
      }
    });
    $('#btnStart').onclick = () => {
      play('ok');
      const P = UI.prep;
      if (P.mode === 'story') UI.startBattle({ mode: 'story', stage: D.stageById(P.stageId), tapeId: sd().equip, skinId: sd().skin, seed: newSeed() });
      else UI.startBattle({ mode: 'endless', tapeId: sd().equip, skinId: sd().skin, world: 3 });
    };
    $('#btnDaily').onclick = () => {
      play('ok');
      const di = UI.dailyInfo();
      UI.startBattle({ mode: 'daily', tapeId: di.tapeId, skinId: sd().skin, mods: { [di.mod]: true }, seed: di.seed, world: 3 });
    };
    $('#btnRetry').onclick = () => { play('ok'); UI.retry(); };
    $('#btnToMenu').onclick = () => { play('back'); UI.toMenu(); };
    $('#btnShare').onclick = () => { play('ui'); openShare('result'); };
    $('#btnChallenge').onclick = () => { play('ui'); openShare('challenge'); };
    $('#btnImage').onclick = () => { play('ui'); openImage(); };
    $('#btnImgClose').onclick = () => { play('back'); modal('img', false); };
    // claude.ai のアーティファクトの中では、ふつうのダウンロードリンクが使えないので、ビューアの保存機能を使う
    let dl = null;
    try {
      if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then((d) => { dl = d; }).catch(() => {});
    } catch (e) { /* noop */ }
    $('#btnImgSave').onclick = (ev) => {
      if (!dl) return;
      ev.preventDefault();
      const url = $('#shareImg').src;
      const bin = atob(url.slice(url.indexOf(',') + 1));
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      dl.save({ filename: $('#btnImgSave').download || 'majorbattle.png', data: u8 })
        .then(() => UI.toast('保存しました'))
        .catch((e) => { if (!e || e.code !== 'declined') UI.toast('ここでは保存できません。画像を長押ししてください'); });
    };
    $('#btnCopy').onclick = copyShare;
    $('#btnNativeShare').onclick = () => {
      const t = $('#shareText').textContent;
      if (navigator.share) navigator.share({ text: t }).catch(() => {});
    };
    const setName = (v) => { sd().name = String(v || '').replace(/[\u0000-\u001f]/g, '').slice(0, 10); S.save(); };
    $('#shareName').oninput = (e) => { setName(e.target.value); fillShare(); };
    $('#chName').oninput = (e) => setName(e.target.value);
    $('#btnChOpen').onclick = () => {
      const c = UI.parseChallenge($('#chCode').value);
      if (!c) { play('back'); UI.toast('挑戦状が読めませんでした'); return; }
      play('ok');
      UI.offerChallenge(c);
    };
    $('#btnChinGo').onclick = () => {
      const c = UI.pendingCh;
      modal('chin', false);
      if (!c) return;
      play('ok');
      UI.startBattle(challengeCfg(c));
    };
    $('#btnChinNo').onclick = () => { play('back'); modal('chin', false); UI.pendingCh = null; };
    $('#btnDailyPuzzle').onclick = () => {
      play('ok');
      const di = UI.dailyPuzzleInfo();
      UI.startPuzzle(di.P, { seed: di.seed });
    };
    $('#btnEye').onclick = () => { play('ok'); UI.startEye(); };
    $('#btnPause').onclick = () => { play('ui'); UI.pause(true); };
    $('#btnResume').onclick = () => { play('ok'); UI.pause(false); };
    $('#btnRestart').onclick = () => { play('ok'); UI.retry(); };
    $('#btnQuit').onclick = () => { play('back'); UI.toMenu(); };
    // 設定
    const s = () => sd().settings;
    $('#setSe').oninput = (e) => { s().se = +e.target.value; applySettings(); S.save(); play('tip'); };
    $('#setBgm').oninput = (e) => { s().bgm = +e.target.value; applySettings(); S.save(); };
    $('#setSens').oninput = (e) => { s().sens = +e.target.value; S.save(); };
    $('#setSwing').onchange = (e) => { s().swingMode = e.target.value; S.save(); };
    $('#setFocus').onchange = (e) => { s().focus = e.target.checked; S.save(); };
    $('#setGuide').onchange = (e) => { s().guide = e.target.checked; S.save(); };
    $('#setLefty').onchange = (e) => { s().lefty = e.target.checked; applySettings(); S.save(); };
    $('#setVib').onchange = (e) => { s().vib = e.target.checked; S.save(); U.vibrate(20); };
    $('#setReduce').onchange = (e) => { s().reduce = e.target.checked; S.save(); };
    $('#btnReset').onclick = () => confirmBox('本当にデータを消しますか？', () => { S.reset(); applySettings(); UI.show('title'); UI.toast('データを消しました'); });
    applySettings();
    refreshCoins();
  };

  MB.UI = UI;
})(window.MB);
