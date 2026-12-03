# Round 2 tuning

These are prototype values. The sandbox and dungeon use the same fight rules and art. The sandbox exposes every gate when enabled for direct testing. The dungeon uses the odds below.

| Area | Setting | Round 2 value |
| --- | --- | --- |
| Macau gear | Slots and initial levels, in slot order | 5 slots. Food 2 grey, Landmark 2 orange, Craft 2 blue, Festival 1 blue, Transport 2 yellow. Transport starts owned and unequipped, bringing city level from 7 to 9 when equipped. |
| Macau gear | Wallet and upgrades | 9 wax. Duplicate credits by slot are 3 / 1 / 2 / 2 / 2. Each level costs 1 duplicate credit and 3 wax. Item cap Lv 5. Equipped item levels sum to city level. |
| Macau gear | Milestone and set | City Lv 10 switches the header to night. All 5 slots equip to light the set icon. Its preview reward is +1 wax ball on the first Waypost Spin per day. |
| Macau gear | Feedback | Level ticks every 190 ms after a 140 ms lead-in. Fast-forward uses 90 ms after 70 ms. The box flashes for 520 ms, or 270 ms at fast-forward. Scene fades over 700 ms, or 300 ms at fast-forward. Reduced motion skips animation. |
| Layout | Hidden cells | 3 lanes at 20 / 50 / 80% width. Player ground at 83% height. The 3 enemy rows are at 58 / 42 / 26% height. Troops block any troop farther up the same lane. |
| Player | Health and damage | 6 max HP, carried between dungeon fights. Each hit costs 1 HP and grants 0.78 s of invulnerability. A grounded player within 12% of lane centre takes lane and poison hits. A jump needs at least 2.5% of arena height to clear a wave or poison pool. |
| Player | Movement and throw | Lane slide 0.18 s. Jump 0.72 s up to 13% of arena height. First throw at 0.70 s. Base throw interval 0.92 s and lane-switch settle 0.42 s. Each ball starts 10% above ground, flies at 101% arena height/s, and deals 1 damage before modifiers. Drag threshold per lane is roughly 24% arena width, with a flick threshold of 30 px within 160 ms. |
| Enemies | HP and formations | Normal troop 9 HP, blue elite 14 HP with 1 skill, yellow elite 21 HP with 2 distinct skills, summoned troop 3 HP. Formation troops have 4 / 5 / 6 HP by row, near to far. Sandbox uses 5 troops and dungeon uses 4. Both include 2 units sharing a lane in different rows. |
| Enemy attack | Warnings and cadence | First attack at 1.65 s. Aimed shots are 70% of base attacks, with a 0.79 s warning plus 0.53 s flight. Waves are 30%, with a 1.02 s striped warning and spikes visible for 0.24 s. Pause between attacks is uniform from 0.72–1.10 s after resolution. When an elite is present it takes 65% of attack selections before the fallback random draw among all attackers. |
| Elite skill | Poison | First warning at 2.9 s, then every 5.6 s. A 0.83 s green warning precedes a 2.45 s pool. The pool can damage again after the standard invulnerability period. The next ordinary strike waits at least 0.35 s after the pool appears. |
| Elite skill | Shield | Bubble absorbs 4 damage. Excess damage on the shot that breaks it is absorbed too. |
| Elite skill | Summon | Once at 2.45 s, calls 2 smaller copies of the same vessel into free cells. |
| Elite skill | Haste | Warning and projectile flight ×0.72, interval after an attack ×0.65. |
| Elite skill | Heal | Every 3.8 s pulses for up to +2 HP, capped at the elite’s max HP. |
| Gates | Impact and speed | ×2 at 0.84 crossings/s, ×10 at 1.10 crossings/s, −1 at 0.29 crossings/s. Gates drift continuously left to right and back. A crossing ball within 12% of the gate’s horizontal centre takes its effect. The gate sits 8% of arena height in front of its row. Damage floors at 0, and multiple gates apply in travel order. |
| Gates | Frequency and placement | Sandbox: on adds one of each across the 3 rows. Dungeon: 60% of fights roll 1 gate in a uniform random row. Conditional roll is 66% ×2, 4% ×10, 30% −1, so ×10 appears in 2.4% of all fights. |
| Dungeon | Run structure | 4 or 5 fights, 50% each. Starts with one normal troop. Random order for the formation, blue elite and optional second normal troop. The yellow elite is always last. Vessels draw from 7 existing designs. |
| Dungeon | Card offers | 3 distinct cards drawn uniformly from 5 after each of the first 3 or 4 fights. A repeat increases the card’s level up to 3. Max-level cards leave the pool. |
| Card | Easy Aim, Lv 1 / 2 / 3 | Swap settle delay 0.25 / 0.14 / 0.06 s. The ball still fires straight up the player’s lane. |
| Card | Frequent Hit, Lv 1 / 2 / 3 | Throw interval 0.76 / 0.63 / 0.52 s. |
| Card | Hard Hit, Lv 1 / 2 / 3 | +1 / +2 / +3 damage per ball before gates. |
| Card | Restore, Lv 1 / 2 / 3 | +1 / +2 / +3 HP at the start of each remaining fight, capped at 6. |
| Card | Shield, Lv 1 / 2 / 3 | Blocks the first 1 / 2 / 3 hits of each remaining fight. |
| Rewards | Dungeon win | Grey box with 8 wax balls, blue box with 1 copy of the blue elite’s vessel, yellow box with 2 copies of the final elite’s vessel. |
| Pace | Fast-forward and transitions | 2× battle simulation for both fight demos. Fight-to-result delay 0.45 s at normal speed. |
