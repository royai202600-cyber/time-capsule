import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { View } from "react-native";
import { mapLink } from "./mapLink";
import type { LiveMapHandle, LiveMapProps, MapMessage } from "./types";

export const LiveMap = forwardRef<LiveMapHandle, LiveMapProps>(function LiveMap({ html, state, onDrawn, onSelect, onTap, onFollowChange, onNames, onViewport, onBuilder }, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  // Counts the times the page has loaded: the state goes out again after each.
  const [ready, setReady] = useState(0);
  const handlers = useRef({ onDrawn, onSelect, onTap, onFollowChange, onNames, onViewport, onBuilder });
  handlers.current = { onDrawn, onSelect, onTap, onFollowChange, onNames, onViewport, onBuilder };
  const send = (m: object) => frame.current?.contentWindow?.postMessage({ __tcin: JSON.stringify(m) }, "*");
  const [link] = useState(() => mapLink(send));
  const post = link.post;
  useImperativeHandle(ref, () => ({ recenter: () => post({ type: "recenter" }), focus: (lat, lng) => post({ type: "focus", lat, lng }), walk: (lat, lng) => post({ type: "walk", lat, lng }), city: (lat, lng, zoom) => post({ type: "city", lat, lng, zoom }), fit: (points, view) => post({ type: "fit", points, ...view }), motion: (m) => post(m), command: (m) => post(m) }));
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data?.__tcmap !== "string") return;
      const m = JSON.parse(e.data.__tcmap) as MapMessage;
      if (m.type === "ready") { setReady((n) => n + 1); link.ready(); }
      else if (m.type === "drawn") handlers.current.onDrawn?.();
      else if (m.type === "select") handlers.current.onSelect(m.id);
      else if (m.type === "tap") handlers.current.onTap?.(m.lat, m.lng);
      else if (m.type === "follow") handlers.current.onFollowChange?.(m.follow);
      else if (m.type === "names") handlers.current.onNames?.(m);
      else if (m.type === "viewport") handlers.current.onViewport?.(m);
      else if (m.type === "drag" || m.type === "box" || m.type === "namesMany" || m.type === "building") handlers.current.onBuilder?.(m);
      else if (m.type === "error" && __DEV__) console.warn("live map:", m.message);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  useEffect(() => { if (ready) send({ type: "state", ...state }); }, [ready, state]);
  return <View style={{ flex: 1, position: "relative", minHeight: 0 }}>
    <iframe ref={frame} title="map" srcDoc={html} style={{ position: "absolute", inset: 0, border: 0, width: "100%", height: "100%" }} />
  </View>;
});
