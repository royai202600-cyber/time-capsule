import React, { useMemo, useState } from "react";
import { Pressable, Text, View, ScrollView } from "react-native";
import { router } from "expo-router";
import { C, sans } from "../../theme";
import { Avatar } from "../../components/Avatar";
import { useLanguage } from "../../i18n";
import { watch } from "../../services/adminWatch";
import { can } from "../../services/admin";
import { useAdmin } from "./AdminShell";
import { useWatchText } from "./watchStrings";
import {
  AButton,
  Card,
  Empty,
  Failed,
  Loading,
  Pill,
  Stat,
  useLoad,
} from "./ui";
import type { LivePin } from "../journey/live/types";
import { WatchMap } from "./WatchMap";

export function PrivateHunts({ id }: { id?: string }) {
  const { role } = useAdmin(),
    t = useWatchText(),
    list = useLoad(watch.list, [role, id]);
  if (id) return <Detail key={role + id} id={id} />;
  if (list.error) return <Failed onRetry={list.reload} />;
  if (!list.data) return <Loading />;
  if (!list.data.length) return <Empty text={t.empty} />;
  return (
    <View style={{ gap: 10 }}>
      {list.data.map((h) => (
        <Card
          key={h.id}
          label={h.name}
          onPress={() =>
            router.push(
              ("/admin/hunts?tab=private&id=" +
                encodeURIComponent(h.id)) as never,
            )
          }
        >
          <Text>{h.name}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Avatar avatar={h.organizer.avatar} size={32} />
            <Text>{h.organizer.name}</Text>
            <Pill label={t[h.state as "draft"] ?? h.state} />
          </View>
          <View style={{ flexDirection: "row", gap: 14 }}>
            <Stat label={t.players} value={h.players} />
            <Stat label={t.finishes} value={h.finishes} />
            <Stat label={t.reports} value={h.reports} />
          </View>
        </Card>
      ))}
    </View>
  );
}
function answerLabel(raw: unknown, language: "zh" | "en") {
  const value = raw as {
    answer?:
      | string
      | { text?: string; choice?: number; local_amount?: number; usd?: number };
    label?: Record<string, string>;
    currency?: string;
    aliases?: string[];
  };
  if (typeof value.answer === "string") return value.answer;
  if (value.label?.[language]) return value.label[language];
  if (value.answer?.text)
    return [value.answer.text, ...(value.aliases ?? [])].join(" · ");
  if (value.answer?.local_amount != null)
    return [value.currency, value.answer.local_amount]
      .filter(Boolean)
      .join(" ");
  return value.answer?.choice != null ? String(value.answer.choice + 1) : "—";
}
function Detail({ id }: { id: string }) {
  const { role } = useAdmin(),
    t = useWatchText(),
    d = useLoad(() => watch.detail(id, role), [id, role]);
  const { language } = useLanguage();
  const [answers, setAnswers] = useState<Record<string, unknown> | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [selected, select] = useState("");
  const h = d.data;
  const pins = useMemo<LivePin[]>(
    () =>
      h
        ? [
            ...h.quests.flatMap((q) =>
              q.lat == null || q.lng == null
                ? []
                : [
                    {
                      id: q.id,
                      lat: q.lat,
                      lng: q.lng,
                      label: q.name,
                      kind: "quest" as const,
                      quest: q.type as LivePin["quest"],
                      vessel: "",
                      selected: selected === q.id,
                    },
                  ],
            ),
            ...(h.guide.lat == null || h.guide.lng == null
              ? []
              : [
                  {
                    id: "guide",
                    lat: h.guide.lat,
                    lng: h.guide.lng,
                    kind: "keeper" as const,
                    label: t.guide,
                    vessel: "",
                  },
                ]),
          ]
        : [],
    [h, t.guide, selected],
  );
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  if (d.error) return <Failed onRetry={d.reload} />;
  if (!h) return <Loading />;
  return (
    <Card>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.replace("/admin/hunts?tab=private" as never)}
        style={{ alignSelf: "flex-start" }}
      >
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.blue }}>
          ‹ {t.private}
        </Text>
      </Pressable>
      <Text>{h.name}</Text>
      <WatchMap pins={pins} onSelect={select} />
      {h.guide.mode === "near" && <Text>{t.near}</Text>}
      {h.quests.map((q) => (
        <View key={q.id}>
          <Text style={{ fontWeight: q.id === selected ? "bold" : "normal" }}>
            {q.ordinal}. {q.name}
          </Text>
          {answers?.[q.id] != null && (
            <Text>{answerLabel(answers[q.id], language)}</Text>
          )}
        </View>
      ))}
      {can(role, "edit") && (
        <AButton
          disabled={busy}
          title={answers ? t.hideAnswers : t.answers}
          onPress={() => {
            if (answers) setAnswers(null);
            else void run(async () => setAnswers(await watch.answers(id)));
          }}
        />
      )}
      {h.players && (
        <>
          <Text>{t.progress}</Text>
          <ScrollView horizontal>
            <View>
              <View style={{ flexDirection: "row" }}>
                {[t.players, ...h.quests.map((q) => q.name), t.finishes].map(
                  (name, i) => (
                    <Text key={i} style={{ width: 110 }}>
                      {name}
                    </Text>
                  ),
                )}
              </View>
              {h.players.map((p) => (
                <View
                  key={p.person.id}
                  style={{ flexDirection: "row", alignItems: "center" }}
                >
                  <View style={{ width: 110 }}>
                    <Avatar avatar={p.person.avatar} size={24} />
                    <Text>{p.person.name}</Text>
                  </View>
                  {h.quests.map((q) => (
                    <Text key={q.id} style={{ width: 110 }}>
                      {p.steps[q.id]?.done
                        ? "✓"
                        : (p.steps[q.id]?.tries ?? "—")}
                    </Text>
                  ))}
                  <Text>{p.finished ? "✓" : "—"}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </>
      )}
      {can(role, "queue") && (
        <View style={{ alignSelf: "flex-start" }}>
          <AButton
            small
            tone="ghost"
            disabled={busy}
            title={h.hidden ? t.show : t.hide}
            onPress={() =>
              void run(async () => {
                await watch.visibility(id, !h.hidden);
                d.reload();
              })
            }
          />
        </View>
      )}
      {!!error && <Text accessibilityRole="alert">{error}</Text>}
    </Card>
  );
}
