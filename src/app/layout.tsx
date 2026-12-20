import "./globals.css";
export const metadata = {
  title: "BookMyService · Local home professionals",
  description:
    "Find home service professionals in Mumbai, Palwal, Hodal, Ballabhgarh and Faridabad. Compare local rates, request a visit and track your booking.",
  manifest: "/manifest.json",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
