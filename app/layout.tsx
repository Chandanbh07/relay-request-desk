import "./style.css";
export const metadata = { title: "Relay | Request desk" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
import "./desk.css";
