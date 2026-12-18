import type { CSSProperties } from 'react';
import type { ThemePreset } from '../types';

export const THEME_PRESETS: readonly ThemePreset[] = [
  'dark',
  'light',
  'minimal',
  'brutalist',
] as const;

export function themeOverridesToStyle(
  overrides?: Record<string, string>,
): CSSProperties | undefined {
  if (!overrides) return undefined;
  const style: Record<string, string> = {};
  for (const [key, value] of Object.entries(overrides)) {
    const varName = key.startsWith('--') ? key : `--${key}`;
    style[varName] = value;
  }
  return style as CSSProperties;
}
