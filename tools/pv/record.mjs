// メジャーバトル PV の撮影（1 コマずつ時間を進めて JPEG に書き出す）
//
//   node tools/pv/record.mjs [出力フォルダ] [--from 秒] [--to 秒] [--scale 2]
//
// リポジトリのルートで python の簡易サーバーを立て、tools/pv/pv.html を Playwright で開く。
// 時計は Playwright の clock で止めておき、1/30 秒ずつ進めてはスクリーンショットを撮る。
// 鳴った効果音は events.json に「PV の何秒目か」で書き出す（mix.mjs が BGM と重ねる）。
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? Number(args[i + 1]) : d; };
const OUT = resolve(args[0] && !args[0].startsWith('--') ? args[0] : 'pv-frames');
const FPS = 30;
const BAR = 240 / 140; // BGM（140 BPM）の 1 小節
const TOTAL = 19 * BAR + 2.5; // pv-bgm.json と同じ長さ（19 小節＋余韻）
const FROM = opt('from', 0), TO = Math.min(TOTAL, opt('to', TOTAL));
const SCALE = opt('scale', 2);
const PORT = 8765;

// 台本：何小節目からどのショットか、テロップ、途中の「印」で変えるテロップ
const PLAN = [
  { id: 'hook', bar: 0, cap: 'この敵まで、<span class="y">何cm</span>？', sub: '床の目盛りを読んで、メジャーを伸ばす',
    on: { impact1: { cap: '<span class="r">あと3cm</span>…！', sub: '外したら、<b>ずれ</b>が出る' },
          fix: { cap: '<span class="y">3cm</span> 直して、もう一振り！' },
          impact2: { cap: '<span class="r">ピッタリ!!</span>', sub: '<b>1cm</b> に燃える 測定アクション' } } },
  { id: 'title', bar: 3, card: 'title' },
  { id: 'howto', bar: 4, cap: '① <span class="y">伸ばして</span>', sub: 'ドラッグで 長さを決める',
    on: { swing1: { cap: '② <span class="y">振り下ろす！</span>', sub: 'タップで 斬る' },
          impact1: { cap: '③ 急所に<span class="r">ピッタリ</span>で大ダメージ' } } },
  { id: 'naname', bar: 6, cap: '空中の敵は <span class="y">ナナメ</span>の長さ', sub: '横80cm・高さ60cm → <b>100cm</b>' },
  { id: 'pull', bar: 7, cap: '当てて、<span class="y">引き寄せる！</span>', sub: 'フックで 盾もはがせる' },
  { id: 'rival', bar: 8, cap: 'ライバルの<span class="y">数字</span>を読め！', sub: '届かない長さなら <b>スキあり！</b>' },
  { id: 'special', bar: 9, cap: '<span class="r">必殺技！</span>', sub: 'メジャーごとに ちがう大技' },
  { id: 'zone', bar: 10, cap: 'ピッタリ3連続で <span class="y">ZONE！</span>', sub: 'つなげるほど スコアが伸びる' },
  { id: 'boss', bar: 11, cap: 'ボスは<span class="r">“0”</span>をずらす!?', sub: '目盛りのウソを 見抜け' },
  { id: 'puzzle', bar: 12, cap: '<span class="y">測定パズル</span>', sub: '決まった振り数で 全部たおせ' },
  { id: 'eye', bar: 13, cap: '<span class="y">目測</span>10本勝負', sub: '目盛りなしで 距離を当てろ' },
  { id: 'boon', bar: 14, cap: '<span class="y">無限道場</span>', sub: '強化を選んで どこまでも' },
  { id: 'challenge', bar: 15, cap: '友だちに<span class="r">挑戦状</span>', sub: '同じ条件で スコア勝負！' },
  { id: 'end', bar: 16, cap: 'モード<span class="y">盛りだくさん</span>', sub: 'ストーリー4章・今日の測定・図鑑…' },
  { id: null, bar: 17, card: 'end' },
];
for (const p of PLAN) p.T0 = p.bar * BAR;
// カード（タイトル・おわり）が出る瞬間の「シュッ」（音程のない音なので BGM とぶつからない）
const CARD_SFX = PLAN.filter((p) => p.card).map((p) => ({ n: 'swingHeavy', t: p.T0, rate: 1, vol: 1 }));
const shotAt = (T) => { let k = 0; for (let i = 0; i < PLAN.length; i++) if (T >= PLAN[i].T0 - 1e-9) k = i; return k; };

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
const quit = () => { try { server.kill(); } catch (e) { /* もう止まっている */ } };
process.on('exit', quit);

