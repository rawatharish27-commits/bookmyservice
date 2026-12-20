import { useState } from "react";
import { useMarket } from "./shared";
export function DeviceAlerts() {
  const { data, run } = useMarket();
  const [warning, set] = useState("");
  if (
    !data.pushKey ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  )
    return null;
  async function toggle(on: boolean) {
    try {
      set("");
      if (on && (await Notification.requestPermission()) !== "granted")
        throw Error();
      await navigator.serviceWorker.register("/sw.js");
      const sw = await navigator.serviceWorker.ready;
      const old = await sw.pushManager.getSubscription();
      if (!on) {
        await old?.unsubscribe();
        await run("disablePush", {});
        return;
      }
      const sub =
        old ||
        (await sw.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: data.pushKey!,
        }));
      const keys = sub.toJSON().keys!;
      await run("enablePush", {
        endpoint: sub.endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
      });
    } catch {
      set("Check notification permission, HTTPS and browser support.");
    }
  }
  return (
    <div className="actions">
      <button onClick={() => toggle(true)}>Enable device alerts</button>
      <button onClick={() => toggle(false)}>Disable alerts</button>
      {warning}
    </div>
  );
}
