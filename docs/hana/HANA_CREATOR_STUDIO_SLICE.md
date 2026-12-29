# Hana Studio — creator-owned manga first

**Status:** private local creator-assembly proof; release HOLD.  
**Project:** AFROMATIONS, existing project contract `CLAUDE.md`.  
**Source baseline:** `c7e10e9b2d21068b1ddbe9efd349ad1fffe40534`; Vercel production deployment is on that commit, not this candidate.  
**Human ownership:** Tyshawn is the creator; public use of his original art, licensing, purchases and publication remain his/studio approval decisions. No real creator uploads, paid renders, products, accounts or deployment changes were made.

## INTENT

A serious independent artist with an original character should be able to use Hana to build a readable Japanese-style comic, keep authorship, and prepare a real saleable artifact without losing editable source files or control of their art. Dual is Client Zero; do not invent his canon or share private reference art. The product remains one AFROMATIONS studio with Hana as the operator, not a new app for each tool.

## PROVEN-BETTER-NEW CARD — Hana Creator Studio

Instinct: Artists want to tell their own stories and turn their original characters into finished, sellable work without giving up their creative control.

Primary: **Clip Studio Paint EX** — its stated target is comic, manga and animation artists who already draw, the closest fit to AFROMATIONS' artist-first audience. **Anifusion** owns the closest AI-assisted layout/reference/credit workflow and also markets to non-drawing writers; it is not a substitute for the artist audience. **Shueisha World Maker** owns low-friction storyboard creation and sharing. None of these vendor descriptions proves our users will pay.

**Proven — questions to resolve**
- First-run: Clip Studio's templates and Anifusion's no-card trial put users into a page quickly. Can a creator import existing art and see a useful page in minutes rather than face a long prompt/configuration flow?
- Core loop: Clip Studio EX offers multi-page management, paneling, bubbles and export; Anifusion supports per-panel revision and reusable references. Are we preserving chapter iteration, undo, layout and export rather than reinventing the fundamentals as an AI chat thread?
- Retention/moat: Both save project/character material; Anifusion has character sheets and user libraries. Do creators return to their own growing worlds, revision history and references instead of chasing a disposable generation?
- Monetization: Clip Studio has one-time and recurring licenses; Anifusion publishes $9/$24 monthly tiers plus usage credits. Can AFROMATIONS prove positive gross margin for a finished outcome before pricing cloud generation? Existing partner-package pricing is a separate, unvalidated service offer.
- Distribution: Clip Studio Share supports right-to-left, left-to-right and vertical readers, own-image upload and sharing. Is the exported chapter portable to a reader or printer without platform lock-in? World Maker's storyboard/community tools support sharing only after a creator chooses to share.
- Acquisition: Anifusion uses a free browser tool and public examples; Clip Studio markets with artist work. Can Dual's actual original page and finished motion proof be the honest example instead of a generic promise?

**Better — hypotheses (not proven advantages)**
- Anifusion conditions on reference images and optionally trains LoRA; will existing artists prefer non-training-by-default, locked reference art, and editable human-authored layers? Test five unrelated artists using their own authorized drawings, compare corrections required.
- A creator's original image should remain intact, with a traceable derivative. Does exact source checksum, portable chapter format and transparent approval make the experience more trustworthy than model-first creation? Observe whether creators can recover and revise an exported project.
- Clip Studio offers control but requires manual creation; generated panels need inspection. Can Hana reduce the boring assembly and lettering steps without removing artistic decisions? Time one completed 4-panel page in their current workflow and ours.
- Adjacent shape: instead of selling a general SaaS, offer a human-finished manga issue or animation teaser service (existing Character Launch Agent product) first; test one stranger's paid pilot, explicit scope and revision limit. Do not promise conversion.
- Distribution: compare a portable print-ready proof and shareable reader demo with a tool-only workflow. Does this create an observable buyer or reader action? Test one Dual chapter preview with the owner's approval, one opt-in CTA, no paid traffic.

**New — unproven; keep isolated from the working manual editor**
- Hana's automatic multi-panel generation from a single original reference must preserve facial features, outfit, proportions and story continuity. Test one drawing and four panels, artist judges; require honest HOLD on drift.
- Image-to-animation is a separate expensive fidelity/temporal problem. Test one approved six-second motion shot and count usable frames, compute cost and correction time before extending to 30 seconds.
- A commercial pipeline from chapter to print or merchandise requires owned inventory, verified rights, secure payment and one actual fulfillment proof. Test with sandbox/mock checkout first; real order is separately approved.
- Automated assistant approvals, multi-tenant creator uploads and recurring revenue are high consequence. Test unauthorized/cross-tenant access, exact approval binding, spending limits, idempotency and export/deletion; release cannot depend on unverified automation.
- Creator acquisition by public reading or collaborative licensing is not proven for AFROMATIONS. Test one signed-off sample and five unrelated artists' completion/return behavior before building a public marketplace.

