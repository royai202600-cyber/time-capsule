// One sticker with its rarity look on the web, drawn exactly as in the demo (docs/design/demos/stickers.html):
// grey = the white die-cut edge; blue = + glitter, a shine sweeping left to right; yellow = + a pastel rainbow
// edge outside the white edge; orange = + a thicker rainbow edge and glowing yellow sparkles. Same size for all.
import React from "react";
import { Asset } from "expo-asset";
import type { Colour } from "../../services/stickers";
import { useReducedMotion } from "../../useReducedMotion";
import { PhraseLetters } from "./PhraseLetters";
import { SPARKS, stickerSource } from "./stickerArt";

const RB_GRAD = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">${
  ["#f4a6cb", "#f9c99c", "#f3e486", "#a8e6c3", "#92ccf2", "#bba7f0", "#f4a6cb", "#f3e486", "#92ccf2", "#f4a6cb"].map((c, i, a) => `<stop offset="${i / (a.length - 1)}" stop-color="${c}"/>`).join("")
}</linearGradient></defs><rect width="100" height="100" fill="url(#g)"/></svg>`);
// Smooth growth of the outline: blur, then a steep alpha threshold.
const grow = (r: number, out: string) => `<feGaussianBlur in="SourceAlpha" stdDeviation="${(r / 1.9).toFixed(2)}"/><feComponentTransfer result="${out}"><feFuncA type="linear" slope="60" intercept="-1.6"/></feComponentTransfer>`;
const rbFilter = (id: string, white: number, band: number) => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
  ${grow(white, "w")}${grow(white + band, "o")}
  <feImage href="${RB_GRAD}" preserveAspectRatio="none" result="g"/><feComposite in="g" in2="o" operator="in" result="ring"/>
  <feFlood flood-color="#fff"/><feComposite in2="w" operator="in" result="white"/>
  <feGaussianBlur in="o" stdDeviation="2.5"/><feOffset dy="3" result="sb"/><feFlood flood-color="#16263F" flood-opacity=".26"/><feComposite in2="sb" operator="in" result="shadow"/>
  <feMerge><feMergeNode in="shadow"/><feMergeNode in="ring"/><feMergeNode in="white"/></feMerge></filter>`;
const CSS = `
.tc-stk { position: relative; flex: none; }
.tc-stk img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; user-select: none; -webkit-user-drag: none; }
.tc-stk .rim { filter: brightness(0) invert(1) drop-shadow(3px 0 0 #fff) drop-shadow(-3px 0 0 #fff) drop-shadow(0 3px 0 #fff) drop-shadow(0 -3px 0 #fff) drop-shadow(2px 2px 0 #fff) drop-shadow(-2px -2px 0 #fff) drop-shadow(0 3px 4px rgba(22,38,63,.28)); }
.tc-stk.small .rim { filter: brightness(0) invert(1) drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(0 2px 3px rgba(22,38,63,.28)); }
.tc-stk.t-yellow .rim, .tc-stk.t-orange .rim { filter: var(--rb); }
.tc-stk .shine { position: absolute; inset: 0; -webkit-mask: var(--m) center / contain no-repeat; mask: var(--m) center / contain no-repeat; pointer-events: none;
  background: linear-gradient(110deg, transparent 43%, rgba(255,255,255,.3) 46%, rgba(255,255,255,.9) 49%, rgba(255,246,222,.85) 50.5%, rgba(220,236,255,.7) 52%, rgba(255,255,255,.25) 54%, transparent 57%) 0 0 / 300% 100% no-repeat;
  animation: tc-sweep 2.4s ease-in-out infinite; }
.tc-stk.still .shine { animation: none; background-position: 50% 0; opacity: .6; }
@keyframes tc-sweep { 0% { background-position: 80% 0; } 65%, 100% { background-position: 20% 0; } }
.tc-stk .spk { position: absolute; transform: translate(-50%, -50%) scale(0); animation: tc-twinkle 2.2s ease-in-out infinite; pointer-events: none; overflow: visible; z-index: 2;
  filter: drop-shadow(0 0 2px rgba(255,214,80,.95)) drop-shadow(0 0 5px rgba(255,200,60,.7)); }
.tc-stk.still .spk { animation: none; transform: translate(-50%, -50%) scale(.85); }
@keyframes tc-twinkle { 0%, 100% { transform: translate(-50%, -50%) scale(0) rotate(0); opacity: 0; } 40%, 60% { transform: translate(-50%, -50%) scale(1) rotate(20deg); opacity: 1; } }
.tc-stk.ghost .rim { filter: brightness(0); opacity: .09; }
`;
if (typeof document !== "undefined" && !document.getElementById("tc-stk-style")) {
  const style = document.createElement("style"); style.id = "tc-stk-style"; style.textContent = CSS; document.head.appendChild(style);
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  defs.setAttribute("width", "0"); defs.setAttribute("height", "0"); defs.setAttribute("aria-hidden", "true");
  defs.style.position = "absolute";
  defs.innerHTML = `<defs>${rbFilter("tc-rb-yellow", 3, 3.5)}${rbFilter("tc-rb-orange", 3, 6.5)}${rbFilter("tc-rb-yellow-s", 2, 2.2)}${rbFilter("tc-rb-orange-s", 2, 4)}</defs>`;
  document.body.appendChild(defs);
}

const urls = new Map<unknown, string>();
const urlOf = (src: unknown) => {
  if (!urls.has(src)) urls.set(src, typeof src === "number" ? Asset.fromModule(src).uri : (src as { uri?: string })?.uri ?? String(src));
  return urls.get(src)!;
};

export function Sticker({ art, colour = "grey", size = 90, ghost = false, still }: { art: string; colour?: Colour; size?: number; ghost?: boolean; still?: boolean }) {
  const reduced = useReducedMotion();
  const src = stickerSource(art);
  if (!src) return <div style={{ width: size, height: size }} />;
  const url = urlOf(src), small = size < 72, quiet = still ?? reduced;
  const rb = !ghost && (colour === "yellow" || colour === "orange") ? `url(#tc-rb-${colour}${small ? "-s" : ""})` : undefined;
  const k = Math.max(.55, Math.min(1.3, size / 112));
  const cls = ["tc-stk", `t-${colour}`, ghost && "ghost", small && "small", quiet && "still"].filter(Boolean).join(" ");
  return <div className={cls} style={{ width: size, height: size, ["--m" as string]: `url("${url}")`, ["--rb" as string]: rb }}>
    <img className="rim" src={url} alt="" />
    {!ghost && <img className="pic" src={url} alt="" />}
    {!ghost && <PhraseLetters art={art} size={size} />}
    {!ghost && colour !== "grey" && <div className="shine" />}
    {!ghost && colour === "orange" && SPARKS.map(([x, y, d, w], i) => <svg key={i} className="spk" viewBox="-10 -10 20 20"
      style={{ left: `${x}%`, top: `${y}%`, width: w * k, height: w * k, animationDelay: `${d}s` }}>
      <path d="M0 -9 Q0.8 -0.8 9 0 Q0.8 0.8 0 9 Q-0.8 0.8 -9 0 Q-0.8 -0.8 0 -9Z" fill="#FFD95A" stroke="#B8862F" strokeWidth={1.2} strokeLinejoin="round" />
    </svg>)}
  </div>;
}
