# Sprite identity and pose review

The approved standing images are the color references. The finish script shifts the sampled fill colors and feathers the correction into related shades. It preserves the alpha geometry of the seven test keys. The [palette report](palette.json) covers all four samples on all 103 frames.

## Pose corrections

| Frame | Scripted correction |
|---|---|
| `fight-01-run-4` | Reposed the sleeves of `fight-01-run-4` with `fight-01-hit-1` and `fight-01-hit-2`. The bob and torso keep the original orientation. |
| `fight-01-run-5` | Reposed the sleeves of `fight-01-run-4` with `fight-01-hit-1` and `fight-01-hit-2`. The bob and torso keep the original orientation. |
| `fight-01-run-6` | Reposed the sleeves of `fight-01-run-4` with `fight-01-hit-1` and `fight-01-hit-2`. The bob and torso keep the original orientation. |
| `fight-02-run-5` | Used the same-figure upper pose from `fight-02-run-4` to put the forward arm on the intended side. |
| `fight-03-run-4` | Used the same-figure upper pose from `fight-03-run-5` to put the forward arm on the intended side. |
| `fight-03-run-5` | Used the correctly planted leg from `fight-03-run-4`, compressed the stance and bent the knee for the down frame. |
| `fight-03-run-6` | Used the same-figure upper pose from `fight-03-run-5` to put the forward arm on the intended side. |
| `fight-04-run-2` | Used the correctly planted leg from `fight-04-run-1`, compressed the stance and bent the knee for the down frame. |
| `fight-04-run-4` | Used the same-figure upper pose from `fight-04-run-5` to put the forward arm on the intended side. |
| `fight-05-run-4` | Used the same-figure upper pose from `fight-05-run-5` to put the forward arm on the intended side. |
| `fight-06-run-4` | Used the same-figure upper pose from `fight-06-run-6` to put the forward arm on the intended side. |
| `fight-06-run-5` | Used the same-figure upper pose from `fight-06-run-6` to put the forward arm on the intended side. |
| `fight-07-run-6` | Used the same-figure upper pose from `fight-07-run-4` to put the forward arm on the intended side. |
| `fight-08-run-4` | Used the same-figure upper pose from `fight-08-run-6` to put the forward arm on the intended side. |
| `fight-08-run-5` | Used the same-figure upper pose from `fight-08-run-6` to put the forward arm on the intended side. |

## Larger palette shifts

These samples differed from their master by at least 18 levels in one RGB channel before matching. The table gives that largest channel difference before and after correction.

| Frame | Material and largest RGB channel difference |
|---|---|
| `fight-01-hit-2` | hair 21 → 0 |
| `fight-01-run-3` | shoes 42 → 11 |
| `fight-01-run-6` | shoes 33 → 12 |
| `fight-02-run-3` | shoes 30 → 1 |
| `fight-02-run-6` | shoes 43 → 12 |
| `fight-03-run-3` | shoes 35 → 4 |
| `fight-03-run-6` | shoes 39 → 9 |
| `fight-04-run-3` | shoes 34 → 10 |
| `fight-04-run-6` | shoes 27 → 7 |
| `fight-05-hit-1` | shoes 22 → 0 |
| `fight-05-run-3` | shoes 38 → 9 |
| `fight-05-run-6` | shoes 51 → 19 |
| `fight-06-run-3` | shoes 55 → 25 |
| `fight-06-run-6` | shoes 44 → 14 |
| `fight-07-hit-2` | shoes 26 → 2 |
| `fight-08-hit-1` | shoes 20 → 0 |
| `fight-08-hit-2` | hair 19 → 0, trousers 20 → 0, shoes 20 → 0 |
| `fight-08-run-3` | shoes 65 → 37 |
| `fight-08-run-6` | shoes 42 → 11 |
| `figure-01-walk-1` | shoes 18 → 4 |
| `figure-01-walk-2` | shoes 18 → 4 |
| `figure-03-walk-1` | top 18 → 0 |
| `figure-03-walk-2` | shoes 19 → 0 |
| `figure-03-walk-4` | shoes 20 → 0 |
| `figure-05-walk-3` | hair 18 → 0 |
| `figure-07-walk-1` | top 19 → 0, shoes 42 → 9 |
| `figure-07-walk-3` | top 20 → 0 |
| `figure-07-walk-4` | top 21 → 0 |
| `keeper-oops-1` | hair 22 → 1 |
| `keeper-talk-2` | hair 18 → 1 |
| `keeper-yay-1` | hair 27 → 1 |
| `keeper-yay-3` | hair 25 → 0 |

## Visual differences for Roy's review

- Figure 01 walk key 3 retains the more side-on torso of the guided trial. Its guided-trial silhouette was preserved while the palette was matched.
- Figure 01 run keys 4–6 now alternate the arm swing. Their trailing elbow opens farther than the guide on the other half of the cycle.
- Some flight poses expose a shaded shoe sole that the corresponding standing sample does not show. The shoe-upper correction preserves sole contrast.
