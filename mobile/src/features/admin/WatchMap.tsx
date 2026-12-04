import React, { useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import { MAP_PMTILES_URL } from "../../services/publicCapsule";
import { LiveMap } from "../journey/live/LiveMap";
import { mapHtml } from "../journey/live/mapHtml";
import type { LivePin, LiveMapHandle } from "../journey/live/types";
import { questPinFace } from "../quests/questArt";
import { characters } from "../../art/manifest";
import { assetUri } from "../journey/live/types";
export function WatchMap({
  pins,
  onSelect,
}: {
  pins: LivePin[];
  onSelect: (id: string) => void;
}) {
  const ref = useRef<LiveMapHandle>(null);
  const html = useMemo(
    () =>
      mapHtml({
        pmtiles: MAP_PMTILES_URL,
        center: pins[0] ?? { lat: 25.037, lng: 121.563 },
        follow: false,
      }),
    [],
  );
  const display = useMemo(
    () =>
      pins.map((pin) =>
        pin.kind === "keeper"
          ? { ...pin, figure: assetUri(characters.keeper) }
          : {
              ...pin,
              ...questPinFace(
                pin.quest ?? "arrive",
                pin.blue ? "blue" : "brass",
                false,
                null,
              ),
            },
      ),
    [pins],
  );
  const positions = pins.map((p) => p.lat + "," + p.lng).join("|");
  useEffect(() => {
    if (pins.length) ref.current?.fit(pins);
  }, [positions]);
  return (
    <View style={{ height: 330 }}>
      <LiveMap
        ref={ref}
        html={html}
        state={{ you: null, reach: 400, pins: display }}
        onSelect={onSelect}
      />
    </View>
  );
}
