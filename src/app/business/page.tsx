import { GoogleAd } from "@/components/google-ad";
import { cities, plans, rupees, terms, hindiTerms } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export default function Business() {
  const email = process.env.SUPPORT_EMAIL || process.env.ADMIN_EMAIL;
  return (
    <main>
      <a href="/">← BookMyService</a>
      <section className="dash">
        <small>BookMyService • Partners</small>
        <h1>अपने शहर में कारोबार बढ़ाएँ</h1>
        <p>काम मिलने पर ही Starter शुल्क दें या 30 दिन का प्लान चुनें।</p>
        <a style={{ color: "white" }} href="/?join=1">
          कारीगर के तौर पर जुड़ें →
        </a>
      </section>
      <h2>सेवा योजनाएँ / Partner pricing</h2>
      <p>{hindiTerms}</p>
      <p>{terms}</p>
      <div className="split">
        {Object.entries(plans).map(([k, v]) => (
          <article key={k}>
            <small>{v.limit ? "Service plan" : "Sponsored placement"}</small>
            <h2>
              {k} · {rupees(v.price)}
            </h2>
            {v.days} दिन / days ·{" "}
            {v.limit
              ? v.limit + " listings · ₹0 usage"
              : "प्रचार • No guaranteed work"}
          </article>
        ))}
      </div>
      <h2>स्थानीय विज्ञापन / Local advertising</h2>
      <p>{cities.join(" · ")}</p>
      <p>अपने शहर में दुकान या कारोबार का विज्ञापन दें। तारीख और बजट के साथ संपर्क करें।</p>
      {[
        "Advertise with us",
        "AMC • वार्षिक रखरखाव",
        "Office & society maintenance",
        "Supplier partnership",
      ].map((subject) => (
        <article key={subject}>
          <h3>{subject}</h3>
          <a
            href={"mailto:" + email + "?subject=" + encodeURIComponent(subject)}
          >
            जानकारी माँगें / Enquire →
          </a>
        </article>
      ))}
      <a href="/?install=1">ऐप लें / Install</a> ·{" "}
      <a href="/?policies=1">Policies & support</a>
      {/^ca-pub-\d{16}$/.test(process.env.ADSENSE_CLIENT || "") &&
        /^\d{6,12}$/.test(process.env.ADSENSE_SLOT || "") && (
          <GoogleAd
            client={process.env.ADSENSE_CLIENT!}
            slot={process.env.ADSENSE_SLOT!}
          />
        )}
    </main>
  );
}
