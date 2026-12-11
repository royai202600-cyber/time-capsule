# Vessels and their stickers

Status: plan by Claude while Roy is out (2026-12-10). Roy approves the art; nothing here is built yet. Briefs: [#279](https://github.com/royai202600-cyber/time-capsule/issues/279) (unlimited sending), [#280](https://github.com/royai202600-cyber/time-capsule/issues/280) (stickers). Sticker rules: `docs/design/stickers.md` in PR #277.

## One object, two forms (Roy, 2026-12-10)

| | Vessel | Its sticker |
|---|---|---|
| Looks | Precious, line-drawn, brass details (as today) | Cute, the same object with a face, white die-cut edge |
| Used for | Sending capsules (unlimited once owned) and, later, levelling up the city (copies) | Hunt questions, Waypost sticker boards |
| Moves | Opens (lids, hinges) | Has a few poses, like a sprite: it reacts to what you do |
| You get it by | Catching it, a Landmark win, the Shop | Sticker packs (gold coins) |

The sticker is what makes questions exciting: the Letter Keeper asks, and the sticker the question is about sits on the card and reacts. It bounces while you think, cheers when you're right, and droops when you're wrong.

## The sprite: three poses, moved in code

SpriteCast (github.com/Sunghwan0112/spritecast) makes full frame-by-frame sprite sheets with an image model. That's a lot of art per sticker (3 moods × 6 frames × every vessel). Start lighter and keep the option:

- **Three drawn poses per sticker:** `idle` (calm, eyes open), `happy` (eyes closed in a smile, arms or body up), `sad` (eyes down, a sweat drop). The same canvas, size and feet line, so swapping poses doesn't jump.
- **Motion in code, shared by every sticker:** idle breathing and bob, a squash-and-jump with sparkles for happy, a small droop and shake for sad. Written once.
- If Roy wants more after trying it, Codex can add real frames later (for example 4 frames for happy) without changing the screens.

## Which stickers, and in what order

A city's stickers are its catchable vessels (the original three plus the regional three, by rarity) and its Landmark vessels.

| City | Common | Uncommon | Rare | Landmark vessels |
|---|---|---|---|---|
| Taipei | bubble-tea, pineapple-cake | bento, teapot | hot-air-balloon, sky-lantern | bamboo-tower (Taipei 101), north-gate |
| Hong Kong | dim-sum-steamer, rwb-bag | postbox, bolo-bun | phone-booth, tram | red-bird (HKUST) and the city's other Landmark vessels |
| Macau | candy-box, egg-tart | musicbox, rooster | pocket-watch, pedicab | senado-fountain, Guia lighthouse |
| Singapore | lucky-stars, tiffin | mixtape, kamcheng | instant-camera, orchid | durian (Esplanade) |
| Beijing | tanghulu | opera-mask | cloisonne-vase | the Meridian Gate vessel |

Codex confirms the exact sets from the spawn rules and Landmark settings. The rarity pairs shown are approximate: the original and regional vessels each have one common, one uncommon and one rare.

**Order:**
1. **Test: bubble-tea in three poses.** Roy approves the look and the poses.
2. **Taipei: all 8.** We play Today's Hunt in Taipei with them before drawing more.
3. **Hong Kong, Macau, Singapore.** Then Beijing, Tokyo and Seoul when Roy publishes those cities.

The #278 stickers that already are vessels are redrawn only to add the happy and sad poses; their idle art stays.

## A concern for Roy

The three original vessels in each region are generic (Singapore's are lucky stars, a mixtape and an instant camera), so they don't feel like that city in its sticker pack or questions. Options when Roy is back: keep them, leave them out of sticker packs, or swap in local vessels. Until then they're in the list so every catchable vessel has a sticker.

## Where stickers appear

- **Hunt question card:** the Keeper on the left with the question in a speech bubble; the question's sticker (set per question in the pool, see #280) reacts to the answer. A question with no sticker shows the place photo.
- **Waypost sticker board and Shop packs:** as in the sticker plan (#277), using the idle pose.
- **Not stickers:** the dungeon's enemies stay the Corrupted vessels (dark layer and cracks). You fight the vessel and collect the cute one.
