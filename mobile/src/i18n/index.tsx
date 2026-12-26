import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import appName from "../appName.json";
import { strings } from "./strings";
type Language = "zh" | "en";
type Value = {
  language: Language;
  setLanguage: (l: Language) => void;
  refreshStrings: () => void;
  t: (key: string, ...args: any[]) => string;
};
// The website can read the choice at once, so English players never see a flash of Chinese. Phones read it a moment later.
const saved = (): Language => { try { return localStorage.getItem("tc-lang") === "en" ? "en" : "zh"; } catch { return "zh"; } };
const Context = createContext<Value>({
  language: "zh",
  setLanguage: () => {},
  t: (k) => k,
  refreshStrings: () => { },
});
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [, setRevision] = useState(0);
  const refreshStrings = useCallback(() => setRevision(n => n + 1), []);
  const [language, set] = useState<Language>(saved);
  useEffect(() => {
    AsyncStorage.getItem("tc-lang").then((v) => {
      if (v === "en") set("en");
    });
  }, []);
  // The browser tab's name follows the language.
  useEffect(() => { if (typeof document !== "undefined") document.title = appName[language]; }, [language]);
  const setLanguage = (l: Language) => {
    set(l);
    void AsyncStorage.setItem("tc-lang", l);
  };
  const t = (k: string, ...args: any[]) => {
    const v = (strings[language] as any)[k] ?? (strings.zh as any)[k] ?? k;
    return typeof v === "function" ? v(...args) : v;
  };
  return (
    <Context.Provider value={{ language, setLanguage, t, refreshStrings }}>
      {children}
    </Context.Provider>
  );
}
export const useLanguage = () => useContext(Context);
