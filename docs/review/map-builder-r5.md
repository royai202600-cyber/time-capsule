# Map Builder R5 · Vessel packs

Held migration `20261203211505`. `MAP_BUILDER_R5_BACKEND` is off in production. To exercise the authenticated local backend, use the local Supabase URL and anon key in `mobile/.env.local`, then run `cd mobile && EXPO_PUBLIC_MAP_BUILDER_R5_BACKEND=1 npm run web`. Open [the localhost screen](http://localhost:8088/admin/vessel-packs). For the signed-out development sample use `EXPO_PUBLIC_ADMIN_SAMPLE=1 npm run web` from `mobile`.

The fixture directory `docs/fixtures/classic-mixtape/` contains the approved mixtape layers, matching crack overlay and resized previews. In the web upload picker select all ten files together. Asset paths use `classic/<pack UUID>/<file>`. The bucket is private. Preview and player reads use expiring signed URLs. The server checks role, pack state, immutable objects, MIME, size and motion-file digest. The upload screen also decodes images and checks square dimensions and both preview sizes.

A local browser uploaded the fixture and displayed the review screen. The local API approved it, placed it in Shop, a city spawn pool, and a draft Landmark in turn, and undid each placement. The local GoTrue container signs ES256 tokens while this older Storage container accepts HS256. Storage testing used the existing local session’s claims signed with the local development secret. Other role tests can use the unmodified GoTrue session. No new artwork was generated.

## Local browser captures

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile](map-builder-r5/zh-375.png) | ![Chinese desktop](map-builder-r5/zh-1440.png) |
| English | ![English mobile](map-builder-r5/en-375.png) | ![English desktop](map-builder-r5/en-1440.png) |

## Approved pack previews

Local publication tests covered all three placements, Shop acquisition and Undo. A changed spawn rule made Undo refuse to overwrite it. The signed-in browser decoded 15 image elements from the local private bucket in each configuration.

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Traditional Chinese mobile](map-builder-r5/pack-zh-375.png) | ![Traditional Chinese desktop](map-builder-r5/pack-zh-1440.png) |
| English | ![English mobile](map-builder-r5/pack-en-375.png) | ![English desktop](map-builder-r5/pack-en-1440.png) |

## Verification

`npm run typecheck`, `npm test` and `npx expo export --platform web` passed. Vitest reported 340 passing and nine skipped. All three held migrations applied in order in a disposable local database. Each also passed on its own locally and in a separate hosted transaction ending in `ROLLBACK`. A hosted read found zero recorded versions, zero release RPCs and zero new buckets.

With the production switch off, Chrome compared the candidate export with main `98da492` at 375 and 1440 px in both languages. The 36 comparisons covered Overview, city map, Hunts, Corrupted Capsules, Levels, Review queue, Members, Activity and Journey. Visible text, button counts and iframe counts matched after normalizing the live wave and relative Activity times. The browser reported zero page errors.

## Published Shop vessel

A cold signed-in Shop load fetched the local published pack and displayed Diabolo / 扯鈴 with its signed artwork at both widths. The language provider refreshes the name and description when the catalog finishes loading. The eight existing Shop image elements matched main in decoded artwork and intrinsic dimensions. The extra server vessel appeared alongside them. The local publication was then undone.

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile Shop](map-builder-r5/shop-zh-375.png) | ![Chinese desktop Shop](map-builder-r5/shop-zh-1440.png) |
| English | ![English mobile Shop](map-builder-r5/shop-en-375.png) | ![English desktop Shop](map-builder-r5/shop-en-1440.png) |
