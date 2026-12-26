import { useLanguage } from "../../i18n";
import type { HuntStyle } from "../../services/onFoot";

// Hunts on foot: the style, the punch card, and replays of the routes people chose to save.
export const onFootStrings = {
  zh: {
    style: "玩法", styles: { challenge: "城市挑戰", orienteering: "定向越野" } as Record<HuntStyle, string>,
    noOthers: "玩的時候，沒有人看得到你在哪裡。",
    first: "領先", punch: "打孔", how: "走到這裡，再按「打孔」。", yourRun: "我的紀錄", total: "總時間", stop: (n: number, name: string, time: string | null) => `${n} ${name}${time ? `，${time}` : ""}`,
    share: "分享我的重播", seenBy: { private: "一起玩的人看得到你走過的路。", city: "所有人 30 天內都看得到你走過的路。" }, shared: "分享好了",
    failed: "沒有成功，請再試一次。", retry: "再試一次", replay: "看重播", replays: "重播", noReplays: "還沒有重播", demo: "示範", everyone: "所有人", mine: "我的", outdated: "路線改了，不能再看", best: (time: string) => `最快 ${time}`, again: "再跑一次", play: "播放", view: (name: string) => name ? `${name}的視角` : "你的視角", pause: "暫停", speed: "速度", whole: "看整條路線", time: "時間", you: "你", close: "關閉",
    route: "順序", routes: { any: "任意順序", ordered: "照順序" }, reach: "打卡距離（公尺）",
  },
  en: {
    style: "Style", styles: { challenge: "City Challenge", orienteering: "Orienteering" } as Record<HuntStyle, string>,
    noOthers: "Nobody sees where you are while you play.",
    first: "Leading", punch: "Punch", how: "Walk to this spot, then tap Punch.", yourRun: "Your run", total: "Total time", stop: (n: number, name: string, time: string | null) => `${n} ${name}${time ? `, ${time}` : ""}`,
    share: "Share my replay", seenBy: { private: "People in this hunt can see where you walked.", city: "For 30 days, everyone can see where you walked." }, shared: "Replay shared",
    failed: "That didn't work. Please try again.", retry: "Try again", replay: "Watch replays", replays: "Replays", noReplays: "No replays yet", demo: "Demo", everyone: "Everyone", mine: "Mine", outdated: "Course changed, can't be watched", best: (time: string) => `Best ${time}`, again: "Run it again", play: "Play", view: (name: string) => name ? `${name}'s view` : "Your view", pause: "Pause", speed: "Speed", whole: "Show the whole course", time: "Time", you: "You", close: "Close",
    route: "Order", routes: { any: "Any order", ordered: "In order" }, reach: "Check-in distance (m)",
  },
};
export const useOnFootText = () => onFootStrings[useLanguage().language];
