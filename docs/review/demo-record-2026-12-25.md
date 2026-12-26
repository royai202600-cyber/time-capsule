# Demo record: the city game week, 2026-12-25

Every part of the demo, so we can pick what to build for real. Play it at `/demo` on branch `claude/swarm-improvements`:

```bash
cd mobile && npm install && CI=1 npm run web -- --port 4000
```

Then open http://localhost:4000/demo. It needs no account and calls no server. Reloading starts the week again. The other three walkers are samples.

- The idea and the reasons: [weekly walk plan](../design/weekly-walk.md)
- The improvements made before the demo: [agent swarm report](agent-swarm-2026-12-25.md)

**How to read the tables.** ✅ *Built*: finished and in a pull request, live once Roy approves the release. *Screen only*: the screen is done and needs a backend. *Demo only*: made for showing. Effort: S is under a day, M a few days, L a week or more.

## 0. First batch (2026-12-26)
Everything marked ✅ below, plus these from the first swarm round and after:

- ✅ Faster first load, more real-looking map and replay streets, three quest kinds, sticker colours grey, blue, yellow and orange.
- ✅ A loading screen that stays until the map is drawn. A full-screen picture with the name and a progress bar is ready on branch `claude/loading-art` and waits for the art.
- ✅ The app's name is kept in one place. To rename: `python3 scripts/rename-app.py "新名字" "New Name"`.

The demo itself is not in the batch. It stays on `claude/swarm-improvements`.

