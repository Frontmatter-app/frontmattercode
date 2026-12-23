import type { PlaygroundFile } from '../types';
import {
  classifyFile,
  normalizeVirtualPath,
  resolveLocalPath,
  transpileFiles,
} from './transpile';

export interface BuildDocumentOptions {
  files: Record<string, PlaygroundFile>;
  entryHtml?: string;
  dependencies?: Record<string, string>;
}

export interface BuiltDocument {
  html: string;
  compileError?: string;
}

function escapeScriptBody(js: string): string {
  return js.replace(/<\/script>/gi, '<\\/script>');
}

function parseVirtualRoute(rawRoute: string): {
  pathname: string;
  search: string;
  hash: string;
} {
  const hashIdx = rawRoute.indexOf('#');
  const hash = hashIdx !== -1 ? rawRoute.slice(hashIdx) : '';
  const withoutHash = hashIdx !== -1 ? rawRoute.slice(0, hashIdx) : rawRoute;
  const queryIdx = withoutHash.indexOf('?');
  const search = queryIdx !== -1 ? withoutHash.slice(queryIdx) : '';
  const rawPath = queryIdx !== -1 ? withoutHash.slice(0, queryIdx) : withoutHash;
  const pathname = normalizeVirtualPath(rawPath || 'index.html') || 'index.html';
  return { pathname, search, hash };
}

function getRuntimeBridgeScript(route: {
  pathname: string;
  search: string;
  hash: string;
}): string {
  const locationJson = JSON.stringify({
    pathname: `/${route.pathname}`,
    search: route.search,
    hash: route.hash,
    href: `https://frontmattercode.local/${route.pathname}${route.search}${route.hash}`,
  });
  return `(function () {
  window.__CF_LOCATION__ = ${locationJson};

  function safeFormat(val, depth) {
    if (depth === undefined) depth = 0;
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (typeof val === 'string') return val;
    if (typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (val instanceof Error) return val.stack || val.name + ': ' + val.message;
    if (typeof val === 'function') return '[Function ' + (val.name || 'anonymous') + ']';
    if (depth > 2) return '[Object]';
    try {
      if (Array.isArray(val)) {
        return '[' + val.map((item) => safeFormat(item, depth + 1)).join(', ') + ']';
      }
      if (typeof HTMLElement !== 'undefined' && val instanceof HTMLElement) {
        return '<' + val.tagName.toLowerCase() + (val.id ? '#' + val.id : '') + '>';
      }
      const seen = new WeakSet();
      return JSON.stringify(
        val,
        function (_k, v) {
          if (typeof v === 'object' && v !== null) {
            if (seen.has(v)) return '[Circular]';
            seen.add(v);
          }
          return v;
        },
        2
      );
    } catch (_) {
      return String(val);
    }
  }

  function post(type, payload) {
    try {
      window.parent.postMessage(Object.assign({ type: type }, payload), '*');
    } catch (_) {}
  }

  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    const orig = console[level].bind(console);
    console[level] = function () {
      const args = Array.prototype.slice.call(arguments).map(function (a) {
        return safeFormat(a, 0);
      });
      post('cf:console', { level: level, args: args });
      return orig.apply(console, arguments);
    };
  });

  const origClear = console.clear.bind(console);
  console.clear = function () {
    post('cf:console-clear', {});
    return origClear();
  };

  window.addEventListener('error', function (evt) {
    const msg = evt.message || 'Runtime Error';
    post('cf:error', {
      message: msg,
      stack: evt.error && evt.error.stack ? evt.error.stack : '',
    });
  });

  window.addEventListener('unhandledrejection', function (evt) {
    const reason = evt.reason;
    const msg = reason instanceof Error ? reason.message : safeFormat(reason, 0);
    post('cf:error', {
      message: 'Unhandled Promise Rejection: ' + msg,
      stack: reason instanceof Error && reason.stack ? reason.stack : '',
    });
  });

  window.addEventListener('contextmenu', function (evt) {
    evt.preventDefault();
    post('cf:contextmenu', {
      clientX: evt.clientX,
      clientY: evt.clientY,
    });
  });

  document.addEventListener('click', function (evt) {
    const target = evt.target && evt.target.closest ? evt.target.closest('a[href]') : null;
    if (!target) return;
    const href = target.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http://') || href.startsWith('https://')) {
      return;
    }
    evt.preventDefault();
    post('cf:navigate', { path: href });
  });
})();`;
}

function defaultHtmlTemplate(entryScriptPath?: string): string {
  const scriptTag = entryScriptPath
    ? `\n    <script type="module" src="./${entryScriptPath}"></script>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>FrontmatterCode Preview</title>
  </head>
  <body>
    <div id="root"></div>${scriptTag}
  </body>
</html>`;
}

