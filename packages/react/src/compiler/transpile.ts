import { transform } from 'sucrase';
import type { PlaygroundFile } from '../types';

export type FileKind =
  | 'html'
  | 'css'
  | 'js'
  | 'jsx'
  | 'ts'
  | 'tsx'
  | 'json'
  | 'svg'
  | 'text'
  | 'other';

export interface TranspileResult {
  importMap: Record<string, string>;
  cssContents: Record<string, string>;
  jsEntries: string[];
  compileError?: string;
}

export function toBase64Utf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function normalizeVirtualPath(path: string): string {
  const cleaned = path.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts: string[] = [];
  for (const segment of cleaned.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  return parts.join('/');
}

export function classifyFile(filename: string): FileKind {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.tsx')) return 'tsx';
  if (lower.endsWith('.ts')) return 'ts';
  if (lower.endsWith('.jsx')) return 'jsx';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'js';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.svg')) return 'svg';
  if (lower.endsWith('.md') || lower.endsWith('.txt')) return 'text';
  return 'other';
}

export function resolveLocalPath(
  fromFile: string,
  specifier: string,
  allFiles: Set<string>,
): string | null {
  if (!specifier.startsWith('.') && !specifier.startsWith('/')) {
    return null;
  }

  const baseDir = fromFile.includes('/')
    ? fromFile.slice(0, fromFile.lastIndexOf('/') + 1)
    : '';

  const candidateBase = specifier.startsWith('/')
    ? normalizeVirtualPath(specifier)
    : normalizeVirtualPath(baseDir + specifier);

  const extensions = [
    '',
    '.ts',
    '.tsx',
    '.js',
    '.jsx',
    '.mjs',
    '.css',
    '.json',
    '.svg',
    '.md',
    '.txt',
  ];
  for (const ext of extensions) {
    const candidate = candidateBase + ext;
    if (allFiles.has(candidate)) {
      return candidate;
    }
  }

  const indexExtensions = ['/index.ts', '/index.tsx', '/index.js', '/index.jsx'];
  for (const ext of indexExtensions) {
    const candidate = candidateBase + ext;
    if (allFiles.has(candidate)) {
      return candidate;
    }
  }

  return null;
}

interface JsToken {
  type: 'ident' | 'string' | 'punct';
  value: string;
  quote?: string;
  start: number;
  end: number;
}

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'throw',
  'case',
  'typeof',
  'void',
  'delete',
  'in',
  'instanceof',
  'new',
  'yield',
  'await',
  'of',
]);

function isIdentStart(ch: number): boolean {
  return (
    (ch >= 65 && ch <= 90) ||
    (ch >= 97 && ch <= 122) ||
    ch === 95 ||
    ch === 36 ||
    ch >= 0x80
  );
}

function isIdentPart(ch: number): boolean {
  return isIdentStart(ch) || (ch >= 48 && ch <= 57);
}

