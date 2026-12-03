# Map Builder R6 · Private hunt monitoring and Questions

Held migration `20261203211506`. `MAP_BUILDER_R6_BACKEND` is off in production. To exercise the authenticated local backend, use the local Supabase URL and anon key in `mobile/.env.local`, then run `cd mobile && EXPO_PUBLIC_MAP_BUILDER_R6_BACKEND=1 npm run web`. Open [the localhost screen](http://localhost:8088/admin/questions). For the signed-out development sample use `EXPO_PUBLIC_ADMIN_SAMPLE=1 npm run web` from `mobile`.

Private hunts are listed across all cities. The detail shows mapped quests and a fixed guide, or indicates that the guide appears near a player. The progress table is excluded from viewer responses. The answer RPC requires owner or admin and logs the view without copying answers into Activity. Legacy organizer answers and shared quest snapshots each have a read path. The question bank uses current route templates, dated daily schedules and copied quest identifiers for Used in. Editing the bank preserves existing hunt snapshots.

Real local admin, moderator, viewer and regular player sessions exercised the list, map detail, progress, answers, visibility, and bank reads. Four signed-in owner browser configurations opened the private hunt, revealed its answer, hid it, and showed it again. The detail screenshots use a disposable local walk.

## Local browser captures

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile](map-builder-r6/zh-375.png) | ![Chinese desktop](map-builder-r6/zh-1440.png) |
| English | ![English mobile](map-builder-r6/en-375.png) | ![English desktop](map-builder-r6/en-1440.png) |

| Private hunt | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile detail](map-builder-r6/hunt-zh-375.png) | ![Chinese desktop detail](map-builder-r6/hunt-zh-1440.png) |
| English | ![English mobile detail](map-builder-r6/hunt-en-375.png) | ![English desktop detail](map-builder-r6/hunt-en-1440.png) |
