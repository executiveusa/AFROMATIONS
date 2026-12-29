# SKILL: hana-comimi-manga-reader

**Agent:** Hana (花)  
**Version:** 1.1.0 candidate  
**Status:** Local assembly proof; hosted creator write/publish HOLD until independently reviewed.

## What this skill does

Hana is the studio assistant. The existing local manga-creator MCP assembles authorized drawings into real manga pages and files; Comimi is the reader, not an image generator. Use the existing AFROMATIONS artist covenant and [creator studio decision record](../../../docs/hana/HANA_CREATOR_STUDIO_SLICE.md). The owner's original character art stays the authoritative reference. No new agent or separate project.

## Triggers

- Create a manga chapter from my drawings or an approved original character.
- Add pages, change panels or lettering, export a chapter.
- Review right-to-left page flow; produce a motion storyboard or anime plan.
- Prepare a publication package without publishing.

## Local procedure

1. Read the artist covenant and approved project canon. Confirm rights for each source image and the owner-selected private local workspace; do not upload to an outside engine or train on artwork by default.
2. Run the existing `hanna-backend/tools/manga-creator-mcp/server.py` as a local stdio server with its requirements in an isolated environment, `HANA_MANGA_WORKSPACE` set to a private local folder. Stage only approved image files in its inbox, not the entire archive.
3. Call `create_manga` with author and title, reading_direction=rtl for Japanese-style manga. Add a page with a supported layout. Add actual panel art via art_file and rights_confirmed; art_prompt alone is planning, not generation. Use zero-based reading order from right to left within each row, top to bottom; do not reverse chronological pages.
4. Add or revise dialogue and text bubbles. The current local pilot supports English/Spanish lettering; Japanese vertical type is HOLD. Use contain by default; cover only as an artist-approved derivative crop.
5. Call render_page; inspect actual output before claiming success. Export PDF and CBZ; read back page count, right binding, checksum and expected order. Store the original art, editable project JSON and artifact receipts in the private workspace.
6. Any missing art, invalid source, failed decode or unavailable export means HOLD, not a fake output path. The local pilot does not call a generation provider, publish, place print orders or spend.

## Drawing-to-anime workflow

Use one Vibe W8/Cinematic Video Studio workflow. [Pinned draft Anime Studio register](https://github.com/executiveusa/vibe-engineering/blob/2db0c612c8bc6686bd1999e3999f034dc3b56944/skills/video/cinematic-video-studio/recipes/anime-studio/sources.json) is reference-only pending independent adoption: storyboard → character sheets and reference conditioning → timing and motion → ink/color/composite → proof. All 12 upstream references live there; do not fork or duplicate them here. Verify the code/model weight license, hardware, privacy and cost before running any adapter. Dual must follow existing approved character canon, not a generated replacement. Use original creator-owned art; no private/reference material posted without approval.

## Hosted chapter / lesson / publishing (HOLD)

Reuse the existing `hana_manga_*` schema and Comimi reader after secure authenticated owner/tenant scoping, safe private asset storage, authorization of chapter reads/writes and approval gates are implemented and independently tested. Do not use the current hosted API or direct database edits to create/publish chapters as an anonymous client. Never treat a route returning 200 or a manifest as publication proof. No implicit publishing, training, licensing, outreach or spending.

For a release, verify chapter, page images and visibility, default to private/draft, obtain specific owner authorization, check exact manifest and signed asset access in the reader, and record the release receipt. Social materials can be prepared as drafts only. No claims of a paid or live chapter before proof.

## Series reference (source seed, not verified live state)

| Slug | Title | Direction |
|------|-------|-----------|
| dual | DUAL | RTL |
| hana-warriors-of-light | Hana: Warriors of Light | RTL |
| owpil | O.W.P.I.L | LTR |
| hana-academy | Hana Academy | LTR |
