import type {
  ChromeAiApiName,
  FeatureRequirement,
  FeatureRequirementObject,
  PlaygroundExample,
  PlaygroundVideo,
} from './types';

const AI_API_GLOBALS: Record<ChromeAiApiName, string[]> = {
  'language-model': ['LanguageModel', 'ai.languageModel'],
  summarizer: ['Summarizer', 'ai.summarizer'],
  translator: ['Translator', 'ai.translator'],
  'language-detector': ['LanguageDetector', 'ai.languageDetector'],
  writer: ['Writer', 'ai.writer'],
  rewriter: ['Rewriter', 'ai.rewriter'],
  proofreader: ['Proofreader', 'ai.proofreader'],
};

const ALL_AI_PERMISSIONS: ChromeAiApiName[] = [
  'language-model',
  'summarizer',
  'translator',
  'language-detector',
  'writer',
  'rewriter',
  'proofreader',
];

export interface CapabilityCheckEnv {
  global?: unknown;
  cssSupports?: (conditionText: string) => boolean;
  matchMedia?: (query: string) => { matches: boolean };
}

export interface CapabilitySupportResult {
  hasRequirements: boolean;
  supported: boolean;
  missing: string[];
}

function getPropertyDescriptorDeep(
  target: object,
  prop: string,
): PropertyDescriptor | undefined {
  let cursor: object | null = target;
  while (cursor) {
    const desc = Object.getOwnPropertyDescriptor(cursor, prop);
    if (desc) return desc;
    cursor = Object.getPrototypeOf(cursor);
  }
  return undefined;
}

export function hasGlobalApiPath(path: string, root?: unknown): boolean {
  const globalRoot =
    root !== undefined
      ? root
      : typeof globalThis !== 'undefined'
        ? globalThis
        : undefined;
  if (globalRoot == null) return false;

  const segments = path
    .trim()
    .replace(/^(window|self|globalThis)\./, '')
    .split('.')
    .filter(Boolean);
  if (segments.length === 0) return true;

  let current: unknown = globalRoot;
  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i];
    if (
      current == null ||
      (typeof current !== 'object' && typeof current !== 'function')
    ) {
      return false;
    }
    try {
      current = (current as Record<string, unknown>)[seg];
    } catch {
      return false;
    }
  }

  if (
    current == null ||
    (typeof current !== 'object' && typeof current !== 'function')
  ) {
    return false;
  }

  const last = segments[segments.length - 1];
  const targetObj = Object(current) as object;
  if (!(last in targetObj)) return false;

  const parentSeg = segments.length >= 2 ? segments[segments.length - 2] : '';
  const desc = getPropertyDescriptorDeep(targetObj, last);

  // Avoid invoking WebIDL getters directly on `.prototype` (throws Illegal invocation)
  if (parentSeg === 'prototype' && desc && typeof desc.get === 'function') {
    return true;
  }

  try {
    const val = (current as Record<string, unknown>)[last];
    return val !== undefined && val !== null;
  } catch {
    return Boolean(desc);
  }
}