function pickEntryScript(jsEntries: string[]): string | undefined {
  const preferred = ['main.tsx', 'main.ts', 'main.jsx', 'main.js', 'index.tsx', 'index.ts', 'index.js', 'App.tsx', 'app.js'];
  for (const name of preferred) {
    if (jsEntries.includes(name)) return name;
  }
  return jsEntries[0];
}

export function buildPreviewDocument(options: BuildDocumentOptions): BuiltDocument {
  const normalizedFiles: Record<string, PlaygroundFile> = {};
  for (const [k, v] of Object.entries(options.files)) {
    normalizedFiles[normalizeVirtualPath(k)] = v;
  }

  const transpiled = transpileFiles(normalizedFiles, options.dependencies);
  if (transpiled.compileError) {
    const errorHtml = `<!DOCTYPE html>
<html><body style="margin:0;padding:16px;font-family:monospace;background:#181014;color:#fca5a5;">
<strong>Compile Error</strong>
<pre style="white-space:pre-wrap;margin-top:8px;">${transpiled.compileError
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')}</pre>
</body></html>`;
    return {
      html: errorHtml,
      compileError: transpiled.compileError,
    };
  }

  const route = parseVirtualRoute(options.entryHtml ?? 'index.html');
  const entryHtmlName = route.pathname;
  const allFileNames = new Set(Object.keys(normalizedFiles));

  let htmlSource: string;
  if (normalizedFiles[entryHtmlName]) {
    htmlSource = normalizedFiles[entryHtmlName].code;
  } else if (entryHtmlName === 'index.html') {
    htmlSource = defaultHtmlTemplate(pickEntryScript(transpiled.jsEntries));
  } else {
    htmlSource = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;font-family:system-ui,sans-serif;background:#0f141d;color:#e6edf7;">
  <div style="font-family:monospace;font-size:13px;color:#f87171;margin-bottom:12px;">404: ${entryHtmlName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')}</div>
  <a href="./index.html" style="color:#38bdf8;font-size:13px;">index.html</a>
</body></html>`;
  }

  // Inline local <link rel="stylesheet" href="..."> tags
  htmlSource = htmlSource.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
    (fullTag, href: string) => {
      const resolved =
        resolveLocalPath(
          entryHtmlName,
          href.startsWith('.') || href.startsWith('/') ? href : `./${href}`,
          allFileNames,
        ) ?? normalizeVirtualPath(href.replace(/^\.\//, ''));
      if (resolved in transpiled.cssContents) {
        return `<style data-cf-css="${resolved}">\n${transpiled.cssContents[resolved]}\n</style>`;
      }
      return fullTag;
    },
  );

  // Also inject any local CSS not explicitly linked if using auto-generated template
  if (!normalizedFiles[entryHtmlName] && entryHtmlName === 'index.html') {
    const autoStyles = Object.entries(transpiled.cssContents)
      .map(([name, css]) => `<style data-cf-css="${name}">\n${css}\n</style>`)
      .join('\n');
    if (autoStyles) {
      htmlSource = htmlSource.replace('</head>', `${autoStyles}\n</head>`);
    }
  }

  // Rewrite local <script src="..."> to module imports from the importmap
  htmlSource = htmlSource.replace(
    /<script\b([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
    (fullTag, _before: string, src: string) => {
      if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
        return fullTag;
      }
      const resolved =
        resolveLocalPath(
          entryHtmlName,
          src.startsWith('.') || src.startsWith('/') ? src : `./${src}`,
          allFileNames,
        ) ?? normalizeVirtualPath(src.replace(/^\.\//, ''));
      const kind = classifyFile(resolved);
      if (kind === 'js' || kind === 'jsx' || kind === 'ts' || kind === 'tsx') {
        return `<script type="module">import '@cf/${resolved}';</script>`;
      }
      return fullTag;
    },
  );

  const importMapJson = JSON.stringify({ imports: transpiled.importMap }, null, 2);
  const headInjections = [
    `<script type="importmap">\n${importMapJson}\n</script>`,
    `<script>${escapeScriptBody(getRuntimeBridgeScript(route))}</script>`,
  ].join('\n');

  if (/<head[^>]*>/i.test(htmlSource)) {
    htmlSource = htmlSource.replace(/<head([^>]*)>/i, `<head$1>\n${headInjections}`);
  } else {
    htmlSource = `${headInjections}\n${htmlSource}`;
  }

  return { html: htmlSource };
}
