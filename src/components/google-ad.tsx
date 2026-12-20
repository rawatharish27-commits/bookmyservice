"use client";
import { useState, useEffect } from "react";
import Script from "next/script";
export function GoogleAd({ client, slot }: { client: string; slot: string }) {
  const [show, set] = useState(false),
    [web, ready] = useState(false);
  useEffect(() => {
    ready(
      !/BookMyServiceNative|; wv\)/i.test(navigator.userAgent) &&
        !document.referrer.startsWith("android-app://") &&
        !(navigator as Navigator & { globalPrivacyControl?: boolean })
          .globalPrivacyControl,
    );
  }, []);
  if (!web) return null;
  return (
    <article>
      <small>विज्ञापन · Google Ads</small>
      <p>
        Google विज्ञापन दिखाने के लिए डिवाइस और कुकी की जानकारी इस्तेमाल कर सकता है।{" "}
        <a href="https://policies.google.com/technologies/partner-sites">
          Privacy
        </a>
      </p>
      {!show ? (
        <button className="outline" onClick={() => set(true)}>
          इस पेज पर विज्ञापन की अनुमति दें / Allow ads
        </button>
      ) : (
        <>
          <ins
            className="adsbygoogle"
            style={{ display: "block" }}
            data-ad-client={client}
            data-ad-slot={slot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
          <Script
            src={
              "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" +
              client
            }
            crossOrigin="anonymous"
            onReady={() => {
              const w = window as Window & { adsbygoogle?: object[] };
              (w.adsbygoogle ??= []).push({});
            }}
          />
          <button onClick={() => location.reload()}>
            अनुमति वापस लें / Withdraw
          </button>
        </>
      )}
    </article>
  );
}
