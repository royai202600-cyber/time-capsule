// F2 (docs/design/fight-system.md, "Dungeon"): Today's Hunt's catch quest is a 3-stage run with lives carried over.
import { cardLevel, crab, elite, SKILLS, type Cards, type Enemy, type Row, type Skill } from "./dodgeFightRules";

/** Today's Hunt uses the three-stage dungeon in production. */
export const FIGHT_DUNGEON = true;
/** F3 gates and cards are enabled for Today's Hunt in production. */
export const FIGHT_CARDS = true;
export const DUNGEON_STAGES = 3;
export const DUNGEON_LIVES = 6;
export const BLUE_HP = 14;
export const YELLOW_HP = 21;
/** Easier troops (Roy, 2026-12-04): a ball only hits what is in front of you. */
export const PAIR_HP = 5;
/** Formation troops by row: the nearer row has less health. */
export const FORMATION_HP: Record<Row, number> = { near: 3, far: 4 };

function pick<T>(items: readonly T[], count: number, random: () => number): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}

/** Who stands in each stage. Stage 1: a pair of crabs. Stage 2: a blue elite or a 3-crab formation. Stage 3: a yellow elite.
 * Elites are the city's own vessels. */
export function dungeonStage(stage: number, vessels: readonly string[], random: () => number): Enemy[] {
  const vessel = (i: number) => vessels[i % vessels.length];
  if (stage === 0) {
    const [a, b] = pick([0, 1, 2], 2, random);
    return [crab(a, "near", PAIR_HP), crab(b, "far", PAIR_HP)];
  }
  if (stage === 1) {
    if (random() < .5) return [elite(vessel(1), 1, pick(SKILLS, 1, random) as Skill[], BLUE_HP)];
    // One crab per lane, never all in the same row.
    const rows: Row[] = [0, 1, 2].map(() => random() < .5 ? "near" : "far");
    if (rows.every((row) => row === rows[0])) rows[Math.floor(random() * 3)] = rows[0] === "near" ? "far" : "near";
    return rows.map((row, lane) => crab(lane, row, FORMATION_HP[row]));
  }
  return [elite(vessel(2), 2, pick(SKILLS, 2, random) as Skill[], YELLOW_HP)];
}

/** F3: gates run from stage 2, so stage 1 is only troops. A card pick follows every stage but the last. */
export const stageHasGates = (stage: number) => FIGHT_CARDS && stage >= 1;
export const pickAfter = (stage: number) => FIGHT_CARDS && stage < DUNGEON_STAGES - 1;
/** Restore gives lives back at the start of each later stage, never above the run's maximum.
 * Winning with the last ball already in the air can end a stage at zero lives; the next one still starts with one. */
export const livesIntoStage = (lives: number, cards: Cards) => Math.max(1, Math.min(DUNGEON_LIVES, lives + cardLevel(cards, "restore")));
