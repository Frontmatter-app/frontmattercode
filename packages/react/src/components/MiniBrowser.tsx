import { ArrowLeft, ArrowRight, RotateCw } from 'lucide-react';
import { type FormEvent, type RefObject, useEffect, useState } from 'react';
import type { ConsoleEntry } from '../types';
import { ConsoleDrawer } from './ConsoleDrawer';

export interface MiniBrowserProps {
  iframeRef?: RefObject<HTMLIFrameElement | null>;
  srcDoc: string;
  compileError?: string;
  reloadKey: number;
  currentPath: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onNavigate: (path: string) => void;
  showAddressBar?: boolean;
  allowBrowserAi?: boolean;
  showConsole?: boolean;
  consoleEntries: ConsoleEntry[];
  consoleOpen: boolean;
  onConsoleOpenChange: (open: boolean) => void;
  onClearConsole: () => void;
}

const AI_ALLOW_ATTR =
  'language-model; summarizer; translator; language-detector; writer; rewriter; proofreader; clipboard-write';

export function MiniBrowser({
  iframeRef,
  srcDoc,
  compileError,
  reloadKey,
  currentPath,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  onReload,
  onNavigate,
  showAddressBar = false,
  allowBrowserAi = false,
  showConsole = false,
  consoleEntries,
  consoleOpen,
  onConsoleOpenChange,
  onClearConsole,
}: MiniBrowserProps) {
  const [urlInput, setUrlInput] = useState(`/${currentPath}`);
  const [resizingConsole, setResizingConsole] = useState(false);

  useEffect(() => {
    setUrlInput(`/${currentPath}`);
  }, [currentPath]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput
      .trim()
      .replace(/^https?:\/\/[^/]+\/?/i, '')
      .replace(/^\/+/, '');
    onNavigate(cleaned || 'index.html');
  };

  return (
    <div
      className="cf-pane cf-browser-pane"
      data-resizing-console={resizingConsole}
    >
      {showAddressBar && (
        <div className="cf-browser-bar">
          <div className="cf-browser-nav">
            <button
              type="button"
              className="cf-quiet-btn cf-btn-icon"
              onClick={onBack}
              disabled={!canGoBack}
              title="Back"
              aria-label="Back"
            >
              <ArrowLeft size={13} />
            </button>
            <button
              type="button"
              className="cf-quiet-btn cf-btn-icon"
              onClick={onForward}
              disabled={!canGoForward}
              title="Forward"
              aria-label="Forward"
            >
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              className="cf-quiet-btn cf-btn-icon"
              onClick={onReload}
              title="Reload"
              aria-label="Reload"
            >
              <RotateCw size={12} />
            </button>
          </div>

          <form className="cf-url-form" onSubmit={handleSubmit}>
            <input
              type="text"
              className="cf-url-input"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              aria-label="Preview path"
            />
          </form>

        </div>
      )}

      {compileError && <div className="cf-compile-error">{compileError}</div>}

      <div className="cf-viewport-stage">
        <div className="cf-iframe-wrap">
          <iframe
            ref={iframeRef}
            key={reloadKey}
            className="cf-iframe"
            title="Codeframe Preview"
            srcDoc={srcDoc}
            allow={allowBrowserAi ? AI_ALLOW_ATTR : 'clipboard-write'}
          />
        </div>
      </div>

      {showConsole && (
        <ConsoleDrawer
          entries={consoleEntries}
          open={consoleOpen}
          onOpenChange={onConsoleOpenChange}
          onClear={onClearConsole}
          onDraggingChange={setResizingConsole}
        />
      )}
    </div>
  );
}
