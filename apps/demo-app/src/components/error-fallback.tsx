import { Pressable, StyleSheet, Text, View } from "react-native";

import { BrandColor, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type Props = {
  error: unknown;
  onRetry: () => void;
};

/**
 * What the app shows when a screen throws while rendering. The root
 * error boundary (src/app/_layout.tsx) records the error with its React
 * component stack to Expo Observe and renders this in its place. Plain
 * React Native views on purpose: a fallback that uses the same native
 * components as the screen that just failed could fail the same way.
 */
export function ErrorFallback({ error, onRetry }: Props) {
  const colors = useTheme();
  const message = error instanceof Error ? error.message : String(error);
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>
        Something went wrong
      </Text>
      <Text style={[styles.body, { color: colors.textSecondary }]}>
        The error was reported to Expo Observe. Try again, or relaunch the app.
      </Text>
      <Text
        style={[styles.detail, { color: colors.textSecondary }]}
        numberOfLines={4}
      >
        {message}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.buttonLabel}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.five,
    gap: Spacing.three,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  body: {
    fontSize: 15,
    textAlign: "center",
  },
  detail: {
    fontSize: 13,
    textAlign: "center",
    fontFamily: "monospace",
  },
  button: {
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: 999,
    backgroundColor: BrandColor,
  },
  pressed: {
    opacity: 0.8,
  },
  buttonLabel: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
