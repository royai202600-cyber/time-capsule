// Ported from the original prototype art.js. Each vessel is separated for animation.
export type VesselKind = 'dome' | 'bottle' | 'envelope' | 'tin' | 'lantern' | 'musicbox' | 'maison'
  // Batch 1 (illustrated only; no SVG drawings)
  | 'mixtape' | 'instant-camera' | 'ramen' | 'fortune-cookie' | 'red-packet' | 'snow-globe' | 'phone-booth' | 'firefly-jar' | 'hourglass' | 'gashapon'
  // Wave 2: retro and love, festivals, landmarks
  | 'vinyl' | 'vhs' | 'photo-strip' | 'arcade' | 'pager' | 'rotary-phone' | 'umbrella' | 'love-padlock' | 'lucky-stars' | 'paper-plane' | 'lucky-cat' | 'mooncake-tin' | 'cake-box' | 'candy-box' | 'chocolate-heart' | 'stocking' | 'pumpkin' | 'rice-dumpling' | 'wish-tag' | 'river-lantern' | 'clock-tower' | 'senado-fountain' | 'bamboo-tower' | 'gate-lantern' | 'torii-scroll' | 'palace-pavilion' | 'lionfish-fountain' | 'golden-roof' | 'gate-lacquer' | 'twin-towers'
  // Final illustrated batches B5 and B6
  | 'hot-air-balloon' | 'bubble-tea' | 'dim-sum-steamer' | 'bento' | 'paper-cranes' | 'heart-locket' | 'suitcase' | 'postbox' | 'camp-lantern' | 'treasure-chest' | 'spellbook' | 'escape-pod' | 'crystal-ball' | 'wishing-lamp' | 'potion' | 'pocket-watch' | 'diploma-tube' | 'baby-shoes' | 'memorial-candle' | 'rocket-tin'
  // HKUST Landmark reward
  | 'red-bird'
  // Regional wave 1 and upcoming Landmark rewards
  | 'pineapple-cake' | 'teapot' | 'sky-lantern'
  | 'rwb-bag' | 'bolo-bun' | 'tram'
  | 'tiffin' | 'kamcheng' | 'orchid'
  | 'egg-tart' | 'rooster' | 'pedicab'
  | 'north-gate' | 'durian' | 'lighthouse'
  | 'tanghulu' | 'opera-mask' | 'cloisonne-vase'
  // Map builder R2: the default Landmark reward
  | 'landmark-keepsake';
