import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { Compartment, EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers as cmLineNumbers,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { RotateCcw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { classifyFile } from '../compiler/transpile';

export interface CodeEditorProps {
  filename: string;
  code: string;
  readOnly?: boolean;
  showLineNumbers?: boolean;
  diffLines?: Set<number>;
  floatingReset?: boolean;
  onReset?: () => void;
  onChange: (nextCode: string) => void;
  onRunShortcut?: () => void;
  onFormatShortcut?: () => void;
}

const setDiffLinesEffect = StateEffect.define<Set<number>>();
const diffLineDeco = Decoration.line({ class: 'cm-diff-line' });

const diffField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setDiffLinesEffect)) {
        const builder = new RangeSetBuilder<Decoration>();
        const lines = Array.from(effect.value).sort((a, b) => a - b);
        for (const lineNum of lines) {
          if (lineNum >= 1 && lineNum <= tr.state.doc.lines) {
            const line = tr.state.doc.line(lineNum);
            builder.add(line.from, line.from, diffLineDeco);
          }
        }
        return builder.finish();
      }
    }
    return decorations.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

const cfHighlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword], color: 'var(--cf-syn-keyword)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--cf-syn-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--cf-syn-number)' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--cf-syn-comment)', fontStyle: 'italic' },
  { tag: [tags.tagName, tags.angleBracket], color: 'var(--cf-syn-tag)' },
  { tag: [tags.attributeName, tags.propertyName], color: 'var(--cf-syn-attr)' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--cf-syn-func)' },
  { tag: [tags.typeName, tags.className, tags.definition(tags.typeName)], color: 'var(--cf-syn-type)' },
  { tag: [tags.operator, tags.punctuation], color: 'var(--cf-syn-operator)' },
]);

const cfEditorTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--cf-bg)',
    color: 'var(--cf-text)',
  },
  '.cm-content': {
    caretColor: 'var(--cf-accent)',
    padding: '12px 0',
  },
  '.cm-line': {
    padding: '0 14px',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--cf-accent)',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--cf-bg)',
    color: 'var(--cf-text-muted)',
    borderRight: 'none',
    paddingLeft: '6px',
  },
});

function languageExtensionForFile(filename: string) {
  const kind = classifyFile(filename);
  if (kind === 'html' || kind === 'svg') return html();
  if (kind === 'css') return css();
  if (kind === 'ts') return javascript({ typescript: true, jsx: false });
  if (kind === 'tsx') return javascript({ typescript: true, jsx: true });
  if (kind === 'jsx' || kind === 'js') return javascript({ typescript: false, jsx: true });
  return javascript({ typescript: false, jsx: false });
}

export function CodeEditor({
  filename,
  code,
  readOnly = false,
  showLineNumbers = true,
  diffLines,
  floatingReset = false,
  onReset,
  onChange,
  onRunShortcut,
  onFormatShortcut,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartmentRef = useRef(new Compartment());
  const readOnlyCompartmentRef = useRef(new Compartment());
  const lineNumCompartmentRef = useRef(new Compartment());
  const callbacksRef = useRef({ onChange, onRunShortcut, onFormatShortcut });
  callbacksRef.current = { onChange, onRunShortcut, onFormatShortcut };

  useEffect(() => {
    if (!hostRef.current) return;

    const state = EditorState.create({
      doc: code,
      extensions: [
        lineNumCompartmentRef.current.of(
          showLineNumbers ? [cmLineNumbers(), highlightActiveLineGutter()] : [],
        ),
        highlightActiveLine(),
        EditorView.lineWrapping,
        history(),
        indentOnInput(),
        bracketMatching(),
        syntaxHighlighting(cfHighlightStyle),
        cfEditorTheme,
        diffField,
        langCompartmentRef.current.of(languageExtensionForFile(filename)),
        readOnlyCompartmentRef.current.of(EditorState.readOnly.of(readOnly)),
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              callbacksRef.current.onRunShortcut?.();
              return true;
            },
          },
          {
            key: 'Mod-s',
            run: () => {
              callbacksRef.current.onFormatShortcut?.();
              return true;
            },
          },
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            callbacksRef.current.onChange(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: hostRef.current,
    });
    viewRef.current = view;

    if (diffLines && diffLines.size > 0) {
      view.dispatch({ effects: setDiffLinesEffect.of(diffLines) });
    }

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        langCompartmentRef.current.reconfigure(languageExtensionForFile(filename)),
        readOnlyCompartmentRef.current.reconfigure(EditorState.readOnly.of(readOnly)),
        lineNumCompartmentRef.current.reconfigure(
          showLineNumbers ? [cmLineNumbers(), highlightActiveLineGutter()] : [],
        ),
      ],
    });
  }, [filename, readOnly, showLineNumbers]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== code) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: code },
        effects: setDiffLinesEffect.of(diffLines ?? new Set()),
      });
    } else {
      view.dispatch({
        effects: setDiffLinesEffect.of(diffLines ?? new Set()),
      });
    }
  }, [code, diffLines]);

  return (
    <div className="cf-editor-wrap">
      <div ref={hostRef} className="cf-editor-host" />
      {floatingReset && onReset && (
        <button
          type="button"
          className="cf-floating-reset"
          onClick={onReset}
          title="Reset code"
          aria-label="Reset code"
        >
          <RotateCcw size={12} />
          <span>Reset</span>
        </button>
      )}
    </div>
  );
}
