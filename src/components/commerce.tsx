import { useState } from "react";
import { useMarket, Field, Form, City } from "./shared";
import { plans, rupees, day, hindiTerms, terms } from "@/lib/catalog";
export function Overview() {
  const { data, hi } = useMarket(),
    r = data.report;
  if (!r) return null;
  const t = (a: string, b: string) => (hi ? a : b);
  const highest = Math.max(1, ...r.trend.map((x) => x.value));
  return (
    <>
      <section className="ledger">
        <div>
          <small>
            {t("इस महीने की प्राप्ति", "Collected this month")} · {data.period}
          </small>
          <h1>{rupees(r.monthly)}</h1>
          <span>
            {t("आज", "Today")} · {rupees(r.today)}
          </span>
        </div>
        <div className="bars">
          {r.trend.map((x) => (
            <div key={x.date}>
              <small>{rupees(x.value)}</small>
              <i style={{ height: 4 + (75 * x.value) / highest }} />
              <small>{x.date.slice(5)}</small>
            </div>
          ))}
        </div>
      </section>
      <div className="metrics">
        {[
          [
            t("वसूली बाकी", "Outstanding"),
            rupees(
              r.outstanding +
                data.contracts.reduce(
                  (n, a) => n + Math.round(a.price * 0.15),
                  0,
                ),
            ),
          ],
          [t("खर्च व वापसी", "Expenses & refunds"), rupees(r.costs)],
          [t("शुद्ध प्राप्ति", "Net cash flow"), rupees(r.net)],
          [t("जाँच बाकी", "Pending applications"), r.applications],
        ].map(([k, v]) => (
          <div className="stat" key={k}>
            {k}
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="split">
        <article>
          <h2>{t("शहरों में बुकिंग", "City performance")}</h2>
          <small>
            {t(
              "कुल बुकिंग / रद्द · पूरे काम का मूल्य",
              "Bookings / cancelled · completed work value",
            )}
          </small>
          {r.cities.map((c) => (
            <div className="row line" key={c.city}>
              <strong>{c.city}</strong>
              <span>
                {c.total} / {c.cancelled} · {rupees(c.value)}
              </span>
            </div>
          ))}
        </article>
        <article>
          <h2>{t("आमदनी का हिसाब", "Income by source")}</h2>
          {r.split.map((s) => (
            <div className="row" key={s.kind}>
              {s.kind}
              <b>{rupees(s.value)}</b>
            </div>
          ))}
          {!r.split.length && (
            <p>
              {t(
                "पैसे मिलने की पुष्टि के बाद यहाँ हिसाब दिखेगा।",
                "Verified receipts will appear here.",
              )}
            </p>
          )}
          <hr />
          <p>
            {t("ऑनलाइन कारीगर", "Online providers")} · {r.online}
          </p>
          <p>
            {t("दोबारा आए ग्राहक", "Returning customers")} · {r.repeat} /{" "}
            {r.customers}
          </p>
        </article>
      </div>
    </>
  );
}
export function Sales({ admin = false }: { admin?: boolean }) {
  const { data, hi, city, user } = useMarket(),
    [kind, choose] = useState("AD");
  const t = (a: string, b: string) => (hi ? a : b);
  return (
    <>
      {admin ? (
        user.role === "MARKETING" ? null : (
          <article>
            <h2>{t("आय या खर्च दर्ज करें", "Record a receipt or expense")}</h2>
            <Form
              action="record"
              fields={{ kind }}
              label={t("दर्ज करें", "Record")}
              confirm={t(
                "बैंक और रसीद जाँच ली है?",
                "Verified the bank entry and receipt?",
              )}
            >
              <label>
                {t("प्रकार", "Type")}
                <select value={kind} onChange={(e) => choose(e.target.value)}>
                  {["AD", "EXPENSE", "REFUND", "COMMERCIAL", "AFFILIATE"].map(
                    (k) => (
                      <option key={k}>{k}</option>
                    ),
                  )}
                </select>
              </label>
              <Field
                name="label"
                label={t("विवरण या विज्ञापन का नाम", "Description or ad title")}
                maxLength={90}
              />
              <Field name="amount" label="₹" type="number" min="1" />
              <Field name="reference" label="UTR / Receipt ID" minLength={6} />
              {kind === "AD" && (
                <>
                  <City value={city} />
                  <Field name="url" type="url" label="HTTPS link" />
                  <Field
                    type="date"
                    name="start"
                    min={day()}
                    label={t("पहला दिन", "First day")}
                  />
                  <Field
                    type="date"
                    name="end"
                    min={day(1)}
                    label={t("इस दिन बंद होगा", "Stop before this day")}
                  />
                </>
              )}
            </Form>
          </article>
        )
      ) : (
        <article>
          <h2>{t("अपना प्लान चुनें", "Choose a plan")}</h2>
          <p>{hi ? hindiTerms : terms}</p>
          <p>
            {t(
              "जाँच के बाद शुरू होगा। पुराना बकाया अलग रहेगा। अपने आप पैसे नहीं कटेंगे।",
              "Starts after verification. Existing dues remain. No automatic renewal.",
            )}
          </p>
          {Object.entries(plans).map(([k, v]) => (
            <details key={k}>
              <summary>
                {k} · {rupees(v.price)} / {v.days} {t("दिन", "days")}
              </summary>
              <p>
                {v.limit
                  ? v.limit +
                    t(" सेवाएँ तक। ग्राहक शुल्क ₹0।", " listings. No usage fees.")
                  : t(
                      "आपकी उपलब्ध सेवाओं का प्रचार। काम की गारंटी नहीं।",
                      "Sponsored visibility for available listings. No guaranteed work.",
                    )}
              </p>
              {data.portfolio.some(
                (s) =>
                  (s.status === "SUBMITTED" ||
                    (s.status === "CONFIRMED" &&
                      s.ends &&
                      new Date(s.ends) > new Date())) &&
                  Boolean(v.limit) === ["GROWTH", "BUSINESS"].includes(s.kind),
              ) ? (
                <p>
                  {t("पहले से चालू या जाँच जारी है।", "Active or pending review.")}
                </p>
              ) : data.gateway ? (
                <Form
                  action="checkout"
                  fields={{ kind: k }}
                  label={t("भुगतान लिंक बनाएँ", "Create Razorpay link")}
                />
              ) : data.upi ? (
                <>
                  <a
                    href={
                      "upi://pay?" +
                      new URLSearchParams({
                        pa: data.upi,
                        pn: "BookMyService",
                        am: String(v.price / 100),
                        cu: "INR",
                        tn: k,
                      })
                    }
                  >
                    {data.upi} · {rupees(v.price)}
                  </a>
                  <Form
                    action="buy"
                    fields={{ kind: k }}
                    label={t("जाँच के लिए भेजें", "Submit payment for review")}
                  >
                    <Field
                      name="reference"
                      minLength={6}
                      label={t(
                        "भुगतान के बाद UTR भरें",
                        "Transfer reference after payment",
                      )}
                    />
                  </Form>
                </>
              ) : (
                <p>
                  {t(
                    "भुगतान अभी उपलब्ध नहीं है।",
                    "Payments currently unavailable.",
                  )}
                </p>
              )}
            </details>
          ))}
        </article>
      )}
      {data.portfolio.map((s) => (
        <article key={s.id}>
          <div className="row">
            <strong>
              {s.kind} · {s.label}
            </strong>
            <b>{rupees(s.paise)}</b>
          </div>
          <p>
            {s.reference} ·{" "}
            {s.ends && new Date(s.ends) <= new Date() ? "ENDED" : s.status}{" "}
            {s.ends &&
              " · " +
                new Date(s.ends).toLocaleDateString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}
          </p>
          {!admin &&
            s.reference.startsWith("plink_") &&
            s.status === "SUBMITTED" && (
              <>
                <a
                  href={s.url || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("भुगतान करें", "Pay online")} ↗
                </a>
                <p>
                  {t(
                    "पैसे देने के बाद वापस आकर नीचे जाँचें।",
                    "Return here after paying to activate.",
                  )}
                </p>
                <Form
                  action="checkPayment"
                  fields={{ id: s.id }}
                  label={t("भुगतान जाँचें", "Verify payment")}
                />
              </>
            )}
          {admin &&
            !s.reference.startsWith("plink_") &&
            s.status === "SUBMITTED" && (
              <>
                <Form
                  action="confirmSale"
                  fields={{ id: s.id }}
                  label="Verify & activate"
                  confirm={
                    "Bank credit checked for " +
                    s.reference +
                    " · " +
                    rupees(s.paise) +
                    "?"
                  }
                />
                <Form
                  action="rejectSale"
                  fields={{ id: s.id }}
                  label="Reject"
                  style="danger"
                />
              </>
            )}
          {s.kind === "AD" && (
            <>
              <p>
                {s.city} · {s.url} · {s.impressions} views · {s.clicks} clicks
              </p>
              {user.role !== "FINANCE" &&
                s.ends &&
                new Date(s.ends) > new Date() && (
                  <Form
                    action="stopAd"
                    fields={{ id: s.id }}
                    label="Stop ad"
                    confirm="End campaign?"
                  />
                )}
            </>
          )}
        </article>
      ))}
    </>
  );
}
