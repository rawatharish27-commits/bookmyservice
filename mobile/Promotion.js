import React, { useState } from "react";
import { View, Text, Pressable, Platform } from "react-native";
export default function Promotion() {
  const [content, set] = useState(null);
  const [privacy, update] = useState(false);
  const mode = process.env.EXPO_PUBLIC_ADMOB_MODE;
  if (!["test", "live"].includes(mode)) return null;
  async function request(settings) {
    try {
      const {
        default: ads,
        AdsConsent,
        BannerAd,
        BannerAdSize,
        TestIds,
      } = require("react-native-google-mobile-ads");
      if (settings) {
        set(null);
        await AdsConsent.showPrivacyOptionsForm();
        return;
      }
      const consent = await AdsConsent.gatherConsent();
      update(consent.privacyOptionsRequirementStatus === "REQUIRED");
      if (!consent.canRequestAds) return;
      const unit =
        mode === "test" || __DEV__
          ? TestIds.BANNER
          : Platform.OS === "ios"
            ? process.env.EXPO_PUBLIC_IOS_BANNER
            : process.env.EXPO_PUBLIC_ANDROID_BANNER;
      if (!unit) return;
      await ads().initialize();
      set(
        <BannerAd
          size={BannerAdSize.BANNER}
          unitId={unit}
          requestOptions={{ requestNonPersonalizedAdsOnly: true }}
          onAdFailedToLoad={() => set(null)}
        />,
      );
    } catch {
      set(null);
    }
  }
  return (
    <View style={{ alignItems: "center", paddingVertical: 10 }}>
      {content || (
        <Pressable onPress={() => request(false)}>
          <Text>विज्ञापन देखें · Show sponsor</Text>
        </Pressable>
      )}
      {privacy && (
        <Pressable onPress={() => request(true)}>
          <Text>Ad privacy</Text>
        </Pressable>
      )}
    </View>
  );
}
