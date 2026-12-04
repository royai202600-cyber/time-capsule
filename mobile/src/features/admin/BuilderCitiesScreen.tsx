import React, { useEffect, useMemo, useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { ArtIcon, type IconName } from "../../components/ArtIcon";
import { questPinFace } from "../quests/questArt";
import { useLanguage } from "../../i18n";
import { admin, can } from "../../services/admin";
import {
  builderCities,
  MAP_BUILDER_R4,
  settingsFor,
  type CityArea,
} from "../../services/builderCities";
import { builder, type Box } from "../../services/mapBuilder";
import { MAP_PMTILES_URL } from "../../services/publicCapsule";
import { C, spacing } from "../../theme";
import { LiveMap } from "../journey/live/LiveMap";
import { mapHtml } from "../journey/live/mapHtml";
import type { LiveMapHandle, LivePin } from "../journey/live/types";
import { useAdmin } from "./AdminShell";
import { cityText } from "./builderCityText";
import {
  AButton,
  Card,
  Choice,
  Failed,
  Field,
  Loading,
  Page,
  useLoad,
} from "./ui";

const suggestionIcons = {
  waypost: "pin",
  landmark: "map",
  spot: "locate",
  price: "shop",
  question: "quest",
  vessel: "cabinet",
} satisfies Record<string, IconName>;

export default function BuilderCitiesScreen() {
  if (!MAP_BUILDER_R4) return <Redirect href="/admin" />;
  return <CityList />;
}

function CityList() {
  const { language } = useLanguage(),
    t = cityText[language];
  const { role } = useAdmin();
  const list = useLoad(builderCities.list, [role]);
  const { region } = useLocalSearchParams<{ region?: string }>();
  const [id, setId] = useState(region ?? "tokyo"),
    [message, setMessage] = useState("");
  const city = list.data?.find((c) => c.id === id);
  return (
    <Page title={t.title}>
      {list.error ? (
        <Failed onRetry={list.reload} />
      ) : !list.data ? (
        <Loading />
      ) : (
        <>
          {[true, false].map((existing) => (
            <Card key={String(existing)}>
              <Text>{existing ? t.title : t.newCity}</Text>
              <Choice
                value={id}
                onChange={setId}
                options={list
                  .data!.filter((c) => !!c.settings === existing)
                  .map((c) => ({
                    value: c.id,
                    label:
                      settingsFor(c)[language === "zh" ? "name_zh" : "name_en"],
                  }))}
              />
            </Card>
          ))}
          <AButton
            tone="ghost"
            title={t.tiles + " · " + t.copy}
            onPress={() =>
              navigator.clipboard
                .writeText(
                  "Extend the Time Capsule Protomaps coverage for [city]. Verify its OSM administrative relation and build a local PMTiles archive. Report the bounds and size for review.",
                )
                .then(
                  () => setMessage(t.copied),
                  (e) => setMessage(e.message),
                )
            }
          />
          {!!message && <Text>{message}</Text>}
          {city && (
            <CityEditor
              key={id + JSON.stringify(city.settings)}
              area={city}
              reload={list.reload}
            />
          )}
        </>
      )}
    </Page>
  );
}
function CityEditor({ area, reload }: { area: CityArea; reload: () => void }) {
  const { role } = useAdmin(),
    { language } = useLanguage(),
    t = cityText[language];
  const editable = can(role, "edit");
  const [form, setForm] = useState(() => settingsFor(area)),
    [border, setBorder] = useState(() => JSON.stringify(form.border));
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [selection, setSelection] = useState<Box | null>(null),
    [viewport, setViewport] = useState<Box | null>(null),
    [picked, setPicked] = useState("");
  const ref = useRef<LiveMapHandle>(null);
  const html = useMemo(
    () =>
      mapHtml({
        pmtiles: MAP_PMTILES_URL,
        follow: false,
        builder: true,
        reportBounds: true,
        center: { lat: form.center_lat, lng: form.center_lng },
      }),
    [area.id],
  );
  useEffect(() => {
    ref.current?.command({
      type: "builder",
      border: form.border,
      grid: false,
      posts: [],
    });
  }, [form.border]);
  const framedCity = useRef<string | null>(null);
  useEffect(() => {
    if (!area.suggestions.length) {
      framedCity.current = null;
    } else if (framedCity.current !== area.id) {
      ref.current?.fit(
        area.suggestions.map(({ item }) => item),
        { pitch: 0, bearing: 0 },
      );
      framedCity.current = area.id;
    }
  }, [area.id, area.suggestions]);
  const pins: LivePin[] = area.suggestions.map(({ item, id }) => ({
    id,
    kind:
      item.type === "waypost"
        ? "waypost"
        : item.type === "landmark"
          ? "landmark"
          : item.type === "spot"
            ? "spot"
            : "quest",
    ...(item.type === "question" || item.type === "price"
      ? { quest: item.type, ...questPinFace(item.type, "blue", false, null) }
      : {}),
    draft: true,
    blue: true,
    vessel: "",
    lat: item.lat,
    lng: item.lng,
    label: language === "zh" ? item.name_zh : item.name_en,
    selected: picked === id,
  }));
  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
      reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const bounds = selection ?? viewport;
  const contains = (p: { lat: number; lng: number }) =>
    !!bounds &&
    p.lat >= bounds.south &&
    p.lat <= bounds.north &&
    p.lng >= bounds.west &&
    p.lng <= bounds.east;
  const inView = area.suggestions
    .filter((s) => contains(s.item))
    .map((s) => s.id);
  const file = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = () =>
      void run(async () => {
        const f = input.files?.[0];
        if (f) await builderCities.upload(area.id, JSON.parse(await f.text()));
      });
    input.click();
  };
  const route = (key: string) =>
    key === "border"
      ? "/admin/cities?region=" + area.id
      : key === "pool" || key === "calendar" || key === "optional"
        ? "/admin/hunts?tab=" +
          (key === "optional"
            ? "city"
            : key === "calendar"
              ? "calendar"
              : "pool") +
          "&region=" +
          area.id
        : key === "spawns"
          ? "/admin/capsules?place=" + area.id
          : "/admin/city/" + area.id;
  const complete = !!area.checks && Object.values(area.checks).every(Boolean);
  const fields = {
    name_zh: t.names[0],
    name_en: t.names[1],
    timezone: t.zone,
    currency: t.currency,
    usd_rate: t.rate,
    center_lat: t.lat,
    center_lng: t.lng,
    start_zoom: t.zoom,
  };
  const bulk = async (status: "live" | "hidden") => {
    const map = await admin.cityMap(area.id);
    for (const [kind, items] of [
      ["waypost", map.wayposts],
      ["spot", map.spots],
    ] as const) {
      const ids = items
        .filter(
          (p) =>
            contains(p) && p.status === (status === "live" ? "hidden" : "live"),
        )
        .map((p) => p.id);
      if (ids.length) await builder.setStatus(kind, ids, status, null);
    }
  };
  return (
    <>
      <Card>
        <Text>
          {form[language === "zh" ? "name_zh" : "name_en"]} ·{" "}
          {form.city_status === "draft"
            ? t.draft
            : form.city_status === "live"
              ? t.liveLabel
              : t.staffLabel}
        </Text>
        {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
          <Field
            key={key}
            label={fields[key]}
            value={String(form[key])}
            editable={editable}
            onChangeText={(v) => setForm({ ...form, [key]: v })}
          />
        ))}
        <Field
          multiline
          label={t.border}
          value={border}
          editable={editable}
          onChangeText={setBorder}
          style={{ maxHeight: 100 }}
        />
        {editable && (
          <AButton
            title={t.save}
            disabled={busy}
            onPress={() =>
              void run(() =>
                builderCities.save(area.id, {
                  ...form,
                  border: JSON.parse(border),
                }),
              )
            }
          />
        )}
      </Card>
      {!!message && (
        <Text accessibilityRole="alert" style={{ color: C.plum }}>
          {message}
        </Text>
      )}
      {area.settings && (
        <>
          <Card>
            <Text>{t.starter}</Text>
            <View style={{ height: 320 }}>
              <LiveMap
                ref={ref}
                html={html}
                state={{ you: null, reach: 400, pins }}
                onSelect={setPicked}
                onViewport={setViewport}
                onBuilder={(m) => {
                  if (m.type === "box") setSelection(m);
                }}
              />
            </View>
            {editable && (
              <>
                <AButton
                  title={t.copy}
                  tone="ghost"
                  onPress={() =>
                    void run(() =>
                      navigator.clipboard.writeText(
                        "Prepare a JSON starter pack for " +
                          form.name_en +
                          " (" +
                          area.id +
                          "). Follow scripts/seed-game-public-paths.py safety exclusions. Use the schema in docs/fixtures/tokyo-starter.json. Include named Wayposts with scenes, spawn spots with habitats, a Landmark, regional vessel ideas with description_zh, description_en and references and at least 30 sourced located questions and prices within 1.5 km of the Landmark. Border: " +
                          border,
                      ),
                    )
                  }
                />
                <AButton title={t.upload} onPress={file} />
                <AButton
                  title={t.box}
                  tone="ghost"
                  onPress={() => {
                    setSelection(null);
                    ref.current?.command({ type: "boxMode", on: true });
                  }}
                />
                <AButton
                  title={t.all + " (" + inView.length + ")"}
                  disabled={busy || !inView.length}
                  onPress={() =>
                    void run(() => builderCities.review(area.id, inView, true))
                  }
                />
                {selection &&
                  (["hidden", "live"] as const).map((status) => (
                    <AButton
                      key={status}
                      tone="ghost"
                      title={status === "hidden" ? t.hideArea : t.showArea}
                      onPress={() => void run(() => bulk(status))}
                    />
                  ))}
              </>
            )}
            {area.suggestions
              .filter((s) => !picked || s.id === picked)
              .map((s) => {
                const source = s.item.source_url ?? s.item.reference_url;
                return (
                  <View
                    key={s.id}
                    style={{
                      borderWidth: 1,
                      borderStyle: "dashed",
                      padding: spacing.sm,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.sm,
                    }}
                  >
                    <ArtIcon
                      name={suggestionIcons[s.item.type]}
                      size={20}
                      color={C.blue}
                    />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text>
                        {s.item[language === "zh" ? "prompt_zh" : "prompt_en"] ??
                          s.item[language === "zh" ? "name_zh" : "name_en"]}
                      </Text>
                      <Text style={{ color: C.muted, fontSize: 12 }}>
                        {t.kinds[s.item.type]}
                        {" · "}
                        {s.item.prompt_en
                          ? s.item[language === "zh" ? "name_zh" : "name_en"]
                          : form[language === "zh" ? "name_zh" : "name_en"]}
                      </Text>
                      {source?.startsWith("https://") && (
                        <Text
                          accessibilityRole="link"
                          style={{ color: C.blue, fontSize: 12 }}
                          onPress={() => void Linking.openURL(source)}
                        >
                          {t.source}
                        </Text>
                      )}
                    </View>
                    <View style={{ gap: 4, alignItems: "flex-end" }}>
                      {editable &&
                        [true, false].map((accept) => (
                          <AButton
                            small
                            key={String(accept)}
                            title={accept ? t.accept : t.remove}
                            disabled={busy}
                            onPress={() =>
                              void run(async () => {
                                await builderCities.review(
                                  area.id,
                                  [s.id],
                                  accept,
                                );
                              setPicked("");
                            })
                          }
                        />
                      ))}
                  </View>
                </View>
                );
              })}
          </Card>
          <Card>
            <Text>{t.check}</Text>
            {Object.entries(t.checks).map(([key, label]) => (
              <AButton
                key={key}
                small
                tone="ghost"
                title={
                  (key === "optional" ? "" : area.checks?.[key] ? "✓ " : "○ ") +
                  label +
                  " ›"
                }
                onPress={() => router.push(route(key) as never)}
              />
            ))}
            {editable && (
              <AButton
                title={t.staff}
                disabled={
                  busy ||
                  form.city_status === "staff" ||
                  (!complete && form.city_status !== "live")
                }
                onPress={() =>
                  void run(() => builderCities.status(area.id, "staff"))
                }
              />
            )}
            {role === "owner" && (
              <AButton
                title={t.live}
                disabled={busy || !complete || form.city_status !== "staff"}
                onPress={() =>
                  void run(() => builderCities.status(area.id, "live"))
                }
              />
            )}
          </Card>
        </>
      )}
    </>
  );
}
