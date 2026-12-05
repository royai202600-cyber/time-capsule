import React, { useEffect, useMemo, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useLanguage } from "../../i18n";
import {
  MAP_BUILDER_R6,
  watch,
  type BankFilters,
} from "../../services/adminWatch";
import { huntCity, type PoolEntry } from "../../services/adminHuntLoop";
import { can } from "../../services/admin";
import { useAdmin } from "./AdminShell";
import { useWatchText } from "./watchStrings";
import { useHuntLoopText } from "./huntLoopStrings";
import { AButton, Card, Choice, Empty, Failed, Loading, Page } from "./ui";
import { PoolCard, PoolSheet } from "./QuestionPool";
import { C, sans, spacing } from "../../theme";
import { WatchMap } from "./WatchMap";
import type { LivePin } from "../journey/live/types";

export default function QuestionBank() {
  if (!MAP_BUILDER_R6) return <Redirect href="/admin" />;
  return <Bank />;
}
function Bank() {
  const { role, cities } = useAdmin(),
    { language } = useLanguage(),
    t = useWatchText(),
    h = useHuntLoopText();
  const compact = useWindowDimensions().width < 600;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const params = useLocalSearchParams<{
    city?: string;
    lat?: string;
    lng?: string;
    zh?: string;
    en?: string;
  }>();
  const initial =
    params.lat && params.lng && params.city
      ? {
          location_lat: Number(params.lat),
          location_lng: Number(params.lng),
          place_zh: params.zh ?? "",
          place_en: params.en ?? "",
        }
      : undefined;
  const [filters, setFilters] = useState<BankFilters>({
    city: params.city ?? "all",
    type: "all",
    status: "all",
    located: "all",
    used: "all",
  });
  const [rows, setRows] = useState<PoolEntry[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(false);
  const [revision, reload] = useState(0),
    [map, setMap] = useState(false),
    [open, setOpen] = useState<PoolEntry | "new" | null>(
      initial ? "new" : null,
    );
  const [limit, setLimit] = useState(50);
  useEffect(() => {
    let active = true;
    setError(false);
    setLoading(true);
    (async () => {
      let next: string | null = null;
      const all: PoolEntry[] = [];
      do {
        const page = await watch.bank(filters, next);
        if (!active) return;
        all.push(...page.items);
        next = page.next_cursor;
      } while (next && (map || all.length < limit));
      setRows(all);
      setCursor(next);
      setLoading(false);
    })().catch(() => {
      if (active) {
        setError(true);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [filters, revision, role, map, limit]);
  const pins = useMemo<LivePin[]>(
    () =>
      rows.flatMap((e) =>
        e.location_lat == null || e.location_lng == null
          ? []
          : [
              {
                id: e.id,
                kind: "quest",
                quest: e.type,
                blue: true,
                vessel: "",
                lat: e.location_lat,
                lng: e.location_lng,
                label: language === "zh" ? e.place_zh : e.place_en,
              },
            ],
      ),
    [rows, language],
  );
  const options = {
    city: [
      ["all", t.allCities],
      ...cities.map((c) => [
        huntCity(c.id),
        language === "zh" ? c.name_zh : c.name_en,
      ]),
    ],
    type: [
      ["all", t.all],
      ["question", h.type.question],
      ["price", h.type.price],
    ],
    status: [
      ["all", t.all],
      ["draft", t.draft],
      ["published", t.published],
      ["hidden", t.hidden],
    ],
    located: [
      ["all", t.all],
      ["yes", t.yes],
      ["no", t.no],
    ],
    used: [
      ["all", t.all],
      ["yes", t.yes],
      ["no", t.no],
    ],
  };
  const labels = {
    city: t.city,
    type: t.type,
    status: t.status,
    located: t.located,
    used: t.usedFilter,
  };
  const keys = Object.keys(options) as (keyof BankFilters)[];
  const active = keys
    .filter((key) => filters[key] !== "all")
    .map((key) => {
      const value = options[key].find(([id]) => id === filters[key])?.[1];
      return key === "located" || key === "used"
        ? labels[key] + " · " + value
        : value;
    });
  const seed = open === "new" ? initial : undefined;
  const cityName = (id: string) => {
    const c = cities.find((x) => huntCity(x.id) === id);
    return c ? (language === "zh" ? c.name_zh : c.name_en) : id;
  };
  return (
    <Page
      title={t.questions}
      right={
        <AButton title={map ? t.list : t.map} onPress={() => setMap(!map)} />
      }
    >
      <Card>
        {compact && (
          <AButton
            small
            tone="ghost"
            title={
              [t.filters, ...active].join(" · ") + (filtersOpen ? " ▴" : " ▾")
            }
            onPress={() => setFiltersOpen(!filtersOpen)}
          />
        )}
        {(!compact || filtersOpen) &&
          keys.map((k) => (
            <View key={k} style={{ gap: 6 }}>
              <Text style={{ fontFamily: sans, fontSize: 12, letterSpacing: 1, color: C.muted }}>{labels[k]}</Text>
              <Choice
                value={filters[k]}
                onChange={(v) => {
                  setLimit(50);
                  setFilters({ ...filters, [k]: v });
                }}
                options={options[k].map(([value, label]) => ({ value, label }))}
              />
            </View>
          ))}
      </Card>
      {can(role, "edit") && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <AButton small title={t.add} disabled={filters.city === "all"} onPress={() => setOpen("new")} />
          {filters.city === "all" && <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted, flexShrink: 1 }}>{t.newCity}</Text>}
        </View>
      )}
      {error ? (
        <Failed onRetry={() => reload((n) => n + 1)} />
      ) : loading ? (
        <Loading />
      ) : !rows.length ? (
        <Empty text={t.noQuestions} />
      ) : map ? (
        <WatchMap
          pins={pins}
          onSelect={(id) => setOpen(rows.find((e) => e.id === id) ?? null)}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {rows.map((e) => (
            <PoolCard
              key={e.id}
              entry={e}
              city={filters.city === "all" ? cityName(e.city) : undefined}
              onPress={() => setOpen(e)}
            />
          ))}
          {cursor && (
            <View style={{ alignItems: "center" }}>
              <AButton small tone="ghost" title={t.more} onPress={() => setLimit((n) => n + 50)} />
            </View>
          )}
        </View>
      )}
      {open && (
        <PoolSheet
          key={open === "new" ? "new" : open.id}
          entry={open === "new" ? null : open}
          seed={seed}
          city={open === "new" ? filters.city : open.city}
          mayEdit={can(role, "edit")}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            reload((n) => n + 1);
          }}
        />
      )}
    </Page>
  );
}
