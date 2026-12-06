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
  const unlockedStage = (i) => i === 0 || !!sd().cleared[D.STAGES[i - 1].id];

  UI.render.stages = function () {
    const tabs = $('#worldTabs');
    tabs.innerHTML = D.WORLDS.map((w, i) => {
      const first = D.STAGES.findIndex((s) => s.world === i);
      return `<button class="tab ${i === UI.world ? 'on' : ''}" data-world="${i}" ${unlockedStage(first) ? '' : 'disabled'}>${U.esc(w.name)}</button>`;
    }).join('');
    $('#worldSub').textContent = D.WORLDS[UI.world].sub + `　★ ${S.totalStars()} / ${D.STAGES.length * 3}`;
    $('#stageList').innerHTML = D.STAGES.map((s, i) => {
      if (s.world !== UI.world) return '';
      const open = unlockedStage(i);
      const best = sd().best[s.id];
      return `<button class="stage ${s.boss ? 'boss' : ''} ${open ? '' : 'locked'}" data-stage="${s.id}" ${open ? '' : 'aria-disabled="true"'}>
        <span class="no">${s.id}</span>
        <span class="nm">${U.esc(s.name)}<small>${open ? (best ? 'ベスト ' + U.fmt(best) : 'はじめて') : '前のステージをクリアで解放'}</small></span>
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
      enemyChips(Object.keys(D.ENEMIES).filter((k) => k !== 'mini'));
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
      const ids = Object.keys(D.ENEMIES);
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
    $('#coach').classList.add('hidden');
    UI.hudCache = {};
    // 曲：ステージ → ボス（ゼロテン大王は専用曲）。ゾーン中はゾーンの曲
    let base = cfg.mode === 'story' ? D.WORLDS[cfg.stage.world].bgm : 'dojo';
    MB.Audio.playBgm(base);
    b.on('coach', (c) => {
      $('#coachText').textContent = c.text;
      const el = $('#coach');
      el.classList.remove('hidden');
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });
    b.on('boss', (id) => { base = id === 'zeroking' ? 'boss2' : 'boss'; if (!(b.zone > 0)) MB.Audio.playBgm(base); });
    b.on('zone', (on) => { if (MB.battle === b) MB.Audio.playBgm(on ? 'zone' : base); });
    b.on('end', (r) => { if (MB.battle === b) UI.showResult(r); });
    sd().total.plays++;
  };
  UI.startDemo = function () {
    MB.battle = new MB.Battle({ mode: 'demo', bot: true, tapeId: 'std', skinId: sd().skin, world: 0 });
    $('#hud').classList.add('hidden');
  };
  UI.retry = function () {
    modal('result', false);
    modal('pause', false);
    UI.startBattle({ ...UI.cfg });
  };
  UI.toMenu = function () {
    modal('result', false);
    modal('pause', false);
    UI.startDemo();
    const c = UI.cfg;
    if (c && c.mode === 'story') { UI.stack = ['title', 'stages']; UI.show('stages', false); }
    else if (c && c.mode === 'daily') { UI.stack = ['title', 'daily']; UI.show('daily', false); }
    else if (c && c.mode === 'endless') { UI.stack = ['title', 'prep']; UI.show('prep', false); }
    else UI.show('title');
    MB.Audio.playBgm('title');
  };
  UI.pause = function (on) {
    const b = MB.battle;
    if (!b || b.mode === 'demo' || b.ended) return;
    b.paused = on;
    b.guard(false);
    $('#pauseTip').textContent = 'ヒント：' + U.pick(D.TIPS);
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
    const wt = b.waves ? `WAVE ${Math.min(b.waveIdx + 1, b.waves.length)}/${b.waves.length}` : `WAVE ${b.waveIdx + 1}`;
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
    t.bestCombo = Math.max(t.bestCombo, st.maxCombo);
    if (st.perfectLong) t.perfectLong = true;
    if (st.perfectShort) t.perfectShort = true;
    let coins = 0;
    const info = { newStars: [], newBest: false, unlocked: [] };
    if (r.mode === 'story') {
      const id = r.stageId;
      const s = D.stageById(id);
      if (r.win) {
        if (!d.cleared[id]) {
          d.cleared[id] = true;
          coins += s.reward;
          D.TAPE_ORDER.forEach((k) => { if (D.TAPES[k].req === id && !d.tapes[k]) info.unlocked.push(D.TAPES[k].name); });
          if (id === '1-5') info.unlocked.push('無限道場');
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
    }
    if (r.perks && r.perks.includes('kinun')) coins = Math.round(coins * 1.25);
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

  UI.showResult = function (r) {
    const info = applyResult(r);
    UI.lastResult = r;
    const head = $('.res-head');
    head.classList.toggle('lose', !r.win);
    const st = r.stats;
    if (r.mode === 'story') {
      const s = D.stageById(r.stageId);
      $('#resTitle').textContent = r.win ? 'クリア！' : 'ざんねん…';
      $('#resSub').textContent = `${s.id} ${s.name}`;
    } else if (r.mode === 'daily') {
      $('#resTitle').textContent = r.win ? '測定完了！' : '測定終了';
      $('#resSub').textContent = `今日の測定 ${U.dateLabel()}`;
    } else {
      $('#resTitle').textContent = `WAVE ${r.wave}`;
      $('#resSub').textContent = '無限道場';
    }
    $('#resScore').textContent = U.fmt(r.score);
    $('#resNew').classList.toggle('hidden', !info.newBest);
    // 星とミッション
    if (r.mode === 'story') {
      const got = sd().missions[r.stageId] || [];
      $('#resStars').innerHTML = got.map((g, i) => `<i class="star ${g ? 'on' : ''}" style="animation-delay:${0.2 + i * 0.25}s"></i>`).join('');
      $('#resMissions').innerHTML = r.missions.map((m, i) => `<li><span class="chk ${m.ok ? 'ok' : ''}">${m.ok ? '✓' : ''}</span>${U.esc(m.text)}${info.newStars.includes(i) ? ' <span class="tag">NEW</span>' : ''}</li>`).join('');
      info.newStars.forEach((_, k) => setTimeout(() => play('star'), 500 + k * 250));
    } else {
      $('#resStars').innerHTML = '';
      $('#resMissions').innerHTML = r.mode === 'daily' ? `<li>メジャー：${U.esc(D.TAPES[r.tapeId].name)}　変化：${U.esc(D.MODS[Object.keys(r.mods)[0]] ? D.MODS[Object.keys(r.mods)[0]].name : 'なし')}</li>` : `<li>到達ウェーブ ${r.wave}（最高 ${sd().endlessWave}）</li>`;
    }
    // 判定
    const rows = [['ピッタリ', st.perfect, '#E8322B'], ['急所', st.just, '#FF9F0A'], ['先端', st.tip, '#F2B705'], ['腹打ち', st.body + st.blocked, '#9AA3AE'], ['空振り', st.miss + st.buckle, '#3D4A5C']];
    const mx = Math.max(1, ...rows.map((x) => x[1]));
    $('#resJudge').innerHTML = rows.map(([n, v, c]) => `<div class="jrow"><span>${n}</span><div><i style="width:${(v / mx) * 100}%;background:${c}"></i></div><b>${v}</b></div>`).join('') + `<div class="jrow"><span>最大コンボ</span><span></span><b>${st.maxCombo}</b></div>`
      + (st.hook ? `<div class="jrow"><span>フック</span><span></span><b>${st.hook}</b></div>` : '')
      + (st.zone ? `<div class="jrow"><span>ゾーン</span><span></span><b>${st.zone}</b></div>` : '');
    // クセ診断（誤差のヒストグラム）
    const bins = new Array(11).fill(0);
    for (const e of st.errs) bins[U.clamp(Math.round(e / 4) + 5, 0, 10)]++;
    const bm = Math.max(1, ...bins);
    $('#resHist').innerHTML = bins.map((n, i) => `<i class="${i === 5 ? 'mid' : ''}" style="height:${(n / bm) * 100}%" title="${(i - 5) * 4}cm: ${n}回"></i>`).join('');
    $('#resHist').insertAdjacentHTML('afterend', '');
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
    const next = r.mode === 'story' && r.win ? D.STAGES[D.STAGES.findIndex((s) => s.id === r.stageId) + 1] : null;
    $('#btnNext').classList.toggle('hidden', !next);
    $('#btnNext').onclick = () => { play('ok'); modal('result', false); UI.startBattle({ mode: 'story', stage: next, tapeId: sd().equip, skinId: sd().skin }); };
    $('#shareBox').classList.add('hidden');
    modal('result', true);
    $('#scr-result .card').scrollTop = 0;
    refreshCoins();
  };

  // ---------- シェア ----------
  function shareText(r) {
    const emo = { P: '🟥', J: '🟧', T: '🟨', B: '⬜', M: '⬛', x: '💥' };
    const tl = r.stats.timeline.slice(-30);
    const rows = [];
    for (let i = 0; i < tl.length; i += 10) rows.push(tl.slice(i, i + 10).map((c) => emo[c] || '⬛').join(''));
    const st = r.stats;
    const avg = r.avgErr != null ? `平均誤差${r.avgErr.toFixed(1)}cm` : '';
    let head;
    if (r.mode === 'story') {
      const s = D.stageById(r.stageId);
      const stars = sd().stars[s.id] || 0;
      head = `メジャーバトル ${s.id}「${s.name}」${r.win ? 'クリア' : '挑戦中'} ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
    } else if (r.mode === 'daily') {
      const mk = Object.keys(r.mods)[0];
      head = `メジャーバトル 今日の測定 ${U.dateLabel()}\nスコア ${U.fmt(r.score)}（${D.TAPES[r.tapeId].name}／${mk ? D.MODS[mk].name : ''}）`;
    } else head = `メジャーバトル 無限道場 WAVE ${r.wave}\nスコア ${U.fmt(r.score)}`;
    const lines = [head, `ピッタリ${st.perfect} 急所${st.just} ${avg} 目測ランク【${r.rank.name}】`, ...rows];
    const tags = r.mode === 'daily' ? '#メジャーバトル #今日の測定' : '#メジャーバトル';
    let url = '';
    if (/^https?:$/.test(location.protocol) && !/claude|localhost|127\.0\.0\.1/.test(location.hostname)) url = location.origin + location.pathname;
    return lines.join('\n') + '\n' + tags + (url ? '\n' + url : '');
  }
  function openShare() {
    const t = shareText(UI.lastResult);
    $('#shareText').textContent = t;
    $('#shareX').href = 'https://x.com/intent/post?text=' + encodeURIComponent(t);
    $('#shareLine').href = 'https://line.me/R/share?text=' + encodeURIComponent(t);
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
        if (!unlockedStage(i)) { play('back'); UI.toast('前のステージをクリアすると遊べる'); return; }
        play('ok');
        UI.prep = { mode: 'story', stageId: st.dataset.stage };
        UI.show('prep');
        return;
      }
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
      if (P.mode === 'story') UI.startBattle({ mode: 'story', stage: D.stageById(P.stageId), tapeId: sd().equip, skinId: sd().skin });
      else UI.startBattle({ mode: 'endless', tapeId: sd().equip, skinId: sd().skin, world: 3 });
    };
    $('#btnDaily').onclick = () => {
      play('ok');
      const di = UI.dailyInfo();
      UI.startBattle({ mode: 'daily', tapeId: di.tapeId, skinId: sd().skin, mods: { [di.mod]: true }, seed: di.seed, world: 3 });
    };
    $('#btnRetry').onclick = () => { play('ok'); UI.retry(); };
    $('#btnToMenu').onclick = () => { play('back'); UI.toMenu(); };
    $('#btnShare').onclick = () => { play('ui'); openShare(); };
    $('#btnCopy').onclick = copyShare;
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
