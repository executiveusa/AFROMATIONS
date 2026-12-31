// One free picture per visitor, paid by the studio. Three independent limits keep the spend under $10:
// the provider key's own $10 limit, a fixed number of tries, and one try per visitor.
import { imagePrompt, type Kind, type Lettering } from './studio/hana.ts'

export const MAX_TRIES = 150
export const MAX_DOLLARS = 10
export const MAX_REQUEST = 300

export type FreeKind = Extract<Kind, 'character' | 'manga'>
export const isFreeKind = (kind: unknown): kind is FreeKind => kind === 'character' || kind === 'manga'

// claim must be atomic: it returns false when the path already exists.
export type Ledger = {
  claim: (path: string) => Promise<boolean>
  count: (prefix: string) => Promise<number>
  release: (path: string) => Promise<void>
}

// The provider must itself refuse to spend past $10, and must never refill. Anything else is not safe to use.
export function keyIsCapped(info: { limit?: number | null; limit_reset?: string | null; limit_remaining?: number | null } | undefined) {
  return !!info && typeof info.limit === 'number' && info.limit > 0 && info.limit <= MAX_DOLLARS && !info.limit_reset &&
    typeof info.limit_remaining === 'number' && info.limit_remaining > 0.1
}

export async function reserve(ledger: Ledger, visitor: string): Promise<'ok' | 'used' | 'gone'> {
  const mine = `free-try/visitor/${visitor}`
  if ((await ledger.count('free-try/slot/')) >= MAX_TRIES) return 'gone'
  if (!(await ledger.claim(mine))) return 'used'
  // Numbered slots are claimed one by one, so two visitors at once can never share or skip past the last one.
  for (let n = (await ledger.count('free-try/slot/')) + 1; n <= MAX_TRIES; n++) {
    if (await ledger.claim(`free-try/slot/${n}`)) return 'ok'
  }
  await ledger.release(mine)
  return 'gone'
}

export function freeBodies(kind: FreeKind, request: string, lettering: Lettering = 'en') {
  return {
    history: [{ role: 'user' as const, content: request }],
    image: (script: string) => imagePrompt(kind, request, script, lettering),
  }
}
