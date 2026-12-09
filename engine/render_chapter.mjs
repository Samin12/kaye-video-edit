#!/usr/bin/env node
// Kaye editorial engine: chapter renderer.
//
//   node render_chapter.mjs chapters/ch03.json out/ch03.mp4 [--concurrency 6] [--from 12 --to 20] [--crf 18]
//   node render_chapter.mjs chapters/ch03.json --still 14.2 stills/a.png [--still 31 stills/b.png ...]
//   node render_chapter.mjs chapters/ch03.json --check
//   [--project-root <dir>] [--sfx-dir <dir>]
//
// Relative media paths resolve against: the chapter's folder, then --project-root (default: the
// chapter's folder), then the current directory, then engine/. Remotion comes from engine/node_modules
// (run `npm install` in engine/ once). To share one install across projects, set KAYE_NODE_MODULES to
// an existing node_modules folder: the runner links engine/node_modules to it the first time.
//
// What it does, in order:
//   1. Reads the chapter JSON and checks it against src/schema.ts (unknown keys, wrong types, missing
//      files, overlapping segments, times outside their segment, A-roll length... all hard errors).
//   2. Bundles src/ once into .cache/bundle and reuses it for every later render (it re-bundles only
//      when a file under src/ or public/ changes). Parallel renders share the same bundle.
//   3. Makes every media file reachable by the renderer: the folder of each file is linked into the
//      bundle as public/m/<id>/, so any local path works (spaces included) with no file:// or CORS.
//   4. Renders the stills or the H.264 video (1920x1080, 30 fps, BT.709, AAC 320k) and checks the result.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, '.cache');
const BUNDLE = path.join(CACHE, 'bundle');
const CHROMIUM = { gl: 'angle' };

const tty = process.stderr.isTTY;
const paint = (code, s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
const red = (s) => paint(31, s);
const yellow = (s) => paint(33, s);
const dim = (s) => paint(2, s);
const green = (s) => paint(32, s);
const die = (msg) => {
  console.error(red(`error: ${msg}`));
  process.exit(1);
};

// Sound-effect shorthands: "@name" is the file name.(wav|mp3|m4a|aiff|flac|ogg) in the first sfx folder
// that has it: --sfx-dir, then $KAYE_SFX_DIR, then <project-root>/sfx. The repo ships no audio; bring
// your own cleared, soft, papery set (house names: @swish @swish2 @swish3 @paper @pop @pop2 @click
// @click2 @typing @key @ding @riser @tap @thud). scripts/remix_audio.py resolves aliases the same way.
const SFX_EXT = ['.wav', '.mp3', '.m4a', '.aiff', '.flac', '.ogg'];

// ---------- arguments ----------

function parseArgs(argv) {
  const a = { stills: [], pos: [], concurrency: 6, crf: 18, check: false, quiet: false, projectRoot: null, sfxDir: null };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    const num = (name) => {
      const n = Number(argv[++i]);
      if (!Number.isFinite(n)) die(`${name} needs a number`);
      return n;
    };
    if (v === '--still') {
      const at = num('--still <sec> <out.png>');
      const out = argv[++i];
      if (!out || out.startsWith('--')) die('--still needs a time in seconds and an output .png');
      a.stills.push({ at, out });
    } else if (v === '--concurrency') a.concurrency = num(v);
    else if (v === '--crf') a.crf = num(v);
    else if (v === '--from') a.from = num(v);
    else if (v === '--to') a.to = num(v);
    else if (v === '--check') a.check = true;
    else if (v === '--project-root' || v === '--sfx-dir') {
      const d = argv[++i];
      if (!d || d.startsWith('--')) die(`${v} needs a folder`);
      a[v === '--project-root' ? 'projectRoot' : 'sfxDir'] = path.resolve(d);
    }
    else if (v === '--quiet') a.quiet = true;
    else if (v === '--help' || v === '-h') a.help = true;
    else if (v.startsWith('--')) die(`unknown option ${v}`);
    else a.pos.push(v);
  }
  return a;
}

