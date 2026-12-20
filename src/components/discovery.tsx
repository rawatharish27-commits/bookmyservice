import { hindiTerms } from "@/lib/catalog";
import { Welcome, Confidence, labels } from "./welcome";
import { BadgeCheck, ArrowUpRight, Search, Star } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { terms, rupees } from "@/lib/catalog";
import { Form, Field, Slot, useMarket, Listing } from "./shared";
function lookup(q: string): Record<string, string> {
  const aliases: Record<string, string> = {
    bijli: "electrician",
    बिजली: "electrician",
    nal: "plumber",
    नल: "plumber",
    ac: "air-conditioner",
    fridge: "refrigerator",
    ro: "water-purifier",
    tv: "tv-repair",
    pankha: "electrician",
    पंखा: "electrician",
  };
  const slug = Object.keys(labels).find(
    (k) =>
      labels[k] === q ||
      k === q.toLowerCase() ||
      q
        .toLowerCase()
        .split(" ")
        .some((w) => Object.hasOwn(aliases, w) && aliases[w] === k),
  );
  return slug ? { slug } : { q };
}
export function Explore({
  slug,
  partner,
  q,
  pin,
}: {
  slug: string;
  partner: string;
  q: string;
  pin: string;
}) {
  const { user, city, data, go, hi } = useMarket();
  const adRef = useRef<HTMLElement>(null);
  const adId = data.sponsor?.id;
  function track(metric: string) {
    if (adId)
      fetch("/api/campaign", {
        method: "POST",
        headers: { "X-BMS": "1" },
        body: JSON.stringify({ id: adId, metric }),
        keepalive: true,
      }).catch(() => {});
  }
  useEffect(() => {
    if (!adRef.current || !adId) return;
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        track("view");
        obs.disconnect();
      }
    });
    obs.observe(adRef.current);
    return () => obs.disconnect();
  }, [adId]);
  const category = data.categories.find((c) => c.slug === slug);
  const active = data.locations.some((l) => l.city === city && l.isActive);
  return (
    <>
      {!slug && !partner && !q && !pin && (
        <>
          <Welcome />
          <div id="services" className="row">
            <h2>{hi ? "आपको किसकी ज़रूरत है?" : "What do you need?"}</h2>
            <form
              className="search"
              onSubmit={(e) => {
                e.preventDefault();
                go("Explore", {
                  ...lookup(
                    String(new FormData(e.currentTarget).get("q")).trim(),
                  ),
                });
              }}
            >
              <Search />
              <Voice hi={hi} search={(q) => go("Explore", lookup(q))} />
              <input
                type="search"
                required
                name="q"
                aria-label="Find services"
                placeholder={hi ? "सेवा खोजें" : "Try AC, plumber or a name"}
              />
              <button className="gold">{hi ? "खोजें" : "Search"}</button>
            </form>
          </div>
        </>
      )}
      {!slug && !partner && !q && !pin && (
        <>
          <div className="categories">
            {data.categories
              .filter((c) => c.isActive)
              .map((c) => (
                <a
                  href={"/" + city.toLowerCase() + "/" + c.slug}
                  key={c.id}
                  onClick={(e) => {
                    e.preventDefault();
                    go("Explore", { slug: c.slug });
                  }}
                >
                  <img
                    loading="lazy"
                    width="320"
                    height="180"
                    src={"/images/" + c.slug + ".webp"}
                    alt=""
                  />
                  <b>
                    {hi ? labels[c.slug] || c.name : c.name}
                    <ArrowUpRight size={18} />
                  </b>
                </a>
              ))}
          </div>
        </>
      )}
      {!!data.featured?.length && (
        <div className="quick">
          {data.featured.map((s) => (
            <button
              key={s.id}
              onClick={() => go("Explore", { partner: s.providerId })}
            >
              <small>{hi ? "प्रायोजित" : "Sponsored"}</small>
              <br />
              {s.title} · {rupees(s.pricePaise)}
              <br />
              {s.provider.name}
            </button>
          ))}
        </div>
      )}
      <div className="row">
        <h2>
          {(hi && labels[slug]) ||
            category?.name ||
            q ||
            (hi ? "आपके शहर के कारीगर" : "Professionals")}{" "}
          · {city}
        </h2>
        {(slug || partner || q || pin) && (
          <button onClick={() => go("Explore")}>
            {hi ? "सभी सेवाएँ" : "All services"}
          </button>
        )}
      </div>
      <form
        className="actions"
        onSubmit={(e) => {
          e.preventDefault();
          go("Explore", {
            slug,
            partner,
            q,
            pin: String(new FormData(e.currentTarget).get("filterPin")),
          });
        }}
      >
        <input
          aria-label={hi ? "पिन कोड" : "PIN code"}
          name="filterPin"
          pattern="[1-9][0-9]{5}"
          defaultValue={pin}
          inputMode="numeric"
          placeholder={hi ? "अपने इलाके का पिन कोड" : "Local PIN code"}
        />
        <button className="outline">{hi ? "इलाका चुनें" : "Filter area"}</button>
      </form>
      <div className="split">
        {data.services.slice(0, 24).map((s) => (
          <Service key={s.id} item={s} />
        ))}
      </div>
      {!data.services.length && (
        <article className="empty">
          <h3>
            {!active
              ? "Bookings paused in this area"
              : hi
                ? "यहाँ अभी कोई कारीगर उपलब्ध नहीं है"
                : "No matching listings yet"}
          </h3>
          <p>
            {hi
              ? "उपलब्ध होने पर सूचना के लिए श्रेणी चुनें।"
              : "Choose a category to get an alert when a local professional joins."}
          </p>
          {user && category ? (
            <Form
              action="wait"
              fields={{ city, categoryId: String(category.id) }}
              label={hi ? "मुझे बताएँ" : "Notify me"}
            />
          ) : (
            <button
              className="primary"
              onClick={() => go(user ? "Explore" : "Login")}
            >
              {user
                ? hi
                  ? "सेवा चुनें"
                  : "Choose category"
                : hi
                  ? "सूचना के लिए लॉग इन करें"
                  : "Sign in for alerts"}
            </button>
          )}
        </article>
      )}
      <Confidence />
      {data.sponsor && !slug && !partner && !pin && !q && (
        <article className="row" ref={adRef}>
          <small>{hi ? "विज्ञापन" : "Sponsored"}</small>
          <a
            href={data.sponsor.url}
            onClick={() => track("click")}
            rel="sponsored noreferrer noopener"
            target="_blank"
          >
            {data.sponsor.name} ↗
          </a>
        </article>
      )}
      <aside className="promo">
        <h2>
          {hi ? "हुनर है? अपने शहर में काम पाएँ।" : "Offer your skills locally"}
        </h2>
        <p>{hi ? hindiTerms : terms}</p>
        <button className="gold" onClick={() => go(user ? "Provider" : "Join")}>
          {hi ? "अपनी सेवा जोड़ें" : "Offer services"} →
        </button>
      </aside>
    </>
  );
}
function Service({ item: s }: { item: Listing }) {
  const { user, go, data, hi } = useMarket();
  const [saved, choose] = useState("");
  const address = data.saved?.find((a) => a.id === saved);
  return (
    <article>
      <div className="row">
        <small>
          <BadgeCheck size={16} /> {s.provider.name} · {s.provider.experience}{" "}
          years
        </small>
        <strong>{rupees(s.pricePaise)}</strong>
      </div>
      <h3>{s.title}</h3>
      <p>{s.description}</p>
      <p>
        {s.pins.join(", ") || "Citywide"} ·{" "}
        {s.totalReviews
          ? "★ " + s.averageRating.toFixed(1) + " (" + s.totalReviews + ")"
          : "New listing"}
      </p>
      <details>
        <summary>
          {hi ? "परिचय, समय और रिव्यू" : "Profile, hours & reviews"}
        </summary>
        <p>{s.provider.bio}</p>
        {s.availability.map((a) => (
          <span key={a.id}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][a.dayOfWeek]}{" "}
            {a.startTime}–{a.endTime}{" "}
          </span>
        ))}
        {s.reviews.map((r, i) => (
          <p key={i}>
            <Star size={14} />
            {r.rating} · {r.comment}
          </p>
        ))}
      </details>
      {!user ? (
        <button className="primary" onClick={() => go("Login")}>
          {hi ? "बुक करने के लिए लॉग इन करें" : "Sign in to book"}
        </button>
      ) : (
        s.providerId !== user.id && (
          <>
            <Form
              action="favorite"
              fields={{ id: s.id }}
              label={
                data.favorites.some((f) => f.serviceId === s.id)
                  ? "♥ Saved"
                  : "♡ Save"
              }
              style="outline"
            />
            <details>
              <summary>
                {hi ? "बुकिंग करें" : "Book a visit"} · {rupees(s.pricePaise)}
              </summary>
              <label>
                {hi ? "पता चुनें" : "Use address"}
                <select value={saved} onChange={(e) => choose(e.target.value)}>
                  <option value="">{hi ? "नया पता" : "New address"}</option>
                  {data.saved
                    .filter((a) => a.city === s.city)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.line}
                      </option>
                    ))}
                </select>
              </label>
              <Form
                key={saved}
                action="book"
                fields={{ id: s.id, paise: String(s.pricePaise) }}
                label={hi ? "बुकिंग की पुष्टि करें" : "Confirm booking"}
              >
                <Field
                  label={
                    (hi ? "पता और लैंडमार्क · " : "Street and landmark · ") +
                    s.city
                  }
                  name="address"
                  minLength={8}
                  defaultValue={address?.line}
                />
                <Field
                  name="pin"
                  label={hi ? "पिन कोड" : "PIN code"}
                  pattern="[1-9][0-9]{5}"
                  defaultValue={address?.pin}
                />
                <Slot s={s} />
                <Field
                  label={hi ? "अन्य जानकारी · वैकल्पिक" : "Notes · optional"}
                  required={false}
                  name="notes"
                />
                <label className="check">
                  <input name="save" type="checkbox" />
                  {hi ? "पता सहेजें" : "Save address"}
                </label>
                {data.worker && (
                  <label className="check">
                    <input type="checkbox" name="auto" />
                    Auto-match another approved provider if declined or
                    unanswered for 30 minutes. Same category and time, equal or
                    lower price. Confirm scope with the replacement.
                  </label>
                )}
                <b>
                  {hi ? "कुल" : "Total"} {rupees(s.pricePaise)} · ₹0{" "}
                  {hi ? "बुकिंग शुल्क" : "platform fee"}
                </b>
              </Form>
            </details>
          </>
        )
      )}
    </article>
  );
}

function Voice({ hi, search }: { hi: boolean; search: (q: string) => void }) {
  const [ok, show] = useState(false);
  useEffect(
    () =>
      show(
        "webkitSpeechRecognition" in window || "SpeechRecognition" in window,
      ),
    [],
  );
  if (!ok) return null;
  return (
    <button
      type="button"
      aria-label={hi ? "बोलकर खोजें" : "Voice search"}
      onClick={() => {
        type Speech = {
          lang: string;
          start(): void;
          onresult: (e: { results: { transcript: string }[][] }) => void;
          onerror: () => void;
        };
        const w = window as unknown as Window & {
          SpeechRecognition: new () => Speech;
          webkitSpeechRecognition: new () => Speech;
        };
        const speech = new (w.SpeechRecognition || w.webkitSpeechRecognition)();
        speech.lang = hi ? "hi-IN" : "en-IN";
        speech.onresult = (e) => search(e.results[0][0].transcript);
        speech.onerror = () => show(false);
        speech.start();
      }}
    >
      🎙
    </button>
  );
}
