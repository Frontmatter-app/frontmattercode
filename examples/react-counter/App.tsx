import { useState } from 'react';

export function App() {
  const [count, setCount] = useState<number>(0);

  return (
    <main className="card">
      <div className="count">{count}</div>
      <div className="row">
        <button type="button" onClick={() => setCount((c) => c - 1)}>
          -1
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => setCount((c) => c + 1)}
        >
          +1
        </button>
        <button type="button" onClick={() => setCount(0)}>
          Reset
        </button>
      </div>
      <a className="link" href="./about.html">
        Navigate to about.html
      </a>
    </main>
  );
}
