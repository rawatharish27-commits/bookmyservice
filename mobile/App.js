import Promotion from "./Promotion";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Pressable,
  Share,
  Text,
  View,
  StyleSheet,
  StatusBar,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

const root = "https://" + process.env.EXPO_PUBLIC_BMS_HOST + "/";
function allowed(uri) {
  return typeof uri === "string" && uri.startsWith(root);
}
function Action({ onPress, title }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.button}
    >
      <Text style={styles.label}>{title}</Text>
    </Pressable>
  );
}
export default function App() {
  const [marketing, showAd] = useState(false);
  const web = useRef(null),
    back = useRef(false);
  const [url, setURL] = useState(root),
    [failed, fail] = useState(false),
    [loading, load] = useState(true),
    [key, restart] = useState(0);
  function open(uri) {
    if (allowed(uri)) {
      setURL(uri);
      restart((k) => k + 1);
      fail(false);
      load(true);
    }
  }
  useEffect(() => {
    Linking.getInitialURL().then(open);
    const link = Linking.addEventListener("url", (e) => open(e.url));
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (back.current && web.current) {
        web.current.goBack();
        return true;
      }
      return false;
    });
    return () => {
      link.remove();
      listener.remove();
    };
  }, []);
  function navigate(r) {
    if (allowed(r.url) || r.url === "about:blank") return true;
    if (/^(https:\/\/|upi:\/\/pay\?|tel:|mailto:)/i.test(r.url))
      Linking.openURL(r.url).catch(() => {});
    return false;
  }
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <StatusBar barStyle="dark-content" />
        {failed ? (
          <View style={styles.card}>
            <Text style={styles.title}>कनेक्शन नहीं मिला</Text>
            <Text>Check your internet connection and try again.</Text>
            <Action title="फिर कोशिश करें" onPress={() => open(url)} />
          </View>
        ) : (
          <WebView
            applicationNameForUserAgent="BookMyServiceNative"
            key={key}
            ref={web}
            source={{ uri: url }}
            onShouldStartLoadWithRequest={navigate}
            originWhitelist={["*"]}
            mixedContentMode="never"
            allowFileAccess={false}
            thirdPartyCookiesEnabled={false}
            allowsBackForwardNavigationGestures
            onNavigationStateChange={(state) => {
              back.current = state.canGoBack;
              showAd(state.url === root + "business");
            }}
            onError={() => fail(true)}
            onLoadEnd={() => load(false)}
            onContentProcessDidTerminate={() => open(url)}
            onOpenWindow={(e) => {
              const uri = e.nativeEvent.targetUrl;
              if (allowed(uri)) open(uri);
              else navigate({ url: uri });
            }}
          />
        )}
        {marketing && !failed && !loading && <Promotion />}
        <View style={styles.bar}>
          <Action title="⌂ Home" onPress={() => open(root)} />
          {loading && !failed && <ActivityIndicator color="#006b60" />}
          <Action
            title="Share • लिंक भेजें"
            onPress={() => Share.share({ message: root + "?install=1" })}
          />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  bar: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderColor: "#dfebe8",
  },
  card: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 18,
  },
  title: { fontWeight: "bold", fontSize: 22 },
  button: { padding: 12, minHeight: 44 },
  label: { color: "#006b60", fontWeight: "bold" },
});
