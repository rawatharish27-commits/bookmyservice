export const dynamic = "force-dynamic";
export function GET() {
  const team = process.env.APPLE_TEAM_ID || "";
  return Response.json({
    applinks: {
      apps: [],
      details: /^[A-Z0-9]{10}$/.test(team)
        ? [
            {
              appID: team + ".in.bookmyservice.market",
              paths: [
                "/",
                "/business",
                "/mumbai/*",
                "/palwal/*",
                "/ballabhgarh/*",
                "/hodal/*",
                "/faridabad/*",
              ],
            },
          ]
        : [],
    },
  });
}
