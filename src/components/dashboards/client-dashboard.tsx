import { Form, Field, Slot, useMarket, Summary } from "../shared";
import { flow, rupees } from "@/lib/catalog";
export function ClientDashboard() {
  const { data, go, hi } = useMarket();
  return (
    <>
      <h1>{hi ? "मेरी बुकिंग" : "My visits"}</h1>
      <Summary />
      <details>
        <summary>Saved professionals · {data.favorites.length}</summary>
        {data.favorites.map((f) => (
          <button
            key={f.id}
            onClick={() =>
              go("Explore", {
                partner: f.service.providerId,
                city: f.service.city || "",
              })
            }
          >
            {f.service.title} · {f.service.city}
          </button>
        ))}
      </details>
      <Visits />
    </>
  );
}
export function Visits() {
  const { data, view, user, go, hi } = useMarket();
  const client = view === "Customer",
    provider = view === "Provider",
    admin = view === "Admin";
  return (
    <section>
      <h2>{hi ? "बुकिंग और स्थिति" : "Bookings & status"}</h2>
      <div className="actions">
        {[...flow, "CANCELLED"].map((status) => (
          <button key={status} onClick={() => go(view, { status })}>
            {status.replaceAll("_", " ")} ·{" "}
            {data.totals.find((t) => t.status === status)?._count || 0}
          </button>
        ))}
        <button onClick={() => go(view)}>Clear filters</button>
      </div>
      {!data.bookings.length && (
        <div className="empty">
          No matching visits.{" "}
          {client && (
            <button onClick={() => go("Explore")}>Find a service →</button>
          )}
        </div>
      )}
      {data.bookings.slice(0, 24).map((b) => {
        const fields = { id: b.id, revision: String(b.revision) },
          i = flow.indexOf(b.status),
          early = i >= 0 && i < 4,
          issue = b.disputes.find((v) => v.status === "OPEN");
        const other = client ? b.provider : b.client;
        return (
          <article key={b.id} className="booking">
            <div className="row">
              <small>{b.bookingNumber}</small>
              <mark>{b.status.replaceAll("_", " ")}</mark>
            </div>
            <h3>
              {b.service.title} · {rupees(b.agreedPaise)}
            </h3>
            <strong>
              {b.scheduledDate} · {b.scheduledTime} IST
            </strong>
            <p>
              {other.name}{" "}
              {other.phone && (
                <a href={"tel:+91" + other.phone}>{other.phone}</a>
              )}{" "}
              · {b.serviceAddress}
            </p>
            {b.specialInstructions && <p>{b.specialInstructions}</p>}
            {b.cancellationReason && <p>Cancelled · {b.cancellationReason}</p>}
            <div className="actions">
              {((provider && i >= 0 && i < 5) || (client && i === 5)) &&
                !issue &&
                !b.quotedPaise && (
                  <Form
                    action="next"
                    fields={fields}
                    confirm={
                      client
                        ? "Confirm the work is finished? This finalises the invoice."
                        : undefined
                    }
                    label={
                      hi
                        ? [
                            "स्वीकार करें",
                            "रास्ते में",
                            "पहुँच गया",
                            "काम शुरू करें",
                            "पुष्टि माँगें",
                            "काम पूरा हुआ",
                          ][i]
                        : [
                            "Accept request",
                            "On my way",
                            "Mark arrived",
                            "Start work",
                            "Request completion",
                            "Confirm completion",
                          ][i]
                    }
                  />
                )}
              {early && !issue && (client || admin) && (
                <details>
                  <summary>{hi ? "समय बदलें" : "Reschedule"}</summary>
                  <Form
                    action="reschedule"
                    fields={fields}
                    label={hi ? "नया समय चुनें" : "Confirm new slot"}
                  >
                    <Slot />
                  </Form>
                </details>
              )}
              {(early || (admin && issue && i >= 0 && i < 6)) && (
                <details>
                  <summary>{provider && i === 0 ? "Reject" : "Cancel"}</summary>
                  <Form
                    action="cancel"
                    fields={fields}
                    label="Confirm cancellation"
                    style="danger"
                  >
                    <Field label="Reason" name="reason" />
                  </Form>
                </details>
              )}
              {provider && early && !b.quotedPaise && (
                <details>
                  <summary>Propose new quote</summary>
                  <Form action="quote" fields={fields} label="Send quote">
                    <Field label="Total ₹" name="price" type="number" min="1" />
                    <Field label="Reason" name="reason" />
                  </Form>
                </details>
              )}
              {client && (early || b.status === "CANCELLED") && (
                <details>
                  <summary>Change provider</summary>
                  {data.services
                    .filter(
                      (s) =>
                        s.categoryId === b.service.categoryId &&
                        s.city === b.service.city &&
                        s.providerId !== b.providerId &&
                        s.providerId !== user.id,
                    )
                    .map((s) => (
                      <Form
                        key={s.id}
                        action="reassign"
                        fields={{
                          ...fields,
                          service: s.id,
                          paise: String(s.pricePaise),
                        }}
                        label={
                          "Request " +
                          s.provider.name +
                          " · " +
                          rupees(s.pricePaise)
                        }
                      >
                        <Slot s={s} />
                      </Form>
                    ))}
                  <p>
                    Available alternatives for the selected city appear here.
                  </p>
                </details>
              )}
              {client && (i === 6 || b.status === "CANCELLED") && (
                <button
                  onClick={() =>
                    go("Explore", {
                      city: b.service.city!,
                      partner: b.providerId,
                    })
                  }
                >
                  Book again
                </button>
              )}
            </div>
            {b.quotedPaise && early ? (
              <div className="panel">
                New price {rupees(b.quotedPaise)} · {b.negotiations[0]?.message}{" "}
                {client && (
                  <>
                    <Form
                      action="approvePrice"
                      fields={fields}
                      label="Accept price"
                    />
                    <Form
                      action="declinePrice"
                      fields={fields}
                      label="Decline"
                    />
                  </>
                )}
              </div>
            ) : null}
            {b.invoice && (
              <details>
                <summary>Invoice · {b.paymentStatus}</summary>
                <section className="invoice">
                  <h2>BookMyService · Service statement</h2>
                  <p>
                    {b.invoice.invoiceNumber} · {b.scheduledDate}
                  </p>
                  <p>
                    {b.provider.name} → {b.client.name}
                  </p>
                  <h3>
                    {b.service.title} · {rupees(b.agreedPaise)}
                  </h3>
                  Platform charge to customer ₹0 · {b.paymentStatus}
                </section>
                <button onClick={() => window.print()}>Print / Save PDF</button>
                {provider && b.paymentStatus !== "PAID" && (
                  <Form
                    action="received"
                    fields={fields}
                    label="Confirm payment received"
                    confirm="Have you received the full amount?"
                  >
                    <label>
                      Method
                      <select name="method">
                        <option>CASH</option>
                        <option>UPI</option>
                      </select>
                    </label>
                  </Form>
                )}
              </details>
            )}
            {client && i === 6 && !b.review && (
              <Form action="review" fields={fields} label="Post review">
                <label>
                  Rating
                  <select name="rating">
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <Field
                  label="Public feedback"
                  name="comment"
                  required={false}
                />
              </Form>
            )}
            <details>
              <summary>Activity · {b.timeline.length}</summary>
              {b.timeline.map((t) => (
                <p key={t.id}>
                  {new Date(t.createdAt).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  · {t.description || t.status}
                </p>
              ))}
            </details>
            {b.disputes.map((v) => (
              <details key={v.id}>
                <summary>Support · {v.status}</summary>
                <p>{v.description}</p>
                {v.messages.map((m) => (
                  <p key={m.id}>
                    {m.senderId === user.id ? "You" : "Reply"} · {m.message}
                  </p>
                ))}
                {v.resolution || (
                  <>
                    <Form action="message" fields={fields} label="Reply">
                      <Field label="Message" name="message" />
                    </Form>
                    {admin && (
                      <Form action="resolve" fields={fields} label="Resolve">
                        <Field name="reason" label="Resolution" />
                      </Form>
                    )}
                  </>
                )}
              </details>
            ))}
            {!admin && !issue && (
              <details>
                <summary>{hi ? "शिकायत दर्ज करें" : "Report an issue"}</summary>
                <Form action="dispute" fields={fields} label="Open ticket">
                  <Field
                    name="reason"
                    label="Describe the problem"
                    minLength={5}
                  />
                </Form>
              </details>
            )}
          </article>
        );
      })}
    </section>
  );
}
