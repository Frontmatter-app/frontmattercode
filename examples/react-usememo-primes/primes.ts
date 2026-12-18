let calculationRuns = 0;

export function calculatePrimesUpTo(limit: number): {
  primes: number[];
  runCount: number;
} {
  calculationRuns += 1;
  const primes: number[] = [];

  for (let counter = 2; counter <= limit; counter++) {
    let isPrime = true;
    const maxDiv = Math.sqrt(counter);
    for (let div = 2; div <= maxDiv; div++) {
      if (counter % div === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) primes.push(counter);
  }

  console.log(
    `[primes] run #${calculationRuns} — found ${primes.length} primes ≤ ${limit}`,
  );

  return { primes, runCount: calculationRuns };
}
