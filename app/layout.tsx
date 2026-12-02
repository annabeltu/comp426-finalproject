import type { Metadata } from "next";
import Header from "@/components/header";
import "@/styles/globals.css";
export const metadata: Metadata = {
  title: {
    default: "Ratefolio — Your taste, all in one place",
    template: "%s · Ratefolio",
  },
  description:
    "A shared home for the books, films, shows, and games you love. Rate, review, collect, and discover with friends.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main className="main-shell">{children}</main>
        <footer className="site-footer">
          <LinkBrand />
          <p>A little more culture. A little more connection.</p>
          <span>COMP 426 · Final project</span>
        </footer>
      </body>
    </html>
  );
}
function LinkBrand() {
  return (
    <a href="/" className="footer-brand">
      Ratefolio.
    </a>
  );
}
