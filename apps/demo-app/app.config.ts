import type { ConfigContext, ExpoConfig } from "expo/config";

type Variant = "local" | "develop" | "production";
const variant = (process.env.APP_VARIANT ?? "local") as Variant;

const iconsByVariant: Record<
  Variant,
  { icon: string; androidForeground: string }
> = {
  local: {
    icon: "./assets/images/icon-local.png",
    androidForeground: "./assets/images/android-icon-foreground-local.png",
  },
  develop: {
    icon: "./assets/images/icon-develop.png",
    androidForeground: "./assets/images/android-icon-foreground-develop.png",
  },
  production: {
    icon: "./assets/images/icon.png",
    androidForeground: "./assets/images/android-icon-foreground.png",
  },
};

export default ({ config }: ConfigContext): ExpoConfig => {
  const { icon, androidForeground } =
    iconsByVariant[variant] ?? iconsByVariant.local;
  return {
    ...(config as ExpoConfig),
    icon,
    android: {
      ...config.android,
      adaptiveIcon: {
        ...config.android?.adaptiveIcon,
        foregroundImage: androidForeground,
      },
    },
    // An update reaches a build only when the runtime version (the app
    // version) matches. The ship workflow also checks the fingerprint: if the
    // native code changed, it makes a new build instead of an update.
    runtimeVersion: { policy: "appVersion" },
  };
};
