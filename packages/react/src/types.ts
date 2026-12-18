export type ChromeAiApiName =
  | 'language-model'
  | 'summarizer'
  | 'translator'
  | 'language-detector'
  | 'writer'
  | 'rewriter'
  | 'proofreader';

export type ThemePreset = 'dark' | 'light' | 'minimal' | 'brutalist';

export type PlaygroundLayout = 'split' | 'stacked' | 'editor' | 'preview';

export interface PlaygroundFile {
  code: string;
  hidden?: boolean;
  readOnly?: boolean;
}

export interface PlaygroundStep {
  id: string;
  title: string;
  files: Record<string, PlaygroundFile>;
  activeFile?: string;
}

export interface PlaygroundExample {
  id?: string;
  title: string;
  files: Record<string, PlaygroundFile>;
  activeFile?: string;
  entryHtml?: string;
  autoRun?: boolean;
  aiApis?: ChromeAiApiName[];
  steps?: PlaygroundStep[];
  dependencies?: Record<string, string>;
}

export interface ConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error';
  args: string[];
  timestamp: number;
}

export interface CodeframeFeatures {
  /** File tabs: 'auto' (default) shows only when 2+ files are visible. */
  tabs?: 'auto' | boolean;
  /** Tutorial step switcher when `example.steps` exists. Default: true. */
  steps?: boolean;
  /** Preview URL/navigation bar: 'auto' (default) shows only when 2+ HTML files exist. */
  addressBar?: 'auto' | boolean;
  /** Console panel at bottom of preview: `true` starts collapsed, `'open'` starts expanded. Default: false. */
  console?: boolean | 'open';
  /** Kept for callers. The format button is not rendered. */
  format?: boolean;
  /** Kept for callers. The export menu is not rendered. */
  export?: boolean;
  /** Kept for callers. File create/delete controls are not rendered. */
  fileManagement?: boolean;
  /** Show editor line numbers. Default: true. */
  lineNumbers?: boolean;
}

export interface CodeframeProps {
  example: PlaygroundExample;
  features?: CodeframeFeatures;
  theme?: ThemePreset;
  onThemeChange?: (theme: ThemePreset) => void;
  showThemeSelector?: boolean;
  themeOverrides?: Record<string, string>;
  layout?: PlaygroundLayout;
  defaultSplit?: number;
  height?: string | number;
  /** @deprecated Prefer `features.export` */
  showExport?: boolean;
  initialStep?: number | string;
  onStepChange?: (stepIndex: number, stepId: string) => void;
  /** @deprecated Prefer `features.fileManagement` */
  allowFileManagement?: boolean;
  onFilesChange?: (files: Record<string, PlaygroundFile>) => void;
  className?: string;
}
