import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { SkipLink } from "@/components/SkipLink";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://admin.done.app";
const title = "Done Admin";
const description =
  "Internal admin console for Done, a local services marketplace that connects customers with nearby Doers. Manage users, live jobs, disputes, payments, and platform settings.";

// One text font everywhere, same as the Done and Doer sites.
const textFont = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const brandFont = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-bricolage",
  display: "swap",
});

// Light-only design: keep Safari's toolbar and built-in controls light even
// when the phone is in dark mode.
export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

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
    <html lang="en" className={`${textFont.variable} ${brandFont.variable}`}>
      <body className="min-h-screen bg-white text-neutral-900 antialiased">
        <SkipLink />
        {/* Signed in as an admin, Nav is a sidebar beside the page on wider screens. */}
        <div className="flex min-h-screen flex-col md:has-[>aside]:flex-row">
          <Nav />
          <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 outline-none">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
