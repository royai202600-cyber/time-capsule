# Fight system: troop fights, dungeons and raids

Status: **live.** F1–F5 shipped on 2026-12-04: troop fights, the Today's Hunt dungeon with gates and cards, the Landmark raid and elite Corrupted Capsules on Journey.

This builds on the live dodge fight (`docs/design/dodge-fight.md`, DF3). The rules there still hold unless this page says otherwise. The source was Roy's brainstorm demo (round 2 with Claude's rounds 3–3e), removed once every release was live.

**Who does what:** Claude plans, designs and builds every fight screen. Codex does the backend, the art, merging and release.

## The idea in one paragraph

Every fight uses the same screen, the same controls (drag between three lanes, flick up to jump) and the same attacks players already know. We add only three things, and each one is learned in one place before it shows up anywhere else:

1. **Lanes matter.** Your ball hits the first enemy in your lane. Small troops can stand beside the capsule.
2. **Elites.** A glowing capsule with one or two skills.
3. **Gates and cards.** Glass gates slide across the field and change your ball, and between stages you pick one of three cards.

| Fight type | Where | What's in it | New idea it teaches |
|---|---|---|---|
| **Troop fight** | Tap a Corrupted Capsule on Journey | The capsule, sometimes with 1–2 Wax Crabs | Lanes |
| **Dungeon** | The catch quest pin in Today's Hunt | 3 stages in a row, health carried over, ends with a yellow elite | Elites, gates and cards |
| **Raid** | A Landmark fight | One big Landmark boss, gates throughout, two card picks | It uses all of the above, so it is hard |

City Hunt and private hunt catch quests count Journey catches, so they get troop fights automatically.

## The field (hidden rows)

- The field has **3 lanes × 4 rows**. Row 0 is the player's row at the bottom. **Row 1** (the front row) holds only gates, and later other field items. **Rows 2 and 3** (the back rows) are where enemies stand. Players never see the rows. They only see troops standing nearer or further away.
- Lanes are at 20 / 50 / 80% of the stage width, and the ground is at 86% of the height (unchanged).
- **Enemy sizes** follow the demo's round 3e: a lone enemy or an elite is 0.46 of the arena width. In a formation, the near row is 0.38 and the far row is 0.34. Back rows draw behind front rows. Summoned troops use the size of the row they land in. Roy left the size to Claude (2026-12-04): 0.46 keeps a lone enemy easy to hit and reads well at 375 px; no enemy is ever drawn narrower than 0.30 of the arena width, so each one fills most of its lane.
- **1–3 enemies per fight, never more.** A formation puts one enemy in each lane, and never all of them in the same row. A summon never takes the field above 3.

## Throwing and targets

- A ball still leaves every 1.0 s (first at 0.8 s) on the approved lob. The throw pose, spin and shrink are unchanged.
- **A ball goes to the first enemy in your lane**: the nearer row first.
- **You always throw.** If your lane is empty, the ball flies on and misses, as in the demo. Moving under an enemy is the skill; there is no extra rule for it (Roy, 2026-12-04). On Journey and at Landmarks a missed ball is still a spent ball.
- **A lone enemy** stands in the middle lane, as in the demo. You throw from the middle and step aside to dodge. This brings back the original "stand to attack, move to stay safe" tension without the old power gathering.

## Troops

