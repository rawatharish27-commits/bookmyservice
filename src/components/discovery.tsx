import { BadgeCheck, ArrowUpRight, Search, Star } from "lucide-react";
import { useState } from "react";
import { terms, rupees, catalog } from "@/lib/catalog";
import { Form, Field, Slot, useMarket, Listing } from "./shared";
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
  const category = data.categories.find((c) => c.slug === slug);
  const active = data.locations.some((l) => l.city === city && l.isActive);
  return (
    <>
      {!slug && !partner && !q && !pin && (
        <section className="hero">
          <span className="label">● {city} &nbsp; / &nbsp; INDIA</span>
          <h1>
            {hi ? "घर का हर काम," : "Local experts."}
            <br />
            <em>{hi ? "बस एक क्लिक दूर।" : "Home sorted."}</em>
          </h1>
          <p>
            {hi
              ? "कीमत की तुलना करें और अपना समय चुनें।"
              : "Compare prices, pick a time and pay after the visit."}
          </p>
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              go("Explore", {
                q: String(new FormData(e.currentTarget).get("q")),
              });
            }}
          >
            <Search />
            <input
              type="search"
              required
              name="q"
              aria-label="Find services"
              placeholder={hi ? "सेवा खोजें" : "Try AC, plumber or a name"}
            />
            <button className="gold">{hi ? "खोजें" : "Search"}</button>
          </form>
        </section>
      )}
      {!slug && !partner && !q && !pin && (
        <>
          <div className="row">
            <h2>{hi ? "सेवा चुनें" : "Explore services"}</h2>
            <small>
              {city} · {data.categories.filter((c) => c.isActive).length}{" "}
              categories
            </small>
          </div>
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
                    {c.name}
                    <ArrowUpRight size={18} />
                  </b>
                </a>
              ))}
          </div>
        </>
      )}
      <div className="row">
        <h2>
          {category?.name || q || "Professionals"} · {city}
        </h2>
        {(slug || partner || q || pin) && (
          <button onClick={() => go("Explore")}>All services</button>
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
          placeholder="Local PIN code"
        />
        <button className="outline">Filter area</button>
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
                ? "अभी कोई मैच नहीं मिला"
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
              label="Notify me"
            />
          ) : (
            <button
              className="primary"
              onClick={() => go(user ? "Explore" : "Login")}
            >
              {user ? "Choose category" : "Sign in for alerts"}
            </button>
          )}
        </article>
      )}
      <aside className="promo">
        <h2>
          {hi ? "काम बढ़ाएँ, अपनी कीमत खुद तय करें" : "Grow your local business"}
        </h2>
        <p>
          {hi ? "फ्री लिस्टिंग। हर अलग ग्राहक पर ₹10, महीने में अधिकतम ₹149।" : terms}
        </p>
        <button className="gold" onClick={() => go(user ? "Provider" : "Join")}>
          {hi ? "पार्टनर बनें" : "Become a partner"} →
        </button>
      </aside>
      <div className="actions">
        {Object.keys(catalog).map((k) => (
          <a key={k} href={"/" + city.toLowerCase() + "/" + k}>
            {catalog[k as keyof typeof catalog]} · {city}
          </a>
        ))}
      </div>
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
        <summary>Profile, hours & reviews</summary>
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
          Sign in to book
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
                Use address
                <select value={saved} onChange={(e) => choose(e.target.value)}>
                  <option value="">New address</option>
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
                  Save address
                </label>
                {data.worker && (
                  <label className="check">
                    <input type="checkbox" name="auto" />
                    Auto-match another approved provider if declined or
                    unanswered for 30 minutes. Same category and time, equal or
                    lower price. Confirm scope with the replacement.
                  </label>
                )}
                <b>Total {rupees(s.pricePaise)} · ₹0 platform fee</b>
              </Form>
            </details>
          </>
        )
      )}
    </article>
  );
}
