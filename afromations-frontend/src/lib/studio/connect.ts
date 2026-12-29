// Where the creator's key lives, and one click sign in with OpenRouter (PKCE).
const KEY = 'hana.key'
const VERIFIER = 'hana.verifier'

export const readKey = () => sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY) ?? ''

export function saveKey(key: string, remember: boolean) {
  forgetKey()
  ;(remember ? localStorage : sessionStorage).setItem(KEY, key)
}

export function forgetKey() {
  sessionStorage.removeItem(KEY)
  localStorage.removeItem(KEY)
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export async function startConnect() {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)))
  sessionStorage.setItem(VERIFIER, verifier)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const url = new URL('https://openrouter.ai/auth')
  url.searchParams.set('callback_url', `${location.origin}/`)
  url.searchParams.set('code_challenge', base64url(new Uint8Array(digest)))
  url.searchParams.set('code_challenge_method', 'S256')
  location.assign(url.toString())
}

// Returns true when a key arrived from the sign in page.
export async function finishConnect() {
  const url = new URL(location.href)
  const code = url.searchParams.get('code')
  const verifier = sessionStorage.getItem(VERIFIER)
  if (!code || !verifier) return false
  url.searchParams.delete('code')
  history.replaceState(null, '', url.pathname + url.search)
  sessionStorage.removeItem(VERIFIER)
  const response = await fetch('https://openrouter.ai/api/v1/auth/keys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.key) throw new Error('Sign in did not finish. Try again.')
  saveKey(data.key, false)
  return true
}
