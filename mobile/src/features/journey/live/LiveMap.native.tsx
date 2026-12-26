import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
// The package's shared typings omit the ref that its iOS/Android builds forward.
const Web = WebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<{ injectJavaScript: (js: string) => void }> }>;
import { mapLink } from "./mapLink";
import type { LiveMapHandle, LiveMapProps, MapMessage } from "./types";

export const LiveMap = forwardRef<LiveMapHandle, LiveMapProps>(function LiveMap({ html, state, onDrawn, onSelect, onTap, onFollowChange, onNames, onViewport, onBuilder }, ref) {
  const web = useRef<{ injectJavaScript: (js: string) => void }>(null);
  // Counts the times the page has loaded: the state goes out again after each.
  const [ready, setReady] = useState(0);
  // iOS and Android may stop the page to save memory: put a new one in its place.
  const [page, setPage] = useState(0);
  const restart = () => setPage((n) => n + 1);
  const send = (m: object) => web.current?.injectJavaScript(`window.__tcmap && window.__tcmap(${JSON.stringify(m)}); true;`);
  const [link] = useState(() => mapLink(send));
  const post = link.post;
  useImperativeHandle(ref, () => ({ recenter: () => post({ type: "recenter" }), focus: (lat, lng) => post({ type: "focus", lat, lng }), walk: (lat, lng) => post({ type: "walk", lat, lng }), city: (lat, lng, zoom) => post({ type: "city", lat, lng, zoom }), fit: (points, view) => post({ type: "fit", points, ...view }), motion: (m) => post(m), command: (m) => post(m) }));
  useEffect(() => { if (ready) send({ type: "state", ...state }); }, [ready, state]);
  return <Web key={page} ref={web} onContentProcessDidTerminate={restart} onRenderProcessGone={restart} originWhitelist={["*"]} source={{ html, baseUrl: "http://localhost/" }} style={{ flex: 1, backgroundColor: "transparent" }}
    javaScriptEnabled domStorageEnabled bounces={false} scrollEnabled={false}
    onMessage={(e: WebViewMessageEvent) => {
      let m: MapMessage; try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
      if (m.type === "ready") { setReady((n) => n + 1); link.ready(); }
      else if (m.type === "drawn") onDrawn?.();
      else if (m.type === "select") onSelect(m.id);
      else if (m.type === "tap") onTap?.(m.lat, m.lng);
      else if (m.type === "follow") onFollowChange?.(m.follow);
      else if (m.type === "names") onNames?.(m);
      else if (m.type === "viewport") onViewport?.(m);
      else if (m.type === "drag" || m.type === "box" || m.type === "namesMany" || m.type === "building") onBuilder?.(m);
      else if (m.type === "error" && __DEV__) console.warn("live map:", m.message);
    }} />;
});
