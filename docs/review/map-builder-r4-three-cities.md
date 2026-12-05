# Tokyo, Seoul and Beijing · Staff review

All three cities moved from Draft to Staff only in production on December 5, 2026. Each passes the six required city checks. Today's Hunt contains one question, one price and one catch on each local date from December 5 through 18, inclusive. Roy's approval in chat is required before switching any city to Live.

| City | Time zone | Local units per USD | Wayposts | Corrupted Capsule spots | Questions | Prices | Removed suggestions |
|---|---|---:|---:|---:|---:|---:|---:|
| 東京 · Tokyo | Asia/Tokyo | 161.049903 JPY | 24 | 20 | 15 | 15 | 4 |
| 首爾 · Seoul | Asia/Seoul | 1319.850014 KRW | 24 | 20 | 15 | 15 | 6 |
| 北京 · Beijing | Asia/Shanghai | 6.670586 CNY | 23 | 20 | 15 | 15 | 7 |

The rates divide each December 4 ECB euro reference rate by the USD quote for the same date. [ECB reference rates](https://www.ecb.europa.eu/stats/shared/pdf/eurofxref.pdf?7e69e872f1c88c8731a5f365715a2e57=)

## Landmarks and spawns

| City | Landmark and starting view | Earned vessel / stamp | Common | Uncommon | Rare |
|---|---|---|---|---|---|
| Tokyo | [Sensō-ji Kaminarimon](https://www.openstreetmap.org/way/173154849) · 35.7111333, 139.7963683 | `gate-lantern` / `sensoji` | `ramen` | `lucky-cat` | `arcade` |
| Seoul | [Gyeongbokgung Geunjeongjeon](https://www.openstreetmap.org/way/170199428) · 37.5785445, 126.9769904 | `palace-pavilion` / `gyeongbok` | `photo-strip` | `love-padlock` | `instant-camera` |
| Beijing | [Forbidden City Meridian Gate](https://www.openstreetmap.org/way/638156366) · 39.9122611, 116.3910076 | `gate-lacquer` / `wumen` | `dim-sum-steamer` | `teapot` | `pedicab` |

Each starting view is zoom 16 over the OSM building footprint centroid. All three Landmarks use the default medium blue Column with zero rotation. The existing earned vessels and stamps are present in the catalogue and app art. There was no building paint or new art. [Sensō-ji reference](https://www.senso-ji.jp/english/) · [Gyeongbokgung official history](https://royal.khs.go.kr/ENG/contents/E101010000.do) · [Palace Museum architecture guide](https://intl.dpm.org.cn/explore/build_maps.html) · [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)

Tokyo uses the rare arcade because gashapon and ramen are both common. Beijing uses the bamboo steamer for a year-round common slot and the pedicab for the rare slot. The red packet and mooncake tin are both common and their catalogue spawn windows fall outside December. Seoul keeps the requested set. Across 96 wave IDs for each of 20 spots per city, the resolver returned exactly the three listed vessels, spanning all three rarities.

## Starter pack and verification

The three packs used the extraction, safety filters, sampling and 250 m / 150 m spacing from `scripts/seed-game-public-paths.py` with local OpenStreetMap API extracts and the committed city outlines. Confident suggestions became places through the starter import and review functions. A Beijing Waypost was refused because a Waypost in Changpu River Park already occupied its cell. The rejected suggestions were marked Removed. Provenance remains on the imported suggestion and on each question or price. The most distant question or price was 443 m in Tokyo, 770 m in Seoul and 1,125 m in Beijing.

Tokyo uses sources from the temple, the city visitor guide, Hanayashiki, Tokyo Metro and Tokyo Skytree. [Temple](https://www.senso-ji.jp/english/) · [Sumida Park](https://www.gotokyo.org/en/spot/506/index.html) · [Hanayashiki](https://www.hanayashiki.net/fee/) · [Tokyo Metro](https://www.tokyometro.jp/lang_en/ticket/types/regular/index.html) · [Tokyo Skytree](https://www.tokyo-skytree.jp/pdf/pressreleases/d861f6ae859d9b69ff23515a1565b1fb45174020171503.pdf)

Seoul uses Korea Heritage Service history, guard schedules and admission, along with Seoul Metro and Climate Card fares. [Palace history](https://royal.khs.go.kr/ENG/contents/E101010000.do) · [Guard ceremony](https://royal.khs.go.kr/ROYAL/contents/R201000000.do?act=view&ceIdx=202401240062) · [Admission](https://royal.khs.go.kr/ROYAL/contents/R703000000.do) · [Metro](https://english.seoul.go.kr/policy/transportation/modes-of-transport/) · [Climate Card](https://english.seoul.go.kr/policy/transportation/climate-card/)

Beijing uses the Palace Museum and Beijing municipal visitor and transit sources. [Palace history](https://intl.dpm.org.cn/about_us/126.html) · [Palace admission](https://intl.dpm.org.cn/visit.html) · [Zhongshan Park](https://english.beijing.gov.cn/specials/parktours/guidevisitors/zhongshanpark/) · [Imperial Ancestral Temple](https://english.beijing.gov.cn/specials/strollthroughbeijing/ajourneyalongthecentralaxis/202611/t20261109_4938437.html) · [Jingshan Park](https://english.beijing.gov.cn/specials/strollthroughbeijing/ajourneyalongthecentralaxis/202611/t20261109_4938375.html) · [Subway](https://english.beijing.gov.cn/specials/beijinglifeonthesubway/noticeforpassengers/202504/t20250423_4072294.html)

All setup used the live R4 API and existing database functions. The existing spawn assignment function checks every city as soon as the first assignment is written, including cities with Draft spots. The first common assignment for all three cities was therefore written together in one transaction with the standard Activity record for each, then the standard spawn validation and individual assignment functions ran. No schema, catalogue rules, Vercel settings or mobile files changed.

## Staff acceptance

The [production app](https://time-capsule-pi-two.vercel.app) currently serves owner commit `41fbcdc` in Vercel deployment `dpl_7iKw8a1UwfdSuYp5aCSkvSnydtso`. The app displayed Staff-only city cards, opened Today’s Hunt and showed the Landmark challenge cards with simulated browser location. Authenticated API checks confirmed the selected vessels and stamps on all three Landmark rows. A regular account received no Staff city cards or Landmark rows and could not open any of the three hunts.

The admin city-list RPC returned PostgreSQL `57014` during repeated reads. The six checklist values for each city were independently read from the same production checks that control the status change. The admin checklist captures show those recorded production values and the committed OSM outlines in the production UI, replayed in the review browser. The new city cards have an empty “Known for” line in the current UI.

Local web command from the repository root is `cd mobile && EXPO_PUBLIC_MAP_BUILDER_R4_BACKEND=1 npm run web`, then open [localhost:8088](http://localhost:8088) with the usual hosted Supabase configuration. The signed-in acceptance for this task uses production.

The review bundle contains 48 captures, with the city card, Today’s Hunt, Landmark and admin checklist at 375 and 1440 px in both Traditional Chinese and English for each city. Five disposable accounts were signed out and removed. The post-cleanup audit found zero disposable references across 150 checks. It preserved the Activity history for the permanent city setup. All seven local Time Capsule Supabase containers are stopped.

## December 5 follow-up

Roy’s owner account squash-merged the setup documentation in [#251](https://github.com/royai202600-cyber/time-capsule/pull/251) as `733a215` after CI `47458534361`. Roy’s account also squash-merged the two-file screens change [#250](https://github.com/royai202600-cyber/time-capsule/pull/250) as `37df492` after CI `47458305727`. Production deployment `dpl_CoWwQD1hkHMYto9ixxYsMkvSnydtso` includes both. Signed-in 375 px production checks found Tokyo and Seoul’s Known-for lines and Landmark names in Traditional Chinese and English. Beijing showed its Landmark name and omitted its blank Known-for line.

A direct signed-in browser re-capture loaded all twelve admin checklists from production at 375 and 1440 px in both languages. All six required lines were ticked. The original list still returns 1,337,389 bytes of JSON (about 365 KB gzipped) and calculates all seven configured checklists. The database profile measured 219 ms in one run and 702 ms in another. An authenticated API request took 7.62 s to receive headers and 8.29 s overall. Earlier requests returned PostgreSQL `57014` under the 8 s statement timeout. Individual border and question-pool checks took single-digit milliseconds in the targeted profile. This makes the full, all-city response the part to reduce.

Held migration `20261205010439` adds a city-specific overload. The chooser gets the short city list and the selected city’s existing outline, settings, checklist and pending suggestions. The existing no-argument read stays available for installed clients and as a fallback while the migration is held. The hosted rollback matched all ten legacy city records and tested editor access, viewer redaction, unknown-city handling, grants and non-staff rejection. On that run the selected-city response averaged 134,572 bytes and 12.93 ms. The Tokyo, Seoul and Beijing details were 175 KB, 199 KB and 119 KB respectively. Local browser checks exercised both the fallback to the live backend and the candidate response contract. TypeScript and 349 tests passed, with nine skipped.

All three cities await Roy’s approval. Beijing also awaits Roy’s selection of its three local vessels.

The follow-up review account and sessions were removed. A hosted audit found zero references across 150 checks and zero rollback suggestions. The new overload remains absent from production, and each city remains Staff only.

## December 5 release

Roy’s account squash-merged [#253](https://github.com/royai202600-cyber/time-capsule/pull/253) as `3c810de` after CI `47459410417`. The production browser sent the selected-city request before the database release, and the original RPC provided the fallback. The hosted migration history comparison listed only `20261205010439_r4_admin_city_detail.sql`. The CLI waited for macOS Keychain, so the authenticated Supabase connection applied the reviewed SQL. The SQL in the hosted history matched the repository SHA-256, and its history entry was aligned to `20261205010439`. Generated public types include both overloads. R5 remains held.

In signed-in Chrome, the Tokyo page loaded and the city picker then switched to Seoul and Beijing at 375 and 1440 px in Traditional Chinese and English. All twelve requests returned HTTP 200, ten chooser entries and one outline. Network timing for the selected-city requests was 188–717 ms. Initial page loads took 8.5–9.7 s in the parallel test, and picker switches rendered in 310–535 ms. All six required checklist rows passed in every capture. Tokyo, Seoul and Beijing remain Staff only and Roy controls publication.

The disposable account and D1 verification hunt were removed. All 159 reference checks returned zero. The local Time Capsule Supabase containers were stopped.

Roy selected Tanghulu, Peking Opera mask and Jingtailan vase as Beijing’s year-round common, uncommon and rare vessels. [Draft #257](https://github.com/royai202600-cyber/time-capsule/pull/257) is at the Tanghulu approval step. Beijing’s later spawn update will use Activity Undo.
