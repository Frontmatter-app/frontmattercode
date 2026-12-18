# codeframe

Modular, zero-bloat code playground server and composable React primitives for interactive technical articles.

## Workspace

- `packages/react` (`@codeframe/react`): Headless `CodeframeProvider` + `useCodeframe` hook, composable primitives (`CodeframeEditor`, `CodeframePreview`, `CodeframeTabs`, `CodeframeSteps`, `CodeframeConsole`, `CodeframeSplit`), and the all-in-one `<Codeframe />` shell with zero-chrome defaults.
- `apps/web` (`@codeframe/web` — `:5173`): Self-hosted embed server (`/embed/<example-id>`) + 1-line embed builder.
- `apps/blog` (`@codeframe/blog` — `:5174`): Josh W. Comeau-style interactive test blog embedding live playgrounds from `:5173`.
- `examples/`: Interactive CSS, Flexbox, React `useMemo`, Shadow Palette Generator, and Chrome Built-in AI demos.

## Run Servers

```bash
pnpm install
pnpm dev        # Codeframe server on http://localhost:5173
pnpm dev:blog   # Test blog server on http://localhost:5174
pnpm dev:all    # Run both servers together
```

## Modular Embed Server (`/embed/<example-id>`)

By default, embeds render **zero unnecessary chrome**: single-file snippets show no tab bar, single-page snippets show no fake browser URL bar, and `Reset` appears only after the reader edits code. Opt into features per snippet via query params:

| Flag | Values | Default | Behavior |
| :--- | :--- | :--- | :--- |
| `step` | `<id \| 1..N>` | `1` | Initial tutorial step |
| `steps` | `1 \| 0` | `1` | Show step pills (use `steps=0` to pin one step inline) |
| `tabs` | `auto \| 1 \| 0` | `auto` | Shown only when 2+ visible files exist |
| `lines` | `1 \| 0` | `1` | Line numbers (`lines=0` for compact CSS/JS snippets) |
| `layout` | `split \| stacked \| editor \| preview` | `split` | Use `preview` to serve an example folder as an interactive widget |
| `split` | `18..82` | `52` | Initial editor width/height percentage |
| `console` | `0 \| 1 \| open` | `0` | Console pill (`1`) or pre-expanded drawer (`open`) |
| `addressBar` | `auto \| 1 \| 0` | `auto` | Shown automatically only when 2+ `.html` pages exist |
| `theme` | `dark \| light \| minimal \| brutalist` | `dark` | Theme preset |
| `accent` | `<hex>` | preset | Override `--cf-accent` to match your article palette |

## Example Embed URLs

- **Shadow Palette Generator (widget mode)**: `http://localhost:5173/embed/shadow-palette-generator?layout=preview`
- **Shadow Palette Generator (multi-file source + live studio)**: `http://localhost:5173/embed/shadow-palette-generator`
- **Layered CSS Shadows (pinned minimal snippet)**: `http://localhost:5173/embed/css-layered-shadows?step=flat&steps=0&lines=0`
- **Layered CSS Shadows (3-step line diffs)**: `http://localhost:5173/embed/css-layered-shadows?step=color-matched`
- **React `useMemo` Primes (live console open)**: `http://localhost:5173/embed/react-usememo-primes?step=unmemoized&steps=0&console=open`
- **Flexbox `min-width: 0`**: `http://localhost:5173/embed/flexbox-hypothetical-size`
- **Multi-Page Counter (auto address bar)**: `http://localhost:5173/embed/react-counter`
- **Chrome Summarizer**: `http://localhost:5173/embed/chrome-built-in-ai/02-summarizer-streaming`

## Composable React Primitives (`@codeframe/react`)

Use `<Codeframe example={example} features={{ console: 'open' }} />` or compose only the pieces you need:

```tsx
import {
  CodeframeEditor,
  CodeframePreview,
  CodeframeProvider,
  CodeframeSplit,
} from '@codeframe/react';
import '@codeframe/react/styles.css';

<CodeframeProvider example={example} theme="light">
  <div className="cf-root" data-cf-theme="light" style={{ height: 340 }}>
    <CodeframeSplit
      editor={<CodeframeEditor lineNumbers={false} />}
      preview={<CodeframePreview />}
    />
  </div>
</CodeframeProvider>
```
