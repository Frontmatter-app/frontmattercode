import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type { PlaygroundExample, PlaygroundFile } from '../types';

export interface EncodedPlaygroundPayload {
  title?: string;
  activeFile?: string;
  files: Record<string, PlaygroundFile>;
}

export function encodePlaygroundState(payload: EncodedPlaygroundPayload): string {
  return compressToEncodedURIComponent(JSON.stringify(payload));
}

export function decodePlaygroundState(hashOrToken: string): EncodedPlaygroundPayload | null {
  try {
    const token = hashOrToken.startsWith('#code=')
      ? hashOrToken.slice('#code='.length)
      : hashOrToken.startsWith('code=')
        ? hashOrToken.slice('code='.length)
        : hashOrToken;
    if (!token) return null;
    const raw = decompressFromEncodedURIComponent(token);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EncodedPlaygroundPayload;
    if (!parsed || typeof parsed.files !== 'object' || parsed.files === null) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function applyEncodedStateToExample(
  base: PlaygroundExample,
  encoded: EncodedPlaygroundPayload,
): PlaygroundExample {
  return {
    ...base,
    title: encoded.title ?? base.title,
    activeFile: encoded.activeFile ?? base.activeFile,
    files: encoded.files,
  };
}
