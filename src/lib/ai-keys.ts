import "server-only";

import type { ModelResult } from "@/lib/ai-retry";

/**
 * The keys this deployment may spend.
 *
 * Every entry can hold one key or a list of them, so a second key is only a
 * new line in the environment. The order matters: the first key is the one
 * used until it says it is over its allowance.
 */
const SOURCES = ["GOOGLE_API_KEY", "GOOGLE_API_KEY_2", "GOOGLE_API_KEY_3", "GEMINI_API_KEY"];

function configuredKeys(): string[] {
  const keys: string[] = [];

  for (const name of SOURCES) {
    const value = process.env[name];
    if (!value) continue;
    for (const part of value.split(/[,\s]+/)) {
      const key = part.trim();
      if (key && !keys.includes(key)) keys.push(key);
    }
  }

  return keys;
}

/** True when at least one key is configured. */
export function hasApiKey() {
  return configuredKeys().length > 0;
}

/**
 * True when the service refused the request because of the key itself.
 *
 * The body is the only place that says so: a wrong key and a wrong request
 * can share the same status code, and only the first one is worth answering
 * with a different key.
 */
export async function keyRefused(response: Response): Promise<boolean> {
  if (response.status === 403) return true;
  try {
    return /api[_ ]key/i.test(await response.text());
  } catch {
    return false;
  }
}

/** Where the next call starts, so the load spreads across every key. */
let cursor = 0;

/**
 * Runs one model call, moving to the next key when a key is over its own
 * allowance.
 *
 * A key that is temporarily over its limit costs nothing but a fast refusal,
 * so the answer still arrives. Any other failure would fail the same way on
 * the next key, and is passed straight back to be handled as a model problem.
 */
export async function callWithKeys<T>(
  call: (key: string) => Promise<ModelResult<T>>,
): Promise<ModelResult<T>> {
  const keys = configuredKeys();
  if (!keys.length) return { value: null, throttled: false };

  const start = cursor % keys.length;
  cursor = (cursor + 1) % keys.length;

  let throttled = false;

  for (let step = 0; step < keys.length; step += 1) {
    const result = await call(keys[(start + step) % keys.length]);
    if (result.value !== null) return result;
    if (result.throttled) {
      throttled = true;
      continue;
    }
    // Only a key that cannot serve this request moves on to the next one.
    // Anything else would fail the same way on every key.
    if (!result.tryNextKey) return { value: null, throttled };
  }

  return { value: null, throttled };
}
