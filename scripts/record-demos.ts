#!/usr/bin/env node
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  type Browser,
  type BrowserContext,
  type Frame,
  type FrameLocator,
  type Page,
  chromium,
  firefox,
  webkit,
} from 'playwright';
import type {
  PlaygroundLayout,
  PlaygroundRecordConfig,
  PlaygroundStepRecordConfig,
  PlaygroundVideo,
  RecordAction,
  RecordBrowserChannel,
  RecordBrowserEngine,
  ThemePreset,
} from '../packages/react/src/types.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FRONTMATTERCODE_ROOT = resolve(__dirname, '..');

type CaptureMode = 'videos' | 'screenshots' | 'both';

interface FrontmatterCodeProjectConfig {
  examplesDir?: string;
  mediaScope?: 'global' | 'publication';
  recordingsDir?: string;
  screenshotsDir?: string;
  publicRecordingsPrefix?: string;
  watermark?: {
    name?: string;
    avatar?: string;
  };
}

interface WatermarkConfig {
  enabled: boolean;
  name: string;
  avatarDataUrl?: string;
}

interface CliOptions {
  mode: CaptureMode;
  targetDir: string;
  filters: string[];
  all: boolean;
  ciOnly: boolean;
  dryRun: boolean;
  writeMeta: boolean;
  gif: boolean;
  gifFps: number;
  skipActionsInScreenshots: boolean;
  baseUrl?: string;
  browser?: RecordBrowserEngine;
  channel?: RecordBrowserChannel;
  executablePath?: string;
  extraFlags: string[];
  headless?: boolean;
  persistentProfile?: boolean;
  profileDir?: string;
  layout?: PlaygroundLayout;
  theme?: ThemePreset;
  noWatermark: boolean;
  watermarkName?: string;
  watermarkAvatarPath?: string;
}

interface MetaStepJson {
  id?: string;
  title?: string;
  activeFile?: string;
  hiddenFiles?: string[];
  readOnlyFiles?: string[];
  video?: string | PlaygroundVideo;
  videoRange?: [number, number?];
  record?: PlaygroundStepRecordConfig;
  [key: string]: unknown;
}

interface MetaFileJson {
  title?: string;
  record?: PlaygroundRecordConfig;
  video?: string | PlaygroundVideo;
  steps?: MetaStepJson[];
  [key: string]: unknown;
}

interface CustomRecordContext {
  page: Page;
  preview: FrameLocator;
  previewFrame: () => Promise<Frame | null>;
  exampleId: string;
  stepId?: string;
  stepIndex?: number;
}

type CustomRecorderFn = (ctx: CustomRecordContext) => Promise<void>;

function parseCliArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    mode: 'videos',
    targetDir: process.cwd(),
    filters: [],
    all: false,
    ciOnly: false,
    dryRun: false,
    writeMeta: true,
    gif: true,
    gifFps: 15,
    skipActionsInScreenshots: false,
    extraFlags: [],
    noWatermark: false,
  };

  for (const arg of argv) {
    if (arg === '--screenshots' || arg === '--mode=screenshots') {
      opts.mode = 'screenshots';
    } else if (arg === '--with-screenshots' || arg === '--mode=both') {
      opts.mode = 'both';
    } else if (arg === '--mode=videos') {
      opts.mode = 'videos';
    } else if (arg.startsWith('--dir=')) {
      opts.targetDir = resolve(arg.slice('--dir='.length));
    } else if (arg === '--all') {
      opts.all = true;
    } else if (arg === '--ci') {
      opts.ciOnly = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--no-write-meta') {
      opts.writeMeta = false;
    } else if (arg === '--no-gif') {
      opts.gif = false;
    } else if (arg.startsWith('--gif-fps=')) {
      const fps = Number(arg.slice('--gif-fps='.length));
      if (Number.isFinite(fps) && fps >= 4 && fps <= 30) {
        opts.gifFps = fps;
      }
    } else if (arg === '--initial') {
      opts.skipActionsInScreenshots = true;
    } else if (arg === '--no-watermark') {
      opts.noWatermark = true;
    } else if (arg.startsWith('--watermark-name=')) {
      opts.watermarkName = arg.slice('--watermark-name='.length);
    } else if (arg.startsWith('--watermark-avatar=')) {
      opts.watermarkAvatarPath = resolve(arg.slice('--watermark-avatar='.length));
    } else if (arg === '--headed') {
      opts.headless = false;
    } else if (arg === '--headless') {
      opts.headless = true;
    } else if (arg === '--persistent') {
      opts.persistentProfile = true;
    } else if (arg.startsWith('--url=')) {
      opts.baseUrl = arg.slice('--url='.length);
    } else if (arg.startsWith('--browser=')) {
      opts.browser = arg.slice('--browser='.length) as RecordBrowserEngine;
    } else if (arg.startsWith('--channel=')) {
      opts.channel = arg.slice('--channel='.length) as RecordBrowserChannel;
    } else if (arg.startsWith('--executable=')) {
      opts.executablePath = arg.slice('--executable='.length);
    } else if (arg.startsWith('--flag=')) {
      opts.extraFlags.push(arg.slice('--flag='.length));
    } else if (arg.startsWith('--profile-dir=')) {
      opts.profileDir = resolve(arg.slice('--profile-dir='.length));
      opts.persistentProfile = true;
    } else if (arg.startsWith('--layout=')) {
      opts.layout = arg.slice('--layout='.length) as PlaygroundLayout;
    } else if (arg.startsWith('--theme=')) {
      opts.theme = arg.slice('--theme='.length) as ThemePreset;
    } else if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    } else if (!arg.startsWith('-')) {
      opts.filters.push(arg);
    }
  }

  return opts;
}

