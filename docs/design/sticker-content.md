# Sticker content: more stickers, local phrases, and Today's Hunt questions

Claude, 2026-12-11. Status: **draft for Roy.** This adds to the sticker plan in [stickers.md](stickers.md) (PR #277). It changes no rule there: each sticker still has one fixed tier, packs still roll 85 / 12 / 2.7 / 0.3 and then pick a sticker of that tier, and vessels still never come from packs.

Roy's ask (2026-12-11): more stickers per city, including short, friendly local phrases, and reuse the same sticker as the picture for a Today's Hunt question, so playing daily teaches the city's food, places and phrases.

## What changes

1. **Each city grows from 6 to 12 stickers**: the 6 in #278, 2 new things, and 4 **phrase stickers**.
2. **Two kinds of sticker.** A **thing** sticker is what #278 already draws: one local object with a face. A **phrase** sticker is a short everyday phrase people in that city really say, drawn as a small object with a face next to a blank speech bubble. The app writes the phrase in the bubble.
3. **A question can point to a sticker.** A question in the city question pool can name one sticker. The Letter Keeper holds it up when asking the question, or the choices themselves are stickers (see "How the Keeper asks a sticker question"). Today's Hunt picks questions as it does now, so nothing else about the hunt changes.

## Tiers in each city

| Tier | Count | Which |
|---|---|---|
| Grey | 6 | 3 things from #278, 1 new thing, 2 phrases |
| Blue | 3 | 1 thing from #278, 1 new thing, 1 phrase |
| Yellow | 2 | 1 thing from #278, 1 phrase |
| Orange | 1 | The city's Landmark-type icon from #278 (Taipei 101, the tram, St. Paul's, the Merlion fountain) |

