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

const { hanaRequest } = await import('../src/lib/hana-request.ts')

test('a finished Hana chat is a valid project request', () => {
  const answers = { projectType: 'A mural', details: 'A wall on Rainier Ave', timeline: 'No rush', name: 'Test Person', email: 'test@example.com' }
  const result = parseIntake(hanaRequest(answers, true))
  assert.equal(result.ok, true)
  assert.equal(result.entry.projectType, 'A mural')
  assert.equal(parseIntake(hanaRequest(answers, false)).ok, false)
})
