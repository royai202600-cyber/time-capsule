// Mandarin in Today's Hunt: before the usual question at pins 1 and 2, the Letter Keeper asks one quick
// question about a word. The words and each day's lessons come from Codex's MANDARIN_BACKEND, the same for
// everyone. Until it is live, development builds play a sample kept in memory; production shows none of this.
import type { Quest } from "./quests";
import { supabase } from "./supabase";
import { MANDARIN_BACKEND } from "./mandarinFlag";
export { MANDARIN_BACKEND };
export const MANDARIN_SAMPLE = !MANDARIN_BACKEND && typeof __DEV__ !== "undefined" && __DEV__;
export const MANDARIN = MANDARIN_BACKEND || MANDARIN_SAMPLE;
/** Hong Kong and Macau speak Cantonese, so the lessons start with Taipei only. */
export const MANDARIN_CITY = "taipei";

/** `picture` is a sticker's art key, or null for a word with no drawing. */
export type Word = { id: string; zh: string; pinyin: string; en: string; picture: string | null };
export type LessonKind = "listen" | "build" | "sign";
/**
 * The answer comes with the lesson on purpose: a lesson gives no points, the app marks it, and a missed one
 * comes back until it is right. `text_zh` is the sentence to build or the sign to read.
 */
export type Lesson = {
  lesson_id: string; kind: LessonKind; prompt_zh: string; prompt_en: string;
  text_zh: string; text_pinyin: string;
  answer: string[]; options: string[]; words: Word[]; done: boolean;
};
export type Topic = "language" | "food" | "city";
export type Learning = {
  words: (Word & { learned_at: string })[];
  topics: { topic: Topic; known: number; total: number }[];
  streak: number; hunts_done: number;
};

export const wordOf = (l: Lesson, id: string) => l.words.find((w) => w.id === id);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);
/** Right with every answer word, in order. Saying hello first or thank you last is polite, not wrong. */
export const lessonRight = (l: Lesson, picked: string[]) => same(picked, l.answer)
  || (l.kind === "build" && same(picked.slice(picked[0] === "hello" ? 1 : 0, picked[picked.length - 1] === "thank-you" ? -1 : undefined), l.answer));
/** A new order that differs from the given one whenever it can, so a lesson that comes back isn't answered by position. */
export function reshuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out.length > 1 && out.every((x, i) => x === list[i]) ? [...out.slice(1), out[0]!] : out;
}
/** The lesson still to answer before this quest's own question. */
export const lessonDue = (q: Quest | null): Lesson | null => MANDARIN && q?.lesson && !q.lesson.done && !q.done ? q.lesson : null;

export const mandarin = {
  /** Development only: gives Taipei's first two quests a sample lesson. */
  withSample(city: string, quests: Quest[]): Quest[] {
    if (!MANDARIN_SAMPLE || city !== MANDARIN_CITY) return quests;
    return quests.map((q) => {
      const lesson = LESSONS[q.ordinal - 1];
      return lesson ? { ...q, lesson: { ...lesson, done: finished.has(lesson.lesson_id) } } : q;
    });
  },
  /** Saves the lesson's words as learned. Safe to repeat. */
  async done(city: string, ordinal: number, lesson: Lesson): Promise<void> {
    if (MANDARIN_BACKEND) {
      const { error } = await supabase.rpc("todays_hunt_lesson_done" as never, { p_city: city, p_ordinal: ordinal, p_lesson_id: lesson.lesson_id } as never);
      if (error) throw new Error(error.message);
      return;
    }
    finished.add(lesson.lesson_id);
    for (const id of lesson.answer) if (!learned.has(id)) learned.set(id, new Date().toISOString());
  },
  async learning(city: string): Promise<Learning> {
    if (MANDARIN_BACKEND) {
      const { data, error } = await supabase.rpc("my_learning" as never, { p_city: city } as never);
      if (error) throw new Error(error.message);
      return data as Learning;
    }
    return {
      words: [...learned].map(([id, learned_at]) => ({ ...WORDS[id]!, learned_at })),
      topics: [{ topic: "language", known: learned.size, total: Object.keys(WORDS).length }, { topic: "food", known: 3, total: 16 }, { topic: "city", known: 2, total: 14 }],
      streak: 4, hunts_done: 6,
    };
  },
};

// ---- development sample ----
const word = (id: string, zh: string, pinyin: string, en: string, picture: string | null = null): [string, Word] => [id, { id, zh, pinyin, en, picture }];
const WORDS: Record<string, Word> = Object.fromEntries([
  word("want", "我要", "wǒ yào", "I'd like"), word("thanks", "謝謝", "xièxie", "thank you"),
  word("beef-noodles", "牛肉麵", "niúròumiàn", "beef noodles", "beef-noodles"), word("lu-rou-fan", "魯肉飯", "lǔròufàn", "braised pork rice", "lu-rou-fan"),
  word("bubble-tea", "珍珠奶茶", "zhēnzhū nǎichá", "bubble tea", "bubble-tea"), word("exit", "出口", "chūkǒu", "exit"),
  word("toilet", "廁所", "cèsuǒ", "toilet"), word("metro", "捷運站", "jiéyùnzhàn", "metro station"),
]);
const pick = (...ids: string[]) => ids.map((id) => WORDS[id]!);
/** One of each kind; `?lesson=sign` in a development address asks the sign at both pins instead. */
export const SAMPLE_LESSONS: Record<LessonKind, Lesson> = {
  listen: { lesson_id: "sample-listen", kind: "listen", prompt_zh: "我說的是哪一個？", prompt_en: "Which one did I say?", text_zh: "珍珠奶茶", text_pinyin: "zhēnzhū nǎichá",
    answer: ["bubble-tea"], options: ["beef-noodles", "bubble-tea", "lu-rou-fan"], words: pick("beef-noodles", "bubble-tea", "lu-rou-fan"), done: false },
  build: { lesson_id: "sample-build", kind: "build", prompt_zh: "想點牛肉麵，怎麼說？", prompt_en: "Say it in Mandarin: I'd like beef noodles.", text_zh: "我要牛肉麵", text_pinyin: "Wǒ yào niúròumiàn",
    answer: ["want", "beef-noodles"], options: ["beef-noodles", "thanks", "want"], words: pick("want", "beef-noodles", "thanks"), done: false },
  sign: { lesson_id: "sample-sign", kind: "sign", prompt_zh: "這個牌子是什麼意思？", prompt_en: "What does this sign say?", text_zh: "出口", text_pinyin: "chūkǒu",
    answer: ["exit"], options: ["toilet", "exit", "metro"], words: pick("exit", "toilet", "metro"), done: false },
};
const wantsSign = () => MANDARIN_SAMPLE && typeof window !== "undefined" && !!window.location?.search?.includes("lesson=sign");
const LESSONS = wantsSign() ? [SAMPLE_LESSONS.sign, SAMPLE_LESSONS.sign] : [SAMPLE_LESSONS.listen, SAMPLE_LESSONS.build];
const finished = new Set<string>();
const learned = new Map<string, string>();