function tokenizeJs(code: string): JsToken[] {
  const tokens: JsToken[] = [];
  const len = code.length;
  let i = 0;
  let canBeRegex = true;
  const templateBraceStack: number[] = [];
  let braceDepth = 0;

  const scanTemplateChunk = (startIdx: number) => {
    let idx = startIdx;
    while (idx < len) {
      const c = code[idx];
      if (c === '\\') {
        idx += 2;
        continue;
      }
      if (c === '`') {
        idx++;
        canBeRegex = false;
        return idx;
      }
      if (c === '$' && code[idx + 1] === '{') {
        templateBraceStack.push(braceDepth);
        braceDepth++;
        canBeRegex = true;
        return idx + 2;
      }
      idx++;
    }
    return idx;
  };

  while (i < len) {
    const ch = code[i];
    const codePt = code.charCodeAt(i);

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      i++;
      continue;
    }

    // Line comment
    if (ch === '/' && code[i + 1] === '/') {
      i += 2;
      while (i < len && code[i] !== '\n') i++;
      continue;
    }

    // Block comment
    if (ch === '/' && code[i + 1] === '*') {
      i += 2;
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      continue;
    }

    // Resume template literal after matching `}` of `${...}`
    if (
      ch === '}' &&
      templateBraceStack.length > 0 &&
      braceDepth - 1 === templateBraceStack[templateBraceStack.length - 1]
    ) {
      templateBraceStack.pop();
      braceDepth--;
      i = scanTemplateChunk(i + 1);
      continue;
    }

    // Template literal start
    if (ch === '`') {
      i = scanTemplateChunk(i + 1);
      continue;
    }

    // String literal
    if (ch === "'" || ch === '"') {
      const quote = ch;
      const start = i;
      i++;
      let val = '';
      while (i < len && code[i] !== quote) {
        if (code[i] === '\\') {
          val += code[i + 1] ?? '';
          i += 2;
        } else {
          val += code[i];
          i++;
        }
      }
      if (i < len) i++;
      tokens.push({ type: 'string', value: val, quote, start, end: i });
      canBeRegex = false;
      continue;
    }

    // Regex literal
    if (ch === '/' && canBeRegex) {
      i++;
      let inClass = false;
      while (i < len) {
        const rc = code[i];
        if (rc === '\\') {
          i += 2;
          continue;
        }
        if (rc === '[') inClass = true;
        else if (rc === ']') inClass = false;
        else if (rc === '/' && !inClass) {
          i++;
          while (i < len && isIdentPart(code.charCodeAt(i))) i++;
          break;
        } else if (rc === '\n') {
          break;
        }
        i++;
      }
      canBeRegex = false;
      continue;
    }

    // Number literal
    if (codePt >= 48 && codePt <= 57) {
      while (i < len && (isIdentPart(code.charCodeAt(i)) || code[i] === '.')) i++;
      canBeRegex = false;
      continue;
    }

    // Identifier or keyword
    if (isIdentStart(codePt)) {
      const start = i;
      i++;
      while (i < len && isIdentPart(code.charCodeAt(i))) i++;
      const value = code.slice(start, i);
      tokens.push({ type: 'ident', value, start, end: i });
      canBeRegex = REGEX_PRECEDING_KEYWORDS.has(value);
      continue;
    }

    // Punctuation
    if (ch === '{') braceDepth++;
    else if (ch === '}' && braceDepth > 0) braceDepth--;

    tokens.push({ type: 'punct', value: ch, start: i, end: i + 1 });
    canBeRegex = ch !== ')' && ch !== ']';
    i++;
  }

  return tokens;
}