(async () => {
  await new Promise((r) => setTimeout(r, 800));
  mkdirSync(OUT, { recursive: true });
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
  const browser = await chromium.launch({ proxy });
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: SCALE });
  await ctx.clock.install({ time: new Date('2026-12-08T10:00:00') });
  const page = await ctx.newPage();
  // install だけだと実時間でも進むので、止めておく（以後は runFor の分だけ進む）
  await page.clock.pauseAt(new Date('2026-12-08T10:00:01'));
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/tools/pv/pv.html`);
  await page.clock.runFor(500);
  const g = page.frames().find((f) => /index\.html/.test(f.url()));
  await g.waitForFunction(() => window.MB && MB.battle, null, { polling: 100, timeout: 30000 });
  // テロップの文字を先に全部描いて、フォントを読み込ませておく
  const allText = PLAN.flatMap((p) => [p.cap, p.sub, ...Object.values(p.on || {}).flatMap((o) => [o.cap, o.sub])]).filter(Boolean).join(' ');
  await page.evaluate((t) => {
    const d = document.createElement('div');
    d.id = 'preload';
    d.style.cssText = 'position:absolute;left:0;top:0;opacity:.01;white-space:nowrap;pointer-events:none;font:400 20px "Dela Gothic One"';
    d.innerHTML = t + `<span style="font:800 20px 'M PLUS Rounded 1c'">${t}</span>`;
    document.body.appendChild(d);
  }, allText.replace(/<[^>]+>/g, ''));
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.fonts.ready);
  await g.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.getElementById('preload').remove());
  await g.addScriptTag({ path: join(ROOT, 'tools/pv/shots.js') });

  // CSS のアニメーションも、止めた時計に合わせて進める
  const syncAnims = () => {
    const now = performance.now();
    for (const a of document.getAnimations()) {
      if (a.__pv == null) { a.__pv = now; a.pause(); }
      a.currentTime = now - a.__pv;
    }
  };

  const f0 = Math.round(FROM * FPS), f1 = Math.round(TO * FPS);
  let cur = -1;
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const T = f / FPS;
    const k = shotAt(T);
    const P = PLAN[k];
    if (k !== cur) {
      // 前から撮るとき（--from）も、そのショットの頭から準備する
      if (P.id) await g.evaluate((id) => PV.setup(id), P.id);
      await page.evaluate(([P, T, first]) => {
        PVO.card(P.card || null, T);
        if (P.cap != null) PVO.cap(P.cap, T);
        if (P.sub != null) PVO.sub(P.sub, T);
        if (!first) PVO.flash(T);
      }, [P, T, f === 0]);
      cur = k;
    }
    const t = T - P.T0;
    const marks = P.id ? await g.evaluate(([t, T]) => PV.step(t, T), [t, T]) : [];
    for (const m of marks) {
      const c = P.on && P.on[m];
      if (c) await page.evaluate(([c, T]) => { if (c.cap != null) PVO.cap(c.cap, T); if (c.sub != null) PVO.sub(c.sub, T); }, [c, T]);
    }
    await page.clock.runFor(Math.round((f + 1) * 1000 / FPS) - Math.round(f * 1000 / FPS));
    await g.evaluate(syncAnims);
    await page.evaluate((T) => PVO.tick(T), T + 1 / FPS);
    await page.screenshot({ path: join(OUT, `f${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (f % 60 === 0) console.log(`frame ${f}/${f1}  T=${T.toFixed(2)}  ${P.id || P.card}  marks=${marks.join(',')}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  const events = await g.evaluate(() => PV.events);
  writeFileSync(join(OUT, 'events.json'), JSON.stringify({ fps: FPS, from: FROM, to: TO, mute: PLAN[PLAN.length - 1].T0, extra: CARD_SFX, events }, null, 1));
  console.log(`done: ${f1 - f0} frames, ${events.length} sounds → ${OUT}`);
  await browser.close();
  quit();
})().catch((e) => { console.error(e); quit(); process.exit(1); });
