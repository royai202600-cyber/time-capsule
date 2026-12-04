# Map Builder R5 · Vessel packs

## Final screen review

R5 has no vessel screen or backend changes in this revision. Its branch now builds on R4. Activity preserves the owner checks and recognizes both city/starter and pack actions. The screenshots below link to the branches that own each screen.

| Screen | 繁中 phone | 繁中 desktop | English phone | English desktop |
|---|---|---|---|---|
| Starter rows | [375 px](map-builder-r4/starter-zh-375.png) | [1440 px](map-builder-r4/starter-zh-1440.png) | [375 px](map-builder-r4/starter-en-375.png) | [1440 px](map-builder-r4/starter-en-1440.png) |
| Tokyo city card | [375 px](map-builder-r4/staff-zh-375.png) | [1440 px](map-builder-r4/staff-zh-1440.png) | [375 px](map-builder-r4/staff-en-375.png) | [1440 px](map-builder-r4/staff-en-1440.png) |
| Admin navigation on Waypost levels | [375 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/nav-zh-375.png) | [1440 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/nav-zh-1440.png) | [375 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/nav-en-375.png) | [1440 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/nav-en-1440.png) |
| Private hunt detail | [375 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/hunt-zh-375.png) | [1440 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/hunt-zh-1440.png) | [375 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/hunt-en-375.png) | [1440 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/hunt-en-1440.png) |

The starter and hunt captures use the development sample on localhost:8088. The Journey capture uses an authenticated local session and a browser fixture for the held city-catalog RPC. Branches are stacked against main `0583022` in R4 → R5 → R6 order. No migration was run for this screen pass.

TypeScript and the web export passed. Vitest passed 349 tests with nine skipped. For the switch-off comparison, main and candidate web exports use the same signed-in local database clone. The unchanged older local schema is supplemented with browser responses for the owner’s remote-walk permission, city Landmarks and City Hunts. The latter two use the local rows. The comparison checks text, button and frame counts, and browser errors across nine routes and four tabs in both languages and widths.

Held migration `20261204012505`. `MAP_BUILDER_R5_BACKEND` is off in production. To exercise the authenticated local backend, use the local Supabase URL and anon key in `mobile/.env.local`, then run `cd mobile && EXPO_PUBLIC_MAP_BUILDER_R5_BACKEND=1 npm run web`. Open [the localhost screen](http://localhost:8088/admin/vessel-packs). For the signed-out development sample use `EXPO_PUBLIC_ADMIN_SAMPLE=1 npm run web` from `mobile`.

The fixture directory `docs/fixtures/classic-mixtape/` contains the approved mixtape layers, matching crack overlay and resized previews. In the web upload picker select all ten files together. Asset paths use `classic/<pack UUID>/<file>`. The bucket is private. Preview and player reads use expiring signed URLs. The server checks role, pack state, immutable objects, MIME, size and motion-file digest. The upload screen also decodes images and checks square dimensions and both preview sizes.

The original draft exercised upload and approval locally. For this re-review the browser read the approved fixture from disk through local signed-image request responses. Pack metadata, placement options, publication and Undo used the local database. The re-review uploaded no objects.

## Local browser captures

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile](map-builder-r5/zh-375.png) | ![Chinese desktop](map-builder-r5/zh-1440.png) |
| English | ![English mobile](map-builder-r5/en-375.png) | ![English desktop](map-builder-r5/en-1440.png) |

## Approved pack previews

Each capture shows the approved pack in the local review screen. It uses the existing mixtape artwork and the private pack manifest.

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Traditional Chinese mobile](map-builder-r5/pack-zh-375.png) | ![Traditional Chinese desktop](map-builder-r5/pack-zh-1440.png) |
| English | ![English mobile](map-builder-r5/pack-en-375.png) | ![English desktop](map-builder-r5/pack-en-1440.png) |

## Published Shop vessel

A cold signed-in Shop load displayed Diabolo / 扯鈴 in each configuration. The fixture was published and subsequently undone in the disposable local database.

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile Shop](map-builder-r5/shop-zh-375.png) | ![Chinese desktop Shop](map-builder-r5/shop-zh-1440.png) |
| English | ![English mobile Shop](map-builder-r5/shop-en-375.png) | ![English desktop Shop](map-builder-r5/shop-en-1440.png) |

