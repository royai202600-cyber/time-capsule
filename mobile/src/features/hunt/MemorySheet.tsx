// The end of a group event: one photo and one line, added to the event's group capsule in a single tap.
import React, { useEffect, useState } from "react";
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArtIcon } from "../../components/ArtIcon";
import { haptics } from "../../components/haptics";
import { pickPhoto } from "../../components/pickPhoto";
import { Vessel } from "../../components/Vessel";
import { useLanguage } from "../../i18n";
import { groupEvent } from "../../services/groupEvent";
import { GROUP_LIMITS, GroupError, type GroupPage, type GroupPerson } from "../../services/groupCapsules";
import type { PrivateHunt } from "../../services/privateHunt";
import { C, radii, sans, serif, spacing } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import { formatDate } from "../capsule/model";
import { Btn } from "./HuntViews";
import { useEventText } from "./eventStrings";

const BLANK: GroupPage = { message: "", drawing: null, photo: null, voice_path: null, voice_ms: null };

export function MemorySheet({ hunt, me, onClose, onSaved }: {
  hunt: PrivateHunt; me: GroupPerson; onClose: () => void;
  /** The group capsule my page went into; null for the development sample. */
  onSaved: (group: string | null) => void;
}) {
  const e = useEventText();
  const { language } = useLanguage();
  const reduced = useReducedMotion();
  // Null until a page I wrote earlier has been looked up, so it is never overwritten by an empty one.
  const [page, setPage] = useState<GroupPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => { let on = true; void groupEvent.myPage(hunt, me).then((p) => { if (on) setPage(p ?? BLANK); }, () => { if (on) setNote(e.memoryLoad); }); return () => { on = false; }; }, [hunt.id]);
  const set = (patch: Partial<GroupPage>) => setPage((p) => p && ({ ...p, ...patch }));
  const pick = async (source: "camera" | "library") => {
    setNote("");
    try {
      const photo = await pickPhoto(source);
      if (photo === "denied") setNote(e.noPhotoAccess); else if (photo) set({ photo });
    } catch { setNote(e.badPhoto); }
  };
  const empty = !page || (!page.message.trim() && !page.photo && !page.drawing && !page.voice_path);
  const save = async () => {
    if (!page || empty || busy) return;
    setBusy(true); setNote("");
    try { const id = await groupEvent.remember(hunt, me, { ...page, message: page.message.trim() }); void haptics.success(); onSaved(id); }
    catch (x) { void haptics.warn(); setNote(x instanceof GroupError && x.code === "sealed" ? e.memorySealed : e.memoryError); }
    finally { setBusy(false); }
  };

  return <Modal visible transparent animationType={reduced ? "fade" : "slide"} onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end" }}>
      <Pressable accessibilityRole="button" accessibilityLabel={e.close} onPress={onClose} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#16263F77" }} />
      <SafeAreaView edges={["bottom"]} style={{ maxHeight: "92%", width: "100%", maxWidth: 560, alignSelf: "center", backgroundColor: C.paper, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg, overflow: "hidden" }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: spacing.lg, paddingRight: spacing.sm, paddingTop: spacing.md }}>
          <Text accessibilityRole="header" style={{ flex: 1, fontFamily: serif, fontSize: 21, color: C.ink }}>{e.memoryTitle}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={e.close} onPress={onClose} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><ArtIcon name="close" /></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Vessel kind="envelope" size={52} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{hunt.name}</Text>
              {!!hunt.capsule_open_at && <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{e.capsuleOpens(formatDate(hunt.capsule_open_at, language))}</Text>}
            </View>
          </View>
          {page?.photo
            ? <View>
              <Pressable accessibilityRole="button" accessibilityLabel={e.changePhoto} onPress={() => void pick("library")}>
                <Image source={{ uri: page.photo }} resizeMode="cover" style={{ width: "100%", height: 240, borderRadius: radii.md }} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={e.removePhoto} onPress={() => set({ photo: null })}
                style={{ position: "absolute", top: 8, right: 8, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(246,248,251,.94)", alignItems: "center", justifyContent: "center" }}><ArtIcon name="close" size={18} /></Pressable>
            </View>
            : <View style={{ flexDirection: "row", gap: spacing.sm }}>
              {([["library", e.photo, "plus"], ["camera", e.camera, "camera"]] as const).map(([source, label, icon]) => <Pressable key={source} accessibilityRole="button" disabled={!page} onPress={() => void pick(source)}
                style={({ pressed }) => ({ opacity: page ? 1 : .45, flex: 1, height: 120, borderRadius: radii.md, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.lightBlue, backgroundColor: pressed ? C.glass : C.white, alignItems: "center", justifyContent: "center", gap: 8 })}>
                <ArtIcon name={icon} size={26} color={C.blue} />
                <Text style={{ fontFamily: sans, fontSize: 14, color: C.blue }}>{label}</Text>
              </Pressable>)}
            </View>}
          <TextInput accessibilityLabel={e.line} value={page?.message ?? ""} editable={!!page} onChangeText={(message) => set({ message })} maxLength={GROUP_LIMITS.message} multiline
            placeholder={e.line} placeholderTextColor="#A5AFBD"
            style={{ minHeight: 76, textAlignVertical: "top", fontFamily: serif, fontSize: 17, lineHeight: 26, color: C.ink, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: radii.md, paddingHorizontal: 14, paddingVertical: 12 }} />
          {!!note && <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{note}</Text>}
          <Btn title={e.addMemory} disabled={empty || busy} onPress={() => void save()} />
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
}
