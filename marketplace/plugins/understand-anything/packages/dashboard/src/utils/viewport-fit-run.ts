/**
 * Identifies the latest viewport-fit request and allows each request to be
 * consumed at most once. Stale animation completions cannot publish results.
 */
export function createViewportFitRunController() {
  let generation = 0;
  let consumedGeneration = 0;

  return {
    request: () => ++generation,
    current: () => generation,
    isCurrent: (candidate: number) => candidate === generation,
    consume: (candidate: number) => {
      if (candidate !== generation || candidate === consumedGeneration) return false;
      consumedGeneration = candidate;
      return true;
    },
    invalidate: () => {
      generation += 1;
    },
  };
}