/** The original 7 vessels, which also have SVG drawings. */
export type SvgVesselKind = 'dome' | 'bottle' | 'envelope' | 'tin' | 'lantern' | 'musicbox' | 'maison';
// Pivots are normalized to the vessel view box and identify the moving lid.
export const VESSEL_PIVOTS:Record<SvgVesselKind,{part:'lid';x:number;y:number}>={dome:{part:'lid',x:.5,y:.5},bottle:{part:'lid',x:.5,y:.12},envelope:{part:'lid',x:.5,y:.34},tin:{part:'lid',x:.5,y:.35},lantern:{part:'lid',x:.5,y:.2},musicbox:{part:'lid',x:.5,y:.48},maison:{part:'lid',x:.5,y:.48}};
export const VESSEL_ART: Record<SvgVesselKind, {body:string; contents:string; lid:string}> = {
  "dome": {
    "body": "<ellipse cx=\"80\" cy=\"163\" rx=\"58\" ry=\"4\" fill=\"#1f2633\" opacity=\".08\"/>\n  <rect x=\"24\" y=\"144\" width=\"112\" height=\"14\" rx=\"7\" fill=\"#ecd4a0\" stroke=\"#6e2b3f\" stroke-width=\"2\"/>\n  <ellipse cx=\"80\" cy=\"145\" rx=\"50\" ry=\"6\" fill=\"#f3e2bb\" stroke=\"#6e2b3f\" stroke-width=\"2\"/>",
    "contents": "  <path d=\"M80 82 C77 102 84 120 80 143\" stroke=\"#3f6b3c\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/>\n  <path d=\"M79 108 C66 99 56 104 53 111 C64 115 73 113 79 108Z\" fill=\"#8dbb7a\" stroke=\"#3f6b3c\" stroke-width=\"1.6\"/>\n  <path d=\"M81 122 C94 113 104 117 107 124 C96 127 88 126 81 122Z\" fill=\"#8dbb7a\" stroke=\"#3f6b3c\" stroke-width=\"1.6\"/>\n  <path d=\"M80 42 C99 39 111 53 105 69 C101 81 89 85 80 85 C70 85 57 79 55 67 C51 53 63 42 80 42Z\" fill=\"#5a8fd0\" stroke=\"#23426e\" stroke-width=\"2\"/>\n  <path d=\"M66 60 C68 50 88 46 94 57 C98 66 88 73 79 69 C72 66 74 57 81 57\" fill=\"none\" stroke=\"#23426e\" stroke-width=\"1.8\" stroke-linecap=\"round\"/>\n  <path d=\"M60 70 C68 80 92 80 101 66\" fill=\"none\" stroke=\"#23426e\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>\n  <path d=\"M88 141 C92 133 103 133 104 140 C98 143 92 143 88 141Z\" fill=\"#5a8fd0\" stroke=\"#23426e\" stroke-width=\"1.4\"/>",
    "lid": "  <g>\n    <path d=\"M38 145 L38 72 C38 38 57 20 80 20 C103 20 122 38 122 72 L122 145\" fill=\"rgba(220,232,242,.35)\" stroke=\"#6e2b3f\" stroke-width=\"2.4\"/>\n    <path d=\"M48 120 L48 74 C48 52 56 38 68 31\" fill=\"none\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linecap=\"round\" opacity=\".9\"/>\n  </g>"
  },
  "bottle": {
    "body": "<ellipse cx=\"80\" cy=\"164\" rx=\"56\" ry=\"4\" fill=\"#1f2633\" opacity=\".08\"/>\n  <path d=\"M14 158 q11 -7 22 0 t22 0 t22 0 t22 0 t22 0 t22 0\" fill=\"none\" stroke=\"#5a8fd0\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n  <g transform=\"rotate(-16 80 95)\">\n    <path d=\"M71 26 L89 26 L89 54 C107 60 114 74 114 90 L114 140 C114 148 108 152 100 152 L60 152 C52 152 46 148 46 140 L46 90 C46 74 53 60 71 54 Z\" fill=\"rgba(156,205,196,.35)\" stroke=\"#2f5d8a\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/>\n    <path d=\"M55 96 L55 136\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linecap=\"round\" opacity=\".9\"/>\n  </g>",
    "contents": "  <g transform=\"rotate(-16 80 95)\">\n    <rect x=\"62\" y=\"84\" width=\"36\" height=\"54\" rx=\"4\" fill=\"#fbf6ea\" stroke=\"#6e2b3f\" stroke-width=\"1.6\"/>\n    <rect x=\"62\" y=\"106\" width=\"36\" height=\"7\" fill=\"#a3364f\"/>\n  </g>",
    "lid": "  <g transform=\"rotate(-16 80 95)\">\n    <rect x=\"68\" y=\"12\" width=\"24\" height=\"16\" rx=\"3\" fill=\"#c9a15a\" stroke=\"#6e2b3f\" stroke-width=\"1.8\"/>\n  </g>"
  },
  "envelope": {
    "body": "<ellipse cx=\"80\" cy=\"152\" rx=\"62\" ry=\"5\" fill=\"#1f2633\" opacity=\".08\"/>\n  <g transform=\"rotate(-6 80 95)\">\n    <rect x=\"20\" y=\"52\" width=\"120\" height=\"84\" rx=\"6\" fill=\"#fbf6ea\" stroke=\"#6e2b3f\" stroke-width=\"2.2\"/>\n    <path d=\"M20 132 L66 94 M140 132 L94 94\" stroke=\"#6e2b3f\" stroke-width=\"1.4\" opacity=\".45\"/>\n    <path d=\"M22 56 L80 100 L138 56\" fill=\"#f4ecd9\" stroke=\"#6e2b3f\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/>\n  </g>",
    "contents": "  <g transform=\"rotate(-6 80 95)\">\n    <path d=\"M106 58 L124 20\" stroke=\"#3f6b3c\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n    <g fill=\"#8a76b8\"><ellipse cx=\"121\" cy=\"27\" rx=\"3\" ry=\"5\" transform=\"rotate(25 121 27)\"/><ellipse cx=\"117\" cy=\"35\" rx=\"3\" ry=\"5\" transform=\"rotate(25 117 35)\"/><ellipse cx=\"114\" cy=\"43\" rx=\"3\" ry=\"5\" transform=\"rotate(25 114 43)\"/></g>\n  </g>",
    "lid": "  <g transform=\"rotate(-6 80 95)\">\n    <g>\n      <circle cx=\"80\" cy=\"100\" r=\"16\" fill=\"#a3364f\" stroke=\"#6e2b3f\" stroke-width=\"1.6\"/>\n      <circle cx=\"80\" cy=\"100\" r=\"10\" fill=\"none\" stroke=\"#f1c6cf\" stroke-width=\"1.4\"/>\n      <path d=\"M80 93 L82 98 L87 98 L83 101 L84.5 106 L80 103 L75.5 106 L77 101 L73 98 L78 98Z\" fill=\"#f1c6cf\"/>\n    </g>\n  </g>"
  },
  "tin": {
    "body": "<ellipse cx=\"80\" cy=\"157\" rx=\"54\" ry=\"5\" fill=\"#1f2633\" opacity=\".08\"/>\n  <rect x=\"34\" y=\"62\" width=\"92\" height=\"90\" rx=\"8\" fill=\"#9cc0d8\" stroke=\"#2f5d8a\" stroke-width=\"2.2\"/>\n  <path d=\"M41 72 V140\" stroke=\"#fff\" stroke-width=\"3\" opacity=\".7\" stroke-linecap=\"round\"/>",
    "contents": "  <rect x=\"50\" y=\"88\" width=\"60\" height=\"40\" rx=\"3\" fill=\"#fbf6ea\" stroke=\"#2f5d8a\" stroke-width=\"1.6\"/>\n  <path d=\"M58 100 H102 M58 108 H96 M58 116 H88\" stroke=\"#9aa6b5\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>",
    "lid": "  <g><rect x=\"28\" y=\"48\" width=\"104\" height=\"20\" rx=\"6\" fill=\"#c9a15a\" stroke=\"#6e2b3f\" stroke-width=\"2\"/><path d=\"M36 58 H124\" stroke=\"#6e2b3f\" stroke-width=\"1\" opacity=\".4\"/></g>"
  },
  "lantern": {
    "body": "<line x1=\"80\" y1=\"6\" x2=\"80\" y2=\"30\" stroke=\"#6e2b3f\" stroke-width=\"2\"/>\n  <ellipse cx=\"80\" cy=\"84\" rx=\"46\" ry=\"48\" fill=\"#d9534f\" stroke=\"#6e2b3f\" stroke-width=\"2.2\"/>\n  <ellipse cx=\"80\" cy=\"84\" rx=\"24\" ry=\"48\" fill=\"none\" stroke=\"#6e2b3f\" stroke-width=\"1.4\" opacity=\".55\"/>\n  <line x1=\"80\" y1=\"36\" x2=\"80\" y2=\"132\" stroke=\"#6e2b3f\" stroke-width=\"1.4\" opacity=\".55\"/>\n  <rect x=\"60\" y=\"130\" width=\"40\" height=\"10\" rx=\"3\" fill=\"#c9a15a\" stroke=\"#6e2b3f\" stroke-width=\"1.8\"/>\n  <path d=\"M72 140 V160 M80 140 V165 M88 140 V160\" stroke=\"#c9a15a\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>",
    "contents": "  <ellipse cx=\"80\" cy=\"84\" rx=\"30\" ry=\"34\" fill=\"#ffd27a\" opacity=\".35\"/>",
    "lid": "  <rect x=\"60\" y=\"28\" width=\"40\" height=\"10\" rx=\"3\" fill=\"#c9a15a\" stroke=\"#6e2b3f\" stroke-width=\"1.8\"/>"
  },
  "musicbox": {
    "body": "<ellipse cx=\"80\" cy=\"156\" rx=\"58\" ry=\"5\" fill=\"#1f2633\" opacity=\".08\"/>\n  <rect x=\"30\" y=\"94\" width=\"100\" height=\"56\" rx=\"4\" fill=\"#a5714a\" stroke=\"#6e2b3f\" stroke-width=\"2\"/>\n  <path d=\"M30 108 H130\" stroke=\"#6e2b3f\" stroke-width=\"1.2\" opacity=\".5\"/>\n  <rect x=\"72\" y=\"118\" width=\"16\" height=\"10\" rx=\"2\" fill=\"#c9a15a\" stroke=\"#6e2b3f\" stroke-width=\"1.2\"/>\n  <path d=\"M130 124 H142 V114\" fill=\"none\" stroke=\"#6e2b3f\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><circle cx=\"142\" cy=\"112\" r=\"4\" fill=\"#c9a15a\" stroke=\"#6e2b3f\" stroke-width=\"1.4\"/>",
    "contents": "  <path d=\"M24 40 V22 L36 18 V36\" fill=\"none\" stroke=\"#2f5d8a\" stroke-width=\"2\"/><circle cx=\"21\" cy=\"40\" r=\"4\" fill=\"#2f5d8a\"/><circle cx=\"33\" cy=\"36\" r=\"4\" fill=\"#2f5d8a\"/>",
    "lid": "  <g><path d=\"M30 94 L42 44 L142 44 L130 94 Z\" fill=\"#b8835a\" stroke=\"#6e2b3f\" stroke-width=\"2\"/><path d=\"M40 88 L49 52 L134 52 L124 88Z\" fill=\"#f3e2bb\" stroke=\"#6e2b3f\" stroke-width=\"1.2\"/><circle cx=\"88\" cy=\"70\" r=\"9\" fill=\"none\" stroke=\"#6e2b3f\" stroke-width=\"1.2\" opacity=\".6\"/></g>"
  },
  "maison": {
    "body": "<ellipse cx=\"80\" cy=\"156\" rx=\"58\" ry=\"5\" fill=\"#1f2633\" opacity=\".1\"/>\n  <rect x=\"28\" y=\"92\" width=\"104\" height=\"58\" rx=\"6\" fill=\"#1f3554\" stroke=\"#c9a15a\" stroke-width=\"2\"/>\n  <rect x=\"38\" y=\"98\" width=\"84\" height=\"22\" rx=\"10\" fill=\"#2b4a78\"/>\n  <path d=\"M28 136 H132\" stroke=\"#c9a15a\" stroke-width=\"1\" opacity=\".6\"/>",
    "contents": "  <circle cx=\"80\" cy=\"94\" r=\"12\" fill=\"none\" stroke=\"#c9a15a\" stroke-width=\"4\"/>\n  <path d=\"M80 66 L89 75 L80 84 L71 75Z\" fill=\"#eaf3fb\" stroke=\"#8aa7c4\" stroke-width=\"1.4\"/>",
    "lid": "  <g><path d=\"M32 92 L40 42 Q41 36 47 36 L113 36 Q119 36 120 42 L128 92 Z\" fill=\"#26406a\" stroke=\"#c9a15a\" stroke-width=\"2\"/><path d=\"M42 86 L48 46 L112 46 L118 86Z\" fill=\"#f3ead8\"/><text x=\"80\" y=\"68\" text-anchor=\"middle\" font-family=\"Georgia,serif\" font-size=\"9\" fill=\"#9a7a3a\" letter-spacing=\"1.5\">AURÈLE</text></g>"
  }
};
