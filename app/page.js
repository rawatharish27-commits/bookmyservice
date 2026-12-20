"use client";
import { useState, useEffect, useRef } from "react";
import {
  House,
  MapPin,
  ArrowUpRight,
  ArrowRight,
  Search,
  X,
  CalendarDays,
  ChevronDown,
  LockKeyhole,
  RefreshCw,
  Check,
  Clock3,
  Wrench,
} from "lucide-react";
import {
  cities,
  region,
  services,
  times,
  day,
  nextStatus,
  statuses,
  pageSize,
  validSlot,
  visitStarted,
} from "./catalog";

export default function Home() {
  const [lookup, setLookup] = useState("");
  const [city, setCity] = useState(cities[0]),
    [query, search] = useState(""),
    [page, go] = useState("Explore");
  const [result, setResult] = useState({
    jobs: [],
    staff: false,
    counts: {},
    total: 0,
    page: 0,
    roster: [],
  });
  const { jobs, staff, tech, counts, total, roster } = result;
  const [filter, filterBy] = useState("All cities");
  const [index, jump] = useState(0);
  const [notice, notify] = useState("");
  const [loading, setLoading] = useState(true);
  const request = useRef(0);
  const editing = useRef(null);
  const [status, select] = useState("All"),
    [modal, show] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [date, schedule] = useState(""),
    dialog = useRef(null);
  async function refresh(options = {}) {
    const seq = ++request.current;
    setLoading(true);
    try {
      const r = await fetch("/api/desk", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Booking": "1" },
        body: JSON.stringify({
          action: "list",
          lookup,
          status,
          city: filter,
          page: index,
          ...options,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const data = await r.json();
      if (seq !== request.current) return;
      if (!r.ok) throw Error(data.error);
      setResult(data);
      if (data.staff) go("Dashboard");
      else if (page === "Dashboard") go("My visits");
      if (data.page !== index && !("page" in options)) jump(data.page);
      warn("");
    } catch {
      if (seq === request.current) {
        setResult((prev) => ({ ...prev, jobs: [], total: 0, counts: {} }));
        warn("Could not load visits. Check your connection and refresh.");
      }
    } finally {
      if (seq === request.current) setLoading(false);
    }
  }
  function chooseCity(value) {
    setCity(value);
    try {
      localStorage.setItem("city", value);
    } catch {
      /* Storage may be disabled. City still works in memory. */
    }
  }
  useEffect(() => {
    try {
      const saved = localStorage.getItem("city");
      if (cities.includes(saved)) setCity(saved);
    } catch {
      /* Storage may be disabled. City still works in memory. */
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => refresh(), lookup ? 250 : 0);
    const checkSession = setInterval(() => {
      if (staff && !document.hidden && !dialog.current?.open) refresh();
    }, 60000);
    function focus() {
      if (!document.hidden && !dialog.current?.open) refresh();
    }
    document.addEventListener("visibilitychange", focus);
    return () => {
      clearTimeout(timer);
      clearInterval(checkSession);
      request.current++;
      document.removeEventListener("visibilitychange", focus);
    };
  }, [lookup, status, filter, index, page]);
  function open(view, job = null) {
    warn("");
    notify("");
    editing.current = job;
    show(view);
    schedule(day(1));
  }
  useEffect(() => {
    if (modal) {
      dialog.current.showModal();
      dialog.current.querySelector("input")?.focus();
    }
  }, [modal]);
  async function submit(action, details = {}) {
    if (busy) return;
    wait(true);
    warn("");
    notify("");
    try {
      const r = await fetch("/api/desk", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Booking": "1" },
        body: JSON.stringify({ ...details, action }),
        signal: AbortSignal.timeout(15000),
      });
      const body = await r.json();
      if (!r.ok) {
        if (r.status === 409 && !modal) await refresh();
        warn(body.error);
        return;
      }
      dialog.current.close();
      const reset = ["login", "logout", "create"].includes(action);
      if (reset) {
        setResult({
          jobs: [],
          counts: {},
          total: 0,
          page: 0,
          staff: action === "login",
          roster: [],
        });
        setLookup("");
        filterBy("All cities");
        select("All");
        jump(0);
        go(
          action === "login"
            ? "Dashboard"
            : action === "logout"
              ? "Explore"
              : "My visits",
        );
      }
      notify(
        {
          create: "Request saved. We will call to confirm.",
          cancel: "Visit cancelled.",
          advance: "Visit updated.",
          reschedule: "New time requested. Please wait for confirmation.",
          rate: "Thank you for your rating.",
        }[action] || "",
      );
      await refresh(
        reset ? { lookup: "", city: "All cities", status: "All", page: 0 } : {},
      );
    } catch {
      warn(
        "Connection interrupted. Refresh My visits to check before retrying.",
      );
    } finally {
      wait(false);
    }
  }
  const results = Object.entries(services).filter(([key, title]) =>
    (key + " " + title).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const available = times.filter((t) => validSlot(date, t));
  const dashboard = staff || page !== "Explore";
  const alert = error && <p role="alert">{error}</p>;
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header>
        <nav>
          <button className="brand" onClick={() => go("Explore")}>
            <i>
              <House size={22} />
            </i>
            BookMyService
          </button>
          {!staff && (
            <div className="tabs">
              {["Explore", "My visits"].map((tab) => (
                <button
                  key={tab}
                  aria-pressed={page === tab}
                  className={page === tab ? "selected" : ""}
                  onClick={() => {
                    go(tab);
                    select("All");
                    jump(0);
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>
          )}
          {staff ? (
            <button onClick={() => submit("logout")}>Sign out</button>
          ) : (
            <label className="city">
              <MapPin size={17} />
              {city}
              <ChevronDown size={16} />
              <select
                aria-label="City"
                value={city}
                onChange={(e) => {
                  chooseCity(e.target.value);
                }}
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}, {region(c)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <p className="notice" role="status">
          {notice}
        </p>
        {!modal && alert}
        {!dashboard ? (
          <>
            <section className="hero">
              <div className="kicker">
                <span /> {city} · {region(city)}
              </div>
              <h1>
                Home services,
                <br />
                <em>on your schedule.</em>
              </h1>
              <p>Choose a service and request a time in {city}.</p>
              <label className="search">
                <Search size={21} />
                <input
                  placeholder="Search home services"
                  aria-label="Search services"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {query ? (
                  <button aria-label="Clear" onClick={() => search("")}>
                    <X />
                  </button>
                ) : (
                  <a href="#services" aria-label="Browse services">
                    <ArrowRight />
                  </a>
                )}
              </label>
            </section>
            <div className="row" id="services">
              <h2>{query ? "Search results" : "Explore services"}</h2>
              <small aria-live="polite">{results.length} services</small>
            </div>
            <section className="grid">
              {results.map(([key, title]) => (
                <button key={key} className="card" onClick={() => open(key)}>
                  <img
                    loading="lazy"
                    decoding="async"
                    src={"/images/" + key + ".webp"}
                    alt=""
                  />
                  <strong>
                    {title}
                    <ArrowUpRight size={19} />
                  </strong>
                </button>
              ))}
            </section>
            {!results.length && (
              <button className="primary" onClick={() => search("")}>
                Show all services
              </button>
            )}
            <section className="how">
              <h2>How it works</h2>
              <p>
                Request a time online. Our team calls to confirm availability
                and pricing. Pay the technician directly after the visit.
              </p>
            </section>
            <div className="locations">
              {cities.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    chooseCity(c);
                    window.scrollTo(0, 0);
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="row">
              <div>
                <small>
                  {staff ? "OPERATIONS  /  INDIA" : "CUSTOMER DASHBOARD"}
                </small>
                <h1 className="heading">
                  {tech
                    ? tech + " · Assigned visits"
                    : staff
                      ? "Service dashboard"
                      : "My visits"}
                </h1>
              </div>
              {staff && (
                <select
                  aria-label="Filter by city"
                  value={filter}
                  onChange={(e) => {
                    filterBy(e.target.value);
                    jump(0);
                  }}
                >
                  {["All cities", ...cities].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              )}
              <button
                aria-label="Refresh"
                onClick={() => {
                  warn("");
                  refresh().catch((e) => warn(e.message));
                }}
              >
                <RefreshCw size={18} />
              </button>
            </div>
            {staff && (
              <label className="search">
                <Search size={18} />
                <input
                  aria-label="Find a visit"
                  placeholder="Find a visit, customer or technician"
                  value={lookup}
                  onChange={(e) => {
                    setLookup(e.target.value);
                    jump(0);
                  }}
                />
              </label>
            )}
            {!staff && (
              <p>
                Visits are linked to this browser. Keep your cookies to retain
                access.
              </p>
            )}
            <div className="metrics">
              {statuses.map((s) => (
                <button
                  key={s}
                  className={status === s ? "active" : ""}
                  aria-pressed={status === s}
                  onClick={() => {
                    select(s);
                    jump(0);
                  }}
                >
                  {s}
                  <b>{counts[s] || 0}</b>
                </button>
              ))}
            </div>
            {loading && <p role="status">Loading visits…</p>}
            {jobs.map((j) => (
              <article key={j.id}>
                <div>
                  <small>
                    #{j.id.slice(0, 8).toUpperCase()} · {j.city}
                  </small>
                  <h2 className="visit-title">{services[j.service]}</h2>
                  <p>
                    <CalendarDays />
                    {j.date} <Clock3 />
                    {j.time} IST
                  </p>
                  <p>
                    {j.address}, {j.city}
                  </p>
                  <p>
                    {j.name} · {j.phone}
                  </p>
                  {j.technician && (
                    <p>
                      <Wrench />
                      {j.technician}
                    </p>
                  )}
                </div>
                <div>
                  <mark>{j.status}</mark>
                  {j.price != null && (
                    <strong>
                      Agreed price · ₹{j.price.toLocaleString("en-IN")}
                    </strong>
                  )}
                  {j.rating && <span>Rating · {j.rating}/5</span>}
                  {!staff && j.status === "Completed" && !j.rating && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        submit("rate", {
                          id: j.id,
                          revision: j.revision,
                          status: j.status,
                          rating: Number(e.target.rating.value),
                        });
                      }}
                    >
                      <label>
                        Rate this visit
                        <select name="rating" required>
                          <option value="">Choose rating</option>
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n}/5
                            </option>
                          ))}
                        </select>
                      </label>
                      <button className="primary" disabled={busy}>
                        Submit rating
                      </button>
                    </form>
                  )}
                  {j.status === "Requested" && (
                    <p>
                      {staff
                        ? "Call to agree on price and time."
                        : "Awaiting a call to confirm price and time."}
                    </p>
                  )}
                  {staff && j.status === "Confirmed" && !visitStarted(j) && (
                    <small>Refresh at the scheduled time to start work.</small>
                  )}
                  {staff &&
                    nextStatus[j.status] &&
                    (j.status !== "Confirmed" || visitStarted(j)) && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          submit("advance", {
                            id: j.id,
                            status: j.status,
                            technician: e.target.technician?.value,
                            price: e.target.price?.value,
                            revision: j.revision,
                          });
                        }}
                      >
                        {j.status === "Requested" && (
                          <>
                            <label>
                              Technician
                              {roster.length ? (
                                <select required name="technician">
                                  <option value="">Select technician</option>
                                  {roster.map((n) => (
                                    <option key={n}>{n}</option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  required
                                  name="technician"
                                  maxLength={80}
                                />
                              )}
                            </label>
                            <label>
                              Agreed price (₹)
                              <input
                                name="price"
                                required
                                type="number"
                                min="0"
                                max="1000000"
                                step="1"
                              />
                            </label>
                          </>
                        )}
                        <button className="primary" disabled={busy}>
                          <Check size={16} />
                          Mark {nextStatus[j.status].toLowerCase()}
                        </button>
                      </form>
                    )}
                  {!tech && ["Requested", "Confirmed"].includes(j.status) && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => open("reschedule", j)}
                      >
                        Reschedule
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          confirm("Cancel this visit?") &&
                          submit("cancel", {
                            id: j.id,
                            status: j.status,
                            revision: j.revision,
                          })
                        }
                      >
                        Cancel visit
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
            {total > pageSize && (
              <div className="row">
                <button disabled={!index} onClick={() => jump(index - 1)}>
                  Previous
                </button>
                <span>
                  {index + 1} / {Math.ceil(total / pageSize)}
                </span>
                <button
                  disabled={(index + 1) * pageSize >= total}
                  onClick={() => jump(index + 1)}
                >
                  Next
                </button>
              </div>
            )}
            {!loading && !error && !jobs.length && (
              <section className="empty">
                <CalendarDays />
                <h2 className="visit-title">No visits here yet</h2>
                {!staff && (
                  <button className="primary" onClick={() => go("Explore")}>
                    Explore services
                  </button>
                )}
              </section>
            )}
          </>
        )}
      </main>
      <footer>
        © BookMyService India{" "}
        {!staff && (
          <button onClick={() => open("login")}>
            <LockKeyhole size={14} />
            Staff sign in
          </button>
        )}
      </footer>
      <dialog
        aria-labelledby="dialog-title"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          show("");
          warn("");
        }}
      >
        <button
          disabled={busy}
          className="close"
          aria-label="Close"
          onClick={() => dialog.current.close()}
        >
          <X />
        </button>
        {modal && (
          <form
            key={modal}
            onSubmit={(e) => {
              e.preventDefault();
              const job = editing.current;
              submit(
                modal === "login" ? "login" : job ? "reschedule" : "create",
                {
                  ...(job
                    ? { id: job.id, status: job.status, revision: job.revision }
                    : {}),
                  ...Object.fromEntries(new FormData(e.target)),
                  service: modal,
                  city,
                },
              );
            }}
          >
            {modal === "login" ? (
              <>
                <h2 id="dialog-title">Staff sign in</h2>
                <label>
                  Account
                  <input
                    name="account"
                    autoComplete="username"
                    defaultValue="dispatch"
                    required
                  />
                </label>
                <label>
                  Password
                  <input
                    name="password"
                    autoComplete="current-password"
                    required
                    type="password"
                  />
                </label>
              </>
            ) : (
              <>
                {modal === "reschedule" ? (
                  <>
                    <h2 id="dialog-title">Reschedule visit</h2>
                    <p>
                      {editing.current?.date} · {editing.current?.time} IST. A
                      new time needs a fresh confirmation and price.
                    </p>
                  </>
                ) : (
                  <>
                    <small>
                      {city} · {region(city)}
                    </small>
                    <h2 id="dialog-title">{services[modal]}</h2>
                    <label>
                      Full name
                      <input
                        required
                        name="name"
                        autoComplete="name"
                        maxLength={80}
                      />
                    </label>
                    <label>
                      Mobile number (+91)
                      <input
                        name="phone"
                        type="tel"
                        required
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={16}
                        placeholder="10 digits"
                      />
                    </label>
                    <label>
                      Street address in {city}
                      <input
                        required
                        minLength={8}
                        maxLength={300}
                        name="address"
                        placeholder="House number, street, locality"
                      />
                    </label>
                  </>
                )}
                <label>
                  Preferred date
                  <input
                    name="date"
                    type="date"
                    required
                    min={day()}
                    max={day(30)}
                    value={date}
                    onChange={(e) => schedule(e.target.value)}
                  />
                </label>
                <label>
                  Visit time (IST)
                  <select name="time" required>
                    {available.length ? (
                      available.map((t) => <option key={t}>{t}</option>)
                    ) : (
                      <option value="">Choose a later day</option>
                    )}
                  </select>
                </label>
                <small>
                  We’ll call to confirm availability and price before your
                  visit. No payment now. Your contact details are shared with
                  dispatch and the assigned technician. Use a private browser
                  profile to keep your visits private.
                </small>
              </>
            )}
            {alert}
            <button className="primary" disabled={busy}>
              {busy
                ? "Please wait…"
                : modal === "login"
                  ? "Sign in"
                  : modal === "reschedule"
                    ? "Request new time"
                    : "Request visit"}
              <ArrowRight size={18} />
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
