import { FrontmatterCodeProvider, useFrontmatterCode } from '../context/FrontmatterCodeContext';
import { themeOverridesToStyle } from '../themes';
import type { FrontmatterCodeFeatures, FrontmatterCodeProps } from '../types';
import {
  FrontmatterCodeEditor,
  FrontmatterCodePreview,
  FrontmatterCodeSplit,
  FrontmatterCodeSteps,
  FrontmatterCodeTabs,
} from './Primitives';

interface ShellBodyProps {
  features: FrontmatterCodeFeatures;
  layout: NonNullable<FrontmatterCodeProps['layout']>;
  defaultSplit: number;
  height: string | number;
  showThemeSelector: boolean;
  themeOverrides?: Record<string, string>;
  className?: string;
}

function FrontmatterCodeShell({
  features,
  layout,
  defaultSplit,
  height,
  showThemeSelector,
  themeOverrides,
  className,
}: ShellBodyProps) {
  const { theme, visibleFileCount } = useFrontmatterCode();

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
      <FrontmatterCodeSteps
        showSteps={showSteps}
        showThemeSelector={showThemeSelector}
      />

      <FrontmatterCodeSplit
        layout={layout}
        defaultSplit={defaultSplit}
        editor={
          <>
            <FrontmatterCodeTabs
              mode={tabsMode}
              fileManagement={fileManagement}
              format={showFormat}
              exportMenu={showExport}
            />
            <FrontmatterCodeEditor
              lineNumbers={lineNumbers}
              floatingReset={!tabsRendered}
            />
          </>
        }
        preview={
          <FrontmatterCodePreview
            addressBar={features.addressBar ?? 'auto'}
            console={features.console ?? false}
          />
        }
      />
    </div>
  );
}

export function FrontmatterCode({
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
}: FrontmatterCodeProps) {
  const mergedFeatures: FrontmatterCodeFeatures = {
    ...features,
    export: features?.export ?? showExport ?? false,
    fileManagement: features?.fileManagement ?? allowFileManagement ?? false,
  };

  return (
    <FrontmatterCodeProvider
      example={example}
      theme={theme}
      onThemeChange={onThemeChange}
      previewMode={mergedFeatures.previewMode}
      initialStep={initialStep}
      onStepChange={onStepChange}
      onFilesChange={onFilesChange}
    >
      <FrontmatterCodeShell
        features={mergedFeatures}
        layout={layout}
        defaultSplit={defaultSplit}
        height={height}
        showThemeSelector={showThemeSelector}
        themeOverrides={themeOverrides}
        className={className}
      />
    </FrontmatterCodeProvider>
  );
}
