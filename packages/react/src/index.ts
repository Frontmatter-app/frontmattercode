import './styles/frontmattercode.css';

export { FrontmatterCode } from './components/FrontmatterCode';
export {
  FrontmatterCodeConsole,
  FrontmatterCodeEditor,
  FrontmatterCodePreview,
  FrontmatterCodeSplit,
  FrontmatterCodeSteps,
  FrontmatterCodeTabs,
} from './components/Primitives';
export type {
  FrontmatterCodeEditorProps,
  FrontmatterCodePreviewProps,
  FrontmatterCodeSplitProps,
  FrontmatterCodeStepsProps,
  FrontmatterCodeTabsProps,
} from './components/Primitives';
export { FrontmatterCodeProvider, useFrontmatterCode } from './context/FrontmatterCodeContext';
export type {
  FrontmatterCodeContextValue,
  FrontmatterCodeProviderProps,
} from './context/FrontmatterCodeContext';
export { buildPreviewDocument } from './compiler/buildDocument';
export type { BuildDocumentOptions, BuiltDocument } from './compiler/buildDocument';
export { getChangedLineNumbers } from './compiler/diff';
export { transpileFiles } from './compiler/transpile';
export { buildCodePenPayload, openInCodePen } from './exporters/codepen';
export { buildFreeCodeCampMarkdown } from './exporters/markdown';
export { loadExampleFromGitHub, parseGitHubSpec } from './loaders/github';
export type { ParsedGitHubSpec } from './loaders/github';
export {
  applyEncodedStateToExample,
  decodePlaygroundState,
  encodePlaygroundState,
} from './loaders/urlHash';
export type { EncodedPlaygroundPayload } from './loaders/urlHash';
export {
  buildIframeAllowAttr,
  checkFeatureSupport,
  hasGlobalApiPath,
  normalizeVideo,
  resolveActiveVideo,
} from './capabilities';
export type {
  ActiveVideoResolution,
  CapabilityCheckEnv,
  CapabilitySupportResult,
} from './capabilities';
export { THEME_PRESETS, themeOverridesToStyle } from './themes';
export type {
  ChromeAiApiName,
  FrontmatterCodeFeatures,
  FrontmatterCodeProps,
  ConsoleEntry,
  FeatureRequirement,
  FeatureRequirementObject,
  PlaygroundExample,
  PlaygroundFile,
  PlaygroundLayout,
  PlaygroundRecordConfig,
  PlaygroundStep,
  PlaygroundStepRecordConfig,
  PlaygroundVideo,
  PreviewRenderMode,
  RecordAction,
  RecordActionTarget,
  RecordBrowserChannel,
  RecordBrowserEngine,
  ThemePreset,
} from './types';
