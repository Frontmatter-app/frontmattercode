import {
  FrontmatterCode,
  type FrontmatterCodeFeatures,
  type PlaygroundExample,
  type PlaygroundLayout,
  type PreviewRenderMode,
  THEME_PRESETS,
  type ThemePreset,
  applyEncodedStateToExample,
  decodePlaygroundState,
  loadExampleFromGitHub,
} from '@frontmattercode/react';
import '@frontmattercode/react/styles.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';
import {
  BUILTIN_EXAMPLES,
  BUILTIN_EXAMPLE_LIST,
  DEFAULT_EXAMPLE_ID,
} from './examples/registry';

function parseTriState(val: string | null): 'auto' | boolean | undefined {
  if (val === '1' || val === 'true') return true;
  if (val === '0' || val === 'false') return false;
  if (val === 'auto') return 'auto';
  return undefined;
}

function parseBool(val: string | null, fallback: boolean): boolean {
  if (val === '1' || val === 'true') return true;
  if (val === '0' || val === 'false') return false;
  return fallback;
}

function parseConsoleFlag(val: string | null): boolean | 'open' {
  if (val === 'open') return 'open';
  if (val === '1' || val === 'true') return true;
  return false;
}

function parsePreviewMode(
  previewVal: string | null,
  videoVal: string | null,
): PreviewRenderMode {
  if (previewVal === 'live' || previewVal === 'video' || previewVal === 'auto') {
    return previewVal;
  }
  if (videoVal === '1' || videoVal === 'true') return 'video';
  if (videoVal === '0' || videoVal === 'false') return 'live';
  return 'auto';
}

function appPathname(): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  let pathname = window.location.pathname;
  if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
    pathname = pathname.slice(base.length) || '/';
  }
  return pathname.replace(/\/+$/, '') || '/';
}

function parseRouteAndParams() {
  const pathname = appPathname();
  const isEmbedPath = pathname.startsWith('/embed/');
  const pathExampleId = isEmbedPath
    ? decodeURIComponent(pathname.slice('/embed/'.length))
    : null;

  const params = new URLSearchParams(window.location.search);
  const rawExample = pathExampleId || params.get('example');
  const ghParam = params.get('gh') ?? '';
  const step = params.get('step') ?? undefined;
  const themeParam = params.get('theme') as ThemePreset | null;
  const layoutParam = params.get('layout') as PlaygroundLayout | null;
  const splitParam = Number(params.get('split'));
  const accentParam = params.get('accent');

  const embed = isEmbedPath || params.get('embed') === '1';

  const features: FrontmatterCodeFeatures = {
    tabs: parseTriState(params.get('tabs')) ?? 'auto',
    steps: parseBool(params.get('steps'), true),
    addressBar:
      parseTriState(params.get('addressBar') ?? params.get('browser')) ?? 'auto',
    console: parseConsoleFlag(params.get('console')),
    previewMode: parsePreviewMode(params.get('preview'), params.get('video')),
    lineNumbers: parseBool(params.get('lines'), true),
    format: parseBool(params.get('format'), false),
    export: parseBool(params.get('export'), false),
    fileManagement: parseBool(params.get('files'), false),
  };

  const layout: PlaygroundLayout =
    layoutParam === 'split' ||
    layoutParam === 'stacked' ||
    layoutParam === 'editor' ||
    layoutParam === 'preview'
      ? layoutParam
      : 'split';

  return {
    exampleId:
      rawExample && rawExample in BUILTIN_EXAMPLES
        ? rawExample
        : DEFAULT_EXAMPLE_ID,
    ghSpec: ghParam,
    step,
    theme:
      themeParam && THEME_PRESETS.includes(themeParam) ? themeParam : 'dark',
    layout,
    defaultSplit:
      Number.isFinite(splitParam) && splitParam >= 18 && splitParam <= 82
        ? splitParam
        : 52,
    accent: accentParam
      ? accentParam.startsWith('#')
        ? accentParam
        : `#${accentParam}`
      : undefined,
    embed,
    features,
  };
}

export function App() {
  const initial = useMemo(() => parseRouteAndParams(), []);
  const [remoteExample, setRemoteExample] = useState<PlaygroundExample | null>(
    null,
  );
  const [ghError, setGhError] = useState<string | null>(null);
  const loadGitHub = useCallback(async (spec: string) => {
    const trimmed = spec.trim();
    if (!trimmed) return;
    setGhError(null);
    try {
      const loaded = await loadExampleFromGitHub(trimmed);
      setRemoteExample(loaded);
    } catch (err) {
      setGhError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    if (initial.ghSpec) {
      void loadGitHub(initial.ghSpec);
    }
  }, [initial.ghSpec, loadGitHub]);

  const activeExample = useMemo(() => {
    const base =
      remoteExample ??
      BUILTIN_EXAMPLES[initial.exampleId] ??
      BUILTIN_EXAMPLE_LIST[0];
    if (!base) return null;
    const encoded = decodePlaygroundState(window.location.hash);
    return encoded ? applyEncodedStateToExample(base, encoded) : base;
  }, [remoteExample, initial.exampleId]);

  const themeOverrides = useMemo(
    () => (initial.accent ? { '--cf-accent': initial.accent } : undefined),
    [initial.accent],
  );

  if (!activeExample) {
    return (
      <div className="cf-root app-shell" data-cf-theme={initial.theme}>
        <div className="app-error">No examples loaded in registry.</div>
      </div>
    );
  }

  return (
    <>
      {ghError && <div className="app-error">{ghError}</div>}
      <FrontmatterCode
        className="cf-embed-fill"
        example={activeExample}
        features={initial.features}
        theme={initial.theme}
        themeOverrides={themeOverrides}
        layout={initial.layout}
        defaultSplit={initial.defaultSplit}
        initialStep={initial.step}
        height="100vh"
      />
    </>
  );
}
