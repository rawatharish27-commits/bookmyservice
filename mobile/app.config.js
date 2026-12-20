const host = process.env.EXPO_PUBLIC_BMS_HOST;
if (!host || !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host))
  throw Error("Set EXPO_PUBLIC_BMS_HOST to your HTTPS hostname");
const live = process.env.EXPO_PUBLIC_ADMOB_MODE === "live";
if (
  live &&
  ![process.env.ADMOB_ANDROID_APP, process.env.ADMOB_IOS_APP].every((v) =>
    /^ca-app-pub-\d{16}~\d{10}$/.test(v || ""),
  )
)
  throw Error("Configure AdMob app IDs");
module.exports = {
  plugins: [
    [
      "react-native-google-mobile-ads",
      {
        androidAppId: live
          ? process.env.ADMOB_ANDROID_APP
          : "ca-app-pub-3940256099942544~3347511713",
        iosAppId: live
          ? process.env.ADMOB_IOS_APP
          : "ca-app-pub-3940256099942544~1458002511",
        delayAppMeasurementInit: true,
      },
    ],
  ],
  name: "BookMyService",
  slug: "bookmyservice",
  scheme: "bookmyservice",
  version: "1.0.0",
  userInterfaceStyle: "automatic",
  android: {
    package: "in.bookmyservice.market",
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: "https", host }],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  ios: {
    bundleIdentifier: "in.bookmyservice.market",
    associatedDomains: ["applinks:" + host],
    infoPlist: {
      NSMicrophoneUsageDescription: "Search for a service by voice.",
      NSPhotoLibraryUsageDescription: "Choose a photo of your work.",
      NSCameraUsageDescription: "Take a photo of your work.",
    },
  },
};