function printUsage(): void {
  console.log(`Usage:
  pnpm record [example-id...] [options]       Record MP4 + WebM + GIF + poster frames
  pnpm screenshot [example-id...] [options]   Capture 2x Retina PNG screenshots of all steps

Options:
  --dir=<path>                     Project root containing frontmattercode.config.json or examples/
  --mode=videos|screenshots|both   Capture videos (+ GIFs), step screenshots, or both
  --all                            Include examples without a "record" block in meta.json
  --browser=<engine>               chromium | firefox | webkit
  --channel=<channel>              chrome | chrome-beta | chrome-dev | chrome-canary | msedge-dev ...
  --executable=<path>              Explicit browser binary path (or CF_BROWSER_PATH / CHROME_PATH)
  --flag=<cli-arg>                 Extra browser CLI flag (repeatable)
  --headed / --headless            Override headless mode
  --persistent                     Use a persistent browser profile directory
  --profile-dir=<path>             Custom persistent profile path
  --layout=<layout>                preview | split | stacked | editor
  --theme=<theme>                  dark | light | minimal | brutalist
  --gif-fps=<4..30>                GIF frame rate (default: 15)
  --no-gif                         Skip GIF generation
  --initial                        Capture step screenshots before running scripted actions
  --watermark-name=<text>          Bottom-right watermark label
  --watermark-avatar=<path>        Bottom-right watermark avatar PNG/JPG path
  --no-watermark                   Disable watermark overlay
  --url=<origin>                   Use an already-running @frontmattercode/web server
  --no-write-meta                  Do not write generated video paths back into meta.json
  --dry-run                        Print capture plan without launching browsers
`);
}

function loadProjectConfig(targetDir: string): FrontmatterCodeProjectConfig {
  const cfgPath = join(targetDir, 'frontmattercode.config.json');
  if (!existsSync(cfgPath)) return {};
  return JSON.parse(readFileSync(cfgPath, 'utf8')) as FrontmatterCodeProjectConfig;
}

function buildWatermarkConfig(
  cli: CliOptions,
  projectCfg: FrontmatterCodeProjectConfig,
): WatermarkConfig {
  if (cli.noWatermark) return { enabled: false, name: '' };

  const name = (cli.watermarkName ?? projectCfg.watermark?.name ?? '').trim();
  if (!name) return { enabled: false, name: '' };

  const rawAvatar = cli.watermarkAvatarPath ?? projectCfg.watermark?.avatar;
  const avatarPath = rawAvatar ? resolve(cli.targetDir, rawAvatar) : undefined;
  let avatarDataUrl: string | undefined;

  if (avatarPath && existsSync(avatarPath)) {
    const lower = avatarPath.toLowerCase();
    const mime =
      lower.endsWith('.jpg') || lower.endsWith('.jpeg')
        ? 'image/jpeg'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : 'image/png';
    avatarDataUrl = `data:${mime};base64,${readFileSync(avatarPath).toString('base64')}`;
  }

  return {
    enabled: true,
    name,
    avatarDataUrl,
  };
}

async function injectWatermark(page: Page, wm: WatermarkConfig): Promise<void> {
  if (!wm.enabled) return;
  await page.evaluate(
    ({ name, avatarDataUrl }) => {
      const existing = document.getElementById('__cf_capture_watermark__');
      if (existing) existing.remove();

      const pill = document.createElement('div');
      pill.id = '__cf_capture_watermark__';
      Object.assign(pill.style, {
        position: 'fixed',
        right: '12px',
        bottom: '10px',
        zIndex: '2147483647',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        height: '26px',
        padding: avatarDataUrl ? '3px 9px 3px 4px' : '3px 9px',
        borderRadius: '999px',
        background: 'rgba(15, 23, 42, 0.78)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        boxShadow: '0 1px 4px rgba(15, 23, 42, 0.16)',
        pointerEvents: 'none',
        userSelect: 'none',
      });

      if (avatarDataUrl) {
        const img = document.createElement('img');
        img.src = avatarDataUrl;
        img.alt = '';
        Object.assign(img.style, {
          width: '18px',
          height: '18px',
          borderRadius: '999px',
          objectFit: 'cover',
          display: 'block',
          flexShrink: '0',
          border: '1px solid rgba(255, 255, 255, 0.28)',
        });
        pill.appendChild(img);
      }

      const label = document.createElement('span');
      label.textContent = name;
      Object.assign(label.style, {
        color: '#f8fafc',
        fontFamily:
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: '11px',
        fontWeight: '600',
        lineHeight: '1',
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
      });
      pill.appendChild(label);

      document.body.appendChild(pill);
    },
    { name: wm.name, avatarDataUrl: wm.avatarDataUrl },
  );
}

const IGNORED_WALK_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.cache',
  'media',
  'recordings',
  'screenshots',
]);

