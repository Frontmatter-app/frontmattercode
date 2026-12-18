import type {
  ChromeAiApiName,
  PlaygroundExample,
  PlaygroundFile,
  PlaygroundStep,
} from '../types';

export interface ParsedGitHubSpec {
  owner: string;
  repo: string;
  branch?: string;
  path: string;
}

interface GitHubContentItem {
  name: string;
  path: string;
  type: 'file' | 'dir';
  download_url: string | null;
}

interface MetaJsonStep {
  id?: string;
  title?: string;
  activeFile?: string;
  hiddenFiles?: string[];
  readOnlyFiles?: string[];
}

interface MetaJson {
  title?: string;
  activeFile?: string;
  entryHtml?: string;
  autoRun?: boolean;
  aiApis?: ChromeAiApiName[];
  hiddenFiles?: string[];
  readOnlyFiles?: string[];
  dependencies?: Record<string, string>;
  steps?: MetaJsonStep[];
}

export function parseGitHubSpec(spec: string): ParsedGitHubSpec {
  const trimmed = spec.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('Empty GitHub spec');
  }

  let cleaned = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    const url = new URL(trimmed);
    if (!url.hostname.endsWith('github.com')) {
      throw new Error(`Unsupported GitHub host: ${url.hostname}`);
    }
    cleaned = url.pathname.replace(/^\/+/, '');
  }

  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length < 2) {
    throw new Error(`Invalid GitHub spec: "${spec}". Expected owner/repo[/path].`);
  }

  const [owner, repo, ...rest] = parts;
  if (rest[0] === 'tree' || rest[0] === 'blob') {
    const branch = rest[1];
    const path = rest.slice(2).join('/');
    return { owner, repo, branch, path };
  }

  return {
    owner,
    repo,
    path: rest.join('/'),
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) {
    throw new Error(`GitHub request failed (${res.status}): ${url}`);
  }
  return (await res.json()) as T;
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch raw file (${res.status}): ${url}`);
  }
  return await res.text();
}

async function collectFiles(
  owner: string,
  repo: string,
  dirPath: string,
  branch: string | undefined,
  prefix: string,
  depth: number,
  out: Record<string, string>,
): Promise<void> {
  const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : '';
  const encodedPath = dirPath
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${refQuery}`;
  const items = await fetchJson<GitHubContentItem | GitHubContentItem[]>(apiUrl);
  const list = Array.isArray(items) ? items : [items];

  await Promise.all(
    list.map(async (item) => {
      const relName = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.type === 'file' && item.download_url) {
        out[relName] = await fetchText(item.download_url);
      } else if (item.type === 'dir' && depth < 5) {
        await collectFiles(owner, repo, item.path, branch, relName, depth + 1, out);
      }
    }),
  );
}

function applyFileMeta(
  rawFiles: Record<string, string>,
  hiddenFiles?: string[],
  readOnlyFiles?: string[],
): Record<string, PlaygroundFile> {
  const hiddenSet = new Set(hiddenFiles ?? []);
  const readOnlySet = new Set(readOnlyFiles ?? []);
  const result: Record<string, PlaygroundFile> = {};
  for (const [name, code] of Object.entries(rawFiles)) {
    if (name === 'meta.json') continue;
    result[name] = {
      code,
      hidden: hiddenSet.has(name),
      readOnly: readOnlySet.has(name),
    };
  }
  return result;
}

export async function loadExampleFromGitHub(spec: string): Promise<PlaygroundExample> {
  const parsed = parseGitHubSpec(spec);
  const rawTree: Record<string, string> = {};
  await collectFiles(
    parsed.owner,
    parsed.repo,
    parsed.path,
    parsed.branch,
    '',
    0,
    rawTree,
  );

  let meta: MetaJson = {};
  if (rawTree['meta.json']) {
    meta = JSON.parse(rawTree['meta.json']) as MetaJson;
  }

  // Detect `steps/<stepDir>/...` convention if present
  const stepBuckets: Record<string, Record<string, string>> = {};
  const baseRawFiles: Record<string, string> = {};

  for (const [path, content] of Object.entries(rawTree)) {
    if (path.startsWith('steps/')) {
      const rest = path.slice('steps/'.length);
      const slash = rest.indexOf('/');
      if (slash !== -1) {
        const stepFolder = rest.slice(0, slash);
        const fileName = rest.slice(slash + 1);
        stepBuckets[stepFolder] ??= {};
        stepBuckets[stepFolder][fileName] = content;
      }
    } else {
      baseRawFiles[path] = content;
    }
  }

  const baseFiles = applyFileMeta(baseRawFiles, meta.hiddenFiles, meta.readOnlyFiles);
  const stepFolders = Object.keys(stepBuckets).sort();
  let steps: PlaygroundStep[] | undefined;

  if (stepFolders.length > 0) {
    steps = stepFolders.map((folder, index) => {
      const stepMeta = meta.steps?.[index];
      const mergedRaw = { ...baseRawFiles, ...stepBuckets[folder] };
      const stepFiles = applyFileMeta(
        mergedRaw,
        stepMeta?.hiddenFiles ?? meta.hiddenFiles,
        stepMeta?.readOnlyFiles ?? meta.readOnlyFiles,
      );
      return {
        id: stepMeta?.id ?? folder,
        title: stepMeta?.title ?? folder,
        files: stepFiles,
        activeFile: stepMeta?.activeFile ?? meta.activeFile,
      };
    });
  }

  const fallbackTitle =
    parsed.path.split('/').filter(Boolean).pop() ?? `${parsed.owner}/${parsed.repo}`;

  const primaryFiles = steps ? steps[0].files : baseFiles;
  const visibleFileNames = Object.keys(primaryFiles).filter(
    (name) => !primaryFiles[name].hidden,
  );

  return {
    id: `gh:${parsed.owner}/${parsed.repo}/${parsed.path}`,
    title: meta.title ?? fallbackTitle,
    files: primaryFiles,
    activeFile: meta.activeFile ?? visibleFileNames[0] ?? Object.keys(primaryFiles)[0],
    entryHtml: meta.entryHtml,
    autoRun: meta.autoRun,
    aiApis: meta.aiApis,
    dependencies: meta.dependencies,
    steps,
  };
}
