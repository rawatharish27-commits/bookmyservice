export const dynamic = "force-dynamic";
export function GET() {
  const fingerprints = (process.env.PLAY_SHA256 || "")
    .split(",")
    .map((x) => x.trim().toUpperCase())
    .filter((x) => /^([A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(x));
  return Response.json(
    fingerprints.length
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: {
              namespace: "android_app",
              package_name: "in.bookmyservice.market",
              sha256_cert_fingerprints: fingerprints,
            },
          },
        ]
      : [],
  );
}
