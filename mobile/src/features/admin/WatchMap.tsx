import React, { useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import { MAP_PMTILES_URL } from "../../services/publicCapsule";
import { LiveMap } from "../journey/live/LiveMap";
import { mapHtml } from "../journey/live/mapHtml";
import type { LivePin, LiveMapHandle } from "../journey/live/types";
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
  useEffect(() => {
    if (pins.length) ref.current?.fit(pins);
  }, [pins]);
  return (
    <View style={{ height: 330 }}>
      <LiveMap
        ref={ref}
        html={html}
        state={{ you: null, reach: 400, pins }}
        onSelect={onSelect}
      />
    </View>
  );
}
