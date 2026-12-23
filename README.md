# Frontmatter Code

**Code playground and embed server built for interactive technical tutorials.**

I write a lot of tutorials for web features — HTML, CSS, JS, TypeScript, React, and sometimes APIs that only work in one browser or behind a flag. Existing sandboxes were either too heavy to embed cleanly or fell apart the moment a reader opened the post on a browser that didn't support the feature.

So I built Frontmatter Code. It gives you a minimal code playground with multi-step diffs, automatic browser capability checks, video fallbacks when a feature isn't supported, and a Playwright script that records those videos, GIFs, and Retina screenshots for you.

If you write technical docs or tutorials and want live examples that don't bloat your page or break for readers, give it a try.

Free and open source under the [MIT License](LICENSE).

---

## Features

**Zero-chrome playground** — renders a live preview next to a CodeMirror editor with no unnecessary toolbar clutter. Optional controls (tabs, step switcher, address bar, console, line numbers) are opt-in or automatic.

**Multi-step tutorials with diffs** — pass an array of `steps` and Frontmatter Code tracks changed lines between steps and highlights them automatically in the editor.

**Browser-gated feature fallbacks** — declare what CSS properties, selectors, media queries, or JS APIs a demo needs via `requires`. Browsers that support them get the live iframe; browsers that don't automatically show a recorded video instead (with a toggle to switch between Live and Video).

**Automatic media capture** — run `pnpm record` or `pnpm screenshot` to drive a real browser (Chromium, Firefox, or WebKit) through scripted interactions using Playwright and generate `.mp4`, `.webm`, `.gif`, `.jpg` poster frames, and 2x Retina `.png` step screenshots.

**Load from anywhere** — embed local demos from `examples/<demo-id>/`, load any public GitHub folder via `?gh=owner/repo/path`, or encode/decode playground state right in a URL hash with `lz-string`.

**Composable primitives** — use the all-in-one `<FrontmatterCode />` component, or assemble your own layout with `FrontmatterCodeProvider`, `FrontmatterCodeSplit`, `FrontmatterCodeTabs`, `FrontmatterCodeSteps`, `FrontmatterCodeEditor`, `FrontmatterCodePreview`, and `FrontmatterCodeConsole`.

**Export & compile helpers** — includes utilities to transpile files, build a standalone preview HTML document, diff line numbers, open demos in CodePen, or export freeCodeCamp-style Markdown.

**Customizable** — four built-in theme presets (`dark`, `light`, `minimal`, `brutalist`) plus CSS variable overrides.

---

## Getting started

### Requirements

