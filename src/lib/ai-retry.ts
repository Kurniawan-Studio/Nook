import "server-only";

/**
 * What one model call came back with.
 *
 * `throttled` marks the failures that come from the service itself — the key
 * is momentarily over its allowance — rather than from the question.
 * `tryNextKey` marks the failures that belong to the key alone, so another
 * key may still serve the same request.
 */
export type ModelResult<T> = {
  value: T | null;
  throttled: boolean;
  tryNextKey?: boolean;
};

/** Failures that took their whole timeout are not worth repeating. */
const FAST_FAILURE_MS = 8_000;
const THROTTLED_PAUSE_MS = 8_000;
const QUICK_PAUSE_MS = 1_500;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Tries each model in turn, then makes one more pass after a short pause.
 *
 * A model can refuse for reasons that have nothing to do with the learner's
 * question: a busy endpoint, a key a few requests over its limit. One pause
 * turns those into a real answer instead of a fallback the learner would have
 * to read. A pass that used up its own timeouts is not repeated, so nobody
 * ever waits twice as long for the same silence.
 */
export async function callAnyModel<T>(
  models: readonly string[],
  attempt: (model: string) => Promise<ModelResult<T>>,
): Promise<T | null> {
  for (let pass = 0; pass < 2; pass += 1) {
    const startedAt = Date.now();
    let throttled = false;

    for (const model of models) {
      let result: ModelResult<T>;
      try {
        result = await attempt(model);
      } catch {
        // A dropped connection behaves like a model that had nothing to say.
        result = { value: null, throttled: false };
      }
      if (result.throttled) throttled = true;
      if (result.value !== null) return result.value;
    }

    if (pass === 1) break;
    // Only a quick failure earns a second pass: one that used up its own
    // timeouts would only be repeated slowly.
    if (Date.now() - startedAt >= FAST_FAILURE_MS) return null;
    await sleep(throttled ? THROTTLED_PAUSE_MS : QUICK_PAUSE_MS);
  }

  return null;
}
