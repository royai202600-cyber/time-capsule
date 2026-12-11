// Vessel copies (docs/design/hunt-loop.md, "5. Vessel copies"): each catch gives copies. Since 2026-12-10 (#279)
// sending never uses one: owning a vessel means unlimited sending, and copies only count toward city levels later.
// The contract is Codex's HL-C2 backend: `vessels.unlimited_copies`, and `owned_vessels.copies` meaning copies
// left to send. Until it ships, development builds use a sample; production shows no copies at all.
import { isEarnedVessel, STARTER_VESSELS, type VesselAccess } from "./vesselAccess";

/** Codex's HL-C2 backend is live. Switch on when `unlimited_copies` and the new `copies` meaning are applied. */
export const COPIES_BACKEND = true;
export const COPIES_SAMPLE = !COPIES_BACKEND && typeof __DEV__ !== "undefined" && __DEV__;
export const COPIES = COPIES_BACKEND || COPIES_SAMPLE;
/** What existing owners start with, and what the sample gives every collected vessel. */
export const STARTING_COPIES = 10;

type CopiesVessel = VesselAccess & { id: string; unlimited_copies?: boolean | null };
type CopiesRow = { vessel: string; copies?: number | null };

/** Copies collected: a number, or null when the vessel isn't counted. Starters and earned Landmark vessels are unlimited. */
export function copiesOf(v: CopiesVessel, owned: CopiesRow[] | null | undefined): number | null {
  if (COPIES_BACKEND) return v.unlimited_copies ? null : owned?.find((o) => o.vessel === v.id)?.copies ?? 0;
  if (STARTER_VESSELS.includes(v.id) || isEarnedVessel(v)) return null;
  return sample.get(v.id) ?? STARTING_COPIES;
}

// ---- development sample ----
const sample = new Map<string, number>([["gashapon", 0], ["firefly-jar", 1]]);
