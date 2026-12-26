import { useLanguage } from "../../i18n";

// Group events: a private hunt played From home or On foot, with a group capsule at the end.
export const eventStrings = {
  zh: {
    mode: "怎麼玩", play: { from_home: "在家玩", on_foot: "實地走" },
    here: (n: number) => `${n} 人在這裡`, start: "開始", goOn: "繼續", open: "進去看看", invite: "邀請朋友", shareCode: "分享代碼",
    inviteText: (name: string, code: string) => `一起來玩「${name}」！代碼：${code}`, copied: "已複製邀請，貼給朋友吧。",
    opensIn: (when: string) => `${when}開始`, limit: (min: number) => `限時 ${min} 分鐘`, homeRules: "不用出門，你的角色會自己跳到每個圖釘。",
    imHere: "打卡", arrived: "到了！", right: "答對了！", wrong: "再想一下", next: "下一個", result: "看成績", points: (n: number) => `+${n} 分`, answerWas: (a: string) => `答案：${a}`,
    done: "完成！", timeUp: "時間到", over: "這場已經結束了", score: (n: number, all: number) => `${n} / ${all} 分`, stamp: "護照多了一枚銅色印章", you: "你", close: "關閉",
    remember: "加入你的回憶", memoryTitle: "你的回憶", photo: "加一張照片", changePhoto: "換一張", removePhoto: "拿掉照片", camera: "拍照", line: "你會記得什麼？",
    addMemory: "放進膠囊", added: "放進膠囊了", capsuleOpens: (d: string) => `${d} 打開`, noPhotoAccess: "需要相機或相簿權限才能選照片。", badPhoto: "這張照片打不開，換一張試試。",
    memoryLoad: "讀不到你之前寫的那一頁，請關掉再打開一次。",
    rewardError: "獎勵還沒送到。", retry: "再試一次",
    memoryError: "還沒存好，請再試一次。", memorySealed: "這顆膠囊已經封存了。",
    capsule: "團體膠囊", capsuleNone: "不放膠囊", capsuleIn: { m1: "結束後 1 個月", y1: "結束後 1 年", y5: "結束後 5 年" }, capsuleDate: "選日期",
  },
  en: {
    mode: "Played", play: { from_home: "From home", on_foot: "On foot" },
    here: (n: number) => `${n} ${n === 1 ? "person is" : "people are"} here`, start: "Start", goOn: "Continue", open: "Open", invite: "Invite people", shareCode: "Share the code",
    inviteText: (name: string, code: string) => `Join my hunt “${name}”! Code: ${code}`, copied: "Invite copied. Paste it to a friend.",
    opensIn: (when: string) => `Starts in ${when}`, limit: (min: number) => `${min}-minute limit`, homeRules: "Play from anywhere. Your figure jumps from pin to pin.",
    imHere: "Check in", arrived: "Arrived!", right: "That's it!", wrong: "Not quite", next: "Next", result: "See the result", points: (n: number) => `+${n} pts`, answerWas: (a: string) => `Answer: ${a}`,
    done: "All done!", timeUp: "Time's up", over: "This hunt has ended", score: (n: number, all: number) => `${n} / ${all} pts`, stamp: "A brass stamp for your passport", you: "You", close: "Close",
    remember: "Add your memory", memoryTitle: "Your memory", photo: "Add a photo", changePhoto: "Change photo", removePhoto: "Remove photo", camera: "Take a photo", line: "What will you remember?",
    addMemory: "Add to the capsule", added: "It's in the capsule", capsuleOpens: (d: string) => `Opens ${d}`, noPhotoAccess: "Allow the camera or photos to add a picture.", badPhoto: "That photo couldn't be opened. Try another.",
    memoryLoad: "We couldn't load the page you wrote. Close this and open it again.",
    rewardError: "Your reward hasn't arrived yet.", retry: "Try again",
    memoryError: "That didn't save. Please try again.", memorySealed: "This capsule is already sealed.",
    capsule: "Group capsule", capsuleNone: "No capsule", capsuleIn: { m1: "1 month after it ends", y1: "1 year after it ends", y5: "5 years after it ends" }, capsuleDate: "Pick a date",
  },
};
export const useEventText = () => eventStrings[useLanguage().language];
