# codeframe

Minimal code playground and embed server for interactive technical tutorials, with automatic video/GIF/screenshot capture for browser-gated features.

## Quick Start

```bash
pnpm install
pnpm dev      # http://localhost:5173
pnpm build    # Build @frontmattercode/react and @codeframe/web
```

## Load Any GitHub Demo

Point `?gh=` at any GitHub folder containing HTML/CSS/JS/TS/React files (and an optional `meta.json`):

```text
http://localhost:5173/?gh=owner/repo/path/to/demo
```

Or place local demos inside an `examples/<demo-id>/` folder and open `/embed/<demo-id>`.

## Embed Query Params

| Param | Values | Default |
| :--- | :--- | :--- |
| `gh` | `owner/repo/path` | — |
| `step` | `<id \| 1..N>` | `1` |
| `steps` | `1 \| 0` | `1` |
| `tabs` | `auto \| 1 \| 0` | `auto` |
| `lines` | `1 \| 0` | `1` |
| `layout` | `split \| stacked \| editor \| preview` | `split` |
| `split` | `18..82` | `52` |
| `console` | `0 \| 1 \| open` | `0` |
| `preview` | `auto \| live \| video` | `auto` |
| `addressBar` | `auto \| 1 \| 0` | `auto` |
| `theme` | `dark \| light \| minimal \| brutalist` | `dark` |
| `accent` | `<hex>` | preset |

## React Component (`@frontmattercode/react`)

```tsx
import { Codeframe } from '@frontmattercode/react';
import '@frontmattercode/react/styles.css';

<Codeframe
  example={{
    title: 'Counter',
    files: {
      'index.html': { code: '<button id="b">0</button><script type="module" src="./main.js"></script>' },
      'main.js': { code: 'const b = document.getElementById("b"); b.onclick = () => b.textContent++' },
    },
  }}
  theme="light"
  height={360}
/>
```

## Browser-Gated Features & Media Capture

When teaching features not yet supported across all browsers, add `requires` and `record` to a demo's `meta.json`:

```json
{
  "title": "CSS Anchor Positioning",
  "requires": ["anchor-name: --pin", "position-anchor: --pin"],
  "record": {
    "browser": "chromium",
    "channel": "chrome-canary",
    "flags": ["--enable-experimental-web-platform-features"],
    "actions": [
      { "type": "drag", "from": "#pin", "offsetX": 0, "offsetY": -160 }
    ]
  }
}
```

- Supported browsers render the live preview; unsupported browsers automatically play the recorded video.
- Every recording generates `.mp4`, `.webm`, `.gif`, and `.jpg` poster files.

```bash
pnpm record                        # Record MP4 + WebM + GIF + poster
pnpm screenshot                    # Capture 2x Retina PNGs of every step
pnpm record --dir=../my-tutorials  # Capture demos in an external repo
```

Optional `codeframe.config.json` in your project root configures directory layout and bottom-right watermarking (`watermark.name` and `watermark.avatar`).

## License

[MIT](./LICENSE)
