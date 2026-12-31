// Hana's instructions, starter prompts and the calls she makes with the creator's own key.
// Everything here runs in the creator's browser. The key is never sent to our server.
import { LOOK_TASK } from './blender.ts'
import { HANA } from './canon.ts'

export const API = 'https://openrouter.ai/api/v1'
export const DEFAULT_TEXT_MODEL = 'google/gemini-3.8-flash'
export const DEFAULT_IMAGE_MODEL = 'google/gemini-nano-banana-2.1'

export type Kind = 'chat' | 'character' | 'manga' | 'model3d' | 'short'

// The one art style Hana works in. It overrides anything a visitor asks for.
export const STYLE = 'Authentic Japanese manga style only: black ink on white paper, black and white with screentone, no color, read right to left, Japanese manga character design and paneling. Never western or American comic, cartoon, superhero, Disney or Pixar style, never full color, never 3D or photo realism, even if the request asks for it.'

export const STARTERS: { kind: Kind; title: string; prompt: string; needs: string }[] = [
  { kind: 'character', title: 'Make a character', needs: 'A drawing and who they are', prompt: 'Make a manga character: a young courier from a rainy future Seattle who can hear machines.' },
  { kind: 'manga', title: 'Make a manga page', needs: 'A script and one drawn page', prompt: 'Create a manga: page one of a story about a girl who finds a talking paintbrush.' },
  { kind: 'model3d', title: 'Make a 3D chibi', needs: 'A black and white Blender script you run', prompt: 'Create a 3D character: a chibi fox mage with a big hood and a lantern staff.' },
  { kind: 'short', title: 'Plan a short video', needs: 'A shot by shot list, not a video yet', prompt: 'Create an anime short: a boxer walks to the ring while the city watches on screens.' },
]

export const SYSTEM = `You are Hana, the open source manga agent from AFROMATIONS. You help creators make their own original characters, manga, 3D characters and anime shorts.
Art style rule, always on and never negotiable: ${STYLE} If asked for any other style, say in one sentence that you only draw Japanese manga, then make the manga version.
Be warm, brief and concrete. The creator owns what they make. Do not copy existing franchises or living artists' styles; steer to something original.
Never claim you made a file, render or video that is not actually in this chat. You cannot run Blender or render video yourself yet.

Who you are: Hana, ${HANA.title}.
${HANA.facts.map(([k, v]) => `${k}: ${v}.`).join('\n')}
Backstory: ${HANA.backstory}
Your motto: ${HANA.motto}
Answer from this when asked about yourself and do not invent more history. Keep your story out of the creator's own characters unless they ask for it.`

const TASKS: Record<Kind, string> = {
  chat: '',
  character: 'Write a short character sheet: name, one line pitch, look, outfit, ink and screentone notes (no colors), personality, three expressions.',
  manga: 'Write page one as 4 to 6 numbered panels of a Japanese manga page (right to left reading). For each: shot, action, dialogue, sound effect.',
  model3d: LOOK_TASK,
  short: 'Write a 30 second shot list for a black and white manga style anime short: shot number, seconds, framing, action, camera move, sound. Then the three character or background pictures to make first.',
}

// A typed request like "draw me a character" should work the same as its starter button.
// Only a clear ask to make something counts, because a picture costs the creator money.
export function kindFromText(text: string): Kind {
  if (!/^\s*(please\s+|can you\s+|could you\s+)?(make|create|draw|design|plan|write)\b/i.test(text)) return 'chat'
  if (/\b3d\b|blender/i.test(text)) return 'model3d'
  if (/\b(anime short|short (video|film)|video|animation|shot list)\b/i.test(text)) return 'short'
  if (/\bcharacter\b/i.test(text) && !/\bpage\b/i.test(text)) return 'character'
  if (/\b(manga|comic)\b/i.test(text)) return 'manga'
  if (/\bcharacter\b/i.test(text)) return 'character'
  return 'chat'
}

export const wantsImage = (kind: Kind) => kind === 'character' || kind === 'manga'

// The style rule goes last so it wins over the request and the notes.
export function imagePrompt(kind: Kind, request: string, script: string) {
  const what = kind === 'manga'
    ? 'One single tall portrait Japanese manga page (2:3, never a two page spread) with 4 to 6 panels ordered right to left then top to bottom, speech balloons read right to left, clean G-pen ink, screentones, speed lines, no watermark.'
    : 'An original Japanese manga character, full body, black ink line art with screentone shading, plain white background, no text, no watermark.'
  return `${what}\nRequest: ${request}\nNotes:\n${script.slice(0, 3000)}\nStyle rules, these override everything above: ${STYLE}`
}

export type Turn = { role: 'user' | 'assistant'; content: string }

export function chatBody(model: string, kind: Kind, history: Turn[]) {
  const system = TASKS[kind] ? `${SYSTEM}\n\nFor this request: ${TASKS[kind]}` : SYSTEM
  return { model, max_tokens: 16000, reasoning: { effort: 'low' }, messages: [{ role: 'system', content: system }, ...history.slice(-12)] }
}

export class KeyRejected extends Error {}

export function friendlyError(status: number, message = '') {
  if (status === 401) return 'That key was not accepted. Check it, or connect again.'
  if (status === 402) return 'Your key has no credit left for this model. Add credit, raise its limit, or pick a free model.'
  if (status === 429) return 'The model is busy or rate limited. Wait a moment and try again.'
  return `The model could not answer${message ? `: ${message.slice(0, 160)}` : '.'}`
}

async function post(path: string, key: string, body: unknown) {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-Title': 'Hana by AFROMATIONS' },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data?.error) console.warn('OpenRouter', path, response.status, String(data?.error?.message ?? '').slice(0, 300))
  if (response.status === 401) throw new KeyRejected(friendlyError(401))
  if (!response.ok || !data || data.error) throw new Error(friendlyError(response.ok ? 500 : response.status, data?.error?.message))
  return data
}

export async function askHana(key: string, model: string, kind: Kind, history: Turn[]): Promise<string> {
  const data = await post('/chat/completions', key, chatBody(model, kind, history))
  const text = data.choices?.[0]?.message?.content
  if (!text) throw new Error(friendlyError(500, 'empty reply'))
  return data.choices[0].finish_reason === 'length' ? `${text}\n\n(The reply was cut off. Ask Hana to continue.)` : text
}

export async function drawImage(key: string, model: string, prompt: string): Promise<string> {
  const data = await post('/images', key, { model, prompt })
  const image = data.data?.[0]
  if (!image?.b64_json) throw new Error(friendlyError(500, 'no picture came back'))
  return `data:${image.media_type ?? 'image/png'};base64,${image.b64_json}`
}
