import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useCodeframe } from '../context/CodeframeContext';
import { THEME_PRESETS } from '../themes';
import type { PlaygroundLayout, ThemePreset } from '../types';
import { CodeEditor } from './CodeEditor';
import { ConsoleDrawer } from './ConsoleDrawer';
import { FileTabs } from './FileTabs';
import { MiniBrowser } from './MiniBrowser';

export interface CodeframeStepsProps {
  showSteps?: boolean;
  showThemeSelector?: boolean;
}

export function CodeframeSteps({
  showSteps = true,
  showThemeSelector = false,
}: CodeframeStepsProps) {
  const { steps, activeStepIndex, selectStep, theme, setTheme } = useCodeframe();
  const hasVisibleSteps = Boolean(showSteps && steps && steps.length > 0);
  if (!hasVisibleSteps && !showThemeSelector) return null;

  return (
    <div className="cf-steps-bar">
      {hasVisibleSteps && steps ? (
        <div className="cf-steps" role="tablist" aria-label="Steps">
          {steps.map((step, index) => (
            <button
              key={step.id}
              type="button"
              role="tab"
              aria-selected={activeStepIndex === index}
              data-active={activeStepIndex === index}
              className="cf-step-btn"
              onClick={() => selectStep(index)}
            >
              <span className="cf-step-index">{index + 1}</span>
              <span>{step.title}</span>
            </button>
          ))}
        </div>
      ) : (
        <div />
      )}

      {showThemeSelector && (
        <select
          className="cf-select"
          value={theme}
          onChange={(e) => setTheme(e.target.value as ThemePreset)}
          aria-label="Theme"
        >
          {THEME_PRESETS.map((preset) => (
            <option key={preset} value={preset}>
              {preset[0].toUpperCase() + preset.slice(1)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export interface CodeframeTabsProps {
  mode?: 'auto' | boolean;
  fileManagement?: boolean;
  format?: boolean;
  exportMenu?: boolean;
}

export function CodeframeTabs({
  mode = 'auto',
  fileManagement = false,
  format: showFormat = false,
  exportMenu = false,
}: CodeframeTabsProps) {
  const {
    files,
    initialFiles,
    activeFile,
    setActiveFile,
    showHidden,
    toggleHidden,
    visibleFileCount,
    isDirty,
    createFile,
    deleteFile,
    reset,
    format,
    copyShareUrl,
    exportCodePen,
    copyMarkdown,
  } = useCodeframe();

  const shouldRender =
    mode === true ||
    (mode === 'auto' &&
      (visibleFileCount > 1 || fileManagement || showFormat || exportMenu));

  if (!shouldRender) return null;

  return (
    <FileTabs
      files={files}
      initialFiles={initialFiles}
      activeFile={activeFile}
      showHidden={showHidden}
      allowFileManagement={fileManagement}
      isDirty={isDirty}
      showFormat={showFormat}
      showExport={exportMenu}
      onSelectFile={setActiveFile}
      onToggleHidden={toggleHidden}
      onCreateFile={createFile}
      onDeleteFile={deleteFile}
      onReset={reset}
      onFormat={format}
      onCopyShareUrl={copyShareUrl}
      onOpenCodePen={exportCodePen}
      onCopyMarkdown={copyMarkdown}
    />
  );
}

export interface CodeframeEditorProps {
  lineNumbers?: boolean;
  floatingReset?: boolean;
}

export function CodeframeEditor({
  lineNumbers = true,
  floatingReset = true,
}: CodeframeEditorProps) {
  const {
    files,
    activeFile,
    diffLines,
    isDirty,
    updateActiveFile,
    run,
    format,
    reset,
  } = useCodeframe();

  const activeData = files[activeFile] ?? { code: '' };

  return (
    <CodeEditor
      filename={activeFile}
      code={activeData.code}
      readOnly={activeData.readOnly}
      showLineNumbers={lineNumbers}
      diffLines={diffLines}
      floatingReset={floatingReset && isDirty}
      onReset={reset}
      onChange={updateActiveFile}
      onRunShortcut={run}
      onFormatShortcut={format}
    />
  );
}

export interface CodeframePreviewProps {
  addressBar?: 'auto' | boolean;
  console?: boolean | 'open';
}

export function CodeframePreview({
  addressBar = 'auto',
  console: consoleFeature = false,
}: CodeframePreviewProps) {
  const {
    iframeRef,
    builtHtml,
    compileError,
    reloadKey,
    currentPath,
    canGoBack,
    canGoForward,
    goBack,
    goForward,
    reloadPreview,
    navigateTo,
    htmlPageCount,
    hasAiApis,
    iframeAllow,
    activeVideo,
    activeVideoRange,
    previewMode,
    showingVideo,
    setPreviewView,
    consoleEntries,
    consoleOpen,
    setConsoleOpen,
    clearConsole,
  } = useCodeframe();

  const initializedRef = useRef<boolean | 'open' | undefined>(undefined);
  useEffect(() => {
    if (initializedRef.current !== consoleFeature) {
      initializedRef.current = consoleFeature;
      setConsoleOpen(consoleFeature === 'open');
    }
  }, [consoleFeature, setConsoleOpen]);

  const showAddressBar =
    addressBar === true || (addressBar === 'auto' && htmlPageCount > 1);
  const showConsole = Boolean(consoleFeature);
  const canToggleVideo = Boolean(activeVideo) && previewMode !== 'live';

  return (
    <MiniBrowser
      iframeRef={iframeRef}
      srcDoc={builtHtml}
      compileError={compileError}
      reloadKey={reloadKey}
      currentPath={currentPath}
      canGoBack={canGoBack}
      canGoForward={canGoForward}
      onBack={goBack}
      onForward={goForward}
      onReload={reloadPreview}
      onNavigate={navigateTo}
      showAddressBar={showAddressBar}
      allowBrowserAi={hasAiApis}
      iframeAllow={iframeAllow}
      video={activeVideo}
      videoRange={activeVideoRange}
      showingVideo={showingVideo}
      canToggleVideo={canToggleVideo}
      onToggleVideo={setPreviewView}
      showConsole={showConsole}
      consoleEntries={consoleEntries}
      consoleOpen={consoleOpen}
      onConsoleOpenChange={setConsoleOpen}
      onClearConsole={clearConsole}
    />
  );
}

export function CodeframeConsole() {
  const { consoleEntries, consoleOpen, setConsoleOpen, clearConsole } =
    useCodeframe();
  return (
    <ConsoleDrawer
      entries={consoleEntries}
      open={consoleOpen}
      onOpenChange={setConsoleOpen}
      onClear={clearConsole}
    />
  );
}

export interface CodeframeSplitProps {
  layout?: PlaygroundLayout;
  defaultSplit?: number;
  editor: ReactNode;
  preview: ReactNode;
}

export function CodeframeSplit({
  layout = 'split',
  defaultSplit = 50,
  editor,
  preview,
}: CodeframeSplitProps) {
  const [splitPercent, setSplitPercent] = useState(defaultSplit);
  const [dragging, setDragging] = useState(false);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSplitPercent(defaultSplit);
  }, [defaultSplit]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const el = workspaceRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (layout === 'stacked') {
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        setSplitPercent(Math.min(82, Math.max(18, pct)));
      } else {
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        setSplitPercent(Math.min(82, Math.max(18, pct)));
      }
    };
    const onUp = () => setDragging(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, layout]);

  if (layout === 'editor') {
    return (
      <div className="cf-workspace" data-layout="editor">
        <div className="cf-pane cf-editor-pane" style={{ width: '100%', height: '100%' }}>
          {editor}
        </div>
      </div>
    );
  }

  if (layout === 'preview') {
    return (
      <div className="cf-workspace" data-layout="preview">
        <div className="cf-pane" style={{ width: '100%', height: '100%' }}>
          {preview}
        </div>
      </div>
    );
  }

  const paneStyleA =
    layout === 'stacked'
      ? { height: `${splitPercent}%`, width: '100%' }
      : { width: `${splitPercent}%`, height: '100%' };
  const paneStyleB =
    layout === 'stacked'
      ? { height: `${100 - splitPercent}%`, width: '100%' }
      : { width: `${100 - splitPercent}%`, height: '100%' };

  return (
    <div
      ref={workspaceRef}
      className="cf-workspace"
      data-layout={layout}
      data-dragging={dragging}
    >
      <div className="cf-pane cf-editor-pane" style={paneStyleA}>
        {editor}
      </div>

      <div
        className="cf-divider"
        role="separator"
        aria-orientation={layout === 'stacked' ? 'horizontal' : 'vertical'}
        data-dragging={dragging}
        onPointerDown={() => setDragging(true)}
      />

      <div className="cf-pane" style={paneStyleB}>
        {preview}
      </div>
    </div>
  );
}
