import "@/global.css";

import { Platform } from "react-native";

export const Colors = {
  light: {
    text: "#ffffff",
    background: "#000000",
    backgroundElement: "#1a1a1a",
    backgroundSelected: "#2a2a2a",
    textSecondary: "#a0a0a0",
    primary: "#FF4F6D",
    primaryPressed: "#E04360",
    brandBlue: "#2B6CB0",
    brandBlueLight: "#4299E1",
  },
  dark: {
    text: "#ffffff",
    background: "#000000",
    backgroundElement: "#1a1a1a",
    backgroundSelected: "#2a2a2a",
    textSecondary: "#a0a0a0",
    primary: "#FF4F6D",
    primaryPressed: "#E04360",
    brandBlue: "#2B6CB0",
    brandBlueLight: "#4299E1",
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