const USAGE = `usage:
  node render_chapter.mjs <chapter.json> <out.mp4> [--concurrency 6] [--from <sec> --to <sec>] [--crf 18]
  node render_chapter.mjs <chapter.json> --still <sec> <out.png> [--still <sec> <out.png> ...]
  node render_chapter.mjs <chapter.json> --check

options (any command):
  --project-root <dir>   extra base folder for relative media paths (default: the chapter's folder)
  --sfx-dir <dir>        folder for "@name" sound-effect aliases (default: $KAYE_SFX_DIR, then <project-root>/sfx)
  --quiet                less output

environment:
  KAYE_NODE_MODULES      an existing node_modules with Remotion 4 to link as engine/node_modules
  KAYE_SFX_DIR           default sfx folder`;

// ---------- media ----------

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif']);
const AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.aiff']);

let PROJECT = process.cwd();
let SFX_DIRS = [];

function locate(p, chapterDir) {
  if (p.startsWith('@')) {
    const name = p.slice(1);
    if (!/^[\w.-]+$/.test(name)) throw new Error(`bad sound alias ${p}`);
    for (const d of SFX_DIRS) for (const ext of SFX_EXT) if (fs.existsSync(path.join(d, name + ext))) return path.join(d, name + ext);
    throw new Error(`sound alias ${p}: no ${name}.{${SFX_EXT.map((e) => e.slice(1)).join(',')}} in ${SFX_DIRS.length ? SFX_DIRS.join(', ') : '(no sfx folder: pass --sfx-dir or set KAYE_SFX_DIR)'}`);
  }
  if (p.startsWith('~/')) p = path.join(os.homedir(), p.slice(2));
  const tries = path.isAbsolute(p) ? [p] : [...new Set([path.resolve(chapterDir, p), path.resolve(PROJECT, p), path.resolve(process.cwd(), p), path.resolve(HERE, p)])];
  for (const t of tries) if (fs.existsSync(t) && fs.statSync(t).isFile()) return t;
  throw new Error(`file not found: ${p}${path.isAbsolute(p) ? '' : `\n      looked in: ${tries.join('\n                 ')}`}`);
}

const run = (cmd, args) =>
  new Promise((resolve, reject) => execFile(cmd, args, { maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => (err ? reject(new Error(`${cmd}: ${stderr || err.message}`)) : resolve(stdout))));

async function probe(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.svg') return { kind: 'image', durationSec: 0, width: 0, height: 0, hasAudio: false, file: path.basename(file) };
  const json = JSON.parse(await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,duration:stream_side_data=rotation', '-of', 'json', file]));
  const v = (json.streams ?? []).find((s) => s.codec_type === 'video');
  const hasAudio = (json.streams ?? []).some((s) => s.codec_type === 'audio');
  const kind = IMAGE_EXT.has(ext) ? 'image' : AUDIO_EXT.has(ext) || !v ? 'audio' : 'video';
  let width = v?.width ?? 0;
  let height = v?.height ?? 0;
  const rot = Math.abs(Number(v?.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0));
  if (rot === 90 || rot === 270) [width, height] = [height, width];
  const durationSec = kind === 'image' ? 0 : Number(json.format?.duration ?? v?.duration ?? 0);
  if (kind !== 'image' && !(durationSec > 0)) throw new Error(`${file}: could not read a duration`);
  if (kind !== 'audio' && !(width > 0 && height > 0)) throw new Error(`${file}: could not read its size`);
  return { kind, durationSec, width, height, hasAudio, file: path.basename(file) };
}

// ---------- bundle (built once, shared) ----------

function treeKey() {
  const h = crypto.createHash('sha1');
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir).sort()) {
      if (e.startsWith('.')) continue;
      const p = path.join(dir, e);
      const st = fs.statSync(p);
      if (st.isDirectory()) walk(p);
      else h.update(`${path.relative(HERE, p)}:${st.size}:${Math.round(st.mtimeMs)}\n`);
    }
  };
  walk(path.join(HERE, 'src'));
  walk(path.join(HERE, 'public'));
  const pkg = JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules', 'remotion', 'package.json'), 'utf8'));
  h.update(`remotion:${pkg.version}`);
  return h.digest('hex');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withLock(lockDir, fn) {
  const t0 = Date.now();
  for (;;) {
    try {
      fs.mkdirSync(lockDir);
      break;
    } catch {
      let age = 0;
      try {
        age = Date.now() - fs.statSync(lockDir).mtimeMs;
      } catch {
        continue;
      }
      if (age > 10 * 60_000) {
        try {
          fs.rmdirSync(lockDir); // a stale lock from a crashed run: an empty folder this script made
        } catch {}
        continue;
      }
      if (Date.now() - t0 > 15 * 60_000) throw new Error(`timed out waiting for ${lockDir}`);
      await sleep(300);
    }
  }
  try {
    return await fn();
  } finally {
    try {
      fs.rmdirSync(lockDir);
    } catch {}
  }
}

