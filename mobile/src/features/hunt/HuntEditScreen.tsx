// One private hunt, as its organizer edits it (docs/design/city-orienteering.md, Parts B and C): its details
// and guide, its quests on the map, the code and link it goes out as, and how everyone is doing.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { goBack } from "../../navigation";
import { Screen, Bar, BackButton, Heading } from "../../components/Screen";
import { ArtIcon } from "../../components/ArtIcon";
import { SealLoader } from "../../components/SealLoader";
import { Avatar } from "../../components/Avatar";
import { haptics } from "../../components/haptics";
import { useLanguage } from "../../i18n";
import { useAuth } from "../../services/auth";
import { GiftQr } from "../capsule/GiftQr";
import { Sheet, SheetOption, PickerRow, Glyph, ToolIcon, MonthCalendar } from "../create/CreateParts";
import { clockText } from "../../services/huntClock";
import { PrivateHuntError } from "../../services/privateHunt";
import {
  LIMITS, MAX_CO_ADMINS, ORGANIZER_TOOLS, ORGANIZER_TOOLS_BACKEND, PICKUP_RADIUS_EDIT, appLink, blankQuest, canPublish, hasSpot, huntArea, huntProblems, nextOrdinal, organizer, shareLink,
  type CoAdmin, type EditorQuestType, type HuntDraft, type HuntRole, type HuntStatus, type Review, type QuestDraft,
} from "../../services/privateHuntOrganizer";
import { friendships } from "../../services/data";
import { Btn, TaskList, keeperPortrait, type TaskRow } from "./HuntViews";
import { QuestGlyph } from "./QuestGlyph";
import { useHuntText } from "./strings";
import { useQuestText } from "../quests/strings";
import { HUNT_QUESTS } from "../../services/cityHuntQuests";
import { QUEST_DUNGEON } from "../../services/questDungeonFlag";
import type { QuestKind } from "../../services/quests";
import type { PrivateHuntQuestType } from "../../services/questTypes";
import { GROUP_EVENT } from "../../services/groupEventFlag";
import { formatDate } from "../capsule/model";
import { useEventText } from "./eventStrings";
import { useOnFootText } from "./onFootStrings";
import { ON_FOOT_HUNT, STYLES } from "../../services/onFoot";
import { useOrganizerText, type OrganizerText } from "./organizerStrings";
import { QuestQrCard } from "./QuestQrCard";
import { QuestEditor } from "./QuestEditor";
import { QuestMap } from "./QuestMap";
import { PickupCircle } from "./PickupCircle";
import { useForegroundLocation } from "../journey/location";
import { reversePlace } from "../../services/places";
import { C, radii, sans, serif, shadows, spacing } from "../../theme";

const PLACEHOLDER = "#A5AFBD";
const LIMIT_MINUTES = [null, 30, 45, 60, 90, 120];
type Section = "details" | "quests" | "share" | "review";

