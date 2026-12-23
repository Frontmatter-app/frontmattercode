import {
  type ChromeAiApiName,
  type FeatureRequirement,
  type PlaygroundExample,
  type PlaygroundFile,
  type PlaygroundRecordConfig,
  type PlaygroundStep,
  type PlaygroundStepRecordConfig,
  type PlaygroundVideo,
  normalizeVideo,
} from '@frontmattercode/react';
import rawExampleFiles from 'virtual:frontmattercode-examples';

interface MetaJson {
  title?: string;
  activeFile?: string;
  entryHtml?: string;
  autoRun?: boolean;
  requires?: FeatureRequirement;
  allow?: string | string[];
  video?: string | PlaygroundVideo;
  record?: PlaygroundRecordConfig;
  aiApis?: ChromeAiApiName[];
  hiddenFiles?: string[];
  readOnlyFiles?: string[];
  dependencies?: Record<string, string>;
  steps?: Array<{
    id?: string;
    title?: string;
    activeFile?: string;
    hiddenFiles?: string[];
    readOnlyFiles?: string[];
    video?: string | PlaygroundVideo;
    videoRange?: [number, number?];
    record?: PlaygroundStepRecordConfig;
  }>;
}

const IGNORED_EXAMPLE_FILES =
  /^(meta\.json|article\.md|README\.md|record\.(ts|mts|js|mjs))$/i;

function resolveAssetUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed || /^(https?:|data:|blob:)/i.test(trimmed)) {
    return trimmed || undefined;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = trimmed.replace(/^\.?\//, '');
  return `${normalizedBase}${cleanRel}`;
}

function resolveVideoAssets(
  raw?: string | PlaygroundVideo,
): PlaygroundVideo | undefined {
  const norm = normalizeVideo(raw);
  if (!norm) return undefined;
  const src = resolveAssetUrl(norm.src);
  if (!src) return undefined;
  return {
    ...norm,
    src,
    fallbackSrc: resolveAssetUrl(norm.fallbackSrc),
    poster: resolveAssetUrl(norm.poster),
  };
}

function sortFileNames(names: string[], preferredFirst?: string): string[] {
  const rank = (name: string) => {
    if (/^App\.(tsx|ts|jsx|js)$/i.test(name)) return 0;
    if (preferredFirst && name === preferredFirst) return 1;
    return 2;
  };
  return [...names].sort((a, b) => {
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    const aDepth = a.split('/').length;
    const bDepth = b.split('/').length;
    if (aDepth !== bDepth) return aDepth - bDepth;
    return a.localeCompare(b);
  });
}

function buildFileMap(
  rawFiles: Record<string, string>,
  preferredActiveFile?: string,
  hiddenFiles?: string[],
  readOnlyFiles?: string[],
): Record<string, PlaygroundFile> {
  const hiddenSet = new Set(hiddenFiles ?? []);
  const readOnlySet = new Set(readOnlyFiles ?? []);
  const files: Record<string, PlaygroundFile> = {};
  const orderedNames = sortFileNames(
    Object.keys(rawFiles).filter((n) => !IGNORED_EXAMPLE_FILES.test(n)),
    preferredActiveFile,
  );
  for (const name of orderedNames) {
    files[name] = {
      code: rawFiles[name],
      hidden: hiddenSet.has(name),
      readOnly: readOnlySet.has(name),
    };
  }
  return files;
}

const STARTER_EXAMPLE: PlaygroundExample = {
  id: 'starter',
  title: 'FrontmatterCode Starter',
  activeFile: 'main.js',
  files: {
    'index.html': {
      code: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <button id="btn" type="button">Count: 0</button>
    <script type="module" src="./main.js"></script>
  </body>
</html>
`,
    },
    'styles.css': {
      code: `html, body {
  height: 100%;
  margin: 0;
  display: grid;
  place-items: center;
  background: #f8fafc;
  font-family: ui-sans-serif, system-ui, sans-serif;
}

button {
  padding: 10px 18px;
  border-radius: 8px;
  border: 1.5px solid #0f172a;
  background: #ffffff;
  color: #0f172a;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
`,
    },
    'main.js': {
      code: `const btn = document.getElementById('btn');
let count = 0;

btn.addEventListener('click', () => {
  count += 1;
  btn.textContent = \`Count: \${count}\`;
});
`,
    },
  },
};

function buildRegistry(): Record<string, PlaygroundExample> {
  const allRelative = rawExampleFiles;
  if (Object.keys(allRelative).length === 0) {
    return { starter: STARTER_EXAMPLE };
  }

  const metaRoots = Object.keys(allRelative)
    .filter((rel) => rel === 'meta.json' || rel.endsWith('/meta.json'))
    .map((rel) =>
      rel === 'meta.json' ? '.' : rel.slice(0, -'/meta.json'.length),
    )
    .sort((a, b) => b.length - a.length);

  const buckets: Record<string, Record<string, string>> = {};

  for (const [rel, content] of Object.entries(allRelative)) {
    const matchedRoot = metaRoots.find((root) =>
      root === '.' ? true : rel.startsWith(`${root}/`),
    );
    if (!matchedRoot) continue;

    const exampleId = matchedRoot === '.' ? 'default' : matchedRoot;
    const fileRel =
      matchedRoot === '.' ? rel : rel.slice(matchedRoot.length + 1);

    if (!exampleId || !fileRel) continue;
    buckets[exampleId] ??= {};
    buckets[exampleId][fileRel] = content;
  }

  const examples: Record<string, PlaygroundExample> = {};
  const sortedIds = Object.keys(buckets).sort();

  for (const id of sortedIds) {
    const tree = buckets[id];
    const meta: MetaJson = tree['meta.json']
      ? (JSON.parse(tree['meta.json']) as MetaJson)
      : {};

    const baseRaw: Record<string, string> = {};
    const stepRaw: Record<string, Record<string, string>> = {};

    for (const [relPath, code] of Object.entries(tree)) {
      if (relPath.startsWith('steps/')) {
        const rest = relPath.slice('steps/'.length);
        const slash = rest.indexOf('/');
        if (slash !== -1) {
          const folder = rest.slice(0, slash);
          const fileName = rest.slice(slash + 1);
          stepRaw[folder] ??= {};
          stepRaw[folder][fileName] = code;
        }
      } else {
        baseRaw[relPath] = code;
      }
    }

    const baseFiles = buildFileMap(
      baseRaw,
      meta.activeFile,
      meta.hiddenFiles,
      meta.readOnlyFiles,
    );
    const stepFolders = Object.keys(stepRaw).sort();
    let steps: PlaygroundStep[] | undefined;

    if (stepFolders.length > 0) {
      steps = stepFolders.map((folder, index) => {
        const stepMeta = meta.steps?.[index];
        const merged = { ...baseRaw, ...stepRaw[folder] };
        const stepActive = stepMeta?.activeFile ?? meta.activeFile;
        const files = buildFileMap(
          merged,
          stepActive,
          stepMeta?.hiddenFiles ?? meta.hiddenFiles,
          stepMeta?.readOnlyFiles ?? meta.readOnlyFiles,
        );
        return {
          id: stepMeta?.id ?? folder,
          title: stepMeta?.title ?? folder,
          files,
          activeFile: stepActive,
          video: resolveVideoAssets(stepMeta?.video),
          videoRange: stepMeta?.videoRange,
          record: stepMeta?.record,
        };
      });
    }

    const primaryFiles = steps ? steps[0].files : baseFiles;
    if (Object.keys(primaryFiles).length === 0) continue;

    const firstVisible = Object.keys(primaryFiles).find(
      (name) => !primaryFiles[name].hidden,
    );

    examples[id] = {
      id,
      title: meta.title ?? id,
      files: primaryFiles,
      activeFile:
        meta.activeFile ?? firstVisible ?? Object.keys(primaryFiles)[0],
      entryHtml: meta.entryHtml,
      autoRun: meta.autoRun,
      requires: meta.requires,
      allow: meta.allow,
      video: resolveVideoAssets(meta.video),
      record: meta.record,
      aiApis: meta.aiApis,
      dependencies: meta.dependencies,
      steps,
    };
  }

  return Object.keys(examples).length > 0
    ? examples
    : { starter: STARTER_EXAMPLE };
}

export const BUILTIN_EXAMPLES = buildRegistry();
export const BUILTIN_EXAMPLE_LIST = Object.values(BUILTIN_EXAMPLES);
export const DEFAULT_EXAMPLE_ID = BUILTIN_EXAMPLE_LIST[0]?.id ?? 'starter';
