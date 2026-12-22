// The words on a phrase sticker (docs/design/sticker-content.md): Codex draws the object and a blank cream bubble,
// and the app writes the phrase in it, in the handwriting font, sized to fit the measured bubble. Same on phones and web.
import React from "react";
import { Text, View } from "react-native";
import { C, handwriting } from "../../theme";
import { BUBBLE, PHRASE } from "./stickerArt";

/** Roughly how wide a character is, as a share of the font size: Chinese is square, Latin about half. */
const width = (t: string) => [...t].reduce((n, ch) => n + (/[　-鿿＀-￯]/.test(ch) ? 1 : ch === " " ? .3 : .52), 0);

export function PhraseLetters({ art, size }: { art: string; size: number }) {
  const b = BUBBLE[art], text = PHRASE[art];
  if (!b || !text || size < 40) return null;
  const w = b.w * size, h = b.h * size, pad = w * .12;
  const fs = Math.min(h * .5, (w - pad * 2) / Math.max(1.5, width(text)));
  return <View pointerEvents="none" style={{ position: "absolute", left: b.x * size, top: b.y * size, width: w, height: h, alignItems: "center", justifyContent: "center" }}>
    <Text numberOfLines={1} allowFontScaling={false} style={{ fontFamily: handwriting, fontSize: fs, lineHeight: fs * 1.2, color: C.plum, textAlign: "center" }}>{text}</Text>
  </View>;
}
