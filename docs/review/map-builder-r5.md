# Map Builder R5 · Vessel packs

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

## Verification on main `c6e8962`

`npm run typecheck`, `npm test` (348 passed, 9 skipped) and `npx expo export --platform web` passed. The switch-off comparison used the main and candidate web exports on localhost:8088, in both languages at both widths. All 52 comparisons matched main for visible text, button counts and frame counts, with zero page errors. Only the live wave countdown and relative Activity times were normalized. The routes were Overview, city map, Hunts, Corrupted Capsules, Levels, Review queue, Members, Activity and Journey. Explore, Passport, Today’s Hunt calendar and City Hunts were also opened.

Each held migration passed alone on a disposable local database. Both local and hosted PostgreSQL ran all three together in R4 → R5 → R6 order in a transaction ending in `ROLLBACK`. The production baseline was migration `20261204011150`. The checks exercised real nearby spawns and compared their elite tiers with #240, filled nine three-quest hunt dates from a pool with eight eligible items of one type, and confirmed a reused item acquired a fresh quest snapshot. All eight older Undo function bodies were preserved. All 29 historical action/target combinations, plus unrecorded action literals in the dispatchers, were routed to the original entry point using a savepoint probe. A subsequent hosted read found zero held migration versions, release RPCs or vessel-pack buckets. The combined test is in draft #238 at `supabase/tests/map_builder_r456_rollback.sql`.

The original local database was restored at migration `20261122225909` with zero auth users. All seven Time Capsule containers were verified stopped, and the original Docker volume was preserved.