export default function HuntEditScreen() {
  const o = useOrganizerText();
  const e = useEventText();
  const f = useOnFootText();
  const h = useHuntText();
  const q = useQuestText();
  const { language } = useLanguage();
  const { session, profile } = useAuth();
  const userId = session?.user.id ?? "";
  const { id } = useLocalSearchParams<{ id: string }>();

  const [section, setSection] = useState<Section>("details");
  const [questView, setQuestView] = useState<"map" | "list">("map");
  const location = useForegroundLocation(section === "quests");
  const you = location.fix ? { lat: location.fix.lat, lng: location.fix.lng } : null;
  const [draft, setDraft] = useState<HuntDraft | null>(null);
  const [quests, setQuests] = useState<QuestDraft[]>([]);
  const [status, setStatus] = useState<HuntStatus>("draft");
  const [code, setCode] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [editing, setEditing] = useState<QuestDraft | null>(null);
  const [qrQuest, setQrQuest] = useState<QuestDraft | null>(null);
  // undefined until the first load finishes, so the empty state never flashes while players are still loading.
  const [review, setReview] = useState<Review | null | undefined>(undefined);
  const [sheet, setSheet] = useState<"route" | "limit" | "start" | "end" | "guide" | "capsule" | "capsuleDate" | null>(null);
  // The next tap on the quest map puts a fixed guide there.
  const [placingGuide, setPlacingGuide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  // Part D1: who I am on this hunt, its co-admins, and whose progress is about to be reset ("all" = everyone).
  const [role, setRole] = useState<HuntRole>("owner");
  const [admins, setAdmins] = useState<CoAdmin[]>([]);
  const [friends, setFriends] = useState<CoAdmin[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [resetting, setResetting] = useState<{ user: string; name: string } | "all" | null>(null);
  const editRevision = useRef(0);
  // Edits not on the server yet: waiting for the autosave, or held back until the times make sense.
  const unsaved = useRef<HuntDraft | null>(null);
  const held = useRef(false);

  const load = useCallback((revision = editRevision.current) => {
    if (!userId || !id) return;
    return organizer.get(userId, id)
      .then((s) => {
        if (editRevision.current !== revision) return;
        // Saving a quest reloads the hunt, which must not wipe details still waiting to be saved.
        if (!held.current && !unsaved.current) setDraft(s.draft);
        setQuests(s.quests); setStatus(s.status); setCode(s.code); setLocked(!!s.locked); setRole(s.role ?? "owner");
      })
      .catch(() => { if (editRevision.current === revision) setToast(h.perr.unknown); });
  }, [userId, id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { if (!toast) return; const x = setTimeout(() => setToast(""), 2600); return () => clearTimeout(x); }, [toast]);

  // The draft saves itself a moment after you stop typing, so nothing is lost on the way out.
  // Leaving the screen saves whatever is still waiting.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const flush = useRef<() => Promise<void>>(() => Promise.resolve());
  flush.current = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const next = unsaved.current;
    unsaved.current = null;
    if (!next) return saving.current;
    const revision = editRevision.current;
    const save = saving.current.catch(() => {}).then(() => organizer.update(userId, id, next));
    saving.current = save;
    // Autosave and Update share the same error handling. A newer edit takes precedence over this response.
    void save.catch((e: unknown) => {
      if (saving.current !== save) return;
      saving.current = Promise.resolve();
      if (editRevision.current !== revision) return;
      void haptics.warn();
      setToast(h.perr[e instanceof PrivateHuntError ? e.code : "unknown"]);
      void load(revision);
    });
    return save;
  };
  const edit = (patch: Partial<HuntDraft>) => {
    if (!draft) return;
    const next = { ...draft, ...patch };
    editRevision.current++;
    setDraft(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    // The server refuses an end before the start, or one already past, so that save waits until the times make sense.
    const times = huntProblems(next, quests);
    held.current = times.includes("window") || times.includes("capsuleDate") || (!locked && times.includes("pastEnd"));
    if (held.current) { unsaved.current = null; return; }
    unsaved.current = next;
    saveTimer.current = setTimeout(() => void flush.current().catch(() => {}), 600);
  };
  // Moving the start past the end carries the end along, keeping the hunt's length.
  const setStart = (v: string) => {
    if (!draft) return;
    const start = new Date(v).getTime(), was = new Date(draft.starts_at).getTime(), end = new Date(draft.ends_at).getTime();
    edit(start < end ? { starts_at: v } : { starts_at: v, ends_at: new Date(start + Math.max(end - was, 3_600_000)).toISOString() });
  };
  useEffect(() => () => { void flush.current().catch(() => {}); }, []);

  const act = async (run: () => Promise<unknown>, after?: () => void | Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await run(); void haptics.success(); await after?.(); }
    catch (e) {
      void haptics.warn(); setToast(h.perr[e instanceof PrivateHuntError ? e.code : "unknown"]);
      // Someone joined while this screen was open: reload, so the editor shows the lock.
      if (e instanceof PrivateHuntError && e.code === "hunt_locked") { setEditing(null); await load(); }
    }
    finally { setBusy(false); }
  };

  const saveQuest = (w: QuestDraft) => void act(
    () => organizer.saveQuest(userId, id, w),
    async () => { await load(); setEditing(null); },
  );
  const deleteQuest = (w: QuestDraft) => void act(
    () => organizer.deleteQuest(userId, id, w.id!),
    async () => { await load(); setEditing(null); },
  );
  // A tap on the map drops an arrive quest there at once, named after the place, so a route goes down
  // tap after tap; its type and details are set afterwards by tapping its pin.
  const drop = (lat: number, lng: number) => void act(async () => {
    const ordinal = nextOrdinal(quests);
    const place = await reversePlace({ lat, lng }, language).catch(() => null);
    const name = (place?.name || o.questNumbered(quests.length + 1)).slice(0, LIMITS.name);
    await organizer.saveQuest(userId, id, { ...blankQuest(ordinal, { lat, lng }), name });
  }, async () => { await load(); setToast(o.dropped(quests.length + 1)); });
  const publish = () => void act(
    async () => { await flush.current(); setCode(await organizer.publish(userId, id)); },
    () => { setStatus("published"); setSection("share"); },
  );
  const close = () => void act(() => organizer.close(userId, id), () => setStatus("closed"));

  useEffect(() => {
    if (section !== "review" || !userId || !id || !draft) return;
    organizer.mine(userId)
      .then((all) => all.find((x) => x.id === id))
      .then((owned) => owned && organizer.review(userId, owned))
      .then((r) => setReview(r ?? null))
      .catch(() => setReview(null));
  }, [section, userId, id, draft]);

  // Co-admins are the owner's to manage, so only the owner loads them and their friends to pick from.
  const owner = role === "owner";
  useEffect(() => {
    if (!ORGANIZER_TOOLS || !owner || section !== "details" || !id) return;
    organizer.admins(id).then(setAdmins).catch(() => setAdmins([]));
  }, [owner, section, id]);
  const openPicker = () => {
    setPicking(true);
    void friendships.list(userId).then(({ data }) => setFriends(((data ?? []) as unknown as { friend_id: string; profiles?: { name?: string; avatar?: Record<string, unknown> | null } }[])
      .map((f) => ({ user: f.friend_id, name: f.profiles?.name ?? "", avatar: f.profiles?.avatar ?? null }))));
  };
  const addAdmin = (f: CoAdmin) => void act(() => organizer.addAdmin(id, f), async () => { setPicking(false); setAdmins(await organizer.admins(id)); });
  const removeAdmin = (a: CoAdmin) => void act(() => organizer.removeAdmin(id, a.user), async () => setAdmins(await organizer.admins(id)));
  const reset = () => {
    const who = resetting;
    if (!who) return;
    void act(() => organizer.reset(id, who === "all" ? null : who.user), async () => { setResetting(null); setToast(o.resetDone); await load(); });
  };
  // Order arrows: swap with the neighbour, show it at once, and save the whole order in one step.
  const move = (list: QuestDraft[], from: number, to: number) => {
    const next = [...list];
    [next[from], next[to]] = [next[to]!, next[from]!];
    const renumbered = next.map((w, i) => ({ ...w, ordinal: i + 1 }));
    setQuests(renumbered);
    void act(() => organizer.reorder(id, renumbered.map((w) => w.id!)), ORGANIZER_TOOLS_BACKEND ? load : undefined);
  };

  if (!draft) return <Screen><Bar><BackButton label={o.back} onPress={goBack} /><Heading>{o.myHunts}</Heading></Bar></Screen>;

  const problems = huntProblems(draft, quests);
  const ready = canPublish(draft, quests);
  const timeProblem = problems.find((p): p is "window" | "pastEnd" => p === "window" || p === "pastEnd");
  const orderedQuests = [...quests].sort((a, b) => a.ordinal - b.ordinal);
  const placedQuests = orderedQuests.filter(hasSpot);
  const mapNumber = (w: QuestDraft) => placedQuests.findIndex((q) => q.id === w.id) + 1 || w.ordinal;
  const typeName = (type: EditorQuestType) => type in h.questTypes ? h.questTypes[type as PrivateHuntQuestType] : q.kind[type as QuestKind];
  const reorderable = ORGANIZER_TOOLS && !locked && orderedQuests.length > 1 && orderedQuests.every((w) => !!w.id);
  const rows: TaskRow[] = orderedQuests.map((w, i) => {
    const hasQr = w.quest_type === "arrive" && w.arrive_check === "gps_qr" && !!w.qr_token;
    return {
      move: reorderable ? {
        up: i > 0 && !busy ? () => move(orderedQuests, i, i - 1) : undefined,
        down: i < orderedQuests.length - 1 && !busy ? () => move(orderedQuests, i, i + 1) : undefined,
        upLabel: o.moveUp, downLabel: o.moveDown,
      } : undefined,
      key: w.id ?? String(w.ordinal),
      label: w.name || o.newQuest,
      sub: [typeName(w.quest_type) + ((w.quest_type === "restore" || (w.quest_type === "catch" && !QUEST_DUNGEON)) && w.catch_count ? ` × ${w.catch_count}` : ""), hasQr && o.viewQuestQr].filter(Boolean).join(" · "),
      right: h.pointsShort(w.points),
      glyph: <QuestGlyph type={w.quest_type} size={15} color={C.blue} />,
      onPress: locked ? (hasQr ? () => setQrQuest(w) : undefined) : () => setEditing(w),
    };
  });
  const dateText = (iso: string) => new Date(iso).toLocaleDateString(language === "zh" ? "zh-Hant" : "en-US");
  const timeText = (iso: string) => new Date(iso).toLocaleTimeString(language === "zh" ? "zh-Hant" : "en-US", { hour: "2-digit", minute: "2-digit" });
  // A fixed guide sets the area only when no quest has a spot, as on the server.
  const guide = draft.guide_mode === "fixed" && draft.guide_lat != null && draft.guide_lng != null ? { lat: draft.guide_lat, lng: draft.guide_lng } : null;
  const spots = quests.filter(hasSpot).map((q) => ({ lat: q.location_lat!, lng: q.location_lng! }));
  const area = huntArea(spots.length ? spots : guide ? [guide] : []);
  const home = GROUP_EVENT && draft.play_mode === "from_home";
  // The capsule opens a while after the hunt ends, at the same time of day.
  const capsuleAfter = (months: number) => { const d = new Date(draft.ends_at); d.setMonth(d.getMonth() + months); return d.toISOString(); };
  const placeGuide = () => { setSheet(null); setSection("quests"); setQuestView("map"); setPlacingGuide(true); };

  return <Screen>
    <Bar><BackButton label={o.back} onPress={goBack} /><Heading>{draft.name || o.untitled}</Heading></Bar>

    <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
      {(["details", "quests", "share", "review"] as Section[]).map((s) => <Pressable key={s} accessibilityRole="tab"
        accessibilityState={{ selected: section === s }} onPress={() => setSection(s)}
        style={{ paddingVertical: 7, paddingHorizontal: 13, borderRadius: radii.pill, backgroundColor: section === s ? C.blue : C.white, borderWidth: 1.5, borderColor: section === s ? C.blue : C.line }}>
        <Text style={{ fontFamily: serif, fontSize: 13, color: section === s ? C.white : C.muted }}>
          {s === "details" ? o.details : s === "quests" ? o.quests : s === "share" ? o.share : o.review}
        </Text>
      </Pressable>)}
    </View>

    {status === "closed" && <Note text={o.closed} />}
    {locked && status !== "closed" && (section === "details" || section === "quests") && <Note text={ORGANIZER_TOOLS_BACKEND ? o.lockedNoteStarted : o.lockedNote} />}
    {ORGANIZER_TOOLS && locked && status !== "closed" && (section === "details" || section === "quests") && <Pressable accessibilityRole="button" onPress={() => setResetting("all")} style={{ alignSelf: "flex-start", paddingVertical: 4 }}>
      <Text style={{ fontFamily: sans, fontSize: 13, color: C.blue, textDecorationLine: "underline" }}>{o.resetToEdit}</Text>
    </Pressable>}

    {section === "details" && <>
      <Field label={o.nameLabel}>
        <TextInput accessibilityLabel={o.nameLabel} value={draft.name} onChangeText={(v) => edit({ name: v })}
          maxLength={LIMITS.name} placeholder={o.namePlaceholder} placeholderTextColor={PLACEHOLDER} style={input} />
      </Field>
      <Field label={o.descriptionLabel}>
        <TextInput accessibilityLabel={o.descriptionLabel} value={draft.description} onChangeText={(v) => edit({ description: v })}
          maxLength={LIMITS.description} multiline placeholder={o.descriptionPlaceholder} placeholderTextColor={PLACEHOLDER}
          style={[input, { minHeight: 92, textAlignVertical: "top" }]} />
      </Field>

      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: C.glass, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: 10 }}>
        <ArtIcon name="map" size={17} color={C.blue} />
        <Text style={{ flex: 1, fontFamily: sans, fontSize: 13, lineHeight: 19, color: C.ink }}>
          {area.radius_m ? o.areaAuto((area.radius_m * 2 / 1000).toFixed(1)) : o.areaEmpty}
        </Text>
      </View>

      {/* After the first join these no longer change; they stay visible but can't be opened. */}
      <View pointerEvents={locked ? "none" : "auto"} style={{ gap: spacing.md, opacity: locked ? .55 : 1 }}>
      {GROUP_EVENT && <Field label={e.mode}>
        <TwoWays options={[["from_home", e.play.from_home], ["on_foot", e.play.on_foot]] as const} value={draft.play_mode}
          // From home has no walk to the Letter Keeper, so a spot for him no longer applies.
          onChange={(m) => edit(m === "from_home" ? { play_mode: m, style: "challenge", guide_mode: "near", guide_lat: null, guide_lng: null } : { play_mode: m })} />
        {problems.includes("homeQuests") && !locked && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{o.problems.homeQuests}</Text>}
      </Field>}
      {ON_FOOT_HUNT && !home && <Field label={f.style}>
        <TwoWays options={STYLES.map((v) => [v, f.styles[v]] as const)} value={draft.style} onChange={(style) => edit({ style })} />
        {problems.includes("flagsOnly") && !locked && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{o.problems.flagsOnly}</Text>}
      </Field>}
      <Field label={o.startLabel2}>
        <PickerRow label={o.startLabel2} icon={<Glyph><ToolIcon kind="calendar" /></Glyph>}
          title={o.timeAt(dateText(draft.starts_at), timeText(draft.starts_at))} onPress={() => setSheet("start")} />
      </Field>
      <Field label={o.endLabel2}>
        <PickerRow label={o.endLabel2} icon={<Glyph><ToolIcon kind="calendar" /></Glyph>}
          title={o.timeAt(dateText(draft.ends_at), timeText(draft.ends_at))} onPress={() => setSheet("end")} />
        {timeProblem && !locked && status !== "closed" && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{o.problems[timeProblem]}</Text>}
      </Field>

      <PickerRow label={o.routeLabel} icon={<Glyph><ToolIcon kind="landmark" /></Glyph>}
        title={o.route[draft.route_mode]} sub={o.routeSub[draft.route_mode]} onPress={() => setSheet("route")} />
      <PickerRow label={o.limitLabel} icon={<Glyph><ToolIcon kind="clock" /></Glyph>}
        title={draft.time_limit_min ? o.limitMinutes(draft.time_limit_min) : o.limitNone}
        sub={home ? undefined : o.limitSub} onPress={() => setSheet("limit")} />
      {GROUP_EVENT && <Field label={e.capsule}>
        <PickerRow label={e.capsule} icon={<Glyph><ToolIcon kind="calendar" /></Glyph>}
          title={draft.capsule_open_at ? e.capsuleOpens(formatDate(draft.capsule_open_at, language)) : e.capsuleNone} onPress={() => setSheet("capsule")} />
        {problems.includes("capsuleDate") && !locked && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{o.problems.capsuleDate}</Text>}
      </Field>}
      {!home && <Field label={o.guideLabel}>
        <PickerRow label={o.guideLabel} icon={<Image source={keeperPortrait} style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: C.brass }} />}
          title={o.guide[draft.guide_mode ?? "near"]} sub={o.guideSub[draft.guide_mode ?? "near"]} onPress={() => setSheet("guide")} />
      </Field>}
      </View>
      {!home && <Text style={{ fontFamily: sans, fontSize: 12, lineHeight: 18, color: C.muted }}>{o.guideNote}</Text>}

      {PICKUP_RADIUS_EDIT && !home && <Field label={o.pickupLabel}>
        <PickupCircle value={draft.pickup_radius_m} disabled={locked || status === "closed"} quests={quests} guide={guide} you={you}
          avatar={profile?.avatar as Record<string, unknown> | null | undefined} label={o.pickupLabel} metres={o.pickupMetres}
          onChange={(r) => edit({ pickup_radius_m: r })} />
      </Field>}

      <Toggle label={o.leaderboardLabel} on={draft.leaderboard_visible}
        onText={o.leaderboardOn} offText={o.leaderboardOff}
        onPress={() => edit({ leaderboard_visible: !draft.leaderboard_visible })} />

      {ORGANIZER_TOOLS && owner && <Field label={o.coAdmins}>
        {admins.map((a) => <View key={a.user} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radii.md, paddingVertical: 10, paddingHorizontal: spacing.md }}>
          <Avatar avatar={a.avatar} size={30} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 14, color: C.ink }}>{a.name}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`${o.removeCoAdmin} ${a.name}`} disabled={busy} onPress={() => removeAdmin(a)} hitSlop={6}>
            <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{o.removeCoAdmin}</Text>
          </Pressable>
        </View>)}
        {admins.length < MAX_CO_ADMINS && <Btn quiet title={o.addCoAdmin} disabled={busy} onPress={openPicker} />}
      </Field>}
    </>}

    {section === "quests" && <>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", alignSelf: "flex-start", backgroundColor: C.glass, borderRadius: radii.pill, padding: 3 }}>
        {(["map", "list"] as const).map((v) => <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: questView === v }}
          onPress={() => setQuestView(v)}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6, paddingHorizontal: 16, borderRadius: radii.pill, backgroundColor: questView === v ? C.white : "transparent", ...(questView === v ? shadows.card : null) }}>
          <ArtIcon name={v === "map" ? "map" : "quest"} size={15} color={questView === v ? C.blue : C.muted} />
          <Text style={{ fontFamily: sans, fontSize: 13, color: questView === v ? C.ink : C.muted }}>{o.questViews[v]}</Text>
        </Pressable>)}
      </View>

      {questView === "map" && <QuestMap quests={quests} ordered={draft.route_mode === "ordered"} you={you}
        guide={guide} placingGuide={placingGuide && !locked}
        hint={locked ? o.mapHintLocked : placingGuide ? o.guidePlaceHint : quests.length >= LIMITS.quests ? o.questFull(LIMITS.quests) : o.mapHint}
        onDrop={locked || quests.length >= LIMITS.quests ? null : drop}
        onOpen={(q) => { if (!locked) setEditing(q); }}
        onGuide={locked ? null : {
          move: () => setPlacingGuide(true),
          place: (lat, lng) => { edit({ guide_mode: "fixed", guide_lat: lat, guide_lng: lng }); setPlacingGuide(false); void haptics.success(); setToast(o.guidePlaced); },
        }} />}
      {questView === "map" && !locked && draft.guide_mode === "fixed" && !placingGuide && <Pressable accessibilityRole="button" onPress={() => setPlacingGuide(true)} style={{ alignSelf: "flex-start", paddingVertical: 4 }}>
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.blue, textDecorationLine: "underline" }}>{o.guideMove}</Text>
      </Pressable>}

      {questView === "list" && <>
      {!rows.length && <View style={{ gap: 4, paddingVertical: spacing.sm }}>
        <Text style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{o.noQuests}</Text>
        <Text style={{ fontFamily: sans, fontSize: 13, lineHeight: 20, color: C.muted }}>{HUNT_QUESTS ? o.noQuestsNote5 : o.noQuestsNote}</Text>
      </View>}
      {!!rows.length && <TaskList rows={rows} />}
      {locked ? null : quests.length < LIMITS.quests
        ? <Btn quiet title={o.addQuest} disabled={busy} onPress={() => setEditing(blankQuest(nextOrdinal(quests), null))} />
        : <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{o.questFull(LIMITS.quests)}</Text>}
      </>}
    </>}

    {section === "share" && <>
      {!ready && status !== "closed" && <View style={{ gap: 4 }}>
        {problems.map((p) => <Text key={p} style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>· {o.problems[p]}</Text>)}
      </View>}
      {!!code && <View style={{ alignItems: "center", gap: spacing.md, backgroundColor: C.white, borderRadius: radii.md, borderWidth: 1, borderColor: C.line, padding: spacing.lg, ...shadows.card }}>
        <Text style={{ fontFamily: sans, fontSize: 11, letterSpacing: 1.2, color: C.brassInk }}>{o.codeLabel}</Text>
        <Text selectable style={{ fontFamily: serif, fontSize: 34, letterSpacing: 8, color: C.ink }}>{code}</Text>
        <GiftQr value={shareLink(code)} label={o.qrAlt(code)} />
        <Text selectable style={{ fontFamily: sans, fontSize: 12, color: C.muted, textAlign: "center" }}>{shareLink(code)}</Text>
        <View style={{ flexDirection: "row", gap: spacing.sm, alignSelf: "stretch" }}>
          <View style={{ flex: 1 }}><Btn quiet title={o.copy} onPress={() => void Clipboard.setStringAsync(shareLink(code)).then(() => { void haptics.tick(); setToast(o.copied); })} /></View>
          <View style={{ flex: 1 }}><Btn quiet title={o.shareSheet} onPress={() => void Share.share({
            message: `${draft.name}\n${shareLink(code)}\n${Platform.OS === "web" ? appLink(code) : ""}`.trim(),
          }).catch(() => {})} /></View>
        </View>
      </View>}
      {status !== "closed" && <Btn title={status === "published" ? o.publishAgain : o.publish} disabled={!ready || busy} onPress={publish} />}
      {status === "published" && <Pressable accessibilityRole="button" onPress={close} style={{ alignSelf: "center", paddingVertical: 8 }}>
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax, textDecorationLine: "underline" }}>{o.closeHunt}</Text>
      </Pressable>}
    </>}

    {section === "review" && review === undefined && <View style={{ alignItems: "center", paddingVertical: spacing.xl }}><SealLoader size={44} /></View>}
    {section === "review" && review !== undefined && <>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <Stat label={o.reviewJoined} value={review?.stats.joined ?? 0} />
        <Stat label={o.reviewFinished} value={review?.stats.finished ?? 0} />
      </View>
      {!review?.members.length && <View style={{ alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xl }}>
        <ArtIcon name="user" size={36} color={C.blue} />
        <Text style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{o.reviewNobody}</Text>
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted, textAlign: "center" }}>{o.reviewNobodyNote}</Text>
      </View>}
      {review?.members.map((m, i) => <View key={m.user} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radii.md, paddingVertical: 10, paddingHorizontal: spacing.md }}>
        <Text style={{ width: 22, fontFamily: serif, fontSize: 16, color: i < 3 ? C.blue : C.muted, textAlign: "center" }}>{i + 1}</Text>
        <Avatar avatar={m.avatar} size={30} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{m.name}</Text>
          <Text style={{ fontFamily: sans, fontSize: 11, color: C.muted }}>{m.duration_s != null ? h.finishedIn(clockText(m.duration_s)) : o.stillGoing}</Text>
        </View>
        <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{h.rankPoints(m.points)}</Text>
        {ORGANIZER_TOOLS && <Pressable accessibilityRole="button" accessibilityLabel={`${o.reset} ${m.name}`} disabled={busy} onPress={() => setResetting({ user: m.user, name: m.name })} hitSlop={6}>
          <Text style={{ fontFamily: sans, fontSize: 13, color: C.blue }}>{o.reset}</Text>
        </Pressable>}
      </View>)}
      {ORGANIZER_TOOLS && !!review?.members.length && <Pressable accessibilityRole="button" disabled={busy} onPress={() => setResetting("all")} style={{ alignSelf: "center", paddingVertical: 8 }}>
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax, textDecorationLine: "underline" }}>{o.resetEveryone}</Text>
      </Pressable>}
      {!!review?.stats.per_quest.length && !!review.stats.joined && <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: sans, fontSize: 12, letterSpacing: 1, color: C.muted }}>{o.perQuest}</Text>
        {review.stats.per_quest.map((s) => {
          const w = quests.find((x) => x.id === s.id);
          return <View key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 13, color: C.ink }}>{w?.name ?? s.id}</Text>
            <Text style={{ fontFamily: serif, fontSize: 13, color: C.blue }}>{s.done} / {review.stats.joined}</Text>
          </View>;
        })}
      </View>}
    </>}

    {!!toast && <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 13, color: C.blue, textAlign: "center" }}>{toast}</Text>}

    <Sheet open={sheet === "route"} title={o.routeLabel} onClose={() => setSheet(null)}>
      {(["any", "ordered"] as const).map((m) => <SheetOption key={m} selected={draft.route_mode === m}
        icon={<Glyph><ToolIcon kind={m === "ordered" ? "landmark" : "anywhere"} /></Glyph>}
        title={o.route[m]} sub={o.routeSub[m]} onPress={() => { edit({ route_mode: m }); setSheet(null); }} />)}
    </Sheet>
    <Sheet open={sheet === "guide"} title={o.guideLabel} onClose={() => setSheet(null)}>
      <SheetOption selected={draft.guide_mode !== "fixed"} icon={<Glyph><ToolIcon kind="anywhere" /></Glyph>}
        title={o.guide.near} sub={o.guideSub.near}
        onPress={() => { edit({ guide_mode: "near", guide_lat: null, guide_lng: null }); setPlacingGuide(false); setSheet(null); }} />
      {/* A fixed guide needs his spot first: the map opens for it, and he only becomes fixed once placed. */}
      <SheetOption selected={draft.guide_mode === "fixed"} icon={<Glyph><ToolIcon kind="landmark" /></Glyph>}
        title={o.guide.fixed} sub={o.guideSub.fixed} onPress={placeGuide} />
    </Sheet>
    <Sheet open={sheet === "limit"} title={o.limitLabel} onClose={() => setSheet(null)}>
      {LIMIT_MINUTES.map((m) => <SheetOption key={String(m)} selected={draft.time_limit_min === m}
        icon={<Glyph><ToolIcon kind="clock" /></Glyph>}
        title={m ? o.limitMinutes(m) : o.limitNone} onPress={() => { edit({ time_limit_min: m }); setSheet(null); }} />)}
    </Sheet>
    <Sheet open={sheet === "capsule"} title={e.capsule} onClose={() => setSheet(null)}>
      <SheetOption selected={!draft.capsule_open_at} icon={<Glyph><ToolIcon kind="anywhere" /></Glyph>} title={e.capsuleNone} onPress={() => { edit({ capsule_open_at: null }); setSheet(null); }} />
      {([["m1", 1], ["y1", 12], ["y5", 60]] as const).map(([key, months]) => <SheetOption key={key} selected={draft.capsule_open_at === capsuleAfter(months)} icon={<Glyph><ToolIcon kind="clock" /></Glyph>}
        title={e.capsuleIn[key]} sub={formatDate(capsuleAfter(months), language)} onPress={() => { edit({ capsule_open_at: capsuleAfter(months) }); setSheet(null); }} />)}
      <SheetOption selected={false} icon={<Glyph><ToolIcon kind="calendar" /></Glyph>} title={e.capsuleDate} onPress={() => { if (!draft.capsule_open_at) edit({ capsule_open_at: capsuleAfter(1) }); setSheet("capsuleDate"); }} />
    </Sheet>
    <Sheet open={sheet === "capsuleDate"} title={e.capsule} onClose={() => setSheet(null)}>
      {!!draft.capsule_open_at && <WhenPicker language={language} value={draft.capsule_open_at} onChange={(v) => edit({ capsule_open_at: v })} o={o} />}
      {problems.includes("capsuleDate") && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax, paddingHorizontal: spacing.lg }}>{o.problems.capsuleDate}</Text>}
    </Sheet>
    <Sheet open={sheet === "start"} title={o.startLabel2} onClose={() => setSheet(null)}>
      <WhenPicker language={language} value={draft.starts_at} onChange={setStart} o={o} />
    </Sheet>
    <Sheet open={sheet === "end"} title={o.endLabel2} onClose={() => setSheet(null)}>
      <WhenPicker language={language} value={draft.ends_at}
        onChange={(v) => edit({ ends_at: v })} o={o} />
      {!!timeProblem && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax, paddingHorizontal: spacing.lg }}>{o.problems[timeProblem]}</Text>}
    </Sheet>

    <Sheet open={!!qrQuest?.qr_token} title={o.viewQuestQr} onClose={() => setQrQuest(null)}>
      {qrQuest?.qr_token && <QuestQrCard eventName={draft.name} name={qrQuest.name || o.unnamedSpot} ordinal={mapNumber(qrQuest)}
        lat={qrQuest.location_lat} lng={qrQuest.location_lng} token={qrQuest.qr_token} />}
      <Btn quiet title={o.cancel} onPress={() => setQrQuest(null)} />
    </Sheet>

    <Sheet open={!!resetting} title={resetting === "all" ? o.resetAllTitle : resetting ? o.resetOneTitle(resetting.name) : ""} onClose={() => setResetting(null)}>
      <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
        <Text style={{ fontFamily: sans, fontSize: 14, lineHeight: 21, color: C.ink }}>{o.resetSub}</Text>
        <Btn title={resetting === "all" ? o.resetEveryone : o.reset} disabled={busy} onPress={reset} />
        <Btn quiet title={o.cancel} onPress={() => setResetting(null)} />
      </View>
    </Sheet>
    <Sheet open={picking} title={o.pickFriend} onClose={() => setPicking(false)}>
      <ScrollView contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
        {friends?.length === 0 && <Text style={{ fontFamily: sans, fontSize: 14, color: C.muted, textAlign: "center", paddingVertical: spacing.md }}>{o.noFriends}</Text>}
        {friends?.filter((f) => !admins.some((a) => a.user === f.user)).map((f) => <Pressable key={f.user} accessibilityRole="button" disabled={busy} onPress={() => addAdmin(f)}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: pressed ? C.glass : C.white, borderWidth: 1, borderColor: C.line, borderRadius: radii.md, paddingVertical: 10, paddingHorizontal: spacing.md })}>
          <Avatar avatar={f.avatar} size={36} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 15, color: C.ink }}>{f.name}</Text>
          <ArtIcon name="plus" size={16} color={C.blue} />
        </Pressable>)}
      </ScrollView>
    </Sheet>

    {!!editing && <QuestEditor home={home} flags={ON_FOOT_HUNT && !home && draft.style === "orienteering"} huntId={id} eventName={draft.name} mapNumber={mapNumber(editing)} quest={editing} busy={busy}
      onClose={() => setEditing(null)} onSave={saveQuest}
      onDelete={editing.id ? () => deleteQuest(editing) : undefined} />}
  </Screen>;
}

