# Round 2 tuning

The sandbox and dungeon start from [the approved dodge fight](../../dodge-fight-simple.html). The sandbox uses its normal troop as the reference. The dungeon retains its six-life run budget and carries health between fights.

| Area | Setting | Value |
| --- | --- | --- |
| Macau gear | Five slots | Food Lv 2 grey, Landmark Lv 2 orange, Craft Lv 2 blue, Festival Lv 1 blue, Transport Lv 2 yellow. Transport starts unequipped. |
| Macau gear | Level and economy | City starts at Lv 7, reaches Lv 9 on equipping Transport, and switches to night at Lv 10. Start with 9 wax and 3 / 1 / 2 / 2 / 2 duplicate credits by slot. Upgrades cost 1 credit and 3 wax, cap at item Lv 5. Five equipped items light a bonus that previews +1 wax ball on the first Waypost Spin each day. |
| Macau gear | Feedback | Level ticks every 190 ms after 140 ms, or every 90 ms after 70 ms with fast-forward. Box flash 520 / 270 ms. Scene fade 700 / 300 ms. |
| Approved fight | Position and size | Lanes at 20 / 50 / 80% of width. Ground at 86% of height. A lone enemy stays at the original 36% width and 30% depth. Formation rows are at 66 / 48 / 30% height and use 34 / 30 / 26% widths. Back rows draw behind front rows. Summoned troops use 18% width. |
| Approved fight | Throws and motion | First throw at 0.8 s, then every 1.0 s. Flight 0.62 s with the original sine lob at 14% arena height, release point, spin and shrink. Jump 0.7 s at 15% arena height. Lane motion uses the original speed coefficient 18. Drag step 24% of width, flick 30 px within 160 ms. |
| Approved fight | Attacks | First attack at 1.8 s. Shot / double / wave / triple weights are 50 / 20 / 25 / 5 before 40% damage, then 35 / 25 / 25 / 15. Max 1 triple per fight, never on the last life. No pattern repeats three times. Warning is 0.85 s minus up to 0.23 s as enemy HP drops, plus 0.3 s for a triple. Shot flight 0.7 to 0.55 s, wave flight 0.62 s. The next attack starts after the warning plus a 1.25–2.10 s gap, reduced by up to 0.5 s as HP drops. One damage per hit with 1 s of protection. |
| Combat | HP, balls and targets | Sandbox starts with 3 lives, 24 wax throws at 1 damage and 4 gold throws at 2 damage. Dungeon starts with 6 lives and unlimited wax throws at 1 damage. Normal 10 HP, blue 14 HP and 1 skill, yellow 21 HP and 2 distinct skills, summoned 3 HP, formation 4 / 5 / 6 HP by row. The lob targets the nearest enemy in the selected lane at release. An empty lane or an enemy removed before impact gives a miss. Elite is selected as the attack source 65% of the time before the uniform fallback draw. |
| Elite | Tint and glow | Vessel silhouette tint at 40% opacity. Outline glow oscillates from 4 px to 9 px over 3 s in each direction. Reduced motion uses a static 6 px glow. |
| Elite | Poison | First at 2.9 s, repeating after 5.6 s when the warning area is free. Green preview 0.83 s, active pool 2.45 s. The next standard attack waits until at least 0.35 s after the pool appears. Normal hit protection applies. |
| Elite | Shield | 4 damage absorbed. A hit that breaks the bubble spends its full damage there. |
| Elite | Summon | Once at 2.45 s, spawns up to 2 smaller copies in free cells. |
| Elite | Haste | Warning and attack flight ×0.72. Delay after warning ×0.65. |
| Elite | Heal | Up to +2 HP every 3.8 s, capped at max HP. Green pulse lasts 0.62 s. |
| Gates | Motion, dimensions and hit | Each tile is 22% of arena width and sits 4.5% of arena height ahead of its row centre. It moves from 11% off the left edge to 11% off the right edge, fading on exit. Travel speeds as fractions of arena width/s are ×2 at 0.84, ×10 at 1.10, −1 at 0.29. The lob must cross the tile’s row within its visible width. Each tile applies once per ball, with a damage floor of 0. |
| Gates | Schedule and odds | Sandbox toggle enables the stream. The dungeon enables it in 60% of encounters. First gate after 1.4–3.3 s, then a random 2–4 s wait after each exit. Only one tile at a time. Each gate rolls 66% ×2, 4% ×10, 30% −1 and picks one of the three rows uniformly. |
| Dungeon | Run structure | 4 or 5 fights, equally likely. Starts with one normal troop, then a four-troop formation, blue elite and optional second normal in shuffled order. Yellow elite always last. Sandbox formation uses 5 troops. Vessels reuse a pool of 7. |
| Dungeon | Cards | Draw 3 distinct cards from a pool of 5 between fights. A duplicate raises its level to Lv 2 or Lv 3. Max-level cards leave the pool. |
| Card | Easy Aim, Lv 1 / 2 / 3 | Lane motion coefficient 22 / 26 / 30. It shortens lane settling while preserving the approved uninterrupted throw schedule. |
| Card | Frequent Hit, Lv 1 / 2 / 3 | 0.76 / 0.63 / 0.52 s between throws. |
| Card | Hard Hit, Lv 1 / 2 / 3 | +1 / +2 / +3 damage per ball before any gate. |
| Card | Restore, Lv 1 / 2 / 3 | Recover 1 / 2 / 3 HP at the start of each remaining fight, capped at 6. |
| Card | Shield, Lv 1 / 2 / 3 | Block the first 1 / 2 / 3 hits of each remaining fight. |
| Rewards and pace | Dungeon win and demo controls | 8 wax balls in grey, 1 copy of the blue elite’s vessel in blue, 2 copies of the final elite’s vessel in yellow. Fast-forward runs two normal simulation steps per frame. Outcome delay keeps the reference’s 1 s on win and 0.5 s on loss. |

## Changes outside the fight features

The standalone pages update the title, favicon and relative art paths, and use separate demo storage keys for language and hand-ball size. The desktop sandbox settings and mobile sheet replace the reference demo’s mode picker. The three hand-ball sizes remain in settings. The instructions are under **?** and the comparison captions are omitted. Start and modal close return keyboard focus to the arena. Open dialogs pause play. The sandbox ends in a compact result, and the dungeon uses the reference’s vertical progress track for its 4–5 encounters.
