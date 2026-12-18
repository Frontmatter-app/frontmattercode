import { type ReactNode, useState } from 'react';

type Variant = 'basic' | 'decoration' | 'memo';

interface NodeProps {
  name: string;
  flashKey: number;
  flashing: boolean;
  tag?: string;
  meta?: ReactNode;
  children?: ReactNode;
}

function GraphNode({ name, flashKey, flashing, tag, meta, children }: NodeProps) {
  return (
    <div
      key={flashing ? `f-${flashKey}` : 'still'}
      className="rg-node"
      data-flash={flashing && flashKey > 0}
    >
      <div className="rg-head">
        <span className="rg-name">{name}</span>
        {tag && <span className="rg-tag">{tag}</span>}
      </div>
      {meta}
      {children && <div className="rg-children">{children}</div>}
    </div>
  );
}

export function RenderGraph({ variant }: { variant: Variant }) {
  const [count, setCount] = useState(0);
  const [flashKey, setFlashKey] = useState(0);

  const increment = () => {
    setCount((c) => c + 1);
    setFlashKey((k) => k + 1);
  };

  const pure = variant === 'memo' ? 'Pure Component' : undefined;

  return (
    <figure className="rg-figure">
      <GraphNode name="App" flashKey={flashKey} flashing={false}>
        <GraphNode
          name="Counter"
          flashKey={flashKey}
          flashing
          meta={
            <div className="rg-state">
              <code>count: {count}</code>
              <button type="button" onClick={increment}>
                Increment
              </button>
            </div>
          }
        >
          <GraphNode
            name="BigCountNumber"
            flashKey={flashKey}
            flashing
            tag={pure}
            meta={<code className="rg-props">props: {'{ count }'}</code>}
          />
          {variant !== 'basic' && (
            <GraphNode
              name="Decoration"
              flashKey={flashKey}
              flashing={variant === 'decoration'}
              tag={pure}
            />
          )}
        </GraphNode>
      </GraphNode>
    </figure>
  );
}
