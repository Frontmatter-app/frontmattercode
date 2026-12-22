import { ArrowLeft, ArrowRight, Film, Play, RotateCw } from 'lucide-react';
import {
  type FormEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ConsoleEntry, PlaygroundVideo } from '../types';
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
  iframeAllow?: string;
  video?: PlaygroundVideo;
  videoRange?: [number, number?];
  showingVideo?: boolean;
  canToggleVideo?: boolean;
  onToggleVideo?: (view: 'live' | 'video') => void;
  showConsole?: boolean;
  consoleEntries: ConsoleEntry[];
  consoleOpen: boolean;
  onConsoleOpenChange: (open: boolean) => void;
  onClearConsole: () => void;
}

const AI_ALLOW_ATTR =
  'language-model; summarizer; translator; language-detector; writer; rewriter; proofreader; clipboard-write';

function inferVideoMime(url: string): string | undefined {
  const clean = url.split(/[?#]/)[0]?.toLowerCase() ?? '';
  if (clean.endsWith('.webm')) return 'video/webm';
  if (clean.endsWith('.mp4') || clean.endsWith('.m4v')) return 'video/mp4';
  if (clean.endsWith('.mov')) return 'video/quicktime';
  return undefined;
}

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
  iframeAllow,
  video,
  videoRange,
  showingVideo = false,
  canToggleVideo = false,
  onToggleVideo,
  showConsole = false,
  consoleEntries,
  consoleOpen,
  onConsoleOpenChange,
  onClearConsole,
}: MiniBrowserProps) {
  const [urlInput, setUrlInput] = useState(`/${currentPath}`);
  const [resizingConsole, setResizingConsole] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setUrlInput(`/${currentPath}`);
  }, [currentPath]);

  const rangeStart = videoRange?.[0];
  const rangeEnd = videoRange?.[1];
  const shouldLoop = video?.loop !== false;

  useEffect(() => {
    if (!showingVideo || !video) return;
    const el = videoRef.current;
    if (!el) return;

    const applyStart = () => {
      if (rangeStart !== undefined && Math.abs(el.currentTime - rangeStart) > 0.15) {
        el.currentTime = rangeStart;
      }
      void el.play().catch(() => {});
    };

    if (el.readyState >= 1) {
      applyStart();
    } else {
      el.addEventListener('loadedmetadata', applyStart, { once: true });
      return () => el.removeEventListener('loadedmetadata', applyStart);
    }
  }, [showingVideo, video, rangeStart, rangeEnd]);

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || rangeEnd === undefined) return;
    if (el.currentTime >= rangeEnd) {
      if (shouldLoop) {
        el.currentTime = rangeStart ?? 0;
        void el.play().catch(() => {});
      } else {
        el.pause();
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput
      .trim()
      .replace(/^https?:\/\/[^/]+\/?/i, '')
      .replace(/^\/+/, '');
    onNavigate(cleaned || 'index.html');
  };

  const resolvedAllow =
    iframeAllow ?? (allowBrowserAi ? AI_ALLOW_ATTR : 'clipboard-write');

  return (
    <div
      className="cf-pane cf-browser-pane"
      data-resizing-console={resizingConsole}
    >
      {showAddressBar && !showingVideo && (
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

      {compileError && !showingVideo && (
        <div className="cf-compile-error">{compileError}</div>
      )}

      <div className="cf-viewport-stage">
        {showingVideo && video ? (
          <div className="cf-video-wrap">
            <video
              ref={videoRef}
              key={`${video.src}|${video.fallbackSrc ?? ''}`}
              className="cf-video"
              poster={video.poster}
              playsInline
              muted
              autoPlay
              controls
              loop={shouldLoop && rangeEnd === undefined}
              onTimeUpdate={rangeEnd !== undefined ? handleTimeUpdate : undefined}
            >
              <source src={video.src} type={inferVideoMime(video.src)} />
              {video.fallbackSrc && (
                <source
                  src={video.fallbackSrc}
                  type={inferVideoMime(video.fallbackSrc)}
                />
              )}
            </video>
          </div>
        ) : (
          <div className="cf-iframe-wrap">
            <iframe
              ref={iframeRef}
              key={reloadKey}
              className="cf-iframe"
              title="Frontmatter Code Preview"
              srcDoc={srcDoc}
              allow={resolvedAllow}
            />
          </div>
        )}

        {canToggleVideo && video && onToggleVideo && (
          <button
            type="button"
            className="cf-floating-preview-toggle"
            data-mode={showingVideo ? 'video' : 'live'}
            onClick={() => onToggleVideo(showingVideo ? 'live' : 'video')}
            aria-label={showingVideo ? 'Switch to live preview' : 'Switch to video'}
          >
            {showingVideo ? (
              <>
                <Play size={11} />
                <span>Live</span>
              </>
            ) : (
              <>
                <Film size={11} />
                <span>Video</span>
              </>
            )}
          </button>
        )}
      </div>

      {showConsole && !showingVideo && (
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
