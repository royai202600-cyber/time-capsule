import { THROW_GAP } from "./dodgeFightRules";

const gap = (level: number) => THROW_GAP[Math.min(3, level)].toFixed(2).replace(/0$/, "");

const cardStrings = {
  zh: {
    pick: "選一張卡",
    cards: {
      homing: { name: "追蹤球", short: () => "自動瞄準", effect: (lv: number) => lv >= 3 ? "每個球都先打菁英" : lv === 2 ? "打空的球會轉向任何一列的敵人" : "打空的球會轉向旁邊一列的敵人" },
      frequent: { name: "快投", short: () => "丟得更快", effect: (lv: number) => `每 ${gap(lv)} 秒丟一個球` },
      hard: { name: "重擊", short: (lv: number) => `傷害 +${lv}`, effect: (lv: number) => `每個球多 ${lv} 點傷害` },
      restore: { name: "回復", short: (lv: number) => `生命 +${lv}`, effect: (lv: number) => `之後每關開始時回復 ${lv} 條命` },
      shield: { name: "護身", short: (lv: number) => `擋下 ${lv} 次`, effect: (lv: number) => `之後每關擋下最先 ${lv} 次攻擊` },
    },
  },
  en: {
    pick: "Pick a card",
    cards: {
      homing: { name: "Homing", short: () => "Finds its target", effect: (lv: number) => lv >= 3 ? "Every ball goes to an elite first" : lv === 2 ? "A ball that would miss finds an enemy in any lane" : "A ball that would miss curves to the next lane" },
      frequent: { name: "Frequent Hit", short: () => "Throws faster", effect: (lv: number) => `A throw every ${gap(lv)} s` },
      hard: { name: "Hard Hit", short: (lv: number) => `+${lv} damage`, effect: (lv: number) => `+${lv} damage per ball` },
      restore: { name: "Restore", short: (lv: number) => `+${lv} ${lv === 1 ? "life" : "lives"}`, effect: (lv: number) => `+${lv} ${lv === 1 ? "life" : "lives"} at the start of each later stage` },
      shield: { name: "Shield", short: (lv: number) => `Blocks ${lv} ${lv === 1 ? "hit" : "hits"}`, effect: (lv: number) => `Blocks the first ${lv === 1 ? "hit" : `${lv} hits`} of each later stage` },
    },
  },
} as const;
export default cardStrings;
