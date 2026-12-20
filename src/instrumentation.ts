export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.DISPATCH_WORKER === "true"
  ) {
    const { sweep } = await import("./modules/dispatch");
    const { deliver } = await import("./modules/push");
    const { maintain } = await import("./modules/workshop");
    let last = 0;
    let active = false;
    setInterval(async () => {
      if (active) return;
      active = true;
      try {
        await sweep();
        if (Date.now() - last > 3600000) {
          await maintain();
          last = Date.now();
        }
        await deliver();
      } catch {
        console.error("Dispatch sweep failed. Check pending bookings.");
      } finally {
        active = false;
      }
    }, 60000).unref();
  }
}
