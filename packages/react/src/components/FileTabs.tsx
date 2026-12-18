import { Lock, RotateCcw } from 'lucide-react';
import type { PlaygroundFile } from '../types';

export interface FileTabsProps {
  files: Record<string, PlaygroundFile>;
  initialFiles: Record<string, PlaygroundFile>;
  activeFile: string;
  showHidden: boolean;
  allowFileManagement?: boolean;
  isDirty?: boolean;
  showFormat?: boolean;
  showExport?: boolean;
  onSelectFile: (name: string) => void;
  onToggleHidden: () => void;
  onCreateFile?: (name: string) => void;
  onDeleteFile?: (name: string) => void;
  onReset?: () => void;
  onFormat?: () => void;
  onCopyShareUrl?: () => Promise<void> | void;
  onOpenCodePen?: () => void;
  onCopyMarkdown?: () => Promise<void> | void;
}

function splitPath(filePath: string): { dir: string; base: string } {
  const idx = filePath.lastIndexOf('/');
  if (idx === -1) return { dir: '', base: filePath };
  return {
    dir: filePath.slice(0, idx + 1),
    base: filePath.slice(idx + 1),
  };
}

export function FileTabs({
  files,
  initialFiles,
  activeFile,
  showHidden,
  isDirty = false,
  onSelectFile,
  onReset,
}: FileTabsProps) {
  const entries = Object.entries(files);
  const visibleEntries = entries.filter(([, file]) => showHidden || !file.hidden);

  return (
    <div className="cf-tabs" role="tablist" aria-label="Files">
      <div className="cf-tabs-list">
        {visibleEntries.map(([name, file]) => {
          const isUserAdded = !(name in initialFiles);
          const fileDirty = isUserAdded || initialFiles[name]?.code !== file.code;
          const { dir, base } = splitPath(name);

          return (
            <div
              key={name}
              role="tab"
              tabIndex={0}
              aria-selected={activeFile === name}
              data-active={activeFile === name}
              data-hidden={Boolean(file.hidden)}
              className="cf-tab"
              title={name}
              onClick={() => onSelectFile(name)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectFile(name);
                }
              }}
            >
              {dir && <span className="cf-tab-dir">{dir}</span>}
              <span>{base}</span>
              {file.readOnly && <Lock size={10} className="cf-tab-icon" />}
              {fileDirty && <span className="cf-dot" aria-label="modified" />}
            </div>
          );
        })}
      </div>

      {isDirty && onReset && (
        <div className="cf-tabs-actions">
          <button
            type="button"
            className="cf-quiet-btn"
            onClick={onReset}
            title="Reset changes"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>
      )}
    </div>
  );
}
