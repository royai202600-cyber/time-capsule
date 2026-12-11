# Next vessel batches, each with its sticker

Claude, 2026-12-11. Status: **approved by Roy and sent to Codex** (Roy, 2026-12-11: "give me the prompt to codex… do it for like top 10 south east asian cities, we are gonna expand"). Briefs are GitHub issues, one per batch; Roy is away, so batches run without a mid-batch stop and Claude reviews the PRs. Roy's ask: use Codex's credit to draw more vessels, each with its sticker version. A separate session plans sprites (more animation, including sticker reaction poses).

Rules this follows: [STYLE.md](../../design/art/STYLE.md), [VESSEL-SOP.md](../../design/art/VESSEL-SOP.md), [regional-vessels.md](regional-vessels.md) (draw what a place is known for, not its packaging; a box only when the box is the signature; about 70% of the canvas; readable at 40 px), [sticker-vessels.md](sticker-vessels.md) in #278 (one object, two forms) and [sticker-content.md](sticker-content.md) in #290 (a sticker can be a Today's Hunt question picture).

## Where we are

**89 vessels** are in the app (`VesselKind` in `mobile/src/vesselArt.ts`): the original 7, batch 1 (10), wave 2 (30, with 10 Landmark vessels), B5/B6 (20), red-bird, regional wave 1 (12), north-gate, durian, lighthouse, Beijing's tanghulu, opera-mask and cloisonne-vase, and landmark-keepsake.

