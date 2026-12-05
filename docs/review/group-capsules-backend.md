# Group capsules backend (GC1)

The migration `20261205145102_group_capsules.sql` is held for review. The screen plan and demo are in [#269](https://github.com/royai202600-cyber/time-capsule/pull/269). `GROUP_CAPSULES_BACKEND` is false. GC-U1 builds the screens against the development mock.

## RPC contract

All calls require a signed-in user. A null or omitted `p_recipient_id` means everyone who wrote. Profiles contain `id`, `name`, and `avatar`.

| RPC | Inputs and result |
|---|---|
| `create_group_capsule` | `p_name`, `p_vessel`, `p_open_at`, `p_writing_deadline`, optional `p_recipient_id`, `p_invited` (friend IDs), and optional page fields. Returns `{ id, invite_code }`. |
| `group_capsule_room` | `p_id`. Returns the card plus `invite_code` and `may_seal`. |
| `group_capsule_invite_preview` | `p_code`. Returns `name`, `organizer`, `recipient`, `writer_count`, `writing_deadline`, `open_at`, and `still_writing`. |
| `join_group_capsule` | `p_code`. Returns `{ id }`. Link joining leaves friendships as they were. |
| `invite_group_capsule_friends` | `p_id`, `p_invited`. Returns `{ id }`. |
| `write_group_capsule_page` | `p_id` and page fields. Replaces the entire page. Returns `{ id }`. Writing also accepts a pending direct invitation. |
| `read_my_group_capsule_page` | `p_id`. Returns my page or null while the room is writing. |
| `leave_group_capsule` | `p_id`. Deletes my page and releases my roster slot. Returns `{ id }`. |
| `remove_group_capsule_writer` | `p_id`, `p_writer_id`. The organizer deletes the page and releases the slot. Only the organizer can re-invite that writer. Returns `{ id }`. |
| `cancel_group_capsule` | `p_id`. The organizer cancels, deletes all pages and releases the vessel hold. Returns `{ id, status }`. |
| `seal_group_capsule` | `p_id`. Returns the id, status and sealed timestamp. Retries return the original timestamp. In n→n, a joined writer may seal once at least one page has been written. |
| `list_group_capsules` | Returns `{ writing, inbox, sent }`. Pending invitees see the writing card. The roster sees sealed cards in Sent, and n→n contributors see their card in Inbox. |
| `open_group_capsule` | `p_id`. Returns `{ id, opened_at, opened_by, pages }`. Each page includes `writer_id` and `writer`. In n→n, `opened_by` contains profiles and timestamps for writers who have opened it. |

Page inputs are `p_message`, `p_drawing`, `p_photo`, `p_voice_path`, and `p_voice_ms`. Returned pages use the same names without the `p_` prefix. Use the existing `voice-notes` upload path and sign the returned voice path after opening. The page limit is 500 characters for text, 800,000 for the drawing data URL and 1,500,000 for the photo data URL. The existing bucket limits and 500–60,000 ms duration range apply.

Cards include `id`, `name`, `organizer`, `recipient`, `vessel`, `edition_no`, `open_at`, `writing_deadline`, `deadline_passed`, `status`, `created_at`, `sealed_at`, `seen_at`, `opened_at`, `writer_count`, `page_count`, `i_joined`, `i_wrote`, and `writers`. Each writer entry contains a `profile`, `joined`, `wrote`, and `opened_at`. Use the Inbox tab, sealed status, `open_at`, and the caller's `opened_at` for the ready glow.

Handle validation and permission failures from the RPC error message. Also check successful transport responses for `{ error }`. A state refusal returned as data lets lazy sealing or cancellation commit in the same request. For example, an edit after the deadline can return `group_sealed` while committing the seal. Other state codes include `group_cancelled`, `writing_deadline_passed`, `locked`, `no_pages`, and `seal_forbidden`.

## Storage and deadline behavior

Group metadata, writers and pages have separate private tables with RLS and no client table grants. This keeps group drafts out of the existing `capsules` queries and leaves the 1→1 send, open, mark seen, Trail, prediction and Corrupted Capsule functions and grants intact. A Storage policy checks that this caller opened the group capsule. A guard prevents attaching the same recording to a group and a 1→1 capsule.

Authorized room, invite and Home calls settle overdue rooms under a row lock, as do applicable writes and opening. The database records the deadline as the automatic seal time, even if the first request comes later. An empty room cancels. A finite vessel copy is reserved when the room is created, and the balance decrements once when it seals. Other sends cannot spend the reserved copy. Cancellation or deletion releases the hold. Starter and earned-vessel rules follow 1→1 sends.

## Checks

- Hosted transaction ran the migration and `supabase/tests/group-capsules-rollback.sql`, then rolled back and verified the group tables and RPCs were absent.
- `node supabase/tests/group-capsules-api.mjs` uses disposable GoTrue sessions through local PostgREST. It covers both group modes, privacy and Home, deadlines, voice access, concurrent attempts, and 1→1 letter, prediction and Trail behavior. The existing local Storage container uses HMAC, so requests to it use the same GoTrue claims signed with the local Storage key.
- `supabase gen types --schema public` generated the 13 RPC entries copied into the tracked public types. Regenerate the full production types after Roy approves the hosted migration.
