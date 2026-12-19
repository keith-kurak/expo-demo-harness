import { Observe, ObserveRoot } from "expo-observe";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import * as Updates from "expo-updates";

import AppTabs from "@/components/app-tabs";
import { ErrorFallback } from "@/components/error-fallback";
import { UpdateMonitor } from "@/components/update-monitor";
import { useColorScheme } from "@/hooks/use-color-scheme";

// EAS Observe: app metrics plus per-route timings through the router.
// Unhandled JavaScript errors and native crashes are recorded with no
// setup; the error boundary below adds render errors (with the React
// component stack), and Observe.reportError in catch blocks adds the
// errors the app recovers from. A new error group in the field fires
// .eas/workflows/observe-error.yml.
// The environment is the build's update channel (preview, production,
// release-loop), so each channel has its own errors and its own "new error"
// trigger.
Observe.configure({
  environment: Updates.channel || undefined,
  integrations: { "expo-router": true },
});

function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <UpdateMonitor />
      <AppTabs />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ObserveRoot
      errorBoundaryFallback={({ error, resetError }) => (
        <ErrorFallback error={error} onRetry={resetError} />
      )}
    >
      <TabLayout />
    </ObserveRoot>
  );
}
