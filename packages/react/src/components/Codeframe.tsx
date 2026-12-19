import { CodeframeProvider, useCodeframe } from '../context/CodeframeContext';
import { themeOverridesToStyle } from '../themes';
import type { CodeframeFeatures, CodeframeProps } from '../types';
import {
  CodeframeEditor,
  CodeframePreview,
  CodeframeSplit,
  CodeframeSteps,
  CodeframeTabs,
} from './Primitives';

interface ShellBodyProps {
  features: CodeframeFeatures;
  layout: NonNullable<CodeframeProps['layout']>;
  defaultSplit: number;
  height: string | number;
  showThemeSelector: boolean;
  themeOverrides?: Record<string, string>;
  className?: string;
}

function CodeframeShell({
  features,
  layout,
  defaultSplit,
  height,
  showThemeSelector,
  themeOverrides,
  className,
}: ShellBodyProps) {
  const { theme, visibleFileCount } = useCodeframe();

  const tabsMode = features.tabs ?? 'auto';
  const showSteps = features.steps ?? true;
  const fileManagement = features.fileManagement ?? false;
  const showFormat = features.format ?? false;
  const showExport = features.export ?? false;
  const lineNumbers = features.lineNumbers ?? true;

  const tabsRendered =
    tabsMode === true ||
    (tabsMode === 'auto' &&
      (visibleFileCount > 1 || fileManagement || showFormat || showExport));

  return (
    <div
      className={`cf-root cf-shell ${className ?? ''}`.trim()}
      data-cf-theme={theme}
      style={{
        height: typeof height === 'number' ? `${height}px` : height,
        ...themeOverridesToStyle(themeOverrides),
      }}
    >
      <CodeframeSteps
        showSteps={showSteps}
        showThemeSelector={showThemeSelector}
      />

      <CodeframeSplit
        layout={layout}
        defaultSplit={defaultSplit}
        editor={
          <>
            <CodeframeTabs
              mode={tabsMode}
              fileManagement={fileManagement}
              format={showFormat}
              exportMenu={showExport}
            />
            <CodeframeEditor
              lineNumbers={lineNumbers}
              floatingReset={!tabsRendered}
            />
          </>
        }
        preview={
          <CodeframePreview
            addressBar={features.addressBar ?? 'auto'}
            console={features.console ?? false}
          />
        }
      />
    </div>
  );
}

export function Codeframe({
  example,
  features,
  theme,
  onThemeChange,
  showThemeSelector = false,
  themeOverrides,
  layout = 'split',
  defaultSplit = 52,
  height = 420,
  showExport,
  initialStep,
  onStepChange,
  allowFileManagement,
  onFilesChange,
  className,
}: CodeframeProps) {
  const mergedFeatures: CodeframeFeatures = {
    ...features,
    export: features?.export ?? showExport ?? false,
    fileManagement: features?.fileManagement ?? allowFileManagement ?? false,
  };

  return (
    <CodeframeProvider
      example={example}
      theme={theme}
      onThemeChange={onThemeChange}
      previewMode={mergedFeatures.previewMode}
      initialStep={initialStep}
      onStepChange={onStepChange}
      onFilesChange={onFilesChange}
    >
      <CodeframeShell
        features={mergedFeatures}
        layout={layout}
        defaultSplit={defaultSplit}
        height={height}
        showThemeSelector={showThemeSelector}
        themeOverrides={themeOverrides}
        className={className}
      />
    </CodeframeProvider>
  );
}
