"use client";
import {
  createContext,
  useContext,
  useState,
  ReactNode,
  FormEvent,
} from "react";
import { day, times, cities, state } from "@/lib/catalog";
import type { dashboard } from "@/modules/dashboard";
type Result = Awaited<ReturnType<typeof dashboard>>;
export type Model = Extract<Result, { bookings: unknown }>;
export type Listing = Model["services"][number];
export type Fields = Record<string, string>;
export type Context = {
  data: Model;
  user: NonNullable<Model["user"]>;
  view: string;
  city: string;
  go: (tab: string, params?: Fields) => void;
  run: (action: string, fields: Fields) => Promise<boolean>;
  busy: boolean;
  hi: boolean;
};
export const Market = createContext<Context>(null!);
export const useMarket = () => useContext(Market);
export function Form({
  action,
  fields = {},
  children,
  label,
  confirm,
  style = "",
  after,
}: {
  action: string;
  fields?: Fields;
  children?: ReactNode;
  label: string;
  confirm?: string;
  style?: string;
  after?: () => void;
}) {
  const { run, busy } = useMarket();
  const [problem, setProblem] = useState("");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || (confirm && !window.confirm(confirm))) return;
    const form = e.currentTarget,
      values = { ...fields };
    setProblem("");
    for (const [name, input] of new FormData(form)) {
      if (typeof input === "string") values[name] = input;
      else if (input.size) {
        if (input.size > 1048576) {
          setProblem("File must be below 1 MB");
          return;
        }
        const reader = new FileReader();
        values[name] = await new Promise<string>((resolve) => {
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => resolve("");
          reader.readAsDataURL(input);
        });
      }
    }
    if (await run(action, values)) {
      form.reset();
      after?.();
    }
  }
  return (
    <form onSubmit={send} className={children ? "fields" : "inline"}>
      {children}
      {problem && <p role="alert">{problem}</p>}
      <button disabled={busy} className={style || "primary"}>
        {label}
      </button>
    </form>
  );
}
export function Field({
  label,
  name,
  ...props
}: {
  label: string;
  name: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      {label}
      <input name={name} required {...props} />
    </label>
  );
}
export function City({ value }: { value: string }) {
  return (
    <label>
      City / शहर
      <select name="city" defaultValue={value}>
        {cities.map((c) => (
          <option key={c} value={c}>
            {c}, {state(c)}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Slot({ s }: { s?: Listing }) {
  const [date, set] = useState(day(1));
  const hours = s?.availability.find(
    (a) => a.dayOfWeek === new Date(date).getUTCDay(),
  );
  const available = times.filter(
    (t) =>
      Date.parse(date + "T" + t + ":00+05:30") > Date.now() &&
      (!s ||
        (hours &&
          hours.startTime <= t &&
          hours.endTime > t &&
          !s.provider.unavailableDates.includes(date))),
  );
  return (
    <div className="pair">
      <Field
        label="Date / तारीख"
        type="date"
        name="date"
        min={day()}
        max={day(30)}
        value={date}
        onChange={(e) => set(e.target.value)}
      />
      <label>
        Time / IST
        <select name="time" required>
          {available.length ? (
            available.map((t) => <option key={t}>{t}</option>)
          ) : (
            <option value="">Choose another day</option>
          )}
        </select>
      </label>
    </div>
  );
}
export function Policies() {
  const { data } = useMarket();
  return (
    <div>
      {data.pages.map((p) => (
        <details key={p.id}>
          <summary>
            {p.title} · v{p.version}
          </summary>
          <small>{p.effectiveDate}</small>
          <p>{p.content}</p>
        </details>
      ))}
    </div>
  );
}
export function Agreement() {
  const { data } = useMarket();
  return (
    <>
      <details>
        <summary>Read policies / नीतियाँ</summary>
        <Policies />
      </details>
      <input type="hidden" name="version" value={data.version} />
      <label className="check">
        <input type="checkbox" name="agree" required />I am 18+ and accept these
        policies / मेरी उम्र 18 साल या अधिक है और मैं इन नियमों से सहमत हूँ
      </label>
    </>
  );
}
export function Summary() {
  const { data, view, go, hi } = useMarket();
  return (
    <div className="metrics">
      {[
        [
          hi ? "कुल बुकिंग" : "All visits",
          data.totals.reduce((n, r) => n + r._count, 0),
          "",
        ],
        [
          hi ? "नए अनुरोध" : "Requested",
          data.totals.find((t) => t.status === "PENDING")?._count || 0,
          "PENDING",
        ],
        [
          hi ? "पूरे हुए" : "Completed",
          data.totals.find((t) => t.status === "COMPLETED")?._count || 0,
          "COMPLETED",
        ],
        [
          hi
            ? view === "Customer"
              ? "कुल खर्च"
              : "पूरे काम का दाम"
            : view === "Customer"
              ? "Service spend"
              : "Completed value",
          "₹" + (data.earnings / 100).toLocaleString("en-IN"),
          "COMPLETED",
        ],
      ].map(([title, value, status]) => (
        <button
          key={title}
          onClick={() => go(view, { status: String(status) })}
        >
          {title}
          <b>{value}</b>
        </button>
      ))}
    </div>
  );
}
