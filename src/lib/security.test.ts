import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkLimit,
  clearFailures,
  rateLimit,
  recordFailure,
  slowDownMessage,
} from "@/lib/rate-limit";
import {
  identityMessages,
  isValidPin,
  isValidUsername,
  normalizeUsername,
  usernameFromEmail,
  usernameToEmail,
} from "@/lib/identity";
import { safeLocalPath } from "@/lib/utils";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The return path has to stay on this site, no matter how it is written.
test("a plain local path is kept", () => {
  assert.equal(safeLocalPath("/dashboard"), "/dashboard");
  assert.equal(safeLocalPath("/material/abc?tab=1"), "/material/abc?tab=1");
  assert.equal(safeLocalPath("  /learn  "), "/learn");
});

test("anything that could leave the site is ignored", () => {
  const fallback = "/dashboard";
  assert.equal(safeLocalPath("//elsewhere.example"), fallback);
  assert.equal(safeLocalPath("/\\elsewhere.example"), fallback);
  assert.equal(safeLocalPath("https://elsewhere.example"), fallback);
  assert.equal(safeLocalPath("javascript:alert(1)"), fallback);
  assert.equal(safeLocalPath(""), fallback);
  assert.equal(safeLocalPath(null), fallback);
  assert.equal(safeLocalPath(42), fallback);
});

test("hidden characters cannot turn a local path into an outside link", () => {
  const fallback = "/dashboard";
  // A browser removes these while resolving a URL, so `/\t//host` and
  // `//host` end up in the same place.
  assert.equal(safeLocalPath("/\t//elsewhere.example"), fallback);
  assert.equal(safeLocalPath("/\n//elsewhere.example"), fallback);
  assert.equal(safeLocalPath("/\r//elsewhere.example"), fallback);
  assert.equal(safeLocalPath("/\t/elsewhere.example"), fallback);
  assert.equal(safeLocalPath("/\t\\"), fallback);
});

test("a limit holds until its window is over", async () => {
  const key = `test:limit:${Date.now()}`;
  assert.equal(rateLimit(key, 2, 40).ok, true);
  assert.equal(rateLimit(key, 2, 40).ok, true);
  const blocked = rateLimit(key, 2, 40);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfter >= 1);

  await wait(60);
  assert.equal(rateLimit(key, 2, 40).ok, true);
});

test("failed attempts are counted and can be forgotten", () => {
  const key = `test:failures:${Date.now()}`;
  assert.equal(recordFailure(key, 3, 60_000).ok, true);
  assert.equal(recordFailure(key, 3, 60_000).ok, true);
  assert.equal(recordFailure(key, 3, 60_000).ok, false);

  // Reading a limit never spends from it.
  assert.equal(checkLimit(key, 3).ok, false);
  assert.equal(checkLimit(key, 4).ok, true);

  clearFailures(key);
  assert.equal(checkLimit(key, 3).ok, true);
});

test("the delay message stays calm and short", () => {
  assert.match(slowDownMessage(1), /second/);
  assert.match(slowDownMessage(12), /12 seconds/);
  assert.match(slowDownMessage(900), /60 seconds/);
});

test("a name is normalised before it is checked", () => {
  assert.equal(normalizeUsername("  Neo.A  "), "neo.a");
  assert.equal(isValidUsername("neo"), true);
  assert.equal(isValidUsername("neo_learner-1"), true);
  assert.equal(isValidUsername("ne"), false);
  assert.equal(isValidUsername("a".repeat(25)), false);
  assert.equal(isValidUsername("neo learner"), false);
  assert.equal(isValidUsername("admin;drop"), false);
});

test("a PIN is exactly six digits", () => {
  assert.equal(isValidPin("123456"), true);
  assert.equal(isValidPin("12345"), false);
  assert.equal(isValidPin("1234567"), false);
  assert.equal(isValidPin("12345a"), false);
  assert.equal(isValidPin(""), false);
});

test("a name maps to an internal address and back", () => {
  const email = usernameToEmail("neo");
  assert.equal(email, "nook.neo@users.nook.local");
  assert.equal(usernameFromEmail(email), "neo");
  assert.equal(usernameFromEmail("someone@example.com"), null);
  assert.equal(usernameFromEmail(null), null);
  assert.equal(identityMessages.mismatch.length > 0, true);
});
