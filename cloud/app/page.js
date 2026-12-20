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
import { cities, region, services, times, day, nextStatus } from "./catalog";

export default function Home() {
  const [lookup, setLookup] = useState("");
  const [city, setCity] = useState(cities[0]),
    [query, search] = useState(""),
    [page, go] = useState("Explore");
  const [jobs, setJobs] = useState([]),
    [staff, setStaff] = useState(false),
    [filter, filterBy] = useState("All cities");
  const [status, select] = useState("All"),
    [modal, show] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [date, schedule] = useState(""),
    dialog = useRef(null);
  async function refresh() {
    const r = await fetch("/api/desk", { cache: "no-store" });
    if (!r.ok) throw Error("Unable to load visits. Please refresh.");
    const data = await r.json();
    setJobs(data.jobs);
    setStaff(data.staff);
    return data.staff;
  }
  useEffect(() => {
    const saved = localStorage.getItem("city");
    if (cities.includes(saved)) setCity(saved);
    refresh()
      .then((active) => {
        if (active) go("Dashboard");
      })
      .catch((e) => warn(e.message));
  }, []);
  function open(view) {
    warn("");
    show(view);
    schedule(day(1));
    dialog.current.showModal();
  }
  async function submit(action, details = {}) {
    wait(true);
    warn("");
    try {
      const r = await fetch("/api/desk", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Booking": "1" },
        body: JSON.stringify({ ...details, action }),
      });
      const body = await r.json();
      if (!r.ok) throw Error(body.error);
      dialog.current.close();
      if (action === "logout") {
        setJobs([]);
        setStaff(false);
        setLookup("");
        filterBy("All cities");
      }
      const active = await refresh();
      go(active ? "Dashboard" : action === "logout" ? "Explore" : "My visits");
      select("All");
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  const scoped = jobs.filter(
    (j) =>
      !staff ||
      ((filter === "All cities" || filter === j.city) &&
        [j.id, j.name, j.phone, j.technician, j.date, services[j.service]]
          .join(" ")
          .toLowerCase()
          .includes(lookup.trim().toLowerCase())),
  );
  const results = Object.entries(services).filter(([key, title]) =>
    (key + " " + title).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const available = times.filter(
    (t) => Date.parse(date + "T" + t + ":00+05:30") > Date.now(),
  );
  const dashboard = staff || page !== "Explore";
  const alert = error && <p role="alert">{error}</p>;
  return (
    <>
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
                  className={page === tab ? "selected" : ""}
                  onClick={() => {
                    go(tab);
                    select("All");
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
                  setCity(e.target.value);
                  localStorage.setItem("city", e.target.value);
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
      <main>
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
              <small>{results.length} services</small>
            </div>
            <section className="grid">
              {results.map(([key, title]) => (
                <button key={key} className="card" onClick={() => open(key)}>
                  <img src={"/images/" + key + ".jpg"} alt="" />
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
                    setCity(c);
                    localStorage.setItem("city", c);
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
                <h2>{staff ? "Service dashboard" : "My visits"}</h2>
              </div>
              {staff && (
                <select
                  aria-label="Filter by city"
                  value={filter}
                  onChange={(e) => filterBy(e.target.value)}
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
                  onChange={(e) => setLookup(e.target.value)}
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
              {[
                "All",
                "Requested",
                "Confirmed",
                "In progress",
                "Completed",
                "Cancelled",
              ].map((s) => (
                <button
                  key={s}
                  className={status === s ? "active" : ""}
                  onClick={() => select(s)}
                >
                  {s}
                  <b>
                    {scoped.filter((j) => s === "All" || j.status === s).length}
                  </b>
                </button>
              ))}
            </div>
            {scoped
              .filter((j) => status === "All" || j.status === status)
              .map((j) => (
                <article key={j.id}>
                  <div>
                    <small>
                      #{j.id.slice(0, 8).toUpperCase()} · {j.city}
                    </small>
                    <h3>{services[j.service]}</h3>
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
                    {j.status === "Requested" && (
                      <p>
                        {staff
                          ? "Call to agree on price and time."
                          : "Awaiting a call to confirm price and time."}
                      </p>
                    )}
                    {staff && nextStatus[j.status] && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          submit("advance", {
                            id: j.id,
                            status: j.status,
                            technician: e.target.technician?.value,
                          });
                        }}
                      >
                        {j.status === "Requested" && (
                          <input
                            required
                            name="technician"
                            placeholder="Technician name"
                          />
                        )}
                        <button className="primary" disabled={busy}>
                          <Check size={16} />
                          Mark {nextStatus[j.status].toLowerCase()}
                        </button>
                      </form>
                    )}
                    {["Requested", "Confirmed"].includes(j.status) && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          confirm("Cancel this visit?") &&
                          submit("cancel", { id: j.id, status: j.status })
                        }
                      >
                        Cancel visit
                      </button>
                    )}
                  </div>
                </article>
              ))}
            {!scoped.some((j) => status === "All" || j.status === status) && (
              <section className="empty">
                <CalendarDays />
                <h3>No visits here yet</h3>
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
      <dialog ref={dialog} onClose={() => show("")}>
        <button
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
              submit(modal === "login" ? "login" : "create", {
                ...Object.fromEntries(new FormData(e.target)),
                service: modal,
                city,
              });
            }}
          >
            {modal === "login" ? (
              <>
                <h2>Staff sign in</h2>
                <label>
                  Password
                  <input name="password" required type="password" />
                </label>
              </>
            ) : (
              <>
                <small>
                  {city} · {region(city)}
                </small>
                <h2>{services[modal]}</h2>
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
                    pattern="[6-9][0-9]{9}"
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
                  visit. No payment now.
                </small>
              </>
            )}
            {alert}
            <button className="primary" disabled={busy}>
              {busy
                ? "Please wait…"
                : modal === "login"
                  ? "Sign in"
                  : "Request visit"}
              <ArrowRight size={18} />
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
