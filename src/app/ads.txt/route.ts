export const dynamic = "force-dynamic";
export function GET() {
  const id = (process.env.ADSENSE_CLIENT || "").replace(/^ca-/, "");
  return new Response(
    /^pub-\d{16}$/.test(id)
      ? "google.com, " + id + ", DIRECT, f08c47fec0942fa0\n"
      : "",
    { headers: { "Content-Type": "text/plain" } },
  );
}
