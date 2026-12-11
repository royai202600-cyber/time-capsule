import { Redirect } from "expo-router";
import StickerBook from "../../src/features/stickers/StickerBook";
import { STICKERS } from "../../src/services/stickers";

/** The Sticker book, only while stickers are switched on; otherwise a direct visit goes home. */
export default function StickersRoute() {
  return STICKERS ? <StickerBook /> : <Redirect href="/" />;
}
