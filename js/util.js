/* メジャーバトル — 共通ユーティリティ */
window.MB = window.MB || {};
(function (MB) {
  'use strict';
  const U = {};
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
  U.rnd = (a, b) => a + Math.random() * (b - a);
  U.pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
  U.easeInQuad = (t) => t * t;
  U.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  U.easeOutBack = (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  // 再現可能な乱数（デイリー用）
  U.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.hashStr = function (s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const pad = (n) => String(n).padStart(2, '0');
  U.dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  U.dateLabel = (d = new Date()) => `${d.getMonth() + 1}/${d.getDate()}`;
  U.daysBetween = (k1, k2) => {
    const p = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
    return Math.round((p(k2) - p(k1)) / 86400000);
  };
  U.fmt = (n) => Math.round(n).toLocaleString('ja-JP');
  U.signed = (n, digits = 0) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n).toFixed(digits);
  U.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.vibrate = function (ms) {
    try {
      if (MB.Save && MB.Save.data.settings.vib && navigator.vibrate) navigator.vibrate(ms);
    } catch (e) { /* 対応していない端末 */ }
  };
  MB.U = U;
})(window.MB);
