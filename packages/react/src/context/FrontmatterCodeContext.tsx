import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  buildIframeAllowAttr,
  checkFeatureSupport,
  resolveActiveVideo,
} from '../capabilities';
import { buildPreviewDocument } from '../compiler/buildDocument';
import { getChangedLineNumbers } from '../compiler/diff';
import { classifyFile, normalizeVirtualPath } from '../compiler/transpile';
import { openInCodePen } from '../exporters/codepen';
import { buildFreeCodeCampMarkdown } from '../exporters/markdown';
import { encodePlaygroundState } from '../loaders/urlHash';
import type {
  ConsoleEntry,
  PlaygroundExample,
  PlaygroundFile,
  PlaygroundStep,
  PlaygroundVideo,
  PreviewRenderMode,
  ThemePreset,
} from '../types';

function cloneFiles(
  files: Record<string, PlaygroundFile>,
): Record<string, PlaygroundFile> {
  const out: Record<string, PlaygroundFile> = {};
  for (const [key, val] of Object.entries(files)) {
    out[key] = { ...val };
  }
  return out;
}

function pickInitialFile(
  files: Record<string, PlaygroundFile>,
  preferred?: string,
): string {
  if (preferred && files[preferred]) return preferred;
  const visible = Object.keys(files).find((name) => !files[name].hidden);
  return visible ?? Object.keys(files)[0] ?? 'index.html';
}

function resolveStepIndex(
  steps: PlaygroundStep[] | undefined,
  stepSpec?: number | string,
): number {
  if (!steps || steps.length === 0 || stepSpec === undefined) return 0;
  if (typeof stepSpec === 'number') {
    return Math.min(steps.length - 1, Math.max(0, stepSpec));
  }
  const trimmed = stepSpec.trim();
  if (!trimmed) return 0;
  const byId = steps.findIndex((s) => s.id === trimmed);
  if (byId !== -1) return byId;
  const num = Number(trimmed);
  if (Number.isInteger(num) && num >= 1 && num <= steps.length) {
    return num - 1;
  }
  return 0;
}

async function formatCodeWithPrettier(
  filename: string,
  code: string,
): Promise<string> {
  const kind = classifyFile(filename);
  const prettier = await import('prettier/standalone');

  if (kind === 'html') {
    const htmlPlugin = await import('prettier/plugins/html');
    return prettier.format(code, {
      parser: 'html',
      plugins: [htmlPlugin.default],
    });
  }
  if (kind === 'css') {
    const cssPlugin = await import('prettier/plugins/postcss');
    return prettier.format(code, {
      parser: 'css',
      plugins: [cssPlugin.default],
    });
  }
  if (kind === 'ts' || kind === 'tsx') {
    const [tsPlugin, estreePlugin] = await Promise.all([
      import('prettier/plugins/typescript'),
      import('prettier/plugins/estree'),
    ]);
    return prettier.format(code, {
      parser: 'typescript',
      plugins: [tsPlugin.default, estreePlugin.default],
    });
  }
  if (kind === 'js' || kind === 'jsx') {
    const [babelPlugin, estreePlugin] = await Promise.all([
      import('prettier/plugins/babel'),
      import('prettier/plugins/estree'),
    ]);
    return prettier.format(code, {
      parser: 'babel',
      plugins: [babelPlugin.default, estreePlugin.default],
    });
  }

  return code;
}

export interface FrontmatterCodeContextValue {
  example: PlaygroundExample;
  steps?: PlaygroundStep[];
  activeStepIndex: number;
  selectStep: (index: number) => void;
  files: Record<string, PlaygroundFile>;
  initialFiles: Record<string, PlaygroundFile>;
  activeFile: string;
  setActiveFile: (filename: string) => void;
  updateActiveFile: (code: string) => void;
  createFile: (filename: string) => void;
  deleteFile: (filename: string) => void;
  showHidden: boolean;
  toggleHidden: () => void;
  diffLines?: Set<number>;
  isDirty: boolean;
  htmlPageCount: number;
  visibleFileCount: number;
  builtHtml: string;
  compileError?: string;
  reloadKey: number;
  run: () => void;
  format: () => Promise<void>;
  reset: () => void;
  theme: ThemePreset;
  setTheme: (theme: ThemePreset) => void;
  currentPath: string;
  canGoBack: boolean;
  canGoForward: boolean;
  goBack: () => void;
  goForward: () => void;
  reloadPreview: () => void;
  navigateTo: (path: string) => void;
  hasAiApis: boolean;
  iframeAllow: string;
  isFeatureSupported: boolean;
  missingFeatures: string[];
  activeVideo?: PlaygroundVideo;
  activeVideoRange?: [number, number?];
  previewMode: PreviewRenderMode;
  showingVideo: boolean;
  setPreviewView: (view: 'live' | 'video') => void;
  consoleEntries: ConsoleEntry[];
  consoleOpen: boolean;
  setConsoleOpen: (open: boolean) => void;
  toggleConsole: () => void;
  clearConsole: () => void;
  copyShareUrl: () => Promise<void>;
  copyMarkdown: () => Promise<void>;
  exportCodePen: () => void;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
}

