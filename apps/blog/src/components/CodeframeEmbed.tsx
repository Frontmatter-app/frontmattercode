import { ExternalLink } from 'lucide-react';

export interface CodeframeEmbedProps {
  serverOrigin: string;
  example: string;
  theme: 'light' | 'dark';
  height?: number;
  step?: string;
  steps?: boolean;
  tabs?: 'auto' | boolean;
  addressBar?: 'auto' | boolean;
  console?: boolean | 'open';
  lines?: boolean;
  layout?: 'split' | 'stacked' | 'editor' | 'preview';
  split?: number;
}

const AI_PERMISSIONS =
  'language-model; summarizer; translator; language-detector; writer; rewriter; proofreader; clipboard-write';

export function CodeframeEmbed({
  serverOrigin,
  example,
  theme,
  height = 380,
  step,
  steps,
  tabs,
  addressBar,
  console: consoleFlag,
  lines,
  layout,
  split,
}: CodeframeEmbedProps) {
  const base = serverOrigin.replace(/\/+$/, '');
  const params = new URLSearchParams();

  params.set('theme', theme);
  params.set('accent', theme === 'light' ? '4f46e5' : '38bdf8');

  if (step) params.set('step', step);
  if (steps === false) params.set('steps', '0');
  if (tabs === true) params.set('tabs', '1');
  else if (tabs === false) params.set('tabs', '0');

  if (addressBar === true) params.set('addressBar', '1');
  else if (addressBar === false) params.set('addressBar', '0');

  if (consoleFlag === 'open') params.set('console', 'open');
  else if (consoleFlag === true) params.set('console', '1');

  if (lines === false) params.set('lines', '0');
  if (layout && layout !== 'split') params.set('layout', layout);
  if (split) params.set('split', String(split));

  const query = params.toString();
  const src = `${base}/embed/${example}${query ? `?${query}` : ''}`;
  const displayPath = `/embed/${example}${query ? `?${query}` : ''}`;

  return (
    <figure className="embed-breakout">
      <div className="embed-frame-shell" style={{ height: `${height}px` }}>
        <iframe
          src={src}
          title={example}
          className="embed-iframe"
          loading="lazy"
          allow={AI_PERMISSIONS}
        />
      </div>
      <figcaption className="embed-meta">
        <code>{displayPath}</code>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="embed-open"
          title="Open standalone embed"
        >
          <ExternalLink size={12} />
        </a>
      </figcaption>
    </figure>
  );
}
