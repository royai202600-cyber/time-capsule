# Hong Kong question bank

Review batch for Claude. Hosted read-only lookup on 2026-12-04 confirmed the visible, game-enabled HKUST Landmark Waypost at **22.3374255, 114.2629606** (ID `56e417f5-b0c0-4e3d-9513-bb3a267a15db`).

| Type | Rows | Target | Within 1.5 km | Share within 1.5 km |
|---|---:|---:|---:|---:|
| Question | 552 | 700 | 119 | 21.6% |
| Guess the price | 300 | 300 | 26 | 8.7% |
| Total | 852 | 1,000 | 145 | 17.0% |

This batch is short of the city target by 148 questions and 0 prices.
The 25% near-Landmark goal requires 105 more nearby rows at the full city target.

## Categories and difficulty

| Type | Category | Total | Difficulty 1 | Difficulty 2 | Difficulty 3 |
|---|---|---:|---:|---:|---:|
| Question | history | 91 | 42 | 35 | 14 |
| Question | architecture | 96 | 49 | 32 | 15 |
| Question | food | 65 | 35 | 21 | 9 |
| Question | language | 140 | 71 | 48 | 21 |
| Question | customs | 56 | 29 | 17 | 10 |
| Question | nature | 51 | 25 | 19 | 7 |
| Question | daily_life | 53 | 25 | 21 | 7 |
| Question | **Total** | **552** | **276** | **193** | **83** |
| Guess the price | meals | 60 | 28 | 21 | 11 |
| Guess the price | snacks_desserts | 45 | 23 | 17 | 5 |
| Guess the price | drinks | 45 | 23 | 15 | 7 |
| Guess the price | transport | 45 | 23 | 15 | 7 |
| Guess the price | attractions | 45 | 23 | 15 | 7 |
| Guess the price | souvenirs | 30 | 16 | 10 | 4 |
| Guess the price | everyday | 30 | 14 | 12 | 4 |
| Guess the price | **Total** | **300** | **150** | **105** | **45** |

## Top sources

| Source | Item references |
|---|---:|
| [Exchange rates and the effective exchange rate indices: daily figures](https://api.hkma.gov.hk/public/market-data-and-statistics/monthly-statistical-bulletin/er-ir/er-eeri-daily) | 300 |
| [Intangible Cultural Heritage Inventory of Hong Kong](https://www.hkichdb.gov.hk/download/837d4c3c-0d08-4b08-883d-9cd1c67fe4ae) | 76 |
| [Routes and fares of public transport: franchised buses](https://static.data.gov.hk/td/routes-fares-geojson/JSON_BUS.json) | 35 |
| [Bakehouse Locations](https://www.bakehouse.hk/locations) | 28 |
| [Routes and fares of public transport: green minibuses](https://static.data.gov.hk/td/routes-fares-geojson/JSON_GMB.json) | 23 |
| [Bakehouse Bread & Pastries](https://www.bakehouse.hk/menu) | 18 |
| [Cultural Heritage Impact Assessment: History of Tseung Kwan O](https://www.epd.gov.hk/eia/files/applications/en/pp_111/eia_1612/progress/action_3092/HTML/EIA/HTML/Volume%201/Sec_13_CHIA.htm) | 15 |
| [6 Must-Visit Dai Pai Dongs and What to Order](https://www.discoverhongkong.com/eng/food-and-drink/must-visit-dai-pai-dongs.html) | 13 |
| [Routes and fares XML: franchised bus stop-to-stop fares](https://static.data.gov.hk/td/routes-fares-xml/FARE_BUS.xml) | 13 |
| [Clear Water Bay Peninsula North Outline Zoning Plan approved](https://www.info.gov.hk/gia/general/200611/10/P200611100242.htm) | 12 |
| [Information on Old and Valuable Trees and Stonewall Trees](https://portal.csdi.gov.hk/csdi-webpage/file-api?dataset_id=devb_wb_rcd_1629267205229_51162&format=geojson&layer_name=geotagging) | 11 |
| [Sai Kung District Sports Centres](https://www.lcsd.gov.hk/clpss/en/webApp/Facility/Details.do?did=8&fcid=9&ftid=0) | 11 |
| [Jenny Bakery Cookies Collection](https://jennybakery.com/Cookies/) | 11 |
| [Jenny Bakery Hong Kong Outlets](https://jennybakery.com/hongkong/) | 11 |
| [Bakehouse Wanchai Restaurant Menu](https://www.bakehouse.hk/wanchai-cafe-menu) | 10 |
| [Grand Café Beverage Menu](https://www.hongkong.grand.hyattrestaurants.com/wp-content/uploads/2025/01/GC-Beverage-Menu-27Jul2026-2.pdf) | 10 |
| [Grand Café](https://www.hongkong.grand.hyattrestaurants.com/restaurants-and-bars/grand-cafe/) | 10 |
| [Loong Yat Heen Dim Sum Menu](https://www.harbour-plaza.com/kowloonhotel/files/restaurant_attachment/167/en/Dim%20Sum%20ALC%20eMenu%20%2803112026%29.pdf?_v=1796335704) | 10 |
| [Loong Yat Heen](https://www.harbour-plaza.com/kowloonhotel/en/dining/restaurant-420.html) | 10 |
| [Yung Kee Takeaway Menu](https://yungkee.com.hk/wp-content/uploads/2026/11/20261101_takeaway.pdf) | 10 |

Wayback URLs are missing on 99 of 308 source records. See the recorded Save result in each affected row.

## Unsure items

None in this batch.

## Place and price checks

- Pins were matched to outdoor pedestrian ways in the Geofabrik Hong Kong OpenStreetMap extract. The geometry check excluded mapped buildings, carriageway buffers, schools, military areas, places of worship and restricted polygons. Access is checked against map data. [OpenStreetMap attribution and ODbL](https://www.openstreetmap.org/copyright)
- The existing Hong Kong seed and HL-Q1 review served as the comparison pool. The bus and green minibus items use first-stop full fares or stop-to-stop fares available on all days. The XML row lookup keys are in the price notes. The shipped transport items use other modes or routes. Food, shop and attraction prices come from the operator’s published price pages. Prices use the dated HKMA daily USD quote.
- For the published online shop prices, the pin is the museum shop frontage and the prompt specifies the catalogue price before shipping.
- Cantonese wording is original. Each language CSV row cites the exact dictionary entry and includes Jyutping. The venue is where the scenario takes place.
