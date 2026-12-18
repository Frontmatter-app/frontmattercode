import { classifyFile } from '../compiler/transpile';
import type { PlaygroundExample, PlaygroundFile } from '../types';

function extractBodyContent(html: string): string {
  const match = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return (match ? match[1] : html).trim();
}

export function buildCodePenPayload(
  example: PlaygroundExample,
  files: Record<string, PlaygroundFile>,
): Record<string, string> {
  const htmlEntry = files[example.entryHtml ?? 'index.html']?.code ?? '';
  const cssParts: string[] = [];
  const jsParts: string[] = [];

  for (const [name, file] of Object.entries(files)) {
    const kind = classifyFile(name);
    if (kind === 'css') {
      cssParts.push(`/* ${name} */\n${file.code}`);
    } else if (kind === 'js' || kind === 'jsx' || kind === 'ts' || kind === 'tsx') {
      jsParts.push(`// ${name}\n${file.code}`);
    }
  }

  return {
    title: example.title,
    html: extractBodyContent(htmlEntry),
    css: cssParts.join('\n\n'),
    js: jsParts.join('\n\n'),
  };
}

export function openInCodePen(
  example: PlaygroundExample,
  files: Record<string, PlaygroundFile>,
): void {
  const payload = buildCodePenPayload(example, files);
  const form = document.createElement('form');
  form.action = 'https://codepen.io/pen/define';
  form.method = 'POST';
  form.target = '_blank';
  form.style.display = 'none';

  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'data';
  input.value = JSON.stringify(payload);

  form.appendChild(input);
  document.body.appendChild(form);
  form.submit();
  form.remove();
}