## City and time controls

The placement editor uses the admin city chips and the same daily and seasonal controls as the Corrupted Capsule spawn editor. The browser selected a second city, opened the hour range and entered a December date range at both widths in both languages. The twelve seeded ideas have separate Traditional Chinese and English descriptions. The idea screen displays the current language and a short Reference link.

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Pack placement, zh, 375 px](map-builder-r5/placement-zh-375.png) | ![Pack placement, zh, 1440 px](map-builder-r5/placement-zh-1440.png) |
| English | ![Pack placement, en, 375 px](map-builder-r5/placement-en-375.png) | ![Pack placement, en, 1440 px](map-builder-r5/placement-en-1440.png) |

## Earlier migration verification on main `c6e8962`

`npm run typecheck`, `npm test` (348 passed, 9 skipped) and `npx expo export --platform web` passed. The switch-off comparison used the main and candidate web exports on localhost:8088, in both languages at both widths. All 52 comparisons matched main for visible text, button counts and frame counts, with zero page errors. Only the live wave countdown and relative Activity times were normalized. The routes were Overview, city map, Hunts, Corrupted Capsules, Levels, Review queue, Members, Activity and Journey. Explore, Passport, Today’s Hunt calendar and City Hunts were also opened.

Each held migration passed alone on a disposable local database. Both local and hosted PostgreSQL ran all three together in R4 → R5 → R6 order in a transaction ending in `ROLLBACK`. The production baseline was migration `20261204011150`. The checks exercised real nearby spawns and compared their elite tiers with #240, filled nine three-quest hunt dates from a pool with eight eligible items of one type, and confirmed a reused item acquired a fresh quest snapshot. All eight older Undo function bodies were preserved. All 29 historical action/target combinations, plus unrecorded action literals in the dispatchers, were routed to the original entry point using a savepoint probe. A subsequent hosted read found zero held migration versions, release RPCs or vessel-pack buckets. The combined test is in draft #238 at `supabase/tests/map_builder_r456_rollback.sql`.

The original local database was restored at migration `20261122225909` with zero auth users. All seven Time Capsule containers were verified stopped, and the original Docker volume was preserved.

## Release preparation — 2026-12-04

Rebased onto released R4 main `ab859be`. The only rebase conflict was the task-board status; both release entries were retained. TypeScript, 349 Vitest tests (9 skipped), and web export passed. PR #239 now targets main and is ready. A signed-in production baseline captured all 52 existing routes/tabs at 375 and 1440 px in Traditional Chinese and English before R5 merge. R5 remains off and its migration remains held pending the release gates.

### Production release checkpoint — 2026-12-04

CI `47299947240` passed on `8391f4b37303b56b888b73b10e779f6c40e51c00`. Roy's owner account squash-merged #239 as `6aaa3ae03ed99782055512562077d52d6b4a3363`. Vercel deployment `dpl_7C4ofLRZSRMfDEzrWt12TjLB2W9X` is READY on that commit with R5 off and R4 on.

All 52 switch-off comparisons matched (13 views × Traditional Chinese/English × 375/1440 px). The initial baseline came from production R4. The city wave counts were rechecked against an exact local export of released R4 `ab859be` using the same hosted database, and the Journey balance was recaptured after loading completed. Only the wave countdown and relative Activity times were normalized. No gameplay data was mocked.

A hosted transaction-and-rollback applied R5 and passed twelve seeded ideas, owner approval, Shop/spawn publication and Undo. The original game-nearby, Today's Hunt and all older Undo function bodies remained byte-for-byte intact. A subsequent read confirmed zero R5 migration rows and zero vessel-pack buckets.

The hosted CLI dry run is waiting at another macOS Keychain request for the saved Supabase credential. Computer use explicitly refuses Apple's SecurityAgent, so Roy was asked to allow the existing request. The migration has not been applied, R5 is still off, and R6 and quota release work have not started. The R5 activation guard change is prepared locally at `60d7080`, with TypeScript, 349 tests (nine skipped), and production export passing; it is not on main.

The disposable comparison owner was removed. Forty-seven account/reference checks returned zero. All seven Time Capsule Docker containers remain stopped with the original volume preserved. No vessel files were uploaded during this R5 checkpoint.
