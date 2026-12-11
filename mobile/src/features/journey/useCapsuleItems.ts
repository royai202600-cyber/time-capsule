import { useMemo } from 'react';
import { distanceMeters } from '../../services/data';
import type { Tables } from '../../services/database.types';
import type { PublicCapsule } from '../../services/publicCapsule';
import type { Item } from './journeyModel';

/** Nearby public capsules, ordered by distance, plus Passport visits. */
export function useCapsuleItems(places: Tables<'places'>[], capsules: Tables<'capsules'>[], publicCapsules: PublicCapsule[], you: {lat: number; lng: number} | null, passportStamps: Record<string, string>) {
  const stampRows = useMemo(() => places.map((place) => {
    const openedAt = capsules.filter((capsule) => capsule.place === place.id && capsule.opened_at).map((capsule) => capsule.opened_at!).sort().at(-1) ?? passportStamps[place.id] ?? null;
    return { place, openedAt };
  }), [places, capsules, passportStamps]);

  // Nearby public capsules only. Capsules locked to a place no longer show on the map (Roy, 2026-12-11): new capsules
  // use a Trail instead, and older place capsules stay in Capsules, where they open with their own place check.
  const items = useMemo<Item[]>(() => {
    if (!you) return [];
    const m = (lat: number, lng: number) => distanceMeters(you.lat, you.lng, lat, lng);
    return publicCapsules.map((b): Item => ({ kind: "publicCapsule", id: b.id, lat: b.lat, lng: b.lng, meters: m(b.lat, b.lng), publicCapsule: b }))
      .sort((a, b) => a.meters - b.meters);
  }, [publicCapsules, you?.lat, you?.lng]);

  return { items, stampRows };
}
