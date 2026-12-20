"use client";
import { staffRole } from "@/lib/access";
import { useState, useRef, useEffect } from "react";
import { DownloadApp } from "@/components/welcome";
import dynamic from "next/dynamic";
import {
  House,
  MapPin,
  RefreshCw,
  Compass,
  CalendarDays,
  Wrench,
  Bell,
  UserRound,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import {
  Market,
  Model,
  Form,
  Fields,
  Policies,
  Agreement,
} from "@/components/shared";
import { Explore } from "@/components/discovery";
import { DeviceAlerts } from "@/components/device-alerts";
import { Account } from "@/components/account";
import { cities, state } from "@/lib/catalog";
const Admin = dynamic(() =>
  import("@/components/dashboards/admin-dashboard").then(
    (m) => m.AdminDashboard,
  ),
);
const Customer = dynamic(() =>
  import("@/components/dashboards/client-dashboard").then(
    (m) => m.ClientDashboard,
  ),
);
const Provider = dynamic(() =>
  import("@/components/dashboards/provider-dashboard").then(
    (m) => m.ProviderDashboard,
  ),
);
const icons: Record<string, typeof House> = {
  Explore: Compass,
  Customer: CalendarDays,
  Provider: Wrench,
  Admin: LayoutDashboard,
  Alerts: Bell,
  Account: UserRound,
};
const auth = [
  "register",
  "login",
  "forgot",
  "reset",
  "verifyEmail",
  "sendVerification",
  "password",
  "logout",
  "logoutAll",
];
async function api(module: string, params: Fields) {
  const r = await fetch("/api/" + module, {
    method: "POST",
    cache: "no-store",
    headers: { "X-BMS": "1", "Content-Type": "application/json" },
    body: JSON.stringify(
      Object.fromEntries(
        Object.entries(params).filter(
          ([key, value]) => typeof value === "string" && !key.startsWith("_"),
        ),
      ),
    ),
    signal: AbortSignal.timeout(22000),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Connection interrupted. Refresh before retrying.");
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
export default function Home() {
  const [data, set] = useState<Model | null>(null),
    [params, nav] = useState<Fields>({ city: cities[0], view: "Explore" }),
    [busy, wait] = useState(false),
    [hi, lang] = useState(true),
    [message, say] = useState(""),
    [error, warn] = useState(""),
    [loading, load] = useState(true);
  const [dark, theme] = useState(false);
  const sequence = useRef(0),
    referral = useRef(""),
    mounted = useRef(false),
    resume = useRef<Fields | null>(null);
  const { city, view, slug = "", partner = "", pin = "", q = "" } = params,
    page = Number(params.page || 0);
  const user = data?.user,
    staff = user && staffRole(user.role);
  function remember(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  }
  function go(tab: string, extra: Fields = {}) {
    if (["Login", "Register", "Join"].includes(tab) && view === "Explore")
      resume.current = params;
    const next = { city, view: tab, ...extra };
    say("");
    warn("");
    nav(next);
    remember("city", next.city);
    history.pushState({ ...next }, "", "/");
    window.scrollTo(0, 0);
  }
  async function refresh(current: Fields, quiet = false) {
    const seq = ++sequence.current;
    if (!quiet) load(true);
    try {
      const result = await api("dashboard", current);
      if (seq !== sequence.current) return;
      set(result);
      if (
        staffRole(result.user?.role) &&
        !["Admin", "Alerts", "Account", "Policies"].includes(current.view)
      ) {
        nav({ city: current.city, view: "Admin" });
        return;
      }
      if (
        !staffRole(result.user?.role) &&
        current.view === "Admin" &&
        result.user
      ) {
        nav({ city: current.city, view: "Explore" });
        return;
      }
      warn("");
      if (
        !result.user &&
        ["Customer", "Provider", "Account", "Admin", "Alerts"].includes(
          current.view,
        )
      )
        nav({ city: current.city, view: "Login" });
      if (
        result.user &&
        ["Login", "Join", "Register", "Forgot"].includes(current.view)
      )
        nav({ city: current.city, view: "Account" });
    } catch (e) {
      if (seq === sequence.current) {
        warn((e as Error).message);
        if (!quiet) set(null);
      }
    } finally {
      if (seq === sequence.current) load(false);
    }
  }
  useEffect(() => {
    const url = new URL(location.href),
      [, part, cat] = location.pathname.split("/");
    let saved = "";
    try {
      saved = localStorage.city;
      theme(localStorage.theme === "dark");
      document.documentElement.dataset.theme = localStorage.theme || "light";
      lang(localStorage.lang !== "en");
      document.documentElement.lang = localStorage.lang !== "en" ? "hi" : "en";
    } catch {}
    referral.current = url.searchParams.get("ref") || "";
    const c =
      cities.find(
        (v) => v.toLowerCase() === part || v === url.searchParams.get("city"),
      ) || (cities.includes(saved) ? saved : cities[0]);
    const start = {
      view: url.searchParams.has("join")
        ? "Join"
        : url.searchParams.has("policies")
          ? "Policies"
          : url.searchParams.has("alerts")
            ? "Alerts"
            : history.state?.view || "Explore",
      city: c,
      partner: url.searchParams.get("partner") || "",
      slug: cat || "",
    };
    history.replaceState({ ...start }, "", url);
    nav(start);
    mounted.current = false;
    const pop = () => {
      nav(
        history.state?.view
          ? (Object.fromEntries(
              Object.entries(history.state).filter(
                ([k, v]) => !k.startsWith("_") && typeof v === "string",
              ),
            ) as Fields)
          : start,
      );
      warn("");
      say("");
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    refresh(params);
    function poll() {
      if (
        !document.hidden &&
        !busy &&
        !document.querySelector("input:focus,textarea:focus,select:focus")
      )
        refresh(params, true);
    }
    const id = setInterval(poll, 45000);
    window.addEventListener("focus", poll);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", poll);
      sequence.current++;
    };
  }, [params]);
  async function run(action: string, fields: Fields) {
    if (busy) return false;
    wait(true);
    warn("");
    say("");
    try {
      const result = await api(auth.includes(action) ? "auth" : "actions", {
        ...fields,
        action,
      });
      if (["logout", "logoutAll", "password", "reset"].includes(action)) {
        set(null);
        resume.current = null;
        go("Login");
      } else if (["login", "register"].includes(action)) {
        const session = await api("dashboard", { city, view: "Explore" });
        const me = session.user;
        if (!me)
          throw Error(
            "Session unavailable. Enable cookies and check HTTPS settings.",
          );
        set(session);
        if (staffRole(me.role)) go("Admin");
        else if (resume.current?.slug || resume.current?.partner)
          go("Explore", resume.current);
        else
          go(me.role === "PROVIDER" ? "Provider" : "Customer", {
            city: me.city || city,
          });
        resume.current = null;
      } else if (action === "book") go("Customer");
      else await refresh(params, true);
      say(
        result.message ||
          (["login", "register", "logout", "logoutAll"].includes(action)
            ? ""
            : hi
              ? "सहेजा गया ✓"
              : "Saved ✓"),
      );
      return true;
    } catch (e) {
      warn((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  const tabs = staff
    ? ["Admin", "Alerts", "Account"]
    : user
      ? user.role === "PROVIDER"
        ? ["Provider", "Customer", "Explore", "Alerts", "Account"]
        : ["Explore", "Customer", "Alerts", "Account"]
      : ["Explore", "Join", "Login"];
  const names: Fields = hi
    ? {
        Explore: "सेवाएँ",
        Customer: "बुकिंग",
        Provider: "मेरा काम",
        Admin: "कारोबार",
        Alerts: "सूचनाएँ",
        Account: "खाता",
        Join: "काम पाएँ",
        Login: "लॉग इन",
      }
    : {
        Explore: "Explore",
        Customer: "My bookings",
        Provider: "Provider",
        Admin: "Business",
        Alerts: "Alerts",
        Account: "Account",
        Join: "Become a partner",
        Login: "Sign in",
      };
  const count = data?.notifications?.filter((n) => !n.isRead).length || 0;
  const more =
    view === "Explore"
      ? (data?.services.length || 0) > 24
      : (data?.bookings?.length || 0) > 24 ||
        (view === "Admin" &&
          Object.values(data?.consoleData || {}).some((a) => a.length > 24));
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header>
        <nav>
          <button
            className="brand"
            onClick={() => go(staff ? "Admin" : "Explore")}
          >
            <House />
            BookMyService
          </button>
          {!staff && (
            <label className="city">
              <MapPin size={16} />
              {city} ▾
              <select
                aria-label="City"
                value={city}
                onChange={(e) => go("Explore", { city: e.target.value })}
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}, {state(c)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <DownloadApp
            apple={data?.appleStore}
            live={data?.playLive}
            hi={hi}
            go={go}
          />
          <div className={user ? "navlinks mobile-tabs" : "navlinks"}>
            {tabs.map((t) => {
              const Icon = icons[t];
              return (
                <button
                  key={t}
                  className={
                    t === view ? "selected" : t === "Login" ? "primary" : ""
                  }
                  onClick={() => go(t)}
                  aria-current={view === t ? "page" : undefined}
                >
                  {user && Icon && <Icon size={19} aria-hidden />}
                  <span>
                    {t === "Customer" && !hi ? (
                      <>
                        <span className="wide">My bookings</span>
                        <span className="compact">Visits</span>
                      </>
                    ) : (
                      names[t]
                    )}
                  </span>
                  {t === "Alerts" && count ? <sup>{count}</sup> : null}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => {
              remember("lang", hi ? "en" : "hi");
              lang(!hi);
              document.documentElement.lang = hi ? "en" : "hi";
            }}
          >
            {hi ? "English" : "हिन्दी"}
          </button>
          {user && (
            <button
              aria-label={hi ? "बाहर" : "Sign out"}
              disabled={busy}
              onClick={() => run("logout", {})}
            >
              <LogOut size={18} className="compact" />
              <span className="wide">{hi ? "बाहर" : "Sign out"}</span>
            </button>
          )}
        </nav>
      </header>
      <main id="content">
        {error ? (
          <div className="notice error" role="alert">
            {error}
            <button onClick={() => refresh(params)}>Refresh</button>
            <button onClick={() => warn("")}>×</button>
          </div>
        ) : message ? (
          <div className="notice" role="status">
            {message}
            <button onClick={() => say("")}>×</button>
          </div>
        ) : null}
        {!data ? (
          <p role="status">
            {loading
              ? hi
                ? "आपके शहर की सेवाएँ खोज रहे हैं…"
                : "Loading local services…"
              : "Please refresh."}
          </p>
        ) : (
          <Market.Provider
            value={{ data, user: user!, view, city, go, run, busy, hi }}
          >
            {user && (
              <div className="row">
                <small>
                  {hi ? "नमस्ते" : "Hello"}, {user.name}
                </small>
                <button aria-label="Refresh" onClick={() => refresh(params)}>
                  <RefreshCw size={17} />
                </button>
              </div>
            )}
            {user && !staff && !data.consent && (
              <article>
                <h2>Policies updated</h2>
                <Form action="consent" label="Accept policies">
                  <Agreement />
                </Form>
              </article>
            )}
            {(view === "Admin" ||
              (["Provider", "Customer"].includes(view) &&
                (q || data.totals?.length > 0))) &&
              user && (
                <form
                  className="find"
                  key={q}
                  onSubmit={(e) => {
                    e.preventDefault();
                    go(view, {
                      q: String(new FormData(e.currentTarget).get("q")),
                    });
                  }}
                >
                  <input
                    name="q"
                    defaultValue={q}
                    aria-label="Search records"
                    placeholder={
                      view === "Admin"
                        ? "Booking #, name, phone or user ID"
                        : hi
                          ? "बुकिंग नंबर"
                          : "Search booking #"
                    }
                  />
                  <button>{hi ? "खोजें" : "Search"}</button>
                </form>
              )}
            {staff &&
            !["Admin", "Account", "Alerts", "Policies"].includes(
              view,
            ) ? null : view === "Explore" ? (
              <Explore
                key={[city, slug, pin, q, partner].join()}
                {...{ slug, partner, pin, q }}
              />
            ) : view === "Policies" ? (
              <>
                <article>
                  <h1>{hi ? "नियम और सहायता" : "Policies and support"}</h1>
                  <p>
                    {hi
                      ? "खाता हटाने के लिए खाता खोलें और खाता बंद करने का अनुरोध भेजें। लॉग इन नहीं हो रहा तो यहाँ ईमेल करें। पासवर्ड न भेजें।"
                      : "To request deletion, open Account and request closure, or email support if signed out. Never send passwords."}{" "}
                    <a href={"mailto:" + data.contact}>{data.contact}</a>
                  </p>
                </article>
                <Policies />
              </>
            ) : !user || view === "Account" ? (
              <Account referral={referral.current} />
            ) : view === "Admin" && staff ? (
              <Admin />
            ) : view === "Provider" && !staff ? (
              <Provider />
            ) : view === "Alerts" ? (
              <article>
                <h1>
                  {hi ? "सूचनाएँ" : "Alerts"} · {count}
                </h1>
                <DeviceAlerts />
                <Form
                  action="read"
                  label={hi ? "सब पढ़ लिया" : "Mark all read"}
                />
                {data.notifications.map((n) => (
                  <div key={n.id} className="line">
                    <b>
                      {!n.isRead && "● "}
                      {n.title}
                    </b>
                    <p>{n.message}</p>
                    <small>{new Date(n.createdAt).toLocaleString()}</small>
                  </div>
                ))}
              </article>
            ) : (
              <Customer />
            )}
            {(page > 0 || more) && (
              <div className="row">
                <button
                  disabled={!page}
                  onClick={() =>
                    go(view, { ...params, page: String(page - 1) })
                  }
                >
                  Previous
                </button>
                {page + 1}
                <button
                  disabled={!more}
                  onClick={() =>
                    go(view, { ...params, page: String(page + 1) })
                  }
                >
                  Next
                </button>
              </div>
            )}
          </Market.Provider>
        )}
      </main>
      <footer>
        <b>BookMyService · India</b>
        <button
          onClick={() => {
            const value = dark ? "light" : "dark";
            remember("theme", value);
            document.documentElement.dataset.theme = value;
            theme(!dark);
          }}
        >
          {dark ? "☀ Light" : "☾ Dark"}
        </button>
        <button onClick={() => document.getElementById("installApp")?.click()}>
          {hi ? "ऐप लें या लिंक भेजें" : "Get or share the app"}
        </button>
        {!staff && (
          <a href="/business">
            {hi ? "योजनाएँ और विज्ञापन" : "Pricing & advertising"}
          </a>
        )}
        <button onClick={() => go("Policies")}>
          {hi ? "नियम और सुरक्षा" : "Policies & safety"}
        </button>
        <a href={"mailto:" + (data?.contact || "")}>{hi ? "मदद" : "Support"}</a>
      </footer>
    </>
  );
}