const FrontmatterCodeContext = createContext<FrontmatterCodeContextValue | null>(null);

export function useFrontmatterCode(): FrontmatterCodeContextValue {
  const ctx = useContext(FrontmatterCodeContext);
  if (!ctx) {
    throw new Error('useFrontmatterCode must be used inside <FrontmatterCodeProvider>');
  }
  return ctx;
}

export interface FrontmatterCodeProviderProps {
  example: PlaygroundExample;
  theme?: ThemePreset;
  onThemeChange?: (theme: ThemePreset) => void;
  previewMode?: PreviewRenderMode;
  initialStep?: number | string;
  onStepChange?: (stepIndex: number, stepId: string) => void;
  onFilesChange?: (files: Record<string, PlaygroundFile>) => void;
  children: ReactNode;
}

export function FrontmatterCodeProvider({
  example,
  theme: controlledTheme,
  onThemeChange,
  previewMode = 'auto',
  initialStep,
  onStepChange,
  onFilesChange,
  children,
}: FrontmatterCodeProviderProps) {
  const steps = example.steps;
  const [activeStepIndex, setActiveStepIndex] = useState(() =>
    resolveStepIndex(steps, initialStep),
  );

  const initialFiles = useMemo(() => {
    if (steps && steps[activeStepIndex]) {
      return steps[activeStepIndex].files;
    }
    return example.files;
  }, [example.files, steps, activeStepIndex]);

  const initialActiveFile = useMemo(() => {
    const stepPreferred = steps?.[activeStepIndex]?.activeFile;
    return pickInitialFile(initialFiles, stepPreferred ?? example.activeFile);
  }, [initialFiles, steps, activeStepIndex, example.activeFile]);

  const [files, setFiles] = useState<Record<string, PlaygroundFile>>(() =>
    cloneFiles(initialFiles),
  );
  const [committedFiles, setCommittedFiles] = useState<
    Record<string, PlaygroundFile>
  >(() => cloneFiles(initialFiles));
  const [activeFile, setActiveFile] = useState<string>(initialActiveFile);
  const [showHidden, setShowHidden] = useState(false);

  const [theme, setThemeState] = useState<ThemePreset>(
    controlledTheme ?? 'dark',
  );
  const autoRun = example.autoRun ?? true;

  const entryHtml = example.entryHtml ?? 'index.html';
  const [navHistory, setNavHistory] = useState<string[]>([entryHtml]);
  const [navIndex, setNavIndex] = useState(0);
  const currentPath = navHistory[navIndex] ?? entryHtml;

  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [previewOverride, setPreviewOverride] = useState<
    'live' | 'video' | null
  >(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (controlledTheme) setThemeState(controlledTheme);
  }, [controlledTheme]);

  useEffect(() => {
    setActiveStepIndex(resolveStepIndex(example.steps, initialStep));
    setPreviewOverride(null);
  }, [example, initialStep]);

  useEffect(() => {
    setPreviewOverride(null);
  }, [previewMode]);

  useEffect(() => {
    const next = cloneFiles(initialFiles);
    setFiles(next);
    setCommittedFiles(next);
    setActiveFile(initialActiveFile);
    setNavHistory([example.entryHtml ?? 'index.html']);
    setNavIndex(0);
    setConsoleEntries([]);
    setReloadKey((k) => k + 1);
  }, [initialFiles, initialActiveFile, example.entryHtml]);

  useEffect(() => {
    if (!autoRun) return;
    const timer = setTimeout(() => {
      setCommittedFiles(cloneFiles(files));
    }, 220);
    return () => clearTimeout(timer);
  }, [files, autoRun]);

  const navigateTo = useCallback(
    (path: string) => {
      const cleaned =
        path.replace(/^\.\//, '').replace(/^\/+/, '') || entryHtml;
      setNavHistory((prev) => {
        const sliced = prev.slice(0, navIndex + 1);
        return [...sliced, cleaned];
      });
      setNavIndex((i) => i + 1);
    },
    [entryHtml, navIndex],
  );

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (
        iframeRef.current?.contentWindow &&
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }
      const data = event.data;
      if (!data || typeof data.type !== 'string' || !data.type.startsWith('cf:')) {
        return;
      }

      if (data.type === 'cf:console') {
        const entry: ConsoleEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          level: data.level ?? 'log',
          args: Array.isArray(data.args) ? data.args : [String(data.args)],
          timestamp: Date.now(),
        };
        setConsoleEntries((prev) => [...prev.slice(-199), entry]);
      } else if (data.type === 'cf:console-clear') {
        setConsoleEntries([]);
      } else if (data.type === 'cf:error') {
        const entry: ConsoleEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          level: 'error',
          args: [data.message ?? 'Runtime Error'],
          timestamp: Date.now(),
        };
        setConsoleEntries((prev) => [...prev.slice(-199), entry]);
      } else if (data.type === 'cf:navigate' && typeof data.path === 'string') {
        navigateTo(data.path);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [navigateTo]);

  const hasAiApis = Boolean(example.aiApis && example.aiApis.length > 0);
  const iframeAllow = useMemo(() => buildIframeAllowAttr(example), [example]);

  const capabilitySupport = useMemo(
    () => checkFeatureSupport(example.requires, example.aiApis),
    [example.requires, example.aiApis],
  );

  const resolvedVideo = useMemo(
    () => resolveActiveVideo(example, activeStepIndex),
    [example, activeStepIndex],
  );

  const showingVideo = useMemo(() => {
    if (!resolvedVideo) return false;
    if (previewOverride !== null) return previewOverride === 'video';
    if (previewMode === 'video') return true;
    if (previewMode === 'live') return false;
    return !capabilitySupport.supported;
  }, [resolvedVideo, previewOverride, previewMode, capabilitySupport.supported]);

  const built = useMemo(
    () =>
      buildPreviewDocument({
        files: committedFiles,
        entryHtml: currentPath,
        dependencies: example.dependencies,
      }),
    [committedFiles, currentPath, example.dependencies],
  );

  const diffLines = useMemo(() => {
    const manual = files[activeFile]?.highlightLines;
    const stepDiff =
      steps && activeStepIndex > 0
        ? getChangedLineNumbers(
            steps[activeStepIndex - 1]?.files[activeFile]?.code,
            files[activeFile]?.code ?? '',
          )
        : undefined;

    if (!manual?.length) return stepDiff;
    const merged = new Set<number>(stepDiff ?? []);
    for (const line of manual) merged.add(line);
    return merged;
  }, [steps, activeStepIndex, activeFile, files]);

  const isDirty = useMemo(() => {
    const keys = new Set([...Object.keys(initialFiles), ...Object.keys(files)]);
    for (const key of keys) {
      if (initialFiles[key]?.code !== files[key]?.code) return true;
    }
    return false;
  }, [initialFiles, files]);

  const { visibleFileCount, htmlPageCount } = useMemo(() => {
    let visible = 0;
    let htmlCount = 0;
    for (const [name, f] of Object.entries(files)) {
      if (!f.hidden) visible++;
      if (classifyFile(name) === 'html') htmlCount++;
    }
    return { visibleFileCount: visible, htmlPageCount: htmlCount };
  }, [files]);

  const updateActiveFile = useCallback(
    (nextCode: string) => {
      setFiles((prev) => {
        const updated = {
          ...prev,
          [activeFile]: {
            ...prev[activeFile],
            code: nextCode,
          },
        };
        onFilesChange?.(updated);
        return updated;
      });
    },
    [activeFile, onFilesChange],
  );

  const run = useCallback(() => {
    setConsoleEntries([]);
    setCommittedFiles(cloneFiles(files));
    setReloadKey((k) => k + 1);
  }, [files]);

  const format = useCallback(async () => {
    const current = files[activeFile];
    if (!current || current.readOnly) return;
    try {
      const formatted = await formatCodeWithPrettier(activeFile, current.code);
      setFiles((prev) => {
        const updated = {
          ...prev,
          [activeFile]: { ...prev[activeFile], code: formatted },
        };
        onFilesChange?.(updated);
        return updated;
      });
    } catch {
      // Ignore incomplete syntax while typing
    }
  }, [activeFile, files, onFilesChange]);

  const reset = useCallback(() => {
    const clean = cloneFiles(initialFiles);
    setFiles(clean);
    setCommittedFiles(clean);
    if (!(activeFile in clean)) {
      setActiveFile(initialActiveFile);
    }
    setConsoleEntries([]);
    setReloadKey((k) => k + 1);
    onFilesChange?.(clean);
  }, [initialFiles, activeFile, initialActiveFile, onFilesChange]);

  const selectStep = useCallback(
    (index: number) => {
      setActiveStepIndex(index);
      const stepId = steps?.[index]?.id ?? String(index + 1);
      onStepChange?.(index, stepId);
    },
    [steps, onStepChange],
  );

  const setTheme = useCallback(
    (nextTheme: ThemePreset) => {
      setThemeState(nextTheme);
      onThemeChange?.(nextTheme);
    },
    [onThemeChange],
  );

  const createFile = useCallback(
    (rawName: string) => {
      const normalized = normalizeVirtualPath(rawName);
      if (!normalized || files[normalized]) return;
      const kind = classifyFile(normalized);
      const starter = kind === 'json' ? '{\n  \n}\n' : '';
      setFiles((prev) => {
        const updated = { ...prev, [normalized]: { code: starter } };
        onFilesChange?.(updated);
        return updated;
      });
      setActiveFile(normalized);
    },
    [files, onFilesChange],
  );

  const deleteFile = useCallback(
    (name: string) => {
      if (name in initialFiles) return;
      setFiles((prev) => {
        const updated = { ...prev };
        delete updated[name];
        onFilesChange?.(updated);
        if (activeFile === name) {
          setActiveFile(pickInitialFile(updated, example.activeFile));
        }
        return updated;
      });
    },
    [initialFiles, activeFile, example.activeFile, onFilesChange],
  );

  const buildShareUrl = useCallback(() => {
    const encoded = encodePlaygroundState({
      title: example.title,
      activeFile,
      files,
    });
    const url = new URL(window.location.href);
    url.hash = `code=${encoded}`;
    return url.toString();
  }, [example.title, activeFile, files]);

  const copyShareUrl = useCallback(async () => {
    await navigator.clipboard.writeText(buildShareUrl());
  }, [buildShareUrl]);

  const copyMarkdown = useCallback(async () => {
    const md = buildFreeCodeCampMarkdown(
      example,
      activeFile,
      files,
      buildShareUrl(),
    );
    await navigator.clipboard.writeText(md);
  }, [example, activeFile, files, buildShareUrl]);

  const exportCodePen = useCallback(() => {
    openInCodePen(example, files);
  }, [example, files]);

  const value: FrontmatterCodeContextValue = {
    example,
    steps,
    activeStepIndex,
    selectStep,
    files,
    initialFiles,
    activeFile,
    setActiveFile,
    updateActiveFile,
    createFile,
    deleteFile,
    showHidden,
    toggleHidden: () => setShowHidden((s) => !s),
    diffLines,
    isDirty,
    htmlPageCount,
    visibleFileCount,
    builtHtml: built.html,
    compileError: built.compileError,
    reloadKey,
    run,
    format,
    reset,
    theme,
    setTheme,
    currentPath,
    canGoBack: navIndex > 0,
    canGoForward: navIndex < navHistory.length - 1,
    goBack: () => setNavIndex((i) => Math.max(0, i - 1)),
    goForward: () => setNavIndex((i) => Math.min(navHistory.length - 1, i + 1)),
    reloadPreview: () => {
      setConsoleEntries([]);
      setReloadKey((k) => k + 1);
    },
    navigateTo,
    hasAiApis,
    iframeAllow,
    isFeatureSupported: capabilitySupport.supported,
    missingFeatures: capabilitySupport.missing,
    activeVideo: resolvedVideo?.video,
    activeVideoRange: resolvedVideo?.range,
    previewMode,
    showingVideo,
    setPreviewView: (view) => setPreviewOverride(view),
    consoleEntries,
    consoleOpen,
    setConsoleOpen,
    toggleConsole: () => setConsoleOpen((o) => !o),
    clearConsole: () => setConsoleEntries([]),
    copyShareUrl,
    copyMarkdown,
    exportCodePen,
    iframeRef,
  };

  return (
    <FrontmatterCodeContext.Provider value={value}>
      {children}
    </FrontmatterCodeContext.Provider>
  );
}