async function ensureBundle(quiet) {
  fs.mkdirSync(CACHE, { recursive: true });
  const key = treeKey();
  const keyFile = path.join(BUNDLE, '.kaye-key');
  const ok = () => fs.existsSync(path.join(BUNDLE, 'index.html')) && fs.existsSync(keyFile) && fs.readFileSync(keyFile, 'utf8') === key;
  if (ok()) return { fresh: false };
  let fresh = false;
  await withLock(`${BUNDLE}.lock`, async () => {
    if (ok()) return;
    const { bundle } = await import('@remotion/bundler');
    const t0 = Date.now();
    if (!quiet) process.stderr.write(dim('bundling src/ (once; cached in .cache/bundle)... '));
    // enableCaching off: webpack's own cache would be written into the shared node_modules.
    await bundle({ entryPoint: path.join(HERE, 'src', 'index.ts'), outDir: BUNDLE, publicDir: path.join(HERE, 'public'), enableCaching: false });
    fs.writeFileSync(keyFile, key);
    fresh = true;
    if (!quiet) process.stderr.write(dim(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s\n`));
  });
  return { fresh };
}

/** Link each media folder into the bundle and return the URL for one file. */
function mountFor(abs) {
  const real = fs.realpathSync(abs); // the file server will not serve a file that is itself a symlink
  const dir = path.dirname(real);
  const id = crypto.createHash('sha1').update(dir).digest('hex').slice(0, 10);
  return { id, dir, url: `m/${id}/${path.basename(real)}`, real };
}
function linkMounts(mounts) {
  const root = path.join(BUNDLE, 'public', 'm');
  fs.mkdirSync(root, { recursive: true });
  for (const [id, dir] of mounts) {
    const dest = path.join(root, id);
    try {
      if (fs.readlinkSync(dest) === dir) continue;
    } catch {}
    try {
      fs.symlinkSync(dir, dest);
    } catch (e) {
      if (e.code !== 'EEXIST') throw e; // another render made it first
    }
  }
}

/** engine/node_modules, or a link to $KAYE_NODE_MODULES. Returns false when Remotion is not installed. */
function ensureNodeModules() {
  const nm = path.join(HERE, 'node_modules');
  const has = (dir) => fs.existsSync(path.join(dir, 'remotion', 'package.json')) && fs.existsSync(path.join(dir, 'zod', 'package.json'));
  if (has(nm)) return true;
  const shared = process.env.KAYE_NODE_MODULES ? path.resolve(process.env.KAYE_NODE_MODULES) : null;
  if (shared && has(shared)) {
    try {
      const st = fs.lstatSync(nm);
      if (st.isSymbolicLink()) fs.unlinkSync(nm); // a dangling or stale link
      else return false; // a real but incomplete install: leave it alone
    } catch {}
    fs.symlinkSync(shared, nm, 'dir');
    return has(nm);
  }
  return false;
}

function findChrome() {
  const rel = ['.remotion', 'chrome-headless-shell', 'mac-arm64', 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell'];
  // Remotion downloads its headless Chrome into <cwd>/.remotion the first time; reuse any copy we can find.
  const candidates = [path.join(HERE, ...rel), path.join(process.cwd(), ...rel), path.join(HERE, '..', ...rel), path.join(fs.realpathSync(path.join(HERE, 'node_modules')), ...rel)];
  return candidates.find((c) => fs.existsSync(c)) ?? null; // null = Remotion fetches its own
}

// ---------- main ----------

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.pos.length) {
  console.log(USAGE);
  process.exit(args.help ? 0 : 1);
}
const chapterFile = path.resolve(args.pos[0]);
if (!fs.existsSync(chapterFile)) die(`chapter file not found: ${chapterFile}`);
PROJECT = args.projectRoot ?? path.dirname(chapterFile);
if (!fs.existsSync(PROJECT)) die(`--project-root not found: ${PROJECT}`);
SFX_DIRS = [args.sfxDir, process.env.KAYE_SFX_DIR ? path.resolve(process.env.KAYE_SFX_DIR) : null, path.join(PROJECT, 'sfx')].filter((d) => d && fs.existsSync(d));
if (!ensureNodeModules()) die(`Remotion is not installed. Run \`npm install\` in ${HERE}, or set KAYE_NODE_MODULES to an existing node_modules that has remotion, @remotion/bundler, @remotion/renderer, react and zod.`);
const { ChapterSchema, checkChapter, setResolver } = await import('./src/schema.ts');
const outFile = args.pos[1] ? path.resolve(args.pos[1]) : null;
if (!args.check && !args.stills.length && !outFile) die(`nothing to do: give an output .mp4, or --still, or --check\n${USAGE}`);
if (outFile && !/\.mp4$/i.test(outFile)) die(`the output must be an .mp4 (got ${outFile})`);

let raw;
try {
  raw = JSON.parse(fs.readFileSync(chapterFile, 'utf8'));
} catch (e) {
  die(`${chapterFile} is not valid JSON: ${e.message}`);
}

// 1. shape check + path resolution
const files = new Map(); // url -> absolute file
const mounts = new Map(); // id -> folder
setResolver({
  media: (p) => {
    const m = mountFor(locate(p, path.dirname(chapterFile)));
    files.set(m.url, m.real);
    mounts.set(m.id, m.dir);
    return m.url;
  },
  text: (p) => fs.readFileSync(locate(p, path.dirname(chapterFile)), 'utf8'),
});
const parsed = ChapterSchema.safeParse(raw);
if (!parsed.success) {
  console.error(red(`${path.basename(chapterFile)}: ${parsed.error.issues.length} problem(s)`));
  for (const is of parsed.error.issues) {
    const where = is.path.map((k) => (typeof k === 'number' ? `[${k}]` : `.${String(k)}`)).join('').replace(/^\./, '') || '(root)';
    let hint = '';
    if (is.path[0] === 'segments' && typeof is.path[1] === 'number') {
      const s = raw.segments?.[is.path[1]];
      if (s) hint = dim(`  (${s.kind ?? '?'} ${s.from ?? '?'}-${s.to ?? '?'}s)`);
    }
    console.error(`  ${red('x')} ${where}${hint}\n      ${is.message}`);
  }
  process.exit(1);
}
const chapter = parsed.data;

// 2. measure every file, then the semantic checks
let media;
try {
  media = Object.fromEntries(await Promise.all([...files].map(async ([url, file]) => [url, await probe(file)])));
} catch (e) {
  die(e.message);
}
const diags = checkChapter(chapter, media);
for (const d of diags) console.error(`  ${d.level === 'error' ? red('x') : yellow('!')} ${d.where}\n      ${d.message}`);
const errors = diags.filter((d) => d.level === 'error').length;
if (errors) die(`${path.basename(chapterFile)}: ${errors} error(s). Nothing was rendered.`);

const frames = Math.round(chapter.durationSec * chapter.fps);
if (!args.quiet) console.error(dim(`${chapter.chapterId}: ${chapter.durationSec}s (${frames} frames), ${chapter.segments.length} segments, ${files.size} media files${diags.length ? `, ${diags.length} warning(s)` : ''}`));
if (args.check) {
  console.error(green('ok'));
  process.exit(0);
}

// 3. bundle + mounts
await ensureBundle(args.quiet);
linkMounts(mounts);

// 4. render
const { openBrowser, renderMedia, renderStill, selectComposition } = await import('@remotion/renderer');
const browserExecutable = findChrome();
const inputProps = { chapter, media };
const logs = [];
const onBrowserLog = (l) => {
  if (l.type === 'error' && logs.length < 30) logs.push(l.text);
};
const browser = await openBrowser('chrome', { chromiumOptions: CHROMIUM, browserExecutable, logLevel: 'error' });
let failed = null;
try {
  const common = { serveUrl: BUNDLE, inputProps, chromiumOptions: CHROMIUM, puppeteerInstance: browser, browserExecutable, logLevel: 'error', onBrowserLog, timeoutInMilliseconds: 120_000 };
  const composition = await selectComposition({ ...common, id: 'Chapter' });
  if (composition.durationInFrames !== frames) throw new Error(`composition is ${composition.durationInFrames} frames, expected ${frames}`);

  for (const s of args.stills) {
    const frame = Math.min(frames - 1, Math.max(0, Math.round(s.at * chapter.fps)));
    const out = path.resolve(s.out);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const t0 = Date.now();
    await renderStill({ ...common, composition, frame, output: out, imageFormat: 'png', overwrite: true });
    if (!args.quiet) console.error(`still ${String(s.at).padStart(7)}s -> ${path.relative(process.cwd(), out)} ${dim(`${((Date.now() - t0) / 1000).toFixed(1)} s`)}`);
  }

  if (outFile && args.stills.length) console.error(yellow(`stills only: ${path.relative(process.cwd(), outFile)} was NOT rendered. Run again without --still for the video.`));
  if (outFile && !args.stills.length) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    const f0 = args.from !== undefined ? Math.max(0, Math.round(args.from * chapter.fps)) : 0;
    const f1 = args.to !== undefined ? Math.min(frames - 1, Math.round(args.to * chapter.fps) - 1) : frames - 1;
    if (f1 <= f0) throw new Error('--to must be after --from');
    const t0 = Date.now();
    let last = -1;
    await renderMedia({
      ...common,
      composition,
      codec: 'h264',
      outputLocation: outFile,
      crf: args.crf,
      pixelFormat: 'yuv420p',
      colorSpace: 'bt709',
      imageFormat: 'jpeg',
      jpegQuality: 95,
      audioBitrate: '320k',
      enforceAudioTrack: true,
      concurrency: args.concurrency,
      frameRange: [f0, f1],
      overwrite: true,
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 20);
        if (!args.quiet && pct !== last) {
          last = pct;
          process.stderr.write(dim(`${pct * 5}% `));
        }
      },
    });
    if (!args.quiet) process.stderr.write('\n');
    // Check what was written.
    const got = JSON.parse(await run('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets,width,height,r_frame_rate:format=duration', '-of', 'json', outFile]));
    const st = got.streams[0];
    const want = f1 - f0 + 1;
    if (Number(st.nb_read_packets) !== want || st.width !== 1920 || st.height !== 1080 || st.r_frame_rate !== '30/1') {
      throw new Error(`${outFile} is not what was asked for: ${st.nb_read_packets} frames (wanted ${want}), ${st.width}x${st.height}, ${st.r_frame_rate} fps`);
    }
    const secs = (Date.now() - t0) / 1000;
    console.error(green(`${path.relative(process.cwd(), outFile)}: ${want} frames, ${Number(got.format.duration).toFixed(2)} s, rendered in ${secs.toFixed(1)} s (${(want / secs).toFixed(1)} fps)`));
  }
} catch (e) {
  failed = e;
} finally {
  await browser.close({ silent: true }).catch(() => {});
}
if (logs.length) {
  console.error(yellow('browser errors:'));
  for (const l of logs) console.error(`  ${l.split('\n')[0].slice(0, 300)}`);
}
if (failed) die(failed.stack ? failed.stack.split('\n').slice(0, 6).join('\n') : String(failed));
process.exit(0);
