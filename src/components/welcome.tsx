import { useState, useEffect, useRef } from "react";
import {
  House,
  Wrench,
  Play,
  Download,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
  Share2,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useMarket } from "./shared";
import { starterFee, rupees } from "@/lib/catalog";

export const labels: Record<string, string> = {
  "air-conditioner": "एसी",
  refrigerator: "फ्रिज",
  "washing-machine": "वॉशिंग मशीन",
  "kitchen-appliances": "रसोई के उपकरण",
  "tv-repair": "टीवी",
  "water-purifier": "आरओ व फ़िल्टर",
  geyser: "गीज़र",
  plumber: "प्लंबर",
  electrician: "बिजली का काम",
  "water-tank-cleaning": "टंकी की सफ़ाई",
  "movers-and-packers": "घर शिफ़्ट करें",
};
export function Earnings() {
  const { hi } = useMarket(),
    [jobs, j] = useState(20),
    [rate, r] = useState(500),
    [people, p] = useState(15);
  const t = (a: string, b: string) => (hi ? a : b);
  const gross = jobs * rate * 100,
    cost = starterFee(people - 5);
  return (
    <div className="estimate">
      <strong>
        {t(
          "नए Starter का पहला महीना • 5 ग्राहक मुफ़्त",
          "First Starter month • 5 customers free",
        )}
      </strong>
      {[
        [t("पूरे हुए काम", "Completed jobs"), jobs, 60, 1, j],
        [t("अलग ग्राहक", "Distinct customers"), people, jobs, 1, p],
        [t("एक काम का औसत दाम", "Average charge"), rate, 3000, 50, r],
      ].map(([label, value, max, step, change], i) => (
        <label key={i}>
          {label as string}{" "}
          <b>
            {i === 2 ? "₹" : ""}
            {value as number}
          </b>
          <input
            type="range"
            min={i === 2 ? 50 : 1}
            max={max as number}
            step={step as number}
            value={value as number}
            onChange={(e) => {
              const n = +e.target.value;
              (change as (v: number) => void)(n);
              if (i === 0) p(Math.min(people, n));
            }}
          />
        </label>
      ))}
      <div aria-live="polite">
        {rupees(gross)} − {rupees(cost)} {t("ऐप शुल्क", "fee")} ={" "}
        <b>{rupees(gross - cost)}</b>
      </div>
      <small>
        {t(
          "अनुमान है। सामान, यात्रा और टैक्स अलग हैं। काम की गारंटी नहीं है।",
          "Illustration before parts, travel and tax. Work is not guaranteed.",
        )}
      </small>
    </div>
  );
}
export function Welcome() {
  const { hi, user, city, go } = useMarket(),
    [pro, setPro] = useState(false),
    [step, next] = useState(0),
    [tour, openTour] = useState(true);
  useEffect(() => {
    try {
      openTour(localStorage.walkthrough !== "done");
    } catch {}
  }, []);
  const t = (a: string, b: string) => (hi ? a : b);
  const steps = pro
    ? [
        [
          t("अपना हुनर दिखाएँ", "Show your skills"),
          t(
            "शहर, अनुभव और अपने काम की फोटो भेजें।",
            "Submit your city, experience and a photo of your work.",
          ),
        ],
        [
          t("दाम खुद रखें", "Set your rates"),
          t(
            "मंज़ूरी के बाद सेवा, दाम और खाली समय जोड़ें।",
            "After approval add a service, price and hours.",
          ),
        ],
        [
          t("काम लें और कमाएँ", "Accept and earn"),
          t(
            "सेवा मंज़ूर होने पर ऑनलाइन आएँ। काम के बाद भुगतान सीधे लें।",
            "Go online after listing approval. Collect payment directly after work.",
          ),
        ],
      ]
    : [
        [
          t("काम चुनें", "Choose a service"),
          t(
            "मान लीजिए नल टपक रहा है। अपना शहर चुनें और प्लंबर खोलें।",
            "Leaking tap? Choose your city and open Plumbing.",
          ),
        ],
        [
          t("दाम मिलाएँ", "Compare rates"),
          t(
            "मिसाल के लिए ₹350 की विज़िट। रिव्यू पढ़ें और पूछें कि सामान का खर्च शामिल है या नहीं।",
            "Example visit ₹350. Read reviews and ask whether parts are included.",
          ),
        ],
        [
          t("समय तय करें", "Pick a time"),
          t(
            "पता और समय भरकर अनुरोध भेजें। बुकिंग में स्थिति देखें। काम जाँचकर ही पूरा होने की पुष्टि करें।",
            "Send your address and slot. Track in My bookings. Check the work before confirming completion.",
          ),
        ],
      ];
  function act() {
    if (pro) go(user ? "Provider" : "Join");
    else document.getElementById("services")?.scrollIntoView();
  }
  return (
    <>
      <section className="front">
        <div className="intro">
          <div className="switch">
            {[House, Wrench].map((Icon, i) => (
              <button
                key={i}
                aria-pressed={pro === !!i}
                onClick={() => {
                  openTour(true);
                  setPro(!!i);
                  next(0);
                }}
              >
                <Icon size={17} />
                {i
                  ? t("मुझे काम चाहिए", "Find work")
                  : t("काम करवाना है", "Book help")}
              </button>
            ))}
          </div>
          <h1>
            {pro
              ? t("हुनर आपका,", "Your skills,")
              : user
                ? t("नमस्ते, ", "Hello, ") + user.name.split(" ")[0] + "!"
                : t("घर का काम,", "Home repairs,")}
            <br />
            <em>
              {pro
                ? t("दाम भी आपके।", "your rates.")
                : user
                  ? t("क्या ठीक कराएँ?", "Need a hand?")
                  : t("अब आसान।", "made simple.")}
            </em>
          </h1>
          <p>
            {city} ·{" "}
            {pro
              ? t(
                  "अपना रेट और समय खुद तय करें। जुड़ना मुफ़्त है।",
                  "Choose your price and hours. Join free.",
                )
              : t(
                  "पास के कारीगरों के दाम और रिव्यू देखें। बुकिंग शुल्क ₹0।",
                  "Compare local rates and reviews. ₹0 booking fee.",
                )}
          </p>
          <div className="actions">
            <button className="gold" onClick={act}>
              {pro
                ? t("काम शुरू करें", "Get started")
                : t("सेवा चुनें", "See services")}{" "}
              <ArrowRight size={18} />
            </button>
            <button
              className="watch"
              onClick={() => {
                openTour(true);
                requestAnimationFrame(() =>
                  document.getElementById("tour")?.scrollIntoView(),
                );
              }}
            >
              <Play size={15} />
              {t("डेमो देखें", "See demo")}
            </button>
          </div>
        </div>
        <div className="portrait">
          <img
            src={pro ? "/images/electrician.webp" : "/images/hvac.webp"}
            alt=""
          />
          <div>
            <ShieldCheck size={20} />
            {pro
              ? t("पहले 5 अलग ग्राहक मुफ़्त*", "First 5 distinct customers free*")
              : t("बुकिंग शुल्क ₹0", "₹0 booking fee")}
          </div>
        </div>
      </section>
      {tour && (
        <section className="tutorial" id="tour">
          <div className="row">
            <strong>{t("ऐसे काम करता है", "How it works")}</strong>
            <small>
              {t("डेमो", "Demo")} · {step + 1}/3{" "}
              <button
                onClick={() => {
                  openTour(false);
                  try {
                    localStorage.walkthrough = "done";
                  } catch {}
                }}
              >
                {t("छोड़ें", "Skip")} ×
              </button>
            </small>
          </div>
          <div className="tracks">
            {steps.map(([title], i) => (
              <button key={i} aria-pressed={step === i} onClick={() => next(i)}>
                <b>{i + 1}</b>
                {title}
              </button>
            ))}
          </div>
          <div className="row">
            <span aria-live="polite">{steps[step][1]}</span>
            <button onClick={() => (step === 2 ? act() : next(step + 1))}>
              {step < 2
                ? t("आगे", "Next")
                : pro
                  ? t("जुड़ें", "Join")
                  : t("सेवाएँ", "Browse")}
              <ChevronRight size={16} />
            </button>
          </div>
        </section>
      )}
      {pro && <Earnings />}
    </>
  );
}
type InstallEvent = Event & { prompt: () => Promise<void> };
export function DownloadApp({
  apple,
  hi,
  go,
  live,
}: {
  live?: boolean;
  apple?: string;
  hi: boolean;
  go: (tab: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    [prompt, set] = useState<InstallEvent>(),
    [url, link] = useState(""),
    [done, installed] = useState(false);
  const t = (a: string, b: string) => (hi ? a : b);
  useEffect(() => {
    link(location.origin + "/?install=1");
    if ("serviceWorker" in navigator && isSecureContext)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const ready = (e: Event) => {
      e.preventDefault();
      set(e as InstallEvent);
    };
    const finish = () => {
      installed(true);
      set(undefined);
    };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", finish);
    if (
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
    )
      finish();
    else if (new URLSearchParams(location.search).has("install"))
      dialog.current?.showModal();
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);
  const store = live
    ? "https://play.google.com/store/apps/details?id=in.bookmyservice.market"
    : undefined;
  return (
    <>
      <button
        className="install"
        id="installApp"
        onClick={() => dialog.current?.showModal()}
      >
        <Download size={16} />
        {done ? t("लिंक भेजें", "Share app") : t("ऐप लें", "Get app")}
      </button>
      <dialog ref={dialog} aria-labelledby="download">
        <div className="row">
          <h2 id="download">
            {t("फ़ोन पर BookMyService", "BookMyService on mobile")}
          </h2>
          <button onClick={() => dialog.current?.close()} aria-label="Close">
            ✕
          </button>
        </div>
        {done ? (
          <p>{t("ऐप चल रहा है।", "App is installed.")}</p>
        ) : (
          <>
            {prompt && (
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await prompt.prompt();
                  } finally {
                    set(undefined);
                  }
                }}
              >
                {t("इंस्टॉल करें", "Install now")}
              </button>
            )}
            {store?.startsWith(
              "https://play.google.com/store/apps/details?",
            ) && <a href={store}>Google Play</a>}
            {apple && /^\d{6,12}$/.test(apple) && (
              <a href={"https://apps.apple.com/app/id" + apple}>
                Apple App Store
              </a>
            )}
            <p>
              <b>Android</b> · Chrome → ⋮ →{" "}
              {t(
                "ऐप इंस्टॉल करें या होम स्क्रीन पर जोड़ें",
                "Install app or Add to Home screen",
              )}
            </p>
            <p>
              <b>iPhone</b> · Safari → Share → Add to Home Screen → Add
            </p>
            <small>
              {t(
                "फ़ोन पर HTTPS लिंक खोलें। ऐप के लिए इंटरनेट चाहिए।",
                "Open the HTTPS link on your phone. Internet required.",
              )}
            </small>
          </>
        )}
        {url.startsWith("https://") && (
          <div className="sharebox">
            <QRCodeSVG value={url} size={116} />
            <a href={url}>{url}</a>
            <button
              onClick={async (e) => {
                const btn = e.currentTarget;
                try {
                  if (navigator.share) await navigator.share({ url });
                  else {
                    await navigator.clipboard.writeText(url);
                    btn.innerText = t("कॉपी हो गया", "Copied");
                  }
                } catch {}
              }}
            >
              <Share2 size={16} />
              {t("लिंक भेजें", "Share link")}
            </button>
          </div>
        )}
        <button
          onClick={() => {
            dialog.current?.close();
            go("Explore");
          }}
        >
          {t("वेबसाइट पर आगे बढ़ें", "Continue on web")} →
        </button>
      </dialog>
    </>
  );
}
export function Confidence() {
  const { hi, go, user } = useMarket();
  const t = (a: string, b: string) => (hi ? a : b);
  return (
    <section className="assure">
      <h2>
        <ShieldCheck />{" "}
        {t("अपने घर का काम सोच-समझकर बुक करें", "Book with confidence")}
      </h2>
      {[
        [
          t("कारीगर कैसे चुनें?", "How do I choose?"),
          t(
            "हम काम का नमूना देखते हैं। यह पहचान की जाँच नहीं है। अनुभव और रिव्यू पढ़ें।",
            "We review work samples. Check experience and reviews. This is not an identity check.",
          ),
        ],
        [
          t("क्या अलग पैसे लगेंगे?", "Any extra costs?"),
          t(
            "बुकिंग मुफ़्त है। काम से पहले सामान और मेहनत का कुल दाम तय कर लें।",
            "Booking is free. Agree on labour and parts before work starts.",
          ),
        ],
        [
          t("दिक्कत आए तो?", "Need help?"),
          t(
            "बुकिंग नंबर संभालें। मदद के लिए नीचे दिए संपर्क पर लिखें। भुगतान का पिन किसी को न बताएँ।",
            "Keep your booking number and contact support below. Never share your payment PIN.",
          ),
        ],
      ].map(([a, b]) => (
        <details key={a}>
          <summary>{a}</summary>
          {b}
        </details>
      ))}
      <button onClick={() => go(user ? "Customer" : "Register")}>
        {user
          ? t("मेरी बुकिंग", "My bookings")
          : t("मुफ़्त खाता बनाएँ", "Create free account")}{" "}
        →
      </button>
    </section>
  );
}
