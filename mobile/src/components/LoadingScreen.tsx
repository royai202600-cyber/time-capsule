import React, { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { characters } from "../art/manifest";
import { useLanguage } from "../i18n";
import { C } from "../theme";
import { useReducedMotion } from "../useReducedMotion";

// The phone app's loading screen. The website's twin is in public/index.html: change both together.
const WIDE = 288, SIZE = 112, PINS = [54, 144, 234];
const Pin = ({ done }: { done: boolean }) => <Svg width={32} height={42} viewBox="0 0 26 34">
  <Path d="M13 33C10 26 2 20 2 12.5a11 11 0 0 1 22 0C24 20 16 26 13 33Z" fill={done ? C.plum : C.blue} />
  {done ? <Path d="M8.5 12.8l3.2 3.2 6-6.4" stroke={C.white} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    : <Circle cx={13} cy={12.5} r={4.5} fill={C.white} />}
</Svg>;

/** `over` covers a screen that is still drawing behind it. */
export function LoadingScreen({ over = false }: { over?: boolean }) {
  const { t } = useLanguage(), still = useReducedMotion();
  const way = useRef(new Animated.Value(0)).current, step = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) { way.setValue(.5); step.setValue(0); return; }
    // Quick at first and slower later, so it never reaches the end before the app is ready.
    const go = Animated.timing(way, { toValue: 1, duration: 9000, easing: Easing.bezier(.1, .6, .3, 1), useNativeDriver: true });
    const legs = Animated.loop(Animated.timing(step, { toValue: 4, duration: 400, easing: Easing.linear, useNativeDriver: true }));
    go.start(); legs.start();
    return () => { go.stop(); legs.stop(); };
  }, [still, step, way]);
  const at = (x: number) => (x + 8) / WIDE;
  return <View accessibilityRole="progressbar" accessibilityLabel={t("loading")} style={[{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.paper },
    over && { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 200 }]}>
    <View style={{ width: WIDE, height: 132 }}>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 5, borderTopWidth: 3, borderStyle: "dashed", borderColor: C.blue, opacity: .35 }} />
      {PINS.map((x) => <View key={x} style={{ position: "absolute", left: x - 16, bottom: 30 }}>
        <Pin done={false} />
        <Animated.View style={{ position: "absolute", opacity: way.interpolate({ inputRange: [at(x), at(x) + .02], outputRange: [0, 1], extrapolate: "clamp" }) }}><Pin done /></Animated.View>
      </View>)}
      <Animated.View style={{ position: "absolute", left: -SIZE / 2, bottom: -8, width: SIZE, height: SIZE, overflow: "hidden", transform: [{ translateX: way.interpolate({ inputRange: [0, 1], outputRange: [0, WIDE] }) }] }}>
        <Animated.Image source={characters.walks["01"]} style={{ width: SIZE * 4, height: SIZE, transform: [{ translateX: step.interpolate({ inputRange: [0, 1, 1.001, 2, 2.001, 3, 3.001, 4], outputRange: [0, 0, -SIZE, -SIZE, -2 * SIZE, -2 * SIZE, -3 * SIZE, -3 * SIZE] }) }] }} />
      </Animated.View>
    </View>
  </View>;
}
export function useLoadingDone() {}
