#!/usr/bin/env node
/*
 * メジャーバトル：BGM・効果音を「かなでる」(https://github.com/cadmium2525/mp4mp3 の daw/) のエンジンで書き出す。
 *
 *   node tools/build-audio.mjs [--kanaderu ../mp4mp3/daw] [--only tick,perfect,w1]
 *
 *   audio/sfx.json   … 効果音（かなでるの効果音 JSON。mix で複数を重ねられる）
 *   audio/bgm/*.json … BGM（かなでるの曲 JSON。compose.mjs --loop で作ったもの）
 *   → assets/audio/sfx/*.mp3, assets/audio/bgm/*.mp3, js/audio-manifest.js
 *
 * BGM は「最後の余韻を頭に重ねる」＋「前後に 0.5 秒の同じ音を足す」ことで、
 * MP3 のエンコーダー遅延があっても切れ目なくループする（loopStart/loopEnd をマニフェストに書く）。
 * mp3 への変換には ffmpeg（libmp3lame）を使う。
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve, dirname, basename } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const kanaderu = resolve(flag('--kanaderu', process.env.KANADERU || join(root, '..', 'mp4mp3', 'daw')));
const only = flag('--only', null)?.split(',').map((s) => s.trim());
const want = (name) => !only || only.includes(name);

if (!existsSync(join(kanaderu, 'js/engine/sfx.js'))) {
  console.error(`かなでるのエンジンが見つかりません: ${kanaderu}\n  git clone https://github.com/cadmium2525/mp4mp3 して --kanaderu <mp4mp3>/daw を指定してください。`);
  process.exit(1);
}
const imp = (p) => import(pathToFileURL(join(kanaderu, p)).href);
const { renderAnySfx } = await imp('js/engine/sfx.js');
const { renderSong } = await imp('js/engine/mix.js');
const { encodeWav } = await imp('js/engine/wav.js');
const { validateSong } = await imp('js/engine/validate.js');
const { songBeats, secPerBeat } = await imp('js/engine/song.js');

const SR = 48000;
const outDir = join(root, 'assets/audio');
mkdirSync(join(outDir, 'sfx'), { recursive: true });
mkdirSync(join(outDir, 'bgm'), { recursive: true });

function toMp3(L, R, path, kbps) {
  const tmp = path + '.tmp.wav';
  writeFileSync(tmp, encodeWav(L, R, SR, 16));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, path], { stdio: 'inherit' });
  unlinkSync(tmp);
  if (r.status !== 0) throw new Error(`ffmpeg で変換できません: ${path}`);
}
const peakOf = (L, R) => { let p = 0; for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i])); return p; };
const scale = (L, R, g) => { for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; } };

/** 効果音 1 つ（mix なら重ねる）を描画。volume はファイルに焼き込まず、ゲーム側の音量にする */
function renderSpec(spec, seedOff) {
  const strip = ({ volume, variants, at, gain, mix, ...rest }) => rest;
  const one = (s) => renderAnySfx({ ...strip(s), seed: (s.seed ?? 1) + seedOff }, SR);
  if (!spec.mix) return one(spec);
  const parts = spec.mix.map((p) => ({ p, buf: one(p) }));
  const n = Math.max(...parts.map(({ p, buf }) => Math.round((p.at || 0) * SR) + buf[0].length));
  const L = new Float32Array(n), R = new Float32Array(n);
  for (const { p, buf } of parts) {
    const off = Math.round((p.at || 0) * SR), g = Math.pow(10, (p.gain || 0) / 20);
    for (let i = 0; i < buf[0].length; i++) { L[off + i] += buf[0][i] * g; R[off + i] += buf[1][i] * g; }
  }
  const pk = peakOf(L, R);
  if (pk > 0) scale(L, R, Math.pow(10, -1 / 20) / pk);
  return [L, R];
}
/** 前後の無音を削る（鳴るまでの遅れをなくし、ファイルを小さく） */
function trim(L, R) {
  const th = 0.0008;
  let s = 0, e = L.length - 1;
  while (s < e && Math.abs(L[s]) < th && Math.abs(R[s]) < th) s++;
  while (e > s && Math.abs(L[e]) < th * 0.5 && Math.abs(R[e]) < th * 0.5) e--;
  return [L.slice(s, e + 1), R.slice(s, e + 1)];
}