Phrases fit tiers the same way things do: everyday words (hello, thanks) are grey, a phrase with a little story is blue, and each city's most charming phrase is yellow. Orange stays the city's icon only. **Packs are being redesigned** (Roy, 2026-12-11: packs aren't one per city; foil colours mark a batch or season). These 24 may ship as their own batch; the sticker plan in #277 decides how batches work. Within a pack nothing else changes: it rolls the tier, then picks any sticker of that tier, thing or phrase. With 6 greys, each grey is a little less likely than before, and the rare ones stay rare.

## The stickers

Romanisation: Hanyu Pinyin for Mandarin, Tâi-lô for Taiwanese Hokkien, Jyutping for Cantonese. The app shows the phrase as written, then the romanisation, the meaning in the app's language, and when you'd say it. Codex checked every phrase against two sources in [docs/review/sticker-phrases.md](../review/sticker-phrases.md) (#293), and Roy approved three changes on 2026-12-11: 食飽未？ for 呷飽未？, 早晨 for Bom dia, and a bubble that says only "Obrigado!". The phrases are still drafts until a native speaker from each city reads them (see "Phrase safety").

Art notes follow [STYLE.md](../../design/art/STYLE.md) section 3 (Stickers): one object, two navy dot eyes with highlights, a small smile and blush, bold silhouette, readable at 56 px.

### Taipei (台北)

| Tier | Sticker | Kind | Art | Text (zh / en) |
|---|---|---|---|---|
| Grey | 牛肉麵 Beef noodles | thing | #278 | |
| Grey | 小籠包 Soup dumplings | thing | #278 | |
| Grey | 鳳梨酥 Pineapple cake | thing | #278 | |
| Grey | **滷肉飯 Braised pork rice** (`lu-rou-fan`) | new thing | A small bowl of rice topped with glossy braised minced pork and half a soy egg | |
| Grey | **讚 zàn** (`phrase-zan`) | phrase | A soup dumpling with sparkly eyes, a brass thumbs-up icon floating beside it | 「讚！」= 很棒！/ "Great!", the word for a thumbs-up |
| Grey | **多謝 to-siā** (`phrase-to-sia`) | phrase, Taiwanese | A small tea cup tipped forward in a bow, a curl of steam | 台語的「謝謝」/ "Thank you" in Taiwanese |
| Blue | 珍珠奶茶 Bubble tea | thing | #278 | |
| Blue | **芒果冰 Mango shaved ice** (`mango-ice`) | new thing | A mound of shaved ice topped with mango cubes in a shallow bowl | |
| Blue | **食飽未？ tsia̍h-pá--buē?** (`phrase-tsiah-pa-bue`) | phrase, Taiwanese | A rice bowl with chopsticks resting on top, smiling | 「吃飽了沒？」，其實是「你好嗎？」/ "Have you eaten?", a warm way to say "How are you?" |
| Yellow | 天燈 Sky lantern | thing | #278 | |
| Yellow | **古錐 kóo-tsui** (`phrase-koo-tsui`) | phrase, Taiwanese | A chubby Taiwan blue magpie chick, big blush | 台語的「可愛」/ "Cute!" in Taiwanese |
| Orange | 台北101 | thing | #278 | |

### Hong Kong (香港)

| Tier | Sticker | Kind | Art | Text (zh / en) |
|---|---|---|---|---|
| Grey | 雞蛋仔 Egg waffle | thing | #278 | |
| Grey | 港式奶茶 Milk tea | thing | #278 | |
| Grey | 蝦餃 Har gow | thing | #278 | |
| Grey | **咖喱魚蛋 Curry fish balls** (`fish-balls`) | new thing | Three golden fish balls on a bamboo skewer, a drip of curry sauce | |
| Grey | **加油 gaa1 jau2** (`phrase-add-oil`) | phrase, Cantonese | A tiny brass oil can with a face, tipping out one golden drop | 「加油！」/ "Add oil!", meaning "You can do it!" (also used in English in Hong Kong) |
| Grey | **唔該 m4 goi1** (`phrase-m-goi`) | phrase, Cantonese | A dim sum teapot with its lid tipped open (the sign for "more tea, please") | 「唔該」= 謝謝（別人幫你做事時）/ "Thanks" for a small service, also "excuse me" |
| Blue | 菠蘿包 Pineapple bun | thing | #278 | |
| Blue | **小巴 Minibus** (`minibus`) | new thing | A cream-and-green public light bus, front three-quarter view, plain panels | |
| Blue | **多謝 do1 ze6** (`phrase-do-ze`) | phrase, Cantonese | A small gift box tied with a wax-red ribbon | 「多謝」= 收到禮物或稱讚時的謝謝 / "Thank you" for a gift or a compliment |
| Yellow | 天星小輪 Harbour ferry | thing | #278 | |
| Yellow | **飲茶 jam2 caa4** (`phrase-yum-cha`) | phrase, Cantonese | Two stacked bamboo steamers beside a little teapot | 「飲茶」= 去吃點心 / "Yum cha": literally "drink tea", meaning going out for dim sum |
| Orange | 叮叮電車 Tram | thing | #278 | |

### Macau (澳門)

| Tier | Sticker | Kind | Art | Text (zh / en) |
|---|---|---|---|---|
| Grey | 杏仁餅 Almond cookie | thing | #278 | |
| Grey | 豬扒包 Pork chop bun | thing | #278 | |
| Grey | 葡國雞 Portuguese rooster | thing | #278 | |
| Grey | **木糠布甸 Serradura** (`serradura`) | new thing | A small glass cup of layered cream and biscuit crumbs | |
| Grey | **Obrigado!** (`phrase-obrigado`) | phrase, Macau Portuguese | The Portuguese rooster dipping its head in a bow | 葡萄牙語的「謝謝」（女生說 obrigada）/ "Thank you" in Portuguese (women say obrigada). The bubble says only "Obrigado!" |
| Grey | **早晨 zou2 san4** (`phrase-zou-san`) | phrase, Cantonese | A smiling morning sun rising over a strip of black-and-white wave pavement (drawn in #293 as `phrase-bom-dia`; rename the files) | 「早晨」= 早安 / "Good morning" |
| Blue | 葡式蛋撻 Egg tart | thing | #278 | |
| Blue | **葡式瓷磚 Azulejo tile** (`azulejo`) | new thing | One square blue-and-white painted tile with a simple flower pattern and a face | |
| Blue | **好正 hou2 zeng3** (`phrase-hou-zeng`) | phrase, Cantonese | A pork chop bun with sparkly star eyes | 「好正！」= 太棒了、很好吃 / "Awesome!" or "So good!" |
| Yellow | 三輪車 Pedicab | thing | #278 | |
| Yellow | **Saudade** (`phrase-saudade`) | phrase, Macau Portuguese | A sealed letter with a wax-red seal, gazing at a small lighthouse | 葡萄牙語：對遠方的人或地方的思念 / Portuguese: a longing for someone or somewhere you love |
| Orange | 大三巴 Ruins of St. Paul's | thing | #278 | |

### Singapore (新加坡)

| Tier | Sticker | Kind | Art | Text (zh / en) |
|---|---|---|---|---|
| Grey | 咖椰吐司 Kaya toast | thing | #278 | |
| Grey | 紅豆冰 Ice kacang | thing | #278 | |
| Grey | 辣椒螃蟹 Chilli crab | thing | #278 | |
| Grey | **海南雞飯 Chicken rice** (`chicken-rice`) | new thing | A plate of sliced poached chicken on a dome of rice, a small dish of chilli | |
| Grey | **Can lah!** (`phrase-can-lah`) | phrase, Singlish | A kaya toast with a brass OK-hand icon beside it | 「可以啦！」/ "Sure, can do!" |
| Grey | **Shiok!** (`phrase-shiok`) | phrase, Singlish | A steaming bowl of laksa with happy closed eyes | 「太爽了！好好吃！」/ "So good!", often about food |
| Blue | 榴槤 Durian | thing | #278 | |
| Blue | **Kopi** (`kopi`) | new thing | A thick white kopitiam cup and saucer of coffee | |
| Blue | **Terima kasih** (`phrase-terima-kasih`) | phrase, Malay | An orchid bud dipping in a bow | 馬來語的「謝謝」/ "Thank you" in Malay |
| Yellow | 胡姬花 Orchid | thing | #278 | |
| Yellow | **Chope!** (`phrase-chope`) | phrase, Singlish | A small tissue packet sitting proudly on a round hawker-centre table | 「佔位！」：在小販中心用一包紙巾留位 / "Chope!": saving a hawker-centre seat with a packet of tissues |
| Orange | 魚尾獅 Merlion fountain | thing | #278 | |

## Phrase stickers: how the lettering works

- **Codex draws the object and a blank cream speech bubble.** No letters in the art, as STYLE.md already requires.
- **The app writes the phrase in the bubble**, in LXGW WenKai TC (the handwriting font) for Chinese and a matching hand font for Latin, sized to fit. The bubble's text box is measured in the art manifest, as the pack's blank fields are.
- Why: generated lettering often gets characters wrong, especially Chinese, and a typo would mean redrawing. In code, the words are exact and can be fixed without new art.
- The sticker shows only the phrase. The romanisation, meaning and when to say it show in the Sticker book and on the question card.

## How a sticker links to questions

**Data (one new field):** each question in the city question pool can name **one sticker** from the same city (`sticker_id`, optional), next to the `vessel` field it already has. A question needs nothing else new: it still has a place within 1.5 km of the city's Landmark, a prompt, choices, a secret answer, a source and a checked date.

**Which quest types use stickers:**

| Quest type | Uses a sticker? | Example |
|---|---|---|
| Question | **Yes**, thing or phrase | "Besides pineapple, what's often mixed into pineapple cake filling?" with the pineapple cake sticker |
| Guess the price | **Yes**, thing only | "How much is a pineapple cake at this shop?" with the pineapple cake sticker |
| Arrive, Catch, Landmark | No | |

**Phrase questions still have a place**: where you'd say it. The "唔該" question sits at a dim sum restaurant, "Chope!" at a hawker centre, "早晨" on Senado Square. So Today's Hunt still drops its pins at real places, and HL-C4's place rule doesn't change.

## How the Keeper asks a sticker question

**The Letter Keeper always asks.** Roy (2026-12-11): every Question and Guess the price quest is asked by the same NPC, the Letter Keeper, in a speech bubble, like Duolingo. That holds everywhere: Today's Hunt (which already does it), City Hunts, private hunts and Trails. A quest's pin picture stays on the map. It's no longer the question's picture.

**The sticker is part of the question.** Roy: for stickers of things (food, buildings), "use it as part of the question, and it's more interactive and fun for user". There are two forms:

| Form | What the player sees | Used for | Data |
|---|---|---|---|
| **A. Sticker in the bubble** | The Keeper holds up the sticker and asks about it: "What's tucked inside this bun?" For a phrase, the sticker shows with its words lettered in: "What does this mean?" | Every question linked to a sticker, and every sticker Guess the price ("How much is this at Chui Heong?") | No change. The quest already carries `sticker`. |
| **B. Pick the sticker** | The Keeper asks, and the three choices are stickers with no names. Tap the right one: "Which one is Macau's pork chop bun?", "The waiter tops up your tea. Which do you say?" | One new question per sticker, things and phrases | Each choice can carry a `sticker` |

**Form A rules**
- The prompt points at the sticker with "this" or "this …", so the picture matters: "What's inside this bun?" rather than repeating the name. A question about something beside the sticker (the Pingxi Line for the sky lantern, the Star Ferry's harbour) still shows its sticker and keeps naming what it asks about.
- The 96 approved questions keep their facts, choices and answers. Only the wording changes where "this" reads naturally.

**Form B rules**
- Three choices. Each is a sticker from the **same city's catalogue**, either kind. Each choice also keeps its zh and en text, which shows under the picture only after answering. Screen readers read the text.
- Thing questions ask either which one it is ("Which one is Macau's pork chop bun?") or a fact that picks one out ("Which of these has winter melon in its filling?"). The wrong choices are other real stickers from that city, so the player learns those too.
- Phrase questions give a moment and three phrase stickers ("You bump into a friend at 8 am. Which do you say?" 早晨 / 唔該 / 多謝). The app letters each bubble, as on the sticker.
- Choices may show stickers the player doesn't own yet. That's fine: it's a peek at what packs hold, and answering still never gives a sticker.
- Not used for Guess the price.

**After answering** (both forms): the right choice turns ink blue (#297), and the card shows the sticker's name and meaning (for a phrase: the phrase, its romanisation and its meaning). That's the learning moment.

**Sample questions** (Codex writes and sources the real ones; two per sticker):

| City | Sticker | Question | Answer |
|---|---|---|---|
| Taipei | Pineapple cake | Besides pineapple, what's often added to the filling? | Winter melon |
| Taipei | 食飽未？ | A grandma asks you "tsia̍h-pá--buē?". What does she mean? | "How are you?" (literally "Have you eaten?") |
| Hong Kong | 唔該 / 多謝 | The waiter tops up your tea. Which do you say? | 唔該 m4 goi1 |
| Hong Kong | 加油 | Your friend has an exam tomorrow. What do you say? | 加油 gaa1 jau2 ("Add oil!") |
| Macau | Serradura | What does "serradura" mean in Portuguese? | Sawdust (from the crumbled biscuit) |
| Macau | Obrigado | A woman thanks you in Portuguese. She says… | Obrigada |
| Singapore | Chope! | A packet of tissues on a hawker-centre table means… | Someone has saved that seat |
| Singapore | Kopi | You order "kopi O". What comes? | Black coffee with sugar |

## Phrase safety

A phrase sticker must be:
- an everyday phrase a local would say to a visitor, a child or a grandparent;
- friendly in every reading. No swearing or crude words, even mild or "affectionate" ones (so no *walao*, *diu* or *kan*), no slurs, no jokes about any group, nothing romantic or sexual;
- **not political or religious**: no slogans, no protest phrases, no blessings tied to a religion. A word that is everyday on its own (加油) is fine; the sticker never adds anything to it (no place or group name);
- correct in its own city: Hong Kong and Macau Cantonese, Taiwanese Mandarin or Hokkien, Singapore Singlish or Malay.

Who checks:
1. **Claude** drafts the list (this doc).
2. **Codex** checks each phrase, romanisation and meaning against two sources (a dictionary such as the Ministry of Education's Taiwanese dictionary, CUHK or words.hk for Cantonese, Priberam for Portuguese, DBP for Malay, plus a tourism board or government page) and records them like the question pool's sources.
3. **A native speaker from each city** reads the list. Roy picks them (for example his Macau friend).
4. **Roy** approves. Nothing is published before that.

Macanese Patuá phrases are left out until we have a Patuá speaker to check them.

## First art batch (test)

Three stickers, then stop for Roy's art review:
1. **加油 Add oil** (Hong Kong, phrase): the oil can and blank bubble. Roy's own example, and it tests whether a phrase sticker reads at 56 px.
2. **滷肉飯 Braised pork rice** (Taipei, thing).
3. **木糠布甸 Serradura** (Macau, thing).

The review sheet also shows 加油 with the phrase lettered in by script in the measured bubble, so Roy sees how the app will look. After Roy's OK, the other 21.

## What Codex builds

1. **Art:** the 24 new stickers (test batch first), in #278's style and files (`stickers/sticker-<id>.png`, WebP in `public/art/stickers/`), with each phrase bubble's text box measured in the art manifest.
2. **Catalogue:** keep #283's key (`city_id`, `vessel_id`) as it is. That column has no link to the vessels table, so it just holds the sticker's name (for example `phrase-add-oil`). Add one `kind` column (`thing` or `phrase`), then add the 24 new stickers with their tiers.
3. **Question pool link:** an optional `sticker_id` on each pool question (same city), returned on the quest object so the card can show it; the admin pool's create and update calls accept it.
4. **Questions:** two sourced questions per sticker per city (done in #295, 96 drafts), saved as **draft** until the phrase checks and Roy's OK. Then, in a follow-up: reword those 96 to point at the sticker (form A), and add one form B question per sticker (48 more), with choices carrying `sticker`.
5. **Phrase sources:** for each phrase, the two sources and the date checked.
6. **Sticker choices:** a question choice may carry an optional `sticker` (same city's catalogue). Admin save keeps it; quest payloads return it.

## What Claude builds later

The sticker names, phrases, romanisation and meanings in the app's translation files; the phrase lettering on stickers; the Letter Keeper asking every question (with the sticker in its bubble), sticker choices, and the meaning line after answering; and the sticker picker in the admin question pool. These go to the sticker and Today's Hunt UI sessions after Roy approves.

## Later: question topics and a city knowledge base

Roy (2026-12-11): "we should label the question for the pool which one is about food, building and we should build a basic knowlege base about a city so we can build vessel(its sticker version) which can be reused in many ways, but now we don't have time for a big chnage, can you plan this for future". **Not built now.** This section is the plan for later.

### 1. Topics on questions

**A fixed list of seven topics:**

| Topic | 中文 | Examples |
|---|---|---|
| `food` | 美食 | egg tart, lu rou fan, chilli crab |
| `drink` | 飲品 | milk tea, kopi, bubble tea |
| `place` | 地標建築 | Taipei 101, St Paul's, azulejo tiles |
| `transport` | 交通 | Star Ferry, ding-ding tram, minibus, pedicab |
| `phrase` | 地道用語 | 早晨, 唔該, Can lah |
| `custom` | 節慶習俗 | sky lanterns, yum cha, Barcelos rooster, chope |
| `nature` | 自然 | Miss Joaquim orchid, durian |

Each question has exactly one topic. The list changes only when Roy decides.

**Where it lives:** a required `topic` on each question pool row. In the admin Questions page it's a dropdown in the form, a small tag on each row, and a filter beside the city filter.

**How it's used:**
- **Today's Hunt balance:** when there's a choice, a day's question avoids the topic of the previous day's question. Same rules otherwise; it's a preference, never a reason to leave a day empty.
- **Filtering:** admins can see what a city is short of ("Macau has 2 transport questions").
- **Choosing the form:** `phrase` questions use phrase stickers. `food`, `drink`, `place` and `transport` questions with a sticker suit form A or form B. The sticker still decides; the topic only suggests.

### 2. A city knowledge base

**One entry per thing a city is known for:** the egg tart, the Star Ferry, 早晨. Each entry has:
- an id (the same short name we already use, for example `egg-tart`, `phrase-zou-san`), its city and its topic;
- zh-Hant and en names, and for phrases the romanisation and when to say it;
- one or two short, checked facts in both languages;
- sources with the date checked;
- links: the vessel (if there is one), the sticker (if there is one) and the questions built from it.

Then one entry feeds everything. Art draws the vessel and its sticker from the entry, question writers start from its facts, and the Sticker book and the after-answer meaning line read its name and fact.

**Smallest version: a reviewed file, not a table.** One file per city in the repo (for example `supabase/seed-data/city-things/macau.json`), built once from what already exists: the sticker catalogue, this doc's tables, `docs/review/sticker-phrases.md` and `docs/review/sticker-questions.md`. Codex and Claude edit it in PRs, as the question pool seed is edited today. No database change.

**How today's data maps onto it, with no big migration:**
- **Sticker catalogue:** its key `(city_id, vessel_id)` already holds the thing's short name, so each catalogue row *is* an entry id. Nothing is renamed.
- **Question pool:** `sticker_id` already points at an entry. A question about a thing with no sticker yet can point at the entry later by the same key.
- **Vessels:** the entry records the vessel id where one exists (`bubble-tea`, `egg-tart`), with the same short name.

**When the file is no longer enough** (admins want to edit it in the app): load it into a `city_things` table with the same `(city, id)` key, and point the sticker catalogue and `question_pool.sticker_id` at it with a foreign key. The keys don't change, so no data moves.

### 3. Order

1. **Now, at no cost:**
   - Codex adds a topic column to the 144 drafts in `docs/review/sticker-questions.md` while it's reworking them.
   - The new vessel and sticker art batches tag each item with a topic. That's already started in "Codex art: new vessels and their stickers".
2. **Small change, when there's time:** a `topic` column on the question pool, filled from the review doc and the existing pool. The admin dropdown, tag and filter come with it, and the Today's Hunt preference is one rule in the scheduler.
3. **Knowledge base file:** one per city, built from what exists, and used as the starting point for every new vessel, sticker and question.
4. **Table:** only when admins need to edit entries in the app. Same keys, plus foreign keys from the catalogue and the pool.
