// Hunts in the admin: the question pool and each city's Today's Hunt calendar (HL-U5). One city at a time,
// chosen like the rest of the admin from the cities the server lists.
import React, { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { useLanguage } from "../../i18n";
import { huntCity } from "../../services/adminHuntLoop";
import { spacing } from "../../theme";
import { useAdmin } from "./AdminShell";
import { useHuntLoopText } from "./huntLoopStrings";
import { QuestionPool } from "./QuestionPool";
import { TodaysHuntCalendar } from "./TodaysHuntCalendar";
import { Choice, Loading, Page, Segmented } from "./ui";
import { MAP_BUILDER_R3 } from "../../services/cityHuntAdmin";
import { CityHuntList } from "./CityHuntList";
import { useCityHuntText } from "./cityHuntStrings";

import { MAP_BUILDER_R4 } from "../../services/builderCities";
import { MAP_BUILDER_R6 } from "../../services/adminWatch";
import { useWatchText } from "./watchStrings";
import { PrivateHunts } from "./PrivateHuntWatch";
export default function HuntsScreen() {
  const w = useWatchText();
  const h = useHuntLoopText();
  const t = useCityHuntText();
  const { language } = useLanguage();
  const { cities } = useAdmin();
  // Leaving a City Hunt comes back here with ?tab=city&region=<id>.
  const params = useLocalSearchParams<{ tab?: string; region?: string; id?: string }>();
  const requestedTab =
    MAP_BUILDER_R3 && params.tab === "city" ? "city" :
    MAP_BUILDER_R6 && params.tab === "private" ? "private" :
    MAP_BUILDER_R4 && params.tab === "calendar" ? "calendar" : undefined;
  const [tab, setTab] = useState<"pool" | "calendar" | "city" | "private">(requestedTab ?? (MAP_BUILDER_R6 ? "calendar" : "pool"));
  React.useEffect(() => {
    if (requestedTab) setTab(requestedTab);
  }, [requestedTab, params.id]);
  const [region, setRegion] = useState<string | null>(params.region ?? null);
  const city = cities.find((c) => c.id === region) ?? cities[0];
  return <Page title={h.title} note={MAP_BUILDER_R6 ? undefined : h.note}
    right={<Segmented value={tab} onChange={setTab} options={[...(MAP_BUILDER_R6 ? [] : [{ value: "pool" as const, label: h.poolTab }]), { value: "calendar", label: h.calendarTab }, ...(MAP_BUILDER_R3 ? [{ value: "city" as const, label: t.tab }] : []), ...(MAP_BUILDER_R6 ? [{ value: "private" as const, label: w.private }] : [])]} />}>
    {tab === "private" ? <PrivateHunts id={params.id} /> : !city ? <Loading /> : <View style={{ gap: spacing.lg }}>
      <Choice value={city.id} onChange={setRegion} options={cities.map((c) => ({ value: c.id, label: language === "zh" ? c.name_zh : c.name_en }))} />
      {tab === "city" ? <CityHuntList key={city.id} region={city.id} />
        : tab === "pool"
        ? <QuestionPool key={city.id} city={huntCity(city.id)} />
        : <TodaysHuntCalendar key={city.id} city={huntCity(city.id)} timezone={city.timezone} />}
    </View>}
  </Page>;
}
