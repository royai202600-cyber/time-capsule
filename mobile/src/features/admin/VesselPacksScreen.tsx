import React, { useState } from "react";
import { Image, Linking, Text, View } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useSharedValue, withTiming } from "react-native-reanimated";
import { useLanguage } from "../../i18n";
import { admin, can } from "../../services/admin";
import {
  MAP_BUILDER_R5,
  vesselIdeas,
  uploadPack,
  reviewPack,
  publishPack,
  packFiles,
  type Idea,
  type Pack,
} from "../../services/vesselPacks";
import { Vessel } from "../../components/Vessel";
import { useAdmin } from "./AdminShell";
import { styleBlock } from "./vesselPackPrompt";
import {
  AButton,
  Card,
  Choice,
  Empty,
  Failed,
  Field,
  Loading,
  Page,
  Pill,
  useLoad,
} from "./ui";
import { packText } from "./packStrings";

export default function VesselPacksScreen() {
  if (!MAP_BUILDER_R5) return <Redirect href="/admin" />;
  return <Ideas />;
}
function Ideas() {
  const { language } = useLanguage(),
    t = packText[language],
    { role, cities } = useAdmin();
  const initial = useLocalSearchParams<{ region?: string }>();
  const [region, setRegion] = useState(initial.region ?? "taipei"),
    [id, setId] = useState("");
  const list = useLoad(vesselIdeas, [role]),
    ideas = list.data?.filter((i) => i.region === region) ?? [];
  const current = ideas.find((i) => i.id === id) ?? ideas[0];
  const regions = Array.from(
    new Set([
      ...cities.map((c) => c.id),
      ...(list.data ?? []).map((i) => i.region),
    ]),
  );
  return (
    <Page title={t.title}>
      <Choice
        value={region}
        onChange={setRegion}
        options={regions.map((r) => ({
          value: r,
          label:
            cities.find((c) => c.id === r)?.[
              language === "zh" ? "name_zh" : "name_en"
            ] ?? r,
        }))}
      />
      {list.error ? (
        <Failed onRetry={list.reload} />
      ) : !list.data ? (
        <Loading />
      ) : !current ? (
        <Empty text={t.empty} />
      ) : (
        <>
          <Choice
            value={current.id}
            onChange={setId}
            options={ideas.map((i) => ({
              value: i.id,
              label: language === "zh" ? i.name_zh : i.name_en,
            }))}
          />
          <IdeaDetail key={current.id} idea={current} reload={list.reload} />
        </>
      )}
    </Page>
  );
}
function IdeaDetail({ idea, reload }: { idea: Idea; reload: () => void }) {
  const { role } = useAdmin(),
    { language } = useLanguage(),
    t = packText[language];
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setMessage("");
    try {
      await f();
      reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const choose = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = ".json,.webp";
    input.onchange = () => {
      if (input.files?.length)
        void run(() => uploadPack(idea, Array.from(input.files!)));
    };
    input.click();
  };
  const prompt = [
    styleBlock,
    "Use gpt-image-2 with design/art/style-sheet.png and follow design/art/VESSEL-SOP.md. Draw the signature object itself. Exclude brands, sacred objects, official emblems and lettering.",
    idea.region +
      " · " +
      idea.name_zh +
      " / " +
      idea.name_en +
      " · " +
      idea.tier,
    idea.description,
    idea.reference_url,
    "Opening: " + idea.opening + "; idle: " + idea.idle,
    "Make the closed assembled illustration first. Isolate aligned parts from that image on one 1024 px canvas. Record measured pivots, mouth and baseY. Make classic pack files using docs/fixtures/classic-mixtape as the format: assembled.webp, layer-<name>.webp, motion.json, crack.webp, preview-40.webp and preview-120.webp. Check the closed stack, idle and opening at phone size.",
  ].join("\n\n");
  return (
    <Card>
      <Text>
        {idea.name_zh} / {idea.name_en}
      </Text>
      <Text>{idea.description}</Text>
      <Text
        accessibilityRole="link"
        onPress={() => void Linking.openURL(idea.reference_url)}
      >
        {idea.reference_url}
      </Text>
      <Pill label={idea.kind + " · " + idea.tier} />
      {idea.done && <Pill label={t.done} />}
      <AButton
        title={t.copy}
        tone="ghost"
        onPress={() =>
          navigator.clipboard.writeText(prompt).then(
            () => setMessage(t.copied),
            (e) => setMessage(e.message),
          )
        }
      />
      {can(role, "edit") && !idea.done && (
        <AButton title={t.upload} disabled={busy} onPress={choose} />
      )}
      {!!message && <Text accessibilityRole="alert">{message}</Text>}
      {idea.packs
        .filter((p) => p.state !== "uploading")
        .map((p) => (
          <Review key={p.id} p={p} idea={idea} run={run} busy={busy} />
        ))}
    </Card>
  );
}
function Review({
  p,
  idea,
  run,
  busy,
}: {
  p: Pack;
  idea: Idea;
  run: (fn: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
}) {
  const { language } = useLanguage(),
    t = packText[language],
    { role } = useAdmin(),
    preview = useLoad(() => packFiles(p), [p.id]);
  const [note, setNote] = useState(""),
    [kind, setKind] = useState<"spawn" | "landmark" | "shop">("spawn"),
    [price, setPrice] = useState("20");
  const [tier, setTier] = useState(idea.tier === "earned" ? "rare" : idea.tier),
    [regions, setRegions] = useState(idea.region);
  const [fromHour, setFromHour] = useState(""),
    [toHour, setToHour] = useState(""),
    [fromDate, setFromDate] = useState(""),
    [toDate, setToDate] = useState("");
  const landmarks = useLoad(
    async () =>
      kind === "landmark"
        ? (await admin.cityMap(idea.region)).wayposts.filter(
            (w) => w.kind === "landmark",
          )
        : [],
    [kind, idea.region],
  );
  const [landmark, setLandmark] = useState("");
  const lift = useSharedValue(0);
  const files = preview.data;
  return (
    <Card>
      <Pill label={t.states[p.state]} />
      {p.note && <Text>{p.note}</Text>}
      {preview.error ? (
        <Failed onRetry={preview.reload} />
      ) : !files ? (
        <Loading />
      ) : (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {(["closed", "idle", "open", "crack"] as const).map((mode) => (
              <View key={mode}>
                <Text>{t[mode]}</Text>
                <View>
                  <Vessel
                    kind="mixtape"
                    mode="illustrated"
                    size={120}
                    preview={files.spec}
                    idle={mode === "idle"}
                    lidLift={mode === "open" ? lift : undefined}
                  />
                  {mode === "crack" && (
                    <Image
                      source={{ uri: files.crack }}
                      style={{ position: "absolute", width: 120, height: 120 }}
                    />
                  )}
                </View>
                {mode === "open" && (
                  <AButton
                    small
                    title={t.open}
                    onPress={() => {
                      lift.value = 0;
                      lift.value = withTiming(1, { duration: 1100 });
                    }}
                  />
                )}
              </View>
            ))}
            {[40, 120].map((size) => (
              <View key={size}>
                <Text>{size} px</Text>
                <Image
                  source={{ uri: size === 40 ? files.small : files.large }}
                  style={{ width: size, height: size }}
                />
              </View>
            ))}
          </View>
          {p.state === "review" && can(role, "edit") && (
            <>
              <Field label={t.note} value={note} onChangeText={setNote} />
              {role === "owner" && (
                <AButton
                  title={t.approve}
                  disabled={busy}
                  onPress={() => void run(() => reviewPack(p, true, note))}
                />
              )}
              <AButton
                title={t.back}
                disabled={busy || !note.trim()}
                onPress={() => void run(() => reviewPack(p, false, note))}
              />
            </>
          )}
          {p.state === "approved" && can(role, "edit") && (
            <>
              <Choice
                value={kind}
                onChange={setKind}
                options={Object.entries(t.kinds).map(([value, label]) => ({
                  value: value as typeof kind,
                  label,
                }))}
              />
              {kind === "spawn" ? (
                <>
                  <Choice
                    value={tier}
                    onChange={setTier}
                    options={Object.entries(t.tiers).map(([value, label]) => ({
                      value,
                      label,
                    }))}
                  />
                  <Field
                    label={t.regions}
                    value={regions}
                    onChangeText={setRegions}
                  />
                  <Field
                    label={t.fromHour}
                    value={fromHour}
                    onChangeText={setFromHour}
                  />
                  <Field
                    label={t.toHour}
                    value={toHour}
                    onChangeText={setToHour}
                  />
                  <Field
                    label={t.fromDate}
                    value={fromDate}
                    onChangeText={setFromDate}
                  />
                  <Field
                    label={t.toDate}
                    value={toDate}
                    onChangeText={setToDate}
                  />
                </>
              ) : kind === "shop" ? (
                <Field label={t.price} value={price} onChangeText={setPrice} />
              ) : (
                <Choice
                  value={landmark}
                  onChange={setLandmark}
                  options={(landmarks.data ?? []).map((w) => ({
                    value: w.id,
                    label: language === "zh" ? w.name_zh : w.name_en,
                  }))}
                />
              )}
              <AButton
                title={t.publish}
                disabled={busy || (kind === "landmark" && !landmark)}
                onPress={() =>
                  void run(() =>
                    publishPack(p, {
                      kind,
                      tier,
                      regions: regions.split(",").map((r) => r.trim()),
                      price: Number(price),
                      landmark,
                      fromHour: fromHour || null,
                      toHour: toHour || null,
                      fromDate: fromDate || null,
                      toDate: toDate || null,
                    }),
                  )
                }
              />
            </>
          )}
        </>
      )}
    </Card>
  );
}