const input = { fontFamily: sans, fontSize: 15, color: C.ink, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 12 } as const;

/**
 * A day and a clock time together, because an organized hunt starts and ends at a moment, not a date.
 * The calendar sets the day and the chips set the time; the minutes run in five-minute steps.
 */
function WhenPicker({ language, value, onChange, o }: {
  language: "zh" | "en"; value: string; onChange: (iso: string) => void; o: OrganizerText;
}) {
  const when = new Date(value);
  const withTime = (hours: number, minutes: number) => {
    const next = new Date(when);
    next.setHours(hours, minutes, 0, 0);
    onChange(next.toISOString());
  };
  const chip = (on: boolean) => ({
    minWidth: 46, alignItems: "center" as const, paddingVertical: 8, paddingHorizontal: 10, borderRadius: radii.sm,
    backgroundColor: on ? C.blue : C.white, borderWidth: 1, borderColor: on ? C.blue : C.line,
  });
  return <View style={{ gap: spacing.sm, paddingHorizontal: 10 }}>
    <MonthCalendar language={language} value={value} onChange={(v) => {
      // The calendar only moves the day; keep the time already chosen.
      const day = new Date(v), next = new Date(when);
      next.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
      onChange(next.toISOString());
    }} />
    <Text style={{ fontFamily: sans, fontSize: 12, letterSpacing: 1, color: C.muted }}>{o.timeLabel}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
      {Array.from({ length: 24 }, (_, hour) => <Pressable key={hour} accessibilityRole="radio"
        accessibilityState={{ selected: when.getHours() === hour }} onPress={() => withTime(hour, when.getMinutes())}
        style={chip(when.getHours() === hour)}>
        <Text style={{ fontFamily: serif, fontSize: 14, color: when.getHours() === hour ? C.white : C.ink }}>{String(hour).padStart(2, "0")}</Text>
      </Pressable>)}
    </ScrollView>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
      {Array.from({ length: 12 }, (_, i) => i * 5).map((minute) => <Pressable key={minute} accessibilityRole="radio"
        accessibilityState={{ selected: when.getMinutes() === minute }} onPress={() => withTime(when.getHours(), minute)}
        style={chip(when.getMinutes() === minute)}>
        <Text style={{ fontFamily: serif, fontSize: 14, color: when.getMinutes() === minute ? C.white : C.ink }}>:{String(minute).padStart(2, "0")}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={{ gap: 8 }}>
    <Text style={{ fontFamily: sans, fontSize: 12, letterSpacing: 1, color: C.muted }}>{label}</Text>
    {children}
  </View>;
}

function Toggle({ label, on, onText, offText, onPress }: { label: string; on: boolean; onText: string; offText: string; onPress: () => void }) {
  return <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={onPress}
    style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 12 }}>
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{label}</Text>
      <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{on ? onText : offText}</Text>
    </View>
    <View style={{ width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: on ? C.blue : C.line, alignItems: on ? "flex-end" : "flex-start" }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.white }} />
    </View>
  </Pressable>;
}