Graveyard: [Komiko official sunset notice](https://komiko.app/) says purchases have ended; [Dashtoon Studio closed](https://www.dashtoon.com/create). Do not guess why either company exited. These are real availability risks for provider-locked studios, not proof that our offer will sell. The local assembly floor must remain usable offline when vendors fail.

Anti-signal: Tyshawn being the first creator is essential for craft and product feedback, not independent demand proof. Existing code, family enthusiasm, and source counts do not establish traction. No independent willingness-to-pay study or representative low-rating review corpus was verified in this bounded sweep.

Sources:
- [Clip Studio manga workflow](https://www.clipstudio.net/en/comics-manga/), [multi-page and right binding](https://tips.clip-studio.com/en-us/articles/2158), [pricing](https://www.clipstudio.net/en/purchase/), [Share](https://share.clip-studio.com/en-us)
- [Anifusion manga creator](https://anifusion.ai/manga-creator/), [pricing](https://anifusion.ai/pricing/), [help](https://anifusion.ai/help/)
- [Shueisha World Maker](https://worldmaker.app/lp/en/)
- [Komiko](https://komiko.app/), [Dashtoon Studio](https://www.dashtoon.com/create)

Sharpest tensions: art control versus speed; private portable work versus provider convenience; predictable paid outcomes versus unbounded generation costs. Actual identical-character quality and repeat paid use are not yet proven. This card is evidence and questions, not a venture verdict.

## SPEC — reuse before addition

Existing real components: `hanna-backend/tools/manga-creator-mcp/server.py` (tool surface), `@yui540/comimi` + `MangaChapterReader` (reader), existing `hana_manga_*` schema (series/chapter/page), studio-core DAG/agent, Hono Hana harness, artist covenant and commerce pages. Existing `/studio` and `/hana` are presentation pages, not a full drawing-to-manga editor. Existing manga tool used to return hypothetical output paths, and generation services are mock-backed. Existing auth, ownership, API cost control, and payment implementation must be hardened independently before connecting a hosted creator tool.

No second router or duplicative agent. Use the existing local manga MCP server for actual artifact assembly, and Comimi for a future integrated reader after authorization and manifest checks. Imported art is the creator's original, never a training input by default. For the first real output use (with permission) Dual reference and actual original art, or clearly labeled synthetic fixtures for tests.

Pilot contract:
1. Owner explicitly configures a private local workspace, places authorized PNG/JPEG/WebP originals in its inbox, confirms rights on import.
2. Hana creates a durable project and real 0-based panels in reading sequence. Japanese manga reads right-to-left within each row, top-to-bottom, and uses right binding. Page numbers remain chronological; never reverse the story.
3. Hana preserves the exact original hash, assembles images without overwriting, saves dialogue/lettering and state, verifies each panel has actual art. Prompt-only panels remain plans.
4. Render PNG/JPEG with actual image bytes, and export real multi-page PDF and CBZ with right-to-left metadata. No published state, no paid calls, no network. This is a local assembly tool, not AI art generation or print-vendor proof.
5. English/Spanish lettering is the pilot; vertical Japanese type, custom layouts, full bleed, native layered export, browser upload/auth and PDF print prepress remain HOLD until supported and independently tested. No claim of professional print readiness based on this alone.

## Hana anime routing (references only)

Retain one Vibe Engineering W8 route. Candidate source register: [Anime Studio recipe, pinned draft #152](https://github.com/executiveusa/vibe-engineering/blob/2db0c612c8bc6686bd1999e3999f034dc3b56944/skills/video/cinematic-video-studio/recipes/anime-studio/sources.json). This is an unmerged reference, not production authority or permission to install. Before moving to a particular engine, review license for code, weights, models, dependencies, datasets and commercial use at the exact revision; verify GPU and quote any cost. No automatic installations, downloads, paid models or external art transfer.

Board: Storyboarder; look: IP-Adapter; motion: ComfyUI, ToonCrafter, FramePack, Practical-RIFE, LTX-Video; finish: OpenToonz, anime-segmentation, AniDoc, Natron, waifu2x. Maintain upstream provenance and replace adapters through a reviewed House upgrade. Use owner-approved character sheets, poses, color palette, line weights, negative continuity rules, shot plan, timing and approval evidence. Preserve canonical Dual art; do not infer or alter story decisions without Tyshawn.

## BUILD / PROOF / SHIP

First independent slice: local actual page rendering, editable project manifest, source hash checks, real ordered PDF+CBZ. Run `python -m unittest -v test_local_manga` from the existing manga MCP directory with its requirements installed into an isolated environment. The test fixture provides four different panel colors and two pages; inspect RTL/LTR placement, missing art, invalid input, persisted bubbles, PDF direction and CBZ page order. No provider calls or real account data.

Next vertical slice (not approved for release): owner-only workspace with verified identity and private creator files; native preview/editor and safe import; Comimi binding; Hana continuity + one independently reviewed reference-conditioned shot; safe checkout/fulfillment adapter. Preserve existing deployment. Provider credentials server-side and scope-bound, no guest-run paid jobs, no user-controlled price or unchecked release, no live order before separately authorized. Business proof is one unrelated paying creator and delivered original project file/receipt, not the existence of Stripe.

Rollback: keep main unchanged; drop this candidate branch or revert exact commit if later approved. Local projects and exports remain in creator-controlled workspace. Keep release HOLD until independent review, security hardening, browser proof, source/rights review and an owner-approved production rollout.

## Addendum — Hana video migration

The existing OpenMontage MCP gains read-only W8 route inspection, exact Vibe draft plan validation, and an actual bounded local FFmpeg motion-comic tool; old unverified render requests now return HOLD. See [Hana video production](../../hanna-backend/skills/hana-video-production/SKILL.md). All creative assets stay outside this public source repo. No new provider, accounts, training, payments or hosted execution. The real character-motion lane still requires approved runtime and comparative proof.
