import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { SkipLink } from "@/components/SkipLink";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://admin.done.app";
const title = "Done Admin";
const description =
  "Internal admin console for Done, a local services marketplace that connects customers with nearby Doers. Manage users, live jobs, disputes, payments, and platform settings.";

const brandFont = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  // Internal tool only — never indexed, never previewed as a public link.
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={brandFont.variable}>
      <body className="min-h-screen bg-neutral-50 text-neutral-900 antialiased">
        <SkipLink />
        <Nav />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
      </body>
    </html>
  );
}
