import { useEffect, useMemo, useState } from 'react';
import { calculatePrimesUpTo } from './primes';

export function App() {
  const [selectedNum, setSelectedNum] = useState(400);
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Recomputes ONLY when `selectedNum` changes; clock ticks reuse cached result
  const { primes, runCount } = useMemo(
    () => calculatePrimesUpTo(selectedNum),
    [selectedNum],
  );

  return (
    <main className="card">
      <div className="top-row">
        <span className="clock">{time.toLocaleTimeString()}</span>
        <span className="runs" data-hot={false}>
          Calculations: {runCount}
        </span>
      </div>

      <label className="control">
        <span>Max: {selectedNum}</span>
        <input
          type="range"
          min="50"
          max="3000"
          step="50"
          value={selectedNum}
          onChange={(e) => setSelectedNum(Number(e.target.value))}
        />
      </label>

      <div className="summary">
        <strong>{primes.length}</strong> primes — largest:{' '}
        <code>{primes[primes.length - 1] ?? 2}</code>
      </div>
    </main>
  );
}
