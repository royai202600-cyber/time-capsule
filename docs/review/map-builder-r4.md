# Map Builder R4 · Cities and starter packs

Held migration `20261203211504`. `MAP_BUILDER_R4_BACKEND` is off in production. To exercise the authenticated local backend, use the local Supabase URL and anon key in `mobile/.env.local`, then run `cd mobile && EXPO_PUBLIC_MAP_BUILDER_R4_BACKEND=1 npm run web`. Open [the localhost screen](http://localhost:8088/admin/cities). For the signed-out development sample use `EXPO_PUBLIC_ADMIN_SAMPLE=1 npm run web` from `mobile`.

The four existing cities backfill as Live. The other six tiled areas can become Draft cities. Tokyo’s fixture contains 15 bilingual questions and 15 price questions, plus a Waypost, spawn spot, Landmark and vessel idea. Question sources are recorded per item. The sample uses 150 JPY per USD for conversion. Staff should set the city rate before publication. Checklist readiness requires 14 published eligible questions, 14 eligible prices and three scheduled quests on each of the next 14 local dates, including today. City Hunts are optional.

The source tile archive matched the documented SHA-256. Run `python3 scripts/split-city-tiles.py <combined.pmtiles> <output-directory>` with go-pmtiles 1.31.2 on PATH. Each output passed `pmtiles verify`. The archives are local build products under `.local-tiles/`.

| City | Archive bytes |
|---|---:|
| bangkok | 10,236,005 |
| beijing | 6,564,132 |
| hong-kong | 10,494,603 |
| kuala-lumpur | 10,205,994 |
| kyoto | 12,783,720 |
| macau | 4,864,819 |
| seoul | 9,607,346 |
| singapore | 6,606,013 |
| taipei | 10,882,386 |
| tokyo | 20,403,476 |

Each city uses its own OSM administrative relation, clipped with PostGIS to the verified tile coverage. Hong Kong and Singapore include water in their administrative boundaries. A tile footprint wholly inside a relation produces a rectangle. Relation URLs are recorded beside the geometry in the migration. The overlay uses OSM raster tiles with their tile coordinates printed below each panel. [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)

![City outlines on reference maps](map-builder-r4/borders.png)

## Local browser captures

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile](map-builder-r4/zh-375.png) | ![Chinese desktop](map-builder-r4/zh-1440.png) |
| English | ![English mobile](map-builder-r4/en-375.png) | ![English desktop](map-builder-r4/en-1440.png) |

## Tokyo starter pack

The local Tokyo flow imported the 34 suggestions, accepted the Landmark, undid it and successfully reused its cell. It published the questions and prices, filled all 42 schedule entries and passed every required checklist item. An ordinary player could not see Staff only. An admin could see it and could not go live. The owner published it and undid the status change. The transaction is reproducible with `supabase/tests/map_builder_r4_city_flow.sql`.

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Traditional Chinese mobile](map-builder-r4/starter-zh-375.png) | ![Traditional Chinese desktop](map-builder-r4/starter-zh-1440.png) |
| English | ![English mobile](map-builder-r4/starter-en-375.png) | ![English desktop](map-builder-r4/starter-en-1440.png) |

## Verification

`npm run typecheck`, `npm test` and `npx expo export --platform web` passed. Vitest reported 339 passing and nine skipped. All three held migrations applied in order in a disposable local database. Each also passed on its own locally and in a separate hosted transaction ending in `ROLLBACK`. A hosted read found zero recorded versions, zero release RPCs and zero new buckets.

With the production switch off, Chrome compared the candidate export with main `98da492` at 375 and 1440 px in both languages. The 36 comparisons covered Overview, city map, Hunts, Corrupted Capsules, Levels, Review queue, Members, Activity and Journey. Visible text, button counts and iframe counts matched after normalizing the live wave and relative Activity times. The browser reported zero page errors.
