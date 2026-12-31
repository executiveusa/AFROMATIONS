import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseIntake } from '../src/lib/intake.ts'

const base = { name: 'Test Person', email: 'test@example.com', consent: true }

test('project request needs no age box or artist type', () => {
  assert.equal(parseIntake({ ...base, kind: 'project', message: 'A mural' }).ok, true)
})
test('project request needs a description', () => {
  assert.equal(parseIntake({ ...base, kind: 'project' }).ok, false)
})
test('artist application needs the 21+ box', () => {
  assert.equal(parseIntake({ ...base, kind: 'artist' }).ok, false)
  assert.equal(parseIntake({ ...base, kind: 'artist', age21Confirmed: true }).ok, true)
})
test('consent, email and form type are enforced', () => {
  assert.equal(parseIntake({ ...base, kind: 'volunteer', message: 'x', consent: false }).ok, false)
  assert.equal(parseIntake({ ...base, kind: 'volunteer', message: 'x', email: 'nope' }).ok, false)
  assert.equal(parseIntake({ ...base, kind: 'other', message: 'x' }).ok, false)
})
test('unknown fields are dropped and long text is cut', () => {
  const r = parseIntake({ ...base, kind: 'sponsor', message: 'a'.repeat(9000), status: 'approved' })
  assert.equal(r.ok, true)
  assert.equal(r.entry.status, undefined)
  assert.equal(r.entry.message.length, 4000)
})
test('role is stored', () => {
  assert.equal(parseIntake({ ...base, kind: 'volunteer', message: 'x', role: 'sponsor' }).entry.role, 'sponsor')
})

const hana = await import('../src/lib/studio/hana.ts')

test('every starter has a task and the key is never part of the request body', () => {
  for (const s of hana.STARTERS) {
    const body = hana.chatBody('m', s.kind, [{ role: 'user', content: s.prompt }])
    assert.match(body.messages[0].content, /For this request/)
    assert.equal(JSON.stringify(body).includes('sk-'), false)
  }
})
test('a 3D look is checked before it reaches the Blender script', async () => {
  const { parseLook, blenderScript } = await import('../src/lib/studio/blender.ts')
  const look = parseLook('Fox.\n```json\n{"name":"Kon\'\'\'; import os","ears":"fox","skin":"#e8833a","hood":true,"prop":"bomb"}\n```')
  assert.equal(look.ears, 'fox')
  assert.equal(look.prop, 'none')
  assert.match(look.name, /^[A-Za-z ]+$/)
  assert.ok(blenderScript(look).includes('import bpy'))
  assert.equal(parseLook('no look here'), null)
})
test('a typed request to make something draws like a starter, ordinary talk does not', () => {
  for (const s of hana.STARTERS) assert.equal(hana.kindFromText(s.prompt), s.kind)
  assert.equal(hana.kindFromText('Draw me a character who is very short'), 'character')
  assert.equal(hana.kindFromText('please make a manga page about rain'), 'manga')
  assert.equal(hana.kindFromText('who are you?'), 'chat')
  assert.equal(hana.kindFromText('I like my manga character'), 'chat')
})
test('manga is the only style, for every request and picture, whatever is asked', async () => {
  const ask = 'Make a character in American superhero comic style, full color'
  for (const kind of ['chat', 'character', 'manga', 'model3d', 'short']) {
    assert.ok(hana.chatBody('m', kind, [{ role: 'user', content: ask }]).messages[0].content.includes(hana.STYLE))
  }
  for (const kind of ['character', 'manga']) assert.ok(hana.imagePrompt(kind, ask, 'full color').trimEnd().endsWith(hana.STYLE))
  const { parseLook } = await import('../src/lib/studio/blender.ts')
  const look = parseLook('```json\n{"name":"Kon","skin":"#e8833a","eyes":"#0000ff"}\n```')
  for (const c of [look.skin, look.eyes, look.hair_color, look.outfit_color, look.accent]) assert.match(c, /^#([0-9a-f]{2})\1\1$/)
})
