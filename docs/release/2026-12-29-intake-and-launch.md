# Intake and launch fixes (Vibe Engineering)

## Intent
Every public form on the site reaches storage, or the visitor is told it did not. No invented content is shown.

## Spec
- One endpoint, `POST /api/intake`, for artist, project, Hana and community forms.
- Entries are private JSON files in Vercel Blob under `intake/<form>/`.
- No storage configured means HTTP 503, never a false "received".
- "I Have a Project" opens a project form, not the artist application.
- Empty media boxes and placeholder cards are removed.
- `/admin/*` returns 404 until it has sign-in.
- No prices or payments are added.

## Plan and rollback
Branch `fix/intake-and-launch-20261229`, preview first, owner approval before `main`.
Rollback: revert the merge commit, or use Vercel Instant Rollback.

## Proof
- `node --experimental-strip-types --test tests/intake.test.mjs`
- `npm run build`
- Preview: submit a test entry on each form and read it back from Blob.

## Verdict
HOLD until owner approval and an independent review. The builder does not judge its own work.
