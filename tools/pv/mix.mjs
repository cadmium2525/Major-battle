// メジャーバトル PV の音：かなでるの BGM に、撮影中に鳴ったゲームの効果音を重ねる
//
//   node tools/pv/mix.mjs <events.json> <bgm.wav> <out.wav> [--bgm 0.6] [--sfx 1]
//
// 効果音は assets/audio/sfx の mp3（ゲームと同じもの）を、ゲームと同じ音量・再生速度・連打制限で鳴らす。
// mp3 の読み込みと wav の書き出しには ffmpeg を使う。
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? Number(args[i + 1]) : d; };
const [EVENTS, BGM, OUT] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!OUT) { console.error('使い方: node tools/pv/mix.mjs <events.json> <bgm.wav> <out.wav>'); process.exit(1); }
const SR = 48000;
const BGM_GAIN = opt('bgm', 0.6), SFX_GAIN = opt('sfx', 1);

// ゲームの audio.js と同じ決まり
const MIN_GAP = { tick: 0.022, windup: 0.08, coin: 0.05, ui: 0.03 };
const LIMIT = { tick: 1, tick10: 1, swing: 2, swingHeavy: 2, land: 2, windup: 2, die: 3, tip: 3, body: 3 };
const SE = 0.8; // 設定の効果音の音量（初期値）

const sandbox = {};
sandbox.window = sandbox;
vm.runInNewContext(readFileSync(join(ROOT, 'js/audio-manifest.js'), 'utf8'), sandbox);
const M = sandbox.MB.AUDIO_MANIFEST;

// 音を 48kHz ステレオの Float32 で読む
function decode(file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg で読めない: ${file}\n${r.stderr}`);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, b.length / 4);
}

const ev = JSON.parse(readFileSync(EVENTS, 'utf8'));
const fps = ev.fps || 30;
const bgm = decode(BGM);
const n = bgm.length / 2;
const mixS = new Float32Array(n * 2);
// 1 コマ分のずれを直す（コマ f の絵は、f/30 秒から 1 コマ進めたゲームの姿）
const shift = -1 / fps;
const until = ev.mute != null ? ev.mute : Infinity; // エンドカードからはゲームの音を止める

const cache = {};
const lastAt = {}, playing = {};
let rnd = 12345;
const rand = () => ((rnd = (rnd * 1103515245 + 12345) >>> 0) / 4294967296);
let used = 0, skipped = 0;
// extra：撮影とは別に足す音（カードの出る瞬間など。ずれ直しと消音の対象外）
const all = [...ev.events.map((e) => ({ ...e, t: e.t + shift })), ...(ev.extra || []).map((e) => ({ ...e, extra: true }))];
for (const e of all.sort((a, b) => a.t - b.t)) {
  const t = e.t;
  const def = M.sfx[e.n];
  if (!def || t < 0 || (t >= until && !e.extra)) { skipped++; continue; }
  if (MIN_GAP[e.n] && lastAt[e.n] != null && t - lastAt[e.n] < MIN_GAP[e.n]) { skipped++; continue; }
  playing[e.n] = (playing[e.n] || []).filter((end) => end > t);
  if (playing[e.n].length >= (LIMIT[e.n] || 6)) { skipped++; continue; }
  lastAt[e.n] = t;
  const file = def.files[Math.floor(rand() * def.files.length)];
  const buf = cache[file] || (cache[file] = decode(join(ROOT, M.base, file)));
  const rate = e.rate || 1;
  const len = Math.floor(buf.length / 2 / rate);
  playing[e.n].push(t + len / SR);
  const g = def.gain * (e.vol != null ? e.vol : 1) * SE * SFX_GAIN;
  const at = Math.round(t * SR);
  for (let i = 0; i < len && at + i < n; i++) {
    // 再生速度を変えるときは直線でつなぐ
    const p = i * rate, k = Math.floor(p), f = p - k;
    const k2 = Math.min(k + 1, buf.length / 2 - 1);
    mixS[(at + i) * 2] += g * (buf[k * 2] * (1 - f) + buf[k2 * 2] * f);
    mixS[(at + i) * 2 + 1] += g * (buf[k * 2 + 1] * (1 - f) + buf[k2 * 2 + 1] * f);
  }
  used++;
}

// 足して、はみ出しそうなところだけやわらかく抑える
const out = Buffer.alloc(n * 2 * 2);
let peak = 0;
for (let i = 0; i < n * 2; i++) {
  let v = bgm[i] * BGM_GAIN + mixS[i];
  const a = Math.abs(v);
  if (a > 0.85) v = Math.sign(v) * (0.85 + 0.15 * Math.tanh((a - 0.85) / 0.15));
  peak = Math.max(peak, Math.abs(v));
  out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), i * 2);
}
const hdr = Buffer.alloc(44);
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + out.length, 4); hdr.write('WAVE', 8);
hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22);
hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34);
hdr.write('data', 36); hdr.writeUInt32LE(out.length, 40);
writeFileSync(OUT, Buffer.concat([hdr, out]));
// 効果音だけの音も、確認用に書き出す
if (args.includes('--stems')) {
  const s = Buffer.alloc(n * 4);
  for (let i = 0; i < n * 2; i++) s.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(mixS[i] * 32767))), i * 2);
  writeFileSync(OUT.replace(/\.wav$/, '.sfx.wav'), Buffer.concat([hdr, s]));
}
console.log(`効果音 ${used} 個（間引き ${skipped}）／ ${(n / SR).toFixed(2)} 秒 ／ ピーク ${(20 * Math.log10(peak)).toFixed(1)} dBFS → ${OUT}`);
