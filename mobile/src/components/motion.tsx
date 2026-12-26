// Two small, quiet movements shared by the screens. Both stand still under Reduce Motion.
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";
import { useReducedMotion } from "../useReducedMotion";

/** A line of a list that comes in just after the one above it. Lines past the eighth come in together. */
export function Rise({ turn = 0, style, children }: { turn?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) { a.setValue(1); return; }
    const move = Animated.timing(a, { toValue: 1, duration: 420, delay: Math.min(turn, 8) * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [reduced]);
  return <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}

/** The number on the way from the last value to this one, so coins and points are seen being added or spent. */
export function useCounted(value: number, ms = 700) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const now = useRef(value);
  useEffect(() => {
    const from = now.current;
    if (reduced || from === value) { now.current = value; setShown(value); return; }
    const began = Date.now();
    const id = setInterval(() => {
      const t = Math.min(1, (Date.now() - began) / ms);
      now.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      setShown(now.current);
      if (t === 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [value, reduced]);
  return shown;
}
