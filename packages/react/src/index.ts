import './styles/codeframe.css';

export { Codeframe } from './components/Codeframe';
export {
  CodeframeConsole,
  CodeframeEditor,
  CodeframePreview,
  CodeframeSplit,
  CodeframeSteps,
  CodeframeTabs,
} from './components/Primitives';
export type {
  CodeframeEditorProps,
  CodeframePreviewProps,
  CodeframeSplitProps,
  CodeframeStepsProps,
  CodeframeTabsProps,
} from './components/Primitives';
export { CodeframeProvider, useCodeframe } from './context/CodeframeContext';
export type {
  CodeframeContextValue,
  CodeframeProviderProps,
} from './context/CodeframeContext';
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
  CodeframeFeatures,
  CodeframeProps,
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
