import "./style.css";
export const metadata = {
  title: "BookMyService · Home services",
  description:
    "Request a home visit in Mumbai, Palwal, Hodal, Ballabhgarh or Faridabad.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
