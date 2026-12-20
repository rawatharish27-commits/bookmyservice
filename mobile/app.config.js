const host = process.env.EXPO_PUBLIC_BMS_HOST;
if (!host || !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host))
  throw Error("Set EXPO_PUBLIC_BMS_HOST to your HTTPS hostname");
module.exports = {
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
