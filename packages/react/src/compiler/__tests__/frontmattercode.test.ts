import { describe, expect, it } from 'vitest';
import {
  buildIframeAllowAttr,
  checkFeatureSupport,
  resolveActiveVideo,
} from '../../capabilities';
import { parseGitHubSpec } from '../../loaders/github';
import { decodePlaygroundState, encodePlaygroundState } from '../../loaders/urlHash';
import type { PlaygroundFile } from '../../types';
import { buildPreviewDocument } from '../buildDocument';
import { getChangedLineNumbers } from '../diff';

describe('buildPreviewDocument', () => {
  it('compiles vanilla HTML + CSS + JS and inlines CSS', () => {
    const doc = buildPreviewDocument({
      files: {
        'index.html': {
          code: '<!DOCTYPE html><html><head><link rel="stylesheet" href="./styles.css"></head><body><h1>Hi</h1><script type="module" src="./main.js"></script></body></html>',
        },
        'styles.css': { code: 'h1 { color: red; }' },
        'main.js': { code: 'console.log("hello");' },
      },
    });

    expect(doc.compileError).toBeUndefined();
    expect(doc.html).toContain('<style data-cf-css="styles.css">');
    expect(doc.html).toContain('h1 { color: red; }');
    expect(doc.html).toContain("import '@cf/main.js'");
    expect(doc.html).toContain('<script type="importmap">');
  });

  it('rewrites multi-file ES module imports with UTF-8 base64 data URLs', () => {
    const doc = buildPreviewDocument({
      files: {
        'index.html': {
          code: '<html><head></head><body><script type="module" src="./main.js"></script></body></html>',
        },
        'utils.js': { code: 'export const greet = () => "Olá 🌍";' },
        'styles.css': { code: 'body { margin: 0; }' },
        'main.js': {
          code: "import './styles.css';\nimport { greet } from './utils.js';\nconsole.log(greet());",
        },
      },
    });

    expect(doc.compileError).toBeUndefined();
    const match = doc.html.match(/<script type="importmap">\s*([\s\S]*?)\s*<\/script>/);
    expect(match).not.toBeNull();
    const parsed = JSON.parse(match![1]) as { imports: Record<string, string> };
    expect(parsed.imports['@cf/utils.js']).toMatch(/^data:text\/javascript;base64,/);
    expect(parsed.imports['@cf/styles.css']).toMatch(/^data:text\/javascript;base64,/);
    expect(parsed.imports['@cf/main.js']).toMatch(/^data:text\/javascript;base64,/);
  });

  it('preserves trailing side-effect CSS imports and ignores strings/comments with from', () => {
    const doc = buildPreviewDocument({
      files: {
        'theme.css': { code: ':root { --x: 1; }' },
        'app.css': { code: 'body { color: white; }' },
        'main.ts': {
          code: [
            '// import fake from "fake-comment-pkg"',
            'export const label = "loaded from \'fake-string-pkg\'";',
            'export function helper() { return `template from "fake-tpl-pkg"`; }',
            "import './theme.css';",
            "import './app.css';",
          ].join('\n'),
        },
      },
    });

    expect(doc.compileError).toBeUndefined();
    const match = doc.html.match(/<script type="importmap">\s*([\s\S]*?)\s*<\/script>/);
    const parsed = JSON.parse(match![1]) as { imports: Record<string, string> };
    expect(parsed.imports['@cf/theme.css']).toMatch(/^data:text\/javascript;base64,/);
    expect(parsed.imports['@cf/app.css']).toMatch(/^data:text\/javascript;base64,/);
    expect(parsed.imports['fake-comment-pkg']).toBeUndefined();
    expect(parsed.imports['fake-string-pkg']).toBeUndefined();
    expect(parsed.imports['fake-tpl-pkg']).toBeUndefined();
  });

  it('transpiles TSX with Sucrase and pins React peer deps across external esm.sh packages', () => {
    const doc = buildPreviewDocument({
      files: {
        'index.html': {
          code: '<html><head></head><body><div id="root"></div><script type="module" src="./main.tsx"></script></body></html>',
        },
        'App.tsx': {
          code: 'import { useState } from "react"; import { Activity } from "lucide-react"; export function App() { const [n] = useState<number>(1); return <div><Activity />{n}</div>; }',
        },
        'main.tsx': {
          code: 'import { createRoot } from "react-dom/client"; import { App } from "./App"; createRoot(document.getElementById("root")!).render(<App />);',
        },
      },
      dependencies: { react: '19', 'react-dom': '19' },
    });

    expect(doc.compileError).toBeUndefined();
    const match = doc.html.match(/<script type="importmap">\s*([\s\S]*?)\s*<\/script>/);
    const parsed = JSON.parse(match![1]) as { imports: Record<string, string> };
    expect(parsed.imports.react).toContain('https://esm.sh/react@19');
    expect(parsed.imports['react-dom/client']).toContain('https://esm.sh/react-dom@19/client');
    expect(parsed.imports['react/jsx-runtime']).toContain('https://esm.sh/react@19/jsx-runtime');
    expect(parsed.imports['lucide-react']).toContain('?deps=react@19,react-dom@19');
  });

  it('resolves multi-page HTML routes with query/hash strings and reports 404 on missing pages', () => {
    const files: Record<string, PlaygroundFile> = {
      'index.html': { code: '<html><head></head><body>Home</body></html>' },
      'status.html': { code: '<html><head></head><body>Status Board</body></html>' },
    };

    const statusDoc = buildPreviewDocument({
      files,
      entryHtml: 'status.html?region=eu-west-1#top',
    });
    expect(statusDoc.html).toContain('Status Board');
    expect(statusDoc.html).toContain('"search":"?region=eu-west-1"');

    const missingDoc = buildPreviewDocument({
      files,
      entryHtml: 'unknown.html',
    });
    expect(missingDoc.html).toContain('404: unknown.html');
  });

  it('skips the AI bridge unless opted in, and compiles JSX inside .js files', () => {
    const doc = buildPreviewDocument({
      files: {
        'index.html': {
          code: '<html><head></head><body><div id="root"></div><script type="module" src="./main.js"></script></body></html>',
        },
        'main.js': {
          code: 'import { createRoot } from "react-dom/client"; const el = <p>hi</p>; createRoot(document.getElementById("root")).render(el);',
        },
      },
    });
    expect(doc.compileError).toBeUndefined();
    expect(doc.html).not.toContain('__CF_AI_SIMULATED__');
    const match = doc.html.match(/<script type="importmap">\s*([\s\S]*?)\s*<\/script>/);
    const parsed = JSON.parse(match![1]) as { imports: Record<string, string> };
    const jsxImport =
      parsed.imports['react/jsx-runtime'] ?? parsed.imports['react/jsx-dev-runtime'];
    expect(jsxImport).toContain('esm.sh/react@19/jsx-');
  });
});

