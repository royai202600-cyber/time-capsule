# One hunt: play it at home, then walk it

Status: proposal, 2026-12-25. Nothing here is built. Roy decides.

## The idea
**The places you meet at home during the week become a real walk at the weekend.**

1. **Saturday to Friday, at home:** Today's Hunt as it is now, 3 pins a day. That makes 21 places a week.
2. **Every Saturday, outside:** each city gets a new City Hunt, made by a program from five of last week's places. It ends at the Landmark. It stays open for 7 days, until the next one.
3. **Afterwards:** everyone who walked it that week is in the same replay, racing.

![A sample week in Taipei](weekly-walk/sample-week.jpg)

*Circles are question and price places. Diamonds are Wayposts. The walk follows real footpaths.*

There is no new kind of hunt, currency or screen. It reuses Today's Hunt, City Hunts, Wayposts and replays.

## Why Wayposts feel separate today
They are separate in the code. A City Hunt made in the current editor ignores Waypost spins completely (`snapshot.located_only then continue`, `20261223130003_unlimited_wax_balls.sql:519`).

Putting every quest pin on a Waypost doesn't work: only 28 of 220 question and price places are within 50 m of one. So a Waypost becomes **one kind of stop**:

- Today's Hunt already puts its third pin, the dungeon, on a Waypost every day.
- The weekly walk includes at least one Waypost.
- **At a Waypost on your walk, the spin is the Arrival.** One swipe marks the stop and gives the usual spin reward.

On any other day a Waypost works as it does now. Players learn one thing: a Waypost is a place on the city's walks that is always there.

## Home and outside ask for different things
| | At home | Outside |
|---|---|---|
| Movement | The figure walks for you | You walk |
| Question | Learn it: the picture, the word, the answer | Remember it: the same question, now standing there |
| Game | Dungeon | Dungeon, then the Landmark fight |
| Result | Score, city leaderboard | Time, replay |

Asking again a few days later is also how words stick, and it needs no new questions. Example: 牛肉麵 (beef noodles) at home on Tuesday, asked again outside on Saturday.

## Can a program make the walks?
Yes. I tested 26 weeks in each live city, using our seeded places and real footpath distances. A good walk has five places plus the Landmark, legs of 150 to 800 m, at most 2.8 km, no crossing itself, no sharp turning back, and a question, a price and a Waypost.

| City | Weeks with a good walk | Different places used in 26 weeks |
|---|---|---|
| Taipei | 26 of 26 | 25 |
| Hong Kong (HKUST) | 26 of 26 | 14 |
| Macau | 24 of 26 | 23 |
| Singapore | 26 of 26 | 27 |

- **The weak point is variety.** After about three weeks, most stops are places the walk has used before. The test used only part of the question list, so the live app should do somewhat better.
- **The fix is new neighbourhoods**, not more questions around the Landmark. Taipei needs about 15 more places in each area, such as Dihua Street, Ximending and Yongkang Street.
- **A program can't see** whether a shop is closed, a crossing is unsafe or a walk is dull. So each walk arrives as a **Draft**, and one person taps Publish. Later this could be automatic for walks made only of places already approved.
- The test is `scripts/weekly-walk/simulate.py` on branch `claude/swarm-improvements`.

## Is a replay of one person boring?
Yes. The fix is to give every walk someone to race.

- **Already built:** one City Hunt replay shows up to four people together, even if they walked on different days. It only works if they walk the same course within 30 days. One shared walk per city per week makes that happen.
- **When you are the only one:** race the **Letter Keeper**. The program knows the route, so he can walk it at a steady pace. He is clearly the Keeper, never a made-up player. Racing games do the same with a "ghost" to beat.
- **Later:** show last week's best walker on your live map while you walk.

## Should there be a regular event?
**Yes: a new walk every Saturday, open for 7 days.** Not a fixed hour yet.

With few players, a fixed hour means waiting alone in a square. A 7-day window collects everyone into one race. Parkrun's first event had only 13 runners, but it all happened in one park at one time; we have four cities. Add a meeting time in a city once about 5 people walk its course in the same week.

**The test:** run it in Taipei for 4 weeks. If fewer than 5 people walk the same course in any week, the race isn't what brings people out, and we should stop and rethink.

## Before replays are switched on
Replays are released, but the on-foot switch (`ON_FOOT_HUNT_BACKEND`) is still off, so players can't see them yet. Fix these first.

Sharing rules stay as Roy decided, as in Clash Royale: public, no Delete, gone after 30 days.

1. **A walk can be lost.** The route is kept only while the app stays open. If the phone closes it during a walk, that walk can never become a replay.
2. **Fake GPS can win.** Nothing checks walking speed between stops.
3. **One dish, two spellings.** Lessons say 魯肉飯 and stickers say 滷肉飯. Pick one.

## Build order
| Step | Who | What |
|---|---|---|
| 1 | Claude | Clickable demo of one week: home, Saturday's walk, the race |
| 2 | Codex | The three fixes above, then turn on-foot hunts on |
| 3 | Codex | The Saturday program: a Draft City Hunt from last week's pins |
| 4 | Both | The spin counts as Arrival; the Keeper in replays |
| 5 | Both | More neighbourhoods, starting with one in Taipei |

## The agents
17 Haiku agents. I checked each report against the code or its source.

- **Best:** Wayposts (proved my first idea wrong with a count), course generator (made real walks), question supply, replay review.
- **Cut, 2:** the devil's advocate said replays store no route, but the table it quoted does. The newcomer agent suggested fixes to messages players no longer see.
- **Kept with a warning:** the reward map read an old copy of the app and got two facts wrong, but it found that hunts ignore Waypost spins.
