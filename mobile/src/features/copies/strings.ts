import { useLanguage } from "../../i18n";

// Copies on the Cabinet and after a catch. Since 2026-12-10 sending never uses a copy (#279):
// copies only count toward levelling up the city later.
const strings = {
  zh: {
    count: (n: number | null) => n === null ? "∞" : `×${n}`,
    label: (n: number | null) => n === null ? "" : `收集了 ${n} 份`,
    noCopies: "這個容器用完了，再抓到一個才能寄出。",
  },
  en: {
    count: (n: number | null) => n === null ? "∞" : `×${n}`,
    label: (n: number | null) => n === null ? "" : `${n} ${n === 1 ? "copy" : "copies"} collected`,
    noCopies: "No copies left. Catch another one to send it.",
  },
};
export type CopiesText = typeof strings.zh;
export function useCopiesText(): CopiesText {
  const { language } = useLanguage();
  return strings[language];
}