function rewriteSpecifiers(
  code: string,
  fromFile: string,
  allFiles: Set<string>,
  bareSpecifiers: Set<string>,
): string {
  const replaceSpecifier = (spec: string): string => {
    if (spec.startsWith('@cf/')) {
      return spec;
    }
    const local = resolveLocalPath(fromFile, spec, allFiles);
    if (local) {
      return `@cf/${local}`;
    }
    if (
      !spec.startsWith('.') &&
      !spec.startsWith('/') &&
      !spec.startsWith('http://') &&
      !spec.startsWith('https://') &&
      !spec.startsWith('data:')
    ) {
      bareSpecifiers.add(spec);
    }
    return spec;
  };

  const tokens = tokenizeJs(code);
  const edits: Array<{ start: number; end: number; replacement: string }> = [];

  const recordStringRewrite = (tok: JsToken) => {
    const nextSpec = replaceSpecifier(tok.value);
    if (nextSpec !== tok.value) {
      const q = tok.quote ?? "'";
      edits.push({
        start: tok.start,
        end: tok.end,
        replacement: `${q}${nextSpec}${q}`,
      });
    }
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const prev = i > 0 ? tokens[i - 1] : undefined;

    // `import ...` or `import(...)` (ignore member access like `obj.import`)
    if (tok.type === 'ident' && tok.value === 'import' && prev?.value !== '.') {
      const next = tokens[i + 1];
      if (!next) continue;

      // `import.meta`
      if (next.type === 'punct' && next.value === '.') continue;

      // Dynamic `import('spec')`
      if (next.type === 'punct' && next.value === '(') {
        const arg = tokens[i + 2];
        if (arg?.type === 'string') {
          recordStringRewrite(arg);
        }
        continue;
      }

      // Side-effect `import 'spec'`
      if (next.type === 'string') {
        recordStringRewrite(next);
        continue;
      }

      // Static `import <clause> from 'spec'`
      let j = i + 1;
      let braces = 0;
      while (j < tokens.length) {
        const cur = tokens[j];
        if (cur.type === 'punct' && cur.value === '{') {
          braces++;
        } else if (cur.type === 'punct' && cur.value === '}') {
          braces--;
          if (braces < 0) break;
        } else if (braces === 0 && cur.type === 'punct' && cur.value === ';') {
          break;
        } else if (
          braces === 0 &&
          cur.type === 'ident' &&
          cur.value === 'from' &&
          tokens[j + 1]?.type === 'string'
        ) {
          recordStringRewrite(tokens[j + 1]);
          i = j + 1;
          break;
        }
        j++;
      }
      continue;
    }

    // `export * [as ns] from 'spec'` or `export { ... } from 'spec'`
    if (tok.type === 'ident' && tok.value === 'export' && prev?.value !== '.') {
      const next = tokens[i + 1];
      if (!next) continue;

      if (next.type === 'punct' && next.value === '*') {
        if (
          tokens[i + 2]?.type === 'ident' &&
          tokens[i + 2]?.value === 'from' &&
          tokens[i + 3]?.type === 'string'
        ) {
          recordStringRewrite(tokens[i + 3]);
          i += 3;
        } else if (
          tokens[i + 2]?.type === 'ident' &&
          tokens[i + 2]?.value === 'as' &&
          tokens[i + 3]?.type === 'ident' &&
          tokens[i + 4]?.type === 'ident' &&
          tokens[i + 4]?.value === 'from' &&
          tokens[i + 5]?.type === 'string'
        ) {
          recordStringRewrite(tokens[i + 5]);
          i += 5;
        }
        continue;
      }

      if (next.type === 'punct' && next.value === '{') {
        let j = i + 2;
        let braces = 1;
        while (j < tokens.length && braces > 0) {
          if (tokens[j].type === 'punct' && tokens[j].value === '{') braces++;
          else if (tokens[j].type === 'punct' && tokens[j].value === '}') braces--;
          j++;
        }
        if (
          braces === 0 &&
          tokens[j]?.type === 'ident' &&
          tokens[j]?.value === 'from' &&
          tokens[j + 1]?.type === 'string'
        ) {
          recordStringRewrite(tokens[j + 1]);
          i = j + 1;
        }
      }
    }
  }

  if (edits.length === 0) return code;

  let result = '';
  let cursor = 0;
  for (const edit of edits) {
    result += code.slice(cursor, edit.start) + edit.replacement;
    cursor = edit.end;
  }
  result += code.slice(cursor);
  return result;
}

function buildCssModule(path: string, css: string): string {
  const payload = JSON.stringify(css);
  const id = JSON.stringify(path);
  return `const id = ${id};
let el = document.querySelector('style[data-cf-css="' + id + '"]');
if (!el) {
  el = document.createElement('style');
  el.setAttribute('data-cf-css', id);
  document.head.appendChild(el);
}
el.textContent = ${payload};
export default ${payload};
`;
}

function mapBarePackageUrl(
  specifier: string,
  dependencies: Record<string, string>,
  hasReact: boolean,
): string {
  const reactVersion = dependencies.react ?? '19';
  if (specifier === 'react' || specifier.startsWith('react/')) {
    const subpath = specifier === 'react' ? '' : specifier.slice('react'.length);
    return `https://esm.sh/react@${reactVersion}${subpath}`;
  }
  if (specifier === 'react-dom' || specifier.startsWith('react-dom/')) {
    const version = dependencies['react-dom'] ?? reactVersion;
    const subpath = specifier === 'react-dom' ? '' : specifier.slice('react-dom'.length);
    return `https://esm.sh/react-dom@${version}${subpath}?deps=react@${reactVersion}`;
  }

  const parts = specifier.startsWith('@')
    ? specifier.split('/').slice(0, 2).join('/')
    : specifier.split('/')[0];
  const subpath = specifier.slice(parts.length);
  const version = dependencies[parts];
  const versionSuffix = version ? `@${version}` : '';
  const reactDomVersion = dependencies['react-dom'] ?? reactVersion;
  const depsQuery = hasReact
    ? `?deps=react@${reactVersion},react-dom@${reactDomVersion}`
    : '';
  return `https://esm.sh/${parts}${versionSuffix}${subpath}${depsQuery}`;
}

