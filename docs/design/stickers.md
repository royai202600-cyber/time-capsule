# Stickers (貼紙)

Status: draft for Roy to try. Demo: [stickers.html](demos/stickers.html). Art: Codex draft PR #278 (24 stickers, the gold coin and the Taipei pack). Screens: PR #285, behind a switch that is off. Public capsules stay until Roy approves this plan.

Everything marked **New** doesn't exist in the app today. Everything else is named as it is in the app.

## Why

On 2026-12-05 Roy decided to remove public capsules, because moderating strangers' text is too hard. Stickers replace them: you still leave something at a Waypost for whoever comes by, but it has no text, so there's nothing to moderate.

The idea comes from kepigame's シールあつめ (play earns coins, coins buy packs, you stick what you get). We don't copy it: stickers use our own rarity colours, currency rules and screens. There's no market and no trading.

## The rules

1. **Stickers (New).** Each city has a series of six stickers: things the city is known for, each with a face, drawn by Codex in our style. #278 has all 24 for Taipei, Hong Kong, Macau and Singapore, and the demo uses them.
   **Each sticker has one fixed tier** (Roy, 2026-12-11): a sticker is grey, blue, yellow or orange forever. Every city has three grey, one blue, one yellow and one orange:
   - Taipei: grey beef noodles, soup dumplings, pineapple cake; blue bubble tea; yellow sky lantern; orange Taipei 101.
   - Hong Kong: grey egg waffle, milk tea, har gow; blue pineapple bun; yellow Star Ferry; orange Ding-ding tram.
   - Macau: grey almond cookie, pork chop bun, Portuguese rooster; blue egg tart; yellow pedicab; orange Ruins of St. Paul's.
   - Singapore: grey kaya toast, ice kacang, chilli crab; blue durian; yellow orchid; orange Merlion.
2. **Rarity: our game's colours, with sticker effects.** Grey, blue, yellow and orange, as for elites and loot boxes (Roy, 2026-12-06). The colour shows on the sticker's box (in the Shop odds, the opening, the tray and My stickers). Each tier also has its own effect, drawn in code, with no glow:
   - Grey: the plain white die-cut edge.
   - Blue: glitter, a bright shine stripe that sweeps across the sticker from left to right, over and over. Blue, yellow and orange all have it.
   - Yellow: glitter plus a rainbow edge, as in Roy's reference: a soft pastel holographic band just outside the white edge, its colours changing around the outline.
   - Orange: glitter plus a thicker rainbow edge, plus small glowing yellow four-point sparkles that twinkle around the sticker (Roy chose this over a brass outer line and holographic foil). It's the same size as every other tier, and its box is the same size as every other box.
   Orange is new to the code: its box colour `#FCEBDD`/`#C27030` is a proposal. Proposed odds for each sticker in a pack: grey 85%, blue 12%, yellow 2.7%, orange 0.3%. The odds pick the tier, then one sticker of that tier, so the rarer stickers are the rarer pulls.
3. **Gold coins (金幣, New)**, a second currency next to wax balls (Roy, 2026-12-06).
   - Earned in play: Today's Hunt 40 (plus its wax balls), a Landmark win 60, a Corrupted Capsule restored 10 (plus its 3 copies), a Waypost spin 5 (plus its 10 wax balls). The amounts are proposals.
   - Spent only on sticker packs. Coins never buy wax balls. Coins can't be bought with money for now.
   - The coin is a real gold coin in our style, drawn by Codex in #278 (`public/art/coins/coin-gold.webp`); the demo uses it.