- [Node.js](https://nodejs.org) 20+
- [pnpm](https://pnpm.io) (repo uses `pnpm@11.16.0`)
- [Playwright](https://playwright.dev) + `ffmpeg` only if you want to run `pnpm record` or `pnpm screenshot`

### Run it locally

```bash
pnpm install
pnpm dev      # starts @frontmattercode/web at http://localhost:5173
```

### Build

```bash
pnpm build       # build @frontmattercode/react and @frontmattercode/web
pnpm build:pkg   # build only @frontmattercode/react
pnpm build:web   # build only @frontmattercode/web
```

### Checks

```bash
pnpm typecheck   # typecheck all workspace packages
pnpm test        # run unit tests in @frontmattercode/react
```

---

## Using the React package (`@frontmattercode/react`)

Import the component and its stylesheet:

```tsx
import { FrontmatterCode } from '@frontmattercode/react';
import '@frontmattercode/react/styles.css';

export function CounterDemo() {
  return (
    <FrontmatterCode
      example={{
        title: 'Counter',
        files: {
          'index.html': {
            code: '<button id="b">0</button><script type="module" src="./main.js"></script>',
          },
          'main.js': {
            code: 'const b = document.getElementById("b"); b.onclick = () => b.textContent++',
          },
        },
      }}
      theme="light"
      layout="split"
      height={360}
    />
  );
}
```

### `FrontmatterCodeProps`

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `example` | `PlaygroundExample` | required | Demo files, optional steps, capability checks, video, and recorder config. |
| `features` | `FrontmatterCodeFeatures` | `{}` | Toggle optional UI chrome and preview mode. |
| `theme` | `'dark' \| 'light' \| 'minimal' \| 'brutalist'` | `'dark'` | Built-in theme preset. |
| `onThemeChange` | `(theme: ThemePreset) => void` | — | Called when the user switches themes. |
| `showThemeSelector` | `boolean` | `false` | Shows a theme switcher control. |
| `themeOverrides` | `Record<string, string>` | — | CSS custom property overrides (leading `--` is optional). |
| `layout` | `'split' \| 'stacked' \| 'editor' \| 'preview'` | `'split'` | Pane arrangement. |
| `defaultSplit` | `number` | `52` | Initial split percentage (`18`–`82`). |
| `height` | `string \| number` | — | Container height (e.g. `360` or `'100%'`). |
| `initialStep` | `number \| string` | `0` | Starting step index or step `id`. |
| `onStepChange` | `(stepIndex: number, stepId: string) => void` | — | Called when the active step changes. |
| `onFilesChange` | `(files: Record<string, PlaygroundFile>) => void` | — | Called when files are edited in the playground. |
| `className` | `string` | — | Extra CSS class on the root element. |

*(Legacy props `showExport` and `allowFileManagement` are still accepted in types as deprecated no-ops.)*

### `FrontmatterCodeFeatures`

| Key | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `tabs` | `'auto' \| boolean` | `'auto'` | `'auto'` shows file tabs only when 2+ files are visible. |
| `steps` | `boolean` | `true` | Shows the step switcher when `example.steps` is present. |
| `addressBar` | `'auto' \| boolean` | `'auto'` | `'auto'` shows the preview URL/navigation bar only when 2+ HTML files exist. |
| `console` | `boolean \| 'open'` | `false` | `true` starts collapsed; `'open'` starts expanded. |
| `previewMode` | `'auto' \| 'live' \| 'video'` | `'auto'` | `'auto'` renders live if `requires` is supported, otherwise falls back to `video`. |
| `lineNumbers` | `boolean` | `true` | Shows editor line numbers. |

*(Keys `format`, `export`, and `fileManagement` remain on the type for callers but do not render controls.)*

### `PlaygroundExample`

| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Optional identifier for the demo. |
| `title` | `string` | Display title. |
| `files` | `Record<string, PlaygroundFile>` | Map of filename to `{ code, hidden?, readOnly?, highlightLines? }`. |
| `activeFile` | `string` | Initially selected file tab. |
| `entryHtml` | `string` | Entry HTML file if not `index.html`. |
| `autoRun` | `boolean` | Auto-run preview on changes. |
| `requires` | `FeatureRequirement` | Browser capabilities needed for the live preview. |
| `allow` | `string \| string[]` | Iframe `Permissions-Policy` features (e.g. `['web-share', 'summarizer']` or `'gyroscope; accelerometer'`). |
| `video` | `string \| PlaygroundVideo` | Recorded fallback video shown when `requires` is unsupported or `previewMode` is `'video'`. |
| `record` | `PlaygroundRecordConfig` | Declarative Playwright recording config for `pnpm record`. |
| `steps` | `PlaygroundStep[]` | Multi-step walkthrough entries (`{ id, title, files, activeFile?, video?, videoRange?, record? }`). |
| `dependencies` | `Record<string, string>` | Optional external package version pins. |
| `aiApis` | `ChromeAiApiName[]` | Deprecated. Prefer `requires` + `allow`. |

### `PlaygroundVideo`

You can pass a video path string or an object:

```ts
{
  src: '/recordings/demo/full.mp4',
  fallbackSrc: '/recordings/demo/full.webm', // optional secondary format
  poster: '/recordings/demo/full.jpg',       // optional poster image
  loop: false,                               // default: false
}
```

Videos do **not** autoplay on load — readers press play when they want to watch, and looping is off unless you explicitly set `loop: true`. Steps can also pass `videoRange: [startSeconds, endSeconds?]` to slice into a single example-level video.

### Composable primitives

If you want to arrange the editor, tabs, steps, preview, and console yourself:

```tsx
import {
  FrontmatterCodeProvider,
  FrontmatterCodeSplit,
  FrontmatterCodeTabs,
  FrontmatterCodeSteps,
  FrontmatterCodeEditor,
  FrontmatterCodePreview,
  FrontmatterCodeConsole,
} from '@frontmattercode/react';
```

All primitives read from `FrontmatterCodeProvider` (you can also call `useFrontmatterCode()` directly).

### Themes & CSS overrides

Built-in presets exported via `THEME_PRESETS`:

- `dark`
- `light`
- `minimal`
- `brutalist`

Extra theme stylesheets are exported as:

- `@frontmattercode/react/themes/light.css`
- `@frontmattercode/react/themes/minimal.css`
- `@frontmattercode/react/themes/brutalist.css`

Pass `themeOverrides` (or use `themeOverridesToStyle`) to customize CSS custom properties like `--cf-bg`, `--cf-surface`, `--cf-border`, `--cf-text`, `--cf-accent`, `--cf-radius`, or syntax tokens (`--cf-syn-keyword`, `--cf-syn-string`, etc.).

---

## Embed server (`@frontmattercode/web`)

### Load any GitHub demo

Point `?gh=` at any GitHub folder containing HTML/CSS/JS/TS/React files (and an optional `meta.json`):

```text
http://localhost:5173/?gh=owner/repo/path/to/demo
```

Or place local demos inside `examples/<demo-id>/` and open `/embed/<demo-id>`.

### Embed query params

| Param | Values | Default |
| :--- | :--- | :--- |
| `gh` | `owner/repo/path` | — |
| `step` | `<id \| 1..N>` | `1` |
| `steps` | `1 \| 0` | `1` |
| `tabs` | `auto \| 1 \| 0` | `auto` |
| `lines` | `1 \| 0` | `1` |
| `layout` | `split \| stacked \| editor \| preview` | `split` |
| `split` | `18..82` | `52` |
| `console` | `0 \| 1 \| open` | `0` |
| `preview` | `auto \| live \| video` | `auto` |
| `addressBar` | `auto \| 1 \| 0` | `auto` |
| `theme` | `dark \| light \| minimal \| brutalist` | `dark` |
| `accent` | `<hex>` | preset |

---

## Browser capability checks (`requires`)

You can pass `requires` as a shorthand `string[]` or a structured `FeatureRequirementObject`:

**Shorthand `string[]`** — each item is classified automatically:
- `'selector(::picker(select))'` → `CSS.supports('selector(...)')`
- `'anchor-name: --pin'` (contains `:`) → `CSS.supports('prop: value')`
- `'navigator.gpu'` / `'Summarizer'` → dot-path lookup on `globalThis`

**Structured object**:

```json
{
  "apis": ["navigator.gpu", "document.startViewTransition", "Summarizer"],
  "css": ["anchor-name: --pin", "position-anchor: --pin"],
  "selector": ["::picker(select)"],
  "media": ["(prefers-reduced-motion: no-preference)"]
}
```

Supported Chrome AI `allow` API names (`ChromeAiApiName`): `language-model`, `summarizer`, `translator`, `language-detector`, `writer`, `rewriter`, `proofreader`.

---

## Recording videos, GIFs, and screenshots

Add `requires` and `record` to a demo's `meta.json`:

```json
{
  "title": "CSS Anchor Positioning",
  "requires": ["anchor-name: --pin", "position-anchor: --pin"],
  "record": {
    "browser": "chromium",
    "channel": "chrome-canary",
    "flags": ["--enable-experimental-web-platform-features"],
    "viewport": { "width": 640, "height": 420 },
    "layout": "preview",
    "theme": "dark",
    "initialDelayMs": 400,
    "outroDelayMs": 900,
    "actions": [
      { "type": "drag", "from": "#pin", "offsetX": 0, "offsetY": -160 }
    ]
  }
}
```

Every recording run generates `.mp4`, `.webm`, `.gif`, and `.jpg` poster files. By default, it also writes the generated video paths back into `meta.json`.

### `record` config options

| Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `browser` | `'chromium' \| 'firefox' \| 'webkit'` | `'chromium'` | Playwright browser engine. |
| `channel` | `'chromium' \| 'chrome' \| 'chrome-beta' \| 'chrome-dev' \| 'chrome-canary' \| 'msedge' \| 'msedge-beta' \| 'msedge-dev' \| 'msedge-canary'` | — | Branded Chromium channel. |
| `executablePath` | `string` | — | Explicit browser binary path. |
| `flags` | `string[]` | `[]` | Browser CLI flags. |
| `firefoxPrefs` | `Record<string, string \| number \| boolean>` | — | Firefox `about:config` preferences when `browser: 'firefox'`. |
| `headless` | `boolean` | `true` | Run headless (unless persistent profile / GPU flags require headed). |
| `persistentProfile` | `boolean` | `false` | Use a persistent browser profile directory. |
| `ci` | `boolean` | `true` | Set `false` to skip in CI push workflows (e.g. heavy local-only models). |
| `viewport` | `{ width: number; height: number }` | `{ width: 640, height: 420 }` | Capture viewport size in CSS pixels. |
| `layout` | `PlaygroundLayout` | `'preview'` | Layout captured while recording. |
| `theme` | `ThemePreset` | `'dark'` | Theme used while recording. |
| `warmupActions` | `RecordAction[]` | — | One-time actions run before recording starts. |
| `actions` | `RecordAction[]` | — | Scripted interactions run while recording. |
| `initialDelayMs` | `number` | `400` | Delay after load before actions start. |
| `outroDelayMs` | `number` | `900` | Hold delay after actions finish before stopping. |

Steps can override recording behavior with `step.record`: `{ skip?, actions?, initialDelayMs?, outroDelayMs? }`.

### Available `RecordAction` types

Every action supports an optional `target: 'preview' | 'shell'` (defaults to the preview iframe).

- `{ type: 'wait', ms }`
- `{ type: 'waitForSelector', selector, state?, timeoutMs?, target? }` (`state`: `'visible' | 'attached' | 'hidden'`)
- `{ type: 'waitForText', selector, text, timeoutMs?, target? }`
- `{ type: 'click', selector, delayMs?, target? }`
- `{ type: 'hover', selector, delayMs?, target? }`
- `{ type: 'fill', selector, value, delayMs?, target? }`
- `{ type: 'type', selector, text, keyDelayMs?, target? }`
- `{ type: 'select', selector, value, target? }`
- `{ type: 'press', key, selector?, target? }`
- `{ type: 'scroll', selector?, x?, y?, target? }`
- `{ type: 'drag', from, to?, offsetX?, offsetY?, steps?, target? }`
- `{ type: 'eval', script, target? }`

### CLI commands & flags

```bash
pnpm record [example-id...] [options]       # Record MP4 + WebM + GIF + poster frames
pnpm screenshot [example-id...] [options]   # Capture 2x Retina PNG screenshots of all steps
```

| Flag | Description |
| :--- | :--- |
| `--dir=<path>` | Project root containing `frontmattercode.config.json` or `examples/`. |
| `--mode=videos\|screenshots\|both` | Capture videos (+ GIFs), step screenshots, or both. |
| `--all` | Include examples without a `record` block in `meta.json`. |
| `--ci` | Run only demos where `record.ci` is not `false`. |
| `--browser=<engine>` | `chromium`, `firefox`, or `webkit`. |
| `--channel=<channel>` | `chrome`, `chrome-beta`, `chrome-dev`, `chrome-canary`, `msedge-dev`, etc. |
| `--executable=<path>` | Explicit browser binary path (or `CF_BROWSER_PATH` / `CHROME_PATH`). |
| `--flag=<cli-arg>` | Extra browser CLI flag (repeatable). |
| `--headed` / `--headless` | Override headless mode. |
| `--persistent` | Use a persistent browser profile directory. |
| `--profile-dir=<path>` | Custom persistent profile path. |
| `--layout=<layout>` | `preview`, `split`, `stacked`, or `editor`. |
| `--theme=<theme>` | `dark`, `light`, `minimal`, or `brutalist`. |
| `--gif-fps=<4..30>` | GIF frame rate (default: `15`). |
| `--no-gif` | Skip GIF generation. |
| `--initial` | Capture step screenshots before running scripted actions. |
| `--watermark-name=<text>` | Bottom-right watermark label. |
| `--watermark-avatar=<path>` | Bottom-right watermark avatar PNG/JPG path. |
| `--no-watermark` | Disable watermark overlay. |
| `--url=<origin>` | Use an already-running `@frontmattercode/web` server. |
| `--no-write-meta` | Do not write generated video paths back into `meta.json`. |
| `--dry-run` | Print the capture plan without launching browsers. |

### Project config (`frontmattercode.config.json`)

Place an optional `frontmattercode.config.json` in your project root to configure paths and watermarking:

```json
{
  "examplesDir": "examples",
  "mediaScope": "global",
  "recordingsDir": "public/recordings",
  "screenshotsDir": "public/screenshots",
  "publicRecordingsPrefix": "/recordings",
  "watermark": {
    "name": "Your Name",
    "avatar": "assets/avatar.png"
  }
}
```

---

## Exported utilities

Everything below is exported from `@frontmattercode/react`:

- **Compiler**: `buildPreviewDocument`, `transpileFiles`, `getChangedLineNumbers`
- **Capabilities**: `checkFeatureSupport`, `hasGlobalApiPath`, `normalizeVideo`, `resolveActiveVideo`, `buildIframeAllowAttr`
- **Loaders**: `loadExampleFromGitHub`, `parseGitHubSpec`, `encodePlaygroundState`, `decodePlaygroundState`, `applyEncodedStateToExample`
- **Exporters**: `buildCodePenPayload`, `openInCodePen`, `buildFreeCodeCampMarkdown`
- **Themes**: `THEME_PRESETS`, `themeOverridesToStyle`

---

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks, and guidelines.

## License

Frontmatter Code is licensed under the **MIT License** — see [LICENSE](LICENSE).
