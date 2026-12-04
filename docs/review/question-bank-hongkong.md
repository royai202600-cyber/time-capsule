# Hong Kong question bank

Review batch for Claude. Hosted read-only lookup on 2026-12-04 confirmed the visible, game-enabled HKUST Landmark Waypost at **22.3374255, 114.2629606** (ID `56e417f5-b0c0-4e3d-9513-bb3a267a15db`).

| Type | Rows | Target | Within 1.5 km | Share within 1.5 km |
|---|---:|---:|---:|---:|
| Question | 212 | 700 | 44 | 20.8% |
| Guess the price | 97 | 300 | 21 | 21.6% |
| Total | 309 | 1,000 | 65 | 21.0% |

This batch is short of the city target by 488 questions and 203 prices.

## Categories and difficulty

| Type | Category | Total | Difficulty 1 | Difficulty 2 | Difficulty 3 |
|---|---|---:|---:|---:|---:|
| Question | history | 29 | 13 | 11 | 5 |
| Question | architecture | 24 | 13 | 8 | 3 |
| Question | food | 18 | 11 | 5 | 2 |
| Question | language | 90 | 45 | 31 | 14 |
| Question | customs | 17 | 8 | 6 | 3 |
| Question | nature | 18 | 9 | 6 | 3 |
| Question | daily_life | 16 | 7 | 7 | 2 |
| Question | **Total** | **212** | **106** | **74** | **32** |
| Guess the price | meals | 7 | 2 | 3 | 2 |
| Guess the price | snacks_desserts | 11 | 6 | 4 | 1 |
| Guess the price | drinks | 4 | 2 | 2 | 0 |
| Guess the price | transport | 45 | 23 | 15 | 7 |
| Guess the price | attractions | 4 | 1 | 2 | 1 |
| Guess the price | souvenirs | 21 | 13 | 6 | 2 |
| Guess the price | everyday | 5 | 2 | 2 | 1 |
| Guess the price | **Total** | **97** | **49** | **34** | **14** |

## Top sources

| Source | Item references |
|---|---:|
| [Exchange rates and the effective exchange rate indices: daily figures](https://api.hkma.gov.hk/public/market-data-and-statistics/monthly-statistical-bulletin/er-ir/er-eeri-daily) | 97 |
| [Bakehouse Locations](https://www.bakehouse.hk/locations) | 28 |
| [Routes and fares of public transport: franchised buses](https://static.data.gov.hk/td/routes-fares-geojson/JSON_BUS.json) | 27 |
| [Intangible Cultural Heritage Inventory of Hong Kong](https://www.hkichdb.gov.hk/download/837d4c3c-0d08-4b08-883d-9cd1c67fe4ae) | 21 |
| [Routes and fares of public transport: green minibuses](https://static.data.gov.hk/td/routes-fares-geojson/JSON_GMB.json) | 18 |
| [Bakehouse Bread & Pastries](https://www.bakehouse.hk/menu) | 18 |
| [Routes and fares XML: franchised bus stop-to-stop fares](https://static.data.gov.hk/td/routes-fares-xml/FARE_BUS.xml) | 13 |
| [Information on Old and Valuable Trees and Stonewall Trees](https://portal.csdi.gov.hk/csdi-webpage/file-api?dataset_id=devb_wb_rcd_1629267205229_51162&format=geojson&layer_name=geotagging) | 11 |
| [Jenny Bakery Cookies Collection](https://jennybakery.com/Cookies/) | 11 |
| [Jenny Bakery Hong Kong Outlets](https://jennybakery.com/hongkong/) | 11 |
| [Bakehouse Wanchai Restaurant Menu](https://www.bakehouse.hk/wanchai-cafe-menu) | 10 |
| [HKMA Information Centre Souvenirs](https://www.hkma.gov.hk/eng/about-us/the-hkma-information-centre/souvenirs/) | 9 |
| [Routes and fares XML: green minibus stop-to-stop fares](https://static.data.gov.hk/td/routes-fares-xml/FARE_GMB.xml) | 8 |
| [6 Must-Visit Dai Pai Dongs and What to Order](https://www.discoverhongkong.com/eng/food-and-drink/must-visit-dai-pai-dongs.html) | 7 |
| [7 Must-Visit Cha Chaan Tengs in Hong Kong](https://www.discoverhongkong.com/eng/food-and-drink/must-visit-cha-chaan-tengs.html) | 5 |
| [Duddell Street Steps and Gas Lamps, Central](https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_08/index.html) | 4 |
| [What to Expect During the Tai Hang Fire Dragon Dance](https://www.discoverhongkong.com/eng/culture/what-to-expect-during-the-tai-hang-fire-dragon-dance.html) | 4 |
| [香港公園：尤德觀鳥園](https://hkp.lcsd.gov.hk/tc/facilities/aviary) | 4 |
| [Exterior of the Old Supreme Court Building](https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_26/index.html) | 3 |
| [Former Marine Police Headquarters Compound, Tsim Sha Tsui](https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/monuments_51/index.html) | 3 |

Wayback URLs are missing on 70 of 140 source records. See the recorded Save result in each affected row.

## Unsure items

None in this batch.

## Place and price checks

- Pins were matched to outdoor pedestrian ways in the Geofabrik Hong Kong OpenStreetMap extract. The geometry check excluded mapped buildings, carriageway buffers, schools, military areas, places of worship and restricted polygons. Access is checked against map data. [OpenStreetMap attribution and ODbL](https://www.openstreetmap.org/copyright)
- The existing Hong Kong seed and HL-Q1 review served as the comparison pool. The bus and green minibus items use first-stop full fares or stop-to-stop fares available on all days. The XML row lookup keys are in the price notes. The shipped transport items use other modes or routes. Food, shop and attraction prices come from the operator’s published price pages. Prices use the dated HKMA daily USD quote.
- Cantonese wording is original. Each language CSV row cites the exact dictionary entry and includes Jyutping. The venue is where the scenario takes place.