function discoverExampleDirs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  if (existsSync(join(dir, 'meta.json'))) {
    results.push(dir);
    return results;
  }
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('.') || IGNORED_WALK_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...discoverExampleDirs(full));
    }
  }
  return results.sort();
}

interface ResolvedOutputPaths {
  recordingsDir: string;
  screenshotsDir: string;
  publicVideoPrefix: string;
}

function resolveOutputPaths(params: {
  targetDir: string;
  examplesDirName: string;
  exampleId: string;
  projectCfg: FrontmatterCodeProjectConfig;
}): ResolvedOutputPaths {
  const isFrontmatterCodeRepo = resolve(params.targetDir) === FRONTMATTERCODE_ROOT;

  if (params.projectCfg.mediaScope === 'publication') {
    // Match `<pubSlug>/demos/<demoPath>` or `<pubSlug>`
    const parts = params.exampleId.split('/');
    const pubSlug = parts[0] ?? params.exampleId;
    const demoSub =
      parts[1] === 'demos' && parts.length > 2
        ? parts.slice(2).join('/')
        : parts.slice(1).join('/') || 'demo';

    const pubRelBase = `${params.examplesDirName}/${pubSlug}/media`;
    return {
      recordingsDir: join(params.targetDir, pubRelBase, 'recordings', demoSub),
      screenshotsDir: join(params.targetDir, pubRelBase, 'screenshots', demoSub),
      publicVideoPrefix: `/${pubRelBase}/recordings/${demoSub}`,
    };
  }

  const recRel =
    params.projectCfg.recordingsDir ??
    (isFrontmatterCodeRepo ? 'apps/web/public/recordings' : 'media/recordings');
  const shotRel =
    params.projectCfg.screenshotsDir ??
    (isFrontmatterCodeRepo ? 'apps/web/public/screenshots' : 'media/screenshots');
  const pubPrefix =
    params.projectCfg.publicRecordingsPrefix ??
    (isFrontmatterCodeRepo ? '/recordings' : `/${recRel.replace(/^\/+/, '')}`);

  return {
    recordingsDir: join(params.targetDir, recRel, params.exampleId),
    screenshotsDir: join(params.targetDir, shotRel, params.exampleId),
    publicVideoPrefix: `${pubPrefix.replace(/\/+$/, '')}/${params.exampleId}`,
  };
}

interface FfmpegSupport {
  bin: string;
  hasH264: boolean;
  hasVp9: boolean;
}