- **Generic troops** are the ordinary enemies. The **Wax Crab** is the first (`public/art/game/troops/wax-crab.webp` plus its crack layer, draft PR #228). Codex will draw more later.
- **Named vessels** (bubble tea, egg tart, rooster…) are the Corrupted Capsules themselves and the elites. Players tell them apart from troops at a glance.
- **Cracks** show on capsules, troops, elites and bosses, and grow as health drops. Never on UI such as gates.
- **Troop health:** a summoned or minion crab has 2 HP. A crab in a dungeon pair has 5 HP. Formation troops have 3 HP in the near row and 4 in the far row. Roy asked for easier troops on 2026-12-04, because a ball only hits what is in front of you and every extra enemy costs time to line up; the demo's 3 / 7 / 4–6 were too slow. A Journey fight's total health is unchanged: the capsule keeps what the crabs don't take.
- **Health bars** under placed enemies are about half the enemy's width (Roy, 2026-12-04). The lone Landmark capsule keeps its DF3 bar.

### Who shoots

- **A lone enemy, an elite or a raid boss** uses the full attack table from `dodge-fight.md`: shot, double, wave and the all-lanes triple. The triple caps and its last-life rule are unchanged. An elite only starts an attack when nothing else is in the air.
- **A group of 2–3 ordinary troops takes turns.** Each fires one aimed shot from its own spot: 0.85 s warning, 0.7 s flight, and the next shot 0.95–1.45 s later. In a dungeon stage, a group with no elite now and then fires a wave instead (22%, only when nothing else is in the air), and a troop left alone uses the full table. On Journey, crabs only ever fire single aimed shots, also after the capsule falls. **At most 2 lanes are under fire at once**, so there is always an escape. With an elite on the field, the elite takes about half the turns (65% when picked as the source).
- In a troop fight on Journey, the **capsule leads** and uses the full table, including its rare triple. Its crabs only add single aimed shots, under the same 2-lane limit. The 2-lane limit is about stacking: the capsule only attacks when nothing else is in the air, and no crab fires during a capsule double, wave or triple. So the triple is still the one approved "brace" moment (at most once per fight, never on the last life), and it never comes on top of crab shots.
- The warnings (「← 閃開 →」, 「↑ 往上跳！」, 「撐住！」), reticle, striped band, spikes, throw pose and lob are the approved ones and are not restyled.

## Troop fight (Journey)

- **The Corrupted Capsule you tapped is always the leader**, drawn plain with no elite glow, in the middle lane's back row.
- **Crab chance:** common capsules come alone 60% of the time and with 1 crab 40% of the time. Uncommon: alone 40%, 1 crab 40%, 2 crabs 20%. Rare: alone 30%, 1 crab 30%, 2 crabs 40%. Crabs stand in the near back row in the side lanes.
- **Total health stays what it is today** (common 10, uncommon 12, rare 14), split between the capsule and its crabs: each crab takes 3 and the capsule keeps the rest. A rare with 2 crabs is capsule 8 + crab 3 + crab 3. Ball cost per fight, the start stock check and the server's damage check therefore stay exactly as they are.
- **You win when every enemy is down.** If the crabs fled when the capsule broke, players would finish with fewer balls than the fight's health, and the server's check would fail.
- **No gates or cards on Journey.** A troop fight stays a short fight.
- **Elite Corrupted Capsules on the map** (F5; Roy, 2026-12-04, from Diablo Immortal). Now and then a Corrupted Capsule spawns as a blue or yellow elite, at random. Roy's answers (2026-12-04):
  - **Odds:** about 1 in 12 capsules is a blue elite and 1 in 40 a yellow one. When a wave has 4 or more capsules near a player, a yellow sometimes spawns right next to a blue (a pack).
  - **Health:** the dungeon's numbers, whatever the rarity: blue 14, yellow 21. Each point is still one ball.
  - **Reward:** more copies. A blue elite gives 6 copies and a yellow one 9, against a plain catch's 3. XP is unchanged.
  - **The fight:** the elite comes alone, in the middle lane at the lone-enemy size, with the elite look and 1 (blue) or 2 (yellow) random skills. Its Summon can still bring crabs. No gates or cards: a Journey fight stays short. Losing uses one of its 3 tries as usual.
  - **The map pin** keeps the capsule's look and adds a glow in the elite's colour, breathing over 3 s each way (still under Reduce Motion), with a disc in the same colour.
  - More tiers may come later.
- Losing works as today: the capsule breaks free and uses one of its 3 tries.

## Elites (dungeon and raid)

- **An elite is a named vessel with a colour overlay and a glow, and no ring.** The overlay is a 40% tint on the vessel's silhouette, and the glow breathes from 4 px to 9 px over 3 s each way. Reduce Motion uses a still 6 px glow.
- **Two tiers, coloured like rarity:** blue elites have 1 skill and 14 HP. Yellow elites have 2 different skills and 21 HP.
- **Skills** show only in the fight itself, never as icons beside the health bar. There are four. Heal was taken out because it made elites almost impossible to break (Roy, 2026-12-04):

| Skill | What the player sees | Numbers |
|---|---|---|
| Poison | A green patch warns on a lane, then a pool stays there. Standing in it costs a life | First at 2.9 s, then every 5.6 s when the area is free. Warning 0.83 s, pool lasts 2.45 s. The next normal attack waits at least 0.35 s after a pool appears |
| Shield | A glass bubble around the elite that cracks and pops | Soaks 4 damage. The hit that breaks it spends all its damage on the bubble |
| Summon | Up to 2 crabs drop into free spots | Once, at 2.45 s. The field never goes above 3 enemies |
| Haste | Faster warnings and shots, with three short white speed lines trailing the vessel (Roy turned down the red copy, 2026-12-04) | Warning and flight ×0.72, gap after the warning ×0.65 |

## Gates (dungeon and raid)

- **A gate is a field of light held between two dark posts**, like a force field, sliding along row 1 (Roy, 2026-12-04, after an arcade reference he liked). The field has no frame: it is pale in the middle, coloured at its edges and glows outward. ×3 is cyan, ×2 gold and −1 plum. The posts stand taller than the field and clamp its ends with a lip above and below. The label (×2, ×3, −1) is large, white and outlined thickly in dark. A small arrow on each post, in the field's colour, shows which way the ball goes: up through a bonus gate, and back down at you from the −1.
- **Only the field counts.** The field is 0.22 arena widths wide and each post adds 0.05. A ball that hits a post throws a small spark off it with a tick sound and flies on as a normal ball, and the gate stays. So aim for the field on a bonus gate, and a post is a safe way past the −1.
- **They move like Pong:** they slide in from the left at a steady speed and bounce hard off each side with a squash. After 4 bounces they leave on the right. Only one gate is on the field at a time. The first comes 1.4–3.3 s into a fight, and the next 1.2–2.6 s after one leaves.
- **A ball through the field uses the gate up:** a bright white bloom spreads from the middle of the field and washes over the whole gate, label included, for a moment. Behind it a ring in the gate's colour spreads out with 8 short sparks, the gate pops, and its value floats up larger above the bloom so it can still be read. The gate fades in 0.45 s. A bonus gate plays a rising note; the −1 gate shows a plum ring, cracks across its field and plays a thump. Under Reduce Motion the burst is one still flash that fades.

| Gate | Odds | Speed (arena widths per second) | Effect |
|---|---|---|---|
| ×2 | 48% | 0.50 | The ball comes out as 2 balls that fan out. Each goes to a different enemy, or both go to the same one |
| ×3 | 18% | 0.62 | The same, with 3 balls |
| −1 | 34% | 0.34 | The field bounces the ball back down into the lane under the gate, with the usual dashed reticle. You have 0.75 s to step aside or jump |

- Bonus gates move faster than the punishment gate, so a good one takes timing.
- In the dungeon, gates appear in every stage from stage 2, so stage 1 is only troops (Claude's call, 2026-12-04). In a raid, gates appear throughout.

## Skill cards (dungeon and raid)

- **Five cards.** Picking the same card again raises it to Lv2, then Lv3. A card at Lv3 leaves the pool.

| Card | Lv1 | Lv2 | Lv3 |
|---|---|---|---|
| Homing (追蹤球) | A ball with no one in your lane curves to the next lane | Any lane, nearest first, then the front row | Every ball goes to an elite while one is alive |
| Frequent Hit | A throw every 0.76 s | 0.63 s | 0.52 s |
| Hard Hit | +1 damage per ball, added before any gate | +2 | +3 |
| Restore | +1 life at the start of each later stage | +2 | +3 (never above the run's maximum) |
| Shield | Blocks the first hit of each later stage | The first 2 hits | The first 3 hits |

- Homing balls leave straight and bend late. Without Homing, a ball thrown from an empty lane misses.
- **Three cards are dealt one at a time, and one tap picks one** (0.26 s press-in), with no confirm button. The picked card lifts and glows while the others fall away.
- **The cards look like game cards:** a navy face, a brass frame, an icon badge, a name strip and a Lv tab. The name is the only text. Tapping and holding a card shows its one-line effect.
- Cards last for one run (a dungeon or a raid attempt) and are never kept.

## Dungeon (Today's Hunt catch quest)

- **The catch quest pin becomes the dungeon.** The other two pins (arrive, question, price) are unchanged. It is still played from anywhere with free balls, and it still submits one aggregate quest result.
- **3 stages for now** (Roy, 2026-12-04), so the existing 1-2-3 track on the left stays as it is.
  1. **A pair of Wax Crabs** (7 HP each, different lanes and rows). No gates.
  2. **A blue elite** (14 HP, 1 random skill), or a 3-troop formation, chosen at random. Gates on.
  3. **A yellow elite** (21 HP, 2 random skills). Gates on. This stage is always last.
- **A card pick comes after stages 1 and 2**, so a run has 2 picks.
- **Health carries over.** The run starts with 6 lives (the demo's run budget), and Restore and Shield work between stages. Losing every life ends the run: the quest stays open and the next try starts again from stage 1 with no cards.
- **Elite vessels** come from the city's own vessels (its regional set), so each city's dungeon looks like that city. The demo uses a fixed pool of 7.
- **Rewards:** unchanged. A finished run completes the catch quest with its usual points. The demo's loot (8 wax balls, a blue-elite copy, 2 yellow-elite copies) is a placeholder; quest points only for now (Roy, 2026-12-04).

## Raid (Landmark fight)

- **One big Landmark boss**: the Landmark's own vessel, as today, with 40 HP and the admin-set timer (150 s by default). The 「?」 card, timer, ball cost and gold balls are unchanged.
- **The boss uses the Landmark attack table** with its wave-then-shot combo after 50%, and **has 2 elite skills** shown the same way as on elites, picked at random for each attempt for now (Roy, 2026-12-04).
- **Gates run the whole fight.**
- **The boss keeps the Landmark look** (no elite tint or glow); its skills show on it the same way (bubble, haste lines, poison pools, summoned crabs).
- **Two card picks, when the boss drops to 2/3 and to 1/3 health.** Play pauses and three cards are dealt. A card works at once: Shield guards its level in hits from then on, and Restore gives its level in lives back, never above 3. A resumed attempt skips any pick it has already passed. The hosted timer keeps running during the pick, as it already does for a paused hosted attempt, so picks have to be quick. Picks last for that attempt only.
- **Losing works as today** (out of lives or out of time ends the attempt).

## What the server checks and stores

Fights stay played on the device. The server only checks the start and the finish (the dodge fight decision of 2026-11-20).

| Fight | Start | Finish | Change needed |
|---|---|---|---|
| Elite troop fight (F5) | `corrupted_fight_start` returns 14 or 21 for an elite spawn | `corrupted_fight_finish` as today; a win gives 6 or 9 copies | `game_nearby` returns `tier` per spawn (0, 1 or 2). Elite spawning with packs, elite health and copies: one migration |
| Troop fight | `corrupted_fight_start` as today. The fight's total health is still 10 / 12 / 14 | `corrupted_fight_finish` as today: balls spent cover the total health (misses only add balls, so this still holds), at least 0.8 s per ball, the usual location, speed and receipt checks | **None.** The device splits the health between the capsule and its crabs. Codex should confirm that no check depends on a single enemy |
| Dungeon | None (Today's Hunt) | The aggregate catch-quest result, as today | **None** (rewards stay the quest's usual points) |
| Raid | `landmark_start` as today | `landmark_finish`. Gates and Hard Hit make one ball worth more than its own damage, so "balls spent ≥ health" no longer holds. Proposed rule: a win needs balls spent ≥ ⌈health ÷ 15⌉, because the most one thrown ball can deal is 15 (a gold ball with Hard Hit Lv3 hits for 5, and a ×3 gate makes three of it). Add to that the existing 0.8 s per ball and timer checks | **One migration** that relaxes the win check for Landmarks. Codex proposes the exact cap and stores the picked cards with the attempt for later tuning. The app sends them as `p_cards` (a JSON object such as `{"hard": 2, "homing": 1}`) to `landmark_finish`, only while `FIGHT_RAID` is on |

Balls are still spent one per throw on Journey and Landmarks. Balls created by a gate are free.

## Reuse, change and new (compared with the live code)

**Reused as-is:** controls (drag lanes, flick to jump, keys), the throw rhythm and pose, the lob, every attack and its warnings, the reticle, band and spikes, lives and hit protection, sounds and haptics, the how-to card, pause and Reduce Motion, the ball stock and gold balls, the start, finish, retry and receipt flow, Today's Hunt's 1-2-3 track, and the win and loss result screens.

**Changes:**
- `DodgeFight` (in `dodgeFightRules.ts`) moves from one boss to a list of enemies with lane, row, HP and tier. Targeting (first enemy in your lane, otherwise a miss), damage and the win check work over that list.
- The attack picker learns about groups: turn-taking, the 2-lane limit and the elite's share. The single-enemy path keeps today's table exactly.
- The health bar moves under each enemy (it already sits under the capsule). Elites and the boss keep the same style.
- Today's Hunt runs one dungeon run instead of three separate full-health fights.

**New:** the Wax Crab and other troops, elite tint and glow, the four skills and their effects, gates, the card deal and the card picker, the homing curve, and the raid's mid-fight card pause.

## Art Codex still needs to draw

- **More generic troops** after the Wax Crab (2–3 for variety), each with a crack layer, in the crab's style. Merge PR #228 first.
- **Skill effects:** the poison pool, the shield bubble (whole and cracking) and the haste speed lines. The demo draws these in CSS; they can stay code-drawn if Roy prefers.
- **Five card icons** for the badges (Homing, Frequent Hit, Hard Hit, Restore, Shield), and the card frame (navy face, brass frame) if it isn't code-drawn.
- **Gates:** the field and posts, if they aren't code-drawn.
- All of this follows `design/art/STYLE.md`.

## Where the demo is only a placeholder

- The card icons and gate panes are CSS and emoji.
- The skill effects are CSS shapes.
- The dungeon's loot and its vessel pool of 7.
- The demo's settings panel, fast-forward and run-track styling.
- The city gear page (`city-gear.html`) is a later idea and is not part of this spec.

## Releases

One switch each, released in order and each playable on its own.

| # | Release | Switch | Claude builds | Codex builds |
|---|---|---|---|---|
| F1 | **Troops and lanes** on Journey troop fights | `FIGHT_TROOPS` | The enemy list, rows, lane targeting and misses, group shooting, crab spawning and health split, cracks per enemy | Merge the Wax Crab art (#228). Confirm `corrupted_fight_finish` needs no change. No migration |
| F2 | **Dungeon with elites** in Today's Hunt (3 stages, health carried over, blue and yellow elites, the four skills) | `FIGHT_DUNGEON` | The stage runner, elite look, skill effects and the reworked Today's Hunt fight | Skill effect art if not code-drawn. No backend if rewards stay the same |
| F3 | **Gates and cards** in the dungeon | `FIGHT_CARDS` | Gates, ball splitting and bounce-back, the card deal and picker, card levels, homing | Nothing: the gates and card icons are drawn in code (F3, 2026-12-04). Codex draws them only if Roy asks for richer art |
| F4 | **Raid** on Landmarks: boss skills, gates, two card picks | `FIGHT_RAID` | The raid version of the fight and the mid-fight card pause | A held migration relaxing the Landmark win check and storing picks; release in the usual order (app with the switch off, then migration, then switch on) |
| F5 | **Elite Corrupted Capsules on Journey** (designed 2026-12-04, above) | `FIGHT_MAP_ELITES` | The elite look and skills on Journey fights, the map pin glow | Spawn tiers in the wave (random, with blue and yellow sometimes close together in busy areas), elite health in `corrupted_fight_start` and the finish check |
