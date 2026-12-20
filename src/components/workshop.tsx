import { Form, Field, Slot, useMarket } from "./shared";
import { day, rupees } from "@/lib/catalog";
export function Workshop() {
  const { data, hi } = useMarket(),
    t = (a: string, b: string) => (hi ? a : b);
  return (
    <>
      {!data.business && (
        <p>
          {t(
            "टीम और स्टॉक बदलने के लिए Business प्लान चाहिए। पुराना हिसाब देख सकते हैं।",
            "Business needed for changes. Existing records remain readable.",
          )}
        </p>
      )}
      <div className="split">
        <article>
          <h2>{t("मेरी टीम", "My team")}</h2>
          {data.business && (
            <details>
              <summary>＋ {t("कारीगर जोड़ें", "Add staff")}</summary>
              <Form action="addCrew" label={t("जोड़ें", "Add")}>
                <Field name="name" label={t("नाम", "Name")} />
                <Field
                  name="phone"
                  pattern="[6-9][0-9]{9}"
                  label={t("मोबाइल", "Mobile")}
                />
              </Form>
            </details>
          )}
          {data.team.map((c) => (
            <details key={c.id}>
              <summary>
                {c.name} · {c.active ? c.phone : "Paused"}
              </summary>
              {data.business && (
                <>
                  {c.active && (
                    <Form
                      action="attendance"
                      fields={{ id: c.id }}
                      label={t("आज की हाज़िरी", "Save attendance")}
                    >
                      <select
                        aria-label="Attendance"
                        name="present"
                        required
                        defaultValue=""
                      >
                        <option disabled value="">
                          —
                        </option>
                        <option value="yes">{t("हाज़िर", "Present")}</option>
                        <option value="no">{t("गैरहाज़िर", "Absent")}</option>
                      </select>
                    </Form>
                  )}
                  <Form
                    action="toggleCrew"
                    fields={{ id: c.id }}
                    label={c.active ? t("रोकें", "Pause") : t("चालू करें", "Resume")}
                    style="outline"
                  />
                </>
              )}
              {c.attendance.map((a) => (
                <p key={a.id}>
                  {a.date} · {a.present ? "✓" : "×"}
                </p>
              ))}
            </details>
          ))}
          <p>
            {t(
              "बुकिंग स्वीकार करके उस पर टीम का सदस्य चुनें।",
              "Assign a technician on an accepted booking.",
            )}
          </p>
        </article>
        <article>
          <h2>{t("सामान और स्टॉक", "Parts & stock")}</h2>
          <p>
            {t("स्टॉक का मूल्य", "Stock value")} ·{" "}
            {rupees(data.parts.reduce((v, p) => v + p.cost * p.available, 0))}
          </p>
          {data.business && (
            <details>
              <summary>＋ {t("सामान जोड़ें", "New part")}</summary>
              <Form action="part" label={t("जोड़ें", "Add")}>
                <Field name="name" label={t("नाम", "Name")} />
                <Field name="sku" label="SKU" />
                <Field
                  name="cost"
                  label={t("प्रति नग लागत ₹", "Unit cost ₹")}
                  type="number"
                  min="1"
                />
                <Field
                  name="minimum"
                  label={t("इतने बचे तो सूचना दें", "Low stock threshold")}
                  type="number"
                  min="1"
                />
              </Form>
            </details>
          )}
          {data.parts.map((p) => (
            <details key={p.id}>
              <summary>
                {p.name} · {p.sku} · {p.available}{" "}
                {p.available <= p.minimum && <mark>{t("स्टॉक कम", "Low")}</mark>}
              </summary>
              {data.business && (
                <Form
                  action="stock"
                  fields={{ id: p.id }}
                  label={t("दर्ज करें", "Record")}
                >
                  <select name="direction" aria-label="Stock">
                    <option value="in">{t("आया", "In")}</option>
                    <option value="out">{t("इस्तेमाल हुआ", "Out")}</option>
                  </select>
                  <Field
                    type="number"
                    min="1"
                    name="quantity"
                    label={t("संख्या", "Quantity")}
                  />
                  <Field name="note" label={t("कारण", "Reason")} />
                  <Field
                    name="job"
                    required={false}
                    label={t("बुकिंग नंबर · वैकल्पिक", "Booking # · optional")}
                  />
                </Form>
              )}
              {p.movements.map((m) => (
                <p key={m.id}>
                  {day(0, new Date(m.createdAt))} · {m.delta > 0 ? "+" : ""}
                  {m.delta} · {m.note} {m.booking?.bookingNumber}
                </p>
              ))}
            </details>
          ))}
        </article>
      </div>
    </>
  );
}
export function Maintenance() {
  const { data, hi, view } = useMarket(),
    t = (a: string, b: string) => (hi ? a : b);
  const pro = view === "Provider",
    ops = view === "Admin";
  if (!data.contracts.length) return null;
  return (
    <article>
      <h2>{t("सालाना देखभाल", "Annual care")} · AMC</h2>
      {data.contracts.map((a) => {
        const id = a.id,
          fee = rupees(Math.round(a.price * 0.15)),
          active = a.status === "ACTIVE" && a.until! > day();
        const available =
          active &&
          a.bookings.length < a.visits &&
          a.bookings.every((b) => b.status === "COMPLETED");
        return (
          <details
            key={id}
            open={a.status === "OFFERED" || a.status === "ACCEPTED"}
          >
            <summary>
              {a.source.service.title} · {rupees(a.price)} ·{" "}
              {a.status === "ACTIVE" && !active ? "EXPIRED" : a.status}
            </summary>
            <p>
              {a.source.bookingNumber} ·{" "}
              {pro ? a.source.client.name : a.source.provider.name} ·{" "}
              {a.bookings.length}/{a.visits} {t("विज़िट", "visits")}
            </p>
            <p>{a.terms}</p>
            <strong>
              {a.starts ? a.starts + " → " + a.until : t("365 दिन", "365 days")}
            </strong>
            {(ops || pro) && (
              <p>
                {t("प्लेटफ़ॉर्म हिस्सा", "Platform share")} · {fee}{" "}
                {a.receipt ? "✓" : a.starts && data.upi ? " · " + data.upi : ""}
              </p>
            )}
            {ops ? (
              <Form
                action="collectAMC"
                fields={{ id }}
                label={"Verify " + fee}
                confirm={"Checked bank credit " + fee + "?"}
              >
                <Field name="reference" label="Bank UTR" minLength={6} />
              </Form>
            ) : (
              <>
                {!pro && a.status === "OFFERED" && (
                  <Form
                    action="acceptAMC"
                    fields={{ id }}
                    label={t("प्रस्ताव स्वीकार करें", "Accept offer")}
                    confirm={t(
                      "शर्तें पढ़ लीं? भुगतान कारीगर को सीधे करें।",
                      "Accept terms and pay provider directly?",
                    )}
                  />
                )}
                {pro && a.status === "ACCEPTED" && (
                  <Form
                    action="activateAMC"
                    fields={{ id }}
                    label={t("पैसे मिले, शुरू करें", "Payment received · activate")}
                    confirm={t("पूरा भुगतान मिल गया?", "Full payment received?")}
                  />
                )}
                {["OFFERED", "ACCEPTED"].includes(a.status) && (
                  <Form
                    action="declineAMC"
                    fields={{ id }}
                    label={t("प्रस्ताव बंद करें", "Close offer")}
                    style="outline"
                    confirm="Close unpaid offer?"
                  />
                )}
                {available && !pro && (
                  <Form
                    action="book"
                    fields={{ agreement: id }}
                    label={t(
                      "पुराने पते पर विज़िट · ₹0",
                      "Included visit at original address · ₹0",
                    )}
                  >
                    <Slot />
                  </Form>
                )}
              </>
            )}
          </details>
        );
      })}
    </article>
  );
}
