# Time Capsule art assets

To make new art, follow [STYLE.md](STYLE.md). This README lists what already exists.

Roy chose style sheet A. All generated masters use the built-in `gpt-image-2` image tool with the approved sheet as their style reference; the exact prompts and any postprocessing are in `manifest.json`.

PNG masters live in `design/art/`. WebP copies live at matching paths in `public/art/`, except the style sheets and `_checks/`. Names use kebab-case: `<category>-<id>-<part>` where a part exists. Vessel IDs: dome, bottle, envelope, tin, lantern, musicbox, maison, snow-globe, mixtape, instant-camera, ramen, fortune-cookie, red-packet, phone-booth, firefly-jar, hourglass, gashapon, clock-tower, senado-fountain, bamboo-tower, gate-lantern, torii-scroll, palace-pavilion, lionfish-fountain, golden-roof, gate-lacquer, twin-towers, lucky-cat, mooncake-tin, cake-box, candy-box, chocolate-heart, stocking, pumpkin, rice-dumpling, wish-tag, river-lantern. Place IDs: senado, tst-clock, taipei101, sensoji, fushimi, gyeongbok, merlion, grandpal, wumen, petronas, aurele-cotai.

The original SVG art remains in `src/art.js` and is recoverable from Git tag `art-svg-v1`. These bitmap assets are not wired into app screens yet.

## Stickers

