import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../i18n";
import { C } from "../theme";
import { SealLoader } from "./SealLoader";

// On the web the loading screen is part of public/index.html, so it shows before any of the app's code has arrived.
// It stays while something here still needs it, then fades away for good.
let holds = 0;
const splash = () => document.getElementById("splash");
/** Moves the loading bar to a real stage (0 to 1). public/index.html draws it. */
const barAt = (to: number, secs?: number) => (window as { splashAt?: (to: number, secs?: number) => void }).splashAt?.(to, secs);
function letGo() {
  setTimeout(() => {
    const el = splash();
    if (holds || !el) return;
    barAt(1, .3);
    el.classList.add("done");
    setTimeout(() => el.remove(), 400);
  }, 50);
}

/** Keeps the loading screen up while mounted. Once it has gone, a later wait shows the small seal instead. */
export function LoadingScreen({ over = false }: { over?: boolean }) {
  const { t } = useLanguage();
  const [first] = useState(() => !!splash() && !splash()!.classList.contains("done"));
  useEffect(() => {
    if (!first) return;
    holds++;
    // The app is running. Once its page is up only the map is left, the longest part: glide towards the end until it is drawn.
    if (over) barAt(.92, 6); else barAt(.42);
    return () => { holds--; letGo(); };
  }, [first, over]);
  if (first || over) return null;
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.paper }}><SealLoader label={t("loading")} /></View>;
}
/** A shared link straight to another page: nothing there holds the loading screen, so it goes once that page is drawn.
 * Each page's code arrives after the app itself, and on a slow connection that can take seconds. */
export function useLoadingDone() {
  useEffect(() => {
    const look = setInterval(() => {
      if (splash() && !holds && !document.getElementById("root")?.innerText.trim()) return;
      clearInterval(look);
      letGo();
    }, 100);
    return () => clearInterval(look);
  }, []);
}
