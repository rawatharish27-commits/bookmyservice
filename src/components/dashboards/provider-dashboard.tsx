import { Workshop, Maintenance } from "../workshop";
import { useState } from "react";
import { Sales } from "../commerce";
import { hindiTerms } from "@/lib/catalog";
import { Earnings, labels } from "../welcome";

import { QRCodeSVG } from "qrcode.react";
import { City, Field, Form, Listing, Summary, useMarket } from "../shared";
import { day, times, terms, rupees } from "@/lib/catalog";
import { Visits } from "./client-dashboard";
export function ProviderDashboard() {
  const { user, data, hi } = useMarket();
  const [panel, set] = useState(0);
  const link =
    typeof window === "undefined"
      ? ""
      : location.origin +
        "/?partner=" +
        user.id +
        "&city=" +
        encodeURIComponent(user.city || "") +
        "&ref=" +
        user.id;
  return (
    <>
      <div className="row">
        <h1>{hi ? "मेरा कारोबार" : "My business"}</h1>
        {user.approved && (
          <Form
            action="online"
            label={
              hi
                ? user.online
                  ? "नए अनुरोध रोकें"
                  : "ऑनलाइन आएँ"
                : user.online
                  ? "Online · Pause requests"
                  : "Offline · Go online"
            }
          />
        )}
      </div>
      {user.approved && (
        <>
          <div className="segment">
            {(hi
              ? [
                  "आज का काम",
                  "सेवाएँ और QR",
                  "कमाई",
                  "प्लान व प्रचार",
                  "टीम और स्टॉक",
                ]
              : [
                  "Work",
                  "Listings & QR",
                  "Earnings",
                  "Plans & boosts",
                  "Team & stock",
                ]
            ).map((label, i) => (
              <button
                className={i === panel ? "primary" : ""}
                key={label}
                onClick={() => set(i)}
              >
                {label}
              </button>
            ))}
          </div>
          {!data.portfolio.some(
            (s) =>
              ["GROWTH", "BUSINESS"].includes(s.kind) &&
              s.status === "CONFIRMED" &&
              s.ends &&
              new Date(s.ends) > new Date(),
          ) &&
            data.charges.some(
              (c) => c.month === data.period && c._count >= 15,
            ) &&
            panel === 0 && (
              <button className="outline" onClick={() => set(3)}>
                {hi
                  ? "15+ ग्राहक • अगले 30 दिन के लिए Growth की तुलना करें"
                  : "15+ customers • Compare Growth for the next 30 days"}{" "}
                →
              </button>
            )}
          {panel === 4 && <Workshop />}
          {panel === 3 && <Sales />}
          {panel === 0 && <Maintenance />}
          {(panel === 0 || panel === 2) && (
            <div className="ledger">
              <div>
                <small>
                  {hi ? "इस महीने के पूरे काम" : "Completed work this month"} ·{" "}
                  {data.period}
                </small>
                <h1>
                  {rupees(
                    data.work.reduce(
                      (a, r) => a + (r._sum.agreedPaise || 0),
                      0,
                    ),
                  )}
                </h1>
                <span>
                  {data.work.reduce((a, r) => a + r._count, 0)}{" "}
                  {hi ? "काम पूरे" : "completed"}
                </span>
              </div>
              <div>
                <small>{hi ? "ग्राहकों से लेना बाकी" : "Customer dues"}</small>
                <h2>
                  {rupees(
                    data.work
                      .filter((r) => r.paymentStatus !== "PAID")
                      .reduce((a, r) => a + (r._sum.agreedPaise || 0), 0),
                  )}
                </h2>
              </div>
            </div>
          )}
        </>
      )}
      {(!user.approved || panel === 0) && (
        <div className="dash">
          <small>{hi ? "अगला कदम" : "Next step"}</small>
          <h2>
            {!user.approved
              ? hi
                ? "अपने काम का नमूना भेजें"
                : "Submit a work sample"
              : !data.owned.length
                ? hi
                  ? "सेवा और दाम जोड़ें"
                  : "Add a service and rates"
                : !data.owned.some((s) => s.isApproved && s.isActive)
                  ? hi
                    ? "सेवा की मंज़ूरी और स्थिति देखें"
                    : "Check listing approval and availability"
                  : !user.online
                    ? hi
                      ? "काम लेने के लिए ऑनलाइन आएँ"
                      : "Go online for requests"
                    : hi
                      ? "आए हुए अनुरोध देखें"
                      : "Check incoming requests"}
          </h2>
          <p>
            {hi
              ? "अपना इलाका और समय तय करें। मंज़ूरी के बाद अपना लिंक ग्राहकों को भेजें।"
              : "Choose your area and hours. Share your link after approval."}
          </p>
          {user.approved && (
            <button className="gold" onClick={() => set(1)}>
              {hi ? "सेवाएँ सँभालें" : "Manage listings"} →
            </button>
          )}
        </div>
      )}
      {(!user.approved || panel === 2) && (
        <details>
          <summary>
            {hi ? "कमाई का हिसाब समझें" : "Estimate your earnings"}
          </summary>
          <Earnings />
        </details>
      )}
      {user.approved && panel === 2 && <Billing />}
      {!user.approved ? (
        <article>
          <h2>
            {user.kyc?.verificationStatus ||
              (hi ? "अपना परिचय दें" : "Become a provider")}
          </h2>
          <p>
            {user.kyc?.rejectionReason ||
              (hi
                ? "अपने काम की फोटो लगाएँ। जाँच के बाद आप सेवा जोड़ सकेंगे।"
                : "Upload a work sample. Our team reviews your experience before you can list a service.")}
          </p>
          <Form action="apply" label={hi ? "जाँच के लिए भेजें" : "Send for review"}>
            <Field
              name="years"
              label={hi ? "कितने साल का अनुभव है?" : "Years of experience"}
              type="number"
              min="0"
              max="80"
              defaultValue={user.experience}
            />
            <label>
              {hi ? "अपने काम के बारे में लिखें" : "About your work"}
              <textarea
                name="bio"
                required
                minLength={10}
                defaultValue={user.bio || ""}
              />
            </label>
            <Field
              name="proof"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              label={
                hi
                  ? "काम की फोटो 1 MB से छोटी हो। पहचान पत्र न भेजें।"
                  : "Private work sample under 1 MB · no ID documents"
              }
            />
          </Form>
        </article>
      ) : (
        <>
          {panel === 2 && <Summary />}
          {panel === 1 && (
            <div className="split">
              <article>
                <h2>{hi ? "सेवाएँ और समय" : "Services & hours"}</h2>
                {data.owned.map((s) => (
                  <div key={s.id}>
                    <strong>
                      {s.title} · {rupees(s.pricePaise)}
                    </strong>
                    <p>
                      {s.city} · {s.approvalStatus} {s.rejectionReason}
                    </p>
                    {s.isApproved && (
                      <Form
                        action="pause"
                        fields={{ id: s.id }}
                        label={s.isActive ? "Pause" : "Resume"}
                      />
                    )}
                    <details>
                      <summary>Edit & resubmit</summary>
                      <ListingForm item={s} />
                    </details>
                  </div>
                ))}
                <details>
                  <summary>＋ {hi ? "सेवा जोड़ें" : "Add service"}</summary>
                  <ListingForm />
                </details>
                <details>
                  <summary>Days off</summary>
                  <p>{user.off.join(", ")}</p>
                  <Form action="holiday" label="Add / remove day off">
                    <Field type="date" label="Date" name="date" min={day()} />
                  </Form>
                </details>
              </article>
              <article>
                <h2>{hi ? "अपना काम बढ़ाएँ" : "Grow your business"}</h2>
                <p>
                  {hi
                    ? "यह कोड दिखाएँ या अपना लिंक भेजें। आपके लिंक से जुड़े लोग"
                    : "Show this code or share your listings. Referrals"}{" "}
                  · {data.invites}
                </p>
                <QRCodeSVG
                  title="Scan to open the provider profile"
                  aria-label="Provider profile QR code"
                  size={128}
                  marginSize={4}
                  value={link}
                />
                <p>
                  <a href={"https://wa.me/?text=" + encodeURIComponent(link)}>
                    {hi ? "WhatsApp पर भेजें" : "Share on WhatsApp"} ↗
                  </a>
                </p>
                <input
                  aria-label="Provider link"
                  value={link}
                  readOnly
                  onFocus={(e) => e.target.select()}
                />
              </article>
            </div>
          )}
          {panel === 0 && <Visits />}
        </>
      )}
    </>
  );
}
function ListingForm({ item }: { item?: Listing }) {
  const { data, city, hi } = useMarket();
  return (
    <Form
      action="listing"
      fields={{ id: item?.id || "" }}
      label={hi ? "सेवा जाँच के लिए भेजें" : "Submit listing"}
    >
      <City value={item?.city || city} />
      <label>
        {hi ? "सेवा चुनें" : "Category"}
        <select name="categoryId" defaultValue={item?.categoryId}>
          {data.categories
            .filter((c) => c.isActive)
            .map((c) => (
              <option value={c.id} key={c.id}>
                {hi ? labels[c.slug] || c.name : c.name}
              </option>
            ))}
        </select>
      </label>
      <Field
        name="pins"
        label={
          hi
            ? "पिन कोड कॉमा से अलग लिखें। पूरे शहर के लिए खाली छोड़ें।"
            : "PIN codes separated by commas · blank for citywide"
        }
        required={false}
        defaultValue={item?.pins.join(",")}
      />
      <Field
        name="title"
        label={hi ? "सेवा का नाम" : "Service title"}
        defaultValue={item?.title}
      />
      <Field
        name="description"
        label={hi ? "दाम में क्या शामिल है?" : "What is included?"}
        minLength={5}
        defaultValue={item?.description}
      />
      <Field
        label={hi ? "ग्राहक से कितना लेंगे ₹" : "Customer price ₹"}
        type="number"
        min="1"
        name="price"
        defaultValue={item?.basePrice}
      />
      <div className="actions">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((v, i) => (
          <label className="check" key={v}>
            <input
              name={"day" + i}
              type="checkbox"
              defaultChecked={
                item ? item.availability.some((a) => a.dayOfWeek === i) : true
              }
            />
            {v}
          </label>
        ))}
      </div>
      <div className="pair">
        {["start", "end"].map((n) => (
          <label key={n}>
            {n} IST
            <select
              name={n}
              defaultValue={
                n === "start"
                  ? item?.availability[0]?.startTime || "09:00"
                  : item?.availability[0]?.endTime || "19:00"
              }
            >
              {[...times, "19:00"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </Form>
  );
}
export function Billing() {
  const { data, view, hi } = useMarket();

  const ops = view === "Admin";
  const period = data.period;
  const current = data.charges.filter((c) => c.month === period);
  const billed = current.reduce((v, c) => v + (c._sum.paise || 0), 0);
  const settled = data.transfers
    .filter((t) => t.month === period && t.status === "CONFIRMED")
    .reduce((v, t) => v + t.paise, 0);
  const issued = data.transfers
    .filter((t) => t.month === period && t.status === "SUBMITTED")
    .reduce((v, t) => v + t.paise, 0);

  return (
    <article className="bill">
      <h2>{hi ? "मासिक प्लेटफ़ॉर्म शुल्क" : "Monthly platform fees"}</h2>
      <p>{hi ? hindiTerms : terms}</p>
      <h3>{period} · IST</h3>
      <div className="metrics">
        {[
          [hi ? "कुल शुल्क" : "Billed", billed],
          [hi ? "जमा" : "Verified", settled],
          [hi ? "जाँच जारी" : "In review", issued],
          [hi ? "बाकी" : "Outstanding", billed - settled],
        ].map(([label, amount]) => (
          <div className="stat" key={label}>
            {label}
            <b>{rupees(+amount)}</b>
          </div>
        ))}
      </div>
      {!ops && data.ledger.length > 0 && (
        <details>
          <summary>{hi ? "पुराने शुल्क देखें" : "Recent charge history"}</summary>
          {data.ledger.map((r) => (
            <p key={r.booking.bookingNumber}>
              {r.month} · {r.booking.bookingNumber} · {rupees(r.paise)}
            </p>
          ))}
        </details>
      )}

      {data.charges.map((c) => {
        const payments = data.transfers.filter(
          (p) => p.month === c.month && p.providerId === c.providerId,
        );
        const paid = payments.reduce(
            (s, p) => s + (p.status === "CONFIRMED" ? p.paise : 0),
            0,
          ),
          due = (c._sum.paise || 0) - paid;
        return (
          <div className="line" key={c.providerId + c.month}>
            <b>
              {c.month} · {c._count} customers · {rupees(due)} due
            </b>
            <p>
              {ops && c.provider + " · "}Billed {rupees(c._sum.paise || 0)} ·
              Paid {rupees(paid)}
            </p>
            {!ops &&
              due > 0 &&
              !payments.some((p) => p.status === "SUBMITTED") && (
                <details>
                  <summary>{hi ? "ऐप शुल्क भरें" : "Pay platform fee"}</summary>
                  {data.upi ? (
                    <a
                      href={
                        "upi://pay?" +
                        new URLSearchParams({
                          pa: data.upi,
                          pn: "BookMyService",
                          am: String(due / 100),
                          cu: "INR",
                          tn: "Platform " + c.month,
                        })
                      }
                    >
                      Pay {rupees(due)} to {data.upi}
                    </a>
                  ) : (
                    <p>Contact {data.contact} for payment instructions.</p>
                  )}
                  <Form
                    action="settle"
                    fields={{ month: c.month, paise: String(due) }}
                    label="Send payment for verification"
                  >
                    <Field
                      name="reference"
                      label="Paid transfer reference (UTR)"
                    />
                  </Form>
                </details>
              )}
          </div>
        );
      })}
      {data.transfers.map((p) => (
        <div key={p.id} className="line">
          {p.provider.name} · {p.month} · {p.reference} · {rupees(p.paise)} ·{" "}
          {p.status}
          {ops && p.status === "SUBMITTED" && (
            <div>
              <Form
                action="approveTransfer"
                fields={{ id: p.id }}
                label="Verify"
                confirm="Did the bank confirm this exact reference and amount?"
              />
              <Form
                action="rejectTransfer"
                fields={{ id: p.id }}
                label="Reject"
                style="danger"
              />
            </div>
          )}
        </div>
      ))}
    </article>
  );
}
