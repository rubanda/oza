/**
 * Server-side duplicate-submit protection for mutations that are not naturally
 * idempotent (e.g. recording a cash advance).
 *
 * Keys are scoped in-process. Cloud Agents / serverless may have multiple
 * instances, so callers should still disable buttons while pending; this catches
 * double-clicks that arrive close together on the same instance.
 */

const recentKeys = new Map<string, number>()
const DEFAULT_TTL_MS = 30_000

function prune(now: number, ttlMs: number) {
  for (const [key, seenAt] of recentKeys) {
    if (now - seenAt > ttlMs) recentKeys.delete(key)
  }
}

export function claimIdempotencyKey(
  key: string | null | undefined,
  ttlMs = DEFAULT_TTL_MS
): { claimed: boolean; duplicate: boolean } {
  if (!key) return { claimed: true, duplicate: false }

  const now = Date.now()
  prune(now, ttlMs)
  const existing = recentKeys.get(key)
  if (existing !== undefined && now - existing <= ttlMs) {
    return { claimed: false, duplicate: true }
  }
  recentKeys.set(key, now)
  return { claimed: true, duplicate: false }
}

/** Test helper — clears the in-memory store. */
export function resetIdempotencyKeysForTests() {
  recentKeys.clear()
}
