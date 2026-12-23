export type ChromeAiApiName =
  | 'language-model'
  | 'summarizer'
  | 'translator'
  | 'language-detector'
  | 'writer'
  | 'rewriter'
  | 'proofreader';

export type ThemePreset = 'dark' | 'light' | 'minimal' | 'brutalist';

export type PlaygroundLayout = 'split' | 'stacked' | 'editor' | 'preview';

export type PreviewRenderMode = 'auto' | 'live' | 'video';

/**
 * Declarative browser capability requirements.
 *
 * Shorthand `string[]` items are classified automatically:
 * - `"selector(...)"` -> `CSS.supports("selector(...)")`
 * - `"prop: value"` (contains `:`) -> `CSS.supports("prop: value")`
 * - `"Navigator.prototype.gpu"` / `"Summarizer"` -> dot-path presence on `globalThis`
 */
export interface FeatureRequirementObject {
  /** Global or prototype dot-paths on `globalThis`, e.g. `["navigator.gpu", "document.startViewTransition", "Summarizer"]`. */
  apis?: string[];
  /** CSS `property: value` declarations or `@supports` conditions passed to `CSS.supports(...)`. */
  css?: string[];
  /** CSS selectors checked via `CSS.supports("selector(...)")`, e.g. `["::picker(select)"]`. */
  selector?: string[];
  /** Media queries checked via `window.matchMedia(...)`. */
  media?: string[];
}

export type FeatureRequirement = string[] | FeatureRequirementObject;

export interface PlaygroundVideo {
  /** Primary video URL (e.g. `.webm` or `.mp4`). */
  src: string;
  /** Optional secondary format URL (e.g. `.mp4` alongside `.webm`). */
  fallbackSrc?: string;
  /** Optional poster image URL. */
  poster?: string;
  /** Loop playback (default: false). */
  loop?: boolean;
}

export type RecordBrowserEngine = 'chromium' | 'firefox' | 'webkit';

export type RecordBrowserChannel =
  | 'chromium'
  | 'chrome'
  | 'chrome-beta'
  | 'chrome-dev'
  | 'chrome-canary'
  | 'msedge'
  | 'msedge-beta'
  | 'msedge-dev'
  | 'msedge-canary';

export type RecordActionTarget = 'preview' | 'shell';

export type RecordAction =
  | { type: 'wait'; ms: number }
  | {
      type: 'waitForSelector';
      selector: string;
      state?: 'visible' | 'attached' | 'hidden';
      timeoutMs?: number;
      target?: RecordActionTarget;
    }
  | {
      type: 'waitForText';
      selector: string;
      text: string;
      timeoutMs?: number;
      target?: RecordActionTarget;
    }
  | {
      type: 'click';
      selector: string;
      delayMs?: number;
      target?: RecordActionTarget;
    }
  | {
      type: 'hover';
      selector: string;
      delayMs?: number;
      target?: RecordActionTarget;
    }
  | {
      type: 'fill';
      selector: string;
      value: string;
      delayMs?: number;
      target?: RecordActionTarget;
    }
  | {
      type: 'type';
      selector: string;
      text: string;
      keyDelayMs?: number;
      target?: RecordActionTarget;
    }
  | {
      type: 'select';
      selector: string;
      value: string;
      target?: RecordActionTarget;
    }
  | {
      type: 'press';
      key: string;
      selector?: string;
      target?: RecordActionTarget;
    }
  | {
      type: 'scroll';
      selector?: string;
      x?: number;
      y?: number;
      target?: RecordActionTarget;
    }
  | {
      type: 'drag';
      from: string;
      to?: string;
      offsetX?: number;
      offsetY?: number;
      steps?: number;
      target?: RecordActionTarget;
    }
  | {
      type: 'eval';
      script: string;
      target?: RecordActionTarget;
    };

export interface PlaygroundStepRecordConfig {
  /** Skip recording this step. */
  skip?: boolean;
  /** Override interaction actions for this step. */
  actions?: RecordAction[];
  /** Override initial settle delay (ms) before running actions. */
  initialDelayMs?: number;
  /** Override hold delay (ms) on final state before ending clip. */
  outroDelayMs?: number;
}

