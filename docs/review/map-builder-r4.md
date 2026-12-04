# Map Builder R4 · Cities and starter packs

## Combined archive for release

The single-archive client uses a candidate built on December 4, 2026 from the December 3 Protomaps daily build. Each of the ten committed OSM outlines was buffered separately by 500 m using PostGIS geography. Their union was supplied to `pmtiles extract --region`. [Source archive](https://build.protomaps.com/20261203.pmtiles)

| File | Bytes | Zooms | SHA-256 |
|---|---:|---|---|
| `time-capsule-cities-20261203.pmtiles` | 279,572,298 | 0–15 | `e912000487f8e2878faea9a5f7833da70a93bbf0cb3ca7b12d61bc3984779618` |

`pmtiles verify` passed. A read-only production query found 586 live or published locations in Hong Kong, 363 in Macau, 1,245 in Singapore and 1,716 in Taipei. All 3,910 were covered by the buffered geometry, including the six retained Singapore records listed below. Reading the resulting archive at every one of the 387 distinct tile addresses used by those locations across zooms 0–15 returned nonempty vector tile data.

## Final screen review

The starter rows use a hairline separator, an inline Source link and adjacent Accept and Remove controls. Each viewport check imported the 34-item Tokyo fixture and exercised both buttons. The Tokyo card used a staff-only city response with empty Landmark names in both languages. The card retained its staff chip and omitted the Landmark tag.

| Screen | 繁中 phone | 繁中 desktop | English phone | English desktop |
|---|---|---|---|---|
| Starter rows | [375 px](map-builder-r4/starter-zh-375.png) | [1440 px](map-builder-r4/starter-zh-1440.png) | [375 px](map-builder-r4/starter-en-375.png) | [1440 px](map-builder-r4/starter-en-1440.png) |
| Tokyo city card | [375 px](map-builder-r4/staff-zh-375.png) | [1440 px](map-builder-r4/staff-zh-1440.png) | [375 px](map-builder-r4/staff-en-375.png) | [1440 px](map-builder-r4/staff-en-1440.png) |
| Admin navigation on Waypost levels | [375 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/nav-zh-375.png) | [1440 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/nav-zh-1440.png) | [375 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/nav-en-375.png) | [1440 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/nav-en-1440.png) |
| Private hunt detail | [375 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/hunt-zh-375.png) | [1440 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/hunt-zh-1440.png) | [375 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/hunt-en-375.png) | [1440 px](https://github.com/royai202600-cyber/time-capsule/blob/codex/map-builder-r6/docs/review/map-builder-r6/hunt-en-1440.png) |

The starter and hunt captures use the development sample on localhost:8088. The Journey capture uses an authenticated local session and a browser fixture for the held city-catalog RPC. Branches are stacked against main `0583022` in R4 → R5 → R6 order. No migration was run for this screen pass.

TypeScript and the web export passed. Vitest passed 348 tests with nine skipped. For the switch-off comparison, main and candidate web exports use the same signed-in local database clone. The unchanged older local schema is supplemented with browser responses for the owner’s remote-walk permission, city Landmarks and City Hunts. The latter two use the local rows. The comparison checks text, button and frame counts, and browser errors across nine routes and four tabs in both languages and widths.

Held migration `20261204012504`. `MAP_BUILDER_R4_BACKEND` is off in production. To exercise the authenticated local backend, use the local Supabase URL and anon key in `mobile/.env.local`, then run `cd mobile && EXPO_PUBLIC_MAP_BUILDER_R4_BACKEND=1 npm run web`. Open [the localhost screen](http://localhost:8088/admin/cities). For the signed-out development sample use `EXPO_PUBLIC_ADMIN_SAMPLE=1 npm run web` from `mobile`.

The four existing cities backfill as Live. The other six tiled areas can become Draft cities. Tokyo’s fixture contains 15 bilingual questions and 15 price questions, plus a Waypost, spawn spot, Landmark and vessel idea. Question sources are recorded per item. The sample uses 150 JPY per USD for conversion. Staff should set the city rate before publication. Checklist readiness requires 14 published eligible questions, 14 eligible prices and three scheduled quests on each of the next 14 local dates, including today. City Hunts are optional.

## Borders and local archives

The border is the unbuffered OSM geometry in `scripts/data/city-borders/`. Tokyo uses the union of its 23 special wards. Beijing uses Dongcheng, Xicheng, Chaoyang, Haidian, Fengtai and Shijingshan. Singapore uses Singapore Island and Sentosa. The remaining seven use the named city, special city, SAR or federal territory boundary. Each GeoJSON records its OSM relation IDs. The migration stores the same outlines at seven decimal places. [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)

The local build used the December 3, 2026 daily archive. With go-pmtiles on PATH and the local PostGIS stack running, `python3 scripts/split-city-tiles.py .local-tiles` buffers each outline by 500 metres, runs `pmtiles extract --region` and verifies the archive before installing it locally. The largest is Tokyo at 78.07 MB. MB uses 1,000,000 bytes. [Daily archive](https://build.protomaps.com/20261203.pmtiles) · [Build manifest](https://build-metadata.protomaps.dev/builds.json)

| City | Verified archive bytes |
|---|---:|
| bangkok | 32,192,860 |
| beijing | 24,310,296 |
| hong-kong | 33,084,681 |
| kuala-lumpur | 14,459,411 |
| kyoto | 24,916,876 |
| macau | 4,146,570 |
| seoul | 30,649,905 |
| singapore | 22,442,183 |
| taipei | 19,255,666 |
| tokyo | 78,068,485 |

The red line is the stored border on the Esri World Topographic Map. Water boundaries in Hong Kong and Macau are part of their SAR outlines. [Reference basemap](https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer)

![All ten unbuffered city outlines](map-builder-r4/borders.png)

## Existing places against the new borders

A read-only hosted inventory checked 3,939 located rows against the unbuffered polygons with boundary points included. The counts include every status. Reproduce the inventory with `supabase/tests/map_builder_r4_border_audit.sql` inside the migration transaction.

| Live city | Wayposts | Landmarks | Corrupted Capsule spots | Located questions | Outside |
|---|---:|---:|---:|---:|---:|
| hong-kong | 152 | 3 | 384 | 55 | 0 |
| macau | 63 | 1 | 247 | 55 | 0 |
| singapore | 118 | 1 | 1081 | 55 | 6 |
| taipei | 198 | 2 | 1469 | 55 | 0 |

Six live Singapore records fall outside the main island and Sentosa. They form three pairs at shared coordinates. Roy confirmed these pins stay at their existing coordinates on the Palawan islet, the Sentosa Boardwalk bridge and the Keppel Bay marina. The tile buffer remains 500 m.

| Kind | Name or source | ID | Latitude | Longitude |
|---|---|---|---:|---:|
| Corrupted Capsule spot | osm:way/176274033@grid-2975_-3350m;square | `2bf285d8-59ec-49a5-9d92-8da1fba049e7` | 1.2598726 | 103.8232387 |
| Corrupted Capsule spot | osm:node/6473158913;publicArt | `4690d467-8e91-440f-960d-00e8a6671783` | 1.2476421 | 103.8218273 |
| Corrupted Capsule spot | osm:way/266998785@grid-4450_-2925m;square | `6e5faaf0-9e5e-43dc-9380-1e7d6bb561be` | 1.2636945 | 103.8099705 |
| Waypost | Square (8) | `210f8534-8082-4c6e-860d-7e8f20e385a5` | 1.2636945 | 103.8099705 |
| Waypost | Sentosa | `5b5fa320-944a-41f7-b231-d2a7e2ce6a18` | 1.2476421 | 103.8218273 |
| Waypost | Sentosa Boardwalk | `788847d9-85bd-4c16-bf4b-15091ee3d7c4` | 1.2598726 | 103.8232387 |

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


## Staff-only city card

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Tokyo Staff only chip, zh, 375 px](map-builder-r4/staff-zh-375.png) | ![Tokyo Staff only chip, zh, 1440 px](map-builder-r4/staff-zh-1440.png) |
| English | ![Tokyo Staff only chip, en, 375 px](map-builder-r4/staff-en-375.png) | ![Tokyo Staff only chip, en, 1440 px](map-builder-r4/staff-en-1440.png) |

## Earlier migration verification on main `c6e8962`

`npm run typecheck`, `npm test` (347 passed, 9 skipped) and `npx expo export --platform web` passed. The switch-off comparison used the main and candidate web exports on localhost:8088, in both languages at both widths. All 52 comparisons matched main for visible text, button counts and frame counts, with zero page errors. Only the live wave countdown and relative Activity times were normalized. The routes were Overview, city map, Hunts, Corrupted Capsules, Levels, Review queue, Members, Activity and Journey. Explore, Passport, Today’s Hunt calendar and City Hunts were also opened.

Each held migration passed alone on a disposable local database. Both local and hosted PostgreSQL ran all three together in R4 → R5 → R6 order in a transaction ending in `ROLLBACK`. The production baseline was migration `20261204011150`. The checks exercised real nearby spawns and compared their elite tiers with #240, filled nine three-quest hunt dates from a pool with eight eligible items of one type, and confirmed a reused item acquired a fresh quest snapshot. All eight older Undo function bodies were preserved. All 29 historical action/target combinations, plus unrecorded action literals in the dispatchers, were routed to the original entry point using a savepoint probe. A subsequent hosted read found zero held migration versions, release RPCs or vessel-pack buckets. The combined test is in draft #238 at `supabase/tests/map_builder_r456_rollback.sql`.

The original local database was restored at migration `20261122225909` with zero auth users. All seven Time Capsule containers were verified stopped, and the original Docker volume was preserved.

### R2 upload verification — 2026-12-04

Uploaded `time-capsule-cities-20261203.pmtiles` through Cloudflare’s native Chrome file picker. Public range reads returned HTTP 206, the full size 279,572,298 bytes, and CORS headers. Downloading the full public object reproduced SHA-256 `e912000487f8e2878faea9a5f7833da70a93bbf0cb3ca7b12d61bc3984779618`. Public URL https://pub-be241edeef89474b860a7180130c5daa.r2.dev/time-capsule-cities-20261203.pmtiles. The previous `sea-cities.pmtiles` object remains available for rollback.