function normalizeRequirements(
  requires?: FeatureRequirement,
): Required<FeatureRequirementObject> {
  const out: Required<FeatureRequirementObject> = {
    apis: [],
    css: [],
    selector: [],
    media: [],
  };

  if (!requires) return out;

  if (Array.isArray(requires)) {
    for (const raw of requires) {
      const item = raw.trim();
      if (!item) continue;
      if (/^selector\s*\(/i.test(item)) {
        out.css.push(item);
      } else if (item.startsWith(':')) {
        out.selector.push(item);
      } else if (item.includes(':')) {
        out.css.push(item);
      } else {
        out.apis.push(item);
      }
    }
    return out;
  }

  if (requires.apis) out.apis.push(...requires.apis);
  if (requires.css) out.css.push(...requires.css);
  if (requires.selector) out.selector.push(...requires.selector);
  if (requires.media) out.media.push(...requires.media);
  return out;
}

export function checkFeatureSupport(
  requires?: FeatureRequirement,
  aiApis?: ChromeAiApiName[],
  env?: CapabilityCheckEnv,
): CapabilitySupportResult {
  const normalized = normalizeRequirements(requires);
  const hasLegacyAi = Boolean(aiApis && aiApis.length > 0);
  const hasExplicit =
    normalized.apis.length > 0 ||
    normalized.css.length > 0 ||
    normalized.selector.length > 0 ||
    normalized.media.length > 0;

  if (!hasExplicit && !hasLegacyAi) {
    return { hasRequirements: false, supported: true, missing: [] };
  }

  const root =
    env && 'global' in env
      ? env.global
      : typeof globalThis !== 'undefined'
        ? globalThis
        : undefined;

  const cssSupports =
    env?.cssSupports ??
    (typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
      ? CSS.supports.bind(CSS)
      : undefined);

  const matchMediaFn =
    env?.matchMedia ??
    (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia.bind(window)
      : undefined);

  const missing: string[] = [];

  for (const api of normalized.apis) {
    if (!hasGlobalApiPath(api, root)) {
      missing.push(api);
    }
  }

  if (aiApis) {
    for (const aiName of aiApis) {
      const candidates = AI_API_GLOBALS[aiName] ?? [aiName];
      const ok = candidates.some((candidate) => hasGlobalApiPath(candidate, root));
      if (!ok) {
        missing.push(candidates[0]);
      }
    }
  }

  for (const rule of normalized.css) {
    if (!cssSupports) {
      missing.push(rule);
      continue;
    }
    try {
      if (!cssSupports(rule)) missing.push(rule);
    } catch {
      missing.push(rule);
    }
  }

  for (const sel of normalized.selector) {
    const cond = /^selector\s*\(/i.test(sel.trim())
      ? sel.trim()
      : `selector(${sel.trim()})`;
    if (!cssSupports) {
      missing.push(sel);
      continue;
    }
    try {
      if (!cssSupports(cond)) missing.push(sel);
    } catch {
      missing.push(sel);
    }
  }

  for (const query of normalized.media) {
    if (!matchMediaFn || !matchMediaFn(query).matches) {
      missing.push(query);
    }
  }

  return {
    hasRequirements: true,
    supported: missing.length === 0,
    missing,
  };
}

export function normalizeVideo(
  video?: string | PlaygroundVideo,
): PlaygroundVideo | undefined {
  if (!video) return undefined;
  if (typeof video === 'string') {
    const trimmed = video.trim();
    return trimmed ? { src: trimmed, loop: false } : undefined;
  }
  if (!video.src?.trim()) return undefined;
  return {
    ...video,
    src: video.src.trim(),
    fallbackSrc: video.fallbackSrc?.trim() || undefined,
    poster: video.poster?.trim() || undefined,
    loop: video.loop ?? false,
  };
}

export interface ActiveVideoResolution {
  video: PlaygroundVideo;
  range?: [number, number?];
}

export function resolveActiveVideo(
  example: PlaygroundExample,
  activeStepIndex: number,
): ActiveVideoResolution | undefined {
  const step = example.steps?.[activeStepIndex];
  const stepVideo = normalizeVideo(step?.video);
  if (stepVideo) {
    return { video: stepVideo, range: step?.videoRange };
  }
  const rootVideo = normalizeVideo(example.video);
  if (rootVideo) {
    return { video: rootVideo, range: step?.videoRange };
  }
  return undefined;
}

export function buildIframeAllowAttr(example: PlaygroundExample): string {
  const tokens = new Set<string>(['clipboard-write']);

  if (typeof example.allow === 'string') {
    for (const part of example.allow.split(';')) {
      const cleaned = part.trim();
      if (cleaned) tokens.add(cleaned);
    }
  } else if (Array.isArray(example.allow)) {
    for (const part of example.allow) {
      const cleaned = part.trim();
      if (cleaned) tokens.add(cleaned);
    }
  }

  if (example.aiApis && example.aiApis.length > 0) {
    for (const perm of ALL_AI_PERMISSIONS) {
      tokens.add(perm);
    }
  }

  return Array.from(tokens).join('; ');
}
