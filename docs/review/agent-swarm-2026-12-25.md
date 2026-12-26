# Agent swarm, 2026-12-25

Branch `claude/swarm-improvements`, local only. Nothing is pushed, merged or deployed. No database change.
18 Haiku agents looked; Claude checked each finding in the code or by measuring, then built the good ones.

## What changed

**Speed**
- The website waited for 17.5 MB of Chinese fonts before showing anything. The fonts are now cut into 79 pieces and a page loads only the ones it needs: 0.85 MB on the first screen, and the text shows at once.
- The 2 MB music file loads on the first tap. The first screen is now 2.8 MB in all, sounds and pictures included.
- `mobile/scripts/web-fonts.py` makes the pieces. Run it again after adding text with rare characters.

**The city looks more like the city**
- First-person view: tiled walls, window grilles, air conditioners, shopfronts, hanging signs and glass towers. All of it is drawn by code on the building shapes we already load, so there is nothing extra to download and the frame rate is unchanged on this Mac (60 a second). It works in every city we have tiles for.
- Map: houses have different quiet colours and heights, towers are blue glass, and street names show when you zoom in. The city level-up colours are unchanged.

![First-person view, before (top) and after](agent-swarm/street-before-after.jpg)
![Map, before (top) and after](agent-swarm/map-before-after.jpg)

**Three quest kinds, one set of words**
- Players see 抵達 / Arrival, 問答 / Question and 遊戲 / Game. Organizers still pick from the five types underneath, so no data changes.
- Sticker tiers are 普通 / Normal (grey), 魔法 / Magic (blue), 稀有 / Rare (yellow) and 傳說 / Legend (orange), with clearer colours.

**Bugs fixed**
- A hunt with friends could end without its reward if the connection dropped, with no message. There is now a Try again button.
- A failed load could show an empty memory page, and saving it would have replaced the page already written.
- Today's Hunt said "nothing today" when it had only failed to load. It now has Try again.
- A slow answer from the server could put a city's old level back on screen after a level-up.

**Motion and sharing**
- Coins and points count up, leaderboard rows come in one after another, and the answer bar slides without a wobble. All of it stands still under Reduce Motion.
- A shared link now shows a picture and a description. A friend's hunt link says which city it is for on the sign-in screen.

**Tidying**: small brass text is darker and readable, error messages use the app's fonts, buttons react to a press, and unused screens and code are gone.

## How it was checked
- TypeScript passes. 410 tests pass, 10 are skipped as before.
- A full Today's Hunt was played in Chinese at 375 px with sample data: lesson, question, price, dungeon with cards, chest and leaderboard. No errors.
- Home and stickers were opened in both languages. Reduce Motion was only checked on Home.
- **Not checked:** a real phone, Expo Go, a signed-in account, the shared-link preview in a chat app, and the four connection fixes with a real dropped connection.

## The map at scale
1. **Done:** draw detail by code on free OpenStreetMap shapes.
2. **Next, if wanted:** put real roof and wall colours from Overture Maps into our tiles where it has them. Coverage in Taipei still needs checking.
3. **Later:** a hand-made 3D model for each Landmark only.

Google Street View and Google's 3D city are not a fit: their content can't be kept or redrawn in our own map.

## Questions, data and real learning
Today the app stores that a lesson was finished, but not whether the answer was right. So missed words never come back and nobody can see progress. The words and lessons are still drafts waiting for a Taiwanese reader. Proposed for Codex, in this order:
1. **Save each answer:** player, word, right or wrong, time. Check the answer on the server.
2. **Bring words back** after 1, 3, 7, 14 and 30 days; a miss goes back to 1 day. A word counts as known after three right answers in a row. Today's lesson picks a due word first.
3. **Show one number:** "words you know", per city.
4. **Collect questions** from sources we may reuse: Wikidata (free), OpenStreetMap (credit), Wikimedia Commons photos (licence per photo) and Taiwan open data (credit). A script drafts them and rejects ones with no source, two right answers or a duplicate. A local reader approves the rest.
5. **More questions:** by the agents' count, a city starts repeating after about 21 to 25 days.
6. The first-catch bonus resets at midnight UTC, which is 8 am in Taipei. It should use the city's own day.

7. **Font caching:** browsers ask the server again about each font piece on every visit. A cache rule in `vercel.json` would avoid that.

## The agents
18 hired. Three cut:
- **Motion research:** quotes it hadn't checked and a wrong claim about browsers.
- **Open data:** quiz questions like "what is the latitude of…". Its licence facts were kept.
- **What Taipei looks like:** none of its 6 Google Maps screenshots were usable. Its 12 Wikimedia photos were.

Best: **speed** (found the fonts), **broken screens** (found the real bugs) and **sharing** (corrected its own mistake). The first two also reviewed the finished work. They found three small mistakes, now fixed.

No online talk had a transcript good enough to quote.

## For Roy to decide
1. Right answers are blue in the app. You once asked for green. Which one?
2. A shared hunt link makes whoever signs in with it your friend. That suits a chat, but in a public post strangers would be added too.
3. The map credit on Home sits partly behind the dock buttons. OpenStreetMap asks for it to be visible.
