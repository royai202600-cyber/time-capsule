// A link to one city's Today's Hunt. It carries the sender's invite code too, so whoever opens it becomes
// their friend and lands on the same hunt.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { invites } from "./data";
import { supabase } from "./supabase";

const SITE = "https://time-capsule-pi-two.vercel.app/";
const KEY = "tc.pendingHunt";
export const huntLink = (city: string, invite: string | null) =>
  `${SITE}?hunt=${encodeURIComponent(city)}${invite ? `&invite=${encodeURIComponent(invite)}` : ""}`;
/** My invite code, made on first use; null if it can't be reached, and the link still opens the hunt. */
export async function inviteCode(user: string): Promise<string | null> {
  const { data } = await supabase.from("invites").select("code").eq("inviter", user).limit(1);
  return data?.[0]?.code ?? (await invites.create(user)).data?.code ?? null;
}
/** Signing in can leave the page and come back to "/", so the city is kept until the hunt opens. */
export const rememberHunt = (city: string) => AsyncStorage.setItem(KEY, city).catch(() => {});
/** The city of the link that brought someone here, while they are still signing in. */
export const pendingHunt = () => AsyncStorage.getItem(KEY).catch(() => null);
export async function takePendingHunt() {
  const city = await AsyncStorage.getItem(KEY).catch(() => null);
  if (city) await AsyncStorage.removeItem(KEY).catch(() => {});
  return city;
}