4. **Sticker packs (貼紙包, New) in the Sticker book.** One pack per city, 100 coins, 3 stickers from that city's series. The Packs tab shows the city packs in a row you swipe, with the odds under them. The vessel Shop's brand and numbered vessels stay as they are, and **vessels never come from packs** (Roy chose this): you still get them by restoring Corrupted Capsules, winning Landmarks and brand editions.
   - The pack is drawn by Codex in our style (#278): an upright, front-on foil pouch (no tilt) with crimped zigzag ends, a puffy pastel body with sparkles, a cream ribbon banner, a round window with an engraved brass frame, a domed brass badge and a cream city tag. One colour per city; Taipei is mint to sky blue. The art has no lettering: the app writes 時光膠囊貼紙, ×3 and the city name and puts the city's sticker in the window, at the positions in the art manifest. It sways while waiting. A tap shakes it, the top strip tears off from right to left, and the three stickers come out in three boxes of the same size, coloured by rarity, with NEW on stickers you didn't have.
5. **Sticker book (貼紙簿, New), in place of Passport** (Roy, 2026-12-11). The dock's first button opens it instead of Passport. It looks like the Passport book: an ink cover with a brass title and how many you've found, over a cream page with the paper texture. It has two tabs, **My stickers** and **Packs**. My stickers is an album page per city: each sticker has a numbered spot; one you've found sits on it a little tilted with its name, tier and ×n; one you haven't is an empty spot with a faint outline. Duplicates only add to ×n. Earned Passport stamps stay in the database but aren't shown. You don't stick stickers into the book: they're used on a Waypost sticker board (7) and in a capsule (8).
6. **No level up.** A sticker never changes tier. Duplicates are for sticking on more Wayposts and in more capsules.
7. **Waypost sticker board (New, replaces the capsule rack).**
   - After a Waypost spin the doors open onto a wooden board instead of today's capsule rack.
   - Everyone's stickers sit where they were placed, tilted, with the placer's profile picture small at the corner.
   - **Stick a sticker here** is the wax-red button, where Leave a capsule here is today. Pick a sticker, drag and turn it on the board, then Stick it. It uses up that copy.
   - One sticker per player per Waypost. Sticking a new one replaces yours.
   - Tap someone's sticker to see who placed it and when.
8. **Stickers in a capsule (New).** Create step 2 (內容 / Letter) gets a **貼紙 / Stickers** button next to 文字, 錄音, 相片, 手寫 and 預言. Up to 5 stickers, stuck, dragged, turned and peeled as on a page. It works for a capsule to a friend or to future you, and for your own page of a group capsule (集體). Each one uses a copy. They're sealed with the capsule, so the recipient only sees them when it opens.
9. **No trading.** There's no selling to other people, no trading and no ranking. People see your stickers on Wayposts, or in a capsule you send them.

## What happens to public capsules

| Public capsules today | Stickers |
|---|---|
| Leave a capsule here | Stick a sticker here |
| Capsule rack with filters | Sticker board |
| Sender's profile picture on the bottle | Placer's profile picture on the sticker |
| Text, question lock, time tags | Removed (no text) |
| Report and admin rack contents | Not needed: every sticker is ours |
| "N capsules here" when out of reach | "N stickers here" |
| Create step 1's 給路過的人 recipient | Removed |

Removing public capsules is a separate step after this plan is approved. Existing public capsules need a decision then: deliver them to their openers, or delete them.

## Questions for Roy

1. Are the coin amounts and the pack price (100) right?
2. When a capsule with stickers is opened, does the recipient get copies of those stickers in My stickers, or do they stay in the capsule only?
3. Board size: keep only the newest 30 stickers on a Waypost, or no limit?
4. Are the rarity odds right?

## Art

- #278 has all 24 stickers, the gold coin and the Taipei pack (body and tear strip). The demo uses all of them.
- Still to draw: the Hong Kong, Macau and Singapore pack colours once Roy approves Taipei. Until then the demo shows the Taipei pack for every city.
- Rules: [STYLE.md](../../design/art/STYLE.md) section 3 (stickers and pack, added in #278).

## Who does what (after approval)

- **Claude (UI):** the coin counter, the Sticker book (My stickers and Packs, with Codex's pack art and the text and sticker placed in code), pack opening, the Waypost board, stickers in Create step 2 and on the opened capsule.
- **Codex:** coins (balance, earning, spending), sticker catalogue with each sticker's tier, ownership, buying packs, board placement, stickers sealed in capsules, removing public capsules, and the art.
