import { Earnings } from "./welcome";
import { useState } from "react";
import { Agreement, City, Field, Form, Policies, useMarket } from "./shared";
import { terms } from "@/lib/catalog";
export function Account({ referral }: { referral: string }) {
  const { user: u, view: v, go, data, city, hi } = useMarket();
  const [show, reveal] = useState(false);
  const password = (
    <>
      <Field
        name="password"
        type={show ? "text" : "password"}
        label="Password / पासवर्ड · 8–128"
        minLength={8}
        maxLength={128}
        autoComplete={v === "Login" ? "current-password" : "new-password"}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={show}
          onChange={(e) => reveal(e.target.checked)}
        />{" "}
        {hi ? "पासवर्ड दिखाएँ" : "Show password"}
      </label>
    </>
  );
  if (!u) {
    const signup = v === "Register" || v === "Join";
    return (
      <div className="auth">
        <aside>
          <small>BOOKMYSERVICE / INDIA</small>
          <h1>
            {v === "Join"
              ? hi
                ? "आपका काम, आपका दाम।"
                : "Local work. Your rates."
              : hi
                ? "आपके शहर के भरोसेमंद कारीगर"
                : "A better way to book local."}
          </h1>
          <p>
            {v === "Join"
              ? hi
                ? "हर महीने काम पूरा होने पर हर अलग ग्राहक के ₹10। महीने में कुल ₹149 से ज़्यादा नहीं।"
                : terms
              : hi
                ? "दाम और रिव्यू देखें। एक ही जगह से सारी बुकिंग सँभालें।"
                : "Compare local professionals, agree on a price and keep every visit in one place."}
          </p>
          {v === "Join" && <Earnings />}
        </aside>
        <article>
          <h2>
            {signup
              ? hi
                ? "खाता बनाएँ"
                : "Create account"
              : v === "Forgot"
                ? "Recover account"
                : "Sign in / लॉग इन"}
          </h2>
          {signup ? (
            <Form
              action="register"
              label={hi ? "खाता बनाएँ" : "Create account"}
              fields={{ ref: referral }}
            >
              <Field label="Full name / नाम" name="name" minLength={2} />
              <Field
                label={hi ? "मोबाइल नंबर (+91)" : "Mobile (+91)"}
                type="tel"
                name="phone"
                pattern="[6-9][0-9]{9}"
              />
              <Field
                name="email"
                label={
                  hi
                    ? "ईमेल · पासवर्ड वापस पाने के लिए वैकल्पिक"
                    : "Email · optional for recovery"
                }
                type="email"
                required={false}
              />
              <City value={city} />
              {password}
              <Field
                name="confirm"
                type={show ? "text" : "password"}
                label={hi ? "पासवर्ड फिर लिखें" : "Confirm password"}
                minLength={8}
              />
              <label className="check">
                <input
                  name="partner"
                  type="checkbox"
                  defaultChecked={v === "Join"}
                />
                {hi ? "मैं भी सेवा देना चाहता हूँ" : "I also offer services"}
              </label>
              <Agreement />
            </Form>
          ) : v === "Forgot" ? (
            data.smtp ? (
              <>
                <Form action="forgot" label="Email reset code">
                  <Field name="login" label="Verified email" type="email" />
                </Form>
                <Form action="reset" label="Reset password">
                  <Field name="login" label="Email" type="email" />
                  <Field name="code" label="Reset code" />
                  {password}
                </Form>
              </>
            ) : (
              <p>Contact {data.contact} for account assistance.</p>
            )
          ) : (
            <>
              <Form action="login" label={hi ? "लॉग इन करें" : "Sign in"}>
                <Field
                  name="login"
                  label={hi ? "मोबाइल या ईमेल" : "Mobile or email"}
                  autoComplete="username"
                />
                {password}
                <Field
                  name="otp"
                  label={
                    hi
                      ? "सिर्फ़ एडमिन के लिए सुरक्षा कोड"
                      : "Admin authenticator code · if enabled"
                  }
                  required={false}
                  autoComplete="one-time-code"
                />
                <label className="check">
                  <input type="checkbox" name="remember" />
                  {hi
                    ? "30 दिन तक लॉग इन रखें"
                    : "Remember this device for 30 days"}
                </label>
              </Form>
              <button onClick={() => go("Forgot")}>
                {hi ? "पासवर्ड भूल गए?" : "Forgot password?"}
              </button>
            </>
          )}
          <button onClick={() => go(v === "Login" ? "Register" : "Login")}>
            {v === "Login"
              ? hi
                ? "खाता बनाएँ"
                : "Create account"
              : hi
                ? "लॉग इन करें"
                : "Back to sign in"}
          </button>
        </article>
      </div>
    );
  }
  return (
    <>
      <h1>{u.name}</h1>
      <p>
        {u.phone} · {u.email} · {u.role}
      </p>
      <div className="split">
        <article>
          <h2>Profile / प्रोफ़ाइल</h2>
          <Form action="profile" label={hi ? "जानकारी सहेजें" : "Update profile"}>
            <Field label="Name" name="name" defaultValue={u.name} />
            <City value={u.city || city} />
          </Form>
          {data.saved.map((a) => (
            <p key={a.id}>
              {a.line}, {a.city} {a.pin}{" "}
              <button onClick={() => go("Explore", { city: a.city })}>
                Explore
              </button>
            </p>
          ))}
          {data.saved.map((a) => (
            <Form
              key={a.id}
              action="removeAddress"
              fields={{ id: a.id }}
              label={"Remove " + a.line}
              style="outline"
            />
          ))}
          <p>Invite friends · {data.invites} joined</p>
          <input
            aria-label="Referral URL"
            readOnly
            value={location.origin + "/?ref=" + u.id}
          />
          <p>Contact · {data.contact}</p>
          <Form
            action="close"
            label={hi ? "खाता बंद करने का अनुरोध भेजें" : "Request account closure"}
            style="danger"
            confirm="Send a closure request?"
          />
        </article>
        <article>
          <h2>{hi ? "सुरक्षा" : "Security"}</h2>
          {!u.email && (
            <Form
              action="addEmail"
              label={hi ? "ईमेल जोड़ें" : "Add recovery email"}
            >
              <Field type="email" name="email" label="Email" />
            </Form>
          )}
          {u.email && !u.verified && data.smtp && (
            <>
              <Form action="sendVerification" label="Send email code" />
              <Form action="verifyEmail" label="Verify email">
                <Field name="code" label="Email verification code" />
              </Form>
            </>
          )}
          <Form action="password" label={hi ? "पासवर्ड बदलें" : "Change password"}>
            <Field
              type="password"
              name="old"
              label={hi ? "अभी का पासवर्ड" : "Current password"}
            />
            {password}
          </Form>
          <Form
            action="logoutAll"
            label={hi ? "सभी डिवाइस से लॉग आउट करें" : "Sign out everywhere"}
            style="outline"
          />
        </article>
      </div>
      <article>
        <Policies />
      </article>
    </>
  );
}
