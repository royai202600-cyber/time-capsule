import React, { useMemo, useState } from "react";
import { Pressable, Text, View, ScrollView } from "react-native";
import { router } from "expo-router";
import { C, radii, sans, serif, spacing } from "../../theme";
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
  Section,
  Stat,
  useLoad,
  type Tone,
} from "./ui";
import { QuestGlyph } from "../hunt/QuestGlyph";
import { useQuestText } from "../quests/strings";
import { questKindOf, type AnyQuestType } from "../quests/questArt";

const STATE_TONE: Record<string, Tone> = { published: "blue", draft: "muted", ended: "muted", hidden: "plum" };
const label = { fontFamily: sans, fontSize: 12, letterSpacing: 1, color: C.muted } as const;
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
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
            <Text style={{ flex: 1, fontFamily: serif, fontSize: 17, lineHeight: 24, color: C.ink }}>{h.name}</Text>
            <Pill tone={STATE_TONE[h.state] ?? "muted"} label={t[h.state as "draft"] ?? h.state} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Avatar avatar={h.organizer.avatar} size={28} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 13, color: C.muted }}>{h.organizer.name}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 14 }}>
            <Stat label={t.players} value={h.players} />
            <Stat label={t.finishes} value={h.finishes} />
            <Stat label={t.reports} value={h.reports} tone={h.reports ? C.wax : C.ink} />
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
    q = useQuestText(),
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
      const m = e instanceof Error ? e.message : "";
      setError(/forbidden|not allowed|permission/i.test(m) ? t.forbidden : t.failed);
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
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
        <Text accessibilityRole="header" style={{ flex: 1, fontFamily: serif, fontSize: 22, lineHeight: 30, color: C.ink }}>{h.name}</Text>
        {h.hidden && <Pill tone="plum" label={t.hidden} />}
      </View>
      <WatchMap pins={pins} onSelect={select} />
      {h.guide.mode === "near" && <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{t.near}</Text>}

      <Section title={t.quests} right={can(role, "edit") ? <AButton small tone="ghost" disabled={busy}
        title={answers ? t.hideAnswers : t.answers}
        onPress={() => { if (answers) setAnswers(null); else void run(async () => setAnswers(await watch.answers(id))); }} /> : undefined}>
        <View style={{ gap: 6 }}>
          {h.quests.map((w) => {
            const on = w.id === selected;
            return <Pressable key={w.id} accessibilityRole="button" onPress={() => select(w.id)}
              style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: 10, paddingHorizontal: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: on ? C.blue : C.line, backgroundColor: on ? "#E6EEF7" : C.white }}>
              <Text style={{ width: 20, fontFamily: serif, fontSize: 15, color: C.blue, textAlign: "center" }}>{w.ordinal}</Text>
              <QuestGlyph type={w.type as AnyQuestType} size={16} color={C.blue} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{w.name}</Text>
                <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{q.kind[questKindOf(w.type as AnyQuestType)] ?? w.type}</Text>
                {answers?.[w.id] != null && <Text style={{ fontFamily: sans, fontSize: 13, color: C.plum }}>{t.answer} · {answerLabel(answers[w.id], language)}</Text>}
              </View>
            </Pressable>;
          })}
        </View>
      </Section>

      {h.players && <Section title={t.progress}>
        {!h.players.length ? <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{t.nobody}</Text> : <ScrollView horizontal>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 6 }}>
              <Text style={[label, { width: 150 }]}>{t.players}</Text>
              {h.quests.map((w) => <Text key={w.id} style={[label, { width: 44, textAlign: "center", letterSpacing: 0 }]}>{w.ordinal}</Text>)}
              <Text style={[label, { width: 64, textAlign: "center" }]}>{t.points}</Text>
              <Text style={[label, { width: 64, textAlign: "center" }]}>{t.done}</Text>
            </View>
            {h.players.map((p) => <View key={p.person.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 4 }}>
              <View style={{ width: 150, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Avatar avatar={p.person.avatar} size={26} />
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 13, color: C.ink }}>{p.person.name}</Text>
              </View>
              {h.quests.map((w) => {
                const step = p.steps[w.id];
                return <Text key={w.id} style={{ width: 44, textAlign: "center", fontFamily: step?.done ? serif : sans, fontSize: step?.done ? 15 : 12, color: step?.done ? C.blue : C.muted }}>
                  {step?.done ? "✓" : step?.tries ? t.tries(step.tries) : "·"}
                </Text>;
              })}
              <Text style={{ width: 64, textAlign: "center", fontFamily: serif, fontSize: 14, color: C.ink }}>{p.points}</Text>
              <Text style={{ width: 64, textAlign: "center", fontFamily: serif, fontSize: 15, color: p.finished ? C.blue : C.muted }}>{p.finished ? "✓" : "·"}</Text>
            </View>)}
          </View>
        </ScrollView>}
      </Section>}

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
      {!!error && <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{error}</Text>}
    </Card>
  );
}
