/*
 * メジャーバトル — サウンド再生
 * 音はすべて「かなでる」（cadmium2525/mp4mp3 の daw/）で作曲・音響デザインし、
 * tools/build-audio.mjs で assets/audio/ に書き出したもの。ここでは WebAudio で鳴らすだけ。
 */
(function (MB) {
  'use strict';
  const A = { ctx: null, track: null, wantTrack: null, focus: false, ready: false };
  const M = MB.AUDIO_MANIFEST || { base: '', sfx: {}, bgm: {} };
  const buffers = {};      // name → [AudioBuffer]
  const bgmBuffers = {};   // name → Promise<AudioBuffer>
  const active = {};       // name → 再生中の数
  const lastAt = {};
  const LIMIT = { tick: 1, tick10: 1, swing: 2, swingHeavy: 2, land: 2, windup: 2, die: 3, tip: 3, body: 3 };
  const MIN_GAP = { tick: 0.022, windup: 0.08, coin: 0.05, ui: 0.03 };
  let master, sfxBus, bgmBus, bgmFilter, bgm = null;

  function decode(ab) {
    return new Promise((res, rej) => {
      const p = A.ctx.decodeAudioData(ab, res, rej);
      if (p && p.then) p.then(res, rej);
    });
  }
  async function fetchBuffer(file) {
    const r = await fetch(M.base + file);
    if (!r.ok) throw new Error(file);
    return decode(await r.arrayBuffer());
  }
  // MP3 の頭の無音（エンコーダー遅延）を削って、鳴るまでの遅れをなくす
  function trimHead(buf) {
    const d = buf.getChannelData(0);
    const max = Math.min(d.length, Math.round(buf.sampleRate * 0.08));
    let s = 0;
    while (s < max && Math.abs(d[s]) < 0.002) s++;
    if (s < 16) return buf;
    const out = A.ctx.createBuffer(buf.numberOfChannels, buf.length - s, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(s), c);
    return out;
  }

  async function loadSfx() {
    const jobs = [];
    for (const [name, def] of Object.entries(M.sfx)) {
      def.files.forEach((f, i) => {
        jobs.push(fetchBuffer(f).then((b) => { (buffers[name] = buffers[name] || [])[i] = trimHead(b); }).catch(() => {}));
      });
    }
    await Promise.all(jobs);
    A.ready = true;
  }
  function loadBgm(name) {
    if (!bgmBuffers[name]) bgmBuffers[name] = fetchBuffer(M.bgm[name].file).catch(() => null);
    return bgmBuffers[name];
  }

  A.unlock = function () {
    try {
      if (!A.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        A.ctx = new AC();
        master = A.ctx.createGain();
        master.connect(A.ctx.destination);
        sfxBus = A.ctx.createGain();
        sfxBus.connect(master);
        bgmFilter = A.ctx.createBiquadFilter();
        bgmFilter.type = 'lowpass';
        bgmFilter.frequency.value = 18000;
        bgmFilter.connect(master);
        bgmBus = A.ctx.createGain();
        bgmBus.connect(bgmFilter);
        A.applyVolumes();
        loadSfx();
        if (A.wantTrack) { const t = A.wantTrack; A.wantTrack = null; A.playBgm(t); }
      }
      if (A.ctx.state === 'suspended') A.ctx.resume();
    } catch (e) { /* 音が出ない環境でもゲームは動く */ }
  };

  A.applyVolumes = function () {
    if (!A.ctx) return;
    const s = MB.Save.data.settings;
    sfxBus.gain.value = s.se;
    bgmBus.gain.value = s.bgm * 0.6;
  };

  /** 効果音。o.rate（再生速度＝音の高さ）、o.vol（音量の倍率） */
  A.play = function (name, o) {
    if (!A.ctx || A.ctx.state !== 'running') return;
    const list = buffers[name];
    const def = M.sfx[name];
    if (!list || !list.length || !def) return;
    const now = A.ctx.currentTime;
    if (MIN_GAP[name] && lastAt[name] && now - lastAt[name] < MIN_GAP[name]) return;
    if ((active[name] || 0) >= (LIMIT[name] || 6)) return;
    lastAt[name] = now;
    const buf = list[Math.floor(Math.random() * list.length)];
    if (!buf) return;
    try {
      const src = A.ctx.createBufferSource();
      src.buffer = buf;
      const rate = (o && o.rate) || 1;
      src.playbackRate.value = rate;
      const g = A.ctx.createGain();
      g.gain.value = def.gain * ((o && o.vol) ?? 1);
      src.connect(g).connect(sfxBus);
      active[name] = (active[name] || 0) + 1;
      src.onended = () => { active[name]--; };
      src.start();
    } catch (e) { /* noop */ }
  };

  A.playBgm = async function (name) {
    if (!M.bgm[name]) return;
    if (!A.ctx) { A.wantTrack = name; return; }
    if (A.track === name) return;
    A.track = name;
    fadeOutBgm();
    const buf = await loadBgm(name);
    if (!buf || A.track !== name) return;
    const def = M.bgm[name];
    const src = A.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = def.loopStart;
    src.loopEnd = Math.min(def.loopEnd, buf.duration);
    const g = A.ctx.createGain();
    const t = A.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.6);
    src.connect(g).connect(bgmBus);
    src.start(t, def.loopStart);
    bgm = { src, g };
  };
  function fadeOutBgm() {
    if (!bgm) return;
    const { src, g } = bgm;
    const t = A.ctx.currentTime;
    try {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      src.stop(t + 0.55);
    } catch (e) { /* noop */ }
    bgm = null;
  }
  A.stopBgm = function () {
    A.track = null;
    A.wantTrack = null;
    if (A.ctx) fadeOutBgm();
  };
  /** 集中スロー中は BGM をこもらせる */
  A.setFocus = function (on) {
    if (!A.ctx || A.focus === on) return;
    A.focus = on;
    bgmFilter.frequency.setTargetAtTime(on ? 600 : 18000, A.ctx.currentTime, 0.06);
  };
  MB.Audio = A;
})(window.MB);