## 1. At home: learn the city
| Part | Status | To make it real | Who | Effort | My advice |
|---|---|---|---|---|---|
| The figure walks along real streets between pins | Screen only | Save the walking path with each day's three pins | Codex | S | **Build** |
| A themed week: Say hello, How much?, Order food, Bubble tea, Where is it? | Demo only | Let the day scheduler follow a week plan | Codex | M | Build after the first walk |
| A word taught at the place that uses it (bubble tea at a tea shop) | Demo only | Attach a lesson to a place, not only to a day | Codex | S | **Build** |
| A polite 你好 or 謝謝 is no longer marked wrong | ✅ Built, first batch | Nothing | | | **Build** |
| Lose a fight: Start picks up at the same stage | ✅ Built, first batch | Nothing | | | **Build** |
| **Skip the fight** beside Start (2 points instead of 10) | ✅ Built, first batch | Roy decides: it makes the game stop optional | | | **Build** |
| Fight cards say what they do | ✅ Built, first batch | Nothing | | | **Build** |
| A stage could start with no lives and never end | ✅ Built, [PR 368](https://github.com/royai202600-cyber/time-capsule/pull/368) | Nothing | | | **Build first: this bug is live** |
| List of words you know, tap to hear them | Screen only | Mandarin backend is there but switched off | Codex | S | **Build** |
| Level up six capsules, the city turns to colour | Already live | Nothing | | | Keep, see "Open choices" |
| Speed up works in the middle of a walk; the arrival stamp no longer covers the question | ✅ Built, first batch | Nothing | | | **Build** |

## 2. On foot: walk the city
| Part | Status | To make it real | Who | Effort | My advice |
|---|---|---|---|---|---|
| **Walk it now** on Home, any day, with distance, minutes and starting place | Demo only | Show the city's current City Hunt on Home | Claude | S | **Build** |
| Home places come back as stops on the walk | Demo only | One City Hunt made from the week's places | Codex | M | **Build one by hand first** |
| Big Punch button and stamp at each stop | Demo only | Move it into the on-foot screen; the server checks your position | Claude | S | **Build** |
| Metres left, time, and a bar for the six stops | Demo only | Same, from the phone's real position | Claude | S | **Build** |
| Spinning a Waypost counts as arriving | Demo only | The server has to count the spin | Codex | S | Build |
| The question you learned at home, asked again on the street | Demo only | Allow a City Hunt stop to use a lesson | Codex | M | Build |
| Taipei 101 guardian at the end | Demo only | The Landmark fight already exists | Both | S | Build |

**Not in the demo, needed before real walks:** keep the route when the phone closes the app, a sound or buzz near a stop, keep the screen awake, and a check for impossible speed.

## 3. Replay and events
| Part | Status | To make it real | Who | Effort | My advice |
|---|---|---|---|---|---|
| 20× by default on long runs, up to 40× | ✅ Built, first batch | Nothing | | | **Build** |
| Each runner's gap at the last stop, or "Leading" | ✅ Built, first batch | Nothing | | | **Build** |
| The Letter Keeper as someone to race | Screen only | One saved route per walk | Codex | S | Build |
| Result board first, replay one tap away | Demo only | Read the week's finished runs | Codex | S | Build |
| Share your time | Demo only | A picture instead of a line of text; the share picture exists | Claude | S | Build later |
| A new walk every Saturday, open 7 days | Demo only | City Hunts already have start and end times | Codex | S | After one walk gets finished by players |

## 4. Item bank and upkeep
| Part | What it does | My advice |
|---|---|---|
| `scripts/weekly-walk/xinyi-week.json` | The week written by hand: which place, which question, which word | Keep: one page a person can edit |
| `scripts/weekly-walk/build_week.py` | Checks the week and adds walking paths. Refuses a word on Saturday that was never taught, a place used twice, or a leg that is too long | Keep: the same checks belong in the real scheduler |
| `scripts/item-bank/validate.py` | Checks all 220 questions and prices, 30 words and 43 lessons. Today: no errors, 14 places outside the map | **Keep: run it before every new batch** |

The simplest setup is the tables and the Questions page we already have. Two gaps: there is no admin page for Mandarin or sticker questions, and the `status` in the question file is ignored when it is loaded.

## 5. What it costs
- The demo page adds about 16 KB. The first load of the app is about 1 MB.
- Nothing new was installed. The demo reuses the hunt, fight, chest, lesson, map and replay screens. The new code is in `mobile/src/features/demo/`.
- **Remove or lock `/demo` before a release.** Nothing links to it, but anyone who types the address can open it.
- Cheapest speed gains left: the two fonts loaded up front (458 KB), and admin code that Journey loads by accident (about 40 KB).

## 6. Not proven
- Nobody has walked this route with a phone. The path comes from map data.
- Fact check of 27 Taipei items: 13 confirmed, 14 not confirmed because the pages could not be read, none proven wrong. The demo uses five of the unconfirmed ones: prices at Din Tai Fung, Chun Shui Tang and Vieshow, the tree at Xiangti Avenue, and the bear at the Moon Bus. All five are already in the live question list.
- The Mandarin lessons are drafts until a Taiwanese reader checks them.
- Smoothness on a real phone was not measured.

## 7. Who checked it
**The planners (11 Haiku agents).** None cut. Best: walking, race pacing, level-up, item bank, facts, speed. The curriculum agent's week was not used: it had a wrong place name and places too far apart, so I wrote the week myself.

**The testers (4 Haiku agents).**
| Tester | Result |
|---|---|
| Code reviewer | Best. Found that a failed save after a won fight could break the retry, and that "Next" quietly gave up points. Both fixed. |
| First-time player | Good. Found cut-off names and a price split over two lines. Fixed. |
| Chinese reader | Good. 8 points, 3 used in the demo, 2 are for the item bank (below). |
| Walk tester | Cut. One of three runs finished in 38 minutes, no findings. I did the rest myself. |

**Codex, two rounds** on [issue 365](https://github.com/royai202600-cyber/time-capsule/issues/365). It found the never-ending stage, which is a bug in the live app. Its verdict: *build one hand-made Taipei walk first, open any day; the strongest part is knowing what to say when you get to a real place.* I agree.

| Codex said | Decision |
|---|---|
| Walk first, home practice second | Both on Home; the walk is now a full button with distance, time and start |
| Skip beside Start from the first try | Done |
| Don't credit things nobody did | Done: walking on Monday no longer ticks the whole week, and "You learned this at home" shows only if you did |
| Times first, replay second | Done |
| Never fill a board with made-up people | Agreed. The Letter Keeper is the only one allowed, always as himself |
| One city reward instead of six level-ups | Not changed, Roy's design |
| Guess in NT$ | Not changed, Roy's decision |

## 8. Item bank fixes for Codex
- 餐牌 is Hong Kong wording. In Taiwan: 菜單. In the Chun Shui Tang and Din Tai Fung prices.
- 未計服務費, 未計訂票手續費: in Taiwan 未含.
- Lessons say 魯肉飯, stickers say 滷肉飯. Pick one.
- `taipei-landmark-price-08` has a wrong item name.

## 9. Open choices for Roy
1. **Chinese players** get lessons that ask them to match 你好 with "hello". That teaches them nothing. Show lessons only in English, or give them something else to learn?
2. **Levelling up** is six identical purchases before the city changes. Keep it, or let one button raise all six?
3. **What to build first.** My pick: the fixes marked ✅, then one hand-made Taipei walk with real players.