function findFfmpegSupport(): FfmpegSupport | null {
  const candidates = [
    process.env.FFMPEG_PATH,
    'ffmpeg',
    '/opt/homebrew/bin/ffmpeg',
    '/usr/local/bin/ffmpeg',
    '/usr/bin/ffmpeg',
  ].filter(Boolean) as string[];

  for (const bin of candidates) {
    try {
      const out = execFileSync(bin, ['-encoders'], {
        stdio: ['ignore', 'pipe', 'ignore'],
        encoding: 'utf8',
      });
      return {
        bin,
        hasH264: out.includes('libx264'),
        hasVp9: out.includes('libvpx-vp9') || out.includes('libvpx'),
      };
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function trimAndEncodeMedia(params: {
  ffmpeg: FfmpegSupport | null;
  rawWebmPath: string;
  webmOutPath: string;
  mp4OutPath: string;
  gifOutPath?: string;
  gifFps: number;
  trimStartSec: number;
}): { hasMp4: boolean; hasGif: boolean } {
  const trimArg =
    params.trimStartSec > 0.05 ? ['-ss', params.trimStartSec.toFixed(2)] : [];

  if (!params.ffmpeg) {
    copyFileSync(params.rawWebmPath, params.webmOutPath);
    return { hasMp4: false, hasGif: false };
  }

  // 1. Trimmed WebM
  try {
    if (params.ffmpeg.hasVp9 && trimArg.length > 0) {
      execFileSync(
        params.ffmpeg.bin,
        [
          '-y',
          ...trimArg,
          '-i',
          params.rawWebmPath,
          '-c:v',
          'libvpx-vp9',
          '-crf',
          '28',
          '-b:v',
          '0',
          '-an',
          params.webmOutPath,
        ],
        { stdio: ['ignore', 'ignore', 'pipe'] },
      );
    } else {
      copyFileSync(params.rawWebmPath, params.webmOutPath);
    }
  } catch {
    copyFileSync(params.rawWebmPath, params.webmOutPath);
  }

  // 2. Trimmed H.264 MP4
  let hasMp4 = false;
  if (params.ffmpeg.hasH264) {
    try {
      execFileSync(
        params.ffmpeg.bin,
        [
          '-y',
          ...trimArg,
          '-i',
          params.rawWebmPath,
          '-c:v',
          'libx264',
          '-preset',
          'slow',
          '-crf',
          '20',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          '-vf',
          'scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-an',
          params.mp4OutPath,
        ],
        { stdio: ['ignore', 'ignore', 'pipe'] },
      );
      hasMp4 = existsSync(params.mp4OutPath);
    } catch (err) {
      console.warn(`  [warn] ffmpeg mp4 transcode skipped: ${String(err)}`);
    }
  }

  // 3. Crisp 2-pass palette GIF (rectangle delta encoding keeps long demos small)
  let hasGif = false;
  if (params.gifOutPath) {
    try {
      const gifSource = hasMp4 ? params.mp4OutPath : params.webmOutPath;
      const gifInputArgs = hasMp4 ? ['-i', gifSource] : [...trimArg, '-i', params.rawWebmPath];
      execFileSync(
        params.ffmpeg.bin,
        [
          '-y',
          ...gifInputArgs,
          '-vf',
          `fps=${params.gifFps},split[s0][s1];[s0]palettegen=max_colors=256:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
          '-loop',
          '0',
          params.gifOutPath,
        ],
        { stdio: ['ignore', 'ignore', 'pipe'] },
      );
      hasGif = existsSync(params.gifOutPath);
    } catch (err) {
      console.warn(`  [warn] ffmpeg gif encode skipped: ${String(err)}`);
    }
  }

  return { hasMp4, hasGif };
}

async function getFreePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (addr && typeof addr === 'object') {
        const port = addr.port;
        srv.close(() => resolvePort(port));
      } else {
        srv.close(() => reject(new Error('Could not allocate free port')));
      }
    });
    srv.on('error', reject);
  });
}

async function waitForHttp(url: string, timeoutMs = 25_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for dev server at ${url}`);
}

async function startWebServer(params: {
  examplesDir: string;
  publicRoot: string;
}): Promise<{ origin: string; stop: () => void }> {
  const port = await getFreePort();
  const origin = `http://127.0.0.1:${port}`;
  const child: ChildProcess = spawn(
    'pnpm',
    [
      '--filter',
      '@frontmattercode/web',
      'exec',
      'vite',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
    ],
    {
      cwd: FRONTMATTERCODE_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        GITHUB_PAGES_BASE: '/',
        CF_EXAMPLES_DIR: params.examplesDir,
        CF_PUBLIC_ROOT: params.publicRoot,
      },
    },
  );

  let stderr = '';
  child.stderr?.on('data', (chunk: Buffer) => {
    stderr += chunk.toString();
  });

  try {
    await waitForHttp(`${origin}/`);
  } catch (err) {
    child.kill('SIGTERM');
    throw new Error(`${String(err)}\n${stderr}`);
  }

  return {
    origin,
    stop: () => {
      if (!child.killed) child.kill('SIGTERM');
    },
  };
}

function resolveBrowserBinary(
  engine: RecordBrowserEngine,
  channel: RecordBrowserChannel | undefined,
  explicitPath: string | undefined,
): { executablePath?: string; channel?: string } {
  if (explicitPath) return { executablePath: explicitPath };
  if (process.env.CF_BROWSER_PATH) {
    return { executablePath: process.env.CF_BROWSER_PATH };
  }
  if (engine !== 'chromium') {
    return {};
  }
  if (channel && channel !== 'chromium' && process.env.CHROME_PATH) {
    return { executablePath: process.env.CHROME_PATH };
  }
  if (channel && channel !== 'chromium') {
    return { channel };
  }
  return {};
}

async function getPreviewFrame(page: Page): Promise<Frame | null> {
  const handle = await page.locator('iframe.cf-iframe').elementHandle({
    timeout: 15_000,
  });
  return handle ? await handle.contentFrame() : null;
}

async function waitForPreviewReady(
  page: Page,
  layout: PlaygroundLayout,
): Promise<void> {
  if (layout === 'editor') {
    await page
      .locator('.cm-editor')
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 });
    return;
  }
  await page
    .locator('iframe.cf-iframe')
    .waitFor({ state: 'visible', timeout: 15_000 });
  const frame = await getPreviewFrame(page);
  if (frame) {
    await frame.waitForLoadState('domcontentloaded');
  }
}

async function runRecordAction(
  page: Page,
  preview: FrameLocator,
  action: RecordAction,
): Promise<void> {
  if (action.type === 'wait') {
    await page.waitForTimeout(action.ms);
    return;
  }

  const target = action.target ?? 'preview';
  const root = target === 'shell' ? page : preview;

  switch (action.type) {
    case 'waitForSelector': {
      await root.locator(action.selector).first().waitFor({
        state: action.state ?? 'visible',
        timeout: action.timeoutMs ?? 30_000,
      });
      break;
    }
    case 'waitForText': {
      const timeout = action.timeoutMs ?? 60_000;
      const loc = root.locator(action.selector).first();
      await loc.waitFor({ state: 'attached', timeout });
      const deadline = Date.now() + timeout;
      while (Date.now() < deadline) {
        const txt = (await loc.textContent()) ?? '';
        if (txt.includes(action.text)) return;
        await page.waitForTimeout(120);
      }
      throw new Error(
        `Timed out waiting for "${action.selector}" to include "${action.text}"`,
      );
    }
    case 'click': {
      await root.locator(action.selector).first().click();
      if (action.delayMs) await page.waitForTimeout(action.delayMs);
      break;
    }
    case 'hover': {
      await root.locator(action.selector).first().hover();
      if (action.delayMs) await page.waitForTimeout(action.delayMs);
      break;
    }
    case 'fill': {
      await root.locator(action.selector).first().fill(action.value);
      if (action.delayMs) await page.waitForTimeout(action.delayMs);
      break;
    }
    case 'type': {
      const loc = root.locator(action.selector).first();
      await loc.click();
      await loc.pressSequentially(action.text, {
        delay: action.keyDelayMs ?? 45,
      });
      break;
    }
    case 'select': {
      await root.locator(action.selector).first().selectOption(action.value);
      break;
    }
    case 'press': {
      if (action.selector) {
        await root.locator(action.selector).first().press(action.key);
      } else {
        await page.keyboard.press(action.key);
      }
      break;
    }
    case 'scroll': {
      const x = action.x ?? 0;
      const y = action.y ?? 240;
      if (target === 'preview') {
        const frame = await getPreviewFrame(page);
        if (frame) {
          await frame.evaluate(
            ({ sel, dx, dy }) => {
              const el = sel ? document.querySelector(sel) : window;
              if (el && 'scrollBy' in el) {
                (el as Window | Element).scrollBy({
                  left: dx,
                  top: dy,
                  behavior: 'smooth',
                });
              }
            },
            { sel: action.selector, dx: x, dy: y },
          );
        }
      } else {
        await page.mouse.wheel(x, y);
      }
      await page.waitForTimeout(350);
      break;
    }
    case 'drag': {
      const fromBox = await root.locator(action.from).first().boundingBox();
      if (!fromBox) {
        throw new Error(`Could not locate drag source "${action.from}"`);
      }
      const startX = fromBox.x + fromBox.width / 2;
      const startY = fromBox.y + fromBox.height / 2;
      let endX = startX + (action.offsetX ?? 0);
      let endY = startY + (action.offsetY ?? 0);
      if (action.to) {
        const toBox = await root.locator(action.to).first().boundingBox();
        if (!toBox) {
          throw new Error(`Could not locate drag destination "${action.to}"`);
        }
        endX = toBox.x + toBox.width / 2;
        endY = toBox.y + toBox.height / 2;
      }
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(endX, endY, { steps: action.steps ?? 24 });
      await page.mouse.up();
      break;
    }
    case 'eval': {
      if (target === 'preview') {
        const frame = await getPreviewFrame(page);
        if (!frame) throw new Error('Preview iframe not ready for eval');
        await frame.evaluate((code) => {
          // eslint-disable-next-line no-new-func
          const fn = new Function(code);
          return fn();
        }, action.script);
      } else {
        await page.evaluate((code) => {
          // eslint-disable-next-line no-new-func
          const fn = new Function(code);
          return fn();
        }, action.script);
      }
      break;
    }
  }
}

async function loadCustomRecorder(
  exampleDir: string,
): Promise<CustomRecorderFn | null> {
  for (const name of ['record.ts', 'record.mts', 'record.mjs', 'record.js']) {
    const candidate = join(exampleDir, name);
    if (existsSync(candidate)) {
      const mod = (await import(pathToFileURL(candidate).href)) as {
        default?: CustomRecorderFn;
      };
      if (typeof mod.default === 'function') return mod.default;
    }
  }
  return null;
}

interface ResolvedClipJob {
  clipId: string;
  stepIndex?: number;
  stepId?: string;
  actions: RecordAction[];
  initialDelayMs: number;
  outroDelayMs: number;
}

function buildEmbedUrl(params: {
  origin: string;
  exampleId: string;
  layout: PlaygroundLayout;
  theme: ThemePreset;
  stepId?: string;
  hasMultipleSteps: boolean;
}): string {
  const url = new URL(
    `${params.origin}/embed/${params.exampleId
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`,
  );
  url.searchParams.set('layout', params.layout);
  url.searchParams.set('theme', params.theme);
  url.searchParams.set('preview', 'live');
  if (params.stepId) {
    url.searchParams.set('step', params.stepId);
  }
  if (params.layout === 'preview' && params.hasMultipleSteps) {
    url.searchParams.set('steps', '0');
  }
  return url.toString();
}

async function launchCaptureSession(params: {
  engine: RecordBrowserEngine;
  channel?: RecordBrowserChannel;
  executablePath?: string;
  flags: string[];
  firefoxPrefs?: Record<string, string | number | boolean>;
  headless: boolean;
  persistentProfile: boolean;
  profileDir: string;
  viewport: { width: number; height: number };
  deviceScaleFactor: number;
  recordVideoDir?: string;
}): Promise<{
  context: BrowserContext;
  close: () => Promise<void>;
}> {
  const launcher =
    params.engine === 'firefox'
      ? firefox
      : params.engine === 'webkit'
        ? webkit
        : chromium;

  const resolvedBin = resolveBrowserBinary(
    params.engine,
    params.channel,
    params.executablePath,
  );

  const videoOpts = params.recordVideoDir
    ? {
        recordVideo: {
          dir: params.recordVideoDir,
          size: {
            width: params.viewport.width,
            height: params.viewport.height,
          },
        },
      }
    : {};

  if (params.persistentProfile) {
    mkdirSync(params.profileDir, { recursive: true });
    const context = await launcher.launchPersistentContext(params.profileDir, {
      headless: params.headless,
      ...resolvedBin,
      args: params.flags.length > 0 ? params.flags : undefined,
      firefoxUserPrefs:
        params.engine === 'firefox' ? params.firefoxPrefs : undefined,
      viewport: params.viewport,
      deviceScaleFactor: params.deviceScaleFactor,
      ...videoOpts,
    });
    return {
      context,
      close: async () => {
        await context.close();
      },
    };
  }

  const browser: Browser = await launcher.launch({
    headless: params.headless,
    ...resolvedBin,
    args: params.flags.length > 0 ? params.flags : undefined,
    firefoxUserPrefs:
      params.engine === 'firefox' ? params.firefoxPrefs : undefined,
  });
  const context = await browser.newContext({
    viewport: params.viewport,
    deviceScaleFactor: params.deviceScaleFactor,
    ...videoOpts,
  });

  return {
    context,
    close: async () => {
      await context.close();
      await browser.close();
    },
  };
}

function buildJobsForTarget(
  exampleDir: string,
  meta: MetaFileJson,
  cfg: PlaygroundRecordConfig,
  includeSkippedSteps: boolean,
): { jobs: ResolvedClipJob[]; stepCount: number } {
  const stepFolders = existsSync(join(exampleDir, 'steps'))
    ? readdirSync(join(exampleDir, 'steps'))
        .filter(
          (n) =>
            !n.startsWith('.') &&
            statSync(join(exampleDir, 'steps', n)).isDirectory(),
        )
        .sort()
    : [];

  const jobs: ResolvedClipJob[] = [];
  if (stepFolders.length > 0) {
    stepFolders.forEach((folder, idx) => {
      const stepMeta = meta.steps?.[idx];
      if (!includeSkippedSteps && stepMeta?.record?.skip) return;
      const stepId = stepMeta?.id ?? folder;
      jobs.push({
        clipId: stepId,
        stepIndex: idx,
        stepId,
        actions: stepMeta?.record?.actions ?? cfg.actions ?? [],
        initialDelayMs:
          stepMeta?.record?.initialDelayMs ?? cfg.initialDelayMs ?? 450,
        outroDelayMs:
          stepMeta?.record?.outroDelayMs ?? cfg.outroDelayMs ?? 900,
      });
    });
  } else {
    jobs.push({
      clipId: 'preview',
      actions: cfg.actions ?? [],
      initialDelayMs: cfg.initialDelayMs ?? 450,
      outroDelayMs: cfg.outroDelayMs ?? 900,
    });
  }

  return { jobs, stepCount: stepFolders.length };
}

async function main(): Promise<void> {
  const cli = parseCliArgs(process.argv.slice(2));
  const projectCfg = loadProjectConfig(cli.targetDir);
  const examplesDirName = projectCfg.examplesDir ?? 'examples';
  const examplesDir = resolve(cli.targetDir, examplesDirName);
  const profileCacheBase = resolve(cli.targetDir, '.cache/browser-profiles');
  const watermark = buildWatermarkConfig(cli, projectCfg);
  const allExampleDirs = discoverExampleDirs(examplesDir);

  const captureVideos = cli.mode === 'videos' || cli.mode === 'both';
  const captureScreenshots = cli.mode === 'screenshots' || cli.mode === 'both';

  const targets = allExampleDirs
    .map((dir) => {
      const exampleId = relative(examplesDir, dir).replace(/\\/g, '/');
      const metaPath = join(dir, 'meta.json');
      const meta = JSON.parse(readFileSync(metaPath, 'utf8')) as MetaFileJson;
      return { dir, exampleId, metaPath, meta };
    })
    .filter(({ exampleId, meta, dir }) => {
      if (cli.ciOnly && meta.record?.ci === false) {
        return false;
      }
      if (cli.filters.length > 0) {
        return cli.filters.some(
          (f) => exampleId === f || exampleId.includes(f),
        );
      }
      if (cli.mode === 'screenshots') {
        return true;
      }
      const hasCustomFile = [
        'record.ts',
        'record.mts',
        'record.mjs',
        'record.js',
      ].some((n) => existsSync(join(dir, n)));
      return cli.all || Boolean(meta.record) || hasCustomFile;
    });

  if (targets.length === 0) {
    console.log(
      `No examples matched in ${relative(process.cwd(), examplesDir) || examplesDir}.`,
    );
    return;
  }

  const ffmpeg = captureVideos ? findFfmpegSupport() : null;
  console.log(
    `FrontmatterCode Capture (${cli.mode}): ${targets.length} example(s)${
      watermark.enabled ? ` • watermark "${watermark.name}"` : ''
    }`,
  );

  let server: { origin: string; stop: () => void } | null = null;
  const origin =
    cli.baseUrl ??
    (cli.dryRun
      ? 'http://127.0.0.1:5173'
      : ((server = await startWebServer({
          examplesDir,
          publicRoot: cli.targetDir,
        })),
        server.origin));

  try {
    for (const target of targets) {
      const cfg: PlaygroundRecordConfig = target.meta.record ?? {};
      const engine: RecordBrowserEngine =
        cli.browser ?? cfg.browser ?? 'chromium';
      const channel: RecordBrowserChannel | undefined =
        cli.channel ?? cfg.channel;
      const executablePath = cli.executablePath ?? cfg.executablePath;
      const flags = [...(cfg.flags ?? []), ...cli.extraFlags];
      const persistentProfile =
        cli.persistentProfile ?? cfg.persistentProfile ?? false;
      const headless = cli.headless ?? cfg.headless ?? !persistentProfile;
      const profileDir =
        cli.profileDir ??
        join(profileCacheBase, `${engine}-${channel ?? 'default'}`);
      const customRecorder = cli.dryRun
        ? null
        : await loadCustomRecorder(target.dir);

      const outPaths = resolveOutputPaths({
        targetDir: cli.targetDir,
        examplesDirName,
        exampleId: target.exampleId,
        projectCfg,
      });

      if (!cli.dryRun && cfg.warmupActions && cfg.warmupActions.length > 0) {
        const { jobs, stepCount } = buildJobsForTarget(
          target.dir,
          target.meta,
          cfg,
          false,
        );
        console.log(`\n▶ Warming up profile for ${target.exampleId}...`);
        const warmupSession = await launchCaptureSession({
          engine,
          channel,
          executablePath,
          flags,
          firefoxPrefs: cfg.firefoxPrefs,
          headless,
          persistentProfile,
          profileDir,
          viewport: cfg.viewport ?? { width: 680, height: 420 },
          deviceScaleFactor: 1,
        });
        try {
          const page =
            warmupSession.context.pages()[0] ??
            (await warmupSession.context.newPage());
          const warmupUrl = buildEmbedUrl({
            origin,
            exampleId: target.exampleId,
            layout: cli.layout ?? cfg.layout ?? 'preview',
            theme: cli.theme ?? cfg.theme ?? 'dark',
            stepId: jobs[0]?.stepId,
            hasMultipleSteps: stepCount > 0,
          });
          await page.goto(warmupUrl, { waitUntil: 'networkidle' });
          const preview = page.frameLocator('iframe.cf-iframe');
          for (const action of cfg.warmupActions) {
            await runRecordAction(page, preview, action);
          }
        } finally {
          await warmupSession.close();
        }
      }

      // 1. Video + GIF Recording Pass
      if (
        captureVideos &&
        (cli.all || cli.filters.length > 0 || target.meta.record || customRecorder)
      ) {
        const videoLayout: PlaygroundLayout =
          cli.layout ?? cfg.layout ?? 'preview';
        const videoTheme: ThemePreset = cli.theme ?? cfg.theme ?? 'dark';
        const videoViewport = cfg.viewport ?? { width: 680, height: 420 };
        const { jobs, stepCount } = buildJobsForTarget(
          target.dir,
          target.meta,
          cfg,
          false,
        );

        console.log(
          `\n▶ [video] ${target.exampleId} [${engine}${
            channel ? `:${channel}` : ''
          }] (${jobs.length} clip${jobs.length === 1 ? '' : 's'})`,
        );

        if (cli.dryRun) {
          for (const job of jobs) {
            const exts = cli.gif ? '{mp4,webm,gif,jpg}' : '{mp4,webm,jpg}';
            console.log(
              `  - video "${job.clipId}" -> ${relative(cli.targetDir, outPaths.recordingsDir)}/${job.clipId}.${exts}`,
            );
          }
        } else {
          mkdirSync(outPaths.recordingsDir, { recursive: true });

          for (const job of jobs) {
            const tmpVideoDir = mkdtempSync(join(tmpdir(), 'frontmattercode-rec-'));
            const session = await launchCaptureSession({
              engine,
              channel,
              executablePath,
              flags,
              firefoxPrefs: cfg.firefoxPrefs,
              headless,
              persistentProfile,
              profileDir,
              viewport: videoViewport,
              deviceScaleFactor: 1,
              recordVideoDir: tmpVideoDir,
            });

            const recordStartEpoch = Date.now();
            const page =
              session.context.pages()[0] ?? (await session.context.newPage());
            const embedUrl = buildEmbedUrl({
              origin,
              exampleId: target.exampleId,
              layout: videoLayout,
              theme: videoTheme,
              stepId: job.stepId,
              hasMultipleSteps: stepCount > 0,
            });

            const posterDiskPath = join(outPaths.recordingsDir, `${job.clipId}.jpg`);
            const webmDiskPath = join(outPaths.recordingsDir, `${job.clipId}.webm`);
            const mp4DiskPath = join(outPaths.recordingsDir, `${job.clipId}.mp4`);
            const gifDiskPath = cli.gif
              ? join(outPaths.recordingsDir, `${job.clipId}.gif`)
              : undefined;
            const rawWebmPath = join(tmpVideoDir, '__raw_capture__.webm');
            let trimStartSec = 0;

            try {
              await page.goto(embedUrl, { waitUntil: 'networkidle' });
              await waitForPreviewReady(page, videoLayout);
              await injectWatermark(page, watermark);
              await page.waitForTimeout(150);
              trimStartSec = Math.max(
                0,
                (Date.now() - recordStartEpoch - 40) / 1000,
              );

              await page.waitForTimeout(job.initialDelayMs);

              const preview = page.frameLocator('iframe.cf-iframe');
              for (const action of job.actions) {
                await runRecordAction(page, preview, action);
              }

              if (customRecorder) {
                await customRecorder({
                  page,
                  preview,
                  previewFrame: () => getPreviewFrame(page),
                  exampleId: target.exampleId,
                  stepId: job.stepId,
                  stepIndex: job.stepIndex,
                });
              }

              await page.waitForTimeout(job.outroDelayMs);
              await page.screenshot({
                path: posterDiskPath,
                type: 'jpeg',
                quality: 90,
              });
            } finally {
              await session.close();
              const recordedFile = readdirSync(tmpVideoDir).find(
                (name) =>
                  name.endsWith('.webm') && name !== '__raw_capture__.webm',
              );
              if (recordedFile) {
                copyFileSync(join(tmpVideoDir, recordedFile), rawWebmPath);
              }
            }

            let hasMp4 = false;
            let hasGif = false;
            if (existsSync(rawWebmPath)) {
              const encoded = trimAndEncodeMedia({
                ffmpeg,
                rawWebmPath,
                webmOutPath: webmDiskPath,
                mp4OutPath: mp4DiskPath,
                gifOutPath: gifDiskPath,
                gifFps: cli.gifFps,
                trimStartSec,
              });
              hasMp4 = encoded.hasMp4;
              hasGif = encoded.hasGif;
            }
            rmSync(tmpVideoDir, { recursive: true, force: true });

            const publicPrefix = `${outPaths.publicVideoPrefix}/${job.clipId}`;
            const videoEntry: PlaygroundVideo = hasMp4
              ? {
                  src: `${publicPrefix}.mp4`,
                  fallbackSrc: `${publicPrefix}.webm`,
                  poster: `${publicPrefix}.jpg`,
                }
              : {
                  src: `${publicPrefix}.webm`,
                  poster: `${publicPrefix}.jpg`,
                };

            if (job.stepIndex !== undefined) {
              target.meta.steps ??= [];
              target.meta.steps[job.stepIndex] ??= {
                id: job.stepId,
                title: job.stepId,
              };
              target.meta.steps[job.stepIndex].video = videoEntry;
            } else {
              target.meta.video = videoEntry;
            }

            const formats = [
              hasMp4 ? 'mp4' : null,
              'webm',
              hasGif ? 'gif' : null,
              'jpg',
            ]
              .filter(Boolean)
              .join(', ');
            console.log(
              `  ✓ ${job.clipId} (${formats}) -> ${relative(
                cli.targetDir,
                outPaths.recordingsDir,
              )}/`,
            );
          }

          if (cli.writeMeta) {
            writeFileSync(
              target.metaPath,
              `${JSON.stringify(target.meta, null, 2)}\n`,
              'utf8',
            );
            console.log(`  ✓ updated ${relative(cli.targetDir, target.metaPath)}`);
          }
        }
      }

      // 2. All-Steps Retina Screenshots Pass
      if (captureScreenshots) {
        const shotLayout: PlaygroundLayout = cli.layout ?? 'split';
        const shotTheme: ThemePreset = cli.theme ?? cfg.theme ?? 'light';
        const shotViewport =
          shotLayout === 'preview'
            ? (cfg.viewport ?? { width: 680, height: 420 })
            : { width: 880, height: 460 };

        const { jobs, stepCount } = buildJobsForTarget(
          target.dir,
          target.meta,
          cfg,
          true,
        );

        console.log(
          `\n▶ [screenshots] ${target.exampleId} [${shotLayout}, ${shotTheme}] (${
            jobs.length
          } step${jobs.length === 1 ? '' : 's'})`,
        );

        if (cli.dryRun) {
          for (const job of jobs) {
            console.log(
              `  - screenshot "${job.clipId}" -> ${relative(cli.targetDir, outPaths.screenshotsDir)}/${job.clipId}.png`,
            );
          }
          continue;
        }

        mkdirSync(outPaths.screenshotsDir, { recursive: true });

        const session = await launchCaptureSession({
          engine,
          channel,
          executablePath,
          flags,
          firefoxPrefs: cfg.firefoxPrefs,
          headless,
          persistentProfile,
          profileDir,
          viewport: shotViewport,
          deviceScaleFactor: 2,
        });

        try {
          const page =
            session.context.pages()[0] ?? (await session.context.newPage());

          for (const job of jobs) {
            const embedUrl = buildEmbedUrl({
              origin,
              exampleId: target.exampleId,
              layout: shotLayout,
              theme: shotTheme,
              stepId: job.stepId,
              hasMultipleSteps: stepCount > 0,
            });

            await page.goto(embedUrl, { waitUntil: 'networkidle' });
            await waitForPreviewReady(page, shotLayout);
            await page.waitForTimeout(250);

            if (!cli.skipActionsInScreenshots && shotLayout !== 'editor') {
              const preview = page.frameLocator('iframe.cf-iframe');
              for (const action of job.actions) {
                await runRecordAction(page, preview, action);
              }
              if (customRecorder) {
                await customRecorder({
                  page,
                  preview,
                  previewFrame: () => getPreviewFrame(page),
                  exampleId: target.exampleId,
                  stepId: job.stepId,
                  stepIndex: job.stepIndex,
                });
              }
            }

            await injectWatermark(page, watermark);
            await page.waitForTimeout(80);

            const pngPath = join(outPaths.screenshotsDir, `${job.clipId}.png`);
            await page.screenshot({ path: pngPath, type: 'png' });
            console.log(
              `  ✓ ${job.clipId} -> ${relative(cli.targetDir, pngPath)}`,
            );
          }
        } finally {
          await session.close();
        }
      }
    }
  } finally {
    server?.stop();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
