/**
 * Computes 1-based line numbers in `nextCode` that were added or modified
 * compared to `prevCode` using longest common subsequence (LCS) matching.
 */
export function getChangedLineNumbers(
  prevCode: string | undefined,
  nextCode: string,
): Set<number> {
  const changed = new Set<number>();
  if (prevCode === undefined || prevCode === nextCode) {
    return changed;
  }

  const prevLines = prevCode.split('\n');
  const nextLines = nextCode.split('\n');
  const m = prevLines.length;
  const n = nextLines.length;

  // Guard huge files from quadratic DP allocation
  if (m * n > 250_000) {
    const prevSet = new Set(prevLines);
    for (let j = 0; j < n; j++) {
      if (!prevSet.has(nextLines[j])) {
        changed.add(j + 1);
      }
    }
    return changed;
  }

  const dp: Uint32Array[] = Array.from(
    { length: m + 1 },
    () => new Uint32Array(n + 1),
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (prevLines[i] === nextLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (prevLines[i] === nextLines[j]) {
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      changed.add(j + 1);
      j++;
    }
  }

  while (j < n) {
    changed.add(j + 1);
    j++;
  }

  return changed;
}
