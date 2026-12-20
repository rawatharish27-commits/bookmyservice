import { useState } from "react";
import { Form, Field, Summary, useMarket } from "../shared";
import { cities, rupees } from "@/lib/catalog";
import { Visits } from "./client-dashboard";
import { Billing } from "./provider-dashboard";
function Task({
  action,
  id,
  label,
  reason = false,
}: {
  action: string;
  id: string | number;
  label: string;
  reason?: boolean;
}) {
  return (
    <Form
      action={action}
      label={label}
      fields={{ id: String(id) }}
      confirm={"Confirm " + label + "?"}
      style="outline"
    >
      {reason ? <Field name="reason" label="Reason" minLength={3} /> : null}
    </Form>
  );
}
export function AdminDashboard() {
  const { user, data, go } = useMarket(),
    a = data.consoleData;
  const [tab, set] = useState("Approvals");
  if (!a) return <p>Loading…</p>;
  const owner = user.role === "SUPER_ADMIN";
  function csv() {
    const rows = [
      ["Booking", "City", "Status", "Price INR", "Date"],
      ...data.bookings
        .slice(0, 24)
        .map((b) => [
          b.bookingNumber,
          b.service.city,
          b.status,
          b.agreedPaise / 100,
          b.scheduledDate,
        ]),
    ];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }),
    );
    link.download = "bookings.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return (
    <>
      <h1>Operations</h1>
      <p>{a.counts.reduce((n, c) => n + c._count, 0)} registered accounts</p>
      <Summary />
      <div className="actions">
        {[
          "Approvals",
          "Users",
          "Bookings",
          "Revenue",
          "Support",
          "Coverage",
          "Policies",
          "Audit",
        ].map((t) => (
          <button
            className={tab === t ? "primary" : "outline"}
            key={t}
            onClick={() => {
              set(t);
              go("Admin");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Approvals" && (
        <div className="split">
          <article>
            <h2>Provider checks</h2>
            {a.applications.map((k) => (
              <div key={k.providerId} className="line">
                <b>
                  {k.provider.name} · {k.provider.city}
                </b>
                <p>
                  {k.provider.phone} · {k.provider.experience} years ·{" "}
                  {k.verificationStatus}
                </p>
                <p>{k.provider.bio}</p>
                <a
                  href={"/api/proof?id=" + k.providerId}
                  target="_blank"
                  rel="noreferrer"
                >
                  Work sample ↗
                </a>{" "}
                <Task
                  action="verify"
                  id={k.providerId}
                  label="Approve provider"
                />
                <details>
                  <summary>Request changes</summary>
                  <Task
                    action="reject"
                    id={k.providerId}
                    label="Return"
                    reason
                  />
                </details>
              </div>
            ))}
          </article>
          <article>
            <h2>Service listings</h2>
            {a.listings.map((s) => (
              <div key={s.id} className="line">
                <b>
                  {s.title} · {rupees(s.pricePaise)}
                </b>
                <p>
                  {s.provider.name} · {s.city} · {s.approvalStatus}
                </p>
                {s.description}
                <p />
                <Task action="publish" id={s.id} label="Publish" />
                <details>
                  <summary>Hide listing</summary>
                  <Task action="hide" id={s.id} label="Hide" reason />
                </details>
              </div>
            ))}
          </article>
        </div>
      )}
      {tab === "Bookings" && (
        <>
          <button onClick={csv}>Download page CSV</button>
          <Visits />
        </>
      )}
      {tab === "Revenue" && <Billing />}
      {tab === "Users" && (
        <article>
          <h2>Accounts</h2>
          {a.users.map((p) => (
            <div key={p.id} className="line">
              <b>
                {p.name} · {p.role.name} · {p.status}
              </b>
              <p>
                {p.phone} · {p.city} · {p.id}
              </p>
              {p.id !== user.id && p.role.name !== "SUPER_ADMIN" && (
                <>
                  <Task
                    id={p.id}
                    action={p.status === "ACTIVE" ? "block" : "restore"}
                    label={p.status === "ACTIVE" ? "Block" : "Restore"}
                  />
                  {owner && ["CLIENT", "ADMIN"].includes(p.role.name) && (
                    <Task
                      id={p.id}
                      action={p.role.name === "ADMIN" ? "demote" : "promote"}
                      label={
                        p.role.name === "ADMIN" ? "Remove admin" : "Make admin"
                      }
                    />
                  )}
                </>
              )}
            </div>
          ))}
        </article>
      )}
      {tab === "Support" && (
        <article>
          <h2>Tickets</h2>
          {a.issues.map((i) => (
            <div className="line" key={i.id}>
              {i.description} · {i.status}{" "}
              <button
                onClick={() => {
                  set("Bookings");
                  go("Admin", { q: i.booking.bookingNumber });
                }}
              >
                Open {i.booking.bookingNumber}
              </button>
            </div>
          ))}
          <h2>Reviews</h2>
          {a.reviews.map((r) => (
            <div key={r.id} className="line">
              {r.rating}/5 · {r.comment}{" "}
              <Task
                id={r.id}
                action="moderate"
                label={r.isFlagged ? "Show" : "Hide"}
              />
            </div>
          ))}
        </article>
      )}
      {tab === "Coverage" && (
        <article>
          <h2>Toggle coverage</h2>
          {data.locations.map((l) => (
            <Task
              key={l.id}
              id={l.id}
              action="area"
              label={l.city + (l.isActive ? " · Open" : " · Paused")}
            />
          ))}
          <h2>Toggle categories</h2>
          {data.categories.map((c) => (
            <Task
              key={c.id}
              id={c.id}
              action="category"
              label={c.name + (c.isActive ? " · Open" : " · Paused")}
            />
          ))}
          <h2>Waitlist</h2>
          {a.demand.map((r) => (
            <p key={r.city + r.categoryId}>
              {r.city} ·{" "}
              {data.categories.find((c) => c.id === r.categoryId)?.name} ·{" "}
              {r._count}
            </p>
          ))}
          <Form
            action="announce"
            label="Send in-app alert"
            confirm="Send to selected audience?"
          >
            <label>
              Audience
              <select name="city">
                {["All cities", ...cities].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <Field name="message" label="Announcement" />
          </Form>
        </article>
      )}
      {tab === "Policies" && (
        <article>
          {data.pages.map((p) => (
            <details key={p.id}>
              <summary>
                {p.title} · {p.version}
              </summary>
              {owner && p.pageType !== "PROVIDER" ? (
                <Form
                  action="policy"
                  fields={{ id: String(p.id) }}
                  label="Publish new version"
                  confirm="Require users to accept again?"
                >
                  <label>
                    Policy
                    <textarea name="content" defaultValue={p.content} />
                  </label>
                </Form>
              ) : (
                p.content
              )}
            </details>
          ))}
        </article>
      )}
      {tab === "Audit" && (
        <article>
          {a.logs.map((r, i) => (
            <p key={i}>
              {new Date(r.createdAt).toLocaleString()} · {r.admin.name} ·{" "}
              {r.action} · {r.targetId}
            </p>
          ))}
        </article>
      )}
    </>
  );
}