describe('getChangedLineNumbers', () => {
  it('identifies added and modified 1-based line numbers', () => {
    const prev = ['const a = 1;', 'const b = 2;', 'console.log(a);'].join('\n');
    const next = [
      'const a = 1;',
      'const b = 20;',
      'const c = 3;',
      'console.log(a);',
    ].join('\n');

    const changed = getChangedLineNumbers(prev, next);
    expect(changed.has(1)).toBe(false);
    expect(changed.has(2)).toBe(true);
    expect(changed.has(3)).toBe(true);
    expect(changed.has(4)).toBe(false);
  });
});

describe('loaders', () => {
  it('round-trips Unicode playground state via lz-string hash helpers', () => {
    const payload = {
      title: 'Emoji Demo 🚀',
      activeFile: 'main.js',
      files: {
        'main.js': { code: 'console.log("你好 🌍");' },
      },
    };
    const token = encodePlaygroundState(payload);
    const decoded = decodePlaygroundState(`#code=${token}`);
    expect(decoded).toEqual(payload);
  });

  it('parses short and full GitHub specs', () => {
    expect(parseGitHubSpec('spruce/frontmattercode/examples/react-counter')).toEqual({
      owner: 'spruce',
      repo: 'frontmattercode',
      path: 'examples/react-counter',
    });

    expect(
      parseGitHubSpec(
        'https://github.com/spruce/frontmattercode/tree/main/examples/react-counter',
      ),
    ).toEqual({
      owner: 'spruce',
      repo: 'frontmattercode',
      branch: 'main',
      path: 'examples/react-counter',
    });
  });
});

describe('capabilities and video fallback resolution', () => {
  it('checks shorthand and structured CSS, selector, media, and JS prototype capabilities safely', () => {
    class FakeButton {}
    Object.defineProperty(FakeButton.prototype, 'commandForElement', {
      get() {
        if (!(this instanceof FakeButton)) {
          throw new TypeError('Illegal invocation');
        }
        return null;
      },
    });

    const fakeGlobal = {
      navigator: { gpu: {} },
      document: { startViewTransition: () => {} },
      HTMLButtonElement: FakeButton,
    };

    const cssSupports = (cond: string) =>
      cond === 'anchor-name: --pin' || cond === 'selector(::picker(select))';

    const ok = checkFeatureSupport(
      [
        'navigator.gpu',
        'document.startViewTransition',
        'HTMLButtonElement.prototype.commandForElement',
        'anchor-name: --pin',
        '::picker(select)',
      ],
      undefined,
      { global: fakeGlobal, cssSupports },
    );
    expect(ok.supported).toBe(true);
    expect(ok.missing).toEqual([]);

    const missing = checkFeatureSupport(
      {
        apis: ['navigator.gpu', 'Temporal.Now'],
        css: ['anchor-name: --pin', 'text-box-trim: trim-both'],
        media: ['(dynamic-range: high)'],
      },
      undefined,
      {
        global: fakeGlobal,
        cssSupports,
        matchMedia: () => ({ matches: false }),
      },
    );
    expect(missing.supported).toBe(false);
    expect(missing.missing).toEqual([
      'Temporal.Now',
      'text-box-trim: trim-both',
      '(dynamic-range: high)',
    ]);
  });

  it('resolves per-step video clips, step timestamp ranges, and iframe allow attributes', () => {
    const example = {
      title: 'Demo',
      files: { 'index.html': { code: '<p>hi</p>' } },
      allow: ['web-share', 'xr-spatial-tracking'],
      video: { src: '/recordings/demo/full.mp4', poster: '/recordings/demo/full.jpg' },
      steps: [
        {
          id: 's1',
          title: 'Step 1',
          files: { 'index.html': { code: '<p>1</p>' } },
          videoRange: [0, 4] as [number, number],
        },
        {
          id: 's2',
          title: 'Step 2',
          files: { 'index.html': { code: '<p>2</p>' } },
          video: '/recordings/demo/s2.mp4',
        },
      ],
    };

    expect(buildIframeAllowAttr(example)).toBe(
      'clipboard-write; web-share; xr-spatial-tracking',
    );
    expect(resolveActiveVideo(example, 0)).toEqual({
      video: {
        src: '/recordings/demo/full.mp4',
        fallbackSrc: undefined,
        poster: '/recordings/demo/full.jpg',
        loop: false,
      },
      range: [0, 4],
    });
    expect(resolveActiveVideo(example, 1)).toEqual({
      video: {
        src: '/recordings/demo/s2.mp4',
        loop: false,
      },
      range: undefined,
    });
  });
});
