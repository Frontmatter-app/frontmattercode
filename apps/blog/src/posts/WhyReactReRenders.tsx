import type { ArticleContext } from '../articles';
import { CodeframeEmbed } from '../components/CodeframeEmbed';
import { RenderGraph } from '../components/RenderGraph';

const ORIGINAL_URL = 'https://www.joshwcomeau.com/react/why-react-re-renders/';

export function WhyReactReRenders({ serverOrigin, theme }: ArticleContext) {
  return (
    <>
      <p className="credit">
        Test adaptation of Josh W. Comeau’s{' '}
        <a href={ORIGINAL_URL} target="_blank" rel="noreferrer">
          Why React Re-Renders
        </a>
        . Same structure and code examples, with every Sandpack playground
        replaced by a Codeframe embed. The prose is paraphrased; read the
        original for Josh’s own words.
      </p>

      <h2>Introduction</h2>
      <p>
        Plenty of developers ship React for years without a clear answer to a
        simple question: <em>what actually causes a component to re-render?</em>{' '}
        Ask a room full of React devs and you’ll hear a handful of different,
        half-right answers.
      </p>
      <p>
        That fuzziness matters. Without a mental model of the render cycle, tools
        like <code>React.memo</code> and <code>useCallback</code> feel like
        superstition. In this tutorial we’ll build that model, then use the React
        DevTools to see exactly why a given component rendered.
      </p>

      <h2>The core React loop</h2>
      <p>
        Start with one rule: <strong>every re-render begins with a state
        change.</strong> That’s the only trigger. (Older React had{' '}
        <code>forceUpdate()</code>, but it’s gone.)
      </p>
      <p>
        That sounds wrong at first. Don’t props changes cause re-renders? What
        about context? The missing piece is this: <strong>when a component
        re-renders, all of its descendants re-render too.</strong>
      </p>
      <p>Here’s a small app to make it concrete:</p>

      <CodeframeEmbed
        serverOrigin={serverOrigin}
        theme={theme}
        example="why-react-rerenders/01-core-loop"
        console
        height={520}
      />

      <p>
        There are three components: <code>App</code> renders{' '}
        <code>Counter</code>, which renders <code>BigCountNumber</code>. The
        only state is <code>count</code>, owned by <code>Counter</code>.
      </p>
      <p>
        When <code>count</code> changes, <code>Counter</code> re-renders, and
        because <code>BigCountNumber</code> lives inside it, that re-renders too.
        Click Increment below and watch the green flash:
      </p>

      <RenderGraph variant="basic" />

      <p>
        This kills <strong>misconception #1</strong>: that any state change
        re-renders the whole app. Only the component that owns the state and its
        descendants are affected. <code>App</code> stays put.
      </p>
      <p>
        Why? React’s job is to keep the UI in sync with state, and a render is
        how it figures out what needs to change. On first mount, React produces
        a sketch of the DOM it wants:
      </p>
      <pre>
        <code>{`<main>
  <p>
    <span class="prefix">Count:</span>
    0
  </p>
  <button>Increment</button>
</main>
<footer>
  <p>Copyright 2022 Big Count Inc.</p>
</footer>`}</code>
      </pre>
      <p>
        After a click, <code>count</code> goes from 0 to 1. React re-runs{' '}
        <code>Counter</code> and <code>BigCountNumber</code> and produces a new
        sketch:
      </p>
      <pre>
        <code>{`<main>
  <p>
    <span class="prefix">Count:</span>
    1
  </p>
  <button>Increment</button>
</main>
<footer>
  <p>Copyright 2022 Big Count Inc.</p>
</footer>`}</code>
      </pre>
      <p>
        Think of each render as a photo of what the UI should look like right
        now. React compares the two photos, spots that one text node changed
        from <code>0</code> to <code>1</code>, patches just that node, and waits
        for the next state change. That’s the core loop.
      </p>
      <p>
        Data can’t flow up, so <code>count</code> can’t affect{' '}
        <code>App</code>; there’s no reason to re-render it. But{' '}
        <code>BigCountNumber</code> is what displays the count, so it has to be
        part of the new photo. A re-render exists to work out how a state change
        affects the UI, so every component that <em>might</em> be affected gets
        included.
      </p>

      <h2>It’s not about the props</h2>
      <p>
        On to <strong>misconception #2</strong>: that a component re-renders
        because its props changed. Here’s the counter again with one addition, a{' '}
        <code>Decoration</code> component. The files are split up now, but the
        tree is otherwise the same:
      </p>

      <CodeframeEmbed
        serverOrigin={serverOrigin}
        theme={theme}
        example="why-react-rerenders/02-decoration"
        console
        height={520}
      />

      <p>
        <code>Decoration</code> just draws a little sailboat and takes no props.
        Surely it won’t re-render when <code>count</code> changes?
      </p>

      <RenderGraph variant="decoration" />

      <p>
        It does. When a component re-renders, it re-renders every descendant,
        whether or not that descendant receives the changed value.
      </p>
      <p>
        The reason: React can’t be 100% sure that <code>Decoration</code>{' '}
        doesn’t depend on <code>count</code> somehow. Ideally every component
        would be <em>pure</em>, producing the same UI for the same props. In
        practice, impurity is easy to write by accident:
      </p>
      <pre>
        <code>{`function CurrentTime() {
  const now = new Date();

  return (
    <p>It is currently {now.toString()}</p>
  );
}`}</code>
      </pre>
      <p>
        Same props, different output every time. Refs are a sneakier case: if a
        ref is passed as a prop, React can’t tell whether it was mutated since
        the last render, so it re-renders to be safe.
      </p>
      <p>
        React’s top priority is never showing a stale UI, so it errs toward
        rendering too much. Props aren’t the trigger. <code>BigCountNumber</code>{' '}
        doesn’t re-render because its <code>count</code> prop changed; it
        re-renders because its parent did. That cascade is the default, but you
        can tweak it.
      </p>

      <h2>Creating pure components</h2>
      <p>
        <code>React.memo</code> (and the older <code>React.PureComponent</code>)
        let a component skip re-render requests:
      </p>
      <pre>
        <code>{`function Decoration() {
  return (
    <div className="decoration">
      ⛵️
    </div>
  );
}

export default React.memo(Decoration);`}</code>
      </pre>
      <p>
        Wrapping a component in <code>React.memo</code> tells React: “this
        component is pure; only re-render it when its props change.” This is
        memoization. React keeps the previous snapshot and reuses it when the
        props haven’t changed.
      </p>
      <p>
        With both <code>BigCountNumber</code> and <code>Decoration</code>{' '}
        memoized, the cascade looks like this:
      </p>

      <RenderGraph variant="memo" />

      <p>
        <code>Counter</code> re-renders and tries to render both children.{' '}
        <code>BigCountNumber</code>’s <code>count</code> prop changed, so it
        renders. <code>Decoration</code> has no props, nothing changed, and React
        reuses the old snapshot.
      </p>
      <p>
        One way to picture it: <code>React.memo</code> is a lazy photographer.
        Ask for five photos of the same scene and you get one photo and four
        copies. A new picture only gets taken when the instructions change.
      </p>
      <p>
        Try it yourself. Each memoized component logs when it renders; the
        console is open so you can watch which ones run as you click:
      </p>

      <CodeframeEmbed
        serverOrigin={serverOrigin}
        theme={theme}
        example="why-react-rerenders/03-pure-memo"
        console="open"
        height={540}
      />

      <p>
        So why isn’t this the default? Because we tend to overestimate how
        expensive renders are. <code>Decoration</code> renders almost instantly.
        For a component with many props and few children, comparing every prop
        can cost more than just rendering it. Memoizing everything would be
        counter-productive; <code>React.memo</code> earns its keep on components
        with big subtrees or heavy internal work.
      </p>
      <aside className="callout">
        <strong>This is changing.</strong> The React team has been working on
        automatic memoization at compile time (now shipping as the React
        Compiler), which applies this optimization for you.
      </aside>

      <h2>What about context?</h2>
      <p>
        Context barely changes the picture. Descendants of a component already
        re-render when its state changes, so passing that state through context
        doesn’t add any renders.
      </p>
      <p>
        For pure components, think of context as an invisible prop. Here’s a
        memoized component reading from a <code>UserContext</code>:
      </p>
      <pre>
        <code>{`const GreetUser = React.memo(() => {
  const user = React.useContext(UserContext);

  if (!user) {
    return "Hi there!";
  }

  return \`Hello \${user.name}!\`;
});`}</code>
      </pre>
      <p>
        <code>GreetUser</code> has no props, but it depends on{' '}
        <code>user</code>, which lives in state and travels through context. When{' '}
        <code>user</code> changes, React knows this component consumes that
        context and treats it like a changed prop. It’s roughly equivalent to:
      </p>
      <pre>
        <code>{`const GreetUser = React.memo(({ user }) => {
  if (!user) {
    return "Hi there!";
  }

  return \`Hello \${user.name}!\`;
});`}</code>
      </pre>
      <p>Here it is live. Watch the console log the render once the user arrives:</p>

      <CodeframeEmbed
        serverOrigin={serverOrigin}
        theme={theme}
        example="why-react-rerenders/04-context"
        console="open"
        height={500}
      />

      <p>
        This only applies to pure components that actually call{' '}
        <code>useContext</code> on that context. Pure components that don’t read
        it aren’t affected.
      </p>

      <h2>Profiling with the React DevTools</h2>
      <p>
        In real apps it’s often not obvious why something re-rendered. The React
        DevTools extension (Chrome and Firefox) helps. Open your browser devtools
        and you’ll see two new tabs; pick <strong>Profiler</strong>.
      </p>
      <p>
        Under the gear icon, enable{' '}
        <strong>“Record why each component rendered while profiling”</strong>.
        Then:
      </p>
      <ol>
        <li>Hit the blue record button.</li>
        <li>Interact with your app.</li>
        <li>Stop recording.</li>
        <li>Step through the captured snapshots.</li>
      </ol>
      <p>
        Each commit is its own snapshot. Select a component and the sidebar tells
        you why it rendered, and for pure components, which props changed.
      </p>

      <h2>Highlighting re-renders</h2>
      <p>
        The Profiler settings also have a <strong>“Highlight updates when
        components render”</strong> option. With it on, components flash an
        outline when they render, a quick way to see how far a state update
        spreads and whether your memoized components are really skipping work.
        (The green flashes in the graphs above mimic this.)
      </p>

      <h2>Going deeper</h2>
      <p>
        Once you start profiling, you’ll notice memoized components sometimes
        re-render when nothing seems to have changed. Components are functions,
        and rendering calls them, so everything defined inside is recreated on
        every render:
      </p>
      <pre>
        <code>{`function App() {
  const dog = {
    name: 'Spot',
    breed: 'Jack Russell Terrier'
  };

  return (
    <DogProfile dog={dog} />
  );
}`}</code>
      </pre>
      <p>
        <code>dog</code> is a brand-new object each time <code>App</code>{' '}
        renders, so <code>DogProfile</code> re-renders even inside{' '}
        <code>React.memo</code>. That’s the problem <code>useMemo</code> and{' '}
        <code>useCallback</code> solve; see the useMemo article on this blog for
        a live demo.
      </p>

      <h2>Bonus: performance tips</h2>
      <ul>
        <li>
          Profiler timings come from development mode, which is much slower than
          production. Measure real performance with the browser’s Performance
          tab against a production build.
        </li>
        <li>
          Test on low-end hardware to see what your slowest users experience.
        </li>
        <li>
          Lighthouse scores don’t capture how an app actually feels. Trust hands-on
          testing.
        </li>
        <li>
          Don’t over-optimize. React is fast out of the box; reach for these
          tools when something actually feels slow.
        </li>
      </ul>
    </>
  );
}