function Stat({ label, value }: { label: string; value: number }) {
  return <View style={{ flex: 1, alignItems: "center", gap: 2, backgroundColor: C.glass, borderRadius: radii.md, paddingVertical: spacing.md }}>
    <Text style={{ fontFamily: serif, fontSize: 26, color: C.ink }}>{value}</Text>
    <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{label}</Text>
  </View>;
}

function Note({ text }: { text: string }) {
  return <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: C.glass, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: 10 }}>
    <ArtIcon name="lock" size={16} color={C.muted} />
    <Text style={{ flex: 1, fontFamily: sans, fontSize: 13, color: C.ink }}>{text}</Text>
  </View>;
}

/** A choice between two ways, side by side. */
function TwoWays<T extends string>({ options, value, onChange }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: spacing.sm }}>
    {options.map(([v, title]) => { const on = value === v; return <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(v)}
      style={{ flex: 1, alignItems: "center", paddingVertical: 12, paddingHorizontal: 6, borderRadius: radii.md, backgroundColor: on ? C.glass : C.white, borderWidth: 1.5, borderColor: on ? C.blue : C.line }}>
      <Text style={{ fontFamily: serif, fontSize: 15, color: on ? C.ink : C.muted }}>{title}</Text>
    </Pressable>; })}
  </View>;
}
