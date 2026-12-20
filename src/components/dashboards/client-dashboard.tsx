import { Maintenance } from "../workshop";
import { Form, Field, Slot, useMarket, Summary } from "../shared";
import { flow, rupees } from "@/lib/catalog";
export function ClientDashboard() {
  const { data, go, hi } = useMarket();
  return (
    <>
      <div className="dash">
        <small>{hi ? "ग्राहक" : "Customer"}</small>
        <h1>{hi ? "मेरी बुकिंग" : "My bookings"}</h1>
        <p>
          {hi
            ? "सेवा चुनें, दाम देखें और समय तय करें। यहाँ हर बुकिंग की ताज़ा स्थिति मिलेगी।"
            : "Choose a service, compare rates and pick a time. Track each request here."}
        </p>
        <button className="gold" onClick={() => go("Explore")}>
          {hi ? "नई बुकिंग करें" : "Book a service"} →
        </button>
      </div>
      <Maintenance />
      {!data.totals.length && !data.favorites.length ? (
        <div className="quick">
          {["plumber", "electrician", "air-conditioner"].map((slug, i) => (
            <button key={slug} onClick={() => go("Explore", { slug })}>
              <img src={"/images/" + slug + ".webp"} alt="" />
              {hi
                ? ["प्लंबर", "बिजली का काम", "एसी"][i]
                : ["Plumber", "Electrician", "AC"][i]}{" "}
              →
            </button>
          ))}
        </div>
      ) : (
        <>
          <Summary />
          <details>
            <summary>
              {hi ? "पसंदीदा कारीगर" : "Saved professionals"} ·{" "}
              {data.favorites.length}
            </summary>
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
      )}
    </>
  );
}
const statusHi: Record<string, string> = {
  PENDING: "अनुरोध भेजा",
  ACCEPTED: "मंज़ूर",
  ON_THE_WAY: "रास्ते में",
  ARRIVED: "पहुँच गए",
  IN_PROGRESS: "काम जारी",
  COMPLETION_PENDING: "पुष्टि बाकी",
  COMPLETED: "पूरा हुआ",
  CANCELLED: "रद्द",
};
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
            {(hi && statusHi[status]) || status.replaceAll("_", " ")} ·{" "}
            {data.totals.find((t) => t.status === status)?._count || 0}
          </button>
        ))}
        <button onClick={() => go(view)}>
          {hi ? "सभी दिखाएँ" : "Clear filters"}
        </button>
      </div>
      {!data.bookings.length && (
        <div className="empty">
          {hi ? "ऐसी कोई बुकिंग नहीं है।" : "No matching visits."}{" "}
          {client && (
            <button onClick={() => go("Explore")}>
              {hi ? "सेवा खोजें" : "Find a service"} →
            </button>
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
              <mark>
                {(hi && statusHi[b.status]) || b.status.replaceAll("_", " ")}
              </mark>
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
            {client && b.status === "COMPLETED" && (
              <button
                className="outline"
                onClick={() =>
                  go("Explore", {
                    partner: b.providerId,
                    city: b.service.city || user.city || "",
                  })
                }
              >
                {hi ? "फिर से बुक करें" : "Book again"} →
              </button>
            )}
            {(client || provider) && i >= 1 && i <= 3 && (
              <p>
                <a
                  download={"visit-" + b.bookingNumber + ".ics"}
                  href={calendar(
                    b.scheduledDate,
                    b.scheduledTime,
                    b.bookingNumber,
                  )}
                >
                  {hi ? "कैलेंडर में जोड़ें" : "Add to calendar"}
                </a>
              </p>
            )}
            {b.agreementId && <mark>AMC · ₹0</mark>}
            {provider && data.business && b.status === "ACCEPTED" && (
              <Form
                action="assign"
                label={hi ? "काम सौंपें" : "Assign"}
                fields={{ job: b.id }}
              >
                <select
                  aria-label="Technician"
                  name="id"
                  required
                  defaultValue={b.technicianId || ""}
                >
                  <option value="">—</option>
                  {data.team
                    .filter((c) => c.active)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </Form>
            )}
            {provider && b.status === "COMPLETED" && !b.agreementId && (
              <details>
                <summary>
                  {hi ? "सालाना देखभाल का प्रस्ताव" : "Offer annual care"}
                </summary>
                <Form
                  action="offerAMC"
                  fields={{ id: b.id }}
                  label={hi ? "प्रस्ताव भेजें" : "Send offer"}
                >
                  <Field
                    type="number"
                    min="1"
                    name="price"
                    label={hi ? "सालाना दाम ₹" : "Annual price ₹"}
                  />
                  <Field
                    type="number"
                    name="visits"
                    min="1"
                    max="12"
                    label={hi ? "विज़िट की संख्या" : "Visits"}
                  />
                  <Field
                    name="terms"
                    minLength={10}
                    label={
                      hi
                        ? "क्या शामिल है, खर्च और वापसी के नियम"
                        : "Scope, exclusions and refunds"
                    }
                  />
                  <label className="check">
                    <input name="agree" type="checkbox" required />
                    {hi
                      ? "भुगतान मिलने पर 15% प्लेटफ़ॉर्म हिस्सा दूँगा।"
                      : "I agree to a 15% platform share after collection."}
                  </label>
                </Form>
              </details>
            )}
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
                        ? hi
                          ? "काम पूरा हो गया? पुष्टि के बाद बिल तय हो जाएगा।"
                          : "Confirm the work is finished? This finalises the invoice."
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
                  <summary>
                    {provider && i === 0
                      ? hi
                        ? "मना करें"
                        : "Reject"
                      : hi
                        ? "रद्द करें"
                        : "Cancel"}
                  </summary>
                  <Form
                    action="cancel"
                    fields={fields}
                    label={hi ? "बुकिंग रद्द करें" : "Confirm cancellation"}
                    style="danger"
                  >
                    <Field label={hi ? "कारण" : "Reason"} name="reason" />
                  </Form>
                </details>
              )}
              {provider && !b.agreementId && early && !b.quotedPaise && (
                <details>
                  <summary>{hi ? "नया दाम बताएँ" : "Propose new quote"}</summary>
                  <Form
                    action="quote"
                    fields={fields}
                    label={hi ? "दाम भेजें" : "Send quote"}
                  >
                    <Field
                      label={hi ? "कुल ₹" : "Total ₹"}
                      name="price"
                      type="number"
                      min="1"
                    />
                    <Field label={hi ? "कारण" : "Reason"} name="reason" />
                  </Form>
                </details>
              )}
              {client &&
                !b.agreementId &&
                (early || b.status === "CANCELLED") && (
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
                      label={hi ? "दाम मंज़ूर करें" : "Accept price"}
                    />
                    <Form
                      action="declinePrice"
                      fields={fields}
                      label={hi ? "मना करें" : "Decline"}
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
                    label={hi ? "भुगतान मिल गया" : "Confirm payment received"}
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
              <Form
                action="review"
                fields={fields}
                label={hi ? "रिव्यू भेजें" : "Post review"}
              >
                <label>
                  Rating
                  <select name="rating">
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <Field
                  label={hi ? "अपना अनुभव लिखें" : "Public feedback"}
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
                    <Form
                      action="message"
                      fields={fields}
                      label={hi ? "जवाब दें" : "Reply"}
                    >
                      <Field label={hi ? "संदेश" : "Message"} name="message" />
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
                <Form
                  action="dispute"
                  fields={fields}
                  label={hi ? "शिकायत भेजें" : "Open ticket"}
                >
                  <Field
                    name="reason"
                    label={hi ? "परेशानी बताएँ" : "Describe the problem"}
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

function calendar(date: string, time: string, id: string) {
  const start = Date.parse(date + "T" + time + ":00+05:30");
  const utc = (n: number) =>
    new Date(n).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  return (
    "data:text/calendar;charset=utf-8," +
    encodeURIComponent(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//BookMyService//Visits//EN",
        "BEGIN:VEVENT",
        "UID:" + id + "@bookmyservice",
        "DTSTAMP:" + utc(Date.now()),
        "DTSTART:" + utc(start),
        "DTEND:" + utc(start + 7200000),
        "SUMMARY:BookMyService " + id,
        "BEGIN:VALARM",
        "TRIGGER:-PT30M",
        "ACTION:DISPLAY",
        "DESCRIPTION:Service visit",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
    )
  );
}
