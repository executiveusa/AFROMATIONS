# OpenMontage integration — Hana production route

Use the existing [Hana video production skill](../../../skills/hana-video-production/SKILL.md) and approved W8 source pins. This route replaces old example cost tables and generic default style claims: they are not authorization, quotes or verified production capabilities.

Hana first calls `inspect_production_route` with the current stage and specific deliverable. Use board → look → motion → finish → proof, keeping source art and authorial choices private. For anime, run `validate_anime_plan` on an original integer-frame shot plan. PLAN_VALID is planning only and always HOLD for release. No training on reference art, paid provider requests or automatic installs.

For the bounded private motion-comic lane, put approved creator-owned stills into the local HANA_VIDEO_WORKSPACE inbox. Call `render_motion_comic` with relative filenames, explicit rights confirmation, per-shot seconds and camera hold or push-in. Inspect rendered MP4, hash and frame receipt. This is still-based camera motion, not character pose animation. Original or cleared audio and full pose animation require separate reviewed workflows.

The existing `create_project` and `add_scene` tools create local planning metadata only. `render_video` stays HOLD until a genuine authenticated OpenMontage adapter with verified render bytes, exact cost approval and private project scope is independently proven. Do not infer that an available vendor library or a returned output path means rendering works.

If production is later authorized, hand approved timeline and selected takes to the existing OpenMontage studio; do not duplicate it or introduce a second video editor, agent or paid provider. Use reviewed local NLE/FFmpeg finishing for existing authorized assets. All release, publishing, licensing and spending remain the owner's decisions.
