import type { PlaygroundExample, PlaygroundFile } from '../types';

function fenceLang(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'js' || ext === 'mjs') return 'javascript';
  if (ext === 'ts') return 'typescript';
  if (ext === 'tsx') return 'tsx';
  if (ext === 'jsx') return 'jsx';
  if (ext === 'css') return 'css';
  if (ext === 'html' || ext === 'htm') return 'html';
  if (ext === 'json') return 'json';
  return '';
}

export function buildFreeCodeCampMarkdown(
  example: PlaygroundExample,
  activeFile: string,
  files: Record<string, PlaygroundFile>,
  liveUrl: string,
): string {
  const file = files[activeFile];
  const lang = fenceLang(activeFile);
  const code = file?.code ?? '';

  return [
    `\`\`\`${lang}`,
    code.trimEnd(),
    '```',
    '',
    `[Run "${example.title}" live in FrontmatterCode](${liveUrl})`,
  ].join('\n');
}