export interface PlaygroundRecordConfig {
  /** Browser engine: `'chromium'` (default), `'firefox'` (Nightly build), or `'webkit'`. */
  browser?: RecordBrowserEngine;
  /** Branded Chromium channel (`'chrome'`, `'chrome-beta'`, `'chrome-dev'`, `'chrome-canary'`, `'msedge-dev'`, etc.). */
  channel?: RecordBrowserChannel;
  /** Explicit browser binary path override. */
  executablePath?: string;
  /** Browser CLI flags (e.g. `['--enable-experimental-web-platform-features']`). */
  flags?: string[];
  /** Firefox `about:config` preferences when `browser: 'firefox'`. */
  firefoxPrefs?: Record<string, string | number | boolean>;
  /** Run headless (`true` by default unless persistent profile / GPU flags require headed). */
  headless?: boolean;
  /** Launch with a persistent profile directory (needed for browser components / on-device downloads). */
  persistentProfile?: boolean;
  /** Run automatically in CI push workflows (`true` by default; set `false` for heavy local-only models). */
  ci?: boolean;
  /** Viewport dimensions in CSS pixels (default: `{ width: 640, height: 420 }`). */
  viewport?: { width: number; height: number };
  /** Layout to capture (`'preview'` by default). */
  layout?: PlaygroundLayout;
  /** Theme preset used while recording (`'dark'` by default). */
  theme?: ThemePreset;
  /** One-time warmup actions executed before recording starts. */
  warmupActions?: RecordAction[];
  /** Scripted interactions executed while recording. */
  actions?: RecordAction[];
  /** Settle delay (ms) after load before actions start (default: 400). */
  initialDelayMs?: number;
  /** Hold delay (ms) after actions complete before stopping recording (default: 900). */
  outroDelayMs?: number;
}

export interface PlaygroundFile {
  code: string;
  hidden?: boolean;
  readOnly?: boolean;
  /** 1-based line numbers to highlight in the code editor. */
  highlightLines?: number[];
}

export interface PlaygroundStep {
  id: string;
  title: string;
  files: Record<string, PlaygroundFile>;
  activeFile?: string;
  /** Per-step recorded video override. */
  video?: string | PlaygroundVideo;
  /** Optional `[startSeconds, endSeconds?]` slice into the example-level `video`. */
  videoRange?: [number, number?];
  /** Optional per-step recorder instructions. */
  record?: PlaygroundStepRecordConfig;
}

export interface PlaygroundExample {
  id?: string;
  title: string;
  files: Record<string, PlaygroundFile>;
  activeFile?: string;
  entryHtml?: string;
  autoRun?: boolean;
  /** Browser capabilities required for the live preview to work natively. */
  requires?: FeatureRequirement;
  /** Iframe Permissions-Policy features delegated to the preview (e.g. `["web-share", "summarizer"]` or `"gyroscope; accelerometer"`). */
  allow?: string | string[];
  /** Recorded demo video shown automatically when `requires` is unsupported (or when `previewMode` is `'video'`). */
  video?: string | PlaygroundVideo;
  /** Declarative Playwright recording configuration for `pnpm record`. */
  record?: PlaygroundRecordConfig;
  /** @deprecated Prefer `requires` + `allow`. Still supported for Chrome Built-in AI examples. */
  aiApis?: ChromeAiApiName[];
  steps?: PlaygroundStep[];
  dependencies?: Record<string, string>;
}

export interface ConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error';
  args: string[];
  timestamp: number;
}

export interface FrontmatterCodeFeatures {
  /** File tabs: 'auto' (default) shows only when 2+ files are visible. */
  tabs?: 'auto' | boolean;
  /** Tutorial step switcher when `example.steps` exists. Default: true. */
  steps?: boolean;
  /** Preview URL/navigation bar: 'auto' (default) shows only when 2+ HTML files exist. */
  addressBar?: 'auto' | boolean;
  /** Console panel at bottom of preview: `true` starts collapsed, `'open'` starts expanded. Default: false. */
  console?: boolean | 'open';
  /** Preview rendering mode when an example has a `video`: `'auto'` (default: live if supported, video if unsupported), `'live'`, or `'video'`. */
  previewMode?: PreviewRenderMode;
  /** Kept for callers. The format button is not rendered. */
  format?: boolean;
  /** Kept for callers. The export menu is not rendered. */
  export?: boolean;
  /** Kept for callers. File create/delete controls are not rendered. */
  fileManagement?: boolean;
  /** Show editor line numbers. Default: true. */
  lineNumbers?: boolean;
}

export interface FrontmatterCodeProps {
  example: PlaygroundExample;
  features?: FrontmatterCodeFeatures;
  theme?: ThemePreset;
  onThemeChange?: (theme: ThemePreset) => void;
  showThemeSelector?: boolean;
  themeOverrides?: Record<string, string>;
  layout?: PlaygroundLayout;
  defaultSplit?: number;
  height?: string | number;
  /** @deprecated Prefer `features.export` */
  showExport?: boolean;
  initialStep?: number | string;
  onStepChange?: (stepIndex: number, stepId: string) => void;
  /** @deprecated Prefer `features.fileManagement` */
  allowFileManagement?: boolean;
  onFilesChange?: (files: Record<string, PlaygroundFile>) => void;
  className?: string;
}