The four city series each have six stickers and await Roy’s whole-set review in [draft PR #278](https://github.com/royai202600-cyber/time-capsule/pull/278). The masters use the built-in `gpt-image-2` tool and approved style sheet A. Each image has a 1024×1024 transparent PNG master and a 512×512 WebP export. Its silhouette fills about 80% of the square.

| City | Sticker | PNG master | WebP |
|---|---|---|---|
| Taipei | Bubble tea | `stickers/sticker-bubble-tea.png` | `public/art/stickers/sticker-bubble-tea.webp` |
| Taipei | Pineapple cake | `stickers/sticker-pineapple-cake.png` | `public/art/stickers/sticker-pineapple-cake.webp` |
| Taipei | Pingxi sky lantern | `stickers/sticker-sky-lantern.png` | `public/art/stickers/sticker-sky-lantern.webp` |
| Taipei | Soup dumplings | `stickers/sticker-soup-dumplings.png` | `public/art/stickers/sticker-soup-dumplings.webp` |
| Taipei | Beef noodle bowl | `stickers/sticker-beef-noodles.png` | `public/art/stickers/sticker-beef-noodles.webp` |
| Taipei | Taipei 101 | `stickers/sticker-taipei-101.png` | `public/art/stickers/sticker-taipei-101.webp` |
| Hong Kong | Pineapple bun | `stickers/sticker-bolo-bun.png` | `public/art/stickers/sticker-bolo-bun.webp` |
| Hong Kong | Ding-ding tram | `stickers/sticker-tram.png` | `public/art/stickers/sticker-tram.webp` |
| Hong Kong | Egg waffle | `stickers/sticker-egg-waffle.png` | `public/art/stickers/sticker-egg-waffle.webp` |
| Hong Kong | Hong Kong milk tea | `stickers/sticker-milk-tea.png` | `public/art/stickers/sticker-milk-tea.webp` |
| Hong Kong | Harbour ferry | `stickers/sticker-harbour-ferry.png` | `public/art/stickers/sticker-harbour-ferry.webp` |
| Hong Kong | Har gow | `stickers/sticker-har-gow.png` | `public/art/stickers/sticker-har-gow.webp` |
| Macau | Portuguese egg tart | `stickers/sticker-egg-tart.png` | `public/art/stickers/sticker-egg-tart.webp` |
| Macau | Portuguese rooster | `stickers/sticker-rooster.png` | `public/art/stickers/sticker-rooster.webp` |
| Macau | Ruins of St. Paul’s | `stickers/sticker-st-pauls.png` | `public/art/stickers/sticker-st-pauls.webp` |
| Macau | Pork chop bun | `stickers/sticker-pork-chop-bun.png` | `public/art/stickers/sticker-pork-chop-bun.webp` |
| Macau | Almond cookie | `stickers/sticker-almond-cookie.png` | `public/art/stickers/sticker-almond-cookie.webp` |
| Macau | Pedicab | `stickers/sticker-pedicab.png` | `public/art/stickers/sticker-pedicab.webp` |
| Singapore | Merlion-inspired fountain | `stickers/sticker-merlion.png` | `public/art/stickers/sticker-merlion.webp` |
| Singapore | Kaya toast | `stickers/sticker-kaya-toast.png` | `public/art/stickers/sticker-kaya-toast.webp` |
| Singapore | Chilli crab | `stickers/sticker-chilli-crab.png` | `public/art/stickers/sticker-chilli-crab.webp` |
| Singapore | Vanda Miss Joaquim | `stickers/sticker-orchid.png` | `public/art/stickers/sticker-orchid.webp` |
| Singapore | Durian | `stickers/sticker-durian.png` | `public/art/stickers/sticker-durian.webp` |
| Singapore | Ice kacang | `stickers/sticker-ice-kacang.png` | `public/art/stickers/sticker-ice-kacang.webp` |

### Photo checks

| Sticker | Reference photo | Details checked |
|---|---|---|
| Taipei 101 | [Taipei Financial Center corporate governance report, p. 4](https://cgc.twse.com.tw/static/20250109/8a828e179448c93b0194490b85830010_2020%20Corporate%20Governance%20Report.pdf#page=4) | Stacked outward-flaring glass modules, tapering lower shaft and a rooftop spire. The palette translates the blue-green glass to the guide’s blues. |
| Ding-ding tram | [Hong Kong Tourism Board tram photo](https://www.discoverhongkong.com/content/dam/dhk-cloud/main/attractions/hong-kong-tramways-everything-to-know-about-the-city-beloved-ding-ding/hk-tram-green-960x720.jpg) | Rounded roof, two horizontal window rows and tucked rail wheels. Paint uses ink blue and cream. |
| Harbour ferry | [Hong Kong Tourism Board harbour ferry photo](https://www.discoverhongkong.com/content/dam/dhk/data/poi/media/s/star-ferry-pier/star-ferry-pier-06.jpg) | Low green hull, two passenger decks, white upper cabin and a short stack. The panels are plain. |
| Ruins of St. Paul’s | [Macao Government Tourism Office review, p. 5](https://masterplan.macaotourism.gov.mo/2025/download/2025/Review_Report_en.pdf#page=5) | Freestanding stepped façade, three main doors, open upper bays, triangular pediment and a short cross. |
| Merlion-inspired fountain | [Singapore Tourism Board Merlion Park photo](https://www.visitsingapore.com/content/dam/visitsingapore/neighbourhoods/marina-bay/page-image-merlion-park_756x560.jpg) | Stone head, mane, fish scales and fountain water. The original character faces right, with a low oval basin and a short water flow. |

### Size and edge checks

[All 24 stickers, one city per row](stickers/review/sticker-series.webp) · [Bare artwork](stickers/review/sticker-sizes.webp) · [White rim on paper](stickers/review/sticker-die-cut.webp) · [White rim on warm wood](stickers/review/sticker-die-cut-wood.webp)

The detail sheets use 56, 90 and 150 px canvas sizes. Rim examples apply roughly 3% alpha dilation and a soft shadow over paper `#F6F8FB` and warm wood `#8A5A3B`. Bubble tea, pineapple cake and Pingxi sky lantern have brighter scripted eye highlights. The three masters and three exports preserve the original decoded pixels outside the highlights and their resampling footprint. All 24 faces remain visible at 56 px. Taipei 101 has the smallest face because of its narrow profile.

## Sticker content additions

[Issue #292](https://github.com/royai202600-cyber/time-capsule/issues/292) adds 24 stickers to the [original set in #278](https://github.com/royai202600-cyber/time-capsule/pull/278), plus 12 reserve candidates. The city tables in [draft #290](https://github.com/royai202600-cyber/time-capsule/pull/290) define the eight things and sixteen phrases. Reserve stickers await Roy’s selection and have no tier.

Every new drawing uses Codex’s built-in GPT Image 2, style sheet A and the original sticker series for comparison. The transparent 1024 px PNG masters and 512 px WebP exports share an ID. The [art manifest](manifest.json) records the exact prompts and references. Each phrase entry’s `sticker_content.bubbleTextBox` gives the measured safe inner rectangle as `{x, y, w, h}` from the top-left of the 1024 px master. The bubble is an upper-right cream field with a plum outline. Measurements follow the individual inset edges and keep the lettering clear of the rounded corners and tail.

### Inventory

| City | Sticker | Kind | PNG master | WebP |
| --- | --- | --- | --- | --- |
| Taipei | Braised pork rice | Thing | [PNG](stickers/sticker-lu-rou-fan.png) | [WebP](../../public/art/stickers/sticker-lu-rou-fan.webp) |
| Taipei | Mango shaved ice | Thing | [PNG](stickers/sticker-mango-ice.png) | [WebP](../../public/art/stickers/sticker-mango-ice.webp) |
| Taipei | Soup dumpling with a thumbs-up | Phrase | [PNG](stickers/sticker-phrase-zan.png) | [WebP](../../public/art/stickers/sticker-phrase-zan.webp) |
| Taipei | Bowing tea cup | Phrase | [PNG](stickers/sticker-phrase-to-sia.png) | [WebP](../../public/art/stickers/sticker-phrase-to-sia.webp) |
| Taipei | Rice bowl with chopsticks | Phrase | [PNG](stickers/sticker-phrase-tsiah-pa-bue.png) | [WebP](../../public/art/stickers/sticker-phrase-tsiah-pa-bue.webp) |
| Taipei | Taiwan blue magpie chick | Phrase | [PNG](stickers/sticker-phrase-koo-tsui.png) | [WebP](../../public/art/stickers/sticker-phrase-koo-tsui.webp) |
| Taipei | Sweet tofu pudding | Reserve | [PNG](stickers/sticker-douhua.png) | [WebP](../../public/art/stickers/sticker-douhua.webp) |
| Taipei | Scallion pancake | Reserve | [PNG](stickers/sticker-scallion-pancake.png) | [WebP](../../public/art/stickers/sticker-scallion-pancake.webp) |
| Taipei | Gua bao | Reserve | [PNG](stickers/sticker-gua-bao.png) | [WebP](../../public/art/stickers/sticker-gua-bao.webp) |
| Hong Kong | Curry fish balls | Thing | [PNG](stickers/sticker-fish-balls.png) | [WebP](../../public/art/stickers/sticker-fish-balls.webp) |
| Hong Kong | Green public light bus | Thing | [PNG](stickers/sticker-minibus.png) | [WebP](../../public/art/stickers/sticker-minibus.webp) |
| Hong Kong | Brass oil can | Phrase | [PNG](stickers/sticker-phrase-add-oil.png) | [WebP](../../public/art/stickers/sticker-phrase-add-oil.webp) |
| Hong Kong | Dim sum teapot | Phrase | [PNG](stickers/sticker-phrase-m-goi.png) | [WebP](../../public/art/stickers/sticker-phrase-m-goi.webp) |
| Hong Kong | Ribboned gift box | Phrase | [PNG](stickers/sticker-phrase-do-ze.png) | [WebP](../../public/art/stickers/sticker-phrase-do-ze.webp) |
| Hong Kong | Steamers and teapot | Phrase | [PNG](stickers/sticker-phrase-yum-cha.png) | [WebP](../../public/art/stickers/sticker-phrase-yum-cha.webp) |
| Hong Kong | Wonton noodles | Reserve | [PNG](stickers/sticker-wonton-noodles.png) | [WebP](../../public/art/stickers/sticker-wonton-noodles.webp) |
| Hong Kong | Siu mai | Reserve | [PNG](stickers/sticker-siu-mai.png) | [WebP](../../public/art/stickers/sticker-siu-mai.webp) |
| Hong Kong | Peak Tram | Reserve | [PNG](stickers/sticker-peak-tram.png) | [WebP](../../public/art/stickers/sticker-peak-tram.webp) |
| Macau | Serradura | Thing | [PNG](stickers/sticker-serradura.png) | [WebP](../../public/art/stickers/sticker-serradura.webp) |
| Macau | Azulejo tile | Thing | [PNG](stickers/sticker-azulejo.png) | [WebP](../../public/art/stickers/sticker-azulejo.webp) |
| Macau | Bowing Portuguese rooster | Phrase | [PNG](stickers/sticker-phrase-obrigado.png) | [WebP](../../public/art/stickers/sticker-phrase-obrigado.webp) |
| Macau | 早晨 · Morning sun over Senado paving | Phrase | [PNG](stickers/sticker-phrase-zou-san.png) | [WebP](../../public/art/stickers/sticker-phrase-zou-san.webp) |
| Macau | Pork chop bun with starry eyes | Phrase | [PNG](stickers/sticker-phrase-hou-zeng.png) | [WebP](../../public/art/stickers/sticker-phrase-hou-zeng.webp) |
| Macau | Wax-sealed letter with Guia Lighthouse | Phrase | [PNG](stickers/sticker-phrase-saudade.png) | [WebP](../../public/art/stickers/sticker-phrase-saudade.webp) |
| Macau | Minchi | Reserve | [PNG](stickers/sticker-minchi.png) | [WebP](../../public/art/stickers/sticker-minchi.webp) |
| Macau | Guia Lighthouse | Reserve | [PNG](stickers/sticker-guia-lighthouse.png) | [WebP](../../public/art/stickers/sticker-guia-lighthouse.webp) |
| Macau | Macanese Portuguese chicken | Reserve | [PNG](stickers/sticker-portuguese-chicken.png) | [WebP](../../public/art/stickers/sticker-portuguese-chicken.webp) |
| Singapore | Hainanese chicken rice | Thing | [PNG](stickers/sticker-chicken-rice.png) | [WebP](../../public/art/stickers/sticker-chicken-rice.webp) |
| Singapore | Kopitiam coffee | Thing | [PNG](stickers/sticker-kopi.png) | [WebP](../../public/art/stickers/sticker-kopi.webp) |
| Singapore | Kaya toast with an OK hand | Phrase | [PNG](stickers/sticker-phrase-can-lah.png) | [WebP](../../public/art/stickers/sticker-phrase-can-lah.webp) |
| Singapore | Laksa | Phrase | [PNG](stickers/sticker-phrase-shiok.png) | [WebP](../../public/art/stickers/sticker-phrase-shiok.webp) |
| Singapore | Bowing orchid bud | Phrase | [PNG](stickers/sticker-phrase-terima-kasih.png) | [WebP](../../public/art/stickers/sticker-phrase-terima-kasih.webp) |
| Singapore | Tissue packet on a hawker table | Phrase | [PNG](stickers/sticker-phrase-chope.png) | [WebP](../../public/art/stickers/sticker-phrase-chope.webp) |
| Singapore | Banana-leaf nasi lemak | Reserve | [PNG](stickers/sticker-nasi-lemak.png) | [WebP](../../public/art/stickers/sticker-nasi-lemak.webp) |
| Singapore | Roti prata | Reserve | [PNG](stickers/sticker-roti-prata.png) | [WebP](../../public/art/stickers/sticker-roti-prata.webp) |
| Singapore | Satay with peanut sauce | Reserve | [PNG](stickers/sticker-satay.png) | [WebP](../../public/art/stickers/sticker-satay.webp) |

### Photo checks

| Sticker | Reference | Details checked |
| --- | --- | --- |
| Green public light bus | [Kowloon route 12B vehicle photo](https://www.16seats.net/eng/gmb/gk_12b.html) | Cream body, green roof and destination pod, single window row and squat road wheels. Signs and plates are blank. |
| Taiwan blue magpie chick | [Taipei City Parks photo of a juvenile](https://www.gov.taipei/News_Content.aspx?n=F0DDAF49B89E9413&s=A0CCB5863F2C216B&sms=72544237BBE4C5F6) | Fluffy slate-grey head and chest, blue wing feathers, short pale bill and juvenile tail. Eye highlights are exaggerated at sticker scale. |
| Morning sun | [Macao Government Tourism Office, Senado Square photograph, PDF p. 7](https://content.macaotourism.gov.mo/uploads/mgto_brochures/60d14957969ee3fde4fb0888fa19db9203ad9e19.pdf#page=7) | The pavement is a small strip of alternating dark and pale mosaic waves. |
| Saudade and the reserve Guia Lighthouse | [Macao Government Information Bureau, lighthouse photograph](https://www.gcs.gov.mo/news/detail/zh-hans/N18FbBRDnC) | Tapering white tower, pale yellow trim, wraparound gallery and lantern room with red cap. The illustration isolates the tower. |
| Chope | [The Straits Times, hawker-table photograph](https://www.straitstimes.com/multimedia/graphics/2025/01/chope-culture-singapore/index.html) | Round communal tabletop, one central pedestal and one pocket-sized tissue packet. |
| Peak Tram | [Barker Road vehicle photograph, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Peak_Tram(Green_light)_10-09-2022(2).jpg), [operator's sixth-generation specifications](https://www.thepeak.com.hk/en/heritage/history-of-the-peak-tram) | Dark green single-deck funicular, pale roof, gold stripe and tall panoramic windows. The artwork shortens the carriage and its sloping rail bed. |

### Review sheets

The launch sheets show the six original #278 stickers first, then the six new ones in the same city row. Each treatment shows 56, 90 and 150 px canvases at native sizes. The white rim follows the original approximately 3% edge and soft shadow. Backgrounds are paper `#F6F8FB` and warm wood `#8A5A3B`.

| Artwork | Bare on paper | Bare on wood | White rim on paper | White rim on wood |
| --- | --- | --- | --- | --- |
| City series | [Sheet](stickers/review/sticker-content-bare-paper.webp) | [Sheet](stickers/review/sticker-content-bare-wood.webp) | [Sheet](stickers/review/sticker-content-rim-paper.webp) | [Sheet](stickers/review/sticker-content-rim-wood.webp) |
| Reserve | [Sheet](stickers/review/sticker-content-reserve-bare-paper.webp) | [Sheet](stickers/review/sticker-content-reserve-bare-wood.webp) | [Sheet](stickers/review/sticker-content-reserve-rim-paper.webp) | [Sheet](stickers/review/sticker-content-reserve-rim-wood.webp) |

[56 px comparison on wood](stickers/review/sticker-content-56.webp) · [Lettering at all three sizes](stickers/review/sticker-content-lettering.webp) · [Phrase sources and copy review](../../docs/review/sticker-phrases.md)

The [review script](scripts/review-sticker-content.py) fits LXGW WenKai TC Bold and Kalam Bold inside the measured rectangles. The Macau lettering preview uses 早晨 and Obrigado! as Roy approved. The 56 px canvas is tight for 食飽未？ and the two-line Terima kasih. The phrases are much clearer at 90 px. The wording in the preview remains provisional. The PNG and WebP bubbles are blank.

## Taipei sticker pack

The mint-to-sky-blue pillow pack follows the [tin vessel](../../public/art/vessels/vessel-tin.webp). Pinched crimps, shaded folds, warm plum linework, paper grain and a soft ground shadow give the upright, front-facing pouch volume. The blank cream ribbon, beaded brass window, domed badge and cream tag leave room for the app’s live text and sticker. Taipei is the template for the rose, honey and lilac foil variants. Roy asked for reusable packs so a city sticker can be overlaid later. The foil variants keep their city file names for the app and have blank design fields.

| PNG master | WebP | Artwork |
|---|---|---|
| `stickers/pack-taipei.png` | `public/art/stickers/pack-taipei.webp` | Closed front-facing mint-to-sky-blue pillow pack |
| `stickers/pack-taipei-body.png` | `public/art/stickers/pack-taipei-body.webp` | Puff-shaped pouch and ground shadow |
| `stickers/pack-taipei-strip.png` | `public/art/stickers/pack-taipei-strip.webp` | Curved upper crimp, lifting from the right |
| `stickers/pack-hongkong.png` | `public/art/stickers/pack-hongkong.webp` | Reusable rose foil |
| `stickers/pack-hongkong-body.png` | `public/art/stickers/pack-hongkong-body.webp` | Pouch body and ground shadow |
| `stickers/pack-hongkong-strip.png` | `public/art/stickers/pack-hongkong-strip.webp` | Upper crimp with the registered tear edge |
| `stickers/pack-macau.png` | `public/art/stickers/pack-macau.webp` | Reusable honey foil |
| `stickers/pack-macau-body.png` | `public/art/stickers/pack-macau-body.webp` | Pouch body and ground shadow |
| `stickers/pack-macau-strip.png` | `public/art/stickers/pack-macau-strip.webp` | Upper crimp with the registered tear edge |
| `stickers/pack-singapore.png` | `public/art/stickers/pack-singapore.webp` | Reusable lilac foil |
| `stickers/pack-singapore-body.png` | `public/art/stickers/pack-singapore-body.webp` | Pouch body and ground shadow |
| `stickers/pack-singapore-strip.png` | `public/art/stickers/pack-singapore-strip.webp` | Upper crimp with the registered tear edge |

[City pack review sheet](stickers/review/city-sticker-packs.webp) shows the three blank foil variants against Taipei at 64 and 120 px, with each new seal lifted 30°. Their overlay boxes and tear paths are in the manifest. The original Taipei pack and every sticker image are byte-identical.

The [art manifest](manifest.json) records safe overlays in the 1024×1024 master. The cream window is centered at (512, 528) with a usable radius of 145 px. The badge is centered at (617, 649) with a usable radius of 51 px. The title rectangle starts at (371, 270) and measures 282×41 px. The city tag rectangle starts at (383, 730) and measures 250×58 px. The body pivot is (512, 657) and the strip’s bottom-left pivot is (251, 208). The manifest records the curved tear path and retains the 3 s sway, shake, strip lift and body drop.

[Pack comparison](stickers/review/pack-taipei.webp) shows the tin, previous pack and redraw at matching 64 and 120 px heights, plus the closed layer stack with alignment guides, 30° lift and a Taipei mock-up. The PNG masters and lossless 512×512 WebP layers both match the assembled pack pixel for pixel.

### Bubble tea reaction poses

[Review at 56, 90 and 150 px](stickers/review/bubble-tea-poses.webp) · [Alpha and size checks](_checks/bubble-tea-poses.json)

| File | Pose |
| --- | --- |
| `stickers/sticker-bubble-tea.png` | Original idle, eyes open |
| `stickers/sticker-bubble-tea-happy.png` | Closed smiling eyes, raised expression and one brass sparkle |
| `stickers/sticker-bubble-tea-sad.png` | Downcast eyes, frown and one sweat drop |

GPT Image 2 drew the two new poses using the idle sticker and style sheet as references. Their 1024 × 1024 masters share the idle sticker’s solid-alpha bounds and y=920 cup baseline. WebP exports have the matching `sticker-bubble-tea[-happy|-sad].webp` names. The #278 idle PNG and WebP are byte-identical. The paper and wood comparisons show the faces at all three sizes. The demo art review is held for Roy before the rest of Taipei. [Sprite pose reference](https://github.com/Sunghwan0112/spritecast)

## Gold coin (金幣)

| PNG master | WebP | Artwork |
|---|---|---|
| `coins/coin-gold.png` | `public/art/coins/coin-gold.webp` | Warm brass-gold coin with a raised rim, reeded edge and embossed laurel around a plain center |

The coin uses the built-in `gpt-image-2` tool and style sheet A. The exact prompt is in the [art manifest](manifest.json). The transparent 1024 px master has a centered silhouette at about 80% of the canvas and a 512 px WebP export.

The [size comparison](coins/review/coin-sizes.webp) shows the coin beside the standard and gold wax balls at 16, 20, 34, 44 and 120 px on paper `#F6F8FB` and navy `#16263F`. The gold disc and rim distinguish it from both wax balls at 16 px. The laurel and individual reeds are clearer at reward sizes. Art approval is pending in [draft PR #278](https://github.com/royai202600-cyber/time-capsule/pull/278).

## Default Landmark art (MB-A1)

| PNG master | WebP | Design |
|---|---|---|
| `game/wheel/scene-landmark-default.png` | `public/art/game/wheel/scene-landmark-default.webp` | Imaginary civic plaza with a blue stone arch and brass star keystone |
| `stamps/stamp-landmark-default.png` | `public/art/stamps/stamp-landmark-default.webp` | Four-point Landmark seal star in ink blue, with two rings and transparent negative space |
| `vessels/vessel-landmark-keepsake.png` | `public/art/vessels/vessel-landmark-keepsake.webp` | Closed brass medal with a blue enamel Landmark star |
| `vessels/vessel-landmark-keepsake-body.png` | `public/art/vessels/vessel-landmark-keepsake-body.webp` | Stationary brass tray, navy velvet and rolled letter |
| `vessels/vessel-landmark-keepsake-lid.png` | `public/art/vessels/vessel-landmark-keepsake-lid.webp` | Enamel face of the hinged lid |
| `vessels/vessel-landmark-keepsake-lid-reverse.png` | `public/art/vessels/vessel-landmark-keepsake-lid-reverse.webp` | Brass underside of the same lid |

Roy approved the picture and stamp at `d35295c`. The wheel scene follows the opaque square framing of the existing Landmark scenes. The stamp uses the in-app Landmark badge as its star reference and the HKUST event stamp as its double-ring reference. The [browser review sheet](_checks/landmark-defaults-review.png) compares the 512 px exports in circular wheel crops and at 40, 64 and 120 px on Passport paper.

### Landmark keepsake

Roy chose the hinged brass medal. It is an original design with the approved Landmark stamp as the enamel star shape reference. The 1024 px masters use the built-in `gpt-image-2` tool and the approved style sheet. The art manifest records the exact prompts, reference order, layer transforms and registration.

Type A opening uses the fixed rear hinge at (519, 326). The enamel face foreshortens, then the brass reverse swings up around the same pivot. The rolled letter rests inside the navy seat at (511, 553), which gives a letter drop of about 210 px. The medal base is at y = 899. Idle is a 3° sway over 4 seconds with one sparkle at (242, 423) on the brass rim. The closed stack matches the assembled image for Reduce Motion.

The standard Crack A generator produced `public/art/game/cracks/landmark-keepsake.webp` from the approved crack master and the assembled medal silhouette. [Motion review](_checks/landmark-keepsake-motion.png) · [40/120 px and Crack A](_checks/landmark-keepsake-sizes.png) · [Closed stack](_checks/landmark-keepsake-stack.png).

## Generic troop review

The Wax Crab is the current generic troop test. Roy asked for a simpler, recognizable creature. Two raised claws, bead eyes and a smooth wax shell define its silhouette. A small nicked brass seal belongs to the base sprite. The matching Crack A overlay is separate. Both layers share a 1024×1024 master canvas with a ground anchor at (512, 860), and both export at 512×512.

| PNG master | WebP | Design |
|---|---|---|
| `game/troops/wax-crab.png` | `public/art/game/troops/wax-crab.webp` | Front-facing crab with a plum shell, navy claws and a small brass seal |
| `game/troops/wax-crab-crack.png` | `public/art/game/troops/wax-crab-crack.webp` | Crack A damage overlay clipped and aligned to the crab |

[80–130 px review](_checks/wax-crab-review.png) · [Asset audit](_checks/wax-crab-assets.json)

## Corrupted Capsule fight review

Draft PR #189 has four waist-split throw poses for each of the eight approved back-view figures. Figure 01’s approved layers are from `e06042a`. The existing rest pose is the set. The drawn poses are cock (140 ms), release (80 ms), follow-through (150 ms), and recover (130 ms). Each 1024 px master upper stacks over its matching lower or the original jump legs. Figure 01’s WebPs are lossless 1024 px copies of the approved masters. Figures 02–08 have 512 px WebPs on the same proportional canvas. Claude registers the sprites in `fightRigs.ts`. The ball point is measured at the right hand on the 1024 px canvas. The game shows the held ball during cock and starts the flying ball at the release point.

[Eight-figure flipbook strip](_checks/fight-throw-flipbook.png) · [Standing and jump waist seams](_checks/fight-throw-seams.png) · [Figure 01 timed loop](_checks/fight-01-throw.gif). The gold ring in the strip marks the ball point during cock and release.

Pitching references used for pose and camera:

- Carlos Carrasco’s MLB replay shows the delivery from behind, including the loaded turn and the forward fold after release. [MLB replay](https://www.mlb.com/cut4/carlos-carrasco-unleashed-a-crazy-pitch-c273564308)
- The rear-oblique photos of Aroldis Chapman and Chris Capuano show the lead arm reaching and the stride taking the weight as the throwing side loads. Both pitchers are left-handed. Figure 01 throws right-handed and takes a much shorter step. [Chapman photo](https://commons.wikimedia.org/wiki/File:Aroldis_Chapman_pitching_in_Game_7_of_the_2016_World_Series.jpg) · [Capuano photo](https://commons.wikimedia.org/wiki/File:Chris_Capuano_of_the_Milwaukee_Brewers_throwing_the_ball.jpg)
- Gerrit Cole’s MLB slow motion shows the hand coming from behind the head and the hips opening before the hand comes over the top. The Koshien sequence shows the rear foot lifting and stepping back under the body during recovery. [Cole slow motion](https://tenor.com/view/pitching-gerrit-cole-fast-ball-world-series-major-league-baseball-gif-3188694275409995082) · [Koshien sequence](https://commons.wikimedia.org/wiki/File:Pitcher_High_school_baseball_in_Japan_2007.gif)

| Figure | Motion at 120 and 64 px | Shoulder and hip close-ups |
|---|---|---|
| 01 | [Motion](_checks/fight-01-motion.png) | [Seams](_checks/fight-01-seams.png) |
| 02 | [Motion](_checks/fight-02-motion.png) | [Seams](_checks/fight-02-seams.png) |
| 03 | [Motion](_checks/fight-03-motion.png) | [Seams](_checks/fight-03-seams.png) |
| 04 | [Motion](_checks/fight-04-motion.png) | [Seams](_checks/fight-04-seams.png) |
| 05 | [Motion](_checks/fight-05-motion.png) | [Seams](_checks/fight-05-seams.png) |
| 06 | [Motion](_checks/fight-06-motion.png) | [Seams](_checks/fight-06-seams.png) |
| 07 | [Motion](_checks/fight-07-motion.png) | [Seams](_checks/fight-07-seams.png) |
| 08 | [Motion](_checks/fight-08-motion.png) | [Seams](_checks/fight-08-seams.png) |

The seam check follows the solid silhouette and tests the joint interiors in every pose. Deliberate air between limbs and between the raised arm and head remains clear. The approved five-skin comparison is unchanged. [Wax-ball comparison](_checks/fight-wax-skins.png) · [Full contact sheet](_checks/contact-sheet.png).

## Rules and checks

- Corrupted Capsule fight art: figures 01–08 are matched to their map figures and portraits. Every rig uses the shared adult scale and feet anchor (512, 900). Draw the standing legs or bent jump legs first, then the chosen arm, then the body with the closed shoulder and hip seat. Each assembled master shows gathering. The manifest records the shoulder and hip pivots and the ball center for each raised hand. The jump uses an upright lift with the bent-leg pair swapped in. Five wax-ball skins were approved as shown. [Review sheets](#corrupted-capsule-fight-review).

- T10f-fix: wishing-lamp is redrawn as a traditional antique brass oil lamp with low oval body, long tapering spout, soft smoke at the tip, curled handle and domed lid. Same four filenames and lamp → smoke → lid stack on a 1024 canvas. Measured mouth/pivot 542,685; sparkle 532,662; baseY 889. Lid lifts y −0.40 and fades; smoke drifts up. All other vessel master/export bytes are preserved. Roy approved PR #72; final main refresh and checks precede merge.

- T10f B6: ten original magic and milestone vessels have measured opening and 40/120 px sheets. Roy approved the full batch; PR #71 merged as a8cc451. Layer order, motion and anchors are proposed in the manifest; screen wiring and catalogue changes are separate. The original cylindrical lamp is superseded by T10f-fix below. [B6 contact sheet](_checks/b6-contact-sheet.png).


- T10f B6 spellbook test: closed navy leather book with brass corners/clasp and an abstract star-and-rose motif, complete blank page and rolled letter beneath the front cover. The clasp fades before the cover swings from its measured left-spine pivot. Page-edge glow persists through opening; a 0.025 breathe and glow pulse animate at rest. Exact CLOSED stack, transparent corners, 40/120 px silhouettes, in-canvas open letter and [B6 contact sheet](_checks/b6-contact-sheet.png) were reviewed by Roy. Roy approved the spellbook with brighter golden page-edge and open-page light; glow remains on through opening. No recognizable fantasy-franchise marks were used. The other nine are in progress.

- T10c B3: ten original festival/keepsake vessels, complete reveal edits, exact CLOSED keyframes, measured 40/120 px and opening sheets. Lucky-cat test approved by Roy; its full drawer pulls straight forward with a rolled letter, while approved cat/paw/base/closed bytes remain unchanged. Separate dark interior layers support the pumpkin/river glows; the stocking stand stays fixed while sock/letter sway. Only river water is ground. PR #56 approved and merged as 4309b55. Roy approved T10c-fix PR #61 for merge.
- T10c B3: ten original festival/keepsake vessels, complete reveal edits, exact CLOSED keyframes, measured 40/120 px and opening sheets. Lucky-cat test approved by Roy; its full drawer pulls straight forward with a rolled letter, while approved cat/paw/base/closed bytes remain unchanged. Separate dark interior layers support the pumpkin/river glows; the stocking stand stays fixed while sock/letter sway. Only river water is ground. PR #56 approved and merged as 4309b55. Roy approved T10c-fix PR #61 for merge.
- T10c B3: ten original festival/keepsake vessels, complete reveal edits, exact CLOSED keyframes, measured 40/120 px and opening sheets. Lucky-cat test approved by Roy; its full drawer pulls straight forward with a rolled letter, while approved cat/paw/base/closed bytes remain unchanged. Separate dark interior layers support the pumpkin/river glows; the stocking stand stays fixed while sock/letter sway. Only river water is ground. Final batch approval remains pending.
- Music box and ring box assembled views are closed. Their lids are separate complete parts. Vessel part order and 120 px comparisons are in `_checks/`; lid, flap and cork pivots are in `manifest.json` and `_checks/pivots.json`.
- Dome stack: base → rose → glass. Bottle stack: waves → letter → body → cork. Glass interior alpha below 200 was scaled to 37.5% so contents stay visible.
- All ten portraits are profile pictures (nine people/future presets plus the sea recipient), with an identical 860 px diameter disc centered at (505, 526). `_checks/portraits-small.png` shows 24/40/60 px tests with full-canvas and exact 860 px app-disc crops.
- Passport stamps use one ink color each. Paper textures are opaque and seamlessly tile at all edges. Scene edges fade to transparency.
- A2 idle effects: `vessels/vessel-dome-glint.png` overlays the existing dome glass without changing vessel art; `fx/fx-glint.png` catches on wax seals and brass edges. Roy approved both after `_checks/idle-glint-review.png` showed the dome at 120/240 px and the sparkle at 16/24 px on envelope and tin. `finish-idle-glints.py` downscaled and refined the generated layers.
- T10d B4 full batch: Ten original retro and love vessels have measured closed / half / open sheets (`_checks/<id>-motion.png`), exact resting stacks, 40/120 px strips, transparent PNG masters and WebP exports. Opening ends with each revealed gift visible. [B4 contact sheet](_checks/b4-contact-sheet.png). The screens team will wire their manifest entries separately.
- T10d B4 vinyl test: Roy approved the abstract sleeve and record art. The record rises diagonally, scales to stay fully visible inside the 1024 canvas at opacity 1, and clears the unchanged sleeve. The approved whole-vessel sway remains. The complete hidden disc, sleeve and exact assembled CLOSED stack share one canvas. `_checks/vinyl-motion.png` shows measured opening and anchors; `_checks/vinyl-silhouette.png` shows 40/120 px. Original shapes and abstract sleeve art were checked for text, characters, logos and recognizable brand trade dress.
- T10e B5 full batch: Roy approved PR #70 on 2026-11-08. Ten food and travel vessels have exact CLOSED stacks, complete revealed contents, 40/120 px strips, measured opening sheets and alpha WebP exports. [B5 review notes](_checks/b5-review.md) · [B5 contact sheet](_checks/b5-contact-sheet.png) · [Interactive art review](_checks/b5-review.html). Bento draws box → lid → knot; the knot fades before the lid lifts. Technical layer splits keep the locket stand still during pendant sway and hold the lantern backing steady while its soft halo flickers; the flame stays lit on opening. Glass overlays were adjusted with `adjust-glass-alpha.py` before being composited above their contents. Muted natural food colours follow Roy’s approved exception. Screens and catalogue wiring are separate.
- T10e B5 balloon test: A generic striped hot-air balloon lifts and fades, leaving a complete wicker basket and rolled letter visible. The original generated pixels were normalized onto one 1024 canvas; the assembled CLOSED pose is an exact stack. `_checks/hot-air-balloon-motion.png` shows opening and measured pivot, mouth, base and sparkle; `_checks/hot-air-balloon-silhouette.png` shows 40/120 px. [B5 contact sheet](_checks/b5-contact-sheet.png). IP review found no text, characters, logos or brand shapes. Roy approved the test as shown, including the basket rope ends; all ten B5 vessels were approved in PR #70.
- T10a snow-globe test: original winter scene inside a clear lifting globe, with separate base, scene, drifting snow, glass and idle glint. Its data-driven vessel block follows the PR #42 `IllustratedParts` field names. `_checks/snow-globe-motion.png` shows the measured open keyframes and mouth/sparkle/base anchors; `_checks/snow-globe-silhouette.png` shows 40/120 px. Roy approved this test with a full-clear glass lift and 22 small pale falling snow particles.
- T10a batch 1: all ten vessels follow the approved plan and PR #42 vessel data format. No `ground` layers or split/twist/door roles. Moving layers have measured opening keyframes; snow and sand drift down, steam/fireflies rise. The cassette reels spin independently. Each new vessel has 40/120 px silhouette and closed/half/open motion sheets. The complete camera photo uses its at=0 keyframe for the resting stack; raw part compositing alone would expose it. Pivots and anchors are measured on the normalized canvas. All ten original designs were checked against the plan’s rejected IP ideas; assembled designs were retained. PR #46 review updates redraw the firefly layer as 19 warm golden points that rise/fade, add chopsticks to the ramen lid, keep steam visible, add the six requested whole-vessel idle motions, keep the phone-booth light on, and constrain the fully-out camera photo to the canvas.
- T10a-fix latest review: static jar interior fades from clear light glass at the rim to ink/navy dusk below, with five slender dark grass blades. The drifting firefly layer contains only six gold lights in irregular positions, varied depth/size, and two curved flying trails. Original cloth, glass rim, outline and highlights are retained; opening/idle metadata is unchanged. `_checks/firefly-card-review.png` shows 40/120/240 px and `_checks/firefly-jar-motion.png` has an exact assembled CLOSED panel. Latest script-only review enlarges the glow cores/halos for 120 px while preserving the approved dusk jar exactly. Roy approved the final art in PR #51; the merge refresh preserves its PNG/WebP bytes.
- The built-in image tool returned the map at native 1254 × 1254, its largest square output here; no artificial upscale was used.
- The map entry in `manifest.json` has eleven hand-placed `pins` coordinates in that native 1254 × 1254 pixel space. They follow the illustrative coastlines rather than a precise map projection. `_checks/map-pins.png` overlays their exact points and labels; the Macau boutique pin sits beside Senado Square.
- The T9c pin placement was checked against Roy's supplied world map and an [online East/Southeast Asia map](https://maplab-icon.com/blog-entry-784-html/); [Natural Earth coastlines](https://www.naturalearthdata.com/downloads/10m-physical-vectors/) were consulted for a reliable geographic source. These pins are display positions only; actual location checks use the app's place coordinates.
- `icon-reference.png` is one 4×4 sheet on paper. Row-major order: pin, back, close, plus, lock, check, shop, user, map, cabinet, share, camera, pen; the last three cells are blank. These are references only; the screens team draws final UI icons in code.
- WebP exports use sharp/libvips quality 85 and preserve transparency. Vessel, stamp, portrait and seal exports have max edge 512 px; map has max edge 1600 px. App icon PNG sizes are in `public/icons/`.
- Run checks with the Python scripts in `design/art/scripts/` (Pillow required). Run `npm run build` before merging.

A3 cabinet tiles retain their approved full-width 1024 px exports and geometry: crown 1024×256, repeatable row 1024×384, base 1024×192. They were cut from one generated source; Roy approved `_checks/cabinet-tiles-review.png` at `7b1f646`. The manifest preserves the exact A3 prompts and measured geometry.

- T10b B2: ten original landmark souvenir vessels with complete revealed interiors, exact at=0 stacks, measured motion sheets and 40/120 px silhouettes. Roy requested a tall slender clock tower with a high clock-face door and a 6-degree hands tick; the other nine follow the same silhouette-first review. The clock shape was compared with an [RTHK reference photograph](https://newsstatic.rthk.hk/images/mfile_1832413_1_20251119192432.jpg). Trademarked landmark forms remain loose interpretations; sacred-site vessels use architecture only. `finish-b2.py` prepares layers and `register-b2.py` merges B2 records while preserving other batches. B2 was approved and merged in PR #57. T10b-fix redraws twin-towers as tapered stepped architecture with pointed spires and a lower sky bridge, adding breathe 0.025 to the bridge glow pulse; follow-up approval is pending. The silhouette was inspected against an [Architectural Digest photograph](https://www.architecturaldigest.com/gallery/skyscrapers-you-must-visit-before-you-die) and the [official design reference](https://www.petronastwintowers.com.my/the-towers/design-structure/).

- Public Sea art: `portrait-sea.png` is a non-person recipient picture with the shared circle mask; `scene-sea-sealed.png` is a transparent dusk-sea vignette. Existing master/export hashes are preserved. Exact prompts are in `_checks/prompts-public-sea.json`. Read `docs/design/public-sea.md` from PR #67 (`claude/public-sea`) because it was not yet on main. App registration/wiring is the screens team's follow-up.

## Time Capsule game final art

Sixteen final masters are registered below, with matching WebP exports. Thirteen masters are exact byte copies of Roy's approved concept set at commit `8ad4ed94f59ecd72b7dc8071ee4a965bb580af1d`; the concept branch is read with `git show` and is not merged. The only newly generated pictures are `game/ball-wax.png`, `game/wheel/scene-landmark-taipei.png` and `game/wheel/scene-square.png`. All use Codex's built-in `gpt-image-2`, with the approved style sheet first and the unchanged STYLE section 2 block at the start of every prompt. Exact prompts, ordered references, source commits/hashes and processing are recorded in the new manifest entries; the three new prompt records are also in [_checks/game-final-generation.json](_checks/game-final-generation.json).

- Wax ball: the larger redraw keeps the chosen shallow keyhole, wax-red material, outline and top-left light without gold. Its generated visible alpha crop is downsampled to the gold ball's visible bounds, (152,141)–(871,876), on a transparent 1024 square. The approved 335 px normal source is shown on the left of [_checks/game-final-ball-comparison.png](_checks/game-final-ball-comparison.png), with the larger final master reduced to the same review size on the right. The source is never upscaled.
- Tower scene: only the low city buildings at its foot are replaced with plain modern East Asian buildings and trees. The tower remains a loose interpretation. Square scene: side cottages are replaced with two-storey East Asian shophouses and arched ground floors. Generated scene pixels are downscaled to 1024 and composited only within documented building edit polygons (1.5 px feather). Original pixels outside those masks, including the complete tower/lamp, the distant sky and ground/paving, are retained exactly. No decorative rims, text or frames are baked into the opaque wheel scene masters.
- Common gem alpha bounding box on its 1024 square: **(403,339)–(621,685)**, end exclusive; centre **(512,512)**. Landmark gem stack: **(403,103)–(621,609)**; centre **(512,356)**. Floating markers have no pole, dot or asset shadow. These exact copied canvases are not recentered or re-saved.
- **Inherited check issue:** the approved `cracks/crack-a-large.png` has top-left alpha **238**, with the other three corner pixels zero. Its required exact copy, `game/crack-overlay.png`, retains that pixel. Clearing it would violate the byte-copy requirement. All other required transparent-corner masters pass. Roy should decide whether a later corner cleanup is allowed; the audit reports the failure explicitly.
- Every wheel scene is opaque 1024 × 1024. Six are copied unchanged; only the two requested scenes are edited. The app draws the wheel crop/rim. The special passerby portrait is copied exactly, keeping its approved circle; no portrait remasking or app registration is included. The bench scene is also copied exactly.

### Final art checks and exports

[Final contact sheet](_checks/game-final-contact-sheet.png) shows every final file; the shared contact sheet is unchanged. [Actual-size checks](_checks/game-final-sizes.png) show, from left to right: row 1 normal/gold balls at 64 px, common gem at 48/64 px, Landmark stack at 48/64 px; rows 2–3 the eight wheels in the master-table order at 96 px with script-drawn brass rims; bottom row the passerby portrait at 24/40 px. Gem/ball checks use map land #F3EFE6. [Audit](_checks/game-final-audit.json) records source equality, corners, opacity, preserved scene regions and gem bounds.

Run with Pillow and sharp installed outside the repository:

```sh
/tmp/timecapsule-concept-venv/bin/python design/art/scripts/build-game-final-review.py
SHARP_MODULE_DIR=/tmp/timecapsule-game-final-tools/node_modules/sharp node design/art/scripts/export-webp.cjs --only game/ball-wax.png game/ball-gold.png game/waypost-gem.png game/landmark-gem.png game/crack-overlay.png game/hit-dust.png game/wheel/scene-park.png game/wheel/scene-garden.png game/wheel/scene-waterfront.png game/wheel/scene-square.png game/wheel/scene-public-art.png game/wheel/scene-landmark-taipei.png game/wheel/scene-landmark-singapore.png game/wheel/scene-landmark-macau.png portraits/portrait-passerby.png scenes/scene-passerby-sealed.png
```

The exporter now includes `^game/` in its 512 px rule. Only those sixteen new paths are exported, at quality 85 with alpha retained; the wide bench scene follows the existing scene rule. [WebP audit](_checks/game-final-webp-audit.json) confirms all sixteen export sizes and alpha channels match the sharp resize recipe. [Preservation audit](_checks/game-final-preservation.json) confirms all 1,635 protected tracked files and all 300 existing manifest entries are unchanged. No app code, screen wiring, mobile portrait registration, database change or deployment is part of this work. PR merge waits for Roy's OK.

### Landmark photograph sources and licences

| Scene | Source photo and author | Licence |
| --- | --- | --- |
| Taipei | [Taipei 101 - Taiwan — Ludovic Lubeigt](https://commons.wikimedia.org/wiki/File:Taipei_101_-_Taiwan.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |
| Singapore | [Merlion of Singapore — Kistara](https://commons.wikimedia.org/wiki/File:Merlion_of_Singapore.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Macau | [Senado Square Macao — Georgio](https://commons.wikimedia.org/wiki/File:Senado_Square_Macao.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

These licences describe the inspected photos. No photo pixels are included in the concepts.


## Approved Time Capsule catch background

Roy chose **Option 3 from PR #84 as it is**, with no more trees and no redraw. `game/catch-background.png` is a byte-for-byte copy of `game/catch-background-options/option-3.png` at commit `6acd9e32a391b0c35a3b0730f15e40be42a425fe`. Its SHA-256 is `6843fad4e8eb67f99392dfb567646ba5299a6b73368e7dab8733ba7df3d13588`. No pixels, encoding or native 1024×1536 size changed. The two unchosen option files are removed; the chosen source remains for provenance.

`public/art/game/catch-background.webp` is exported at the full **1024×1536**, quality 85. A single exact-path exception in `export-webp.cjs` bypasses the `game/` 512 px limit for this file only. Run `SHARP_MODULE_DIR=/tmp/timecapsule-game-final-tools/node_modules/sharp node design/art/scripts/export-webp.cjs --only game/catch-background.png`. No other export changes. The app integration is separate; no app code, database, settings or deployment changes are included.

Model: `gpt-image-2` through Codex's built-in image tool. Exact selected prompt verified against generation `6a778803-827a-486a-89e9-609d949837b7`; no generation is performed in Step 2. Ordered references:

1. `design/art/style-sheet.png` at `0357ba6ba7e298251be05084e9da2a62757a55f2`.
2. `design/art/reference/catch-background/fight-scene-now.jpg`.
3. `design/art/reference/catch-background/map-now.jpg`.

The two screenshots are read from `claude/time-capsule-game-journey`, commit `b5f584d7e04681af8eaf613cdc55aa7fd8350dad`; they are not recommitted. The park is invented, not a real place or a map. The opaque portrait layout and map palette are Roy's explicit overrides to STYLE.md. Technical checks are recorded in [_checks/catch-background-audit.json](_checks/catch-background-audit.json); [comparison sheet](_checks/catch-background-options.png) shows the current reference and Roy's chosen option at 375×812. Design assessment is Roy's approval; the selected image is not altered following any further visual review.

Exact generation prompt:

```text
App: 時光膠囊 / Time Capsule. People send a sealed letter that can only be opened at a set time and place. Mood: tender, human, nostalgic, "precious in the AI age". Hand-inked storybook, not glossy 3D.
- Clean ink line art with a slightly hand-drawn line, flat colour fills plus one soft shading tone, a little paper grain, light hatching only (it must still read at about 120 px). Lines in plum #6E2B3F or navy #16263F.
- Palette only: ink blue #2F5D8A, light blue #5A8FD0, glass blue #DCE8F2, plum #6E2B3F, brass #C9A15A, wax red #A3364F, navy #16263F, paper #F6F8FB, cream #F3E2BB. Warm brown wood is allowed for wooden objects.
- Front three-quarter view, soft top-left light. No text, letters, numbers, logos or real brands.
- Transparent background, object centred, generous padding (object fills about 70% of the canvas), square.
Match the attached style sheet exactly.
Override for this image only: replace the style block's transparent, square, object-centred and palette lines with an opaque full-bleed portrait scene, final size exactly 1024×1536. Generate at 1024×1536 or larger at the same aspect ratio; never upscale. This is a quiet background, not an object illustration.
Use the map's colours: land #F3EFE6, park green #DCE6CF, water #BCD3E6, shoreline #9DBBD6, sand path #EFE3C6, buildings #E6E0D3, building tops #EEE9DE, sky glass blue #DCE8F2. Slightly deeper sage greens are allowed for trees and bushes.
Keep the app's hand-drawn storybook quality, with thin soft low-contrast lines and a little paper grain. It must stay quieter and paler than the vessels placed on top of it. Large calm flat shapes, one very soft shading tone, almost no hatching. No dark outlines or strong cast shadows.
Reference 1 is style quality only: do not copy its objects. Reference 2 is the current fight screen: keep its background layout and improve only the drawing, removing every game object and interface. Reference 3 is the live map: match its colours and calm, pale, flat feeling. Draw an original generic city park clearing at ground level, not a real place and not a map. No road through it.
Exact composition on the final 1024×1536 canvas:
Soft simple sky at the top. A row of simple pale low city buildings behind a rounded treeline where the park begins, around y=380. No landmark silhouettes. A small quiet pond is on the left around y=540, reaching in from the left edge, with only a thin soft shoreline. A winding sand footpath on the far right leads from the treeline down to the right edge.
A wide open lighter patch of ground occupies the middle around y=640–880, ready for the app's capsule. The patch is softly irregular, never a precisely outlined oval or circle. A few trees and bushes sit only around the outer edges, as in the current screen: one edge tree on each side near the middle distance, a farther-forward right edge tree and low corner bushes. Gentle lighter ground fills the lower foreground.
Phones crop the sides: keep everything important within x=160–864. Keep x=250–774, y=380–880 calm, open and unobstructed, with no trees, bushes, building edges or path crossing that zone. Pond water may softly touch the far-left margin of this zone but has no decorative detail. Keep x=330–694, y=1180–1440 plain and light for the app's ball. The top 130 px and bottom 130 px are simple quiet background. Only expendable edge foliage may be cropped off the sides.
Do not draw the capsule, wax ball, target rings, Waypost picture, shadows belonging to game objects, buttons, phone frame, interface, labels or any UI from the screenshots. No people, animals or creatures; no text, letters, numbers, logos or brands; no real landmarks; no floating items. This must be original and must not imitate the look of any existing game.
Option variation: Calm bright overcast light, airy broad slightly irregular tree canopies and softly layered dusty sage bushes. Keep the specified palette and exact layout; no rain, fog, fallen leaves or extra objects.
```

- City Hunt art: Letter Keeper from selected sketch A1, matching dialog portrait, all eight player figures on the approved shared adult scale, RGB-only blue Waypost gems, and the ink-blue double-ring Xinyi hunt stamp. Roy approved the first seven assets at `9c247aa`; their PNGs and WebPs remain unchanged. The five remaining figures and stamp await whole-PR approval. No app registration, deployment or merge. Exact prompts, references, scale and preservation hashes are in `_checks/city-hunt-*.json`.

- Red Bird Sundial Box (`red-bird`, 火鳥日晷盒): original low brass sundial keepsake with a wax-red swept pointer inspired by the verified HKUST Piazza sculpture. Closed master, complete rolled-letter interior, back-hinged dial/pointer and soft shadow. The shadow sways 4° about its foot on a 4200ms loop; the rim has a measured sparkle anchor. Earned landmark art only, pending Roy’s visual OK; no app registration, migration, deployment or merge.

- HKUST Passport stamps: single-ring place stamp and double-ring HKUST City Hunt stamp, both ink blue with the curved academic building motif. Roy’s review removes only the place stamp’s inverted triangle by script (1467 pixels); all other place-master pixels are identical. The hunt stamp is a new GPT Image 2 drawing, normalized only with `--only hunt-hkust-2026-11`. Other stamps are byte-identical. Only the hunt image is registered in `mobile/src/art/manifest.ts`; no migration, deployment or merge. Await Roy’s OK.

- RV-SG test vessel, Peranakan kamcheng jar (娘惹金正瓷罐). Roy approved a palette exception for this kamcheng only on 2026-11-15. Soft pink porcelain, a painted jade-green shoulder band and leaf-green foliage, with plum, wax red and brass in the phoenix and peonies. The brass fittings and plum outlines retain the original drawing. The domed lid lifts to reveal the complete interior and rolled letter. At idle the lid rises 2.5% and settles over 4200 ms, with one sparkle on the peach-shaped brass knob. Physical photographs inspected before generation: [Kamcheng with peonies and phoenix from China ca 1900 IMG 9805 singapore peranakan museum.jpg, Bjoertvedt, Wikimedia Commons, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Kamcheng_with_peonies_and_phoenix_from_China_ca_1900_IMG_9805_singapore_peranakan_museum.jpg) and [Asian Civilisations Museum accession 2006-00992, 1143330.jpg](https://www.roots.gov.sg/api/media/8e926041-9e91-445d-a9a9-c24f9cebb8d5/1143330.jpg). [Opening overlay](_checks/kamcheng-motion.png) · [Idle poses](_checks/kamcheng-idle.png) · [40/120 px](_checks/kamcheng-sizes.png).

- RV-SG Orchid bloom (胡姬花). The arched stem carries two smaller open Miss Joaquim flowers and a closed terminal bud. The large bud unfolds to reveal a smooth, round violet-rose lip, a darker centre and pale petals around a rolled letter. The original glazed pot stays fixed while the teal plant sways 3.25° over 4200 ms. Physical references inspected before drawing: [NParks Flora&FaunaWeb, Jennie Tang Yurue, Singapore Botanic Gardens, 0ae6d864a6c74f288c035f07418a4dc4.jpg](https://www.nparks.gov.sg/-/media/ffw/migrated/round2/flora/2539/0ae6d864a6c74f288c035f07418a4dc4.jpg) and [Papilionanthe (Vanda) Miss Joaquim 'Agnes'.jpg, Toh Garden, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Papilionanthe_(Vanda)_Miss_Joaquim_%27Agnes%27.jpg). [Opening overlay](_checks/orchid-motion.png) · [Idle poses](_checks/orchid-idle.png) · [40/120 px](_checks/orchid-sizes.png).

## Masters

| File | What | Size | Notes |
|---|---|---:|---|
| `game/catch-background.png` | Fight-screen park background | 1024×1536 | Roy-approved Option 3; exact source copy; opaque; full-resolution WebP |
| `game/jump-spikes.png` | Photo-inspired faceted spikes (approved option B) | 1536×1024 | Transparent WebP at full size. Base on row 632, highest tip at row 470. |
| `game/ball-wax.png` | Wax keyhole ball | 1024×1024 | requested redraw/edit |
| `game/ball-gold.png` | Gold-veined keyhole ball | 1024×1024 | exact approved copy |
| `game/ball-ink.png` | Ink-blue wax ball with light-blue marbling | 1024×1024 | test batch; see manifest |
| `game/ball-plum.png` | Dusty plum-rose wax ball with cream speckles | 1024×1024 | test batch; see manifest |
| `game/ball-brass.png` | Wax-red ball with a wide curved brass band | 1024×1024 | test batch; see manifest |
| `game/waypost-gem.png` | Floating purple Waypost | 1024×1024 | exact approved copy |
| `game/landmark-gem.png` | Floating Landmark Waypost | 1024×1024 | exact approved copy |
| `game/crack-overlay.png` | Crack A overlay | 1024×1024 | exact approved copy; top-left alpha 238 retained |
| `game/hit-dust.png` | Wax and brass hit dust | 1536×1024 | exact approved copy |
| `portraits/portrait-passerby.png` | Passerby: envelope on a bench | 1024×1024 | exact approved copy |
| `scenes/scene-passerby-sealed.png` | Passerby: sealed bench scene | 1536×1024 | exact approved copy |
| `game/wheel/scene-park.png` | Park | 1024×1024 | exact approved copy |
| `game/wheel/scene-garden.png` | Garden | 1024×1024 | exact approved copy |
| `game/wheel/scene-waterfront.png` | Waterfront | 1024×1024 | exact approved copy |
| `game/wheel/scene-square.png` | Square: shophouses | 1024×1024 | requested redraw/edit |
| `game/wheel/scene-public-art.png` | Public art | 1024×1024 | exact approved copy |
| `game/wheel/scene-landmark-taipei.png` | Landmark: Taipei | 1024×1024 | requested redraw/edit |
| `game/wheel/scene-landmark-singapore.png` | Landmark: Singapore | 1024×1024 | exact approved copy |
| `game/wheel/scene-landmark-macau.png` | Landmark: Macau | 1024×1024 | exact approved copy |
| `app-icon.png` | Blue rose dome app icon master | 1024×1024 | opaque |
| `cabinet/cabinet-base.png` | Tiling cabinet base with brass feet | 1024×192 | processed; see manifest |
| `cabinet/cabinet-crown.png` | Tiling cabinet crown with brass finials | 1024×256 | processed; see manifest |
| `cabinet/cabinet-row.png` | One repeatable cabinet shelf row | 1024×384 | processed; see manifest |
| `cabinet/cabinet-wall.png` | Warm plaster and wood-panel wall | 1024×1536 | opaque |
| `fx/fx-glint.png` | Small four-point idle sparkle for wax and brass | 1024×1024 | processed; see manifest |
| `fx/fx-light-burst.png` | Warm radial opening light effect | 1024×1024 | processed; see manifest |
| `icon-reference.png` | Thirteen UI icon reference grid | 1024×1024 | opaque |
| `journey/passport-cover.png` | Navy and brass passport cover | 1024×1536 | opaque |
| `journey/passport-page.png` | Blank cream passport page | 1024×1536 | opaque |
| `map-asia.png` | Simplified East and Southeast Asia journey map | 1254×1254 | opaque |
| `portraits/portrait-01.png` | Main profile picture preset 01 | 1024×1024 | processed; see manifest |
| `portraits/portrait-02.png` | Main profile picture preset 02 | 1024×1024 | processed; see manifest |
| `portraits/portrait-03.png` | Main profile picture preset 03 | 1024×1024 | processed; see manifest |
| `portraits/portrait-04.png` | Main profile picture preset 04 | 1024×1024 | processed; see manifest |
| `portraits/portrait-05.png` | Main profile picture preset 05 | 1024×1024 | processed; see manifest |
| `portraits/portrait-06.png` | Main profile picture preset 06 | 1024×1024 | processed; see manifest |
| `portraits/portrait-07.png` | Main profile picture preset 07 | 1024×1024 | processed; see manifest |
| `portraits/portrait-08.png` | Main profile picture preset 08 | 1024×1024 | processed; see manifest |
| `portraits/portrait-future.png` | Main profile picture: future self | 1024×1024 | processed; see manifest |
| `portraits/portrait-sea.png` | Sea recipient profile picture: message bottle on a dusk sea | 1024×1024 | processed; see manifest |
| `scenes/scene-empty-inbox.png` | Empty inbox: open shelf space and waiting bird | 1536×1024 |  |
| `scenes/scene-empty-sent.png` | Empty sent: blank letter, pen and wax | 1536×1024 |  |
| `scenes/scene-sea-sealed.png` | Sea bottle sent: drifting away toward a quiet dusk shore | 1536×1024 | processed; see manifest |
| `scenes/scene-loading-tall.png` | Loading scene, tall, three explorers and five landmarks | 1024×1536 | opaque; loading-tall.webp 148,208 bytes |
| `scenes/scene-loading-wide.png` | Loading scene, wide, three explorers and five landmarks | 1536×1024 | opaque; loading-wide.webp 146,992 bytes |
| `scenes/scene-sealed.png` | Letter being sealed with warm glow | 1536×1024 |  |
| `scenes/scene-welcome.png` | Welcome: hands, sealed letter and dome rose | 1536×1024 |  |
| `seal-wax.png` | Large rose-imprinted wax seal | 1024×1024 |  |
| `shelf.png` | Empty three-level wooden display shelf | 1024×1024 |  |
| `stamps/stamp-aurele-cotai.png` | One-color passport stamp: Maison Aurèle Cotai boutique demo | 1024×1024 | processed; see manifest |
| `stamps/stamp-fushimi.png` | One-color passport stamp: Fushimi Inari | 1024×1024 | processed; see manifest |
| `stamps/stamp-grandpal.png` | One-color passport stamp: Grand Palace | 1024×1024 | processed; see manifest |
| `stamps/stamp-gyeongbok.png` | One-color passport stamp: Gyeongbokgung | 1024×1024 | processed; see manifest |
| `stamps/stamp-merlion.png` | One-color passport stamp: Merlion | 1024×1024 | processed; see manifest |
| `stamps/stamp-petronas.png` | One-color passport stamp: Petronas Towers | 1024×1024 | processed; see manifest |
| `stamps/stamp-senado.png` | One-color passport stamp: Senado Square | 1024×1024 | processed; see manifest |
| `stamps/stamp-sensoji.png` | One-color passport stamp: Sensō-ji | 1024×1024 | processed; see manifest |
| `stamps/stamp-taipei101.png` | One-color passport stamp: Taipei 101 | 1024×1024 | processed; see manifest |
| `stamps/stamp-tst-clock.png` | One-color passport stamp: Tsim Sha Tsui Clock Tower | 1024×1024 | processed; see manifest |
| `stamps/stamp-wumen.png` | One-color passport stamp: Forbidden City Meridian Gate | 1024×1024 | processed; see manifest |
| `style-sheet-a.png` | Style sheet A candidate | 1536×1024 | opaque |
| `style-sheet-b.png` | Style sheet B candidate | 1536×1024 | opaque |
| `style-sheet-c.png` | Style sheet C candidate | 1536×1024 | opaque |
| `style-sheet.png` | Roy-approved style sheet A | 1536×1024 | opaque |
| `textures/paper-letter.png` | Warm seamless letter-paper texture | 1024×1024 | processed; see manifest, opaque |
| `textures/paper.png` | Cool seamless paper texture | 1024×1024 | processed; see manifest, opaque |
| `vessels/vessel-arcade-cabinet.png` | arcade — cabinet layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-arcade-door.png` | arcade — door layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-arcade-screen.png` | arcade — screen layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-arcade.png` | Assembled arcade vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-baby-shoes-box.png` | baby-shoes box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-baby-shoes-lid.png` | baby-shoes lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-baby-shoes.png` | baby-shoes assembled vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-bamboo-tower-tin.png` | Bamboo-Tier Skyscraper Tin — tin layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-bamboo-tower-top.png` | Bamboo-Tier Skyscraper Tin — top layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-bamboo-tower.png` | Assembled bamboo-tier skyscraper tin vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-bento-box.png` | bento — box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-bento-knot.png` | bento — knot layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-bento-lid.png` | bento — lid layer | 1024×1024 | pivot 518,503, processed; see manifest |
| `vessels/vessel-bento.png` | Assembled bento vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-bottle-body.png` | Message In A Bottle — body layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-bottle-cork.png` | Message In A Bottle — cork layer | 1024×1024 | pivot 724,355 |
| `vessels/vessel-bottle-letter.png` | Message In A Bottle — letter layer | 1024×1024 |  |
| `vessels/vessel-bottle-waves.png` | Message In A Bottle — waves layer | 1024×1024 |  |
| `vessels/vessel-bottle.png` | Assembled message in a bottle vessel | 1024×1024 |  |
| `vessels/vessel-bubble-tea-cup.png` | bubble-tea — cup layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-bubble-tea-lid.png` | bubble-tea — lid layer | 1024×1024 | pivot 513,391, processed; see manifest |
| `vessels/vessel-bubble-tea.png` | Assembled bubble-tea vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-cake-box-box.png` | Windowed birthday cake box — box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-cake-box-flame.png` | Windowed birthday cake box — flame layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-cake-box-lid.png` | Windowed birthday cake box — lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-cake-box.png` | Windowed birthday cake box — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-camp-lantern-backing.png` | camp-lantern — backing layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-camp-lantern-cap.png` | camp-lantern — cap layer | 1024×1024 | pivot 518,357, processed; see manifest |
| `vessels/vessel-camp-lantern-glow.png` | camp-lantern — glow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-camp-lantern-lantern.png` | camp-lantern — lantern layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-camp-lantern.png` | Assembled camp-lantern vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-candy-box-box.png` | Octagonal eight-compartment New Year candy box — box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-candy-box-lid.png` | Octagonal eight-compartment New Year candy box — lid layer | 1024×1024 | pivot 512,233, processed; see manifest |
| `vessels/vessel-candy-box.png` | Octagonal eight-compartment New Year candy box — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-chocolate-heart-box.png` | Ribboned heart chocolate box — box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-chocolate-heart-lid.png` | Ribboned heart chocolate box — lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-chocolate-heart.png` | Ribboned heart chocolate box — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-clock-tower-door.png` | Small Standing Clock-Tower Keepsake — door layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-clock-tower-hands.png` | Small Standing Clock-Tower Keepsake — hands layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-clock-tower-tower.png` | Small Standing Clock-Tower Keepsake — tower layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-clock-tower.png` | Assembled small standing clock-tower keepsake vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-crystal-ball-ball.png` | crystal-ball ball layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-crystal-ball-mist.png` | crystal-ball mist layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-crystal-ball-stand.png` | crystal-ball stand layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-crystal-ball.png` | crystal-ball assembled vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-dim-sum-steamer-lid.png` | dim-sum-steamer — lid layer | 1024×1024 | pivot 522,519, processed; see manifest |
| `vessels/vessel-dim-sum-steamer-steam.png` | dim-sum-steamer — steam layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-dim-sum-steamer-steamer.png` | dim-sum-steamer — steamer layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-dim-sum-steamer.png` | Assembled dim-sum-steamer vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-diploma-tube-cap.png` | diploma-tube cap layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-diploma-tube-diploma.png` | diploma-tube diploma layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-diploma-tube-tube.png` | diploma-tube tube layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-diploma-tube.png` | diploma-tube assembled vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-dome-base.png` | Glass-Dome Blue Rose — base layer | 1024×1024 |  |
| `vessels/vessel-dome-glass.png` | Glass-Dome Blue Rose — glass layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-dome-glint.png` | Travelling highlight for the dome glass | 1024×1024 | processed; see manifest |
| `vessels/vessel-dome-rose.png` | Glass-Dome Blue Rose — rose layer | 1024×1024 |  |
| `vessels/vessel-dome.png` | Assembled glass-dome blue rose vessel | 1024×1024 |  |
| `vessels/vessel-envelope-body.png` | Wax-Sealed Letter — body layer | 1024×1024 |  |
| `vessels/vessel-envelope-flap.png` | Wax-Sealed Letter — flap layer | 1024×1024 | pivot 496,260 |
| `vessels/vessel-envelope-seal.png` | Wax-Sealed Letter — seal layer | 1024×1024 |  |
| `vessels/vessel-envelope.png` | Assembled wax-sealed letter vessel | 1024×1024 |  |
| `vessels/vessel-escape-pod-glow.png` | escape-pod glow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-escape-pod-hatch.png` | escape-pod hatch layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-escape-pod-pod.png` | escape-pod pod layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-escape-pod.png` | escape-pod assembled vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-firefly-jar-fireflies.png` | Cloth-Covered Firefly Jar — fireflies layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-firefly-jar-jar.png` | Cloth-Covered Firefly Jar — jar layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-firefly-jar-lid.png` | Cloth-Covered Firefly Jar — lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-firefly-jar.png` | Assembled cloth-covered firefly jar vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-fortune-cookie-left.png` | Fortune Cookie On A Plate — left layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-fortune-cookie-plate.png` | Fortune Cookie On A Plate — plate layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-fortune-cookie-right.png` | Fortune Cookie On A Plate — right layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-fortune-cookie-slip.png` | Fortune Cookie On A Plate — slip layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-fortune-cookie.png` | Assembled fortune cookie on a plate vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-gashapon-bottom.png` | Pastel Clear-Top Toy Capsule — bottom layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-gashapon-top.png` | Pastel Clear-Top Toy Capsule — top layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-gashapon.png` | Assembled pastel clear-top toy capsule vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-gate-lacquer-box.png` | Imperial-Gate Lacquer Box — box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-gate-lacquer-roof.png` | Imperial-Gate Lacquer Box — roof layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-gate-lacquer.png` | Assembled imperial-gate lacquer box vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-gate-lantern-cap.png` | Great Red Gate Lantern — cap layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-gate-lantern-glow.png` | Great Red Gate Lantern — glow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-gate-lantern-lantern.png` | Great Red Gate Lantern — lantern layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-gate-lantern.png` | Assembled great red gate lantern vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-golden-roof-box.png` | Thai Golden-Roof Jewel Box — box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-golden-roof-roof.png` | Thai Golden-Roof Jewel Box — roof layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-golden-roof.png` | Assembled Thai golden-roof jewel box vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-heart-locket-back.png` | heart-locket — back layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-heart-locket-front.png` | heart-locket — front layer | 1024×1024 | pivot 414,550, processed; see manifest |
| `vessels/vessel-heart-locket-stand.png` | heart-locket — stand layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-heart-locket.png` | Assembled heart-locket vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-hot-air-balloon-balloon.png` | Hot-air balloon — lift-off striped envelope | 1024×1024 | processed; see manifest |
| `vessels/vessel-hot-air-balloon-basket.png` | Hot-air balloon — static wicker basket and rolled letter | 1024×1024 | processed; see manifest |
| `vessels/vessel-hot-air-balloon.png` | Assembled original hot-air balloon vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-hourglass-cap.png` | Wood And Brass Hourglass — cap layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-hourglass-frame-and-glass.png` | Wood And Brass Hourglass — frame-and-glass layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-hourglass-sand.png` | Wood And Brass Hourglass — sand layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-hourglass.png` | Assembled wood and brass hourglass vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-instant-camera-camera.png` | Original Instant Camera — camera layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-instant-camera-photo.png` | Original Instant Camera — photo layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-instant-camera.png` | Assembled original instant camera vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-lantern-body.png` | Mid-Autumn Lantern — body layer | 1024×1024 |  |
| `vessels/vessel-lantern-cap.png` | Mid-Autumn Lantern — cap layer | 1024×1024 |  |
| `vessels/vessel-lantern-glow.png` | Mid-Autumn Lantern — glow layer | 1024×1024 |  |
| `vessels/vessel-lantern.png` | Assembled Mid-Autumn lantern vessel | 1024×1024 |  |
| `vessels/vessel-lionfish-fountain-bottle.png` | Lion-Head Fish-Scale Fountain Bottle — bottle layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-lionfish-fountain-spray.png` | Lion-Head Fish-Scale Fountain Bottle — spray layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-lionfish-fountain-stopper.png` | Lion-Head Fish-Scale Fountain Bottle — stopper layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-lionfish-fountain.png` | Assembled lion-head fish-scale fountain bottle vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-love-padlock-lock.png` | love-padlock — lock layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-love-padlock-shackle.png` | love-padlock — shackle layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-love-padlock.png` | Assembled love-padlock vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-lucky-cat-cat.png` | Folk lucky cat with letter drawer — cat layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-lucky-cat-drawer-closed.png` | Folk lucky cat with letter drawer — drawer-closed layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-lucky-cat-drawer.png` | Folk lucky cat with letter drawer — drawer layer | 1024×1024 | pivot 532,812, processed; see manifest |
| `vessels/vessel-lucky-cat-paw.png` | Folk lucky cat with letter drawer — paw layer | 1024×1024 | pivot 652,420, processed; see manifest |
| `vessels/vessel-lucky-cat.png` | Folk lucky cat with letter drawer — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-lucky-stars-glint.png` | Lucky stars jar glass glint | 1024×1024 | processed; see manifest |
| `vessels/vessel-lucky-stars-jar.png` | lucky-stars — jar layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-lucky-stars-lid.png` | lucky-stars — lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-lucky-stars.png` | Assembled lucky-stars vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-maison-box.png` | Maison Aurèle Ring Box — box layer | 1024×1024 |  |
| `vessels/vessel-maison-lid.png` | Maison Aurèle Ring Box — lid layer | 1024×1024 | pivot 605,300 |
| `vessels/vessel-maison-ring.png` | Maison Aurèle Ring Box — ring layer | 1024×1024 |  |
| `vessels/vessel-maison.png` | Assembled Maison Aurèle ring box vessel | 1024×1024 |  |
| `vessels/vessel-memorial-candle-glow.png` | memorial-candle glow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-memorial-candle-jar.png` | memorial-candle jar layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-memorial-candle-lid.png` | memorial-candle lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-memorial-candle.png` | memorial-candle assembled vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-mixtape-case.png` | Cassette In A Clear Case — case layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-mixtape-cassette.png` | Cassette In A Clear Case — cassette layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-mixtape-glint.png` | Cassette In A Clear Case — glint layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-mixtape-reel-left.png` | Cassette In A Clear Case — reel-left layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-mixtape-reel-right.png` | Cassette In A Clear Case — reel-right layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-mixtape.png` | Assembled cassette in a clear case vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-mooncake-tin-lid.png` | Cloud-pattern mooncake tin — lid layer | 1024×1024 | pivot 512,326, processed; see manifest |
| `vessels/vessel-mooncake-tin-tin.png` | Cloud-pattern mooncake tin — tin layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-mooncake-tin.png` | Cloud-pattern mooncake tin — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-musicbox-box.png` | Warm Wood Music Box — box layer | 1024×1024 |  |
| `vessels/vessel-musicbox-lid.png` | Warm Wood Music Box — lid layer | 1024×1024 | pivot 541,292 |
| `vessels/vessel-musicbox.png` | Assembled warm wood music box vessel | 1024×1024 |  |
| `vessels/vessel-pager-body.png` | pager — body layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pager-cover.png` | pager — cover layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pager-screen.png` | pager — screen layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pager.png` | Assembled pager vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-palace-pavilion-base.png` | Korean Palace-Pavilion Box — base layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-palace-pavilion-roof.png` | Korean Palace-Pavilion Box — roof layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-palace-pavilion.png` | Assembled Korean palace-pavilion box vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-paper-cranes-glint.png` | paper-cranes — glint layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-paper-cranes-jar.png` | paper-cranes — jar layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-paper-cranes-lid.png` | paper-cranes — lid layer | 1024×1024 | pivot 514,329, processed; see manifest |
| `vessels/vessel-paper-cranes.png` | Assembled paper-cranes vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-paper-plane-fold.png` | paper-plane — fold layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-paper-plane-plane.png` | paper-plane — plane layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-paper-plane.png` | Assembled paper-plane vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-phone-booth-booth.png` | Original Red Phone Booth — booth layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-phone-booth-door.png` | Original Red Phone Booth — door layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-phone-booth-light.png` | Original Red Phone Booth — light layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-phone-booth.png` | Assembled original red phone booth vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-photo-strip-sleeve.png` | photo-strip — sleeve layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-photo-strip-strip.png` | photo-strip — strip layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-photo-strip.png` | Assembled photo-strip vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-pocket-watch-cover.png` | pocket-watch cover layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pocket-watch-watch.png` | pocket-watch watch layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pocket-watch.png` | pocket-watch assembled vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-postbox-box.png` | postbox — box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-postbox-door.png` | postbox — door layer | 1024×1024 | pivot 635,602, processed; see manifest |
| `vessels/vessel-postbox.png` | Assembled postbox vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-potion-bubbles.png` | potion bubbles layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-potion-cork.png` | potion cork layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-potion-flask.png` | potion flask layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-potion.png` | potion assembled vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-pumpkin-glow.png` | Friendly pumpkin lantern — glow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pumpkin-interior.png` | Friendly pumpkin lantern — interior layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pumpkin-lid.png` | Friendly pumpkin lantern — lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pumpkin-pumpkin.png` | Friendly pumpkin lantern — pumpkin layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-pumpkin.png` | Friendly pumpkin lantern — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-ramen-bowl.png` | Covered Ramen Bowl — bowl layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-ramen-lid.png` | Covered Ramen Bowl — lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-ramen-steam.png` | Covered Ramen Bowl — steam layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-ramen.png` | Assembled covered ramen bowl vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-red-packet-flap.png` | Gold-Foil Red Packet — flap layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-red-packet-packet.png` | Gold-Foil Red Packet — packet layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-red-packet-seal.png` | Gold-Foil Red Packet — seal layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-red-packet.png` | Assembled gold-foil red packet vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-rice-dumpling-dumpling.png` | Bamboo-leaf rice dumpling — dumpling layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-rice-dumpling-leaf.png` | Bamboo-leaf rice dumpling — leaf layer | 1024×1024 | pivot 523,234, processed; see manifest |
| `vessels/vessel-rice-dumpling-string.png` | Bamboo-leaf rice dumpling — string layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-rice-dumpling.png` | Bamboo-leaf rice dumpling — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-river-lantern-glow.png` | Floating lotus memorial lantern — glow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-river-lantern-interior.png` | Floating lotus memorial lantern — interior layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-river-lantern-lantern.png` | Floating lotus memorial lantern — lantern layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-river-lantern-top.png` | Floating lotus memorial lantern — top layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-river-lantern-water.png` | Floating lotus memorial lantern — water layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-river-lantern.png` | Floating lotus memorial lantern — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-rocket-tin-cone.png` | rocket-tin cone layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-rocket-tin-flame.png` | rocket-tin flame layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-rocket-tin-rocket.png` | rocket-tin rocket layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-rocket-tin.png` | rocket-tin assembled vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-rotary-phone-handset.png` | rotary-phone — handset layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-rotary-phone-phone.png` | rotary-phone — phone layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-rotary-phone.png` | Assembled rotary-phone vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-senado-fountain-box.png` | Wave-Tile Fountain Box — box layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-senado-fountain-lid.png` | Wave-Tile Fountain Box — lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-senado-fountain.png` | Assembled wave-tile fountain box vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-snow-globe-base.png` | Winter Scene Snow Globe — base layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-snow-globe-glint.png` | Winter Scene Snow Globe — glint layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-snow-globe-globe.png` | Winter Scene Snow Globe — globe layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-snow-globe-scene.png` | Winter Scene Snow Globe — scene layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-snow-globe-snow.png` | Winter Scene Snow Globe — snow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-snow-globe.png` | Assembled winter scene snow globe vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-spellbook-book.png` | Spellbook — book layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-spellbook-clasp.png` | Spellbook — clasp layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-spellbook-cover.png` | Spellbook — cover layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-spellbook-glow.png` | Spellbook — glow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-spellbook.png` | Assembled closed spellbook vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-stocking-hook.png` | Knitted Christmas stocking — hook layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-stocking-letter.png` | Knitted Christmas stocking — letter layer | 1024×1024 | pivot 413,249, processed; see manifest |
| `vessels/vessel-stocking-stocking.png` | Knitted Christmas stocking — stocking layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-stocking.png` | Knitted Christmas stocking — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-suitcase-case.png` | suitcase — case layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-suitcase-lid.png` | suitcase — lid layer | 1024×1024 | pivot 507,397, processed; see manifest |
| `vessels/vessel-suitcase.png` | Assembled suitcase vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-tin-box.png` | Tin Box — box layer | 1024×1024 |  |
| `vessels/vessel-tin-lid.png` | Tin Box — lid layer | 1024×1024 | pivot 505,310 |
| `vessels/vessel-tin.png` | Assembled tin box vessel | 1024×1024 |  |
| `vessels/vessel-torii-scroll-gate.png` | Torii Gate And Scroll — gate layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-torii-scroll-scroll.png` | Torii Gate And Scroll — scroll layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-torii-scroll.png` | Assembled torii gate and scroll vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-treasure-chest-chest.png` | treasure-chest — chest layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-treasure-chest-lid.png` | treasure-chest — lid layer | 1024×1024 | pivot 502,444, processed; see manifest |
| `vessels/vessel-treasure-chest.png` | Assembled treasure-chest vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-twin-towers-glow.png` | Paired Silver-And-Brass Tower Tins — glow layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-twin-towers-tops.png` | Paired Silver-And-Brass Tower Tins — tops layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-twin-towers-towers.png` | Paired Silver-And-Brass Tower Tins — towers layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-twin-towers.png` | Assembled paired silver-and-brass tower tins vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-umbrella-note.png` | umbrella — note layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-umbrella-strap.png` | umbrella — strap layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-umbrella-umbrella.png` | umbrella — umbrella layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-umbrella.png` | Assembled umbrella vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-vhs-sleeve.png` | vhs — sleeve layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-vhs-tape.png` | vhs — tape layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-vhs.png` | Assembled vhs vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-vinyl-record.png` | vinyl — record layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-vinyl-sleeve.png` | vinyl — sleeve layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-vinyl.png` | Assembled vinyl vessel | 1024×1024 | processed; see manifest |
| `vessels/vessel-wish-tag-bamboo.png` | Blank bamboo wish tag — bamboo layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-wish-tag-knot.png` | Blank bamboo wish tag — knot layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-wish-tag-tag.png` | Blank bamboo wish tag — tag layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-wish-tag.png` | Blank bamboo wish tag — assembled closed | 1024×1024 | processed; see manifest |
| `vessels/vessel-wishing-lamp-lamp.png` | wishing-lamp lamp layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-wishing-lamp-lid.png` | wishing-lamp lid layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-wishing-lamp-smoke.png` | wishing-lamp smoke layer | 1024×1024 | processed; see manifest |
| `vessels/vessel-wishing-lamp.png` | wishing-lamp assembled vessel | 1024×1024 | processed; see manifest |
| `characters/keeper.png` | Letter Keeper map figure; faithful A1 identity | 1024×1024 | test batch; see manifest |
| `characters/figure-01.png` | Player 01 map figure matched to their portrait | 1024×1024 | test batch; see manifest |
| `characters/fight-01.png` | Player 01 from behind, assembled in the gathering pose | 1024×1024 | test batch; see manifest |
| `characters/fight-01-body.png` | Head, torso, left arm, closed shoulder and full hip seat | 1024×1024 | test batch; see manifest |
| `characters/fight-01-arm-down.png` | Relaxed hanging right arm | 1024×1024 | shared shoulder pivot |
| `characters/fight-01-arm-up.png` | Overhead right arm with cupped hand | 1024×1024 | shoulder pivot and ball point in manifest |
| `characters/fight-01-throw-1-upper.png` | Cock, upper body | 1024×1024 | waist anchor and right-hand ball point in manifest |
| `characters/fight-01-throw-1-lower.png` | Cock, legs | 1024×1024 | shared waist and feet anchors |
| `characters/fight-01-throw-2-upper.png` | Release, upper body | 1024×1024 | waist anchor and right-hand ball point in manifest |
| `characters/fight-01-throw-2-lower.png` | Release, legs | 1024×1024 | shared waist and feet anchors |
| `characters/fight-01-throw-3-upper.png` | Follow-through, upper body | 1024×1024 | waist anchor and right-hand ball point in manifest |
| `characters/fight-01-throw-3-lower.png` | Follow-through, legs | 1024×1024 | shared waist and feet anchors |
| `characters/fight-01-throw-4-upper.png` | Recover, upper body | 1024×1024 | waist anchor and right-hand ball point in manifest |
| `characters/fight-01-throw-4-lower.png` | Recover, legs | 1024×1024 | shared waist and feet anchors |
| `characters/fight-01-leg-left.png` | Left hip, trouser leg and shoe | 1024×1024 | test batch; see manifest |
| `characters/fight-01-leg-right.png` | Right hip, trouser leg and shoe | 1024×1024 | test batch; see manifest |
| `characters/fight-01-legs-jump.png` | Both legs bent with heels lifted | 1024×1024 | replaces both standing legs for the jump |
| `characters/fight-02.png` | Player 02 Assembled gathering pose | 1024×1024 | see manifest |
| `characters/fight-02-body.png` | Player 02 Body, left arm and solid joints | 1024×1024 | see manifest |
| `characters/fight-02-arm-down.png` | Player 02 Relaxed right arm | 1024×1024 | see manifest |
| `characters/fight-02-arm-up.png` | Player 02 Overhead right arm and ball point | 1024×1024 | see manifest |
| `characters/fight-02-leg-left.png` | Player 02 Standing left leg | 1024×1024 | see manifest |
| `characters/fight-02-leg-right.png` | Player 02 Standing right leg | 1024×1024 | see manifest |
| `characters/fight-02-legs-jump.png` | Player 02 Bent jump legs | 1024×1024 | see manifest |
| `characters/fight-03.png` | Player 03 Assembled gathering pose | 1024×1024 | see manifest |
| `characters/fight-03-body.png` | Player 03 Body, left arm and solid joints | 1024×1024 | see manifest |
| `characters/fight-03-arm-down.png` | Player 03 Relaxed right arm | 1024×1024 | see manifest |
| `characters/fight-03-arm-up.png` | Player 03 Overhead right arm and ball point | 1024×1024 | see manifest |
| `characters/fight-03-leg-left.png` | Player 03 Standing left leg | 1024×1024 | see manifest |
| `characters/fight-03-leg-right.png` | Player 03 Standing right leg | 1024×1024 | see manifest |
| `characters/fight-03-legs-jump.png` | Player 03 Bent jump legs | 1024×1024 | see manifest |
| `characters/fight-04.png` | Player 04 Assembled gathering pose | 1024×1024 | see manifest |
| `characters/fight-04-body.png` | Player 04 Body, left arm and solid joints | 1024×1024 | see manifest |
| `characters/fight-04-arm-down.png` | Player 04 Relaxed right arm | 1024×1024 | see manifest |
| `characters/fight-04-arm-up.png` | Player 04 Overhead right arm and ball point | 1024×1024 | see manifest |
| `characters/fight-04-leg-left.png` | Player 04 Standing left leg | 1024×1024 | see manifest |
| `characters/fight-04-leg-right.png` | Player 04 Standing right leg | 1024×1024 | see manifest |
| `characters/fight-04-legs-jump.png` | Player 04 Bent jump legs | 1024×1024 | see manifest |
| `characters/fight-05.png` | Player 05 Assembled gathering pose | 1024×1024 | see manifest |
| `characters/fight-05-body.png` | Player 05 Body, left arm and solid joints | 1024×1024 | see manifest |
| `characters/fight-05-arm-down.png` | Player 05 Relaxed right arm | 1024×1024 | see manifest |
| `characters/fight-05-arm-up.png` | Player 05 Overhead right arm and ball point | 1024×1024 | see manifest |
| `characters/fight-05-leg-left.png` | Player 05 Standing left leg | 1024×1024 | see manifest |
| `characters/fight-05-leg-right.png` | Player 05 Standing right leg | 1024×1024 | see manifest |
| `characters/fight-05-legs-jump.png` | Player 05 Bent jump legs | 1024×1024 | see manifest |
| `characters/fight-06.png` | Player 06 Assembled gathering pose | 1024×1024 | see manifest |
| `characters/fight-06-body.png` | Player 06 Body, left arm and solid joints | 1024×1024 | see manifest |
| `characters/fight-06-arm-down.png` | Player 06 Relaxed right arm | 1024×1024 | see manifest |
| `characters/fight-06-arm-up.png` | Player 06 Overhead right arm and ball point | 1024×1024 | see manifest |
| `characters/fight-06-leg-left.png` | Player 06 Standing left leg | 1024×1024 | see manifest |
| `characters/fight-06-leg-right.png` | Player 06 Standing right leg | 1024×1024 | see manifest |
| `characters/fight-06-legs-jump.png` | Player 06 Bent jump legs | 1024×1024 | see manifest |
| `characters/fight-07.png` | Player 07 Assembled gathering pose | 1024×1024 | see manifest |
| `characters/fight-07-body.png` | Player 07 Body, left arm and solid joints | 1024×1024 | see manifest |
| `characters/fight-07-arm-down.png` | Player 07 Relaxed right arm | 1024×1024 | see manifest |
| `characters/fight-07-arm-up.png` | Player 07 Overhead right arm and ball point | 1024×1024 | see manifest |
| `characters/fight-07-leg-left.png` | Player 07 Standing left leg | 1024×1024 | see manifest |
| `characters/fight-07-leg-right.png` | Player 07 Standing right leg | 1024×1024 | see manifest |
| `characters/fight-07-legs-jump.png` | Player 07 Bent jump legs | 1024×1024 | see manifest |
| `characters/fight-08.png` | Player 08 Assembled gathering pose | 1024×1024 | see manifest |
| `characters/fight-08-body.png` | Player 08 Body, left arm and solid joints | 1024×1024 | see manifest |
| `characters/fight-08-arm-down.png` | Player 08 Relaxed right arm | 1024×1024 | see manifest |
| `characters/fight-08-arm-up.png` | Player 08 Overhead right arm and ball point | 1024×1024 | see manifest |
| `characters/fight-08-leg-left.png` | Player 08 Standing left leg | 1024×1024 | see manifest |
| `characters/fight-08-leg-right.png` | Player 08 Standing right leg | 1024×1024 | see manifest |
| `characters/fight-08-legs-jump.png` | Player 08 Bent jump legs | 1024×1024 | see manifest |
| `characters/figure-04.png` | Player 04 map figure matched to their portrait | 1024×1024 | test batch; see manifest |
| `characters/figure-06.png` | Player 06 map figure matched to their portrait | 1024×1024 | test batch; see manifest |
| `portraits/portrait-keeper.png` | Letter Keeper round dialog portrait with cap and pale brass-cream disc | 1024×1024 | test batch; see manifest |
| `game/waypost-gem-blue.png` | Common blue Waypost gem (pre-spin colour) | 1024×1024 | test batch; see manifest |
| `game/landmark-gem-blue.png` | Landmark blue Waypost gem (pre-spin colour) | 1024×1024 | test batch; see manifest |
| `characters/figure-02.png` | Player map figure 02; identity matched to portrait-02 | 1024×1024 | awaiting whole-PR approval; see manifest |
| `characters/figure-03.png` | Player map figure 03; identity matched to portrait-03 | 1024×1024 | awaiting whole-PR approval; see manifest |
| `characters/figure-05.png` | Player map figure 05; identity matched to portrait-05 | 1024×1024 | awaiting whole-PR approval; see manifest |
| `characters/figure-07.png` | Player map figure 07; identity matched to portrait-07 | 1024×1024 | awaiting whole-PR approval; see manifest |
| `characters/figure-08.png` | Player map figure 08; identity matched to portrait-08 | 1024×1024 | awaiting whole-PR approval; see manifest |
| `stamps/stamp-hunt-xinyi-2026-11.png` | Xinyi City Hunt event stamp; double ring, stepped tower left, focal sealed letter right and dotted walking path | 1024×1024 | awaiting whole-PR approval; see manifest |
| `vessels/vessel-red-bird.png` | Red Bird Sundial Box — assembled | 1024×1024 | pending Roy; see manifest |
| `vessels/vessel-red-bird-box.png` | Red Bird Sundial Box — box | 1024×1024 | pending Roy; see manifest |
| `vessels/vessel-red-bird-lid.png` | Red Bird Sundial Box — lid | 1024×1024 | pending Roy; see manifest |
| `vessels/vessel-red-bird-shadow.png` | Red Bird Sundial Box — shadow | 1024×1024 | pending Roy; see manifest |
| `vessels/vessel-bolo-bun.png` | 菠蘿油 / Pineapple bun with butter — closed pastry | 1024×1024 | RV-HK uncommon. Inspected Peachyeung316’s [Pineapple bun from Heung Heung Bakery HK.jpg](https://commons.wikimedia.org/wiki/File:Pineapple_bun_from_Heung_Heung_Bakery_HK.jpg) for the crackled dome, cut and butter slab. [Motion](_checks/bolo-bun-motion.png) · [40/120 px](_checks/bolo-bun-silhouette.png) |
| `vessels/vessel-bolo-bun-bottom.png` | Pineapple bun with butter — lower bread, complete cut crumb and butter | 1024×1024 | Fills the revealed interior beneath the letter. |
| `vessels/vessel-bolo-bun-top.png` | Pineapple bun with butter — cracked upper half | 1024×1024 | Rotates back around the measured rear hinge. |
| `vessels/vessel-bolo-bun-letter.png` | Pineapple bun with butter — folded cream letter | 1024×1024 | Revealed beside the butter. |
| `vessels/vessel-bolo-bun-steam.png` | Pineapple bun with butter — idle steam wisps | 1024×1024 | Separate translucent particles drift upward over a 4.2-second loop. |
| `vessels/vessel-tram.png` | 叮叮電車 / Ding-ding tram — closed Hong Kong double-decker | 1024×1024 | RV-HK rare. Geometry reference: Roy’s chat photo attachment `tram hk.jpeg`, showing the narrow front and long side, warm timber sashes, destination box and advertising-panel placement, angled trolley pole and bottom fender tray. Roy’s palette exception applies to this vessel only: muted dark tram green covers the entire painted body and flat roof. Warm brown wood is used for the actual window frames. The cream panels and destination box are unmarked. [Motion](_checks/tram-motion.png) · [40/120 px](_checks/tram-silhouette.png) |
| `vessels/vessel-tram-body.png` | Ding-ding tram — dark open timber windows, fender tray and upper-deck letter compartment | 1024×1024 | One brass headlight and a dark lower band. The cream-lined compartment holds a folded letter. |
| `vessels/vessel-tram-roof.png` | Ding-ding tram — flat green roof, blank cream destination box and trolley pole | 1024×1024 | Lifts straight up and fades to reveal the letter. |
| `vessels/vessel-tram-bell.png` | Ding-ding tram — brass bell | 1024×1024 | Ticks 8° around its mount while the whole tram bobs 2.8% on a 4.2-second loop. |
| `vessels/vessel-north-gate.png` | Miniature North Gate / 北門城樓, closed | 1024×1024 | Roy approved test · idle roof peek added |
| `vessels/vessel-north-gate-base.png` | Miniature North Gate, stationary stone and wax-red gate | 1024×1024 | see manifest |
| `vessels/vessel-north-gate-interior.png` | Miniature North Gate, roof recess and lit parchment reveal | 1024×1024 | see manifest |
| `vessels/vessel-north-gate-roof.png` | Miniature North Gate, lift-off roof | 1024×1024 | see manifest |
| `vessels/vessel-durian.png` | Durian / 榴槤, closed | 1024×1024 | RV-L-art |
| `vessels/vessel-durian-left.png` | Durian, left husk with stem | 1024×1024 | see manifest |
| `vessels/vessel-durian-right.png` | Durian, right husk | 1024×1024 | see manifest |
| `vessels/vessel-durian-left-pith.png` | Durian, left cut pith lining | 1024×1024 | see manifest |
| `vessels/vessel-durian-right-pith.png` | Durian, right cut pith lining | 1024×1024 | see manifest |
| `vessels/vessel-durian-pods.png` | Durian, pods, complete pith bed and rolled letter | 1024×1024 | see manifest |
| `vessels/vessel-lighthouse.png` | Guia Lighthouse / 東望洋燈塔, closed | 1024×1024 | RV-L-art |
| `vessels/vessel-lighthouse-tower.png` | Guia Lighthouse, white tower and balconies | 1024×1024 | see manifest |
| `vessels/vessel-lighthouse-letter.png` | Guia Lighthouse, lantern room recess and letter | 1024×1024 | see manifest |
| `vessels/vessel-lighthouse-cap.png` | Guia Lighthouse, lift-off wax-red cap | 1024×1024 | see manifest |
| `vessels/vessel-lighthouse-beam.png` | Guia Lighthouse, amber lantern beam | 1024×1024 | see manifest |
| `stamps/stamp-beimen.png` | Beimen Passport stamp, Taipei North Gate | 1024×1024 | ink blue |
| `stamps/stamp-esplanade.png` | Esplanade Passport stamp, twin louvered domes | 1024×1024 | ink blue |
| `stamps/stamp-guia.png` | Guia Passport stamp, lighthouse tower | 1024×1024 | ink blue |
| `stamps/stamp-hkust.png` | HKUST curved academic building / Piazza Passport stamp | 1024×1024 | ink blue; pending Roy |
| `stamps/stamp-hunt-hkust-2026-11.png` | HKUST City Hunt stamp; double ring, curved academic building | 1024×1024 | ink blue; pending Roy |
| `vessels/vessel-pineapple-cake.png` | Pineapple cake pastry — closed assembly | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-pineapple-cake-left.png` | Pineapple cake — left half crust | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-pineapple-cake-right.png` | Pineapple cake — right half crust | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-pineapple-cake-left-filling.png` | Pineapple cake — full left cut face with pineapple filling | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-pineapple-cake-right-filling.png` | Pineapple cake — full right cut face with pineapple filling | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-pineapple-cake-letter.png` | Pineapple cake — rolled cream letter | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-teapot.png` | Oolong teapot — closed assembly | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-teapot-pot.png` | Oolong teapot — clay pot and small cup with complete interior and rolled letter | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-teapot-lid.png` | Oolong teapot — lift-off clay lid with brass knob | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-teapot-steam.png` | Oolong teapot — soft steam curls | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-tanghulu-body.png` | Tanghulu — three lower candied hawthorns and skewer | 1024×1024 | [First-vessel review](_checks/tanghulu-motion.png) |
| `vessels/vessel-tanghulu-cap.png` | Tanghulu — top candied hawthorn | 1024×1024 | Lifts to reveal the rolled letter |
| `vessels/vessel-tanghulu-letter.png` | Tanghulu — rolled letter | 1024×1024 | Revealed on opening |
| `vessels/vessel-tanghulu.png` | Assembled Tanghulu (糖葫蘆) | 1024×1024 | Common, Beijing. [Beijing municipal photo reference](https://english.beijing.gov.cn/foreignersinbeijing/beijingthroughforeignerslens/202201/t20220106_2584584.html) |
| `vessels/vessel-opera-mask.png` | Assembled Peking Opera mask (京劇面具) | 1024×1024 | Uncommon, Beijing. [Motion review](_checks/opera-mask-motion.png) · [UNESCO Peking Opera reference](https://ich.unesco.org/en/RL/peking-opera-00418) |
| `vessels/vessel-opera-mask-shell.png` | Peking Opera mask — painted shell | 1024×1024 | Lifts to reveal the letter |
| `vessels/vessel-opera-mask-letter.png` | Peking Opera mask — rolled letter | 1024×1024 | Revealed on opening |
| `vessels/vessel-cloisonne-vase.png` | Assembled Jingtailan vase (景泰藍花瓶) | 1024×1024 | Rare, Beijing. [Motion review](_checks/cloisonne-vase-motion.png) · [Beijing cloisonné reference](https://english.beijing.gov.cn/livinginbeijing/shopping/202006/t20200616_1925721.html) |
| `vessels/vessel-cloisonne-vase-body.png` | Jingtailan vase — blue enamel body | 1024×1024 | Includes the brass foot and lotus scrolls |
| `vessels/vessel-cloisonne-vase-mouth.png` | Jingtailan vase — mouth and painted interior | 1024×1024 | Revealed under the lid |
| `vessels/vessel-cloisonne-vase-lid.png` | Jingtailan vase — fitted lid | 1024×1024 | Lifts to reveal the mouth and letter |
| `vessels/vessel-cloisonne-vase-letter.png` | Jingtailan vase — rolled letter | 1024×1024 | Lifts from the mouth. [Beijing vessel contact sheet](_checks/beijing-vessels-contact.png) |
| `vessels/vessel-sky-lantern.png` | Pingxi sky lantern — closed assembly with wax-red and cream panels | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-sky-lantern-ring.png` | Pingxi sky lantern — bamboo ring, fuel cake, flame and upright rolled letter | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-sky-lantern-paper.png` | Pingxi sky lantern — wax-red and cream lift-off paper shell | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-sky-lantern-glow.png` | Pingxi sky lantern — soft internal glow | 1024×1024 | RV-TW; see manifest |
| `vessels/vessel-rwb-bag.png` | Red-white-blue bag — assembled | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-rwb-bag-bag.png` | Red-white-blue bag — bag | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-rwb-bag-letter.png` | Red-white-blue bag — letter | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-rwb-bag-front.png` | Red-white-blue bag — front | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-rwb-bag-zip.png` | Red-white-blue bag — zip | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-tiffin.png` | Tingkat tiffin carrier — assembled | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-tiffin-stack.png` | Tingkat tiffin carrier — stack | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-tiffin-top.png` | Tingkat tiffin carrier — top | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-tiffin-steam.png` | Tingkat tiffin carrier — steam | 1024×1024 | RV-R1; see manifest |
| `vessels/vessel-egg-tart.png` | 葡撻 / Egg tart in its fluted foil cup | 1024×1024 | RV-MO test approved by Roy at `ea7b7e5` |
| `vessels/vessel-egg-tart-cup.png` | Fluted foil cup with complete interior and folded letter | 1024×1024 | Static |
| `vessels/vessel-egg-tart-tart.png` | Complete puff-pastry shell and caramel-spotted custard | 1024×1024 | B lift-off |
| `vessels/vessel-egg-tart-steam.png` | Soft blue steam wisps | 1024×1024 | Upward drift and fade |
| `vessels/vessel-rooster.png` | 葡國公雞 / Portuguese rooster | 1024×1024 | Roy approved at `dc5c66c` |
| `vessels/vessel-rooster-body.png` | Ceramic body with complete letter recess | 1024×1024 | Static |
| `vessels/vessel-rooster-back.png` | Painted tail and back cap | 1024×1024 | C cap lift |
| `vessels/vessel-pedicab.png` | 澳門三輪車 / Macau pedicab | 1024×1024 | Whole-PR review |
| `vessels/vessel-pedicab-cab.png` | Cab frame, fork and complete bench with folded letter | 1024×1024 | Static |
| `vessels/vessel-pedicab-canopy.png` | Wax-red canvas roof and brass piping | 1024×1024 | A hinge |
| `vessels/vessel-pedicab-wheel.png` | Front tire and spokes | 1024×1024 | Wheel tick |
| `vessels/vessel-pedicab-hinge-pin.png` | Upper brass button travelling with the roof bow | 1024×1024 | Hinge |
| `vessels/vessel-pedicab-rear-bow.png` | Rear canopy bow and lower seat-frame pivot | 1024×1024 | Hinge |
| `vessels/vessel-pedicab-folded-hood.png` | Gathered wax-red cloth and nested brass-piped pleats | 1024×1024 | Folds down behind the bench |
| `vessels/vessel-kamcheng.png` | Peranakan kamcheng — closed pink porcelain jar with phoenix and peonies | 1024×1024 | RV-SG test · see manifest |
| `vessels/vessel-kamcheng-jar.png` | Peranakan kamcheng — jar with complete glazed porcelain interior and rolled letter | 1024×1024 | RV-SG test · see manifest |
| `vessels/vessel-kamcheng-lid.png` | Peranakan kamcheng — lift-off porcelain lid with brass peach knob | 1024×1024 | RV-SG test · see manifest |
| `vessels/vessel-orchid.png` | Orchid bloom — arching Miss Joaquim orchid with two open blooms and one large closed bud | 1024×1024 | RV-SG · see manifest |
| `vessels/vessel-orchid-pot.png` | Orchid bloom — glazed pot with completed inner rim, held steady during sway | 1024×1024 | RV-SG · see manifest |
| `vessels/vessel-orchid-stem.png` | Orchid bloom — arched teal stem, two smaller Miss Joaquim blooms, and narrow leaves | 1024×1024 | RV-SG · see manifest |
| `vessels/vessel-orchid-left.png` | Orchid bloom — left side petals and sepal, unfolded face | 1024×1024 | RV-SG · see manifest |
| `vessels/vessel-orchid-right.png` | Orchid bloom — right side petals and sepal, unfolded face | 1024×1024 | RV-SG · see manifest |
| `vessels/vessel-orchid-throat.png` | Orchid bloom — pale upper sepal, round violet-rose lip and complete cream scroll | 1024×1024 | RV-SG · see manifest |
| `vessels/vessel-orchid-bud-left.png` | Orchid bloom — left curled outside bud petals, isolated along the original ink seam | 1024×1024 | RV-SG · see manifest |
| `vessels/vessel-orchid-bud-right.png` | Orchid bloom — right curled outside bud petals, isolated along the original ink seam | 1024×1024 | RV-SG · see manifest |

## Review

### Loading screen

These opaque scenes show the three explorers against a playful skyline of five real landmarks. The device draws the live bar itself. The web uses the portrait or landscape artwork according to orientation.

The landmark shapes were compared with these real exterior photographs.

- [Taipei 101](https://commons.wikimedia.org/wiki/File:Taipei_101,_Taipei,_8_augusti_2023.jpg)
- [Tsim Sha Tsui Clock Tower](https://commons.wikimedia.org/wiki/File:Clock_Tower_in_Tsim_Sha_Tsui.jpg)
- [Ruins of St. Paul’s](https://commons.wikimedia.org/wiki/File:StPauls_whole.JPG)
- [Supertree Grove](https://commons.wikimedia.org/wiki/File:Supertrees_of_Gardens_by_the_Bay_-_September_2024.jpg)
- [Tokyo Tower](https://commons.wikimedia.org/wiki/File:Tokyo_Tower_during_daytime.jpg)

Browser captures at 375×812, 375×667, 812×375 and 1280×800. [Traditional Chinese](_checks/loading-screen-zh.webp) · [English](_checks/loading-screen-en.webp).


[Twin-towers redraw](_checks/twin-towers-redraw-review.png) · [Twin-towers motion](_checks/twin-towers-motion.png) · [B2 contact sheet](_checks/b2-contact-sheet.png) · [Clock-tower motion](_checks/clock-tower-motion.png) · [Clock-tower 40/120 px](_checks/clock-tower-silhouette.png) · [Full contact sheet](_checks/contact-sheet.png) · [B5 contact sheet](_checks/b5-contact-sheet.png) · [Snow globe motion](_checks/snow-globe-motion.png) · [Snow globe 40/120 px](_checks/snow-globe-silhouette.png) · [Vessel 120 px checks](_checks/vessels-at-120px.png) · [Portrait 24/40 px strip](_checks/portraits-small.png) · [Map pin overlay](_checks/map-pins.png) · [Idle glint review](_checks/idle-glint-review.png) · [Cabinet tile review](_checks/cabinet-tiles-review.png)

[B3 motion index](_checks/b3-review.md)

[Sea portrait crop review](_checks/portrait-sea-review.png) · [Sea sealed scene comparison](_checks/scene-sea-sealed-review.png)

[City Hunt figures and anchor guides](_checks/city-hunt-figures.png) · [Compact figure review](_checks/city-hunt-figures-review.png) · [Keeper portrait at 24/40 px](_checks/portraits-small.png) · [Blue/purple gem review](_checks/city-hunt-gems.png)

[All nine head-and-shoulder facing crops](_checks/city-hunt-facing.png) · [Xinyi event stamp versus Taipei 101 place stamp](_checks/city-hunt-stamp.png)

- Xinyi hunt stamp silhouette reference: [TAIPEI 101 official sunrise photograph](https://www.taipei-101.com.tw/asset/img/cover-sunrise.jpg), linked from the [official gallery](https://www.taipei-101.com.tw/tw/explore/photogallery), inspected 2026-11-10. Observed stacked upward-flared tiers and slim spire; used only to inform a smaller loose tower behind the focal letter. The photograph is not reproduced in the artwork or repository.

[Red Bird vessel review](_checks/red-bird-review.png) · [40/120px](_checks/red-bird-sizes.png) · [stack](_checks/red-bird-stack.png) · [closed/half/open motion](_checks/red-bird-motion.png) · [shadow idle](_checks/red-bird-idle.png) · [audit](_checks/red-bird-audit.json)

### Miniature North Gate

[Motion overlay](_checks/north-gate-motion.png) · [Idle peek](_checks/north-gate-idle.png) · [40/120 px](_checks/north-gate-sizes.png) · [Exact rest stack](_checks/north-gate-stack.png) · [Audit](_checks/north-gate-assets.json)

The roof lifts above a shallow recess, revealing the rolled letter in the arch. The roof rises 2.5% of the canvas height and settles over 4.2 seconds. The brass ridge sparkles on the same loop. The gate is a simplified souvenir with an enlarged arch, enlarged roof tiles and brass accents. Its three small openings and single swept roof come from the north-side view inspected on 2026-11-15. [North Side of Taipei City North Gate 20221122.jpg, Yu tptw](https://commons.wikimedia.org/wiki/File:North_Side_of_Taipei_City_North_Gate_20221122.jpg)

### Durian and Esplanade

[Motion overlay](_checks/durian-motion.png) · [40/120 px](_checks/durian-sizes.png) · [Exact rest stack](_checks/durian-stack.png)

The whole fruit splits along its natural seam, showing pale pith, golden pods and a rolled letter. The idle loop pairs a 2.7% breathe with a glint on one of the spikes. The stamp shows the two theatre domes and their triangular sunshades, while the vessel uses the fruit behind the nickname. References inspected on 2026-11-15. [Esplanade Theatres on the Bay Singapore1.jpg, Philip Nalangan](https://commons.wikimedia.org/wiki/File:Esplanade_Theatres_on_the_Bay_Singapore1.jpg) · [Esplanade_Singapore.jpg, aerial view of both domes](https://mediaclubdatastorage.blob.core.windows.net/mediaclubwebcontent/uploads/story_attachment/attachment/1760/Esplanade_Singapore.jpg) · [Whole and sectioned durian, Wellcome Collection V0044772](https://commons.wikimedia.org/wiki/File:A_durian_(Durio_zibethinus);_an_entire_and_sectioned_fruit._Wellcome_V0044772.jpg)

### Guia Lighthouse

[Motion overlay](_checks/lighthouse-motion.png) · [Idle beam](_checks/lighthouse-idle.png) · [40/120 px](_checks/lighthouse-sizes.png) · [Exact rest stack](_checks/lighthouse-stack.png)

The wax-red cap lifts above the lantern room and reveals a rolled letter on the brass rim. A soft beam sweeps from the lens during idle. The miniature and the stamp use the tower's tapered white walls, stacked balconies and domed lantern cap. Reference inspected on 2026-11-15. [Guia Lighthouse, Macao World Heritage photograph 163113-19.jpg](https://www.wh.mo/upload/mhImage/photo/25/20231122/163113-19.jpg)

[Three Passport stamps at 40/120 px](_checks/regional-landmark-stamp-sizes.png) · [Batch asset audit](_checks/regional-landmark-assets.json)

### Red Bird reference

[HKUST Campus Management Office: Circle of Time / Red Bird Sundial](https://cmo.hkust.edu.hk/sundial-sculpture) · [official photograph, the filename Roy identified](https://cmo.hkust.edu.hk/files/sundial_M0089_01_m001R2.jpg). Credit: HKUST Campus Management Office / HKUST. Inspected 2026-11-10: the red swept steel planes stand in the circular pool and stepped podium of the Entrance Piazza. The [official Visit HKUST page](https://hkust.edu.hk/visit) confirms the same sculpture against the curved academic building. This is not the Guangzhou sundial or the university emblem. Only the small reference thumbnail is stored; the vessel is an original souvenir design, not a replica.

![HKUST official Red Bird Piazza reference](reference/red-bird/hkust-piazza-thumb.jpg)

### HKUST stamp references

- Ground level: [official Visit HKUST page](https://hkust.edu.hk/visit) and [Piazza photo used in PR #99](https://hkust.edu.hk/sites/default/files/styles/hkust_multi_card_block_short/public/2025-02/Circle%20of%20Time.png?itok=ecDGajgj). Credit: HKUST. Used to inspect the curved academic facade behind the sculpture.
- Aerial: [HKUST campus view looking from above](https://commons.wikimedia.org/wiki/File:HKUST_campus_view_looking_from_above.jpg), uploaded by Hkust pao, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Inspected 2026-11-10: the concave frontage and square end blocks wrap the Entrance Piazza at Clear Water Bay. The stamp is an original simplified architectural drawing; no photographic content is committed. The Red Bird and university emblem are omitted.

[HKUST stamp review at 40/64/120px](_checks/hkust-stamp-review.png) · [Checks](_checks/hkust-stamp-audit.json) · [Exact prompt](_checks/hkust-stamp-prompts.json)

[HKUST place/hunt beside Xinyi review](_checks/hkust-stamp-review.png) · [Triangle-only pixel proof](_checks/hkust-triangle-fix.json) · [Hunt prompt and references](_checks/hkust-hunt-stamp-prompts.json)

## Taipei place pictures

These first three place pictures use the park quest template's opaque 1024×1024 format. The 512×512 WebP exports sit under `public/art/places/`. The courtyard, painted plaza lanes and tabletop carry through to the bottom edge, with the subjects above the area the app uses for its caption.

| Place | PNG master | WebP export | Photo references inspected |
| --- | --- | --- | --- |
| Four Four South Village | [Master](places/place-four-four-south-village.png) | [WebP](../../public/art/places/place-four-four-south-village.webp) | [Taipei Travel's village feature](https://www.travel.taipei/en/pictorial/article/66434) and [Mimi Han's courtyard photo](https://img.mimihan.tw/uploads/20200224215617_96.jpg) show tiled single-storey houses, coloured doors and Taipei 101 immediately behind. |
| Rainbow Starting Line | [Master](places/place-rainbow-starting-line.png) | [WebP](../../public/art/places/place-rainbow-starting-line.webp) | [Taipei City Government's plaza photo by Gao Zanxian](https://www.travel.taipei/content/images/attractions/191906/640x480_attractions-image-y-1yhe8xz0e52lrkjvjqkw.jpg) shows continuous painted lanes, the recessed City Hall entrance and the skyline. |
| Bubble tea in Xinyi | [Master](places/place-bubble-tea-xinyi.png) | [WebP](../../public/art/places/place-bubble-tea-xinyi.webp) | The tea shop's [A9 interior photo](https://www.chunshuitang.com.tw/upload/location_b/P1013848__24A03PjA6I.webp) and [bubble tea photo](https://www.chunshuitang.com.tw/upload/drink_album_list_pic/enL_drink_album_24E17_OBSVXfjjcN.jpg) show warm wood screens and the footed glass. |

[First three at display size](_checks/taipei-place-pictures.png) shows a 375 px wide three-column grid with sample white labels, 46 px circles and centered 16:9 banners. [Size and opacity audit](_checks/taipei-place-pictures-assets.json).

## Private-hunt test art

| PNG master | Size | Review |
| --- | --- | --- |
| `quest-templates/quest-template-park.png` | 1024×1024 | Opaque park quest picture for a 46 px circle and centered 16:9 banner. Template key `park`. |
| `quest-templates/quest-template-garden.png` | 1024×1024 | Quest template key `garden`. |
| `quest-templates/quest-template-waterfront.png` | 1024×1024 | Quest template key `waterfront`. |
| `quest-templates/quest-template-square.png` | 1024×1024 | Quest template key `square`. |
| `quest-templates/quest-template-public-art.png` | 1024×1024 | Quest template key `publicArt`. |
| `quest-templates/quest-template-old-street.png` | 1024×1024 | Quest template key `oldStreet`. |
| `stamps/stamp-private-hunt.png` | 1024×1024 | Transparent double-ring location-pin stamp in one brass ink (`#C9A15A`). |
| `hunt-covers/hunt-cover-park.png` | 1280×720 | Opaque full-bleed cover for a fictional park. |

[Six-template review](_checks/private-hunt-quest-templates-review.png) shows each WebP at 46 px over land and water and in a centered 16:9 crop. The 3D pin and original review sheet are preserved in commit `f55af42`. The stamp and park cover remain under review. Roy approved the park template as-is. The remaining five templates await set review. The backend needs to add `oldStreet` to its template allowlist.

### Taiwan wave 1 and retained R1 vessels

| Vessel | Opening and idle | Closed width | Review |
|---|---|---:|---|
| Pineapple cake (鳳梨酥) | H: the two halves swivel apart, revealing pineapple filling and a rolled letter. The pastry bobs by 3% over 4 s; sparkle on the crust. | 724 px | [Motion](_checks/pineapple-cake-motion.png) · [40/120 px](_checks/pineapple-cake-silhouette.png) |
| Oolong teapot (台灣茶壺) | B: the brass-knob lid lifts to reveal a rolled letter inside. Soft steam drifts above the spout over 4.1 s. | 724 px | [Motion](_checks/teapot-motion.png) · [40/120 px](_checks/teapot-silhouette.png) |
| Pingxi sky lantern (平溪天燈) | B: the cream and wax-red paper shell rises to uncover an upright letter and the central flame on a fuel cake. The warm lower glow flickers as the vessel bobs over 4.4 s. | 638 px | [Motion](_checks/sky-lantern-motion.png) · [40/120 px](_checks/sky-lantern-silhouette.png) |
| Red-white-blue bag (紅白藍袋) | Zip fades, then the letter springs up behind the near lip. The bag sways 3.5° on a 4.1 s loop. | 720 px | [Motion](_checks/rwb-bag-motion.png) · [40/120 px](_checks/rwb-bag-silhouette.png) |
| Tingkat tiffin carrier (錫格飯盒) | The clipped top tier lifts by its brass handle to reveal an open enamel bowl. Steam drifts on a 4.2 s loop. | 721 px | [Motion](_checks/tiffin-motion.png) · [40/120 px](_checks/tiffin-silhouette.png) |

The pineapple cake rests on base y=904. Its five animation layers are two crust halves, two complete cut faces registered to the crust, and the letter. At rest the cut faces and letter are hidden and the crust halves exactly match the closed master. [Pineapple-cake alpha and size audit](_checks/pineapple-cake-assets.json) · [Exact stack](_checks/pineapple-cake-check.json).

Real references inspected on 2026-11-15

- Taiwan. The rounded square shortcrust, browned sides and fibrous filling in Ocdp’s CC0 photo informed the pastry. [Taiwanese_Pineapple_Cake_001.jpg](https://commons.wikimedia.org/wiki/File:Taiwanese_Pineapple_Cake_001.jpg) · [Exact photo](https://upload.wikimedia.org/wikipedia/commons/e/e2/Taiwanese_Pineapple_Cake_001.jpg)
- Oolong teapot. Neptunati’s public domain photo shows the small round clay pot, short spout and small cups of a gongfu tea service. [Gong fu cha.jpg](https://commons.wikimedia.org/wiki/File:Gong_fu_cha.jpg) · [Exact photo](https://upload.wikimedia.org/wikipedia/commons/8/89/Gong_fu_cha.jpg). The [National Museum of Natural Science](https://www.nmns.edu.tw/en/our-research/featured/Collection-E00283/) documents the use of small pots and cups for gongfu tea in Taiwan.
- Pingxi sky lantern. Mathgeek1978’s CC BY 4.0 photo from the 2024 Pingxi festival shows the inflated paper shoulders, warm light and open base. [SkyLanternFestivalPic.jpg](https://commons.wikimedia.org/wiki/File:SkyLanternFestivalPic.jpg) · [Exact photo](https://upload.wikimedia.org/wikipedia/commons/6/6a/SkyLanternFestivalPic.jpg).
- Hong Kong. The photograph by NG WA KidS~commonswiki shows the woven stripes and seams of generic market carry-alls. [HK Red-White-Blue bags.JPG](https://commons.wikimedia.org/wiki/File:HK_Red-White-Blue_bags.JPG) · [Exact photo](https://upload.wikimedia.org/wikipedia/commons/f/f5/HK_Red-White-Blue_bags.JPG)
- Singapore. De MiNi art’s workshop photo shows the stacked blue enamel tiers, painted floral panels and carrying frame of a Singapore Peranakan tingkat. The original illustration uses a simpler floral band and brass side clips. [Workshop listing](https://www.pelago.com/en/activity/pa8ir-mini-tingkat-painting-workshop-singapore/) · [0829-0713_mini-tingkat-painting-workshop-singapore-pelago0-xlarge.jpg](https://www.pelago.com/img/products/SG-Singapore/mini-tingkat-painting-workshop/0829-0713_mini-tingkat-painting-workshop-singapore-pelago0-xlarge.jpg)

[Updated regional spec at PR #132](https://github.com/royai202600-cyber/time-capsule/blob/03483e26b1b4221ad1b2f82a535f0a0663e23d27/docs/design/regional-vessels.md#1-new-regional-vessels-wave-1-12) · [Full contact sheet](_checks/contact-sheet.png) · [Retained bag and tingkat alpha and size audit](_checks/rv-r1-assets.json)

## Macau egg tart

Inspected the fluted foil cups, layered pastry and toasted custard in the [MICHELIN Guide photo, `d806e1fb0eb24176a7dbd990292ad5a7_Portuguese_Egg_Tart.JPG`](https://d3h1lg3ksw6i6b.cloudfront.net/media/image/2023/09/20/d806e1fb0eb24176a7dbd990292ad5a7_Portuguese_Egg_Tart.JPG) on 2026-11-15. The art shows a single generic Macau tart. The reference informed the tart and cup shapes and the caramel blisters.

The pastry uses the regional plan’s approved muted food colours. Paper and glass blue are used for the foil. As the tart lifts, the cup reveals a folded letter. Only the steam drifts during the 4.2 s idle loop. Measured anchors and the exact prompts are in the manifest.

[Motion overlay](_checks/egg-tart-motion.png) · [40/120 px sheet](_checks/egg-tart-silhouette.png) · [Exact rest stack](_checks/egg-tart-stack.png) · [Hash and geometry audit](_checks/egg-tart-audit.json)

## Macau rooster and pedicab

The Portuguese rooster has a wax-red comb and original heart and flower painting on navy ceramic. The back cap lifts to reveal a finished recess with a rolled letter. The whole figure rocks 4° over 4.2 seconds. The silhouette draws on the flared base, upright comb and rounded swept tail in the [Wikimedia Commons photo `PA2900302_galo_emiliarocha_medio.jpg`](https://commons.wikimedia.org/wiki/File:PA2900302_galo_emiliarocha_medio.jpg), inspected on 2026-11-15.

The Macau pedicab layout was checked again against two photographs on 2026-11-15. The Hotel Lisboa view shows the pedalling rider ahead of the passenger bench and one central front wheel. The stand view shows the empty forward-facing bench behind the rider’s saddle and the rear axle beneath the bench, with the far rear wheel partly obscured. The drawing has that same arrangement. [LN9267, `Macau_rickshaw_13-02-2019.jpg`](https://upload.wikimedia.org/wikipedia/commons/f/f1/Macau_rickshaw_13-02-2019.jpg) · [`3wheelscar.jpg`](https://upload.wikimedia.org/wikipedia/commons/3/32/3wheelscar.jpg)

The wax-red canopy and upper bow swing rearward. The pleats gather, then the stack rotates down around the lower seat-frame hinge and rests behind the blue bench. The folded letter is fully visible in the open pose. The closed PNG and WebP are byte-identical to `dc5c66c`. The front wheel still ticks as the cab bobs over 3.9 seconds.

[Rooster motion](_checks/rooster-motion.png) · [Rooster at 40/120 px](_checks/rooster-silhouette.png) · [Pedicab motion](_checks/pedicab-motion.png) · [Animated fold](_checks/pedicab-fold.gif) · [Pedicab at 40/120 px](_checks/pedicab-silhouette.png) · [Hash and geometry audit](_checks/rv-mo-wave-1-audit.json)

### Quest-type pictures and pin frames

| Master | Size | Description |
|---|---|---|
| `quest-types/quest-type-arrive.png` | 1024×1024 | Opaque arrive quest picture for a 46 px circular pin. |
| `quest-types/quest-type-question.png` | 1024×1024 | Opaque question quest picture for a 46 px circular pin. |
| `quest-types/quest-type-price.png` | 1024×1024 | Opaque price quest picture for a 46 px circular pin. |
| `quest-types/quest-type-catch.png` | 1024×1024 | Cracked message-in-a-bottle vessel with a visible rolled letter and an incoming red wax ball. |
| `quest-types/quest-type-dungeon.png` | 1024×1024 | Dark stone arch, faint plum glow and a cracked capsule. [46 px and 138 px pin review](_checks/quest-types-review.png). |
| `quest-types/quest-type-landmark.png` | 1024×1024 | Fictional toy tower with a wax seal. |

Roy approved question and price on 2026-11-18, then approved the revised arrive picture and the frame colors at `a42def4`. Quest-type pictures fill the circular pin window. Quest card banners show the place photo.

| Frame master | Size | Color |
|---|---|---|
| `quest-pins/quest-pin-blue.png` | 1024×1024 | Blue Waypost ramp |
| `quest-pins/quest-pin-brass.png` | 1024×1024 | Brass centered on `#C9A15A` |
| `quest-pins/quest-pin-plum.png` | 1024×1024 | Muted plum sampled from the spun Waypost gem |

All three frames come from one faceted source with one alpha mask. On the master canvas, the transparent circular window is centered at (506, 399) with radius 237 px. The tip anchor is (506, 955). The same values are in each manifest entry. The frames have a light rim. The app supplies the done tick and order number.

[Pin review at 46 px and 138 px](_checks/quest-types-review.png) · [Asset audit](_checks/quest-types-assets.json) · [Contact sheet](_checks/contact-sheet.png). Roy approved the full set in PR #153 at `e91fb44`, including the final cracked bottle catch picture.

## Sprite animations for map walks, the Letter Keeper, and fights

[Offline preview](_checks/sprites/preview.html) · [Walk contact sheet](_checks/sprites/walk-contact.png) · [Keeper contact sheet](_checks/sprites/keeper-contact.png) · [Run contact sheet](_checks/sprites/run-contact.png) · [Hit contact sheet](_checks/sprites/hit-contact.png) · [GIFs](_checks/sprites/gifs/)

| Masters and metadata | Review scale and timing |
|---|---|
| `sprites/walk/figure-NN-walk-{1..4}.png` and `figure-NN-walk.json` | Eight right-facing walks. Each uses right contact, right passing, left contact and left passing at 10 fps. The map preview shows them at 86 px and mirrors the return trip. |
| `sprites/keeper/keeper-{talk-1,talk-2,yay-1,yay-2,yay-3,oops-1,oops-2}.png` and `keeper.json` | Talk loops at 6 fps. Yay plays once at 5 fps. Oops plays once at 3 fps, holding the recovery. The preview shows 58×80 px and 3×. |
| `sprites/run/fight-NN-run-{1..6}.png` and `fight-NN-run.json` | Eight straight back-view runs. Each plays 4½ loops at 18 fps during a 1.5-second run. The 180 px preview returns to the standing reference. |
| `sprites/hit/fight-NN-hit-{1,2}.png` and `fight-NN-hit.json` | Eight back-view jolt and recover pairs, played at 8 fps. Compare each with its standing reference in the preview. |
| `sprites/_references/*-guide.png`, `sprites/_references/fight-NN-standing.png`, `sprites/walk/_raw/figure-01-walk-b-guide-{1..4}.png` | Scripted mannequin poses and the eight fight standing composites. The composites follow the existing rig's idle order, with the fixed left arm already included in the body layer. |
| `public/art/sprites/{walk,keeper,run,hit}/*.webp` | Individual 512 px exports and one horizontal strip of four 256×256 cells per map figure. |
| [Alpha and size](_checks/sprites/assets.json), [Geometry](_checks/sprites/geometry.json), [Palette](_checks/sprites/palette.json), [Identity and pose review](_checks/sprites/identity-review.md) | Frame dimensions, alpha corners, height and sole positions, before-and-after material samples and same-figure pose corrections. |

The sprites share a 1024×1024 canvas with body center x=512 and ground y=900. The Keeper's cheer apex has soles at y=880. Run flight frames have soles at y=875. The contact sheets show the approved standing reference first in each row. The [manifest](manifest.json) records the exact prompts and source images for every generated frame.

The [guide script](scripts/draw-sprite-pose-guides.py) prepares the references. The [finish script](scripts/finish-sprite-batch.py) aligns the full set without enlarging it and matches the four materials to the sampled standing colors. It keeps the original Figure 01 guided poses and the three Keeper trial keys. The Figure 01 strip experiment is archived in the trial commit `b01bd093`. The draft awaits Roy's final art approval.
## S1 stickers for existing vessels

[Issue #302](https://github.com/royai202600-cyber/time-capsule/issues/302). [Paired contact sheet](_checks/stickers-s1-contact.webp) · [Full-size and die-cut review](_checks/stickers-s1-review.webp).

| Sticker | Approved vessel | Photo reference |
|---|---|---|
| [Tanghulu](stickers/sticker-tanghulu.png) | [tanghulu](vessels/vessel-tanghulu.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Bingtanghulu.JPG) |
| [Peking Opera mask](stickers/sticker-opera-mask.png) | [opera-mask](vessels/vessel-opera-mask.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Pekingoper1.jpg) |
| [Jingtailan vase](stickers/sticker-cloisonne-vase.png) | [cloisonne-vase](vessels/vessel-cloisonne-vase.png) | [Reference photograph](https://images.metmuseum.org/CRDImages/as/web-additional/DP228953.jpg) |
| [Red lacquer gate](stickers/sticker-gate-lacquer.png) | [gate-lacquer](vessels/vessel-gate-lacquer.png) | [Reference photograph](https://r1.visitbeijing.com.cn/vbj-s/2017/0920/20170920043920593.jpg) |
| [Ramen bowl](stickers/sticker-ramen.png) | [ramen](vessels/vessel-ramen.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Tokyoramen.jpg) |
| [Maneki-neko figurine](stickers/sticker-lucky-cat.png) | [lucky-cat](vessels/vessel-lucky-cat.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Maneki_neko_close-up.jpg) |
| [Arcade cabinet](stickers/sticker-arcade.png) | [arcade](vessels/vessel-arcade.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Tokyo_arcade_game.jpg) |
| [Red paper lantern](stickers/sticker-gate-lantern.png) | [gate-lantern](vessels/vessel-gate-lantern.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Chochin_izakaya_kyoto.jpg) |
| [Photo strip sleeve](stickers/sticker-photo-strip.png) | [photo-strip](vessels/vessel-photo-strip.png) | [Reference photograph](https://www.ciee.org/sites/default/files/blog/2023-12/IMG_5637.jpg) |
| [Love padlock](stickers/sticker-love-padlock.png) | [love-padlock](vessels/vessel-love-padlock.png) | [Reference photograph](https://n-seoul-tower.com/images/n-seoul-tower-love-locks-1.webp) |
| [Palace pavilion keepsake](stickers/sticker-palace-pavilion.png) | [palace-pavilion](vessels/vessel-palace-pavilion.png) | [Reference photograph](https://mediahub.seoul.go.kr/uploads/mediahub/2022/04/sVfAHVEMtxcABEbcgUwNtBcdztRKFQJC.jpg) |
| [Teapot](stickers/sticker-teapot.png) | [teapot](vessels/vessel-teapot.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:A_tea_pot.jpg) |
| [Bento](stickers/sticker-bento.png) | [bento](vessels/vessel-bento.png) | [Reference photograph](https://imgcdn.cna.com.tw/www/WebPhotos/1024/20200822/1024x768_20200822000046.jpg) |
| [North Gate keepsake](stickers/sticker-north-gate.png) | [north-gate](vessels/vessel-north-gate.png) | [Reference photograph](https://cdn.walkerland.com.tw/images/upload/poi/p86651/m62014/65036b17e29fce553d0279c5d0a1b291f11381ed.jpg) |
| [Red-white-blue woven tote](stickers/sticker-rwb-bag.png) | [rwb-bag](vessels/vessel-rwb-bag.png) | [Reference photograph](https://orientaldaily.on.cc/cnt/lifestyle/20170809/photo/0809-00321-001b6.jpg) |
| [Dim sum steamer](stickers/sticker-dim-sum-steamer.png) | [dim-sum-steamer](vessels/vessel-dim-sum-steamer.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Dim_Sum_Steam_Baskets_by_tracyhunter_in_HK.jpg) |
| [Red pillar postbox](stickers/sticker-postbox.png) | [postbox](vessels/vessel-postbox.png) | [Reference photograph](https://cdn.hk01.com/di/media/images/dw/20211029/530778940915453952672503.jpeg/mMJALa7wvqfp_jmg9-PeuKILuCqSXeTGZaELB2WhCwc?v=w1920) |
| [Telephone kiosk](stickers/sticker-phone-booth.png) | [phone-booth](vessels/vessel-phone-booth.png) | [Reference photograph](https://images1.epochhk.com/pictures/326683/HK-telephone-booth-%E7%B4%80%E8%BC%89%E9%A6%99%E6%B8%AF-%E9%9B%BB%E8%A9%B1%E4%BA%AD-20230706-02%401200x1200.JPG) |
| [Clock Tower keepsake](stickers/sticker-clock-tower.png) | [clock-tower](vessels/vessel-clock-tower.png) | [Reference photograph](https://newsstatic.rthk.hk/images/mfile_1832413_1_20251119192432.jpg) |
| [Red Bird sundial keepsake](stickers/sticker-red-bird.png) | [red-bird](vessels/vessel-red-bird.png) | [Reference photograph](https://cmo.hkust.edu.hk/files/sundial_M0089_01_m001R2.jpg) |
| [Candy box](stickers/sticker-candy-box.png) | [candy-box](vessels/vessel-candy-box.png) | [Reference photograph](https://cdn.store-assets.com/s/1215180/i/56140932.jpg) |
| [Pocket watch](stickers/sticker-pocket-watch.png) | [pocket-watch](vessels/vessel-pocket-watch.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Watch,_pocket_(AM_1942.92-3).jpg) |
| [Senado fountain keepsake](stickers/sticker-senado-fountain.png) | [senado-fountain](vessels/vessel-senado-fountain.png) | [Reference photograph](https://imagel.sekainavi.com/images/templates/HONGKONG/1001428/a7ce8264bcdf262f_S.jpg) |
| [Tiffin carrier](stickers/sticker-tiffin.png) | [tiffin](vessels/vessel-tiffin.png) | [Reference photograph](https://media.karousell.com/media/photos/products/2024/8/11/vintage_tiffin_carriers_for_sa_1723348531_dba8fec6_progressive.jpg) |
| [Kamcheng jar](stickers/sticker-kamcheng.png) | [kamcheng](vessels/vessel-kamcheng.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Kamcheng_from_China_late_19th_century_IMG_9848_singapore_paranakan_museum.jpg) |
| [Lucky stars jar](stickers/sticker-lucky-stars.png) | [lucky-stars](vessels/vessel-lucky-stars.png) | [Reference photograph](https://i5.walmartimages.com/asr/2528008e-4e8f-4167-8061-22329ed46dd8.26c807d43916db72464d4e76c1b58465.jpeg) |
| [Golden-roof jewel box](stickers/sticker-golden-roof.png) | [golden-roof](vessels/vessel-golden-roof.png) | [Reference photograph](https://mpics.mgronline.com/pics/Images/565000004821802.JPEG) |
| [Twin tower tins](stickers/sticker-twin-towers.png) | [twin-towers](vessels/vessel-twin-towers.png) | [Reference photograph](https://pub-515ebd65c3f44d799d769a4c112ce095.r2.dev/pexels_pok_rie_33563_4847085_cd290e1d55.jpg) |
## N1 Thailand vessels

[Issue #303](https://github.com/royai202600-cyber/time-capsule/issues/303). This batch adds art for Bangkok and Chiang Mai. [Paired contact sheet](_checks/stickers-n1-contact.webp) · [40 and 120 px vessel comparisons](_checks/n1-silhouettes.webp).

| Vessel | City | Opening and idle | Reference photo |
|---|---|---|---|
| [Tuk-tuk / 嘟嘟車](vessels/vessel-tuk-tuk.png) | Bangkok | The navy canopy lifts to reveal the letter on the cream bench. The body bobs and gives a small tick in idle. [Motion](_checks/tuk-tuk-motion.png) · [Stack](_checks/tuk-tuk-stack.png) · [40 and 120 px](_checks/tuk-tuk-at-120px.png) | [Bangkok tuk-tuk photograph](https://nashaplaneta.net/asia/thai/bkk_img/bangkok-tuk-tuk1.jpg) |
| [Coconut ice cream / 椰子雪糕](vessels/vessel-coconut-ice-cream.png) | Bangkok | The seated husk cap lifts away, revealing the rolled letter on the scoops. The vessel bobs in idle. [Motion](_checks/coconut-ice-cream-motion.png) · [Stack](_checks/coconut-ice-cream-stack.png) · [40 and 120 px](_checks/coconut-ice-cream-at-120px.png) | [Reference photograph](https://1.bp.blogspot.com/-_2hlM5LGF9c/UiIeP1eML6I/AAAAAAAACqE/YPa6BVpJyEI/s640/DSC_0758.JPG) |
| [Mango sticky rice / 芒果糯米飯](vessels/vessel-mango-sticky-rice.png) | Bangkok | The three mango slices lift together. The letter appears beside the rice as the golden mango catches the idle sparkle. [Motion](_checks/mango-sticky-rice-motion.png) · [Stack](_checks/mango-sticky-rice-stack.png) · [40 and 120 px](_checks/mango-sticky-rice-at-120px.png) | [Reference photograph](https://viedasie.com/pic/news/images/Thailande/Bangkok/street-food-tour/1440-6-mango-sticky-rice.jpg) |
| [Thai milk tea / 泰式奶茶](vessels/vessel-thai-tea.png) | Bangkok | The letter pops over the ice. The shared sparkle catches the top ice as the glass rests. [Motion](_checks/thai-tea-motion.png) · [Stack](_checks/thai-tea-stack.png) · [40 and 120 px](_checks/thai-tea-at-120px.png) | [Reference photograph](https://chaayen.com/images/hero-tea.jpg) |
| [Benjarong jar / 五彩瓷罐](vessels/vessel-benjarong.png) | Bangkok | The pointed floral lid lifts off the jar. The letter rests within the completed glazed mouth and the gold knob catches the idle sparkle. [Motion](_checks/benjarong-motion.png) · [Stack](_checks/benjarong-stack.png) · [40 and 120 px](_checks/benjarong-at-120px.png) | [Reference photograph](https://a.1stdibscdn.com/an-asian-siam-pottery-gilt-and-enamelled-lidded-jar-circa-1920-for-sale/f_64342/f_380022321705594834957/f_38002232_1705594836356_bg_processed.jpg?auto=webp&disable=upscale&quality=60&width=960) |
| [Floating market boat / 水上市場船](vessels/vessel-floating-market-boat.png) | Bangkok | The letter pops out of the fruit. The boat bobs above a fixed water layer. [Motion](_checks/floating-market-boat-motion.png) · [Stack](_checks/floating-market-boat-stack.png) · [40 and 120 px](_checks/floating-market-boat-at-120px.png) | [Reference photograph](https://autourasia.com/uploads/Travel-Guide-Thailand/bangkok/review-bangkok-floating-market-tour-damnoen-saduak-floating-market-/700-floating-market-bangkok.jpg) |
| [Khao soi / 泰北咖喱麵](vessels/vessel-khao-soi.png) | Chiang Mai | The crispy noodle nest lifts off golden curry to reveal the letter. A separate steam layer drifts upward in idle. [Motion](_checks/khao-soi-motion.png) · [Stack](_checks/khao-soi-stack.png) · [40 and 120 px](_checks/khao-soi-at-120px.png) | [Reference photograph](https://image.jimcdn.com/app/cms/image/transf/none/path/saf8b9882a31d7ace/image/i327079aae44c53c6/version/1554700852/khao-soi-classico-piatto-di-chiang-mai-thailandia.jpg) |
| [Sticky rice basket / 糯米飯籃](vessels/vessel-sticky-rice-basket.png) | Chiang Mai | The tall woven cap lifts to uncover the rice and letter. The basket sways from its base in idle. [Motion](_checks/sticky-rice-basket-motion.png) · [Stack](_checks/sticky-rice-basket-stack.png) · [40 and 120 px](_checks/sticky-rice-basket-at-120px.png) | [Reference photograph](https://traditional-objects.sac.or.th/obj_files/05_002_04.jpg) |
| [Elephant / 大象](vessels/vessel-elephant.png) | Chiang Mai | The blanket and ceramic back panel lift together. The letter rests in the blue recess. The ceramic trunk sways slightly. [Motion](_checks/elephant-motion.png) · [Stack](_checks/elephant-stack.png) · [40 and 120 px](_checks/elephant-at-120px.png) | [Reference photograph](https://essentials.banyantree.com/cdn/shop/files/6copy_3984x5000px.jpg?v=1756881677&width=700) |
| [Painted paper parasol / 手繪紙傘](vessels/vessel-bo-sang-umbrella.png) | Chiang Mai | The scroll slides out to the left from under the open paper canopy. The canopy spins around its hub in idle. [Motion](_checks/bo-sang-umbrella-motion.png) · [Stack](_checks/bo-sang-umbrella-stack.png) · [40 and 120 px](_checks/bo-sang-umbrella-at-120px.png) | [Reference photograph](https://images.ufostravel.com/thailand/chiangmai/guideline/chiang%20mai/record_262666/image_3.jpg) |
| [Songthaew / 雙條車](vessels/vessel-songthaew.png) | Chiang Mai | The red passenger canopy lifts to reveal the letter on the blue bench. The pickup bobs in idle. [Motion](_checks/songthaew-motion.png) · [Stack](_checks/songthaew-stack.png) · [40 and 120 px](_checks/songthaew-at-120px.png) | [Reference photograph](https://image.bangkokbiznews.com/uploads/images/contents/w1024/2024/02/AnJ2d9MbanI4AxPL0Zjv.webp?x-image-process=style%2Flg-webp) |
| [Silver bowl / 銀器缽](vessels/vessel-silver-bowl.png) | Chiang Mai | The flower-topped silver lid lifts, exposing the letter in the vessel. The idle sparkle catches the embossed metal. [Motion](_checks/silver-bowl-motion.png) · [Stack](_checks/silver-bowl-stack.png) · [40 and 120 px](_checks/silver-bowl-at-120px.png) | [Reference photograph](https://static.wixstatic.com/media/2afda8_a99bcdce35844ec98f8efe7190e79c7b~mv2.jpg) |

The market boat silhouette was also compared with a [Singapore River bumboat photograph](https://a.cdn-hotels.com/gdcs/production16/d498/ba3348b9-492f-4559-8d0e-99134c495b30.jpg) and a [Hong Kong junk photograph](https://www.magiclub.com/magiclub/visuals/header-chine.jpg). The comparison uses photos because those two vessel masters are absent from the branch base. The market boat has an uncovered fruit cargo and an empty woven hat.

## N1 paired stickers

[Issue #303](https://github.com/royai202600-cyber/time-capsule/issues/303). [Vessel and sticker review](_checks/stickers-n1-review.webp).

| Sticker | Vessel | Photo reference |
|---|---|---|
| [Tuk-tuk / 嘟嘟車](stickers/sticker-tuk-tuk.png) | [tuk-tuk](vessels/vessel-tuk-tuk.png) | [Reference photograph](https://nashaplaneta.net/asia/thai/bkk_img/bangkok-tuk-tuk1.jpg) |
| [Coconut ice cream / 椰子雪糕](stickers/sticker-coconut-ice-cream.png) | [coconut-ice-cream](vessels/vessel-coconut-ice-cream.png) | [Reference photograph](https://1.bp.blogspot.com/-_2hlM5LGF9c/UiIeP1eML6I/AAAAAAAACqE/YPa6BVpJyEI/s640/DSC_0758.JPG) |
| [Mango sticky rice / 芒果糯米飯](stickers/sticker-mango-sticky-rice.png) | [mango-sticky-rice](vessels/vessel-mango-sticky-rice.png) | [Reference photograph](https://viedasie.com/pic/news/images/Thailande/Bangkok/street-food-tour/1440-6-mango-sticky-rice.jpg) |
| [Thai milk tea / 泰式奶茶](stickers/sticker-thai-tea.png) | [thai-tea](vessels/vessel-thai-tea.png) | [Reference photograph](https://chaayen.com/images/hero-tea.jpg) |
| [Benjarong jar / 五彩瓷罐](stickers/sticker-benjarong.png) | [benjarong](vessels/vessel-benjarong.png) | [Reference photograph](https://a.1stdibscdn.com/an-asian-siam-pottery-gilt-and-enamelled-lidded-jar-circa-1920-for-sale/f_64342/f_380022321705594834957/f_38002232_1705594836356_bg_processed.jpg?auto=webp&disable=upscale&quality=60&width=960) |
| [Floating market boat / 水上市場船](stickers/sticker-floating-market-boat.png) | [floating-market-boat](vessels/vessel-floating-market-boat.png) | [Reference photograph](https://autourasia.com/uploads/Travel-Guide-Thailand/bangkok/review-bangkok-floating-market-tour-damnoen-saduak-floating-market-/700-floating-market-bangkok.jpg) |
| [Khao soi / 泰北咖喱麵](stickers/sticker-khao-soi.png) | [khao-soi](vessels/vessel-khao-soi.png) | [Reference photograph](https://image.jimcdn.com/app/cms/image/transf/none/path/saf8b9882a31d7ace/image/i327079aae44c53c6/version/1554700852/khao-soi-classico-piatto-di-chiang-mai-thailandia.jpg) |
| [Sticky rice basket / 糯米飯籃](stickers/sticker-sticky-rice-basket.png) | [sticky-rice-basket](vessels/vessel-sticky-rice-basket.png) | [Reference photograph](https://traditional-objects.sac.or.th/obj_files/05_002_04.jpg) |
| [Elephant / 大象](stickers/sticker-elephant.png) | [elephant](vessels/vessel-elephant.png) | [Reference photograph](https://essentials.banyantree.com/cdn/shop/files/6copy_3984x5000px.jpg?v=1756881677&width=700) |
| [Painted paper parasol / 手繪紙傘](stickers/sticker-bo-sang-umbrella.png) | [bo-sang-umbrella](vessels/vessel-bo-sang-umbrella.png) | [Reference photograph](https://images.ufostravel.com/thailand/chiangmai/guideline/chiang%20mai/record_262666/image_3.jpg) |
| [Songthaew / 雙條車](stickers/sticker-songthaew.png) | [songthaew](vessels/vessel-songthaew.png) | [Reference photograph](https://image.bangkokbiznews.com/uploads/images/contents/w1024/2024/02/AnJ2d9MbanI4AxPL0Zjv.webp?x-image-process=style%2Flg-webp) |
| [Silver bowl / 銀器缽](stickers/sticker-silver-bowl.png) | [silver-bowl](vessels/vessel-silver-bowl.png) | [Reference photograph](https://static.wixstatic.com/media/2afda8_a99bcdce35844ec98f8efe7190e79c7b~mv2.jpg) |

## N4 Vietnam vessels

[Issue #306](https://github.com/royai202600-cyber/time-capsule/issues/306).

| Vessel | City | Opening, idle and checks | Photo reference |
|---|---|---|---|
| [Phin coffee / 越南滴漏咖啡](vessels/vessel-phin-coffee.png) | Ho Chi Minh City | The phin's lid lifts to reveal the letter in the filter. A single coffee drop drifts down through the clear glass above the iced coffee. [Motion](_checks/phin-coffee-motion.png) · [Stack](_checks/phin-coffee-stack.png) · [40 and 120 px](_checks/phin-coffee-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Vietnamese_Coffee_in_Da_Lat.jpg) |
| [Bánh mì / 越南法包](vessels/vessel-banh-mi.png) | Ho Chi Minh City | The scored baguette half opens to reveal the letter among cilantro and pickles. A soft separate wisp drifts above the crust. [Motion](_checks/banh-mi-motion.png) · [Stack](_checks/banh-mi-stack.png) · [40 and 120 px](_checks/banh-mi-at-120px.png) | [Reference photograph](https://upload.wikimedia.org/wikipedia/commons/b/b9/02_Baoguette_Pork_Banh_Mi.jpg) |
| [Chè ba màu / 三色冰](vessels/vessel-che-glass.png) | Ho Chi Minh City | The letter pops through the ice and green jelly, with a few crumbs of shaved ice drifting above the clear glass. [Motion](_checks/che-glass-motion.png) · [Stack](_checks/che-glass-stack.png) · [40 and 120 px](_checks/che-glass-at-120px.png) | [Reference photograph](https://helenrecipes.com/wp-content/uploads/2015/03/IMG_9091.jpg) |
| [Basket boat / 籃船](vessels/vessel-basket-boat.png) | Ho Chi Minh City | The letter pops from the woven coracle behind the paddle. The boat and paddle bob together above the fixed water ripples. [Motion](_checks/basket-boat-motion.png) · [Stack](_checks/basket-boat-stack.png) · [40 and 120 px](_checks/basket-boat-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Basket_boat.JPG) |
| [Egg coffee / 蛋咖啡](vessels/vessel-egg-coffee.png) | Hanoi | The letter pops up through the golden foam. A separate wisp drifts over the warm cup in its water bowl. [Motion](_checks/egg-coffee-motion.png) · [Stack](_checks/egg-coffee-stack.png) · [40 and 120 px](_checks/egg-coffee-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:C%C3%A0_ph%C3%AA_tr%E1%BB%A9ng.jpg) |
| [Phở / 越南河粉](vessels/vessel-pho.png) | Hanoi | The letter pops up from the flat rice noodles. A soft separate steam wisp drifts near the lime while idle. [Motion](_checks/pho-motion.png) · [Stack](_checks/pho-stack.png) · [40 and 120 px](_checks/pho-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Ph%E1%BB%9F_b%C3%B2%2C_C%E1%BA%A7u_Gi%E1%BA%A5y%2C_H%C3%A0_N%E1%BB%99i.jpg) |
| [Flower bicycle / 賣花單車](vessels/vessel-flower-bicycle.png) | Hanoi | The rear flower basket lifts from the rack, revealing the letter resting underneath. The bicycle sways gently while idle. [Motion](_checks/flower-bicycle-motion.png) · [Stack](_checks/flower-bicycle-stack.png) · [40 and 120 px](_checks/flower-bicycle-at-120px.png) | [Reference photograph](https://images.pexels.com/photos/29827313/pexels-photo-29827313.jpeg?w=650) |
| [Dragon fruit / 火龍果](vessels/vessel-dragon-fruit.png) | Ho Chi Minh City | The skin halves part to show the pale flesh and dark seeds. The letter settles inside one half, and the closed fruit sways gently. [Motion](_checks/dragon-fruit-motion.png) · [Stack](_checks/dragon-fruit-stack.png) · [40 and 120 px](_checks/dragon-fruit-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Hylocereus_undatus_red_pitahaya.jpg) |
| [Scooter / 機車](vessels/vessel-scooter.png) | Ho Chi Minh City | The unmarked plum seat lifts to reveal the letter in the blue storage compartment. The whole scooter bobs gently while idle. [Motion](_checks/scooter-motion.png) · [Stack](_checks/scooter-stack.png) · [40 and 120 px](_checks/scooter-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Saigon_street_Scooters.jpg) |
| [Bánh chưng / 粽子方糕](vessels/vessel-banh-chung.png) | Hanoi | The ties fade, the front leaf flap unfolds, and a square rice cake and sealed letter show on the opened leaves. [Motion](_checks/banh-chung-motion.png) · [Stack](_checks/banh-chung-stack.png) · [40 and 120 px](_checks/banh-chung-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Banh_chung_1.JPG) |
| [Nón lá / 斗笠](vessels/vessel-non-la.png) | Hanoi | The conical leaf hat lifts off its three-peg rest, leaving the letter on the plain wood. The closed hat rocks gently. [Motion](_checks/non-la-motion.png) · [Stack](_checks/non-la-stack.png) · [40 and 120 px](_checks/non-la-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Vietnamese_conical_hat_nonla.jpg) |
| [Tube house / 筒屋](vessels/vessel-tube-house.png) | Hanoi | The red tile roof lifts from the narrow house, showing a letter in its attic. A soft glint passes over the closed roof. [Motion](_checks/tube-house-motion.png) · [Stack](_checks/tube-house-stack.png) · [40 and 120 px](_checks/tube-house-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Hanoi_old_quarter_shophouse.jpg) |

[Vietnam pair contact sheet](_checks/stickers-n4-contact.webp) · [40 px silhouette comparisons](_checks/n4-silhouette-comparison.png) · [Phin test beside approved pairs](_checks/n4-test-comparison.jpg).

## N4 paired stickers

[Issue #306](https://github.com/royai202600-cyber/time-capsule/issues/306). [Vessel and sticker review](_checks/stickers-n4-review.webp).

| Sticker | Vessel | Photo reference |
|---|---|---|
| [Phin coffee / 越南滴漏咖啡](stickers/sticker-phin-coffee.png) | [phin-coffee](vessels/vessel-phin-coffee.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Vietnamese_Coffee_in_Da_Lat.jpg) |
| [Bánh mì / 越南法包](stickers/sticker-banh-mi.png) | [banh-mi](vessels/vessel-banh-mi.png) | [Reference photograph](https://upload.wikimedia.org/wikipedia/commons/b/b9/02_Baoguette_Pork_Banh_Mi.jpg) |
| [Chè ba màu / 三色冰](stickers/sticker-che-glass.png) | [che-glass](vessels/vessel-che-glass.png) | [Reference photograph](https://helenrecipes.com/wp-content/uploads/2015/03/IMG_9091.jpg) |
| [Basket boat / 籃船](stickers/sticker-basket-boat.png) | [basket-boat](vessels/vessel-basket-boat.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Basket_boat.JPG) |
| [Egg coffee / 蛋咖啡](stickers/sticker-egg-coffee.png) | [egg-coffee](vessels/vessel-egg-coffee.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:C%C3%A0_ph%C3%AA_tr%E1%BB%A9ng.jpg) |
| [Phở / 越南河粉](stickers/sticker-pho.png) | [pho](vessels/vessel-pho.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Ph%E1%BB%9F_b%C3%B2%2C_C%E1%BA%A7u_Gi%E1%BA%A5y%2C_H%C3%A0_N%E1%BB%99i.jpg) |
| [Flower bicycle / 賣花單車](stickers/sticker-flower-bicycle.png) | [flower-bicycle](vessels/vessel-flower-bicycle.png) | [Reference photograph](https://images.pexels.com/photos/29827313/pexels-photo-29827313.jpeg?w=650) |
| [Dragon fruit / 火龍果](stickers/sticker-dragon-fruit.png) | [dragon-fruit](vessels/vessel-dragon-fruit.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Hylocereus_undatus_red_pitahaya.jpg) |
| [Scooter / 機車](stickers/sticker-scooter.png) | [scooter](vessels/vessel-scooter.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Saigon_street_Scooters.jpg) |
| [Bánh chưng / 粽子方糕](stickers/sticker-banh-chung.png) | [banh-chung](vessels/vessel-banh-chung.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Banh_chung_1.JPG) |
| [Nón lá / 斗笠](stickers/sticker-non-la.png) | [non-la](vessels/vessel-non-la.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Vietnamese_conical_hat_nonla.jpg) |
| [Tube house / 筒屋](stickers/sticker-tube-house.png) | [tube-house](vessels/vessel-tube-house.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Hanoi_old_quarter_shophouse.jpg) |

## N5 Manila vessels

[Issue #307](https://github.com/royai202600-cyber/time-capsule/issues/307).

| Vessel | City | Motion review | Photo reference |
|---|---|---|---|
| [Jeepney / 吉普尼](vessels/vessel-jeepney.png) | Manila | The blue roof and side-window frame lift together. The cabin bench is exposed with the letter on it. The closed jeepney bobs gently. [Motion](_checks/jeepney-motion.png) · [Stack](_checks/jeepney-stack.png) · [40 and 120 px](_checks/jeepney-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Jeepney,_Padre_Burgos_Avenue,_2018_(04).jpg) |
| [Halo-halo / 哈囉哈囉](vessels/vessel-halo-halo.png) | Manila | The letter pops from between the plum-ube scoop and golden flan. A few floating ice flecks drift beside the cold rim. [Motion](_checks/halo-halo-motion.png) · [Stack](_checks/halo-halo-stack.png) · [40 and 120 px](_checks/halo-halo-at-120px.png) | [Reference photograph](https://www.bonappetit.com/recipe/halo-halo) |
| [Taho / 豆花甜品](vessels/vessel-taho.png) | Manila | The clear dome lifts, leaving the spoon with the silken tofu and sago. A small wisp drifts from the warm syrup. [Motion](_checks/taho-motion.png) · [Stack](_checks/taho-stack.png) · [40 and 120 px](_checks/taho-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Morning_taho.jpg) |
| [Capiz shell lamp / 貝殼燈](vessels/vessel-capiz-lamp.png) | Manila | The brass hoop cap lifts to expose the light well and letter. The capiz panels breathe with warm light in the closed lamp. [Motion](_checks/capiz-lamp-motion.png) · [Stack](_checks/capiz-lamp-stack.png) · [40 and 120 px](_checks/capiz-lamp-at-120px.png) | [Reference photograph](https://capizphilippines.com/globe-chandelier/) |
| [Yo-yo / 溜溜球](vessels/vessel-yoyo.png) | Manila | The two wood discs part along the axle to expose the sealed letter. The front disc's grain spins slowly while the hanging string stays still. [Motion](_checks/yoyo-motion.png) · [Stack](_checks/yoyo-stack.png) · [40 and 120 px](_checks/yoyo-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Wooden_yo-yo.jpg) |
| [Carabao / 水牛](vessels/vessel-carabao.png) | Manila | The ceramic back cap lifts, with the horn and shoulders fixed. A sealed letter is visible in the shallow blue cavity. [Motion](_checks/carabao-motion.png) · [Stack](_checks/carabao-stack.png) · [40 and 120 px](_checks/carabao-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Philippine_Carabao.jpg) |

[Manila pair contact sheet](_checks/stickers-n5-contact.webp) · [40 px silhouette comparisons](_checks/n5-silhouette-comparison.png) · [Jeepney test beside approved pairs](_checks/n5-test-comparison.jpg).

The [Smithsonian yo-yo history](https://invention.si.edu/invention-stories/yo-yo-ups-and-downs) documents the Filipino toy and Pedro Flores. The [National Museum of the Philippines carabao exhibit](https://www.nationalmuseum.gov.ph/exhibitions/natural-history/carabao-family/) documents the adult animal’s broad, backward-curving horns. The carabao here is an ordinary ceramic animal figure.

## N5 paired stickers

[Issue #307](https://github.com/royai202600-cyber/time-capsule/issues/307). [Vessel and sticker review](_checks/stickers-n5-review.webp).

| Sticker | Vessel | Photo reference |
|---|---|---|
| [Jeepney / 吉普尼](stickers/sticker-jeepney.png) | [jeepney](vessels/vessel-jeepney.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Jeepney,_Padre_Burgos_Avenue,_2018_(04).jpg) |
| [Halo-halo / 哈囉哈囉](stickers/sticker-halo-halo.png) | [halo-halo](vessels/vessel-halo-halo.png) | [Reference photograph](https://www.bonappetit.com/recipe/halo-halo) |
| [Taho / 豆花甜品](stickers/sticker-taho.png) | [taho](vessels/vessel-taho.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Morning_taho.jpg) |
| [Capiz shell lamp / 貝殼燈](stickers/sticker-capiz-lamp.png) | [capiz-lamp](vessels/vessel-capiz-lamp.png) | [Reference photograph](https://capizphilippines.com/globe-chandelier/) |
| [Yo-yo / 溜溜球](stickers/sticker-yoyo.png) | [yoyo](vessels/vessel-yoyo.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Wooden_yo-yo.jpg) |
| [Carabao / 水牛](stickers/sticker-carabao.png) | [carabao](vessels/vessel-carabao.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Philippine_Carabao.jpg) |
## V1 street food

Roy’s December 22 revisions are in the paired sheets. The tteokbokki sticker uses the vessel’s glossy wax-red sauce. The revised Ramune bottle has stronger blue glass, a clearer pinched neck and a larger moving marble.

Draft vessel and sticker art for [#301](https://github.com/royai202600-cyber/time-capsule/issues/301). The manifest records the PNG masters and their 512 px WebP copies, the exact built-in `gpt-image-2` prompts, and the animation registration. See the [paired contact sheet](_checks/street-food-contact.png), [sticker sizes and die-cut rims](_checks/street-food-sticker-review.png) and [taiyaki comparison with the approved pairs](_checks/street-food-test-pairs.png).

The review sheets pair the new vessels with eight new idle stickers and three existing stickers from `codex/sticker-art-test` at `9fb4442`. The existing mango ice, egg waffle and almond cookie sticker files remain on that branch. The vessel repeats the dessert bowl, the golden waffle cells or the scalloped cookie shape in each of those three pairs.

| Vessel | City | Opening and idle | Sticker | Photo references | Motion |
|---|---|---|---|---|---|
| `taiyaki` | Tokyo | H · two pastry shells separate, with red bean and a rolled letter inside. Small bob and crust glint. | New | [Taiyaki 005.jpg](https://commons.wikimedia.org/wiki/File:Taiyaki_005.jpg), [Taiyaki Japanese Fish-shaped Cake (cut in half) – Kitokito 2025-09-23.jpg](https://commons.wikimedia.org/wiki/File:Taiyaki_Japanese_Fish-shaped_Cake_(cut_in_half)_-_Kitokito_2025-09-23.jpg) | [Closed, half and open](_checks/taiyaki-motion.png) |
| `onigiri` | Tokyo | E · lower nori flap folds down and reveals the letter pressed into rice. Gentle breathing. | New | [Onigiri 001.jpg](https://commons.wikimedia.org/wiki/File:Onigiri_001.jpg) | [Closed, half and open](_checks/onigiri-motion.png) |
| `ramune` | Tokyo | D · the glass marble drops, the brass cap lifts and the letter rises through the neck. Small bubbles drift. | New | [Ramune-lemonade,japan.JPG](https://commons.wikimedia.org/wiki/File:Ramune-lemonade,japan.JPG) | [Closed, half and open](_checks/ramune-motion.png) |
| `gimbap` | Seoul | H · sesame-dotted roll splits along its side seam and shows a rolled letter in the rice. Gentle breathing and sesame glint. | New | [Gimbap.jpg](https://commons.wikimedia.org/wiki/File:Gimbap.jpg) | [Closed, half and open](_checks/gimbap-motion.png) |
| `tteokbokki` | Seoul | K · a tied letter springs up from the wax-red rice cakes and folded fish cake. Steam drifts over the food. | New | [Korean snack-Tteokbokki-02.jpg](https://commons.wikimedia.org/wiki/File:Korean_snack-Tteokbokki-02.jpg) | [Closed, half and open](_checks/tteokbokki-motion.png) |
| `beijing-yogurt` | Beijing | C · twine fades and the paper cap lifts above the wide porcelain lip. Small bob. | New | [F3G417YXkAAIGZ3.jpg (Chellin Miller photo)](https://pbs.twimg.com/media/F3G417YXkAAIGZ3.jpg), [Beijing Daily’s description](https://www.visitbeijing.com.cn/article/47Qs9jjZwRn) | [Closed, half and open](_checks/beijing-yogurt-motion.png) |
| `copper-hotpot` | Beijing | B · the ring-shaped brass lid lifts clear of the chimney and reveals the letter in the broth. Steam drifts and the chimney glows. | New | [Beijing chimney hot pot (Sohu photo)](https://p8.itc.cn/images01/20201124/50181028209a49c4be7e5a306dc616fe.jpeg), [annular lid photo](https://i.etsystatic.com/5890688/r/il/fa6d86/5048527612/il_570xN.5048527612_cibw.jpg) | [Closed, half and open](_checks/copper-hotpot-motion.png) |
| `mango-ice` | Taipei | B · the mango crown lifts and the letter rests in the shaved ice. Gentle breathing and mango glint. | Existing #278 | [Mango shaved ice Taipei.jpg](https://commons.wikimedia.org/wiki/File:Mango_shaved_ice_Taipei.jpg) | [Closed, half and open](_checks/mango-ice-motion.png) |
| `egg-waffle` | Hong Kong | K · the letter springs out between the waffle folds. Steam drifts. The existing sticker shows the same golden waffle sheet laid flat. | Existing #278 | [HK Gai-Daan-Jai.jpg](https://commons.wikimedia.org/wiki/File:HK_Gai-Daan-Jai.jpg) | [Closed, half and open](_checks/egg-waffle-motion.png) |
| `almond-cookie` | Macau | B · ribbon fades and the top two cookies lift, revealing the letter in a crumb-lined hollow. Gentle breathing and crumb glint. The existing sticker shows one of the scalloped cookies. | Existing #278 | [Almond cookies being made in Macau.jpg](https://commons.wikimedia.org/wiki/File:Almond_cookies_being_made_in_Macau.jpg) | [Closed, half and open](_checks/almond-cookie-motion.png) |
| `kopi-bag` | Singapore | K · the tied handle fades and the letter springs through the open bag mouth. Small sway and ice glint. | New | [Kopi Si Kosong Peng takeaway photo (Forbes)](https://imageio.forbes.com/specials-images/imageserve/69496935ffcdd1fe279256be/Kopi-Si-Kosong-Peng-Takeaway-Coffee-Singapore/0x0.jpg?fit=bounds&height=948&width=480) | [Closed, half and open](_checks/kopi-bag-motion.png) |

## N2 Malaysia vessels

The wau bulan has a straight, pointed bamboo top and a plain tassel. The broad wing and crescent follow the real kite. The Congkak board has a shallower slant, thicker front edge and fewer, larger wells. [Wau bulan at the Pasir Gudang Kite Museum](https://commons.wikimedia.org/wiki/File:Wau_bulan_Pasir_Gudang.JPG) · [Second kite photograph](https://live.staticflickr.com/4494/37766929246_d75c065756_b.jpg).

[Batch contact sheet](_checks/stickers-n2-contact.webp) · [40 px silhouette comparison](_checks/n2-silhouette-comparison.png).

[Issue #304](https://github.com/royai202600-cyber/time-capsule/issues/304). This batch adds art for Kuala Lumpur and Penang.

| Vessel | City | Opening and idle | Reference photo |
|---|---|---|---|
| [Nasi lemak / 椰漿飯](vessels/vessel-nasi-lemak.png) | Kuala Lumpur | The tie fades and the front leaf folds down, revealing rice, egg, sambal and the letter. The closed leaf catches the idle sparkle. [Motion](_checks/nasi-lemak-motion.png) · [Stack](_checks/nasi-lemak-stack.png) · [40 and 120 px](_checks/nasi-lemak-at-120px.png) | [Reference photograph](https://www.singaporeanmalaysianrecipes.com/wp-content/uploads/2023/01/nasi-lemak-bungkus.jpg) |
| [Teh tarik / 拉茶](vessels/vessel-teh-tarik.png) | Kuala Lumpur | A wax-sealed letter pops up through the thick cream froth. Loose foam bubbles drift above the glass in the idle loop. [Motion](_checks/teh-tarik-motion.png) · [Stack](_checks/teh-tarik-stack.png) · [40 and 120 px](_checks/teh-tarik-at-120px.png) | [Reference photograph](https://3.bp.blogspot.com/_0tYK7bD0xV0/SwTaNiz235I/AAAAAAAAAGI/BAVGkIRNrL8/s1600/IMG_5020.JPG) |
| [Pewter jar / 錫鑞罐](vessels/vessel-pewter-jar.png) | Kuala Lumpur | The fitted lid lifts off, exposing the silver-grey rim and the letter. A top-left highlight marks the hammered pewter. [Motion](_checks/pewter-jar-motion.png) · [Stack](_checks/pewter-jar-stack.png) · [40 and 120 px](_checks/pewter-jar-at-120px.png) | [Reference photograph](https://www.gongboocha.com/data/editor/2004/38532cdde86977a02d13e866f5d8794e_1588041394.1808.jpg) |
| [Wau kite / 月亮風箏](vessels/vessel-wau-kite.png) | Kuala Lumpur | A wax-sealed letter slides up the brass spine and settles above the almond-shaped wing. The kite sways gently on its spine. [Motion](_checks/wau-kite-motion.png) · [Stack](_checks/wau-kite-stack.png) · [40 and 120 px](_checks/wau-kite-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Wau_bulan_Pasir_Gudang.JPG) |
| [Malay stilt house / 馬來高腳屋](vessels/vessel-rumah-kampung.png) | Kuala Lumpur | The steep roof lifts off the timber house to expose the attic and the letter. The short sparkle catches the trim. [Motion](_checks/rumah-kampung-motion.png) · [Stack](_checks/rumah-kampung-stack.png) · [40 and 120 px](_checks/rumah-kampung-at-120px.png) | [Reference photograph](https://www.mdpi.com/buildings/buildings-15-00782/article_deploy/html/images/buildings-15-00782-g005.png) |
| [Congkak board / 播棋盤](vessels/vessel-congkak.png) | Kuala Lumpur | The right half tilts up at the brass center hinge, revealing the letter in the long end store. A cream cowrie catches an idle glint. [Motion](_checks/congkak-motion.png) · [Stack](_checks/congkak-stack.png) · [40 and 120 px](_checks/congkak-at-120px.png) | [Reference photograph](https://i.etsystatic.com/29482004/r/il/c644bb/3074140494/il_500x500.3074140494_dukb.jpg) |
| [Cendol / 煎蕊](vessels/vessel-cendol.png) | Penang | The letter pops above the shaved ice and pandan jelly. Separate flecks of shaved ice drift lightly. [Motion](_checks/cendol-motion.png) · [Stack](_checks/cendol-stack.png) · [40 and 120 px](_checks/cendol-at-120px.png) | [Reference photograph](https://oss.meiyi.ai/upload/image/201801/d313d189-2226-4e2f-a441-709c2e6c0e49.png) |
| [Assam laksa / 亞參叻沙](vessels/vessel-assam-laksa.png) | Penang | A letter pops up from the fish noodles under the mint. A separate steam wisp drifts above the broth. [Motion](_checks/assam-laksa-motion.png) · [Stack](_checks/assam-laksa-stack.png) · [40 and 120 px](_checks/assam-laksa-at-120px.png) | [Reference photograph](https://www.asiakingtravel.com/cuploads/files/Penang-asam-laksa.jpg) |
| [Nutmeg fruit / 豆蔻](vessels/vessel-nutmeg.png) | Penang | The two sides of the husk separate at the natural seam. The wax-red mace, nutmeg seed and letter show inside, and the whole fruit sways gently while idle. [Motion](_checks/nutmeg-motion.png) · [Stack](_checks/nutmeg-stack.png) · [40 and 120 px](_checks/nutmeg-at-120px.png) | [Reference photograph](https://ik.imagekit.io/penangtime/media-attraction/photo_9042c191-64ef-4619-9b83-0e2616f8f1dd.jpg?tr=w-1200%2Cq-82) |
| [Kuih lapis / 千層糕](vessels/vessel-kuih-lapis.png) | Penang | The upper slice lifts off. The letter rests on the cream face revealed between the slices, and the stack breathes softly while idle. [Motion](_checks/kuih-lapis-motion.png) · [Stack](_checks/kuih-lapis-stack.png) · [40 and 120 px](_checks/kuih-lapis-at-120px.png) | [Reference photograph](https://i1.wp.com/cdn.tasteatlas.com/images/dishes/b5ad5bf9ecc2470cb61d50d3aa506d1f.jpg) |
| [Clan jetty house / 姓氏橋屋](vessels/vessel-clan-jetty-house.png) | Penang | The blue roof lifts to expose a timber room and the letter. The house bobs gently above the fixed ripples. [Motion](_checks/clan-jetty-house-motion.png) · [Stack](_checks/clan-jetty-house-stack.png) · [40 and 120 px](_checks/clan-jetty-house-at-120px.png) | [Reference photograph](https://1.bp.blogspot.com/-JaGdK3nbF1E/UgxPPwujgbI/AAAAAAAAEOI/qtxAS5h3Uog/s1600/18.jpg) |
| [Hill funicular car / 升旗山纜車](vessels/vessel-funicular.png) | Penang | The cream roof lifts to reveal the letter on a cabin bench. The carriage ticks gently above the rail, which stays in place. [Motion](_checks/funicular-motion.png) · [Stack](_checks/funicular-stack.png) · [40 and 120 px](_checks/funicular-at-120px.png) | [Reference photograph](https://pustakailmu.arkib.gov.my/images/pustaka-ilmu/mercu-tanda/bukit-bendera-1.jpeg) |

## N2 paired stickers

The Kuala Lumpur pair uses `sticker-nasi-lemak-kl`. The Singapore sticker already catalogued above uses `sticker-nasi-lemak`.

[Issue #304](https://github.com/royai202600-cyber/time-capsule/issues/304). [Vessel and sticker review](_checks/stickers-n2-review.webp).

| Sticker | Vessel | Photo reference |
|---|---|---|
| [Nasi lemak / 椰漿飯](stickers/sticker-nasi-lemak-kl.png) | [nasi-lemak](vessels/vessel-nasi-lemak.png) | [Reference photograph](https://www.singaporeanmalaysianrecipes.com/wp-content/uploads/2023/01/nasi-lemak-bungkus.jpg) |
| [Teh tarik / 拉茶](stickers/sticker-teh-tarik.png) | [teh-tarik](vessels/vessel-teh-tarik.png) | [Reference photograph](https://3.bp.blogspot.com/_0tYK7bD0xV0/SwTaNiz235I/AAAAAAAAAGI/BAVGkIRNrL8/s1600/IMG_5020.JPG) |
| [Pewter jar / 錫鑞罐](stickers/sticker-pewter-jar.png) | [pewter-jar](vessels/vessel-pewter-jar.png) | [Reference photograph](https://www.gongboocha.com/data/editor/2004/38532cdde86977a02d13e866f5d8794e_1588041394.1808.jpg) |
| [Wau kite / 月亮風箏](stickers/sticker-wau-kite.png) | [wau-kite](vessels/vessel-wau-kite.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Wau_bulan_Pasir_Gudang.JPG) |
| [Malay stilt house / 馬來高腳屋](stickers/sticker-rumah-kampung.png) | [rumah-kampung](vessels/vessel-rumah-kampung.png) | [Reference photograph](https://www.mdpi.com/buildings/buildings-15-00782/article_deploy/html/images/buildings-15-00782-g005.png) |
| [Congkak board / 播棋盤](stickers/sticker-congkak.png) | [congkak](vessels/vessel-congkak.png) | [Reference photograph](https://i.etsystatic.com/29482004/r/il/c644bb/3074140494/il_500x500.3074140494_dukb.jpg) |
| [Cendol / 煎蕊](stickers/sticker-cendol.png) | [cendol](vessels/vessel-cendol.png) | [Reference photograph](https://oss.meiyi.ai/upload/image/201801/d313d189-2226-4e2f-a441-709c2e6c0e49.png) |
| [Assam laksa / 亞參叻沙](stickers/sticker-assam-laksa.png) | [assam-laksa](vessels/vessel-assam-laksa.png) | [Reference photograph](https://www.asiakingtravel.com/cuploads/files/Penang-asam-laksa.jpg) |
| [Nutmeg fruit / 豆蔻](stickers/sticker-nutmeg.png) | [nutmeg](vessels/vessel-nutmeg.png) | [Reference photograph](https://ik.imagekit.io/penangtime/media-attraction/photo_9042c191-64ef-4619-9b83-0e2616f8f1dd.jpg?tr=w-1200%2Cq-82) |
| [Kuih lapis / 千層糕](stickers/sticker-kuih-lapis.png) | [kuih-lapis](vessels/vessel-kuih-lapis.png) | [Reference photograph](https://i1.wp.com/cdn.tasteatlas.com/images/dishes/b5ad5bf9ecc2470cb61d50d3aa506d1f.jpg) |
| [Clan jetty house / 姓氏橋屋](stickers/sticker-clan-jetty-house.png) | [clan-jetty-house](vessels/vessel-clan-jetty-house.png) | [Reference photograph](https://1.bp.blogspot.com/-JaGdK3nbF1E/UgxPPwujgbI/AAAAAAAAEOI/qtxAS5h3Uog/s1600/18.jpg) |
| [Hill funicular car / 升旗山纜車](stickers/sticker-funicular.png) | [funicular](vessels/vessel-funicular.png) | [Reference photograph](https://pustakailmu.arkib.gov.my/images/pustaka-ilmu/mercu-tanda/bukit-bendera-1.jpeg) |

## N3 Indonesia vessels

Roy approved the plain working Bali jukung with one lateen sail and twin bamboo floats. The stern and prow remain plain timber. [Richard D. Herron’s sailing photograph](https://nauticalarch.org/wp-content/uploads/2015/09/INAQ-1994-21.1-2.pdf#page=20) · [Bali hull and outrigger photograph](https://commons.wikimedia.org/wiki/File:Jukung_Bali_(Bali_Traditional_Boat).jpg).

[Issue #305](https://github.com/royai202600-cyber/time-capsule/issues/305). [Pair contact sheet](_checks/stickers-n3-contact.webp) · [40 px silhouette comparisons](_checks/n3-silhouette-comparison.png).

| Vessel | City | Opening, idle and checks | Photo reference |
|---|---|---|---|
| [Kerupuk tin / 餅乾鐵罐](vessels/vessel-kerupuk-tin.png) | Jakarta | The fitted lid lifts to reveal the letter tucked into the cracker tin. A glass highlight glints above the crackers. [Motion](_checks/kerupuk-tin-motion.png) · [Stack](_checks/kerupuk-tin-stack.png) · [40 and 120 px](_checks/kerupuk-tin-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Kerupuk_dalam_kaleng.jpg) |
| [Martabak manis / 甜煎餅](vessels/vessel-martabak.png) | Jakarta | The two pancake halves open around the fold and reveal the letter in the chocolate-peanut filling. A separate steam wisp drifts above the top. [Motion](_checks/martabak-motion.png) · [Stack](_checks/martabak-stack.png) · [40 and 120 px](_checks/martabak-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:MartabakManis.JPG) |
| [Angklung / 昂格隆竹樂器](vessels/vessel-angklung.png) | Jakarta | The shorter bamboo tube slides up its guide and exposes the letter inside. The tube ticks lightly in the frame while idle. [Motion](_checks/angklung-motion.png) · [Stack](_checks/angklung-stack.png) · [40 and 120 px](_checks/angklung-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Angklung_%28Indonesian_bamboo_percussion%29_-_MIM_PHX_%282022-04-06_02.45.46_by_Terry_Ballard%29.jpg) |
| [Jamu bottles / 佳木藥草飲](vessels/vessel-jamu-bottles.png) | Jakarta | The front yellow bottle’s cork pops aside and the letter slides from its glass neck. The bottle collar catches an idle sparkle. [Motion](_checks/jamu-bottles-motion.png) · [Stack](_checks/jamu-bottles-stack.png) · [40 and 120 px](_checks/jamu-bottles-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Jamu_Gendong.JPG) |
| [Pinisi schooner / 皮尼西帆船](vessels/vessel-pinisi.png) | Jakarta | The three sails fold down beside their masts to show the letter on deck. The hull bobs above the ink-blue ripple. [Motion](_checks/pinisi-motion.png) · [Stack](_checks/pinisi-stack.png) · [40 and 120 px](_checks/pinisi-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:COLLECTIE_TROPENMUSEUM_Een_prauw_met_volle_zeilen_op_zee_bij_Makassar_TMnr_10027859.jpg) |
| [Joglo house / 爪哇木亭](vessels/vessel-joglo.png) | Jakarta | The steep terracotta roof lifts off the wooden domestic pavilion, revealing the letter on the upper timber platform. The roof catches a short sparkle. [Motion](_checks/joglo-motion.png) · [Stack](_checks/joglo-stack.png) · [40 and 120 px](_checks/joglo-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Front_Facade_of_Joglo_Muhadi.jpg) |
| [Young coconut / 椰青](vessels/vessel-young-coconut.png) | Bali | The cut green cap and paper straw lift together. The letter sits above pale coconut flesh and water, with a small whole-fruit bob while idle. [Motion](_checks/young-coconut-motion.png) · [Stack](_checks/young-coconut-stack.png) · [40 and 120 px](_checks/young-coconut-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Coconut_Drink,_Pangandaran.JPG) |
| [Woven round bag / 藤編圓包](vessels/vessel-ata-bag.png) | Bali | The top seam beside the clasp parts and the letter pops out into the handle opening. The woven bag sways gently while idle. [Motion](_checks/ata-bag-motion.png) · [Stack](_checks/ata-bag-stack.png) · [40 and 120 px](_checks/ata-bag-at-120px.png) | [Reference photograph](https://img-asset-01.visitbali.id/budzG4GNBPxL41A2Yj5q-MJLL_oMnS3nxV1nLucaPtg/fill/1200/630/no/0/aHR0cHM6Ly92aXNpdGJhbGkuaWQvaW1hZ2VzL2RhdGEvMjAxOS9TZXAvMjYvNWQ4YzhhYTI1MzQ2YWE4YzguanBn.jpg) |
| [Surfboard / 衝浪板](vessels/vessel-surfboard.png) | Bali | The letter slides out horizontally from behind the longboard while the board gently rocks toward its single fin. [Motion](_checks/surfboard-motion.png) · [Stack](_checks/surfboard-stack.png) · [40 and 120 px](_checks/surfboard-at-120px.png) | [Reference photograph](https://lisurfingmuseum.com/images/harbor_60s_longboard.jpg) |
| [Rice terraces / 梯田](vessels/vessel-rice-terrace.png) | Bali | The palm-topped terrace lifts away, revealing the letter within the upper paddy. The miniature breathes gently with the palm while idle. [Motion](_checks/rice-terrace-motion.png) · [Stack](_checks/rice-terrace-stack.png) · [40 and 120 px](_checks/rice-terrace-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Tegallalang_Rice_Terraces_Bali.jpg) |
| [Jukung outrigger / 獨木舟](vessels/vessel-jukung.png) | Bali | The single sail lowers along its spar and leaves the letter on the cross bench. The twin bamboo floats bob above fixed ripples. [Motion](_checks/jukung-motion.png) · [Stack](_checks/jukung-stack.png) · [40 and 120 px](_checks/jukung-at-120px.png) | [Reference photograph](https://nauticalarch.org/wp-content/uploads/2015/09/INAQ-1994-21.1-2.pdf#page=20) |
| [Bali starling / 峇里八哥](vessels/vessel-bali-starling.png) | Bali | The ceramic back lifts to reveal the letter in its glazed cavity. The tail tip sways gently while idle. [Motion](_checks/bali-starling-motion.png) · [Stack](_checks/bali-starling-stack.png) · [40 and 120 px](_checks/bali-starling-at-120px.png) | [Reference photograph](https://animals.sandiegozoo.org/sites/default/files/2016-09/animals_hero_balimyna.jpg) |

Pinisi rigging references include the [airport model photograph](https://commons.wikimedia.org/wiki/File:A_Pinisi_Boat_miniature_in_Sultan_Hasanuddin_Airport.jpg). The [Singapore River bumboat](https://a.cdn-hotels.com/gdcs/production16/d498/ba3348b9-492f-4559-8d0e-99134c495b30.jpg) and [Hong Kong junk](https://www.magiclub.com/magiclub/visuals/header-chine.jpg) are silhouette comparisons. The branch base has no masters for those two boats.


## N3 paired stickers

[Issue #305](https://github.com/royai202600-cyber/time-capsule/issues/305). [Vessel and sticker review](_checks/stickers-n3-review.webp).

| Sticker | Vessel | Photo reference |
|---|---|---|
| [Kerupuk tin / 餅乾鐵罐](stickers/sticker-kerupuk-tin.png) | [kerupuk-tin](vessels/vessel-kerupuk-tin.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Kerupuk_dalam_kaleng.jpg) |
| [Martabak manis / 甜煎餅](stickers/sticker-martabak.png) | [martabak](vessels/vessel-martabak.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:MartabakManis.JPG) |
| [Angklung / 昂格隆竹樂器](stickers/sticker-angklung.png) | [angklung](vessels/vessel-angklung.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Angklung_%28Indonesian_bamboo_percussion%29_-_MIM_PHX_%282022-04-06_02.45.46_by_Terry_Ballard%29.jpg) |
| [Jamu bottles / 佳木藥草飲](stickers/sticker-jamu-bottles.png) | [jamu-bottles](vessels/vessel-jamu-bottles.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Jamu_Gendong.JPG) |
| [Pinisi schooner / 皮尼西帆船](stickers/sticker-pinisi.png) | [pinisi](vessels/vessel-pinisi.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:COLLECTIE_TROPENMUSEUM_Een_prauw_met_volle_zeilen_op_zee_bij_Makassar_TMnr_10027859.jpg) |
| [Joglo house / 爪哇木亭](stickers/sticker-joglo.png) | [joglo](vessels/vessel-joglo.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Front_Facade_of_Joglo_Muhadi.jpg) |
| [Young coconut / 椰青](stickers/sticker-young-coconut.png) | [young-coconut](vessels/vessel-young-coconut.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Coconut_Drink,_Pangandaran.JPG) |
| [Woven round bag / 藤編圓包](stickers/sticker-ata-bag.png) | [ata-bag](vessels/vessel-ata-bag.png) | [Reference photograph](https://img-asset-01.visitbali.id/budzG4GNBPxL41A2Yj5q-MJLL_oMnS3nxV1nLucaPtg/fill/1200/630/no/0/aHR0cHM6Ly92aXNpdGJhbGkuaWQvaW1hZ2VzL2RhdGEvMjAxOS9TZXAvMjYvNWQ4YzhhYTI1MzQ2YWE4YzguanBn.jpg) |
| [Surfboard / 衝浪板](stickers/sticker-surfboard.png) | [surfboard](vessels/vessel-surfboard.png) | [Reference photograph](https://lisurfingmuseum.com/images/harbor_60s_longboard.jpg) |
| [Rice terraces / 梯田](stickers/sticker-rice-terrace.png) | [rice-terrace](vessels/vessel-rice-terrace.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Tegallalang_Rice_Terraces_Bali.jpg) |
| [Jukung outrigger / 獨木舟](stickers/sticker-jukung.png) | [jukung](vessels/vessel-jukung.png) | [Reference photograph](https://nauticalarch.org/wp-content/uploads/2015/09/INAQ-1994-21.1-2.pdf#page=20) |
| [Bali starling / 峇里八哥](stickers/sticker-bali-starling.png) | [bali-starling](vessels/vessel-bali-starling.png) | [Reference photograph](https://animals.sandiegozoo.org/sites/default/files/2016-09/animals_hero_balimyna.jpg) |

## V2 Crafts and keepsakes vessels

The revised furin has a wider clear glass bell, one wax-red flower with blue leaves, a thicker cord and a shorter, wider blank strip. The strip slides down to reveal the letter.

[Issue #308](https://github.com/royai202600-cyber/time-capsule/issues/308).

| Vessel | City | Motion review | Photo reference |
|---|---|---|---|
| [Onggi kimchi jar / 泡菜甕](vessels/vessel-onggi.png) | Seoul | The shallow clay lid lifts from the mouth to show a letter resting in the crock. A small sparkle marks the glazed shoulder. [Motion](_checks/onggi-motion.png) · [Stack](_checks/onggi-stack.png) · [40 and 120 px](_checks/onggi-at-120px.png) | [Reference photograph](https://umma.umich.edu/objects/onggi-lidded-jar-2021-1-157/) |
| [Lucky pouch / 福袋](vessels/vessel-bokjumeoni.png) | Seoul | The blue drawstring and brass knot fade. The silk mouth relaxes and the sealed letter rises above it. The tied pouch sways gently. [Motion](_checks/bokjumeoni-motion.png) · [Stack](_checks/bokjumeoni-stack.png) · [40 and 120 px](_checks/bokjumeoni-at-120px.png) | [Reference photograph](https://folkency.nfm.go.kr/api/file/download/dictionary/281#page=279) |
| [Wind chime / 風鈴](vessels/vessel-furin.png) | Tokyo | The blank paper strip slips down from the hook and turns into a sealed letter. The glass bell sways from the short hanging cord and catches the light. [Motion](_checks/furin-motion.png) · [Stack](_checks/furin-stack.png) · [40 and 120 px](_checks/furin-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Fuurin.jpg) |
| [Cricket gourd / 蟈蟈葫蘆](vessels/vessel-cricket-gourd.png) | Beijing | The pierced chestnut cap lifts to reveal a letter just inside the gourd. The closed gourd gives a small tick. [Motion](_checks/cricket-gourd-motion.png) · [Stack](_checks/cricket-gourd-stack.png) · [40 and 120 px](_checks/cricket-gourd-at-120px.png) | [Reference photograph](https://www.metmuseum.org/art/collection/search/60728) |
| [Diabolo / 扯鈴](vessels/vessel-diabolo.png) | Taipei | The wax-red and ink-blue cups twist apart, exposing a letter on the cream axle. The cup interior rotates in the idle loop and both wood sticks stay still. [Motion](_checks/diabolo-motion.png) · [Stack](_checks/diabolo-stack.png) · [40 and 120 px](_checks/diabolo-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Diabolo_large_and_small.jpg) |
| [Songbird cage / 雀籠](vessels/vessel-bird-cage.png) | Hong Kong | The small bamboo door swings out on its right-side hinges. The letter rests just inside the doorway, with the porcelain water cup still clipped to the side. [Motion](_checks/bird-cage-motion.png) · [Stack](_checks/bird-cage-stack.png) · [40 and 120 px](_checks/bird-cage-at-120px.png) | [Reference photograph](https://www.discoverhongkong.com/content/dam/dhk/data/poi/media/y/yuen-po-street-bird-garden/yuen-po-street-bird-garden-03.jpg) |
| [Beaded slipper / 娘惹珠鞋](vessels/vessel-beaded-slipper.png) | Singapore | The letter slides from beneath the beaded toe into the exposed footbed. A small sparkle catches the brass and cream glass beads. [Motion](_checks/beaded-slipper-motion.png) · [Stack](_checks/beaded-slipper-stack.png) · [40 and 120 px](_checks/beaded-slipper-at-120px.png) | [Reference photograph](https://www.peranakan.org.sg/magazine/2016/PA_1_2016.pdf#page=20) |
| [Sardine can / 葡國沙甸魚罐頭](vessels/vessel-sardine-can.png) | Macau | The ring pull peels the lid back toward the short edge. The exposed silver sardines surround the sealed letter, and a quiet glint crosses the pull tab in the closed pose. [Motion](_checks/sardine-can-motion.png) · [Stack](_checks/sardine-can-stack.png) · [40 and 120 px](_checks/sardine-can-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:2006_sardines_can_open_top.jpg) |

[Crafts and keepsakes pair contact sheet](_checks/stickers-v2-contact.webp) · [40 px silhouette comparisons](_checks/v2-silhouette-comparison.png) · [Onggi test beside approved pairs](_checks/v2-test-comparison.jpg).

The Macau tourism guide records Portuguese canned seafood sold as local souvenirs. The sardine tin uses its own blue-wave artwork on an unmarked cream lid. [Macau tourism guide, p. 42](https://content.macaotourism.gov.mo/uploads/mgto_brochures/044aba81d9a64ede49812858e8e27f8af7f23b94.pdf#page=42).

## V2 paired stickers

[Issue #308](https://github.com/royai202600-cyber/time-capsule/issues/308). [Vessel and sticker review](_checks/stickers-v2-review.webp).

| Sticker | Vessel | Photo reference |
|---|---|---|
| [Onggi kimchi jar / 泡菜甕](stickers/sticker-onggi.png) | [onggi](vessels/vessel-onggi.png) | [Reference photograph](https://umma.umich.edu/objects/onggi-lidded-jar-2021-1-157/) |
| [Lucky pouch / 福袋](stickers/sticker-bokjumeoni.png) | [bokjumeoni](vessels/vessel-bokjumeoni.png) | [Reference photograph](https://folkency.nfm.go.kr/api/file/download/dictionary/281#page=279) |
| [Wind chime / 風鈴](stickers/sticker-furin.png) | [furin](vessels/vessel-furin.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Fuurin.jpg) |
| [Cricket gourd / 蟈蟈葫蘆](stickers/sticker-cricket-gourd.png) | [cricket-gourd](vessels/vessel-cricket-gourd.png) | [Reference photograph](https://www.metmuseum.org/art/collection/search/60728) |
| [Diabolo / 扯鈴](stickers/sticker-diabolo.png) | [diabolo](vessels/vessel-diabolo.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Diabolo_large_and_small.jpg) |
| [Songbird cage / 雀籠](stickers/sticker-bird-cage.png) | [bird-cage](vessels/vessel-bird-cage.png) | [Reference photograph](https://www.discoverhongkong.com/content/dam/dhk/data/poi/media/y/yuen-po-street-bird-garden/yuen-po-street-bird-garden-03.jpg) |
| [Beaded slipper / 娘惹珠鞋](stickers/sticker-beaded-slipper.png) | [beaded-slipper](vessels/vessel-beaded-slipper.png) | [Reference photograph](https://www.peranakan.org.sg/magazine/2016/PA_1_2016.pdf#page=20) |
| [Sardine can / 葡國沙甸魚罐頭](stickers/sticker-sardine-can.png) | [sardine-can](vessels/vessel-sardine-can.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:2006_sardines_can_open_top.jpg) |

## V3 Treasures and journeys vessels

The gat uses dark navy horsehair with slight transparency in the weave. The Taipa street lamp has a larger lantern and a shorter, thicker post. Roy approved the Singapore bumboat with a plain timber bow and low canopy. [Boat Quay bumboat](https://commons.wikimedia.org/wiki/File:Bumboat_on_the_Singapore_River_near_Boat_Quay_-_20060304.jpg) · [Historic bumboats](https://commons.wikimedia.org/wiki/File:SingaporeRiver-bumboats-196009.jpg).

[Issue #309](https://github.com/royai202600-cyber/time-capsule/issues/309). [Eight vessel and sticker pairs](_checks/stickers-v3-contact.webp) · [Sticker review at 56, 90 and 150 px](_checks/stickers-v3-review.webp) · [40 px silhouette comparison](_checks/v3-silhouette-comparison.png) · [Gat test beside the approved pairs](_checks/v3-test-comparison.jpg).

| Vessel | City | Motion review | Photo reference |
|---|---|---|---|
| [Gat hat / 笠子帽](vessels/vessel-gat.png) | Seoul | The fine navy mesh hat lifts from the walnut display stand. Its dark brim catches one soft gleam and the letter rests on the uncovered wood. [Motion](_checks/gat-motion.png) · [Stack](_checks/gat-stack.png) · [40 and 120 px](_checks/gat-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Black_gat3.jpg) |
| [Mother-of-pearl box / 螺鈿漆盒](vessels/vessel-najeon-box.png) | Seoul | The lacquer lid hinges back on its brass pins. The open box shows its cream lining and the sealed letter. A glint catches the shell inlay when it rests closed. [Motion](_checks/najeon-box-motion.png) · [Stack](_checks/najeon-box-stack.png) · [40 and 120 px](_checks/najeon-box-at-120px.png) | [Reference photograph](https://collections.lacma.org/object/99689) |
| [Edo cut glass / 江戶切子](vessels/vessel-kiriko.png) | Tokyo | The ink-blue glass lid lifts from the diamond-cut jar. A wax-sealed letter rests inside the pale rim, and a quiet reflection travels across the glass at rest. [Motion](_checks/kiriko-motion.png) · [Stack](_checks/kiriko-stack.png) · [40 and 120 px](_checks/kiriko-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Edo-Kiriko.JPG) |
| [Street food cart / 屋台](vessels/vessel-yatai.png) | Tokyo | The navy roof and its blank red noren lift together, leaving the sealed letter on the wooden counter. The closed cart bobs lightly. [Motion](_checks/yatai-motion.png) · [Stack](_checks/yatai-stack.png) · [40 and 120 px](_checks/yatai-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Notoperating-yatai-near-kudanshita-tokyo-nov15-2015.jpg) |
| [Formosan blue magpie / 台灣藍鵲](vessels/vessel-blue-magpie.png) | Taipei | The ceramic magpie’s folded wing and back lift along the glazed seam, revealing a shallow carved recess and wax-sealed letter. Its long, pale-tipped tail sways at rest. [Motion](_checks/blue-magpie-motion.png) · [Stack](_checks/blue-magpie-stack.png) · [40 and 120 px](_checks/blue-magpie-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Urocissa_caerulea.jpg) |
| [Red-sail junk / 紅帆船](vessels/vessel-junk-boat.png) | Hong Kong | The two red fan sails fold down along their mast lines, revealing the wax-sealed letter on the deck. The timber hull bobs above fixed blue ripples. [Motion](_checks/junk-boat-motion.png) · [Stack](_checks/junk-boat-stack.png) · [40 and 120 px](_checks/junk-boat-at-120px.png) | [Reference photograph](https://fpf.ccidahk.gov.hk/common/images/location/00141/00141a.jpg) |
| [River bumboat / 駁船](vessels/vessel-bumboat.png) | Singapore | The low canvas canopy lifts. The letter rests on a cream bench while the wide timber hull bobs above fixed ripples. [Motion](_checks/bumboat-motion.png) · [Stack](_checks/bumboat-stack.png) · [40 and 120 px](_checks/bumboat-at-120px.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Bumboat_on_the_Singapore_River_near_Boat_Quay_-_20060304.jpg) |
| [Portuguese street lamp / 葡式街燈](vessels/vessel-street-lamp.png) | Macau | The iron cap rises, warm light spills from the open lantern, and the wax-sealed letter rests in the front pane. [Motion](_checks/street-lamp-motion.png) · [Stack](_checks/street-lamp-stack.png) · [40 and 120 px](_checks/street-lamp-at-120px.png) | [Reference photograph](https://www.leue-photo.com/macau/image/mo-0029.jpg) |

Additional reference photographs show the [Edo cut-glass lid](https://commons.wikimedia.org/wiki/File:Edokiriko.jpg), [two-masted Hong Kong junks](https://commons.wikimedia.org/wiki/File:Two_Chinese_Junk_outside_Hong_Kong_Museum_of_Art.jpg), and the [iron posts on the Taipa Village stairway](https://www.taipavillagemacau.com/wp-content/uploads/2016/04/hdp-photographyservices-com_taipa_high-res-5061-683x1024.jpg).


## V3 paired stickers

[Issue #309](https://github.com/royai202600-cyber/time-capsule/issues/309). [Vessel and sticker review](_checks/stickers-v3-review.webp).

| Sticker | Vessel | Photo reference |
|---|---|---|
| [Gat hat / 笠子帽](stickers/sticker-gat.png) | [gat](vessels/vessel-gat.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Black_gat3.jpg) |
| [Mother-of-pearl box / 螺鈿漆盒](stickers/sticker-najeon-box.png) | [najeon-box](vessels/vessel-najeon-box.png) | [Reference photograph](https://collections.lacma.org/object/99689) |
| [Edo cut glass / 江戶切子](stickers/sticker-kiriko.png) | [kiriko](vessels/vessel-kiriko.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Edo-Kiriko.JPG) |
| [Street food cart / 屋台](stickers/sticker-yatai.png) | [yatai](vessels/vessel-yatai.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Notoperating-yatai-near-kudanshita-tokyo-nov15-2015.jpg) |
| [Formosan blue magpie / 台灣藍鵲](stickers/sticker-blue-magpie.png) | [blue-magpie](vessels/vessel-blue-magpie.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Urocissa_caerulea.jpg) |
| [Red-sail junk / 紅帆船](stickers/sticker-junk-boat.png) | [junk-boat](vessels/vessel-junk-boat.png) | [Reference photograph](https://fpf.ccidahk.gov.hk/common/images/location/00141/00141a.jpg) |
| [River bumboat / 駁船](stickers/sticker-bumboat.png) | [bumboat](vessels/vessel-bumboat.png) | [Reference photograph](https://commons.wikimedia.org/wiki/File:Bumboat_on_the_Singapore_River_near_Boat_Quay_-_20060304.jpg) |
| [Portuguese street lamp / 葡式街燈](stickers/sticker-street-lamp.png) | [street-lamp](vessels/vessel-street-lamp.png) | [Reference photograph](https://www.leue-photo.com/macau/image/mo-0029.jpg) |
