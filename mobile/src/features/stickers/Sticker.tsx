// One sticker with its rarity look on phones (the web version, Sticker.web.tsx, matches the demo exactly):
// grey = the white die-cut edge; blue = + glitter; yellow = + a pastel rainbow edge outside the white edge;
// orange = + a thicker rainbow edge and glowing yellow sparkles. Edges are tinted copies of the sticker pushed
// out in eight directions, so they follow its outline; the rainbow edge takes a different pastel on each side.
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Colour } from "../../services/stickers";
import { useReducedMotion } from "../../useReducedMotion";
import { PhraseLetters } from "./PhraseLetters";
import { RAINBOW, SPARKS, stickerSource } from "./stickerArt";

const DIRS = [[1, 0], [.7, .7], [0, 1], [-.7, .7], [-1, 0], [-.7, -.7], [0, -1], [.7, -.7]];
const AnimatedSvg = Animated.createAnimatedComponent(Svg);

export function Sticker({ art, colour = "grey", size = 90, ghost = false, still }: { art: string; colour?: Colour; size?: number; ghost?: boolean; still?: boolean }) {
  const own = useReducedMotion();
  const quiet = still ?? own;
  const t = useRef(new Animated.Value(0)).current;
  const src = stickerSource(art);
  const fancy = !ghost && colour !== "grey";
  useEffect(() => {
    if (!fancy || quiet) { t.setValue(.5); return; }
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [fancy, quiet]);
  if (!src) return <View style={{ width: size, height: size }} />;
  const img = { position: "absolute" as const, top: 0, left: 0, width: size, height: size };
  const white = size < 72 ? 2 : 3;
  const band = colour === "orange" ? (size < 72 ? 4 : 6.5) : size < 72 ? 2.2 : 3.5;
  const rainbow = !ghost && (colour === "yellow" || colour === "orange");
  const k = Math.max(.55, Math.min(1.3, size / 112));
  return <View style={{ width: size, height: size }} pointerEvents="none">
    {rainbow && DIRS.map(([x, y], i) => <Image key={`r${i}`} source={src} resizeMode="contain" style={[img, { tintColor: RAINBOW[i % RAINBOW.length], transform: [{ translateX: x * (white + band) }, { translateY: y * (white + band) }] }]} />)}
    {DIRS.map(([x, y], i) => <Image key={`w${i}`} source={src} resizeMode="contain" style={[img, { tintColor: ghost ? "#16263F" : "#FFFFFF", opacity: ghost ? .09 : 1, transform: [{ translateX: x * white }, { translateY: y * white }] }]} />)}
    {!ghost && <Image source={src} resizeMode="contain" style={img} accessibilityIgnoresInvertColors />}
    {!ghost && <PhraseLetters art={art} size={size} />}
    {/* Glitter: a white flash of the sticker's own shape that sweeps across. */}
    {fancy && !quiet && <Animated.Image source={src} resizeMode="contain" style={[img, { tintColor: "#FFFFFF",
      opacity: t.interpolate({ inputRange: [0, .4, .55, .7, 1], outputRange: [0, 0, .5, 0, 0] }),
      transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-size * .05, size * .05] }) }] }]} />}
    {colour === "orange" && !ghost && SPARKS.map(([x, y, d, w], i) => {
      const s = w * k, p = Math.min(.8, d / 2.2);
      const tw = quiet ? .85 : t.interpolate({ inputRange: [0, p, p + .1, p + .2, 1], outputRange: [0, 0, 1, 0, 0] });
      return <AnimatedSvg key={i} width={s} height={s} viewBox="-10 -10 20 20" style={{ position: "absolute", left: x / 100 * size - s / 2, top: y / 100 * size - s / 2, opacity: tw, transform: [{ scale: tw }],
        shadowColor: "#FFC83C", shadowOpacity: .9, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } }}>
        <Path d="M0 -9 Q0.8 -0.8 9 0 Q0.8 0.8 0 9 Q-0.8 0.8 -9 0 Q-0.8 -0.8 0 -9Z" fill="#FFD95A" stroke="#B8862F" strokeWidth={1.2} strokeLinejoin="round" />
      </AnimatedSvg>;
    })}
  </View>;
}