export function transpileFiles(
  files: Record<string, PlaygroundFile>,
  dependencies: Record<string, string> = {},
): TranspileResult {
  const normalizedMap: Record<string, PlaygroundFile> = {};
  for (const [rawPath, file] of Object.entries(files)) {
    normalizedMap[normalizeVirtualPath(rawPath)] = file;
  }

  const allFiles = new Set(Object.keys(normalizedMap));
  const importMap: Record<string, string> = {};
  const cssContents: Record<string, string> = {};
  const jsEntries: string[] = [];
  const bareSpecifiers = new Set<string>();

  for (const [path, file] of Object.entries(normalizedMap)) {
    const kind = classifyFile(path);

    if (kind === 'css') {
      cssContents[path] = file.code;
      const cssModuleCode = buildCssModule(path, file.code);
      importMap[`@cf/${path}`] = `data:text/javascript;base64,${toBase64Utf8(cssModuleCode)}`;
      continue;
    }

    if (kind === 'json') {
      const trimmed = file.code.trim();
      if (trimmed) {
        try {
          JSON.parse(trimmed);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return {
            importMap,
            cssContents,
            jsEntries,
            compileError: `${path}: ${message}`,
          };
        }
      }
      const jsonModuleCode = `export default ${trimmed || 'null'};`;
      importMap[`@cf/${path}`] = `data:text/javascript;base64,${toBase64Utf8(jsonModuleCode)}`;
      continue;
    }

    if (kind === 'svg') {
      const dataUri = `data:image/svg+xml;base64,${toBase64Utf8(file.code)}`;
      const svgModuleCode = `export default ${JSON.stringify(dataUri)};`;
      importMap[`@cf/${path}`] = `data:text/javascript;base64,${toBase64Utf8(svgModuleCode)}`;
      continue;
    }

    if (kind === 'text') {
      const textModuleCode = `export default ${JSON.stringify(file.code)};`;
      importMap[`@cf/${path}`] = `data:text/javascript;base64,${toBase64Utf8(textModuleCode)}`;
      continue;
    }

    if (kind === 'js' || kind === 'jsx' || kind === 'ts' || kind === 'tsx') {
      jsEntries.push(path);
      try {
        const transforms: Array<'typescript' | 'jsx'> = ['jsx'];
        if (kind === 'ts' || kind === 'tsx') transforms.unshift('typescript');

        const compiled = transform(file.code, {
          transforms,
          jsxRuntime: 'automatic',
          jsxImportSource: 'react',
          filePath: path,
        }).code;

        if (
          kind === 'tsx' ||
          kind === 'jsx' ||
          compiled.includes('react/jsx-runtime')
        ) {
          bareSpecifiers.add('react');
          bareSpecifiers.add('react/jsx-runtime');
        }

        const rewritten = rewriteSpecifiers(compiled, path, allFiles, bareSpecifiers);
        importMap[`@cf/${path}`] = `data:text/javascript;base64,${toBase64Utf8(rewritten)}`;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          importMap,
          cssContents,
          jsEntries,
          compileError: `${path}: ${message}`,
        };
      }
    }
  }

  const hasReact =
    bareSpecifiers.has('react') ||
    bareSpecifiers.has('react/jsx-runtime') ||
    'react' in dependencies;

  for (const spec of bareSpecifiers) {
    if (!(spec in importMap)) {
      importMap[spec] = mapBarePackageUrl(spec, dependencies, hasReact);
    }
  }

  return {
    importMap,
    cssContents,
    jsEntries,
  };
}
