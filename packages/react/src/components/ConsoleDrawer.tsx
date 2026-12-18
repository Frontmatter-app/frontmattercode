import { ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import {
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from 'react';
import type { ConsoleEntry } from '../types';

export interface ConsoleDrawerProps {
  entries: ConsoleEntry[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClear: () => void;
  onDraggingChange?: (dragging: boolean) => void;
}

const COLLAPSED_HEIGHT = 28;
const DEFAULT_OPEN_HEIGHT = 132;
const MIN_OPEN_HEIGHT = 72;
const MIN_PREVIEW_HEIGHT = 120;

export function ConsoleDrawer({
  entries,
  open,
  onOpenChange,
  onClear,
  onDraggingChange,
}: ConsoleDrawerProps) {
  const [height, setHeight] = useState(DEFAULT_OPEN_HEIGHT);
  const [dragging, setDragging] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    startY: number;
    startHeight: number;
    wasOpen: boolean;
    moved: boolean;
  } | null>(null);

  const errorCount = entries.filter((e) => e.level === 'error').length;

  const maxOpenHeight = () => {
    const parentHeight =
      rootRef.current?.parentElement?.getBoundingClientRect().height ?? 420;
    return Math.max(
      MIN_OPEN_HEIGHT,
      Math.floor(parentHeight - MIN_PREVIEW_HEIGHT),
    );
  };

  const applyDrag = (clientY: number) => {
    const st = dragStateRef.current;
    if (!st) return;
    const deltaY = st.startY - clientY;
    if (Math.abs(deltaY) > 4) st.moved = true;
    if (!st.moved) return;

    const next = st.startHeight + deltaY;
    if (next < 46) {
      onOpenChange(false);
      return;
    }
    onOpenChange(true);
    setHeight(Math.min(maxOpenHeight(), Math.max(MIN_OPEN_HEIGHT, next)));
  };

  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragStateRef.current) return;
    const st = dragStateRef.current;
    dragStateRef.current = null;
    setDragging(false);
    onDraggingChange?.(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Pointer may already be released.
    }
    if (!st.moved) onOpenChange(!st.wasOpen);
  };

  const startDragOrToggle = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button[data-no-toggle]')) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture is unavailable until the pointer is active.
    }
    dragStateRef.current = {
      startY: e.clientY,
      startHeight: open
        ? (rootRef.current?.getBoundingClientRect().height ?? height)
        : COLLAPSED_HEIGHT,
      wasOpen: open,
      moved: false,
    };
    setDragging(true);
    onDraggingChange?.(true);
  };

  return (
    <div
      ref={rootRef}
      className="cf-console"
      data-open={open}
      data-dragging={dragging}
      style={{ height: open ? `${height}px` : `${COLLAPSED_HEIGHT}px` }}
      role="region"
      aria-label="Console"
    >
      <div
        className="cf-console-resizer"
        onPointerDown={startDragOrToggle}
        onPointerMove={(e) => applyDrag(e.clientY)}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        aria-hidden="true"
      />
      <div
        className="cf-console-header"
        onPointerDown={startDragOrToggle}
        onPointerMove={(e) => applyDrag(e.clientY)}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenChange(!open);
          }
        }}
      >
        <div className="cf-console-title">
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span>Console</span>
          {entries.length > 0 && (
            <span className="cf-badge" data-has-error={errorCount > 0}>
              {errorCount > 0 ? errorCount : entries.length}
            </span>
          )}
        </div>

        {open && entries.length > 0 && (
          <button
            type="button"
            data-no-toggle="1"
            className="cf-quiet-btn cf-btn-icon"
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            title="Clear console"
            aria-label="Clear console"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>

      {open && (
        <div className="cf-console-body">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="cf-console-row"
              data-level={entry.level}
            >
              {entry.args.join(' ')}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
