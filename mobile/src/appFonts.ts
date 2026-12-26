// The phone apps carry the three whole fonts. On the web they come in small pieces instead: see appFonts.web.ts.
import { useFonts } from "expo-font";
import { NotoSerifTC_400Regular } from "@expo-google-fonts/noto-serif-tc/400Regular";
import { NotoSansTC_400Regular } from "@expo-google-fonts/noto-sans-tc/400Regular";
import { LXGWWenKaiTC_400Regular } from "@expo-google-fonts/lxgw-wenkai-tc/400Regular";

export const useAppFonts = () => useFonts({
  NotoSerifTC: NotoSerifTC_400Regular,
  NotoSansTC: NotoSansTC_400Regular,
  LXGWWenKaiTC: LXGWWenKaiTC_400Regular,
})[0];
