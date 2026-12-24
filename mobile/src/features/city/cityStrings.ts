import { useLanguage } from "../../i18n";

// Your city, part of Today's Hunt: leveling up its six capsules.
export const cityStrings = {
  zh: {
    theirs: (name: string) => `${name}的台北`, people: (n: number) => `${n} 位居民`, level: (n: number) => `${n} 級`,
    ready: "可以升級", max: "最高級", levelWord: "等級", raise: (n: number) => `升到 ${n} 級`, others: (n: number) => `先讓每個膠囊都到 ${n} 級`, short: (n: number) => `還差 ${n} 金幣`,
    more: (n: number) => `+${n} 位居民`, now: "你的城市現在是", bigLevel: (n: number) => `${n} 級`, see: "看看你的城市",
    news: ["", "城市有了顏色", "更多顏色，更多人", "每條街都有樹了", "窗戶亮起來了", "城市的夜晚"],
    visit: "看城市", back: "回到你的城市", close: "關閉", retry: "再試一次", failed: "沒有成功，請再試一次。", notFriends: "只能看朋友的城市。",
    capsule: (name: string, level: string) => `${name}，${level}`,
  },
  en: {
    theirs: (name: string) => `${name}'s Taipei`, people: (n: number) => `${n} people`, level: (n: number) => `Level ${n}`,
    ready: "ready to level up", max: "Max level", levelWord: "Level", raise: (n: number) => `Level up to ${n}`, others: (n: number) => `First bring every capsule to level ${n}`, short: (n: number) => n === 1 ? "1 more coin needed" : `${n} more coins needed`,
    more: (n: number) => `+${n} people`, now: "Your city is now", bigLevel: (n: number) => `Level ${n}`, see: "See your city",
    news: ["", "Your city in colour", "More colour, more people", "Trees along every street", "Windows light up", "The city at night"],
    visit: "Visit city", back: "Back to your city", close: "Close", retry: "Try again", failed: "That didn't work. Please try again.", notFriends: "You can only visit a friend's city.",
    capsule: (name: string, level: string) => `${name}, ${level}`,
  },
};
export const useCityText = () => cityStrings[useLanguage().language];
