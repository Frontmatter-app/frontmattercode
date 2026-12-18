import type { ReactNode } from 'react';
import { CodeframeEmbed } from './components/CodeframeEmbed';
import { WhyReactReRenders } from './posts/WhyReactReRenders';

export interface ArticleContext {
  serverOrigin: string;
  theme: 'light' | 'dark';
}

export interface ArticleEntry {
  slug: string;
  category: string;
  title: string;
  readTime: string;
  render: (ctx: ArticleContext) => ReactNode;
}

export const ARTICLES: ArticleEntry[] = [
  {
    slug: 'why-react-re-renders',
    category: 'React',
    title: 'Why React Re-Renders',
    readTime: '12 min read',
    render: (ctx) => <WhyReactReRenders {...ctx} />,
  },
  {
    slug: 'designing-beautiful-shadows',
    category: 'CSS & Visual Design',
    title: 'Designing Beautiful Shadows in CSS',
    readTime: '7 min read',
    render: ({ serverOrigin, theme }) => (
      <>
        <p>
          Most CSS shadows in the wild are built from a single{' '}
          <code>box-shadow</code> declaration with black at low opacity. They
          get the job done, yet something always feels slightly off — fuzzy,
          heavy, and detached from the surface underneath.
        </p>
        <p>
          In the physical world, light doesn’t cast a single uniform blur. Every
          object sits inside ambient room light while also blocking a primary
          directional light source. Notice what happens when we start with the
          classic one-liner:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="css-layered-shadows"
          step="flat"
          steps={false}
          lines={false}
          split={48}
          height={270}
        />

        <p>
          Look at the embed above: there are <strong>no file tabs</strong>,{' '}
          <strong>no line numbers</strong>, <strong>no toolbar</strong>, and{' '}
          <strong>no fake browser URL bar</strong> — just 6 lines of live CSS
          next to the rendered card. Edit <code>14px</code> to{' '}
          <code>40px</code> and watch the subtle <em>Reset</em> button appear
          only once the code is modified.
        </p>

        <h2>Layering &amp; Color-Matching</h2>
        <p>
          Two techniques immediately transform flat CSS shadows into tactile,
          convincing depth:
        </p>
        <ol>
          <li>
            <strong>Geometric layering</strong> — stacking 5 to 6 shadows whose
            offsets and blur radii double at each step (<code>1px</code>,{' '}
            <code>2px</code>, <code>4px</code>, <code>8px</code>,{' '}
            <code>16px</code>) gives you a crisp contact edge and a soft ambient
            halo simultaneously.
          </li>
          <li>
            <strong>HSL color-matched channels</strong> — black opacity over a
            tinted pastel backdrop desaturates the pigment into grey mud.
            Deriving <code>--shadow-color</code> from the surface’s own hue
            keeps the shadow vibrant.
          </li>
        </ol>
        <p>
          Click through steps <strong>1 → 2 → 3</strong> below. Codeframe
          automatically computes and highlights the changed lines between each
          step:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="css-layered-shadows"
          step="layered"
          split={52}
          height={340}
        />

        <aside className="callout">
          <strong>One folder, two embed modes.</strong> On traditional blogs,
          interactive widgets have to be built separately from code sandboxes.
          Because Codeframe supports <code>?layout=preview</code>, you can serve
          the exact same example folder first as a standalone interactive tool,
          and then below with full multi-file source editing.
        </aside>

        <h2>Interactive Shadow Palette Generator</h2>
        <p>
          Drag the yellow light source around the 2D pad below, dial in{' '}
          <strong>Hue</strong>, <strong>Oomph</strong>, and{' '}
          <strong>Crisp</strong>, and inspect how Low, Medium, and High
          elevations respond together — rendered straight from the Codeframe
          server with <code>?layout=preview</code>:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="shadow-palette-generator"
          layout="preview"
          height={450}
        />

        <p>
          Want to tweak the exponential distance curve or spread formula
          yourself? Here is the exact same{' '}
          <code>shadow-palette-generator</code> folder served in full multi-file{' '}
          <code>split</code> mode (<code>shadowMath.ts</code>,{' '}
          <code>App.tsx</code>, <code>LightPad.tsx</code>,{' '}
          <code>styles.css</code>):
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="shadow-palette-generator"
          split={50}
          height={490}
        />
      </>
    ),
  },
  {
    slug: 'understanding-usememo',
    category: 'React Performance',
    title: 'Understanding useMemo and useCallback',
    readTime: '6 min read',
    render: ({ serverOrigin, theme }) => (
      <>
        <p>
          <code>useMemo</code> has a reputation for being confusing, overused,
          or prematurely applied. The easiest way to build an accurate mental
          model is to watch an unrelated state update force expensive work on
          every render.
        </p>
        <p>
          Below is a single component managing two pieces of state: a{' '}
          <code>selectedNum</code> slider that computes prime numbers, and a
          digital <code>time</code> clock ticking once per second. Notice we
          passed <code>?console=open</code> to Codeframe so the live console
          drawer starts expanded right beneath the preview:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="react-usememo-primes"
          step="unmemoized"
          steps={false}
          console="open"
          split={52}
          height={430}
        />

        <p>
          Even while your hands are completely off the slider, watch{' '}
          <strong>Calculations</strong> climb every second and watch{' '}
          <code>[primes] run #...</code> stream in the console. Because{' '}
          <code>setTime</code> triggers a re-render of <code>App</code>,{' '}
          <code>calculatePrimesUpTo(selectedNum)</code> executes from scratch on
          every clock tick.
        </p>

        <h2>Skipping Work with useMemo</h2>
        <p>
          Toggle between <strong>1 Wasted Recalculation</strong> and{' '}
          <strong>2 With useMemo</strong> below. Notice how the diff gutter
          pinpoints the 4 lines wrapping the calculation in{' '}
          <code>useMemo(() =&gt; ..., [selectedNum])</code> — and the
          calculation counter immediately freezes at <code>1</code> until you
          drag the slider:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="react-usememo-primes"
          step="memoized"
          console={true}
          split={52}
          height={410}
        />
      </>
    ),
  },
  {
    slug: 'interactive-flexbox-and-browser-ai',
    category: 'Layout & Web Platform',
    title: 'An Interactive Guide to Flexbox',
    readTime: '8 min read',
    render: ({ serverOrigin, theme }) => (
      <>
        <p>
          Flexbox looks deceptively simple until a single long filename blows
          out your carefully aligned layout, refusing to truncate with{' '}
          <code>text-overflow: ellipsis</code> even when{' '}
          <code>flex: 1</code> is set.
        </p>
        <p>
          Why does that happen? By spec, flex items default to{' '}
          <code>min-width: auto</code>, which clamps their minimum shrink size
          to their longest unbreakable content run.
        </p>
        <p>
          In the playground below, step from <strong>1 → 2 → 3</strong> and
          watch the live pixel measurements. Drag the divider between the
          editor and preview to squeeze the row and see which version
          truncates correctly:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="flexbox-hypothetical-size"
          step="content"
          split={46}
          height={360}
        />

        <h2>Opting Into Multi-Page Navigation</h2>
        <p>
          Most article snippets are single-page, so Codeframe hides the browser
          address bar by default. When an example includes multiple HTML files
          (like <code>index.html</code> and <code>about.html</code>), the
          mini-browser bar turns on automatically so readers can click links and
          test Back/Forward history:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="react-counter"
          split={48}
          height={330}
        />

        <h2>Chrome’s built-in Summarizer</h2>
        <p>
          This last example calls Chrome’s Summarizer API in the reader’s own
          browser. It runs only when that browser actually has the API. There
          is no stand-in model:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="chrome-built-in-ai/02-summarizer-streaming"
          step="stream"
          split={50}
          height={420}
        />
      </>
    ),
  },
  {
    slug: 'beyond-react',
    category: 'Any framework',
    title: 'A Playground for More Than React',
    readTime: '5 min read',
    render: ({ serverOrigin, theme }) => (
      <>
        <p>
          The editor around these examples is a React component. The page
          inside the preview is a normal web document. Codeframe compiles HTML,
          CSS, and JavaScript, then loads any package you list under{' '}
          <code>dependencies</code> from <code>esm.sh</code>. JSX is compiled
          as React. Everything else is a web page.
        </p>

        <h2>Vue, without a single-file component</h2>
        <p>
          Vue’s browser build can mount an app from a plain <code>.js</code>{' '}
          file. This counter uses <code>ref</code> for the number and{' '}
          <code>h()</code> for the button, so it does not need Vue’s template
          compiler or a <code>.vue</code> file. Change the label, or add{' '}
          <code>2</code> instead of <code>1</code>, and the preview updates:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="vue-counter"
          height={420}
          split={52}
        />

        <h2>No framework at all</h2>
        <p>
          The same folder shape works with nothing imported. The button below
          is a DOM node and a click listener. That is the whole program:
        </p>

        <CodeframeEmbed
          serverOrigin={serverOrigin}
          theme={theme}
          example="vanilla-counter"
          height={380}
          split={52}
        />

        <p>
          Svelte and Vue single-file components need their own compilers.
          Teach those libraries the same way as the Vue counter: HTML, CSS, and
          JavaScript that import the published package.
        </p>
      </>
    ),
  },
];
