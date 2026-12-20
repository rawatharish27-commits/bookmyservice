export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.DISPATCH_WORKER === "true"
  ) {
    const { sweep } = await import("./modules/dispatch");
    const { deliver } = await import("./modules/push");
    let active = false;
    setInterval(async () => {
      if (active) return;
      active = true;
      try {
        await sweep();
        await deliver();
      } catch {
        console.error("Dispatch sweep failed. Check pending bookings.");
      } finally {
        active = false;
      }
    }, 60000).unref();
  }
}