const manifest = { base: 'assets/audio/', sfx: {}, bgm: {} };
const prevPath = join(root, 'js/audio-manifest.js');
if (only && existsSync(prevPath)) {
  const m = /MB\.AUDIO_MANIFEST = (\{[\s\S]*\});/.exec(readFileSync(prevPath, 'utf8'));
  if (m) Object.assign(manifest, JSON.parse(m[1]));
}

// ---- 効果音 ----
const sfxDefs = JSON.parse(readFileSync(join(root, 'audio/sfx.json'), 'utf8'));
for (const [name, spec] of Object.entries(sfxDefs)) {
  if (name.startsWith('_') || !want(name)) continue;
  const n = spec.variants || 1;
  const files = [];
  let dur = 0;
  for (let v = 0; v < n; v++) {
    const [L, R] = trim(...renderSpec(spec, v * 11));
    const file = `sfx/${name}${n > 1 ? `_${v}` : ''}.mp3`;
    toMp3(L, R, join(outDir, file), 128);
    files.push(file);
    dur = Math.max(dur, L.length / SR);
  }
  manifest.sfx[name] = { files, gain: +Math.pow(10, (spec.volume ?? 0) / 20).toFixed(4), dur: +dur.toFixed(3) };
  console.log(`効果音 ${name.padEnd(12)} ${dur.toFixed(2)}s ×${n}`);
}

// ---- BGM ----
const bgmDir = join(root, 'audio/bgm');
for (const f of readdirSync(bgmDir).filter((f) => f.endsWith('.json')).sort()) {
  const name = basename(f, '.json');
  if (!want(name)) continue;
  const song = JSON.parse(readFileSync(join(bgmDir, f), 'utf8'));
  const chk = validateSong(song);
  if (chk.errors.length) { console.error(`✗ ${f}: ${chk.errors.join(' / ')}`); process.exit(1); }
  const loopSec = songBeats(song) * secPerBeat(song);
  const loopN = Math.round(loopSec * SR);
  const { L: L0, R: R0 } = renderSong({ ...song, tail: 4 });
  // 余韻（ループの外にはみ出した分）を頭に重ねる
  const L = L0.slice(0, loopN), R = R0.slice(0, loopN);
  for (let i = loopN; i < L0.length; i++) { const j = (i - loopN) % loopN; L[j] += L0[i]; R[j] += R0[i]; }
  const pk = peakOf(L, R);
  if (pk > 0.8) scale(L, R, 0.8 / pk); // MP3 にすると山が少し高くなるので余裕をもたせる
  // 前後に 0.5 秒ずつ同じ音を足して、どこで切ってもつながるようにする
  const G = Math.round(0.5 * SR), n = loopN + 2 * G;
  const OL = new Float32Array(n), OR = new Float32Array(n);
  for (let i = 0; i < n; i++) { const j = (((i - G) % loopN) + loopN) % loopN; OL[i] = L[j]; OR[i] = R[j]; }
  const file = `bgm/${name}.mp3`;
  toMp3(OL, OR, join(outDir, file), 112);
  manifest.bgm[name] = { file, loopStart: 0.5, loopEnd: +(0.5 + loopSec).toFixed(5), bpm: song.bpm, name: song.name || name };
  console.log(`BGM    ${name.padEnd(12)} ${loopSec.toFixed(2)}s ループ（${song.bpm} BPM）`);
}

writeFileSync(prevPath, `/* tools/build-audio.mjs が「かなでる」で書き出した音のリスト（手で編集しない） */\nwindow.MB = window.MB || {};\nMB.AUDIO_MANIFEST = ${JSON.stringify(manifest, null, 1)};\n`);
console.log(`書き出し: js/audio-manifest.js（効果音 ${Object.keys(manifest.sfx).length}・BGM ${Object.keys(manifest.bgm).length}）`);
