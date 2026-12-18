import type {
  ChromeAiApiName,
  PlaygroundExample,
  PlaygroundFile,
  PlaygroundStep,
} from '@codeframe/react';

interface MetaJson {
  title?: string;
  activeFile?: string;
  entryHtml?: string;
  autoRun?: boolean;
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
  }>;
}

const rawModules = import.meta.glob('../../../../examples/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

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
    Object.keys(rawFiles).filter((n) => n !== 'meta.json'),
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

function extractRelativeExamplePaths(): Record<string, string> {
  const out: Record<string, string> = {};
  const marker = '/examples/';
  for (const [fullPath, content] of Object.entries(rawModules)) {
    const idx = fullPath.indexOf(marker);
    if (idx === -1) continue;
    const rel = fullPath.slice(idx + marker.length);
    if (rel) out[rel] = content;
  }
  return out;
}

function buildRegistry(): Record<string, PlaygroundExample> {
  const allRelative = extractRelativeExamplePaths();

  // Discover example roots by locating every directory with a `meta.json`
  const metaRoots = Object.keys(allRelative)
    .filter((rel) => rel.endsWith('/meta.json'))
    .map((rel) => rel.slice(0, -'/meta.json'.length))
    .sort((a, b) => b.length - a.length);

  const buckets: Record<string, Record<string, string>> = {};

  for (const [rel, content] of Object.entries(allRelative)) {
    const matchedRoot = metaRoots.find((root) => rel.startsWith(`${root}/`));
    let exampleId: string;
    let fileRel: string;

    if (matchedRoot) {
      exampleId = matchedRoot;
      fileRel = rel.slice(matchedRoot.length + 1);
    } else {
      const parts = rel.split('/');
      exampleId = parts[0] ?? '';
      fileRel = parts.slice(1).join('/');
    }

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
        };
      });
    }

    const primaryFiles = steps ? steps[0].files : baseFiles;
    const firstVisible = Object.keys(primaryFiles).find(
      (name) => !primaryFiles[name].hidden,
    );

    examples[id] = {
      id,
      title: meta.title ?? id,
      files: primaryFiles,
      activeFile: meta.activeFile ?? firstVisible ?? Object.keys(primaryFiles)[0],
      entryHtml: meta.entryHtml,
      autoRun: meta.autoRun,
      aiApis: meta.aiApis,
      dependencies: meta.dependencies,
      steps,
    };
  }

  return examples;
}

export const BUILTIN_EXAMPLES = buildRegistry();
export const BUILTIN_EXAMPLE_LIST = Object.values(BUILTIN_EXAMPLES);
export const DEFAULT_EXAMPLE_ID =
  'shadow-palette-generator' in BUILTIN_EXAMPLES
    ? 'shadow-palette-generator'
    : 'css-layered-shadows' in BUILTIN_EXAMPLES
      ? 'css-layered-shadows'
      : BUILTIN_EXAMPLE_LIST[0]?.id ?? '';