**Stickers** (art in #278 and #293, on `codex/sticker-art-test`, not merged): 48 approved city stickers plus 12 reserves for Taipei, Hong Kong, Macau and Singapore. Most are local foods that have no vessel.

**Vessels that already have a sticker twin (13):** bubble-tea, pineapple-cake, sky-lantern, bolo-bun, tram, egg-tart, rooster, pedicab, orchid, durian, and three Landmark pairs drawn differently (bamboo-tower ↔ taipei-101, lighthouse ↔ guia-lighthouse, lionfish-fountain ↔ merlion).

**Gaps**
- **Tokyo and Seoul have no local vessels.** Their spawn pools borrow generic ones (Tokyo: ramen, lucky-cat, arcade; Seoul: photo-strip, love-padlock, instant-camera). Only their Landmark vessels (gate-lantern, palace-pavilion) are theirs.
- **Beijing has three** (tanghulu, opera-mask, cloisonne-vase) plus gate-lacquer, so one per tier.
- **Regional wave 2 was planned but never drawn**: three more each for Taipei, Hong Kong, Macau and Singapore (regional-vessels.md section 1).
- **76 vessels have no sticker**, including every Tokyo, Seoul and Beijing vessel and most local ones in the first four cities.

## The plan: eight vessel batches and one sticker-only batch

Each vessel batch has a theme, covers several cities, and draws every vessel together with its sticker. Each batch can become one sticker series (one foil colour); the sticker plan decides the series and tiers. After these batches every city has at least two local vessels per tier.

| Batch | Theme | Vessels | Cities |
|---|---|---|---|
| **V1** | Street food 街頭小吃 | 11 + 11 stickers | All seven |
| **V2** | Crafts and keepsakes 手作珍藏 | 8 + 8 stickers | All seven |
| **V3** | Treasures and journeys 珍寶與旅程 | 8 + 8 stickers | All seven except Beijing |
| **N1** | Thailand 泰國 | 12 + 12 stickers | Bangkok, Chiang Mai |
| **N2** | Malaysia 馬來西亞 | 12 + 12 stickers | Kuala Lumpur, Penang |
| **N3** | Indonesia 印尼 | 12 + 12 stickers | Jakarta, Bali |
| **N4** | Vietnam 越南 | 12 + 12 stickers | Ho Chi Minh City, Hanoi |
| **N5** | Philippines 菲律賓 | 6 + 6 stickers | Manila |
| **S1** | Stickers for vessels we already have | 28 stickers only | All seven, plus Bangkok and Kuala Lumpur's Landmark vessels |

**81 new vessels and 109 new stickers in all.** With Singapore, N1–N5 cover ten Southeast Asian cities, six local vessels each (two per tier), ready for when we expand there. The new cities' Landmark vessels wait until Roy picks their Landmarks (Bangkok's `golden-roof` and Kuala Lumpur's `twin-towers` already exist).

**Topic** is the tag for the future city knowledge base: food, drink, snack, craft, toy, festival, building, transport, nature, souvenir. **Tier** is the vessel's spawn rarity (c common, u uncommon, r rare). Openings use the SOP codes, all already built in the app: A hinge, B lift-off, C cap lift, D pop and pull, E flap, F slide, H split, J door, K pop-up. ★ = the batch's test vessel.

### V1 Street food 街頭小吃

| id | 中文 / English | City | Tier | Topic | Draw | Opens | Question hook |
|---|---|---|---|---|---|---|---|
| `taiyaki` ★ | 鯛魚燒 / Taiyaki | Tokyo | c | snack | One golden fish-shaped waffle cake, crisp scale pattern | **H**: splits along the side, red bean filling and a rolled letter inside | What's the classic filling? |
| `onigiri` | 飯糰 / Onigiri | Tokyo | c | food | One triangular rice ball with a nori band | **E**: the nori band folds back, the letter is pressed into the rice | What's the dark wrap made of? |
| `ramune` | 彈珠汽水 / Marble soda | Tokyo | u | drink | The glass Codd-neck bottle with a marble in its pinched neck, no label | **D**: the marble pops down, the cap lifts, the letter slides up | How do you open it? |
| `gimbap` | 紫菜包飯 / Gimbap | Seoul | c | food | A short gimbap roll with a few cut slices showing coloured fillings | **H**: the roll splits, the letter is rolled in the centre like a filling | Which oil is brushed on top? |
| `tteokbokki` | 辣炒年糕 / Tteokbokki | Seoul | c | snack | A plain paper cup of chewy rice-cake cylinders in glossy red sauce, with a fish-cake slice and a wooden pick | **K**: the letter pops up from the rice cakes | What are the chewy cylinders made of? |
| `beijing-yogurt` | 老北京酸奶 / Beijing yogurt jar | Beijing | c | drink | The squat white ceramic jar with a blue band, paper cap tied with string | String fades, then **C**: the paper cap lifts | Why do you drink it at the shop? (return the jar) |
| `copper-hotpot` | 銅鍋涮肉 / Copper hot pot | Beijing | r | food | The brass chimney hot pot with its ring-shaped pot and lid | **B**: the lid lifts, steam rises, the letter in the ring | What fuel heats the chimney? |
| `mango-ice` | 芒果冰 / Mango shaved ice | Taipei | c | snack | A mound of shaved ice heaped with mango cubes in a shallow bowl (twin of the #293 sticker) | **B**: the mango-topped crown lifts, the letter in the ice | Which month is mango season? |
| `egg-waffle` | 雞蛋仔 / Egg waffle | Hong Kong | c | snack | A bubbly golden egg-waffle sheet rolled in a plain paper cone (twin of the #278 sticker) | **K**: the letter pops up from the cone | What shape are the bubbles? |
| `almond-cookie` | 杏仁餅 / Almond cookies | Macau | c | snack | A short stack of round almond cookies tied with a ribbon (twin of the #278 sticker) | Ribbon fades, then **B**: the top cookies lift | What's pressed into the top? |
| `kopi-bag` | 咖啡袋 / Kopi in a bag | Singapore | c | drink | Iced kopi in a clear plastic bag tied with a string handle | Knot fades, then **K**: the letter pops up | What does "kopi O" mean? |

Changed from regional-vessels.md wave 2: the marble soda moves from Taipei to Tokyo as ramune (it's more Japanese), and Taipei takes mango shaved ice instead, which already has a sticker.

### V2 Crafts and keepsakes 手作珍藏

| id | 中文 / English | City | Tier | Topic | Draw | Opens | Question hook |
|---|---|---|---|---|---|---|---|
| `onggi` ★ | 泡菜甕 / Onggi kimchi jar | Seoul | u | craft | A round brown earthenware jar with a shallow domed lid | **B**: the lid lifts, the letter inside | What's fermented in it in winter? |
| `bokjumeoni` | 福袋 / Lucky pouch | Seoul | u | festival | A round silk drawstring pouch, wax red with an ink-blue band and brass knot, no characters | Drawstring fades, then **K**: the letter pops up | Which holiday is it given at? |
| `furin` | 風鈴 / Wind chime | Tokyo | u | craft | A small glass bell with a clapper and a blank hanging paper strip | **F**: the paper strip slides down and becomes the letter | Which season do you hear it? |
| `cricket-gourd` | 蟈蟈葫蘆 / Cricket gourd | Beijing | u | craft | An old-Beijing carved gourd with a fretwork cap, no insect drawn | **C**: the carved cap lifts | What was kept inside it? |
| `diabolo` | 扯鈴 / Diabolo | Taipei | u | toy | The two-cup spinning toy with its two wooden sticks and string | **H**: the cups twist apart at the axle | What are the two sticks for? |
| `bird-cage` | 雀籠 / Songbird cage | Hong Kong | u | craft | A round bamboo cage with a porcelain water cup, no bird | **J**: the little door swings open | Which street is the bird garden on? |
| `beaded-slipper` | 娘惹珠鞋 / Beaded slipper | Singapore | u | craft | A kasut manek with a floral bead pattern | **F**: the letter slides out of the toe | How are the patterns made? |
| `sardine-can` | 葡國沙甸魚罐頭 / Sardine can | Macau | u | souvenir | A colourful Portuguese sardine can, our own pattern, no label (the can is the signature) | **A**: the ring-pull lid rolls back | Which country is it from? |

### V3 Treasures and journeys 珍寶與旅程

| id | 中文 / English | City | Tier | Topic | Draw | Opens | Question hook |
|---|---|---|---|---|---|---|---|
| `gat` ★ | 笠子帽 / Gat hat | Seoul | r | craft | The black horsehair gat with its wide see-through brim, resting on a low wooden stand | **B**: the hat lifts off, the letter rolled on the stand | What's the brim woven from? |
| `najeon-box` | 螺鈿漆盒 / Mother-of-pearl box | Seoul | r | craft | A black lacquer box inlaid with mother-of-pearl flowers (the lacquer is the craft) | **A**: the lid hinges open | What makes the shimmer? |
| `kiriko` | 江戶切子 / Edo cut glass | Tokyo | r | craft | A lidded ink-blue cut-glass jar with clear cut patterns | **B**: the glass lid lifts | Which city is it from? |
| `yatai` | 屋台 / Street food cart | Tokyo | r | transport | A small wooden food cart with a blank noren curtain, a little roof and wheels | **B**: the roof lifts | What is the cloth curtain called? |
| `blue-magpie` | 台灣藍鵲 / Formosan blue magpie | Taipei | r | nature | A ceramic figure of the long-tailed blue magpie | **C**: the back lifts off | How long is its tail? |
| `junk-boat` | 紅帆船 / Red-sail junk | Hong Kong | r | transport | A wooden junk with red battened sails | **A**: the sails fold down | Which harbour? |
| `bumboat` | 駁船 / River bumboat | Singapore | r | transport | A wooden bumboat with painted eyes on the bow and a canopy | **B**: the canopy lifts | What are the eyes for? |
| `street-lamp` | 葡式街燈 / Portuguese street lamp | Macau | r | building | A black cast-iron lamp post as in Taipa Village | **C**: the lantern cap lifts, warm light spills | Which village is it in? |

### S1 Stickers for vessels we already have

Stickers only, no new vessel art: each drawn from the existing approved vessel, closed, with a face. Generic vessels (mixtape, instant camera and so on) wait for Roy.

| City | Stickers |
|---|---|
| Tokyo | `ramen`, `lucky-cat`, `arcade`, `gate-lantern` |
| Seoul | `photo-strip`, `love-padlock`, `palace-pavilion` |
| Beijing | `tanghulu` ★, `opera-mask`, `cloisonne-vase`, `gate-lacquer` |
| Taipei | `teapot`, `bento`, `north-gate` |
| Hong Kong | `rwb-bag`, `dim-sum-steamer`, `postbox`, `phone-booth`, `clock-tower`, `red-bird` |
| Macau | `candy-box`, `pocket-watch`, `senado-fountain` |
| Singapore | `tiffin`, `kamcheng`, `lucky-stars` |
| Bangkok, Kuala Lumpur | `golden-roof`, `twin-towers` |

### Southeast Asia: N1–N5

The full tables (draw, opening, idle, palette notes) are in the issue briefs. In short, two per tier per city:

| City | Common | Uncommon | Rare |
|---|---|---|---|
| Bangkok | coconut-ice-cream, mango-sticky-rice | thai-tea, benjarong | tuk-tuk, floating-market-boat |
| Chiang Mai | khao-soi, sticky-rice-basket | elephant, bo-sang-umbrella | songthaew, silver-bowl |
| Kuala Lumpur | nasi-lemak, teh-tarik | pewter-jar, wau-kite | rumah-kampung, congkak |
| Penang | cendol, assam-laksa | nutmeg, kuih-lapis | clan-jetty-house, funicular |
| Jakarta | martabak, kerupuk-tin | angklung, jamu-bottles | pinisi, joglo |
| Bali | young-coconut, ata-bag | surfboard, rice-terrace | jukung, bali-starling |
| Ho Chi Minh City | banh-mi, phin-coffee | dragon-fruit, che-glass | scooter, basket-boat |
| Hanoi | egg-coffee, pho | banh-chung, non-la | flower-bicycle, tube-house |
| Manila | halo-halo, taho | capiz-lamp, yoyo | jeepney, carabao |

Care points: no temple, offering or royal imagery (Bangkok, Chiang Mai, Bali), no flags or political symbols (Hanoi, Jakarta), the elephant is a plain figure without regalia, vehicles carry no text or plates, and the dragon fruit uses wax red and plum tints instead of hot pink.

### After V1–V3 and S1: two local vessels per tier in every city

| City | Common | Uncommon | Rare |
|---|---|---|---|
| Tokyo | taiyaki, onigiri | ramune, furin | kiriko, yatai |
| Seoul | gimbap, tteokbokki | onggi, bokjumeoni | gat, najeon-box |
| Beijing | tanghulu, beijing-yogurt | opera-mask, cricket-gourd | cloisonne-vase, copper-hotpot |
| Taipei | bubble-tea, pineapple-cake, mango-ice | bento, teapot, diabolo | hot-air-balloon, sky-lantern, blue-magpie |
| Hong Kong | dim-sum-steamer, rwb-bag, egg-waffle | postbox, bolo-bun, bird-cage | phone-booth, tram, junk-boat |
| Macau | candy-box, egg-tart, almond-cookie | musicbox, rooster, sardine-can | pocket-watch, pedicab, street-lamp |
| Singapore | lucky-stars, tiffin, kopi-bag | mixtape, kamcheng, beaded-slipper | instant-camera, orchid, bumboat |

Pools are only a starting point; the admin page decides. Turning a city's spawns over to its new vessels is part of wiring, not art.

## How each sticker is made

- **The same object as its vessel**, closed, without moving parts, simplified and cute, with the #278 face (two navy dot eyes with highlights, a small smile, wax-red blush). Same colours as the vessel, so a player recognises one from the other.
- Files `design/art/stickers/sticker-<vessel id>.png` and `public/art/stickers/sticker-<vessel id>.webp`, same canvas and checks as #278 (56, 90 and 150 px, bare and with the die-cut rim on paper and wood).
- **Idle pose only.** Happy and sad poses and any frame animation come from the sprite session, so this work doesn't draw them twice.
- Sticker tier: by default the vessel's tier (common grey, uncommon blue, rare yellow; a Landmark vessel's sticker yellow or orange). The sticker plan has the final say.

## How each batch runs

1. Codex draws the test vessel and its sticker, runs all checks and compares them with the approved pairs (pineapple cake, egg tart, bolo bun). Roy is away and has plenty of credit, so it **carries on without waiting** if they match, and opens an art-only draft PR.
2. Then the rest. An item with a real question (IP, palette, sacred or political) is skipped and the question goes in the PR description.
3. Claude reviews each draft PR in comments and Codex fixes what they ask. Roy approves the whole PR in chat; only then does Codex mark it ready and merge after green CI.
4. Batches can run at the same time in separate Codex sessions (own worktree and branch). PRs merge one at a time; each later branch refreshes from main and keeps every approved art file byte-identical.
5. Wiring (catalogue rows, spawn rules, translations, `vesselParts`, crack overlays, sticker catalogue) is separate work after each art merge, the same as RV-W.

## Decisions for Roy (when back)

1. Approve each batch's PR as a whole after Claude's review, or ask for changes.
2. Decided 2026-12-11 (Roy, "Release all suggested"): ramune moves to Tokyo and Taipei gets mango shaved ice; Seoul gets tteokbokki instead of dalgona. Still open: brown earthenware for the onggi.
3. Landmarks for the nine new Southeast Asian cities, and their phrase stickers (a separate sticker-content task).
